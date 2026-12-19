import { createHash } from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { ids, newId } from "./core/ids.mjs";
import { fail, CODES } from "./core/errors.mjs";
import { nowIso, dateOnly } from "./core/time.mjs";
import { publicData, displayUrlOf, sanitizeUrlsInText } from "./core/url.mjs";
import { readAssetIndex, readAssetPage, writeAssetIndex, countAssets } from "./core/asset-index.mjs";
import { filterHash, encodePageCursor, decodePageCursor } from "./core/page-cursor.mjs";
import { withWorkspaceLock } from "./core/workspace-lock.mjs";
import { withProjectFiles, assetTransaction, recordTransaction } from "./core/project-files.mjs";
import { retention } from "./core/retention.mjs";
import { runMigrations } from "./migrations/index.mjs";
import {
  DEFAULT_SETTINGS,
  normalizeSettings,
  normalizeProject,
  normalizeSubject,
  normalizeCp,
  normalizeAsset,
  assetMeta,
  normalizeCandidate,
  normalizeClaim,
  normalizeEvent,
  normalizeFanwork,
  normalizeBrief,
  normalizeSource,
} from "./schema.mjs";

const ROOT = ".dsh-novel-idole";
const PROJECT_ID_RE = /^p_[a-z0-9_]+$/;

function plainText(value, max) {
  return String(value ?? "").trim().slice(0, max);
}

function cleanId(value, prefix, label) {
  const id = String(value ?? "").trim();
  if (!new RegExp(`^${prefix}_[a-z0-9_]+$`).test(id)) fail(CODES.BAD_INPUT, `${label} 无效。`);
  return id;
}

function localId(value, prefix, label) {
  return cleanId(value, prefix, label);
}

function publicRecord(record) {
  if (!record || typeof record !== "object") return record;
  const { rawUrl: _rawUrl, ...rest } = record;
  const url = displayUrlOf(record);
  return {
    ...publicData(rest),
    url,
    displayUrl: url,
    canonicalUrl: url,
    sourceQuery: sanitizeUrlsInText(rest.sourceQuery || ""),
    note: sanitizeUrlsInText(rest.note || ""),
  };
}

function publicSource(source) {
  if (!source || typeof source !== "object") return source;
  const { rawUrl: _rawUrl, ...rest } = source;
  const url = displayUrlOf(source) || String(source.url || "");
  return publicData({ ...rest, url, displayUrl: displayUrlOf(source) });
}

function profileUid(account) {
  try {
    const url = new URL(account.url);
    if (account.platform === "weibo" && /(^|\.)weibo\.(cn|com)$/.test(url.hostname)) {
      return url.pathname.match(/^\/(?:u\/|profile\/)?(\d+)\/?$/)?.[1];
    }
    if (account.platform === "bilibili" && url.hostname === "space.bilibili.com") {
      return url.pathname.match(/^\/(\d+)\/?$/)?.[1];
    }
  } catch { /* No canonical profile. */ }
  return "";
}

function sourceKey(source) {
  const { platform, kind, url, type = "all", engine = "bing" } = source;
  return JSON.stringify([platform, kind, url, platform === "web" ? engine : "", platform === "weibo" ? type : ""]);
}

// A comment's URL can be the shared parent post. Only the comment ID is unique.
function identityKeys(asset) {
  const stable = asset.platformId ? asset.platform + ":" + asset.platformId : "";
  if (stable && asset.kind === "comment") return ["comment:" + stable];
  const keys = [stable, asset.canonicalUrl && "url:" + asset.canonicalUrl].filter(Boolean);
  return keys.length || !asset.hash ? keys : ["hash:" + asset.hash];
}

