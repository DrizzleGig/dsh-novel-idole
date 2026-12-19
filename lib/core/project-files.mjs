import fs from "node:fs/promises";
import path from "node:path";
import { AsyncLocalStorage } from "node:async_hooks";
import { withWorkspaceLock } from "./workspace-lock.mjs";
import { fail, CODES } from "./errors.mjs";

const access = new AsyncLocalStorage();
const journal = "assets/rollback.json";

// Only known project records involved in a transaction may be restored.
function target(store, id, name) {
  if (!/^(?:assets\/(?:index(?:\/\d{4}-\d{2})?|(?:items|trash)\/a_[a-z0-9_]+)|claims|briefs\/(?:index|b_[a-z0-9_]+)|candidates\/(?:index|items\/cand_[a-z0-9_]+))\.json$/.test(name)) {
    fail(CODES.PARSE_FAILED, "素材恢复记录无效。");
  }
  return store.projectFile(id, name);
}

async function recover(store, id) {
  const file = store.projectFile(id, journal);
  const undo = await store.readJson(file, null);
  if (!undo) return;
  if (undo.projectId !== id || !Array.isArray(undo.files)) fail(CODES.PARSE_FAILED, "素材恢复记录与项目不符。");
  for (const pair of undo.files) {
    if (!Array.isArray(pair) || pair.length !== 2 || typeof pair[0] !== "string" ||
        (pair[1] !== null && (typeof pair[1] !== "string" || Buffer.from(pair[1], "base64").toString("base64") !== pair[1]))) {
      fail(CODES.PARSE_FAILED, "项目恢复记录不完整，请先核对备份。");
    }
    target(store, id, pair[0]);
  }
  for (const [name, data] of undo.files) {
    const dest = target(store, id, name);
    if (data === null) await fs.rm(dest, { force: true });
    else {
      const temp = dest + ".restore";
      await fs.writeFile(temp, Buffer.from(data, "base64"));
      await fs.rename(temp, dest);
    }
  }
  await fs.rm(file);
}

// Keep nested operations under a single cross-process lock. No browser or
// model calls while held. A failed recovery blocks reads until it can finish.
export async function withProjectFiles(store, id, task) {
  const root = store.projectDir(id);
  const owner = access.getStore();
  if (owner?.root === root && owner.active) return task();
  return withWorkspaceLock(store.dir, "files-" + id, () => {
    const token = { root, active: true };
    return access.run(token, async () => {
      try {
        await store.ensureProject(id);
        await recover(store, id);
        return await task();
      } finally {
        token.active = false;
      }
    });
  });
}

// Before the first write, persist pre-images of the index and changed items.
// A missing file is represented by null, including every newly allocated ID.
export async function assetTransaction(store, id, records, entries, task) {
  return withProjectFiles(store, id, async () => {
    const names = new Set(["assets/index.json", ...records]);
    const folder = store.projectFile(id, "assets/index");
    const segments = await fs.readdir(folder).catch(error => {
      if (error.code !== "ENOENT") throw error;
      return [];
    });
    for (const name of segments) if (/^\d{4}-\d{2}\.json$/.test(name)) names.add("assets/index/" + name);
    const active = new Set(entries.map(item => "assets/index/" + item.indexedAt.slice(0, 7) + ".json"));
    for (const name of active) names.add(name);
    return recordTransaction(store, id, names, async () => {
      const result = await task();
      for (const name of names) {
        if (name.startsWith("assets/index/") && !active.has(name)) await fs.rm(target(store,id,name), {force:true});
      }
      return result;
    });
  });
}

export async function recordTransaction(store, id, names, task) {
  return withProjectFiles(store, id, async () => {
    const files = [];
    for (const name of names) {
      try {
        files.push([name, await fs.readFile(target(store, id, name), "base64")]);
      } catch (error) {
        if (error.code !== "ENOENT") throw error;
        files.push([name, null]);
      }
    }
    const file = store.projectFile(id, journal);
    await store.writeJsonUnlocked(file, { projectId: id, files });
    try {
      const result = await task();
      await fs.rm(file);
      return result;
    } catch (error) {
      await recover(store, id);
      throw error;
    }
  });
}
