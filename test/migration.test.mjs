import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { IdoleStore } from "../lib/store.mjs";
import { readAssetIndex } from "../lib/core/asset-index.mjs";

async function tempStore() {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-migrate-"));
  const store = new IdoleStore(dir);
  await store.init();
  return { dir, store };
}

test("v1 data migrates to schema v2 with backup and cursor wrap", async () => {
  const { dir, store } = await tempStore();
  try {
    const project = await store.createProject({ title: "迁移测试", type: "cp" });
    const projectId = project.projectId;
    const existing = await store.putAssets(projectId, [{
      projectId,
      platform: "weibo",
      url: "https://m.weibo.cn/status/ABC?token=secret",
      platformId: "ABC",
      text: "公开内容",
    }]);
    assert.equal(existing.added.length, 1);
    const entries = (await readAssetIndex(store, projectId)).assets;

    // Downgrade the on-disk shape to a 0.1.0 v1 workspace.
    await fs.rm(path.join(dir, ".dsh-novel-idole", "meta.json"), { force: true });
    await fs.rm(path.join(dir, ".dsh-novel-idole", "projects", projectId, "assets", "index"), { recursive: true, force: true });
    await store.writeJson(path.join("projects", projectId, "assets", "index.json"), { assets: entries });
    await store.writeJson(path.join("projects", projectId, "sources.json"), {
      sources: [{
        sourceId: "src_legacy",
        projectId,
        platform: "weibo",
        kind: "user",
        url: "https://m.weibo.cn/u/1",
        enabled: true,
        cursor: "legacy-string",
      }],
    });
    await store.writeJson("settings.json", { version: 1, limits: { maxPages: 2 } });

    const migrated = new IdoleStore(dir);
    await migrated.init();
    const meta = await migrated.readJson("meta.json", null);
    assert.equal(meta.schemaVersion, 2);
    assert.equal((await readAssetIndex(migrated, projectId)).version, 2);
    const segmentDir = path.join(dir, ".dsh-novel-idole", "projects", projectId, "assets", "index");
    assert.ok((await fs.readdir(segmentDir)).some((name) => /^\d{4}-\d{2}\.json$/.test(name)));
    const sources = await migrated.listSources(projectId);
    assert.equal(sources[0].cursor.version, 0);
    assert.equal(sources[0].cursor.strategy, "legacy-opaque");
    assert.equal(sources[0].cursor.value, "legacy-string");
    const settings = await migrated.getSettings();
    assert.equal(settings.retention.candidateDays, 14);
    const backups = await fs.readdir(path.join(dir, ".dsh-novel-idole", "backups"));
    assert.ok(backups.some((name) => name.startsWith("pre-migrate-")));
    const assets = await migrated.listAssets(projectId);
    assert.equal(assets.length, 1);
    assert.doesNotMatch(JSON.stringify(assets), /token=secret/);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("higher schema version fails closed", async () => {
  const { dir, store } = await tempStore();
  try {
    await store.writeJson("meta.json", { schemaVersion: 99 });
    const next = new IdoleStore(dir);
    await assert.rejects(() => next.init(), (error) => error.code === "migration-failed");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("corrupt source JSON aborts migration instead of overwriting it", async () => {
  const { dir, store } = await tempStore();
  try {
    const project = await store.createProject({ title: "坏源" });
    const projectId = project.projectId;
    await fs.rm(path.join(dir, ".dsh-novel-idole", "meta.json"), { force: true });
    const sourceFile = path.join(dir, ".dsh-novel-idole", "projects", projectId, "sources.json");
    await fs.writeFile(sourceFile, "{not-json", "utf8");

    const next = new IdoleStore(dir);
    await assert.rejects(() => next.init(), (error) => error.code === "migration-failed");
    const meta = await next.readJson("meta.json", null).catch(() => null);
    assert.equal(meta, null);
    assert.equal(await fs.readFile(sourceFile, "utf8"), "{not-json");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("unfinished migration backup is restored on next init", async () => {
  const { dir, store } = await tempStore();
  try {
    const project = await store.createProject({ title: "恢复" });
    const projectId = project.projectId;
    await fs.rm(path.join(dir, ".dsh-novel-idole", "meta.json"), { force: true });
    const sourceFile = path.join(dir, ".dsh-novel-idole", "projects", projectId, "sources.json");
    await fs.writeFile(sourceFile, "{not-json", "utf8");

    const failing = new IdoleStore(dir);
    await assert.rejects(() => failing.init(), (error) => error.code === "migration-failed");

    const backups = await fs.readdir(path.join(dir, ".dsh-novel-idole", "backups"));
    const backup = backups.sort().reverse().find((name) => name.startsWith("pre-migrate-"));
    await fs.writeFile(path.join(dir, ".dsh-novel-idole", "backups", backup, "projects", projectId, "sources.json"), JSON.stringify({ sources: [] }), "utf8");

    const recovered = new IdoleStore(dir);
    await recovered.init();
    const meta = await recovered.readJson("meta.json", null);
    assert.equal(meta.schemaVersion, 2);
    assert.deepEqual((await recovered.listSources(projectId)), []);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("backup directory failure aborts migration with migration-failed", async () => {
  const { dir, store } = await tempStore();
  try {
    await store.createProject({ title: "备份失败" });
    await fs.rm(path.join(dir, ".dsh-novel-idole", "meta.json"), { force: true });
    await fs.rm(path.join(dir, ".dsh-novel-idole", "backups"), { recursive: true, force: true });
    await fs.writeFile(path.join(dir, ".dsh-novel-idole", "backups"), "not a directory", "utf8");
    const next = new IdoleStore(dir);
    await assert.rejects(() => next.init(), (error) => error.code === "migration-failed");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
