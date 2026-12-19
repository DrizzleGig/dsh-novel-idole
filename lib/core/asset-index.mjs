import { fail, CODES } from "./errors.mjs";
import { nowIso } from "./time.mjs";

export const ASSET_INDEX_VERSION = 2;

function monthOf(iso) {
  const value = String(iso || "").slice(0, 7);
  return /^\d{4}-\d{2}$/.test(value) ? value : nowIso().slice(0, 7);
}

function segmentPath(month) {
  return `assets/index/${month}.json`;
}

function normalizeMeta(item, index) {
  if (!item || typeof item !== "object") return null;
  const indexedAt = String(item.indexedAt || item.capturedAt || item.publishedAt || "").trim() || nowIso();
  return { ...item, indexedAt, assetId: item.assetId || `a_${index}` };
}

function invalidIndex() {
  fail(CODES.PARSE_FAILED, "素材索引缺失或数量不符，已停止读写。请备份并从明细重建索引。");
}

function checkedSegments(manifest) {
  if (manifest?.version !== 2 || !Array.isArray(manifest.segments)) invalidIndex();
  const months = new Set();
  let total = 0;
  for (const entry of manifest.segments) {
    const {month, count} = entry || {};
    if (!/^\d{4}-\d{2}$/.test(month) || months.has(month) || !Number.isSafeInteger(count) || count < 0) invalidIndex();
    months.add(month);
    total += count;
  }
  if (manifest.count !== total) invalidIndex();
  return manifest.segments;
}

async function loadSegment(store, projectId, segment) {
  const data = await store.readJson(store.projectFile(projectId, segmentPath(segment.month)), null);
  if (data?.version !== ASSET_INDEX_VERSION || data?.month !== segment.month || !Array.isArray(data.assets) || data.assets.length !== segment.count ||
      data.assets.some(a => !a?.assetId || (a.projectId && a.projectId !== projectId)) ||
      new Set(data.assets.map(a => a.assetId)).size !== segment.count) invalidIndex();
  return data;
}

export async function readAssetIndex(store, projectId) {
  const manifest = await store.readJson(store.projectFile(projectId, "assets/index.json"), null);
  if (!manifest) invalidIndex();
  // v1: a single { assets: [] } array. Read-only fallback for pre-migration data.
  if (Array.isArray(manifest.assets)) {
    const assets = manifest.assets.map(normalizeMeta).filter(Boolean);
    return { version: 1, count: assets.length, segments: [], assets };
  }
  const segments = checkedSegments(manifest);
  const assets = [];
  for (const segment of segments) {
    const month = String(segment?.month || "");
    if (!/^\d{4}-\d{2}$/.test(month)) continue;
    const data = await loadSegment(store, projectId, segment);
    if (Array.isArray(data.assets)) {
      for (const item of data.assets) {
        const meta = normalizeMeta(item, assets.length);
        if (meta) assets.push(meta);
      }
    }
  }
  if (new Set(assets.map(a => a.assetId)).size !== manifest.count) invalidIndex();
  return {
    version: ASSET_INDEX_VERSION,
    count: Number(manifest.count) || assets.length,
    segments,
    assets,
  };
}

export async function writeAssetIndex(store, projectId, entries, { unlocked = false } = {}) {
  const groups = new Map();
  entries.forEach((entry, index) => {
    const meta = normalizeMeta(entry, index);
    if (!meta) return;
    const month = monthOf(meta.indexedAt);
    if (!groups.has(month)) groups.set(month, []);
    groups.get(month).push(meta);
  });
  const segments = [];
  for (const [month, items] of [...groups.entries()].sort(([a], [b]) => b.localeCompare(a))) {
    items.sort((a, b) => String(b.indexedAt).localeCompare(String(a.indexedAt)) || String(b.assetId).localeCompare(String(a.assetId)));
    const file = store.projectFile(projectId, segmentPath(month));
    const payload = { month, version: ASSET_INDEX_VERSION, assets: items };
    if (unlocked) await store.writeJsonUnlocked(file, payload);
    else await store.writeJson(file, payload);
    segments.push({ month, count: items.length, updatedAt: nowIso() });
  }
  const manifest = {
    version: ASSET_INDEX_VERSION,
    count: entries.length,
    segments,
    updatedAt: nowIso(),
  };
  const manifestFile = store.projectFile(projectId, "assets/index.json");
  if (unlocked) await store.writeJsonUnlocked(manifestFile, manifest);
  else await store.writeJson(manifestFile, manifest);
  return manifest;
}

export async function countAssets(store, projectId) {
  const manifest = await store.readJson(store.projectFile(projectId, "assets/index.json"), null);
  if (!manifest) return 0;
  if (Array.isArray(manifest.assets)) return manifest.assets.length;
  if (Number.isFinite(Number(manifest.count))) return Number(manifest.count);
  const index = await readAssetIndex(store, projectId);
  return index.assets.length;
}

/** Read only the month segments needed to fill one page (newest first). */
export async function readAssetPage(store, projectId, { snapshotAt = "", after = null, limit = 50, predicate = null } = {}) {
  const manifest = await store.readJson(store.projectFile(projectId, "assets/index.json"), null);
  if (!manifest) invalidIndex();
  const take = Math.max(1, Number(limit) || 50);
  const out = [];
  const accept = (item) => {
    const indexedAt = String(item.indexedAt || item.capturedAt || "");
    if (snapshotAt && indexedAt > snapshotAt) return false;
    if (after) {
      if (indexedAt > after.indexedAt) return false;
      if (indexedAt === after.indexedAt && String(item.assetId || "") >= after.id) return false;
    }
    return !predicate || predicate(item);
  };
  if (Array.isArray(manifest.assets)) {
    const entries = manifest.assets.map(normalizeMeta).filter(Boolean)
      .sort((a, b) => String(b.indexedAt).localeCompare(String(a.indexedAt)) || String(b.assetId).localeCompare(String(a.assetId)));
    for (const item of entries) {
      if (!accept(item)) continue;
      out.push(item);
      if (out.length > take) break;
    }
    return { items: out.slice(0, take), hasMore: out.length > take };
  }
  const segments = checkedSegments(manifest).slice()
    .sort((a, b) => String(b.month).localeCompare(String(a.month)));
  for (const segment of segments) {
    const month = String(segment?.month || "");
    if (!/^\d{4}-\d{2}$/.test(month)) continue;
    const data = await loadSegment(store, projectId, segment);
    const items = (Array.isArray(data.assets) ? data.assets : [])
      .map(normalizeMeta)
      .filter(Boolean)
      .sort((a, b) => String(b.indexedAt).localeCompare(String(a.indexedAt)) || String(b.assetId).localeCompare(String(a.assetId)));
    for (const item of items) {
      if (!accept(item)) continue;
      out.push(item);
      if (out.length > take) return { items: out.slice(0, take), hasMore: true };
    }
  }
  return { items: out, hasMore: false };
}
