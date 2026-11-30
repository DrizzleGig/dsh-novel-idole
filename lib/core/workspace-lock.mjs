import path from "node:path";

const LOCKS = new Map();

function lockMap(dir) {
  const key = path.resolve(String(dir || "."));
  if (!LOCKS.has(key)) LOCKS.set(key, new Map());
  return LOCKS.get(key);
}

/** Process-wide per-workspace mutex; every store instance in this process shares it. */
export function withWorkspaceLock(dir, name, task) {
  const map = lockMap(dir);
  const key = String(name || "default");
  const previous = map.get(key) || Promise.resolve();
  const next = previous.catch(() => undefined).then(task);
  map.set(key, next.catch(() => undefined));
  return next;
}
