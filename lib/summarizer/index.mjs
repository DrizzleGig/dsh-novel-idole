import { scanText } from "../safety.mjs";
import { createHash } from "node:crypto";
import { isIP } from "node:net";
import { Readable } from "node:stream";
import { createBrotliDecompress, createGunzip, createInflate } from "node:zlib";
import { isPrivateAddress, sanitizeUrlsInText } from "../core/url.mjs";

export const SUMMARY_VERSION = "summary-v1";
export const SUMMARY_DISABLED = "disabled";
export const SUMMARY_OK = "ok";
export const SUMMARY_DEGRADED = "degraded";
export const SUMMARY_ERROR = "error";

export function normalizeEndpoint(value) {
  const raw = String(value ?? "").trim();
  if (!raw) return "";
  let url;
  try {
    url = new URL(raw);
  } catch {
    throw new Error("摘要 endpoint 不是合法 URL。");
  }
  if (url.protocol !== "https:") throw new Error("摘要 endpoint 必须是 HTTPS。");
  if (url.username || url.password || url.search || url.hash) throw new Error("摘要 endpoint 不能带账号、查询或片段。");
  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (host === "localhost" || host.endsWith(".localhost") || (isIP(host) && isPrivateAddress(host))) {
    throw new Error("摘要 endpoint 不能指向本机/内网。");
  }
  return url.href.replace(/\/+$/, "");
}

export function summarizeConfig(settings = {}) {
  const s = settings.summarizer || {};
  const clamp = (value, min, max, fallback) => {
    const parsed = value === undefined || value === null || value === "" ? NaN : Number(value);
    return Math.min(max, Math.max(min, Number.isFinite(parsed) ? parsed : fallback));
  };
  return {
    enabled: Boolean(s.enabled),
    endpoint: String(s.endpoint || ""),
    model: String(s.model || ""),
    keyRef: String(s.keyRef || "IDOLE_SUMMARIZER_API_KEY"),
    timeoutMs: clamp(s.timeoutMs, 1000, 60000, 15000),
    maxRawBytes: clamp(s.maxRawBytes, 65536, 1048576, 262144),
    maxDecodedBytes: clamp(s.maxDecodedBytes, 65536, 4194304, 1048576),
    maxIpAttempts: clamp(s.maxIpAttempts, 1, 5, 3),
    maxInputChars: clamp(s.maxInputChars, 500, 20000, 6000),
    maxItemChars: clamp(s.maxItemChars, 100, 2000, 500),
    maxItems: clamp(s.maxItems, 1, 30, 12),
    mapBatch: clamp(s.mapBatch, 1, 10, 4),
    maxOutputTokens: clamp(s.maxOutputTokens, 64, 8192, 2048),
    maxRequestsPerRun: clamp(s.maxRequestsPerRun, 1, 10, 4),
    maxRunMs: clamp(s.maxRunMs, 5000, 180000, 60000),
  };
}

function cleanText(value, max) {
  return sanitizeUrlsInText(String(value ?? ""))
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);
}

export function buildSummarySources(records, config = {}) {
  const maxItems = Math.min(30, Math.max(1, Number(config.maxItems) || 12));
  const maxItemChars = Math.min(2000, Math.max(100, Number(config.maxItemChars) || 500));
  const maxInputChars = Math.min(20000, Math.max(500, Number(config.maxInputChars) || 6000));
  const warnings = [];
  const sources = [];
  let used = 0;
  for (const record of Array.isArray(records) ? records : []) {
    if (sources.length >= maxItems) {
      warnings.push({ code: "max-items", message: `最多摘要 ${maxItems} 条，已截断。` });
      break;
    }
    const kind = ["asset", "candidate", "fanwork"].includes(record?.kind) ? record.kind : "";
    const id = String(record?.id || "").trim();
    if (!kind || !id) continue;
    const title = cleanText(record.title || "未命名", 120);
    const body = cleanText(record.text || record.excerpt || "", maxItemChars);
    if (!body) continue;
    const tags = (record.tags || []).slice(0, 10).map(tag => cleanText(tag, 60)).filter(Boolean);
    if ([title, body, ...tags].some(field => !scanText(field).ok)) {
      warnings.push({ code: "content-blocked", message: "已跳过包含隐私或其他阻断信息的条目。" });
      continue;
    }
    const remaining = maxInputChars - used;
    if (remaining < 80) {
      warnings.push({ code: "max-input", message: "输入字符预算已用完，后续条目不发送。" });
      break;
    }
    const text = body.slice(0, Math.min(maxItemChars, remaining));
    const token = `S${sources.length + 1}`;
    sources.push({ token, kind, id, title, text, tags });
    used += text.length;
  }
  if (!sources.length) warnings.push({ code: "empty", message: "没有可发送的短片段。" });
  return { sources, warnings, inputChars: used };
}

