import fs from "node:fs/promises";
import path from "node:path";
import { nowIso } from "../core/time.mjs";
import { readAssetIndex, writeAssetIndex } from "../core/asset-index.mjs";
import {
  normalizeAsset,
  assetMeta,
  normalizeSource,
  normalizeBrief,
  normalizeSettings,
  DEFAULT_SETTINGS,
} from "../schema.mjs";

async function readJson(store, file, fallback) {
  // Store.readJson already returns the fallback only for ENOENT; any parse or
  // permission error must abort the migration instead of overwriting data.
  return store.readJson(file, fallback);
}

async function migrateProject(store, projectId) {
  const indexFile = store.projectFile(projectId, "assets/index.json");
  const old = await readJson(store, indexFile, null);
  let metas = [];
  if (old && Array.isArray(old.assets)) {
    for (const item of old.assets) {
      if (!item || typeof item !== "object") continue;
      let full = item;
      if (item.assetId) {
        full = await readJson(store, store.projectFile(projectId, path.join("assets", "items", `${item.assetId}.json`)), item);
      }
      const normalized = normalizeAsset({ ...full, projectId, assetId: item.assetId || full.assetId });
      normalized.indexedAt = item.indexedAt || normalized.capturedAt || nowIso();
      if (normalized.assetId) {
        await store.writeJson(store.projectFile(projectId, path.join("assets", "items", `${normalized.assetId}.json`)), normalized);
        metas.push(assetMeta(normalized));
      }
    }
    await writeAssetIndex(store, projectId, metas, { unlocked: true });
  } else if (old && old.version === 2) {
    const current = await readAssetIndex(store, projectId);
    metas = current.assets;
  }

  const sourceFile = store.projectFile(projectId, "sources.json");
  const sourceData = await readJson(store, sourceFile, { sources: [] });
  const sources = (sourceData.sources || []).map((item) => normalizeSource(item, null));
  await store.writeJson(sourceFile, { sources });

  const briefIndex = await readJson(store, store.projectFile(projectId, "briefs/index.json"), { briefs: [] });
  for (const entry of briefIndex.briefs || []) {
    const file = store.projectFile(projectId, path.join("briefs", `${entry.briefId}.json`));
    const brief = await readJson(store, file, null);
    if (!brief) continue;
    await store.writeJson(file, normalizeBrief(brief));
  }

  await fs.mkdir(store.projectFile(projectId, path.join("candidates", "items")), { recursive: true });
  const candidateFile = store.projectFile(projectId, "candidates/index.json");
  const candidateData = await readJson(store, candidateFile, { candidates: [] });
  if (!Array.isArray(candidateData.candidates)) await store.writeJson(candidateFile, { candidates: [] });

  return { assets: metas.length, sources: sources.length, briefs: (briefIndex.briefs || []).length };
}

export async function migrateV1ToV2(store) {
  const projects = await store.listProjects();
  const summary = [];
  for (const project of projects) {
    summary.push({ projectId: project.projectId, ...(await migrateProject(store, project.projectId)) });
  }
  const settings = normalizeSettings({ ...DEFAULT_SETTINGS, ...(await store.getSettings()) });
  await store.writeJson("settings.json", settings);
  await store.writeJson("meta.json", {
    schemaVersion: 2,
    pluginVersion: "0.2.0",
    migratedAt: nowIso(),
    from: 1,
  });
  return summary;
}
