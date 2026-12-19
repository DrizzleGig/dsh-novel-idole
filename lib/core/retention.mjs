import fs from "node:fs/promises";
import path from "node:path";
import { withWorkspaceLock } from "./workspace-lock.mjs";
import { recordTransaction } from "./project-files.mjs";
import { dateOnly, nowIso } from "./time.mjs";

const DAY = 86400000;

async function expiredFiles(folder, cutoff, logs, apply) {
  const stat = await fs.lstat(folder).catch(error => {
    if (error.code !== "ENOENT") throw error;
  });
  if (!stat?.isDirectory() || stat.isSymbolicLink()) return 0;
  let count = 0;
  for (const entry of await fs.readdir(folder, { withFileTypes:true })) {
    const file = path.join(folder, entry.name);
    if (!logs && entry.isDirectory()) count += await expiredFiles(file, cutoff, false, apply);
    if (!entry.isFile() || (logs && !/^\d{4}-\d{2}-\d{2}\.jsonl$/.test(entry.name))) continue;
    const info = await fs.lstat(file).catch(error => { if (error.code !== "ENOENT") throw error; });
    if (!info?.isFile() || info.mtimeMs >= cutoff) continue;
    if (apply) await fs.rm(file, { force:true });
    count++;
  }
  return count;
}

// Pending, flagged and promoted records are never removed by retention.
export async function retention(store, {apply = false, automatic = false} = {}) {
  return withWorkspaceLock(store.dir, "retention", async () => {
    const policy = (await store.getSettings()).retention;
    const last = await store.readJson("retention.json", null);
    const at = nowIso();
    if (automatic && (!policy.auto || last?.at?.slice(0,10) === dateOnly(at))) return last;
    const cutoff = days => Date.now() - days * DAY;
    const result = {
      at, applied: apply,
      logs: await expiredFiles(store.rel("logs"), cutoff(policy.logDays), true, apply),
      cache: await expiredFiles(store.rel("cache"), cutoff(policy.cacheDays), false, apply),
      candidates: 0,
    };
    for (const {projectId} of await store.listProjects()) {
      await store.projectAccess(projectId, async () => {
        const file = store.projectFile(projectId, "candidates/index.json");
        const data = await store.readJson(file, {candidates:[]});
        const expired = data.candidates.filter(c =>
          ["discarded","duplicate"].includes(c.status) && !c.riskFlags?.length && !c.promotedTo &&
          /^cand_[a-z0-9_]+$/.test(c.candidateId) && Date.parse(c.reviewedAt || c.createdAt) < cutoff(policy.candidateDays));
        result.candidates += expired.length;
        if (!apply || !expired.length) return;
        const removed = new Set(expired.map(c => c.candidateId));
        const items = [...removed].map(id => "candidates/items/" + id + ".json");
        await recordTransaction(store, projectId, ["candidates/index.json", ...items], async () => {
          for (const name of items) await fs.rm(store.projectFile(projectId, name), { force: true });
          await store.writeJsonUnlocked(file, { candidates: data.candidates.filter(c => !removed.has(c.candidateId)) });
        });
      });
    }
    if (apply) await store.writeJson("retention.json", result);
    return {...result, last};
  });
}
