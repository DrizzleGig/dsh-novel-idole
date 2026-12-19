import dns from "node:dns/promises";
import net from "node:net";
import { fail, CODES } from "./errors.mjs";

const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "spm",
  "spm_id_from",
  "from",
  "launchid",
  "luicode",
  "lfid",
  "share_from",
  "share_token",
  "share_medium",
  "share_plat",
  "share_session_id",
  "share_source",
  "share_tag",
  "timestamp",
  "unique_k",
  "vd_source",
  "wfr",
  "isappinstalled",
  "scene",
  "subscene",
]);

const SENSITIVE_PARAMS = new Set([
  "token",
  "access_token",
  "refresh_token",
  "id_token",
  "auth",
  "authorization",
  "signature",
  "sig",
  "expires",
  "expire",
  "ossaccesskeyid",
  "x-oss-signature",
  "x-oss-credential",
  "x-oss-security-token",
  "apikey",
  "api_key",
  "session",
  "sessionid",
  "csrf",
  "csrf_token",
  "ticket",
  "password",
  "passwd",
  "secret",
  "client_secret",
]);


const KNOWN_HOSTS = [
  "weibo.com",
  "weibo.cn",
  "bilibili.com",
  "b23.tv",
  "archiveofourown.org",
  "lofter.com",
  "jjwxc.net",
  "xiaohongshu.com",
  "xhslink.com",
  "douban.com",
  "doubanio.com",
  "wikipedia.org",
  "baike.baidu.com",
  "zhihu.com",
  "bilibili.tv",
];

export function detectPlatform(raw) {
  let host = "";
  try {
    host = new URL(String(raw ?? "")).hostname.toLowerCase();
  } catch {
    return "web";
  }
  if (host === "weibo.com" || host.endsWith(".weibo.com") || host === "weibo.cn" || host.endsWith(".weibo.cn")) return "weibo";
  if (host === "bilibili.com" || host.endsWith(".bilibili.com") || host === "b23.tv" || host === "bilibili.tv") return "bilibili";
  if (host === "archiveofourown.org" || host.endsWith(".archiveofourown.org") || host === "ao3.org") return "ao3";
  if (host === "lofter.com" || host.endsWith(".lofter.com")) return "lofter";
  if (host === "jjwxc.net" || host.endsWith(".jjwxc.net")) return "jjwxc";
  if (host === "xiaohongshu.com" || host.endsWith(".xiaohongshu.com") || host === "xhslink.com") return "xiaohongshu";
  if (host === "douban.com" || host.endsWith(".douban.com") || host === "doubanio.com") return "douban";
  return "web";
}