async function exists(target) {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

export function activeJob(job) {
  return ["queued", "running", "cancel-requested"].includes(job?.status);
}

export class IdoleStore {
  constructor(dir) {
    this.dir = path.resolve(String(dir || "."));
    this.root = path.join(this.dir, ROOT);
  }

  async init() {
    return withWorkspaceLock(this.dir, "initialize", () => this.initialize());
  }

  async initialize() {
    await fs.mkdir(this.root, { recursive: true });
    await fs.mkdir(path.join(this.root, "projects"), { recursive: true });
    await fs.mkdir(path.join(this.root, "jobs"), { recursive: true });
    await fs.mkdir(path.join(this.root, "logs"), { recursive: true });
    await fs.mkdir(path.join(this.root, "cache"), { recursive: true });
    await fs.mkdir(path.join(this.root, "browser"), { recursive: true });
    if (!(await exists(path.join(this.root, "projects.json")))) {
      await this.writeJson("projects.json", { version: 1, projects: [] });
    }
    if (!(await exists(path.join(this.root, "settings.json")))) {
      await this.writeJson("settings.json", normalizeSettings(DEFAULT_SETTINGS));
    }
    await runMigrations(this);
    if ((await this.getSettings()).retention.auto) {
      await retention(this, {apply:true, automatic:true}).catch(error =>
        this.writeJson("retention-error.json", {at:nowIso(), message:error.message}));
    }
    return this;
  }

  rel(...parts) {
    return path.join(this.root, ...parts);
  }

  projectDir(projectId) {
    const id = cleanId(projectId, "p", "projectId");
    const dir = path.join(this.root, "projects", id);
    const resolved = path.resolve(dir);
    if (!resolved.startsWith(path.resolve(path.join(this.root, "projects")) + path.sep)) {
      fail(CODES.BAD_INPUT, "项目路径越界。");
    }
    return resolved;
  }

  projectFile(projectId, name) {
    return path.join(this.projectDir(projectId), name);
  }

  withLock(file, task) {
    const relative = path.relative(this.root, file).split(path.sep).join("/");
    const key = createHash("sha256").update(relative.toLowerCase()).digest("hex");
    // Always take the project lock before a file lock, including single-file writers.
    const lock = () => withWorkspaceLock(this.dir, "json-" + key, task);
    const [scope, id] = relative.split("/");
    return scope === "projects" && PROJECT_ID_RE.test(id) ? this.projectAccess(id, lock) : lock();
  }

  async readJson(relPath, fallback) {
    const file = path.isAbsolute(relPath) ? relPath : this.rel(relPath);
    try {
      const raw = await fs.readFile(file, "utf8");
      return JSON.parse(raw);
    } catch (error) {
      if (error?.code === "ENOENT") return fallback;
      if (error instanceof SyntaxError) fail(CODES.PARSE_FAILED, `JSON 解析失败：${file}`);
      throw error;
    }
  }

  async writeJson(relPath, value) {
    const file = path.isAbsolute(relPath) ? relPath : this.rel(relPath);
    const key = file;
    return this.withLock(key, async () => {
      await this.writeJsonUnlocked(file, value);
    });
  }

  projectAccess(id, task) {
    return withProjectFiles(this, id, task);
  }

  async writeJsonUnlocked(file, value) {
    const [id] = path.relative(this.rel("projects"), file).split(path.sep);
    if (PROJECT_ID_RE.test(id)) return this.projectAccess(id, () => this.writeAtomic(file, value));
    return this.writeAtomic(file, value);
  }

  async writeAtomic(file, value) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
    try {
      await fs.writeFile(tmp, JSON.stringify(value, null, 2) + "\n", "utf8");
      for (let attempt = 0; ; attempt++) {
        try {
          await fs.rename(tmp, file);
          return;
        } catch (error) {
          if (attempt >= 4 || !["EBUSY", "EPERM", "EACCES"].includes(error.code)) throw error;
          await new Promise(resolve => setTimeout(resolve, 10 * 2 ** attempt));
        }
      }
    } catch (error) {
      await fs.rm(tmp, { force: true }).catch(() => {});
      throw error;
    }
  }

  async updateJson(relPath, fallback, updater) {
    const file = path.isAbsolute(relPath) ? relPath : this.rel(relPath);
    return this.withLock(file, async () => {
      const current = await this.readJson(file, fallback);
      const next = await updater(current);
      if (next !== current) await this.writeJsonUnlocked(file, next);
      return next;
    });
  }

  async ensureProject(projectId) {
    const project = await this.getProject(projectId);
    if (!project) fail(CODES.NOT_FOUND, `项目不存在：${projectId}`);
    return project;
  }

  // ---- projects -----------------------------------------------------------

  async listProjects() {
    const index = await this.readJson("projects.json", { version: 1, projects: [] });
    const out = [];
    for (const item of Array.isArray(index.projects) ? index.projects : []) {
      const project = await this.readJson(this.projectFile(item.projectId, "project.json"), null);
      if (project) out.push({ ...item, ...project });
    }
    out.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
    return out;
  }

  async createProject(input) {
    const project = normalizeProject({ ...input, projectId: "" }, null);
    project.projectId = ids.project();
    // The ID is new. Publish it to the shared index only after its files exist.
    const dir = this.projectDir(project.projectId);
    await fs.mkdir(dir);
    const initial = {
      "subjects.json": { subjects: [] },
      "cps.json": { cps: [] },
      "claims.json": { claims: [] },
      "events.json": { events: [] },
      "sources.json": { sources: [] },
      "assets/index.json": { version: 2, count: 0, segments: [], updatedAt: nowIso() },
      "candidates/index.json": { candidates: [] },
      "fanworks/index.json": { fanworks: [] },
      "briefs/index.json": { briefs: [] },
    };
    const folders = ["assets/items", "assets/trash", "assets/index", "candidates/items", "fanworks/items", "exports"];
    const writes = await Promise.allSettled([
      ...folders.map(folder => fs.mkdir(path.join(dir, folder), { recursive: true })),
      ...Object.entries(initial).map(([name, data]) => this.writeAtomic(path.join(dir, name), data)),
    ]);
    const failed = writes.find(item => item.status === "rejected");
    if (failed) throw failed.reason;
    await this.writeAtomic(path.join(dir, "project.json"), project);
    await this.updateJson("projects.json", { version: 1, projects: [] }, (index) => {
      const projects = Array.isArray(index.projects) ? index.projects : [];
      projects.unshift(this.projectSummary(project));
      return { version: 1, projects };
    });
    return project;
  }

  projectSummary(project) {
    return {
      projectId: project.projectId,
      title: project.title,
      type: project.type,
      fandom: project.fandom,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    };
  }

  async getProject(projectId) {
    if (!PROJECT_ID_RE.test(String(projectId ?? ""))) return null;
    return this.readJson(this.projectFile(projectId, "project.json"), null);
  }

  async updateProject(projectId, patch) {
    return withWorkspaceLock(this.dir, "project-" + cleanId(projectId, "p", "projectId"), () => this.updateProjectLocked(projectId, patch));
  }

  async updateProjectLocked(projectId, patch) {
    const existing = await this.ensureProject(projectId);
    const project = normalizeProject({ ...patch, projectId }, existing);
    await this.writeJson(this.projectFile(projectId, "project.json"), project);
    await this.updateJson("projects.json", { version: 1, projects: [] }, (index) => {
      const projects = (Array.isArray(index.projects) ? index.projects : []).map((item) =>
        item.projectId === projectId ? this.projectSummary(project) : item,
      );
      return { version: 1, projects };
    });
    return project;
  }

  async deleteProject(projectId) {
    return withWorkspaceLock(this.dir, "project-" + cleanId(projectId, "p", "projectId"), () => this.deleteProjectLocked(projectId));
  }

  async deleteProjectLocked(projectId) {
    const existing = await this.ensureProject(projectId);
    await this.projectAccess(projectId, () => fs.rm(this.projectDir(projectId), { recursive: true, force: true }));
    await this.updateJson("projects.json", { version: 1, projects: [] }, (index) => ({
      version: 1,
      projects: (Array.isArray(index.projects) ? index.projects : []).filter((item) => item.projectId !== projectId),
    }));
    return existing;
  }

  // ---- subjects / cps -----------------------------------------------------

  async listSubjects(projectId) {
    await this.ensureProject(projectId);
    const data = await this.readJson(this.projectFile(projectId, "subjects.json"), { subjects: [] });
    return Array.isArray(data.subjects) ? data.subjects : [];
  }

  async saveSubject(projectId, input, appendAccount = null) {
    await this.ensureProject(projectId);
    return this.updateJson(this.projectFile(projectId, "subjects.json"), { subjects: [] }, (data) => {
      const subjects = Array.isArray(data.subjects) ? data.subjects.slice() : [];
      const existingIndex = input.subjectId ? subjects.findIndex((item) => item.subjectId === input.subjectId) : -1;
      const existing = existingIndex >= 0 ? subjects[existingIndex] : null;
      if (appendAccount && !existing) fail(CODES.NOT_FOUND, "人物不存在。");
      const matches = (a, b) => {
        const uid = account => account.uid || profileUid(account);
        return a.platform === b.platform && ((uid(a) && uid(a) === uid(b)) || (a.url && a.url === b.url));
      };
      if (appendAccount) {
        const accounts = [...(existing.accounts || [])];
        if (!accounts.some(item => matches(appendAccount, item))) accounts.push(appendAccount);
        input = { ...existing, accounts };
      }
      const subject = normalizeSubject(input, existing);
      for (const account of subject.accounts) {
        const profile = profileUid(account);
        if (profile && account.uid && profile !== account.uid) fail(CODES.CONFLICT, "主页地址和 UID 不一致。");
        const owner = subjects.find(item => item !== existing && item.accounts?.some(other => matches(account, other)));
        if (owner) fail(CODES.IDENTITY_CONFLICT, "该账号已绑定到「" + owner.name + "」，请先解绑。");
      }
      if (!subject.subjectId) subject.subjectId = ids.subject();
      if (existingIndex >= 0) subjects[existingIndex] = subject;
      else subjects.push(subject);
      return { subjects };
    }).then((data) => data.subjects.find((item) => item.subjectId === input.subjectId) || data.subjects[data.subjects.length - 1]);
  }

  async deleteSubject(projectId, subjectId) {
    await this.ensureProject(projectId);
    const before = await this.listSubjects(projectId);
    const target = before.find((item) => item.subjectId === subjectId);
    if (!target) fail(CODES.NOT_FOUND, "人物不存在。");
    await this.updateJson(this.projectFile(projectId, "subjects.json"), { subjects: [] }, (data) => ({
      subjects: (data.subjects || []).filter((item) => item.subjectId !== subjectId),
    }));
    return target;
  }

  async listCps(projectId) {
    await this.ensureProject(projectId);
    const data = await this.readJson(this.projectFile(projectId, "cps.json"), { cps: [] });
    return Array.isArray(data.cps) ? data.cps : [];
  }

  async saveCp(projectId, input) {
    await this.ensureProject(projectId);
    const data = await this.updateJson(this.projectFile(projectId, "cps.json"), { cps: [] }, (current) => {
      const cps = Array.isArray(current.cps) ? current.cps.slice() : [];
      const index = input.cpId ? cps.findIndex((item) => item.cpId === input.cpId) : -1;
      const existing = index >= 0 ? cps[index] : null;
      const cp = normalizeCp(input, existing);
      if (!cp.cpId) cp.cpId = ids.cp();
      if (index >= 0) cps[index] = cp;
      else cps.push(cp);
      return { cps };
    });
    return data.cps.find((item) => item.cpId === input.cpId) || data.cps[data.cps.length - 1];
  }

  async deleteCp(projectId, cpId) {
    await this.ensureProject(projectId);
    const before = await this.listCps(projectId);
    const target = before.find((item) => item.cpId === cpId);
    if (!target) fail(CODES.NOT_FOUND, "CP 不存在。");
    await this.updateJson(this.projectFile(projectId, "cps.json"), { cps: [] }, (data) => ({
      cps: (data.cps || []).filter((item) => item.cpId !== cpId),
    }));
    return target;
  }

  // ---- assets -------------------------------------------------------------

  async rebuildAssetIndex(projectId) {
    return this.projectAccess(projectId, async () => {
      const root = this.projectDir(projectId);
      const items = path.join(root, "assets/items");
      const entries = [];
      for (const entry of await fs.readdir(items, { withFileTypes: true })) {
        if (!entry.name.endsWith(".json")) continue;
        if (!entry.isFile() || !/^a_[a-z0-9_]+\.json$/.test(entry.name)) fail(CODES.CONFLICT, "素材明细文件名不合法。");
        const asset = await this.readJson(path.join(items, entry.name), null);
        if (asset?.projectId !== projectId || asset.assetId + ".json" !== entry.name) fail(CODES.CONFLICT, "素材归属或 ID 不符。");
        entries.push(assetMeta(asset));
      }
      const manifest = this.projectFile(projectId, "assets/index.json");
      const old = await this.readJson(manifest, null).catch(error => {
        if (error.code !== CODES.PARSE_FAILED) throw error;
      });
      if (old?.count > entries.length) fail(CODES.CONFLICT, "明细数量少于原清单，需先核对备份。");
      const backup = await fs.mkdtemp(path.join(root, "index-backup-"));
      if (await exists(manifest)) await fs.copyFile(manifest, path.join(backup,"index.json"));
      const folder = path.join(root,"assets/index");
      if (await exists(folder)) await fs.cp(folder, path.join(backup,"index"), {recursive:true});
      await assetTransaction(this, projectId, [], entries, async () => {
        await writeAssetIndex(this, projectId, entries, {unlocked:true});
        const check = await readAssetIndex(this, projectId);
        const ids = new Set(check.assets.map(item => item.assetId));
        if (ids.size !== entries.length || entries.some(item => !ids.has(item.assetId))) fail(CODES.CONFLICT, "重建索引核对失败。");
      });
      return { count: entries.length, backup };
    });
  }

  async listAssets(projectId, filter = {}) {
    return this.projectAccess(projectId, async () => {
      await this.ensureProject(projectId);
      const index = await readAssetIndex(this, projectId);
      let assets = Array.isArray(index.assets) ? index.assets.slice() : [];
      if (filter.platform) assets = assets.filter((item) => item.platform === filter.platform);
      if (filter.classification) assets = assets.filter((item) => item.classification === filter.classification);
      if (filter.tag) assets = assets.filter((item) => (item.tags || []).includes(filter.tag));
      if (filter.query) {
        const query = String(filter.query).toLowerCase();
        assets = assets.filter((item) =>
          `${item.excerpt || ""} ${item.authorName || ""} ${(item.tags || []).join(" ")}`.toLowerCase().includes(query),
        );
      }
      if (filter.includeStale === false) assets = assets.filter((item) => !item.stale);
      assets.sort((a, b) => String(b.indexedAt || b.publishedAt || b.capturedAt || "").localeCompare(String(a.indexedAt || a.publishedAt || a.capturedAt || "")) || String(b.assetId || "").localeCompare(String(a.assetId || "")));
      const limit = Math.min(1000, Math.max(1, Number(filter.limit) || 200));
      return (filter.all ? assets : assets.slice(0, limit)).map(publicRecord);
    });
  }

  async listAssetsPage(projectId, filter = {}) {
    return this.projectAccess(projectId, async () => {
      await this.ensureProject(projectId);
      const hash = filterHash(filter);
      let cursor = null;
      if (filter.cursor) cursor = decodePageCursor(filter.cursor, { kind: "assets", hash });
      const snapshotAt = cursor?.snapshotAt || nowIso();
      const predicate = (item) => {
        if (filter.platform && item.platform !== filter.platform) return false;
        if (filter.classification && item.classification !== filter.classification) return false;
        if (filter.tag && !(item.tags || []).includes(filter.tag)) return false;
        if (filter.query) {
          const query = String(filter.query).toLowerCase();
          if (!`${item.excerpt || ""} ${item.authorName || ""} ${(item.tags || []).join(" ")}`.toLowerCase().includes(query)) return false;
        }
        if (filter.includeStale === false && item.stale) return false;
        return true;
      };
      const limit = Math.min(500, Math.max(1, Number(filter.limit) || 50));
      const page = await readAssetPage(this, projectId, {
        snapshotAt,
        after: cursor?.after || null,
        limit,
        predicate,
      });
      const last = page.items[page.items.length - 1];
      const nextCursor = page.hasMore && last
        ? encodePageCursor({ kind: "assets", hash, snapshotAt, after: { indexedAt: last.indexedAt, id: last.assetId } })
        : "";
      return { assets: page.items.map(publicRecord), total: await countAssets(this,projectId), nextCursor, hasMore: page.hasMore, snapshotAt };
    });
  }

  async getAsset(projectId, assetId) {
    return publicRecord(await this.readStoredAsset(projectId, assetId));
  }

  async readStoredAsset(projectId, assetId) {
    return this.projectAccess(projectId, async () => {
      await this.ensureProject(projectId);
      const id = localId(assetId, "a", "assetId");
      const asset = await this.readJson(this.projectFile(projectId, path.join("assets", "items", `${id}.json`)), null);
      if (!asset) fail(CODES.NOT_FOUND, "素材不存在。");
      return asset;
    });
  }

  async putAssets(projectId, incoming) {
    await this.ensureProject(projectId);
    const result = { added: [], duplicates: [] };
    await this.projectAccess(projectId, async () => {
      const index = await readAssetIndex(this, projectId);
      const assets = Array.isArray(index.assets) ? index.assets.slice() : [];
      const seen = new Set(assets.flatMap(identityKeys));
      for (const asset of incoming) {
        const normalized = normalizeAsset({ ...asset, projectId });
        const keys = identityKeys(normalized);
        const duplicate = keys.find(key => seen.has(key));
        if (duplicate) {
          result.duplicates.push({ url: normalized.url, key: duplicate });
          continue;
        }
        normalized.assetId = ids.asset();
        normalized.indexedAt = nowIso();
        keys.forEach((key) => seen.add(key));
        assets.push(assetMeta(normalized));
        result.added.push(normalized);
      }
      if (!result.added.length) return;
      const names = result.added.map(a => "assets/items/" + a.assetId + ".json");
      await assetTransaction(this, projectId, names, assets, async () => {
        for (const [i, asset] of result.added.entries()) {
          await this.writeJsonUnlocked(this.projectFile(projectId, names[i]), asset);
        }
        await writeAssetIndex(this, projectId, assets, { unlocked: true });
      });
    });
    return result;
  }

  async updateAsset(projectId, assetId, patch) {
    const id = localId(assetId, "a", "assetId");
    return this.projectAccess(projectId, async () => {
      const existing = await this.readStoredAsset(projectId, id);
      const next = normalizeAsset({ ...existing, ...patch, assetId: id, projectId, sourceCandidateId: existing.sourceCandidateId });
      next.indexedAt = existing.indexedAt || next.indexedAt || next.capturedAt || nowIso();
      const index = await readAssetIndex(this, projectId);
      if (!index.assets.some(a => a.assetId === id)) fail(CODES.CONFLICT, "素材不在索引中，请重建索引。");
      const assets = index.assets.map(item => item.assetId === id ? assetMeta(next) : item);
      const name = "assets/items/" + id + ".json";
      await assetTransaction(this, projectId, [name], assets, async () => {
        await this.writeJsonUnlocked(this.projectFile(projectId, name), next);
        await writeAssetIndex(this, projectId, assets, { unlocked: true });
      });
      return publicRecord(next);
    });
  }

  async deleteAsset(projectId, assetId, { purge = false } = {}) {
    const id = localId(assetId, "a", "assetId");
    return this.projectAccess(projectId, async () => {
      const existing = await this.readStoredAsset(projectId, id);
      const index = await readAssetIndex(this, projectId);
      const assets = index.assets.filter(a => a.assetId !== id);
      const item = "assets/items/" + id + ".json";
      const trash = "assets/trash/" + id + ".json";
      const keys = new Set(identityKeys(existing));
      const affected = purge ? (await this.listCandidates(projectId, { all:true })).filter(c =>
        c.promotedTo === id || (c.kind === "asset" && c.status === "duplicate" &&
          c.payload?.text === existing.text && identityKeys(c.payload).some(key => keys.has(key)))) : [];
      const removedIds = new Set(affected.map(c => c.candidateId));
      const copies = affected.map(c => "candidates/items/" + localId(c.candidateId,"cand","candidateId") + ".json");
      const staleClaims = [];
      await assetTransaction(this, projectId, [item, trash, "claims.json", "candidates/index.json", ...copies], assets, async () => {
        if (!purge) await this.writeJsonUnlocked(this.projectFile(projectId, trash), { ...existing, deletedAt: nowIso() });
        await fs.rm(this.projectFile(projectId, item), { force: true });
        await this.updateJson(this.projectFile(projectId, "claims.json"), { claims: [] }, (data) => ({
          claims: data.claims.map(claim => {
            if (!claim.evidence.includes(id)) return claim;
            staleClaims.push(claim.claimId);
            return { ...claim, stale: true, updatedAt: nowIso() };
          }),
        }));
        if (purge && copies.length) {
          const data = await this.readJson(this.projectFile(projectId,"candidates/index.json"), null);
          await this.writeJsonUnlocked(this.projectFile(projectId,"candidates/index.json"), {
            candidates: data.candidates.filter(c => !removedIds.has(c.candidateId)),
          });
          for (const copy of copies) await fs.rm(this.projectFile(projectId,copy), {force:true});
        }
        await writeAssetIndex(this, projectId, assets, { unlocked: true });
      });
      if (purge) {
        const media = this.projectFile(projectId, "media");
        const stat = await fs.lstat(media).catch(error => {
          if (error.code !== "ENOENT") throw error;
        });
        if (stat?.isDirectory() && !stat.isSymbolicLink()) {
          await fs.rm(path.join(media, id), { recursive: true, force: true });
        }
      }
      return { asset: publicRecord(existing), staleClaims };
    });
  }

  // ---- candidates ---------------------------------------------------------

  async listCandidates(projectId, filter = {}) {
    return this.projectAccess(projectId, async () => {
      await this.ensureProject(projectId);
      const data = await this.readJson(this.projectFile(projectId, "candidates/index.json"), { candidates: [] });
      let list = Array.isArray(data.candidates) ? data.candidates.slice() : [];
      if (filter.status) list = list.filter((item) => item.status === filter.status);
      if (filter.kind) list = list.filter((item) => item.kind === filter.kind);
      list.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
      return filter.all ? list : list.slice(0, Math.min(500, Math.max(1, Number(filter.limit) || 200)));
    });
  }

  async listCandidatesPage(projectId, filter = {}) {
    return this.projectAccess(projectId, async () => {
      await this.ensureProject(projectId);
      const hash = filterHash(filter);
      let cursor = null;
      if (filter.cursor) cursor = decodePageCursor(filter.cursor, { kind: "candidates", hash });
      const snapshotAt = cursor?.snapshotAt || nowIso();
      const data = await this.readJson(this.projectFile(projectId, "candidates/index.json"), { candidates: [] });
      let list = (Array.isArray(data.candidates) ? data.candidates : [])
        .filter((item) => String(item.indexedAt || item.createdAt || "") <= snapshotAt);
      if (filter.status) list = list.filter((item) => item.status === filter.status);
      if (filter.kind) list = list.filter((item) => item.kind === filter.kind);
      list.sort((a, b) => String(b.indexedAt || b.createdAt || "").localeCompare(String(a.indexedAt || a.createdAt || "")) || String(b.candidateId || "").localeCompare(String(a.candidateId || "")));
      const pending = list.filter(c => c.status === "pending" || c.status === "risk").length;
      if (cursor?.after) {
        list = list.filter((item) => {
          const indexedAt = String(item.indexedAt || item.createdAt || "");
          if (indexedAt < cursor.after.indexedAt) return true;
          if (indexedAt > cursor.after.indexedAt) return false;
          return String(item.candidateId || "") < cursor.after.id;
        });
      }
      const limit = Math.min(100, Math.max(1, Number(filter.limit) || 50));
      const page = list.slice(0, limit);
      const hasMore = list.length > limit;
      const last = page[page.length - 1];
      const nextCursor = hasMore && last
        ? encodePageCursor({
            kind: "candidates",
            hash,
            snapshotAt,
            after: { indexedAt: last.indexedAt || last.createdAt, id: last.candidateId },
          })
        : "";
      return { candidates: publicData(page), pending, nextCursor, hasMore, snapshotAt };
    });
  }

  async getCandidate(projectId, candidateId) {
    return this.projectAccess(projectId, async () => {
      await this.ensureProject(projectId);
      const id = localId(candidateId, "cand", "candidateId");
      const candidate = await this.readJson(this.projectFile(projectId, path.join("candidates", "items", `${id}.json`)), null);
      if (!candidate) fail(CODES.CANDIDATE_NOT_FOUND, "候选不存在。");
      return candidate;
    });
  }

  async putCandidates(projectId, incoming, { jobId = "", sourceId = "", skipDuplicates = false } = {}) {
    await this.ensureProject(projectId);
    const result = { added: [], duplicates: [] };
    await this.projectAccess(projectId, async () => {
      const indexFile = this.projectFile(projectId, "candidates/index.json");
      const data = await this.readJson(indexFile, { candidates: [] });
      const candidates = Array.isArray(data.candidates) ? data.candidates.slice() : [];
      const assets = await this.listAssets(projectId, { all: true });
      const pendingWrites = new Map();
      const seen = new Set(assets.flatMap(identityKeys));
      for (const candidate of candidates) {
        if (candidate.payload) identityKeys(candidate.payload).forEach(key => seen.add(key));
        else if (candidate.dedupeKey) seen.add(candidate.dedupeKey);
      }
      for (const input of incoming) {
        const normalized = normalizeCandidate({ ...input, projectId, jobId: input.jobId || jobId, sourceId: input.sourceId || sourceId });
        normalized.candidateId = ids.candidate();
        const payloadKeys = identityKeys(normalized.payload);
        const duplicate = payloadKeys.find(key => seen.has(key));
        if (duplicate) {
          if (skipDuplicates) {
            const match = candidates.find(c => c.payload && identityKeys(c.payload).includes(duplicate));
            result.duplicates.push({candidateId:match?.candidateId || "",status:match?.status || "stored",key:duplicate});
            continue;
          }
          normalized.status = "duplicate";
          normalized.duplicateOf = duplicate;
          result.duplicates.push({ candidateId: normalized.candidateId, key: duplicate });
        } else {
          normalized.status = normalized.status === "risk" ? "risk" : "pending";
          payloadKeys.forEach((key) => seen.add(key));
          result.added.push(normalized);
        }
        pendingWrites.set("candidates/items/" + normalized.candidateId + ".json", normalized);
        candidates.push(normalized);
      }
      if (!pendingWrites.size) return;
      await recordTransaction(this, projectId, ["candidates/index.json", ...pendingWrites.keys()], async () => {
        for (const [name, candidate] of pendingWrites) {
          await this.writeJsonUnlocked(this.projectFile(projectId, name), candidate);
        }
        await this.writeJsonUnlocked(indexFile, { candidates });
      });
    });
    return result;
  }

  async reviewCandidate(projectId, candidateId, action, { reason = "" } = {}) {
    const id = localId(candidateId, "cand", "candidateId");
    return this.projectAccess(projectId, async () => {
      const candidate = await this.getCandidate(projectId, id);
      if (action === "clear-risk") {
        if (candidate.status !== "risk" && !candidate.riskFlags?.length) fail(CODES.BAD_INPUT, "没有可解除的风险标记。");
        const next = { ...candidate, status: candidate.status === "risk" ? "pending" : candidate.status, riskFlags: [], reviewedAt: nowIso() };
        await this.writeCandidate(projectId,next);
        return {candidateId:id, status:next.status, riskFlags:[]};
      }
      if (candidate.status === "promoted" && candidate.promotedTo && action === "mark-risk") {
        const riskFlags = [...new Set([...(candidate.riskFlags || []), String(reason || "user-flagged").slice(0, 30)])];
        await this.writeCandidate(projectId, { ...candidate, riskFlags, reviewedAt: nowIso() });
        return { candidateId: id, status: "promoted", riskFlags };
      }
      if (candidate.status === "promoted" && candidate.promotedTo) {
        if (candidate.kind === "asset") await this.readStoredAsset(projectId, candidate.promotedTo);
        else if (!(await this.listFanworks(projectId)).some(w => w.fanworkId === candidate.promotedTo)) {
          fail(CODES.NOT_FOUND, "原作品已删除。");
        }
        return { candidateId: id, status: "promoted", promotedTo: candidate.promotedTo, idempotent: true };
      }
      if (action === "discard") {
        const next = { ...candidate, status: "discarded", reviewedAt: nowIso() };
        await this.writeCandidate(projectId, next);
        return { candidateId: id, status: "discarded" };
      }
      if (action === "mark-risk") {
        const flags = [...new Set([...(candidate.riskFlags || []), String(reason || "user-flagged").slice(0, 30)])];
        const next = { ...candidate, status: "risk", riskFlags: flags, reviewedAt: nowIso() };
        await this.writeCandidate(projectId, next);
        return { candidateId: id, status: "risk", riskFlags: flags };
      }
      if (action !== "promote") fail(CODES.BAD_INPUT, `不支持的候选操作：${action}`);

      if (candidate.status === "discarded") fail(CODES.CONFLICT, "候选已丢弃。");
      if (candidate.riskFlags?.length || candidate.status === "risk") {
        fail(CODES.CONFLICT, "请先人工复核并解除风险标记，再入库。");
      }
      let promotedTo = "";
      if (candidate.kind === "fanwork") {
        const saved = await this.saveFanwork(projectId, { ...candidate.payload, sourceCandidateId: id });
        promotedTo = saved.fanworkId;
      } else {
        const stored = await this.putAssets(projectId, [{ ...candidate.payload, sourceCandidateId: id }]);
        if (stored.added.length) {
          promotedTo = stored.added[0].assetId;
        } else {
          const assets = await this.listAssets(projectId, { all: true });
          const keys = identityKeys(candidate.payload);
          const existing = assets.find(asset => identityKeys(asset).some(key => keys.includes(key)));
          if (!existing) fail(CODES.CONFLICT, "候选已存在但找不到对应素材，请重试。");
          promotedTo = existing.assetId;
        }
      }
      const next = { ...candidate, status: "promoted", promotedTo, reviewedAt: nowIso() };
      await this.writeCandidate(projectId, next);
      return { candidateId: id, status: "promoted", promotedTo };
    });
  }

  async writeCandidate(projectId, candidate) {
    const next = normalizeCandidate(candidate, candidate);
    return recordTransaction(this, projectId, ["candidates/index.json", "candidates/items/" + next.candidateId + ".json"], async () => {
      await this.writeJsonUnlocked(this.projectFile(projectId, path.join("candidates", "items", `${next.candidateId}.json`)), next);
      await this.updateJson(this.projectFile(projectId, "candidates/index.json"), { candidates: [] }, (data) => ({
        candidates: (data.candidates || []).map((item) => (item.candidateId === next.candidateId ? next : item)),
      }));
      return next;
    });
  }

  // ---- claims / events ----------------------------------------------------

  async listClaims(projectId, filter = {}) {
    return this.projectAccess(projectId, async () => {
      await this.ensureProject(projectId);
      const data = await this.readJson(this.projectFile(projectId, "claims.json"), { claims: [] });
      let claims = Array.isArray(data.claims) ? data.claims.slice() : [];
      if (filter.review) claims = claims.filter((item) => item.review === filter.review);
      if (filter.status) claims = claims.filter((item) => item.status === filter.status);
      claims.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
      return filter.all ? claims : claims.slice(0, 500);
    });
  }

  async saveClaim(projectId, input) {
    return this.projectAccess(projectId, async () => {
      const live = new Set((await this.listAssets(projectId, { all: true, includeStale: false })).map(a => a.assetId));
      const data = await this.updateJson(this.projectFile(projectId, "claims.json"), { claims: [] }, (current) => {
        const claims = Array.isArray(current.claims) ? current.claims.slice() : [];
        const index = input.claimId ? claims.findIndex((item) => item.claimId === input.claimId) : -1;
        const existing = index >= 0 ? claims[index] : null;
        const claim = normalizeClaim({ ...input, projectId }, existing);
        const changed = existing && ["statement","status","subjectId","cpId","evidence"].some(key =>
          JSON.stringify(existing[key]) !== JSON.stringify(claim[key]));
        if (changed) claim.review = "pending";
        const available = claim.evidence.every(id => live.has(id));
        if (!available && input.evidence !== undefined) fail(CODES.BAD_INPUT, "证据不存在、已失效或不在当前项目。");
        claim.stale = !available;
        if (claim.review === "confirmed" && (!available || !claim.evidence.length)) claim.review = "pending";
        if (!claim.claimId) claim.claimId = ids.claim();
        if (index >= 0) claims[index] = claim;
        else claims.push(claim);
        return { claims };
      });
      return data.claims.find((item) => item.claimId === input.claimId) || data.claims[data.claims.length - 1];
    });
  }

  async deleteClaim(projectId, claimId) {
    return this.projectAccess(projectId, async () => {
      await this.ensureProject(projectId);
      await this.updateJson(this.projectFile(projectId, "claims.json"), { claims: [] }, (data) => ({
        claims: (data.claims || []).filter((item) => item.claimId !== claimId),
      }));
      return { ok: true };
    });
  }

  async listEvents(projectId) {
    await this.ensureProject(projectId);
    const data = await this.readJson(this.projectFile(projectId, "events.json"), { events: [] });
    const events = Array.isArray(data.events) ? data.events.slice() : [];
    events.sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
    return events;
  }

  async saveEvent(projectId, input) {
    return this.projectAccess(projectId, async () => {
      const live = new Set((await this.listAssets(projectId, { all: true, includeStale: false })).map(a => a.assetId));
      const data = await this.updateJson(this.projectFile(projectId, "events.json"), { events: [] }, (current) => {
        const events = Array.isArray(current.events) ? current.events.slice() : [];
        const index = input.eventId ? events.findIndex((item) => item.eventId === input.eventId) : -1;
        const existing = index >= 0 ? events[index] : null;
        const event = normalizeEvent({ ...input, projectId }, existing);
        if (event.evidence.some(id => !live.has(id))) fail(CODES.BAD_INPUT, "事件证据不存在、已失效或不在当前项目。");
        if (!event.eventId) event.eventId = ids.event();
        if (index >= 0) events[index] = event;
        else events.push(event);
        return { events };
      });
      return data.events.find((item) => item.eventId === input.eventId) || data.events[data.events.length - 1];
    });
  }

  async deleteEvent(projectId, eventId) {
    await this.ensureProject(projectId);
    await this.updateJson(this.projectFile(projectId, "events.json"), { events: [] }, (data) => ({
      events: (data.events || []).filter((item) => item.eventId !== eventId),
    }));
    return { ok: true };
  }

  // ---- fanworks -----------------------------------------------------------

  async listFanworks(projectId) {
    await this.ensureProject(projectId);
    const data = await this.readJson(this.projectFile(projectId, "fanworks/index.json"), { fanworks: [] });
    const list = Array.isArray(data.fanworks) ? data.fanworks.slice() : [];
    list.sort((a, b) => String(b.capturedAt || "").localeCompare(String(a.capturedAt || "")));
    return list.map(publicRecord);
  }

  async getRadarAliases() {
    const data = await this.readJson(path.join(this.root, "radar-aliases.json"), {
      schemaVersion: 1,
      revision: 1,
      entries: [],
      disabledBuiltin: [],
    });
    return {
      schemaVersion: 1,
      revision: Math.max(1, Number(data.revision) || 1),
      entries: (Array.isArray(data.entries) ? data.entries : []).slice(0, 500),
      disabledBuiltin: (Array.isArray(data.disabledBuiltin) ? data.disabledBuiltin : []).slice(0, 200),
    };
  }

  async saveRadarAliases(input = {}) {
    return withWorkspaceLock(this.dir, "radar-aliases", async () => {
    const file = path.join(this.root, "radar-aliases.json");
    await fs.mkdir(this.root, { recursive: true });
    let result = null;
    await this.updateJson(file, { schemaVersion: 1, revision: 1, entries: [], disabledBuiltin: [] }, (current) => {
      if (input.expectedRevision !== undefined && Number(input.expectedRevision) !== Number(current.revision || 1)) {
        fail(CODES.CONFLICT, "别名配置已被其他会话修改，请刷新后重试。");
      }
      const entries = (Array.isArray(input.entries) ? input.entries : current.entries || [])
        .slice(0, 500)
        .map((entry) => ({ from: plainText(entry?.from, 60), to: plainText(entry?.to, 60) }))
        .filter((entry) => entry.from && entry.to);
      result = {
        schemaVersion: 1,
        revision: Number(current.revision || 1) + 1,
        entries,
        disabledBuiltin: (Array.isArray(input.disabledBuiltin) ? input.disabledBuiltin : current.disabledBuiltin || [])
          .slice(0, 200)
          .map((item) => plainText(item, 60))
          .filter(Boolean),
      };
      return result;
    });
    return result;
    });
  }

  async saveFanwork(projectId, input) {
    await this.ensureProject(projectId);
    const data = await this.updateJson(this.projectFile(projectId, "fanworks/index.json"), { fanworks: [] }, (current) => {
      const fanworks = Array.isArray(current.fanworks) ? current.fanworks.slice() : [];
      const index = input.fanworkId ? fanworks.findIndex((item) => item.fanworkId === input.fanworkId) : -1;
      const byUrl = input.url ? fanworks.findIndex((item) => item.canonicalUrl === normalizeFanwork({ ...input, projectId }).canonicalUrl) : -1;
      const targetIndex = index >= 0 ? index : byUrl;
      const existing = targetIndex >= 0 ? fanworks[targetIndex] : null;
      const fanwork = normalizeFanwork({ ...input, projectId }, existing);
      if (!fanwork.fanworkId) fanwork.fanworkId = ids.fanwork();
      if (targetIndex >= 0) fanworks[targetIndex] = fanwork;
      else fanworks.push(fanwork);
      return { fanworks };
    });
    return data.fanworks.find((item) => item.canonicalUrl === normalizeFanwork({ ...input, projectId }).canonicalUrl) || data.fanworks[data.fanworks.length - 1];
  }

  async deleteFanwork(projectId, fanworkId) {
    await this.ensureProject(projectId);
    await this.updateJson(this.projectFile(projectId, "fanworks/index.json"), { fanworks: [] }, (data) => ({
      fanworks: (data.fanworks || []).filter((item) => item.fanworkId !== fanworkId),
    }));
    return { ok: true };
  }

  // ---- briefs -------------------------------------------------------------

  async listBriefs(projectId) {
    await this.ensureProject(projectId);
    return this.projectAccess(projectId, async () => {
      const data = await this.readJson(this.projectFile(projectId, "briefs/index.json"), { briefs: [] });
      const list = Array.isArray(data.briefs) ? data.briefs.slice() : [];
      list.sort((a, b) => String(b.generatedAt || "").localeCompare(String(a.generatedAt || "")));
      return list;
    });
  }

  async getBrief(projectId, briefId) {
    const id = localId(briefId, "b", "briefId");
    return this.projectAccess(projectId, async () => {
      const brief = await this.readJson(this.projectFile(projectId, path.join("briefs", `${id}.json`)), null);
      if (!brief) fail(CODES.NOT_FOUND, "简报不存在。");
      return brief;
    });
  }

  async listSummaries(projectId, { limit = 50 } = {}) {
    await this.ensureProject(projectId);
    const data = await this.readJson(this.projectFile(projectId, "summaries/index.json"), { summaries: [] });
    const list = Array.isArray(data.summaries) ? data.summaries.slice() : [];
    list.sort((a, b) => String(b.createdAt || "").localeCompare(String(a.createdAt || "")));
    return list.slice(0, Math.min(100, Math.max(1, Number(limit) || 50)));
  }

  async getSummary(projectId, summaryId) {
    const id = localId(summaryId, "sm", "summaryId");
    const summary = await this.readJson(this.projectFile(projectId, path.join("summaries", "items", `${id}.json`)), null);
    if (!summary) fail(CODES.NOT_FOUND, "摘要记录不存在。");
    return summary;
  }

  async saveSummary(projectId, input) {
    await this.ensureProject(projectId);
    const summary = {
      summaryId: input.summaryId || ids.summary(),
      projectId,
      status: input.status === "ok" ? "ok" : input.status === "degraded" ? "degraded" : "error",
      reasonCode: String(input.reasonCode || "").slice(0, 80),
      createdAt: input.createdAt || nowIso(),
      items: Array.isArray(input.items) ? input.items.slice(0, 50) : [],
      warnings: Array.isArray(input.warnings) ? input.warnings.slice(0, 20) : [],
      sourceRefs: Array.isArray(input.sourceRefs) ? input.sourceRefs.slice(0, 30) : [],
      counts: input.counts,
      sourceFingerprints: input.sourceFingerprints && typeof input.sourceFingerprints === "object" ? input.sourceFingerprints : {},
      model: String(input.model || "").slice(0, 80),
      promptVersion: String(input.promptVersion || "summary-v1").slice(0, 40),
      jobId: String(input.jobId || "").slice(0, 60),
    };
    await this.writeJson(this.projectFile(projectId, path.join("summaries", "items", `${summary.summaryId}.json`)), summary);
    await this.updateJson(this.projectFile(projectId, "summaries/index.json"), { summaries: [] }, (current) => {
      const summaries = (current.summaries || []).filter((item) => item.summaryId !== summary.summaryId);
      summaries.unshift({
        summaryId: summary.summaryId,
        status: summary.status,
        reasonCode: summary.reasonCode,
        createdAt: summary.createdAt,
        itemCount: summary.items.length,
      });
      return { summaries };
    });
    return summary;
  }

  async saveBrief(projectId, input) {
    await this.ensureProject(projectId);
    const brief = normalizeBrief({ ...input, projectId });
    if (!brief.briefId) brief.briefId = ids.brief();
    else brief.briefId = localId(brief.briefId, "b", "briefId");
    return recordTransaction(this, projectId, ["briefs/index.json", "briefs/" + brief.briefId + ".json"], async () => {
      await this.writeJson(this.projectFile(projectId, path.join("briefs", `${brief.briefId}.json`)), brief);
      await this.updateJson(this.projectFile(projectId, "briefs/index.json"), { briefs: [] }, (current) => {
        const briefs = (current.briefs || []).filter((item) => item.briefId !== brief.briefId);
        briefs.unshift({
          briefId: brief.briefId,
          title: brief.title,
          generatedAt: brief.generatedAt,
          revision: brief.revision,
          warnings: brief.warnings,
        });
        return { briefs };
      });
      return brief;
    });
  }

  // ---- settings / jobs / sources / logs ----------------------------------

  async getSettings() {
    const data = await this.readJson("settings.json", DEFAULT_SETTINGS);
    return normalizeSettings(data);
  }

  async saveSettings(patch) {
    return this.updateJson("settings.json", DEFAULT_SETTINGS, (current) => normalizeSettings({
      ...current,
      ...patch,
      limits: { ...current.limits, ...patch.limits },
      retention: { ...current.retention, ...patch.retention },
      adult: { ...current.adult, ...patch.adult },
      summarizer: { ...current.summarizer, ...patch.summarizer },
      updatedAt: nowIso(),
    }));
  }

  async updateJob(jobId, updater) {
    localId(jobId, "j", "jobId");
    return this.updateJson(path.join("jobs", jobId + ".json"), null, updater);
  }

  async saveJob(job) {
    const jobId = String(job.jobId || newId("j"));
    const next = publicData({ ...job, jobId });
    return this.updateJob(jobId, current => {
      if (current && !activeJob(current) && activeJob(next)) return current;
      return next;
    });
  }

  async getJob(jobId) {
    if (!/^j_[a-z0-9_]+$/.test(String(jobId || ""))) return null;
    return publicData(await this.readJson(path.join("jobs", `${jobId}.json`), null));
  }

  async listJobs(projectId = "") {
    let files = [];
    try {
      files = await fs.readdir(path.join(this.root, "jobs"));
    } catch {
      return [];
    }
    const jobs = [];
    for (const file of files) {
      if (!file.endsWith(".json")) continue;
      const job = await this.readJson(path.join("jobs", file), null);
      if (!job) continue;
      if (projectId && job.projectId !== projectId) continue;
      jobs.push(publicData(job));
    }
    jobs.sort((a, b) => String(b.startedAt || "").localeCompare(String(a.startedAt || "")));
    return jobs.slice(0, 50);
  }

  async listSources(projectId) {
    await this.ensureProject(projectId);
    const data = await this.readJson(this.projectFile(projectId, "sources.json"), { sources: [] });
    return Array.isArray(data.sources) ? data.sources.map(publicSource) : [];
  }

  async saveSource(projectId, input) {
    return this.projectAccess(projectId, async () => {
      await this.ensureProject(projectId);
      let saved;
      await this.updateJson(this.projectFile(projectId, "sources.json"), { sources: [] }, current => {
        const sources = [...current.sources];
        const key = input.sourceId ? null : sourceKey(normalizeSource(input));
        const index = sources.findIndex(item => input.sourceId ? item.sourceId === input.sourceId : sourceKey(item) === key);
        const existing = sources[index];
        saved = normalizeSource({ ...input, projectId }, existing);
        saved.revision = (existing?.revision || 0) + 1;
        if (existing && sourceKey(existing) !== sourceKey(saved)) {
          saved.cursor = {};
          saved.emptyStreak = 0;
          saved.lastStatus = "";
        }
        if (!saved.sourceId) saved.sourceId = ids.source();
        if (existing) sources[index] = saved;
        else sources.push(saved);
        return { sources };
      });
      return publicSource(saved);
    });
  }

  async finishSourceRun(projectId, source, patch) {
    return this.projectAccess(projectId, async () => {
      return this.updateJson(this.projectFile(projectId, "sources.json"), { sources: [] }, current => {
        const sources = [...current.sources];
        const i = sources.findIndex(item => item.sourceId === source.sourceId);
        if (i < 0 || sources[i].revision !== source.revision || sourceKey(publicSource(sources[i])) !== sourceKey(source)
            || JSON.stringify(sources[i].cursor || {}) !== JSON.stringify(source.cursor || {})) return current;
        sources[i] = { ...sources[i], ...patch, updatedAt: nowIso() };
        return { sources };
      });
    });
  }

  async appendLog(entry) {
    const file = path.join(this.root, "logs", `${dateOnly(nowIso())}.jsonl`);
    await fs.mkdir(path.dirname(file), { recursive: true });
    const line = JSON.stringify(publicData({ at: nowIso(), ...entry }));
    await fs.appendFile(file, `${line}\n`, "utf8");
  }

  async counts(projectId) {
    return this.projectAccess(projectId, async () => {
      const [assetsCount, claims, events, fanworks, briefs] = await Promise.all([
        countAssets(this, projectId),
        this.listClaims(projectId, {all:true}),
        this.listEvents(projectId),
        this.listFanworks(projectId),
        this.listBriefs(projectId),
      ]);
      const assets = await this.listAssets(projectId, { all: true });
      return {
        assets: assetsCount,
        staleAssets: assets.filter((item) => item.stale).length,
        pendingClaims: claims.filter((item) => item.review === "pending").length,
        conflicts: claims.filter((item) => item.conflict).length,
        events: events.length,
        fanworks: fanworks.length,
        briefs: briefs.length,
      };
    });
  }

  async cleanCache(days = 7) {
    const cutoff = Date.now() - Math.max(1, days) * 86_400_000;
    let removed = 0;
    async function walk(dir) {
      let entries = [];
      try {
        entries = await fs.readdir(dir, { withFileTypes: true });
      } catch {
        return;
      }
      for (const entry of entries) {
        const target = path.join(dir, entry.name);
        if (entry.isDirectory()) await walk(target);
        else {
          const stat = await fs.stat(target).catch(() => null);
          if (stat && stat.mtimeMs < cutoff) {
            await fs.rm(target, { force: true });
            removed += 1;
          }
        }
      }
    }
    await walk(path.join(this.root, "cache"));
    return { removed };
  }
}
