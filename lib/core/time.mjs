export function nowIso() {
  return new Date().toISOString();
}

export function dateOnly(value) {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toISOString().slice(0, 10);
}

/**
 * Weibo returns `Sun Nov 29 12:00:03 +0800 2026`, plus relative labels.
 * Return ISO string, or "" when it cannot be determined (never guess).
 */
export function parseWeiboTime(value, now = new Date()) {
  const text = String(value ?? "").trim();
  if (!text) return "";

  let match = text.match(/^刚刚$/);
  if (match) return now.toISOString();

  match = text.match(/^(\d{1,3})\s*秒前$/);
  if (match) return new Date(now.getTime() - Number(match[1]) * 1000).toISOString();

  match = text.match(/^(\d{1,3})\s*分钟前$/);
  if (match) return new Date(now.getTime() - Number(match[1]) * 60_000).toISOString();

  match = text.match(/^(\d{1,2})\s*小时前$/);
  if (match) return new Date(now.getTime() - Number(match[1]) * 3_600_000).toISOString();

  match = text.match(/^今天\s*(\d{1,2}):(\d{2})$/);
  if (match) {
    const date = new Date(now);
    date.setHours(Number(match[1]), Number(match[2]), 0, 0);
    return date.toISOString();
  }

  match = text.match(/^(\d{1,2})-(\d{1,2})\s+(\d{1,2}):(\d{2})$/);
  if (match) {
    const date = new Date(now.getFullYear(), Number(match[1]) - 1, Number(match[2]), Number(match[3]), Number(match[4]), 0, 0);
    if (date.getTime() > now.getTime() + 86_400_000) date.setFullYear(date.getFullYear() - 1);
    if (date.getMonth() !== Number(match[1]) - 1 || date.getDate() !== Number(match[2])
        || date.getHours() !== Number(match[3]) || date.getMinutes() !== Number(match[4])) return "";
    return date.toISOString();
  }

  const direct = new Date(text);
  if (!Number.isNaN(direct.getTime())) return direct.toISOString();

  match = text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})(?:[ T](\d{1,2}):(\d{2}))?/);
  if (match) {
    const date = new Date(
      Number(match[1]),
      Number(match[2]) - 1,
      Number(match[3]),
      Number(match[4] || 0),
      Number(match[5] || 0),
      0,
      0,
    );
    if (!Number.isNaN(date.getTime())) return date.toISOString();
  }

  return "";
}

export function parseUnixSeconds(value) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return "";
  const ms = number > 10_000_000_000 ? number : number * 1000;
  const date = new Date(ms);
  return Number.isNaN(date.getTime()) ? "" : date.toISOString();
}

export function formatDateTime(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value ?? "");
  const pad = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function relativeTime(value, now = new Date()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const diff = Math.max(0, now.getTime() - date.getTime());
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return "刚刚";
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`;
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`;
  if (diff < 30 * day) return `${Math.floor(diff / day)} 天前`;
  return date.toISOString().slice(0, 10);
}
