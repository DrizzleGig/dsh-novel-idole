import fs from "node:fs/promises";
import path from "node:path";

const LOCKS = new Map();
const STALE_MS = 30_000;
const WAIT_MS = 8_000;

function lockMap(dir) {
  const key = path.resolve(String(dir || "."));
  if (!LOCKS.has(key)) LOCKS.set(key, new Map());
  return LOCKS.get(key);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function acquireFileLock(dir, name) {
  const folder = path.join(dir, ".dsh-novel-idole", "locks");
  await fs.mkdir(folder, { recursive: true });
  const file = path.join(folder, `${String(name || "default").replace(/[^a-z0-9_-]/gi, "_")}.lock`);
  const deadline = Date.now() + WAIT_MS;
  while (Date.now() < deadline) {
    try {
      const handle = await fs.open(file, "wx");
      await handle.writeFile(`${process.pid} ${new Date().toISOString()}\n`, "utf8");
      await handle.close();
      return async () => {
        await fs.rm(file, { force: true }).catch(() => undefined);
      };
    } catch (error) {
      if (error?.code !== "EEXIST") throw error;
      try {
        const stat = await fs.stat(file);
        if (Date.now() - stat.mtimeMs > STALE_MS) {
          await fs.rm(file, { force: true });
          continue;
        }
      } catch {
        // lock disappeared; retry immediately
        continue;
      }
      await sleep(50);
    }
  }
  throw new Error(`等待工作区锁超时：${name}`);
}

/**
 * Process-wide mutex plus a cross-process lock file under .dsh-novel-idole/locks.
 * All store instances in this process share the in-memory queue; other DSH
 * processes coordinate through the lock file. Stale locks expire after 30s.
 */
export function withWorkspaceLock(dir, name, task) {
  const map = lockMap(dir);
  const key = String(name || "default");
  const previous = map.get(key) || Promise.resolve();
  const next = previous.catch(() => undefined).then(async () => {
    const release = await acquireFileLock(dir, key);
    try {
      return await task();
    } finally {
      await release();
    }
  });
  map.set(key, next.catch(() => undefined));
  return next;
}
