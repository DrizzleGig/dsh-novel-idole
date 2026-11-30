import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { IdoleStore } from "../lib/store.mjs";
import { normalizeAsset } from "../lib/schema.mjs";

async function tempStore() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-"));
  const store = new IdoleStore(dir);
  await store.init();
  return { dir, store };
}

function asset(projectId, id, text) {
  return normalizeAsset({
    projectId,
    platform: "weibo",
    kind: "post",
    url: `https://m.weibo.cn/status/${id}`,
    platformId: id,
    author: { name: "作者", verified: false },
    publishedAt: "2026-11-29T04:00:03.000Z",
    text,
  });
}

test("project/subject/cp CRUD and settings", async () => {
  const { dir, store } = await tempStore();
  try {
    const project = await store.createProject({ title: "测试 CP", type: "cp", fandom: "内娱" });
    assert.match(project.projectId, /^p_/);
    assert.equal((await store.listProjects()).length, 1);
    const subject = await store.saveSubject(project.projectId, { name: "甲", kind: "person", aliases: ["A"] });
    assert.match(subject.subjectId, /^s_/);
    const cp = await store.saveCp(project.projectId, { name: "甲乙", members: [subject.subjectId], direction: "AB" });
    assert.match(cp.cpId, /^cp_/);
    assert.equal((await store.listSubjects(project.projectId)).length, 1);
    assert.equal((await store.listCps(project.projectId)).length, 1);

    const settings = await store.saveSettings({ limits: { maxPages: 5 } });
    assert.equal(settings.limits.maxPages, 5);
    assert.equal((await store.getSettings()).limits.maxPages, 5);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("putAssets dedupes and deleteAsset marks claims stale", async () => {
  const { dir, store } = await tempStore();
  try {
    const project = await store.createProject({ title: "测试" });
    const first = await store.putAssets(project.projectId, [asset(project.projectId, "1", "第一条")]);
    assert.equal(first.added.length, 1);
    const second = await store.putAssets(project.projectId, [asset(project.projectId, "1", "第一条")]);
    assert.equal(second.added.length, 0);
    assert.equal(second.duplicates.length, 1);
    assert.equal((await store.listAssets(project.projectId)).length, 1);

    const assetId = first.added[0].assetId;
    const claim = await store.saveClaim(project.projectId, {
      statement: "一条说法",
      status: "reported",
      evidence: [assetId],
    });
    assert.equal(claim.evidence[0], assetId);
    const cpClaim = await store.saveClaim(project.projectId, {
      statement: "CP 关系",
      status: "fact",
      cpId: "cp_test",
    });
    assert.equal(cpClaim.status, "fanon", "CP claims must be forced to fanon");

    const deleted = await store.deleteAsset(project.projectId, assetId);
    assert.equal(deleted.staleClaims.length, 1);
    const claims = await store.listClaims(project.projectId);
    assert.equal(claims.find((item) => item.claimId === claim.claimId)?.stale, true);
    assert.equal((await store.listAssets(project.projectId)).length, 0);
    await assert.rejects(() => store.getAsset(project.projectId, "../../etc/passwd"), /assetId/);
    await assert.rejects(() => store.getBrief(project.projectId, "../x"), /briefId/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("rawUrl stays local; list and detail expose displayUrl only", async () => {
  const { dir, store } = await tempStore();
  try {
    const project = await store.createProject({ title: "URL 测试" });
    const dirty = normalizeAsset({
      projectId: project.projectId,
      platform: "weibo",
      url: "https://m.weibo.cn/status/ABC?token=secret&utm_source=x",
      platformId: "ABC",
      text: "公开内容",
    });
    assert.equal(dirty.url, "https://m.weibo.cn/status/ABC");
    assert.equal(dirty.displayUrl, "https://m.weibo.cn/status/ABC");
    assert.match(dirty.rawUrl, /token=secret/);

    const stored = await store.putAssets(project.projectId, [dirty]);
    const listed = (await store.listAssets(project.projectId))[0];
    assert.equal(listed.url, "https://m.weibo.cn/status/ABC");
    assert.equal(listed.rawUrl, undefined);
    assert.doesNotMatch(JSON.stringify(listed), /token=secret/);

    const detail = await store.getAsset(project.projectId, stored.added[0].assetId);
    assert.equal(detail.url, "https://m.weibo.cn/status/ABC");
    assert.equal(detail.rawUrl, undefined);
    assert.doesNotMatch(JSON.stringify(detail), /token=secret/);

    const sameText = await store.putAssets(project.projectId, [
      { ...dirty, platformId: "XYZ", url: "https://m.weibo.cn/status/XYZ", displayUrl: "https://m.weibo.cn/status/XYZ", rawUrl: "https://m.weibo.cn/status/XYZ" },
    ]);
    assert.equal(sameText.added.length, 1, "same text but different platform id must not be hash-deduped");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("events, fanworks and briefs persist", async () => {
  const { dir, store } = await tempStore();
  try {
    const project = await store.createProject({ title: "测试" });
    await store.saveEvent(project.projectId, { date: "2026-01-01", title: "同台", type: "interaction" });
    await store.saveFanwork(project.projectId, { url: "https://archiveofourown.org/works/1", title: "一篇文", tags: ["AU"] });
    await store.saveBrief(project.projectId, { markdown: "# 简报", title: "简报" });
    assert.equal((await store.listEvents(project.projectId)).length, 1);
    assert.equal((await store.listFanworks(project.projectId)).length, 1);
    assert.equal((await store.listBriefs(project.projectId)).length, 1);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("two store instances do not lose index entries", async () => {
  const { dir, store } = await tempStore();
  try {
    const project = await store.createProject({ title: "并发" });
    const second = new IdoleStore(dir);
    await second.init();
    await Promise.all([
      store.putAssets(project.projectId, [asset(project.projectId, "C1", "并发一")]),
      second.putAssets(project.projectId, [asset(project.projectId, "C2", "并发二")]),
      store.putAssets(project.projectId, [asset(project.projectId, "C3", "并发三")]),
    ]);
    const list = await store.listAssets(project.projectId, { limit: 100 });
    assert.equal(list.length, 3);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("dead-owner lock file is reclaimed", async () => {
  const { dir, store } = await tempStore();
  try {
    const project = await store.createProject({ title: "死锁恢复" });
    const lockDir = path.join(dir, ".dsh-novel-idole", "locks");
    await fs.mkdir(lockDir, { recursive: true });
    await fs.writeFile(path.join(lockDir, "assets-index.lock"), "dead-owner 999999 2026-01-01T00:00:00Z\n", "utf8");
    await store.putAssets(project.projectId, [asset(project.projectId, "L1", "恢复写入")]);
    assert.equal((await store.listAssets(project.projectId)).length, 1);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("paginated assets are stable across insert and filter changes are rejected", async () => {
  const { dir, store } = await tempStore();
  try {
    const project = await store.createProject({ title: "分页" });
    const incoming = Array.from({ length: 130 }, (_, index) => asset(project.projectId, `P${index}`, `第 ${index} 条`));
    await store.putAssets(project.projectId, incoming);

    const seen = new Set();
    let cursor = "";
    let pages = 0;
    while (true) {
      const page = await store.listAssetsPage(project.projectId, { limit: 50, cursor });
      assert.ok(page.assets.length <= 50);
      for (const item of page.assets) {
        assert.equal(seen.has(item.assetId), false, "duplicate asset across pages");
        seen.add(item.assetId);
      }
      pages += 1;
      if (!page.hasMore) break;
      cursor = page.nextCursor;
      if (pages === 1) {
        await store.putAssets(project.projectId, [asset(project.projectId, "LATE", "后插入")]);
      }
      assert.ok(pages < 10);
    }
    assert.equal(seen.size, 130);
    assert.equal(pages, 3);

    await assert.rejects(
      () => store.listAssetsPage(project.projectId, { limit: 10, cursor, platform: "weibo" }),
      (error) => error.code === "page-cursor-invalid",
    );
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
