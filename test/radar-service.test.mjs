import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { IdoleStore } from "../lib/store.mjs";
import { IdoleService } from "../lib/service.mjs";

async function tempService() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-radar-"));
  const store = new IdoleStore(dir);
  await store.init();
  return { dir, store, service: new IdoleService({ store }) };
}

test("fanwork radar normalizes aliases and paginates views", async () => {
  const { dir, store, service } = await tempService();
  try {
    const project = await service.createProject({ title: "雷达" });
    const projectId = project.project.projectId;
    await store.saveRadarAliases({
      expectedRevision: 1,
      entries: [{ from: "娱乐圈au", to: "娱乐圈AU" }],
    });
    for (let i = 1; i <= 12; i += 1) {
      await store.saveFanwork(projectId, {
        url: `https://archiveofourown.org/works/${i}`,
        title: `作品 ${i}`,
        tags: [
          "happy ending",
          i <= 8 ? "慢热" : "Fluff",
          i <= 6 ? "娱乐圈AU" : "娱乐圈au",
        ],
        status: "complete",
        updatedAt: "2026-11-20T00:00:00.000Z",
        capturedAt: "2026-11-20T00:00:00.000Z",
      });
    }
    const radar = await service.fanworkRadar({ projectId, asOf: "2026-11-30T00:00:00.000Z", limit: 2 });
    assert.equal(radar.taggedSampleCount, 12);
    assert.ok(radar.tags.some((item) => item.tag === "HE" && item.count === 12));
    assert.ok(radar.tags.some((item) => item.tag === "娱乐圈AU" && item.count === 12));
    assert.equal(radar.view, "overview");
    assert.equal(radar.items.length, 2);
    assert.ok(radar.nextCursor);
    const second = await service.fanworkRadar({ projectId, asOf: "2026-11-30T00:00:00.000Z", limit: 2, cursor: radar.nextCursor });
    assert.equal(second.items.length, 2);
    assert.notEqual(second.items[0].tag, radar.items[0].tag);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("radar alias revision rejects stale writes", async () => {
  const { dir, service } = await tempService();
  try {
    const first = await service.saveRadarAliases({ entries: [{ from: "a", to: "A" }], expectedRevision: 1 });
    assert.equal(first.revision, 2);
    await assert.rejects(
      () => service.saveRadarAliases({ entries: [{ from: "b", to: "B" }], expectedRevision: 1 }),
      (error) => error.code === "conflict",
    );
    const current = await service.getRadarAliases();
    assert.equal(current.revision, 2);
    assert.equal(current.entries[0].to, "A");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("radar snapshot can be appended to a brief idempotently and locked", async () => {
  const { dir, service } = await tempService();
  try {
    const project = await service.createProject({ title: "雷达简报" });
    const projectId = project.project.projectId;
    await service.brief({ projectId });
    const list = (await service.listBriefs({ projectId })).briefs;
    const briefId = list[0].briefId;
    const radar = await service.fanworkRadar({ projectId, asOf: "2026-11-30T00:00:00.000Z" });
    const applied = await service.applyBriefRadar({ projectId, briefId, expectedRevision: list[0].revision, snapshotId: radar.snapshotId, asOf: radar.asOf });
    const section = applied.brief.sections.find((item) => item.origin === "radar");
    assert.ok(section);
    assert.equal(section.locked, false);
    assert.match(applied.brief.markdown, /同人雷达快照/);
    const again = await service.applyBriefRadar({ projectId, briefId, expectedRevision: applied.brief.revision, snapshotId: radar.snapshotId, asOf: radar.asOf });
    assert.equal(again.alreadyApplied, true);
    const locked = await service.setBriefSectionLock({ projectId, briefId, sectionId: section.id, locked: true, expectedRevision: again.brief.revision });
    assert.equal(locked.brief.sections.find((item) => item.id === section.id).locked, true);
    await assert.rejects(
      () => service.saveBrief({
        projectId,
        briefId,
        expectedRevision: locked.brief.revision,
        title: locked.brief.title,
        sections: locked.brief.sections.map((item) => (item.id === section.id ? { ...item, body: "被改写" } : item)),
      }),
      (error) => error.code === "conflict",
    );
    await assert.rejects(
      () => service.setBriefSectionLock({ projectId, briefId, sectionId: section.id, locked: false, expectedRevision: 1 }),
      (error) => error.code === "conflict",
    );
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