export function mapMessages(sources) {
  const payload = sources.map((item) => ({ sourceToken: item.token, title: item.title, text: item.text, tags: item.tags }));
  return [
    {
      role: "system",
      content: "你是资料摘要器。只依据用户提供的片段做压缩归纳，不编造事实、数字、作品或关系。只输出 JSON：{\"items\":[{\"sourceToken\":\"S1\",\"summary\":\"...\"}]}。每条 summary 不超过 120 字。",
    },
    { role: "user", content: JSON.stringify({ items: payload }) },
  ];
}

export function reduceMessages(items) {
  return [
    {
      role: "system",
      content: "你是资料摘要器。只压缩给定的条目摘要，不新增事实或数字。只输出 JSON：{\"items\":[{\"sourceToken\":\"S1\",\"summary\":\"...\"}]}。",
    },
    { role: "user", content: JSON.stringify({ items }) },
  ];
}

export function parseSummaryPayload(content, allowedTokens) {
  let data;
  try {
    data = JSON.parse(String(content || "").trim().replace(/^```json\s*/i, "").replace(/```$/, ""));
  } catch {
    return { ok: false, reason: "invalid-json", items: [] };
  }
  if (!Array.isArray(data?.items)) return { ok: false, reason: "invalid-shape", items: [] };
  const allowed = new Set(allowedTokens);
  const seen = new Set();
  const items = [];
  for (const item of data.items) {
    const token = String(item?.sourceToken || "");
    const summary = cleanText(item?.summary, 400);
    if (!allowed.has(token) || !summary || !scanText(summary).ok || seen.has(token)) continue;
    seen.add(token);
    items.push({ sourceToken: token, summary });
  }
  return { ok: items.length > 0, reason: items.length ? "" : "no-valid-items", items };
}

