import { createHash } from "node:crypto";
import { fail, CODES } from "./errors.mjs";

const VERSION = 1;

export function filterHash(filter = {}) {
  const stable = JSON.stringify({
    platform: filter.platform || "",
    classification: filter.classification || "",
    tag: filter.tag || "",
    query: filter.query || "",
    includeStale: filter.includeStale !== false,
    kind: filter.kind || "",
    status: filter.status || "",
  });
  return createHash("sha256").update(stable).digest("hex").slice(0, 16);
}

export function encodePageCursor({ kind, hash, snapshotAt, after }) {
  const payload = {
    v: VERSION,
    kind: String(kind || "assets"),
    filterHash: String(hash || ""),
    snapshotAt: String(snapshotAt || ""),
    after: { indexedAt: String(after?.indexedAt || ""), id: String(after?.id || "") },
  };
  return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}

export function decodePageCursor(token, { kind, hash, snapshotAt } = {}) {
  if (!token) return null;
  let payload;
  try {
    payload = JSON.parse(Buffer.from(String(token), "base64url").toString("utf8"));
  } catch {
    fail(CODES.PAGE_CURSOR_INVALID, "分页游标无法解析，请从第一页重新加载。");
  }
  if (!payload || payload.v !== VERSION || !payload.after?.indexedAt || !payload.after?.id) {
    fail(CODES.PAGE_CURSOR_INVALID, "分页游标版本或结构不正确，请从第一页重新加载。");
  }
  if (kind && payload.kind !== kind) {
    fail(CODES.PAGE_CURSOR_INVALID, "分页游标与当前列表类型不匹配，请从第一页重新加载。");
  }
  if (hash && payload.filterHash !== hash) {
    fail(CODES.PAGE_CURSOR_INVALID, "筛选条件已变化，请从第一页重新加载。");
  }
  if (snapshotAt && payload.snapshotAt !== snapshotAt) {
    fail(CODES.PAGE_CURSOR_INVALID, "数据快照已变化，请从第一页重新加载。");
  }
  return payload;
}
