import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { fail, CODES } from "./core/errors.mjs";
import { nowIso } from "./core/time.mjs";

export const MEDIA_LIMITS = {
  maxItemsPerAsset: 6,
  maxImageBytes: 10 * 1024 * 1024,
  maxAudioBytes: 50 * 1024 * 1024,
  timeoutMs: 30000,
};

const IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);
const AUDIO_TYPES = new Set(["audio/mpeg", "audio/mp4", "audio/wav", "audio/ogg"]);
const MIME_ALIASES = {
  "image/jpg": "image/jpeg",
  "audio/x-wav": "audio/wav",
  "audio/wave": "audio/wav",
  "audio/x-m4a": "audio/mp4",
  "audio/mp3": "audio/mpeg",
  "audio/x-mpeg": "audio/mpeg",
};

function normalizeMime(value) {
  const mime = String(value || "").split(";")[0].trim().toLowerCase();
  return MIME_ALIASES[mime] || mime;
}

function detectMagic(data) {
  const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47) return "image/png";
  if (bytes.length >= 6 && bytes.subarray(0, 4).toString("ascii") === "GIF8") return "image/gif";
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WEBP") return "image/webp";
  if (bytes.length >= 4 && bytes.subarray(0, 4).toString("ascii") === "OggS") return "audio/ogg";
  if (bytes.length >= 4 && bytes.subarray(0, 3).toString("ascii") === "ID3") return "audio/mpeg";
  if (bytes.length >= 2 && bytes[0] === 0xff && (bytes[1] & 0xe0) === 0xe0) return "audio/mpeg";
  if (bytes.length >= 12 && bytes.subarray(4, 8).toString("ascii") === "ftyp") return "audio/mp4";
  if (bytes.length >= 12 && bytes.subarray(0, 4).toString("ascii") === "RIFF" && bytes.subarray(8, 12).toString("ascii") === "WAVE") return "audio/wav";
  return "";
}

function extensionFor(mime) {
  return { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "audio/mpeg": "mp3", "audio/mp4": "m4a", "audio/wav": "wav", "audio/ogg": "ogg" }[mime] || "bin";
}

async function readBoundedBody(response, limit) {
  if (!response.body?.getReader) {
    const bytes = new Uint8Array(await response.arrayBuffer());
    if (bytes.byteLength > limit) return { tooLarge: true, bytes };
    return { tooLarge: false, bytes };
  }
  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > limit) {
        try { await reader.cancel(); } catch { /* ignore */ }
        return { tooLarge: true, bytes: null };
      }
      chunks.push(value);
    }
  } finally {
    try { reader.releaseLock(); } catch { /* ignore */ }
  }
  const bytes = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return { tooLarge: false, bytes };
}

export async function downloadAssetMedia({ store, projectId, assetId, indices = [], validateUrl = null, fetchImpl = fetch, signal = null, limits = MEDIA_LIMITS } = {}) {
  const asset = await store.readStoredAsset(projectId, assetId);
  const media = Array.isArray(asset.media) ? asset.media : [];
  const selected = (Array.isArray(indices) ? indices : []).filter((idx) => Number.isInteger(idx) && idx >= 0 && idx < media.length).slice(0, limits.maxItemsPerAsset);
  if (!selected.length) fail(CODES.BAD_INPUT, "没有选择要下载的媒体。");
  const folder = path.join(store.root, "projects", projectId, "media", asset.assetId);
  const results = [];
  const nextMedia = media.slice();
  const cancelled = () => Boolean(signal?.aborted || signal?.cancelled);
  for (const index of selected) {
    const item = media[index];
    const url = String(item?.url || "");
    if (!/^https:\/\//i.test(url)) { results.push({ index, status: "rejected_url" }); continue; }
    if (cancelled()) { results.push({ index, status: "cancelled" }); break; }
    const controller = new AbortController();
    const onAbort = () => { try { controller.abort(); } catch { /* ignore */ } };
    if (typeof signal?.addEventListener === "function") signal.addEventListener("abort", onAbort, { once: true });
    const timer = setTimeout(() => controller.abort(), limits.timeoutMs);
    try {
      if (validateUrl) await validateUrl(url);
      if (cancelled()) { results.push({ index, status: "cancelled" }); break; }
      const response = await fetchImpl(url, { signal: controller.signal, redirect: "error" });
      if (!response.ok) { results.push({ index, status: `http-${response.status}` }); continue; }
      const contentType = normalizeMime(response.headers.get("content-type"));
      const allowed = IMAGE_TYPES.has(contentType) || AUDIO_TYPES.has(contentType);
      if (!allowed) { results.push({ index, status: "rejected_mime" }); continue; }
      const limit = AUDIO_TYPES.has(contentType) ? limits.maxAudioBytes : limits.maxImageBytes;
      const declared = Number(response.headers.get("content-length"));
      if (Number.isFinite(declared) && declared > limit) { results.push({ index, status: "too-large" }); continue; }
      const read = await readBoundedBody(response, limit);
      if (read.tooLarge) { results.push({ index, status: "too-large" }); continue; }
      const bytes = read.bytes;
      if (cancelled()) { results.push({ index, status: "cancelled" }); break; }
      if (bytes.byteLength > limit) { results.push({ index, status: "too-large" }); continue; }
      const magic = detectMagic(bytes);
      if (!magic) { results.push({ index, status: "rejected_magic" }); continue; }
      if (magic !== contentType) { results.push({ index, status: "mime-mismatch" }); continue; }
      const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 12);
      const filename = `${index}-${hash}.${extensionFor(magic)}`;
      const target = path.join(folder, filename);
      const part = `${target}.part`;
      await store.projectAccess(projectId, async () => {
        await store.readStoredAsset(projectId, assetId);
        await fs.mkdir(folder, { recursive: true });
        await fs.writeFile(part, bytes);
        try {
          if (!cancelled()) await fs.rename(part, target);
        } finally {
          await fs.rm(part, { force: true });
        }
      });
      if (cancelled()) { results.push({ index, status: "cancelled" }); break; }
      nextMedia[index] = { ...item, localPath: path.relative(store.root, target).split(path.sep).join("/"), bytes: bytes.byteLength, contentType: magic, downloadedAt: nowIso() };
      results.push({ index, status: "ok", localPath: nextMedia[index].localPath, bytes: bytes.byteLength, contentType: magic });
    } catch (error) {
      results.push({ index, status: error?.name === "AbortError" ? "cancelled" : "failed" });
    } finally {
      clearTimeout(timer);
      if (typeof signal?.removeEventListener === "function") signal.removeEventListener("abort", onAbort);
    }
  }
  if (!cancelled() && results.some((item) => item.status === "ok")) {
    await store.updateAsset(projectId, asset.assetId, { media: nextMedia });
  }
  return { assetId: asset.assetId, results, cancelled: cancelled() };
}
