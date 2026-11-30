const ACTIVE = new Map();
const QUEUES = new Map();

function key(dir) {
  return String(dir || ".").replace(/[\\/]+$/, "");
}

function setFor(dir) {
  const k = key(dir);
  if (!ACTIVE.has(k)) ACTIVE.set(k, new Map());
  return ACTIVE.get(k);
}

export function registerJob(dir, jobId, handle) {
  setFor(dir).set(String(jobId), handle);
}

export function unregisterJob(dir, jobId) {
  const set = setFor(dir);
  set.delete(String(jobId));
}

export function hasJob(dir, jobId) {
  return setFor(dir).has(String(jobId));
}

export function activeJobs(dir) {
  return [...setFor(dir).keys()];
}

export function clearJobsForTests(dir) {
  ACTIVE.delete(key(dir));
  QUEUES.delete(key(dir));
}

/** Serialize background jobs per workspace: one browser page target at a time. */
export function enqueueJob(dir, task) {
  const k = key(dir);
  const previous = QUEUES.get(k) || Promise.resolve();
  const next = previous.catch(() => undefined).then(task);
  QUEUES.set(k, next.catch(() => undefined));
  return next;
}
