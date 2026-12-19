import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { hasJob } from "../lib/job-runner.mjs";
import { IdoleStore } from "../lib/store.mjs";
import { IdoleService } from "../lib/service.mjs";

async function tempService() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-service-"));
  const store = new IdoleStore(dir);
  await store.init();
  return { dir, store, service: new IdoleService({ store }) };
}

test("status/create/ingest/brief/export without browser", async () => {
  const { dir, service } = await tempService();
  try {
    let status = await service.status();
    assert.equal(status.projects.length, 0);
    assert.equal(status.browser.running, false);

    const created = await service.createProject({ title: "测试 CP", type: "cp" });
    const projectId = created.project.projectId;
    await service.saveSubject({ projectId, name: "甲", aliases: ["A"] });
    await service.saveCp({ projectId, name: "甲乙", members: ["甲"] });

    const ingested = await service.ingestManual({ projectId, text: "官方宣布合作。", url: "https://example.test/a", title: "公告" });
    assert.equal(ingested.assets.length, 1);
    const assetId = ingested.assets[0].assetId;

    const claim = await service.saveClaim({ projectId, statement: "甲参与合作", status: "fact", review: "confirmed", evidence: [assetId] });
    assert.equal(claim.claim.claimId.length > 4, true);

    const brief = await service.brief({ projectId });
    assert.match(brief.markdown, /测试 CP/);
    assert.ok(brief.brief.citations.length >= 1);

    const exported = await service.export({ projectId, format: "markdown" });
    assert.equal(exported.ok, true);
    const content = await fs.readFile(exported.path, "utf8");
    assert.match(content, /测试 CP/);
    assert.match(content, /虚构同人/);

    const kit = await service.export({ projectId, format: "kit" });
    const kitJson = JSON.parse(await fs.readFile(kit.path, "utf8"));
    assert.equal(kitJson.format, "dsh-novel-kit.community-sources");
    assert.equal(kitJson.sources.length, 1);

    const check = await service.check({ projectId, text: "实锤恋情，住址在某某路" });
    assert.equal(check.ok, false);
    assert.ok(check.findings.some((item) => item.code === "privacy"));
    assert.ok(check.findings.some((item) => item.code === "defamation"));

    await assert.rejects(
      () => service.saveBrief({ projectId, markdown: "手机号 13800138000，未满18" }),
      (error) => error.code === "content-blocked",
    );
    await assert.rejects(
      () => service.scanFanworks({ projectId, urls: ["https://archiveofourown.org/works/1", "https://archiveofourown.org/works/2"] }),
      /一次只支持一个/,
    );
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("status selects existing project", async () => {
  const { dir, service } = await tempService();
  try {
    const created = await service.createProject({ title: "单人", type: "solo" });
    const status = await service.status({ projectId: created.project.projectId });
    assert.equal(status.project.title, "单人");
    assert.equal(status.counts.assets, 0);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("brief sections validate citations and revisions", async () => {
  const { dir, service } = await tempService();
  try {
    const created = await service.createProject({ title: "简报校验", type: "solo" });
    const projectId = created.project.projectId;
    const ingested = await service.ingestManual({ projectId, text: "官方宣布合作。", url: "https://example.test/a" });
    const assetId = ingested.assets[0].assetId;
    const generated = await service.brief({ projectId });
    const sections = generated.brief.sections.map((section) => ({
      ...section,
      body: section.id === "overview" ? `${section.body}\n\n补充 [[cite:${assetId}]]` : section.body,
    }));
    const saved = await service.saveBrief({ projectId, sections, title: "改写简报" });
    assert.match(saved.brief.markdown, /来源/);
    assert.doesNotMatch(saved.brief.markdown, /\[\[cite:/);
    assert.equal(saved.brief.revision, 1);

    await assert.rejects(
      () => service.saveBrief({ projectId, sections: [{ id: "x", title: "X", body: "[[cite:a_missing]]", citations: [] }] }),
      (error) => error.code === "brief-citation-invalid",
    );
    await assert.rejects(
      () => service.saveBrief({ projectId, briefId: saved.brief.briefId, expectedRevision: 0, sections: saved.brief.sections }),
      (error) => error.code === "conflict",
    );
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("identity search and confirmation refuse duplicate accounts", async () => {
  const { dir, service } = await tempService();
  try {
    const created = await service.createProject({ title: "身份", type: "solo" });
    const projectId = created.project.projectId;
    const first = await service.saveSubject({ projectId, name: "甲", kind: "person" });
    const second = await service.saveSubject({ projectId, name: "乙", kind: "person" });
    const found = await service.searchIdentities({ projectId, query: "甲" });
    assert.ok(found.candidates.some((item) => item.displayName === "甲"));
    const confirmed = await service.confirmIdentity({ projectId, subjectId: first.subject.subjectId, platform: "weibo", uid: "123" });
    assert.equal(confirmed.subject.accounts[0].uid, "123");
    await assert.rejects(
      () => service.confirmIdentity({ projectId, subjectId: second.subject.subjectId, platform: "weibo", uid: "123" }),
      (error) => error.code === "identity-conflict",
    );
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("startCollect returns immediately and persists a job", async () => {
  const { dir, service } = await tempService();
  try {
    const created = await service.createProject({ title: "后台任务", type: "solo" });
    const started = await service.startCollect({
      projectId: created.project.projectId,
      platform: "not-a-platform",
      kind: "search",
      target: "x",
    });
    assert.match(started.jobId, /^j_/);
    assert.equal(started.status, "queued");

    let job = null;
    const deadline = Date.now() + 30000;
    while (Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 20));
      job = (await service.jobStatus({ jobId: started.jobId })).job;
      if (["failed", "interrupted", "succeeded"].includes(job.status)) break;
    }
    while (hasJob(dir, started.jobId) && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    assert.equal(hasJob(dir, started.jobId), false);
    assert.equal(job.status, "failed");
    assert.equal((await service.jobStatus({ jobId: started.jobId })).job.status, "failed");
    assert.match(job.error, /不支持的采集平台/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("active job without a runner is marked interrupted", async () => {
  const { dir, store, service } = await tempService();
  try {
    const created = await service.createProject({ title: "中断", type: "solo" });
    await store.saveJob({
      jobId: "j_stale_running",
      projectId: created.project.projectId,
      platform: "weibo",
      kind: "search",
      status: "running",
      startedAt: new Date().toISOString(),
    });
    const listed = await service.listJobs({ projectId: created.project.projectId });
    assert.equal(listed.jobs[0].status, "interrupted");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("cancel signal is shared across service instances", async () => {
  const { dir, store, service } = await tempService();
  try {
    const created = await service.createProject({ title: "取消测试", type: "solo" });
    const jobId = "j_test_cancel";
    await store.saveJob({
      jobId,
      projectId: created.project.projectId,
      platform: "weibo",
      kind: "search",
      target: "x",
      status: "running",
      startedAt: new Date().toISOString(),
    });
    const signal = { cancelled: false };
    service.cancelled.set(jobId, signal);

    const secondStore = new IdoleStore(dir);
    await secondStore.init();
    const second = new IdoleService({ store: secondStore });
    const result = await second.cancelJob({ jobId });

    assert.equal(signal.cancelled, true);
    assert.equal(result.job.status, "cancel-requested");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
