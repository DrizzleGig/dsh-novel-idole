import fs from "node:fs/promises";
import path from "node:path";
import { nowIso } from "../core/time.mjs";
import { fail, CODES } from "../core/errors.mjs";
import { migrateV1ToV2 } from "./v1-to-v2.mjs";

export const CURRENT_SCHEMA_VERSION = 2;

export const MIGRATIONS = [
  { from: 1, to: 2, run: migrateV1ToV2 },
];

function stamp() {
  return nowIso().replace(/[:.]/g, "-");
}

async function copyData(source, target, { required = false } = {}) {
  try {
    await fs.cp(source, target, { recursive: true, force: true });
    return true;
  } catch (error) {
    if (error?.code === "ENOENT" && !required) return false;
    throw new Error(`迁移备份失败（${path.basename(source)}）：${error instanceof Error ? error.message : String(error)}`);
  }
}

async function createBackup(store, from, to) {
  const backupDir = path.join(store.root, "backups", `pre-migrate-${stamp()}`);
  await fs.mkdir(backupDir, { recursive: true });
  const journal = {
    from,
    to,
    status: "copying",
    createdAt: nowIso(),
    backupDir,
  };
  await fs.writeFile(path.join(backupDir, "journal.json"), `${JSON.stringify(journal, null, 2)}\n`, "utf8");
  for (const name of ["projects", "jobs", "settings.json", "projects.json"]) {
    const source = path.join(store.root, name);
    const target = path.join(backupDir, name);
    await copyData(source, target, { required: name === "projects" || name === "projects.json" });
  }
  journal.status = "ready";
  journal.readyAt = nowIso();
  await fs.writeFile(path.join(backupDir, "journal.json"), `${JSON.stringify(journal, null, 2)}\n`, "utf8");
  return { backupDir, journal };
}

async function markJournal(backupDir, patch) {
  const file = path.join(backupDir, "journal.json");
  let current = {};
  try {
    current = JSON.parse(await fs.readFile(file, "utf8"));
  } catch {
    current = {};
  }
  const next = { ...current, ...patch };
  await fs.writeFile(file, `${JSON.stringify(next, null, 2)}\n`, "utf8");
  return next;
}

async function readJournal(backupDir) {
  try {
    return JSON.parse(await fs.readFile(path.join(backupDir, "journal.json"), "utf8"));
  } catch {
    return null;
  }
}

async function restoreBackup(store, backupDir) {
  for (const name of ["projects", "jobs", "settings.json", "projects.json"]) {
    const source = path.join(backupDir, name);
    const target = path.join(store.root, name);
    try {
      await fs.access(source);
    } catch {
      continue;
    }
    await fs.rm(target, { recursive: true, force: true });
    await fs.cp(source, target, { recursive: true, force: true });
  }
  await fs.rm(path.join(store.root, "meta.json"), { force: true });
  await markJournal(backupDir, { status: "recovered", recoveredAt: nowIso() });
}

/** Restore the newest unfinished migration backup before retrying. */
export async function recoverInterruptedMigration(store) {
  let entries = [];
  try {
    entries = await fs.readdir(path.join(store.root, "backups"));
  } catch {
    return null;
  }
  const dirs = entries
    .filter((name) => name.startsWith("pre-migrate-"))
    .sort()
    .reverse();
  for (const name of dirs) {
    const backupDir = path.join(store.root, "backups", name);
    const journal = await readJournal(backupDir);
    if (!journal) continue;
    if (journal.status === "done" || journal.status === "recovered") continue;
    await restoreBackup(store, backupDir);
    return { backupDir, status: "recovered" };
  }
  return null;
}

export async function readSchemaVersion(store) {
  const meta = await store.readJson("meta.json", null);
  if (!meta) return 1;
  const version = Number(meta.schemaVersion);
  return Number.isInteger(version) && version > 0 ? version : 1;
}

export async function runMigrations(store) {
  await recoverInterruptedMigration(store);
  const from = await readSchemaVersion(store);
  if (from > CURRENT_SCHEMA_VERSION) {
    fail(CODES.MIGRATION_FAILED, `数据 schemaVersion=${from} 高于当前插件支持版本 ${CURRENT_SCHEMA_VERSION}，已停止写入。`);
  }
  if (from === CURRENT_SCHEMA_VERSION) return { version: from, migrated: false };

  let version = from;
  const applied = [];
  for (const migration of MIGRATIONS) {
    if (migration.from !== version) continue;
    let backupDir = "";
    try {
      ({ backupDir } = await createBackup(store, migration.from, migration.to));
      await migration.run(store);
      await markJournal(backupDir, { status: "done", finishedAt: nowIso() });
      applied.push({ from: migration.from, to: migration.to });
      version = migration.to;
    } catch (error) {
      if (backupDir) {
        await markJournal(backupDir, {
          status: "failed",
          finishedAt: nowIso(),
          error: error instanceof Error ? error.message : String(error),
        }).catch(() => undefined);
      }
      if (error?.code === CODES.MIGRATION_FAILED) throw error;
      fail(CODES.MIGRATION_FAILED, `schema 迁移失败：${error instanceof Error ? error.message : String(error)}`);
    }
  }
  if (version !== CURRENT_SCHEMA_VERSION) {
    fail(CODES.MIGRATION_FAILED, `没有找到从 schemaVersion=${version} 到 ${CURRENT_SCHEMA_VERSION} 的迁移。`);
  }
  return { version, migrated: applied.length > 0, applied };
}
