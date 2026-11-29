import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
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

    const claim = await service.saveClaim({ projectId, statement: "甲参与合作", status: "fact", evidence: [assetId] });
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
