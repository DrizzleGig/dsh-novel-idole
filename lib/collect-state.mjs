export const COLLECT_STATUS = {
  OK_POPULATED: "ok_populated",
  OK_EMPTY: "ok_empty",
  RATE_LIMITED_OR_RISK: "rate_limited_or_risk",
  TRANSIENT_ERROR: "transient_error",
  MALFORMED: "malformed_or_changed",
};

export function classifyCollectorError(error) {
  const message = String(error?.message || "");
  const code = String(error?.code || "");
  const status = Number(error?.status || error?.httpStatus || 0);
  if (status === 403 || status === 412 || status === 418 || status === 429 || /风控|限流|验证码|登录|rate.?limit|forbidden|\b-?412\b/i.test(message)) {
    return COLLECT_STATUS.RATE_LIMITED_OR_RISK;
  }
  if (code === "EAI_AGAIN" || code === "ECONNRESET" || code === "ETIMEDOUT" || /timeout|network|fetch failed/i.test(message)) {
    return COLLECT_STATUS.TRANSIENT_ERROR;
  }
  if (/结构|解析|malformed|unexpected/i.test(message)) return COLLECT_STATUS.MALFORMED;
  return COLLECT_STATUS.TRANSIENT_ERROR;
}

export function decideCursor({ status, nextCursor = "", currentCursor = "", consecutiveEmpty = 0, emptyThreshold = 3 } = {}) {
  if (status === COLLECT_STATUS.OK_POPULATED) {
    return { status, cursor: nextCursor || currentCursor, consecutiveEmpty: 0, stop: false, advance: Boolean(nextCursor) };
  }
  if (status === COLLECT_STATUS.OK_EMPTY) {
    const count = consecutiveEmpty + 1;
    return { status, cursor: currentCursor, consecutiveEmpty: count, stop: count >= emptyThreshold, advance: false };
  }
  if (status === COLLECT_STATUS.RATE_LIMITED_OR_RISK) {
    return { status, cursor: currentCursor, consecutiveEmpty, stop: true, advance: false, frozen: true };
  }
  return { status, cursor: currentCursor, consecutiveEmpty, stop: true, advance: false };
}
