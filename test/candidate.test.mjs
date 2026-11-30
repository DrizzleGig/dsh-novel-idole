import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { IdoleStore } from "../lib/store.mjs";

async function tempStore() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-candidate-"));
  const store = new IdoleStore(dir);
  await store.init();
  return { dir, store };
}

function candidate(projectId, platformId, text = "候选正文") {
  return {
    projectId,
    kind: "asset",
    payload: {
      projectId,
      platform: "weibo",
      url: `https://m.weibo.cn/status/${platformId}`,
      platformId,
      author: { name: "作者" },
      text,
    },
  };
}

test("candidates dedupe against assets and can be promoted idempotently", async () => {
  const { dir, store } = await tempStore();
  try {
    const project = await store.createProject({ title: "候选测试" });
    const projectId = project.projectId;
    await store.putAssets(projectId, [{ projectId, platform: "weibo", url: "https://m.weibo.cn/status/A", platformId: "A", text: "已有" }]);
    const created = await store.putCandidates(projectId, [
      candidate(projectId, "A", "重复"),
      candidate(projectId, "B", "新的"),
    ]);
    assert.equal(created.added.length, 1);
    assert.equal(created.duplicates.length, 1);

    const list = await store.listCandidates(projectId);
    assert.equal(list.length, 2);
    const pending = list.find((item) => item.status === "pending");
    assert.equal(pending.payload.platformId, "B");
    const duplicate = list.find((item) => item.status === "duplicate");
    assert.ok(duplicate);

    const promoted = await store.reviewCandidate(projectId, pending.candidateId, "promote");
    assert.equal(promoted.status, "promoted");
    assert.match(promoted.promotedTo, /^a_/);
    const assets = await store.listAssets(projectId);
    assert.equal(assets.length, 2);

    const again = await store.reviewCandidate(projectId, pending.candidateId, "promote");
    assert.equal(again.idempotent, true);
    assert.equal((await store.listAssets(projectId)).length, 2);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("discard and mark-risk change candidate status", async () => {
  const { dir, store } = await tempStore();
  try {
    const project = await store.createProject({ title: "候选操作" });
    const created = await store.putCandidates(project.projectId, [
      candidate(project.projectId, "C"),
      candidate(project.projectId, "D"),
    ]);
    const [first, second] = created.added;
    const discarded = await store.reviewCandidate(project.projectId, first.candidateId, "discard");
    assert.equal(discarded.status, "discarded");
    const risk = await store.reviewCandidate(project.projectId, second.candidateId, "mark-risk", { reason: "privacy" });
    assert.equal(risk.status, "risk");
    assert.ok(risk.riskFlags.includes("privacy"));
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("fanwork candidate promotes into fanworks, not assets", async () => {
  const { dir, store } = await tempStore();
  try {
    const project = await store.createProject({ title: "同人候选" });
    const created = await store.putCandidates(project.projectId, [{
      projectId: project.projectId,
      kind: "fanwork",
      payload: {
        projectId: project.projectId,
        url: "https://archiveofourown.org/works/9",
        title: "同人文",
        tags: ["AU"],
      },
    }]);
    const item = created.added[0];
    const promoted = await store.reviewCandidate(project.projectId, item.candidateId, "promote");
    assert.match(promoted.promotedTo, /^f_/);
    assert.equal((await store.listFanworks(project.projectId)).length, 1);
    assert.equal((await store.listAssets(project.projectId)).length, 0);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("candidate pages are stable and don't repeat", async () => {
  const { dir, store } = await tempStore();
  try {
    const project = await store.createProject({ title: "候选分页" });
    const incoming = Array.from({ length: 130 }, (_, index) => candidate(project.projectId, `K${index}`, `候选 ${index}`));
    await store.putCandidates(project.projectId, incoming);
    const seen = new Set();
    let cursor = "";
    let pages = 0;
    while (true) {
      const page = await store.listCandidatesPage(project.projectId, { limit: 50, cursor });
      for (const item of page.candidates) {
        assert.equal(seen.has(item.candidateId), false);
        seen.add(item.candidateId);
      }
      pages += 1;
      if (!page.hasMore) break;
      cursor = page.nextCursor;
      assert.ok(pages < 10);
    }
    assert.equal(seen.size, 130);
    assert.equal(pages, 3);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
