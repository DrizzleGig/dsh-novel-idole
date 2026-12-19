import fs from "node:fs/promises";
import path from "node:path";
import { randomBytes } from "node:crypto";

const LOCKS = new Map();
const STALE_MS = 30_000;
const WAIT_MS = 8_000;
const HEARTBEAT_MS = 10_000;

function lockMap(dir) {
  const resolved = path.resolve(String(dir || "."));
  const key = process.platform === "win32" ? resolved.toLowerCase() : resolved;
  if (!LOCKS.has(key)) LOCKS.set(key, new Map());
  return LOCKS.get(key);
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function token() {
  return `${process.pid}-${randomBytes(6).toString("hex")}`;
}

function pidAlive(pid) {
  try {
    process.kill(Number(pid), 0);
    return true;
  } catch {
    return false;
  }
}

async function readLock(file) {
  try {
    return { text: await fs.readFile(file, "utf8"), stat: await fs.stat(file) };
  } catch {
    return null;
  }
}

async function reclaimStale(file, current) {
  const pid = String(current.text || "").split(/\s+/)[1] || "";
  const alive = pid ? pidAlive(pid) : false;
  const age = Date.now() - current.stat.mtimeMs;
  if (alive || (!pid && age <= STALE_MS)) return false;
  // Rename first: once the stale path is moved, a concurrent creator may create
  // a fresh lock at the original path without us deleting it during cleanup.
  const stale = `${file}.stale-${process.pid}-${randomBytes(4).toString("hex")}`;
  try {
    await fs.rename(file, stale);
  } catch {
    return false;
  }
  await fs.rm(stale, { force: true }).catch(() => undefined);
  return true;
}

async function acquireFileLock(dir, name) {
  const folder = path.join(dir, ".dsh-novel-idole", "locks");
  await fs.mkdir(folder, { recursive: true });
  const safeName = String(name || "default").replace(/[^a-z0-9_-]/gi, "_");
  const file = path.join(folder, `${safeName}.lock`);
  const owner = token();
  const deadline = Date.now() + WAIT_MS;
  while (Date.now() < deadline) {
    try {
      const handle = await fs.open(file, "wx");
      try {
        await handle.writeFile(`${owner} ${process.pid} ${new Date().toISOString()}\n`, "utf8");
      } finally {
        await handle.close();
      }
      const heartbeat = setInterval(() => {
        fs.utimes(file, new Date(), new Date()).catch(() => undefined);
      }, HEARTBEAT_MS);
      heartbeat.unref?.();
      return async () => {
        clearInterval(heartbeat);
        const current = await readLock(file);
        if (!current) return;
        // Release only our own lock; never delete a lock recreated by someone else.
        if (String(current.text || "").split(/\s+/)[0] === owner) {
          await fs.rm(file, { force: true }).catch(() => undefined);
        }
      };
    } catch (error) {
      if (error?.code !== "EEXIST") throw error;
      const current = await readLock(file);
      if (current && await reclaimStale(file, current)) continue;
      await sleep(50);
    }
  }
  throw new Error(`等待工作区锁超时：${name}`);
}

/**
 * Process-wide mutex plus a cross-process lock file under .dsh-novel-idole/locks.
 * All store instances in this process share the in-memory queue; other DSH
 * processes coordinate through the lock file.
 *
 * A lock is held only for short index read/modify/write sections. The owner
 * heartbeats every 10s; an empty lock gets 30s to finish initialization.
 * A live owner is never evicted based on age alone. Release checks the owner token and never removes a
 * lock recreated by another process.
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
  const tail = next.catch(() => undefined);
  map.set(key, tail);
  tail.then(() => { if (map.get(key) === tail) map.delete(key); });
  return next;
}
