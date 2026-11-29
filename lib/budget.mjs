import { fail, CODES } from "./core/errors.mjs";

/**
 * Per-run request/time budget shared by all adapters. A missing budget means
 * "no enforcement" so pure adapter tests stay trivial.
 */
export function createBudget({ maxRequests = 80, maxRuntimeMs = 300000 } = {}) {
  const started = Date.now();
  let requests = 0;
  return {
    get requests() {
      return requests;
    },
    get elapsed() {
      return Date.now() - started;
    },
    check(label = "request") {
      if (Date.now() - started > maxRuntimeMs) {
        fail(CODES.LIMIT_EXCEEDED, `超过单轮时间上限（${Math.round(maxRuntimeMs / 1000)} 秒），已停止。`);
      }
      if (requests >= maxRequests) {
        fail(CODES.LIMIT_EXCEEDED, `超过单轮请求上限（${maxRequests} 次），已停止。`);
      }
      requests += 1;
      return { requests, label };
    },
    get expired() {
      return Date.now() - started > maxRuntimeMs || requests >= maxRequests;
    },
  };
}