export function canonicalizeUrl(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return "";
  let url;
  try {
    url = new URL(text);
  } catch {
    return text;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return text;
  const platform = detectPlatform(text);
  url.hash = "";
  url.username = "";
  url.password = "";
  url.hostname = url.hostname.toLowerCase();
  let keep = [];
  for (const [key, value] of url.searchParams.entries()) {
    const lower = key.toLowerCase();
    if (TRACKING_PARAMS.has(lower) || SENSITIVE_PARAMS.has(lower) || /^x-(amz|goog|oss)-/.test(lower)) continue;
    keep.push([key, value]);
  }
  // Known platforms have stable public identifiers in the path; query params are
  // mostly tracking/session noise. B 站 keeps the part selector only.
  if (platform === "weibo" || platform === "ao3" || platform === "lofter") {
    keep = platform === "weibo" && !/\/(status|detail)\//.test(url.pathname) && !/^\/u\/\d+/.test(url.pathname)
      ? keep.filter(([key]) => ["mid", "id", "uid", "containerid", "q"].includes(key.toLowerCase()))
      : keep.filter(([key]) => ["mid", "id", "uid", "containerid"].includes(key.toLowerCase()));
  } else if (platform === "bilibili") {
    keep = keep.filter(([key]) => ["p", "reply"].includes(key.toLowerCase()));
  }
  keep.sort(([a], [b]) => a.localeCompare(b));
  url.search = "";
  for (const [key, value] of keep) url.searchParams.append(key, value);
  if (url.pathname.length > 1 && url.pathname.endsWith("/")) url.pathname = url.pathname.replace(/\/+$/, "");
  return url.toString();
}

/** Public URL used by UI, briefs and exports; never contains auth/tracking params. */
export function displayUrlFor(raw) {
  const text = String(raw ?? "").trim();
  if (!text) return "";
  try {
    const url = new URL(text);
    if (url.protocol !== "http:" && url.protocol !== "https:") return "";
  } catch {
    return "";
  }
  return canonicalizeUrl(text);
}

/** Accepts an asset-like object or a URL string. */
export function displayUrlOf(asset) {
  if (!asset) return "";
  if (typeof asset === "string") return displayUrlFor(asset);
  return displayUrlFor(asset.displayUrl || asset.canonicalUrl || asset.url || "");
}

/** Replace URLs embedded in free text with their public form. */
export function sanitizeUrlsInText(value) {
  return String(value ?? "").replace(/https?:\/\/[^\s"'<>\])]+/gi, match => {
    if (!/[?#@]/.test(match)) return match;
    return displayUrlFor(match) || "";
  });
}

// Only apply to data leaving the service. Local collectors still need signed URLs.
export function publicData(value) {
  if (typeof value === "string") return /https?:\/\//i.test(value) ? sanitizeUrlsInText(value) : value;
  if (Array.isArray(value)) return value.map(publicData);
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(Object.entries(value)
    .filter(([key]) => key !== "rawUrl")
    .map(([key, item]) => [key, publicData(item)]));
}

export function absoluteUrl(base, href) {
  try {
    return new URL(String(href ?? ""), String(base ?? "")).toString();
  } catch {
    return "";
  }
}

export function isPrivateAddress(address) {
  const value = String(address ?? "").toLowerCase();
  if (!value) return true;
  if (net.isIPv4(value)) {
    const parts = value.split(".").map(Number);
    if (parts[0] === 10) return true;
    if (parts[0] === 127) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    if (parts[0] >= 224) return true;
    return false;
  }
  if (net.isIPv6(value)) {
    if (value === "::1" || value === "::") return true;
    if (value.startsWith("fc") || value.startsWith("fd")) return true;
    if (value.startsWith("fe8") || value.startsWith("fe9") || value.startsWith("fea") || value.startsWith("feb")) return true;
    if (value.startsWith("::ffff:")) return isPrivateAddress(value.slice(7));
    return false;
  }
  return true;
}

function assertHostShape(hostname) {
  let host = String(hostname ?? "").toLowerCase();
  if (host.startsWith("[") && host.endsWith("]")) host = host.slice(1, -1);
  if (!host) fail(CODES.UNSAFE_URL, "URL 缺少主机名。");
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) {
    fail(CODES.UNSAFE_URL, `不允许访问本机/内网地址：${host}`);
  }
  if (net.isIP(host) && isPrivateAddress(host)) {
    fail(CODES.UNSAFE_URL, `不允许访问本机/内网地址：${host}`);
  }
  return host;
}

/** Synchronous shape check; still call resolvePublicHost before navigating. */
export function assertPublicHttpUrl(raw) {
  let url;
  try {
    url = new URL(String(raw ?? "").trim());
  } catch {
    fail(CODES.UNSAFE_URL, "不是合法的链接。");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    fail(CODES.UNSAFE_URL, "只允许 http/https 链接。");
  }
  if (url.username || url.password) {
    fail(CODES.UNSAFE_URL, "链接不能带账号密码。");
  }
  assertHostShape(url.hostname);
  return url;
}

export async function resolvePublicHost(raw) {
  const url = assertPublicHttpUrl(raw);
  const host = url.hostname.toLowerCase();
  if (net.isIP(host)) return url;
  let records;
  try {
    records = await dns.lookup(host, { all: true, verbatim: true });
  } catch {
    fail(CODES.UNSAFE_URL, `域名解析失败：${host}`);
  }
  for (const record of records) {
    if (isPrivateAddress(record.address)) {
      fail(CODES.UNSAFE_URL, `域名解析到内网地址，拒绝访问：${host}`);
    }
  }
  return url;
}

export function isKnownHost(raw) {
  try {
    const host = new URL(String(raw ?? "")).hostname.toLowerCase();
    return KNOWN_HOSTS.some((item) => host === item || host.endsWith(`.${item}`));
  } catch {
    return false;
  }
}

export function weiboIdFromUrl(raw) {
  const text = String(raw ?? "");
  let match = text.match(/\/status\/([A-Za-z0-9]+)/);
  if (match) return match[1];
  match = text.match(/\/detail\/(\d+)/);
  if (match) return match[1];
  match = text.match(/[?&]mid=(\d+)/);
  if (match) return match[1];
  match = text.match(/^(\d{15,20})$/);
  if (match) return match[1];
  return "";
}

export function weiboUidFromUrl(raw) {
  const text = String(raw ?? "");
  let match = text.match(/\/u\/(\d+)/);
  if (match) return match[1];
  match = text.match(/\/profile\/(\d+)/);
  if (match) return match[1];
  match = text.match(/[?&]uid=(\d+)/);
  if (match) return match[1];
  match = text.match(/^(\d{5,12})$/);
  if (match) return match[1];
  return "";
}

export function supertopicIdFromUrl(raw) {
  const text = String(raw ?? "");
  let match = text.match(/100808([0-9a-fA-F]{20,})/);
  if (match) return match[1];
  match = text.match(/^([0-9a-fA-F]{20,})$/);
  if (match) return match[1];
  return "";
}

export function ao3WorkIdFromUrl(raw) {
  const match = String(raw ?? "").match(/\/works\/(\d+)/);
  return match ? match[1] : "";
}

export function bilibiliVideoIdFromUrl(raw) {
  const text = String(raw ?? "");
  const bv = text.match(/(BV[0-9A-Za-z]{8,12})/);
  if (bv) return bv[1];
  const av = text.match(/(?:^|\/)(av\d+)/i);
  return av ? av[1].toLowerCase() : "";
}

export function hostOf(raw) {
  try {
    return new URL(String(raw ?? "")).hostname.toLowerCase();
  } catch {
    return "";
  }
}
