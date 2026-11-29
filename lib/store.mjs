import fs from "node:fs/promises";
import path from "node:path";
import { ids, newId } from "./core/ids.mjs";
import { fail, CODES } from "./core/errors.mjs";
import { nowIso, dateOnly } from "./core/time.mjs";
import {
  DEFAULT_SETTINGS,
  normalizeSettings,
  normalizeProject,
  normalizeSubject,
  normalizeCp,
  normalizeAsset,
  assetMeta,
  normalizeClaim,
  normalizeEvent,
  normalizeFanwork,
  normalizeBrief,
  normalizeSource,
} from "./schema.mjs";

const ROOT = ".dsh-novel-idole";
const PROJECT_ID_RE = /^p_[a-z0-9_]+$/;

function cleanId(value, prefix, label) {
  const id = String(value ?? "").trim();
  if (!new RegExp(`^${prefix}_[a-z0-9_]+$`).test(id)) fail(CODES.BAD_INPUT, `${label} 无效。`);
  return id;
}

function localId(value, prefix, label) {
  return cleanId(value, prefix, label);
}

async function exists(target) {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

export class IdoleStore {
  constructor(dir) {
    this.dir = path.resolve(String(dir || "."));
    this.root = path.join(this.dir, ROOT);
    this.locks = new Map();
  }

  async init() {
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

  withLock(key, task) {
    const previous = this.locks.get(key) || Promise.resolve();
    const next = previous.then(task, task);
    this.locks.set(key, next.catch(() => undefined));
    return next;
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

  async writeJsonUnlocked(file, value) {
    await fs.mkdir(path.dirname(file), { recursive: true });
    const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
    await fs.writeFile(tmp, `${JSON.stringify(value, null, 2)}\n`, "utf8");
    await fs.rename(tmp, file);
  }

  async updateJson(relPath, fallback, updater) {
    const file = path.isAbsolute(relPath) ? relPath : this.rel(relPath);
    return this.withLock(file, async () => {
      const current = await this.readJson(file, fallback);
      const next = await updater(current);
      await fs.mkdir(path.dirname(file), { recursive: true });
      const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
      await fs.writeFile(tmp, `${JSON.stringify(next, null, 2)}\n`, "utf8");
      await fs.rename(tmp, file);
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
    await fs.mkdir(this.projectDir(project.projectId), { recursive: true });
    await this.writeJson(this.projectFile(project.projectId, "project.json"), project);
    await this.writeJson(this.projectFile(project.projectId, "subjects.json"), { subjects: [] });
    await this.writeJson(this.projectFile(project.projectId, "cps.json"), { cps: [] });
    await this.writeJson(this.projectFile(project.projectId, "claims.json"), { claims: [] });
    await this.writeJson(this.projectFile(project.projectId, "events.json"), { events: [] });
    await this.writeJson(this.projectFile(project.projectId, "sources.json"), { sources: [] });
    await fs.mkdir(path.join(this.projectDir(project.projectId), "assets", "items"), { recursive: true });
    await fs.mkdir(path.join(this.projectDir(project.projectId), "assets", "trash"), { recursive: true });
    await fs.mkdir(path.join(this.projectDir(project.projectId), "fanworks", "items"), { recursive: true });
    await fs.mkdir(path.join(this.projectDir(project.projectId), "briefs"), { recursive: true });
    await fs.mkdir(path.join(this.projectDir(project.projectId), "exports"), { recursive: true });
    await this.writeJson(this.projectFile(project.projectId, "assets/index.json"), { assets: [] });
    await this.writeJson(this.projectFile(project.projectId, "fanworks/index.json"), { fanworks: [] });
    await this.writeJson(this.projectFile(project.projectId, "briefs/index.json"), { briefs: [] });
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
    const existing = await this.ensureProject(projectId);
    await fs.rm(this.projectDir(projectId), { recursive: true, force: true });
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

  async saveSubject(projectId, input) {
    await this.ensureProject(projectId);
    return this.updateJson(this.projectFile(projectId, "subjects.json"), { subjects: [] }, (data) => {
      const subjects = Array.isArray(data.subjects) ? data.subjects.slice() : [];
      const existingIndex = input.subjectId ? subjects.findIndex((item) => item.subjectId === input.subjectId) : -1;
      const existing = existingIndex >= 0 ? subjects[existingIndex] : null;
      const subject = normalizeSubject(input, existing);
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

  async listAssets(projectId, filter = {}) {
    await this.ensureProject(projectId);
    const index = await this.readJson(this.projectFile(projectId, "assets/index.json"), { assets: [] });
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
    assets.sort((a, b) => String(b.publishedAt || b.capturedAt || "").localeCompare(String(a.publishedAt || a.capturedAt || "")));
    const limit = Math.min(1000, Math.max(1, Number(filter.limit) || 200));
    return assets.slice(0, limit);
  }

  async getAsset(projectId, assetId) {
    await this.ensureProject(projectId);
    const id = localId(assetId, "a", "assetId");
    const asset = await this.readJson(this.projectFile(projectId, path.join("assets", "items", `${id}.json`)), null);
    if (!asset) fail(CODES.NOT_FOUND, "素材不存在。");
    return asset;
  }

  async putAssets(projectId, incoming) {
    await this.ensureProject(projectId);
    const indexFile = this.projectFile(projectId, "assets/index.json");
    const result = { added: [], duplicates: [] };
    await this.withLock(indexFile, async () => {
      const index = await this.readJson(indexFile, { assets: [] });
      const assets = Array.isArray(index.assets) ? index.assets.slice() : [];
      const seen = new Set();
      for (const item of assets) {
        if (item.platform && item.platformId) seen.add(`${item.platform}:${item.platformId}`);
        if (item.canonicalUrl) seen.add(`url:${item.canonicalUrl}`);
        if (item.hash) seen.add(`hash:${item.hash}`);
      }
      for (const asset of incoming) {
        const normalized = normalizeAsset({ ...asset, projectId });
        const keys = [
          normalized.platformId ? `${normalized.platform}:${normalized.platformId}` : "",
          normalized.canonicalUrl ? `url:${normalized.canonicalUrl}` : "",
          normalized.hash ? `hash:${normalized.hash}` : "",
        ].filter(Boolean);
        const duplicate = keys.find((key) => seen.has(key));
        if (duplicate) {
          result.duplicates.push({ url: normalized.url, key: duplicate });
          continue;
        }
        normalized.assetId = ids.asset();
        keys.forEach((key) => seen.add(key));
        await this.writeJson(this.projectFile(projectId, path.join("assets", "items", `${normalized.assetId}.json`)), normalized);
        assets.push(assetMeta(normalized));
        result.added.push(normalized);
      }
      await this.writeJsonUnlocked(indexFile, { assets });
    });
    return result;
  }

  async updateAsset(projectId, assetId, patch) {
    const id = localId(assetId, "a", "assetId");
    const existing = await this.getAsset(projectId, id);
    const next = normalizeAsset({ ...existing, ...patch, assetId: id, projectId });
    await this.writeJson(this.projectFile(projectId, path.join("assets", "items", `${id}.json`)), next);
    await this.updateJson(this.projectFile(projectId, "assets/index.json"), { assets: [] }, (index) => ({
      assets: (index.assets || []).map((item) => (item.assetId === id ? assetMeta(next) : item)),
    }));
    return next;
  }

  async deleteAsset(projectId, assetId, { purge = false } = {}) {
    const id = localId(assetId, "a", "assetId");
    const existing = await this.getAsset(projectId, id);
    const itemFile = this.projectFile(projectId, path.join("assets", "items", `${id}.json`));
    if (!purge) {
      await fs.mkdir(this.projectFile(projectId, path.join("assets", "trash")), { recursive: true });
      await this.writeJson(this.projectFile(projectId, path.join("assets", "trash", `${id}.json`)), {
        ...existing,
        deletedAt: nowIso(),
      });
    }
    await this.updateJson(this.projectFile(projectId, "assets/index.json"), { assets: [] }, (index) => ({
      assets: (index.assets || []).filter((item) => item.assetId !== id),
    }));
    await fs.rm(itemFile, { force: true });
    const staleClaims = [];
    await this.updateJson(this.projectFile(projectId, "claims.json"), { claims: [] }, (data) => {
      const claims = (data.claims || []).map((claim) => {
        if (!(claim.evidence || []).includes(id)) return claim;
        staleClaims.push(claim.claimId);
        return { ...claim, stale: true, note: `${claim.note || ""}\n来源已删除：${id}`.trim() };
      });
      return { claims };
    });
    return { asset: existing, staleClaims };
  }

  // ---- claims / events ----------------------------------------------------

  async listClaims(projectId, filter = {}) {
    await this.ensureProject(projectId);
    const data = await this.readJson(this.projectFile(projectId, "claims.json"), { claims: [] });
    let claims = Array.isArray(data.claims) ? data.claims.slice() : [];
    if (filter.review) claims = claims.filter((item) => item.review === filter.review);
    if (filter.status) claims = claims.filter((item) => item.status === filter.status);
    claims.sort((a, b) => String(b.updatedAt || "").localeCompare(String(a.updatedAt || "")));
    return claims.slice(0, 500);
  }

  async saveClaim(projectId, input) {
    await this.ensureProject(projectId);
    const data = await this.updateJson(this.projectFile(projectId, "claims.json"), { claims: [] }, (current) => {
      const claims = Array.isArray(current.claims) ? current.claims.slice() : [];
      const index = input.claimId ? claims.findIndex((item) => item.claimId === input.claimId) : -1;
      const existing = index >= 0 ? claims[index] : null;
      const claim = normalizeClaim({ ...input, projectId }, existing);
      if (!claim.claimId) claim.claimId = ids.claim();
      if (index >= 0) claims[index] = claim;
      else claims.push(claim);
      return { claims };
    });
    return data.claims.find((item) => item.claimId === input.claimId) || data.claims[data.claims.length - 1];
  }

  async deleteClaim(projectId, claimId) {
    await this.ensureProject(projectId);
    await this.updateJson(this.projectFile(projectId, "claims.json"), { claims: [] }, (data) => ({
      claims: (data.claims || []).filter((item) => item.claimId !== claimId),
    }));
    return { ok: true };
  }

  async listEvents(projectId) {
    await this.ensureProject(projectId);
    const data = await this.readJson(this.projectFile(projectId, "events.json"), { events: [] });
    const events = Array.isArray(data.events) ? data.events.slice() : [];
    events.sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
    return events;
  }

  async saveEvent(projectId, input) {
    await this.ensureProject(projectId);
    const data = await this.updateJson(this.projectFile(projectId, "events.json"), { events: [] }, (current) => {
      const events = Array.isArray(current.events) ? current.events.slice() : [];
      const index = input.eventId ? events.findIndex((item) => item.eventId === input.eventId) : -1;
      const existing = index >= 0 ? events[index] : null;
      const event = normalizeEvent({ ...input, projectId }, existing);
      if (!event.eventId) event.eventId = ids.event();
      if (index >= 0) events[index] = event;
      else events.push(event);
      return { events };
    });
    return data.events.find((item) => item.eventId === input.eventId) || data.events[data.events.length - 1];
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
    return list;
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
    const data = await this.readJson(this.projectFile(projectId, "briefs/index.json"), { briefs: [] });
    const list = Array.isArray(data.briefs) ? data.briefs.slice() : [];
    list.sort((a, b) => String(b.generatedAt || "").localeCompare(String(a.generatedAt || "")));
    return list;
  }

  async getBrief(projectId, briefId) {
    const id = localId(briefId, "b", "briefId");
    const brief = await this.readJson(this.projectFile(projectId, path.join("briefs", `${id}.json`)), null);
    if (!brief) fail(CODES.NOT_FOUND, "简报不存在。");
    return brief;
  }

  async saveBrief(projectId, input) {
    await this.ensureProject(projectId);
    const brief = normalizeBrief({ ...input, projectId });
    if (!brief.briefId) brief.briefId = ids.brief();
    else brief.briefId = localId(brief.briefId, "b", "briefId");
    await this.writeJson(this.projectFile(projectId, path.join("briefs", `${brief.briefId}.json`)), brief);
    await this.updateJson(this.projectFile(projectId, "briefs/index.json"), { briefs: [] }, (current) => {
      const briefs = (current.briefs || []).filter((item) => item.briefId !== brief.briefId);
      briefs.unshift({
        briefId: brief.briefId,
        title: brief.title,
        generatedAt: brief.generatedAt,
        warnings: brief.warnings,
      });
      return { briefs };
    });
    return brief;
  }

  // ---- settings / jobs / sources / logs ----------------------------------

  async getSettings() {
    const data = await this.readJson("settings.json", DEFAULT_SETTINGS);
    return normalizeSettings(data);
  }

  async saveSettings(patch) {
    const current = await this.getSettings();
    const merged = {
      ...current,
      ...patch,
      limits: { ...current.limits, ...(patch?.limits || {}) },
      retention: { ...current.retention, ...(patch?.retention || {}) },
      adult: { ...current.adult, ...(patch?.adult || {}) },
      updatedAt: nowIso(),
    };
    const settings = normalizeSettings(merged);
    await this.writeJson("settings.json", settings);
    return settings;
  }

  async saveJob(job) {
    const jobId = String(job.jobId || newId("j"));
    const next = { ...job, jobId };
    await this.writeJson(path.join("jobs", `${jobId}.json`), next);
    return next;
  }

  async getJob(jobId) {
    if (!/^j_[a-z0-9_]+$/.test(String(jobId || ""))) return null;
    return this.readJson(path.join("jobs", `${jobId}.json`), null);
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
      jobs.push(job);
    }
    jobs.sort((a, b) => String(b.startedAt || "").localeCompare(String(a.startedAt || "")));
    return jobs.slice(0, 50);
  }

  async listSources(projectId) {
    await this.ensureProject(projectId);
    const data = await this.readJson(this.projectFile(projectId, "sources.json"), { sources: [] });
    return Array.isArray(data.sources) ? data.sources : [];
  }

  async saveSource(projectId, input) {
    await this.ensureProject(projectId);
    const data = await this.updateJson(this.projectFile(projectId, "sources.json"), { sources: [] }, (current) => {
      const sources = Array.isArray(current.sources) ? current.sources.slice() : [];
      const index = input.sourceId
        ? sources.findIndex((item) => item.sourceId === input.sourceId)
        : sources.findIndex((item) => item.url === input.url);
      const existing = index >= 0 ? sources[index] : null;
      const source = normalizeSource({ ...input, projectId }, existing);
      if (!source.sourceId) source.sourceId = ids.source();
      if (index >= 0) sources[index] = source;
      else sources.push(source);
      return { sources };
    });
    return data.sources.find((item) => item.url === input.url || item.sourceId === input.sourceId) || data.sources[data.sources.length - 1];
  }

  async appendLog(entry) {
    const file = path.join(this.root, "logs", `${dateOnly(nowIso())}.jsonl`);
    await fs.mkdir(path.dirname(file), { recursive: true });
    const line = JSON.stringify({ at: nowIso(), ...entry });
    await fs.appendFile(file, `${line}\n`, "utf8");
  }

  async counts(projectId) {
    const [assets, claims, events, fanworks, briefs] = await Promise.all([
      this.listAssets(projectId, { limit: 1000 }),
      this.listClaims(projectId),
      this.listEvents(projectId),
      this.listFanworks(projectId),
      this.listBriefs(projectId),
    ]);
    return {
      assets: assets.length,
      staleAssets: assets.filter((item) => item.stale).length,
      pendingClaims: claims.filter((item) => item.review === "pending").length,
      conflicts: claims.filter((item) => item.conflict).length,
      events: events.length,
      fanworks: fanworks.length,
      briefs: briefs.length,
    };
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