export async function callChat({ config, key, messages, signal, fetchImpl = fetch, transport = null }) {
  if (!config.endpoint) throw new Error("摘要 endpoint 未配置。");
  if (!config.model) throw new Error("摘要 model 未配置。");
  const base = normalizeEndpoint(config.endpoint);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Math.max(1000, config.timeoutMs));
  const onAbort = () => controller.abort();
  signal?.addEventListener?.("abort", onAbort, { once: true });
  let tooLarge = false;
  try {
    const payload = JSON.stringify({
      model: config.model,
      temperature: 0.2,
      max_tokens: Math.min(8192, Math.max(64, config.maxOutputTokens)),
      messages,
    });
    const headers = { "content-type": "application/json", authorization: `Bearer ${key}`, "accept-encoding": "gzip, deflate, br" };
    const response = transport
      ? await transport({ url: `${base}/chat/completions`, headers, body: payload, signal: controller.signal, maxAttempts: config.maxIpAttempts })
      : await fetchImpl(`${base}/chat/completions`, { method: "POST", headers, body: payload, signal: controller.signal, redirect: "error" });
    const status = Number(response.status || 0);
    const headerValue = response.headers?.get?.("content-length") ?? response.headers?.["content-length"];
    if (Number(headerValue) > (Number(config.maxRawBytes) || 262144)) {
      tooLarge = true;
      try { response.body?.destroy?.(); } catch { /* ignore */ }
      try { response.body?.cancel?.(); } catch { /* ignore */ }
      return { ok: false, reason: "response-too-large", status, content: "" };
    }
    if (status < 200 || status >= 300) {
      try { response.body?.destroy?.(); } catch { /* ignore */ }
      try { response.body?.cancel?.(); } catch { /* ignore */ }
      const code = status === 401 ? "unauthorized" : status === 429 ? "rate-limit" : status >= 300 && status < 400 ? "redirect-blocked" : "http-error";
      return { ok: false, reason: code, status, content: "" };
    }
    const read = await readLimitedBody(response, controller, { rawBytes: config.maxRawBytes || 262144, decodedBytes: config.maxDecodedBytes || 1048576 });
    if (read.tooLarge) {
      tooLarge = true;
      return { ok: false, reason: read.rawTooLarge ? "response-too-large" : "decoded-response-too-large", status, content: "" };
    }
    if (read.unsupportedEncoding) return { ok: false, reason: "unsupported-content-encoding", status, content: "" };
    let data;
    try {
      data = JSON.parse(read.text);
    } catch {
      return { ok: false, reason: "invalid-response-json", status, content: "" };
    }
    const content = data?.choices?.[0]?.message?.content;
    if (!content) return { ok: false, reason: "empty-response", status, content: "" };
    return { ok: true, reason: "", status, content: String(content), usage: data.usage || null };
  } catch (error) {
    if (signal?.aborted) return { ok: false, reason: "cancelled", content: "" };
    if (error?.name === "AbortError") return { ok: false, reason: "timeout", content: "" };
    return { ok: false, reason: "network-error", content: "" };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener?.("abort", onAbort);
  }
}

async function readLimitedBody(response, controller, limits = {}) {
  const rawLimit = Number(limits.rawBytes) || 262144;
  const decodedLimit = Number(limits.decodedBytes) || 1048576;
  const encoding = String(response.headers?.get?.("content-encoding") ?? response.headers?.["content-encoding"] ?? "").toLowerCase().trim();
  const compressed = ["gzip", "x-gzip", "deflate", "br"].includes(encoding);
  if (encoding && !compressed) return { unsupportedEncoding: true, tooLarge: false, text: "" };
  const limit = compressed ? decodedLimit : Math.min(rawLimit, decodedLimit);
  const chunks = [];
  let total = 0;
  let rawTotal = 0;
  let rawTooLarge = false;
  let source = null;
  let stream = null;
  if (response.body?.getReader) source = Readable.fromWeb(response.body);
  else if (response.body && typeof response.body[Symbol.asyncIterator] === "function") source = response.body;
  if (compressed && source) {
    const decoder = encoding === "br" ? createBrotliDecompress() : encoding === "deflate" ? createInflate() : createGunzip();
    source.on("data", (chunk) => {
      rawTotal += chunk.byteLength;
      if (rawTotal > rawLimit) {
        rawTooLarge = true;
        try { controller.abort(); } catch { /* ignore */ }
        try { source.destroy(); } catch { /* ignore */ }
        try { decoder.destroy(); } catch { /* ignore */ }
      }
    });
    source.pipe(decoder);
    stream = decoder;
  } else {
    stream = source;
  }
  if (!stream) return { tooLarge: false, text: "" };
  try {
    for await (const chunk of stream) {
      if (rawTooLarge) return { tooLarge: true, rawTooLarge: true, text: "" };
      const bytes = chunk instanceof Uint8Array ? chunk : new Uint8Array(chunk);
      total += bytes.byteLength;
      if (total > limit) {
        try { controller.abort(); } catch { /* ignore */ }
        try { stream.destroy?.(); } catch { /* ignore */ }
        try { source?.destroy?.(); } catch { /* ignore */ }
        return { tooLarge: true, rawTooLarge: rawTooLarge || !compressed, text: "" };
      }
      chunks.push(bytes);
    }
  } catch {
    return { tooLarge: false, text: "" };
  }
  const merged = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return { tooLarge: false, text: new TextDecoder().decode(merged) };
}

export function sourceFingerprint(source) {
  return createHash("sha256").update(`${source.kind}:${source.id}:${source.text}`).digest("hex").slice(0, 16);
}
