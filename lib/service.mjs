import fs from "node:fs/promises";
import path from "node:path";
import { IdoleStore } from "./store.mjs";
import { BrowserSession } from "./browser.mjs";
import { collectWeibo } from "./adapters/weibo.mjs";
import { collectBilibili } from "./adapters/bilibili.mjs";
import { collectWebSearch, collectWebUrl } from "./adapters/web.mjs";
import { collectFanwork, fanworkStats } from "./adapters/fanwork.mjs";
import { buildBrief } from "./brief.mjs";
import { classifyAsset } from "./classify.mjs";
import { createBudget } from "./budget.mjs";
import { scanText } from "./safety.mjs";
import { resolvePublicHost } from "./core/url.mjs";
import {
  buildMarkdownDossier,
  buildSnapshot,
  buildKitSources,
  buildFanficProposal,
  buildPersonaProposal,
} from "./export.mjs";
import { fail, CODES } from "./core/errors.mjs";
import { ids, newId } from "./core/ids.mjs";
import { nowIso } from "./core/time.mjs";
import { excerpt } from "./core/text.mjs";
import { detectPlatform } from "./core/url.mjs";
import { normalizeClaim, normalizeEvent, normalizeFanwork, assetMeta, DISCLAIMER } from "./schema.mjs";

const VERSION = "0.1.0";
const SHARED_CANCELLED = new Map();

function cancelledFor(dir) {
  const key = path.resolve(String(dir || "."));
  let map = SHARED_CANCELLED.get(key);
  if (!map) {
    map = new Map();
    SHARED_CANCELLED.set(key, map);
  }
  return map;
}

function text(value, max = 500) {
  return String(value ?? "").trim().slice(0, max);
}

function requireProjectId(options) {
  const projectId = text(options?.projectId, 60);
  if (!projectId) fail(CODES.BAD_INPUT, "缺少 projectId。");
  return projectId;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, Math.max(0, ms)));
}

export class IdoleService {
  constructor({ store, ctx = null, agent = null, sessionId = "" } = {}) {
    if (!(store instanceof IdoleStore)) throw new Error("IdoleService requires IdoleStore");
    this.store = store;
    this.ctx = ctx;
    this.agent = agent;
    this.sessionId = sessionId;
    this.cancelled = cancelledFor(store.dir);
    this.browser = new BrowserSession({ dir: store.dir, log: (entry) => this.log(entry) });
  }

  async log(entry) {
    try {
      await this.store.appendLog({ ...entry, sessionId: this.sessionId });
    } catch {
      // logging must never break the operation
    }
  }

  async status(options = {}) {
    const projects = await this.store.listProjects();
    const projectId = text(options.projectId, 60) || projects[0]?.projectId || "";
    let project = null;
    let counts = { assets: 0, staleAssets: 0, pendingClaims: 0, conflicts: 0, events: 0, fanworks: 0, briefs: 0 };
    let subjects = [];
    let cps = [];
    if (projectId) {
      project = await this.store.getProject(projectId);
      if (project) {
        counts = await this.store.counts(projectId);
        subjects = await this.store.listSubjects(projectId);
        cps = await this.store.listCps(projectId);
      }
    }
    const [settings, browser, jobs] = await Promise.all([
      this.store.getSettings(),
      this.browser.status().catch(() => ({ running: false })),
      this.store.listJobs(projectId),
    ]);
    return {
      version: VERSION,
      dir: this.store.dir,
      project,
      projects,
      subjects,
      cps,
      counts,
      settings,
      browser,
      jobs: jobs.slice(0, 6),
    };
  }

  async listProjects() {
    return { projects: await this.store.listProjects() };
  }

  async createProject(options = {}) {
    const project = await this.store.createProject(options);
    await this.log({ event: "project-create", projectId: project.projectId });
    return { project };
  }

  async updateProject(options = {}) {
    const projectId = requireProjectId(options);
    const project = await this.store.updateProject(projectId, options);
    return { project };
  }

  async deleteProject(options = {}) {
    const projectId = requireProjectId(options);
    const project = await this.store.deleteProject(projectId);
    return { ok: true, projectId, title: project.title };
  }

  async listSubjects(options = {}) {
    const projectId = requireProjectId(options);
    return { subjects: await this.store.listSubjects(projectId) };
  }

  async saveSubject(options = {}) {
    const projectId = requireProjectId(options);
    const subject = await this.store.saveSubject(projectId, options.subject || options);
    return { subject };
  }

  async deleteSubject(options = {}) {
    const projectId = requireProjectId(options);
    const subject = await this.store.deleteSubject(projectId, text(options.subjectId, 60));
    return { ok: true, subject };
  }

  async listCps(options = {}) {
    const projectId = requireProjectId(options);
    return { cps: await this.store.listCps(projectId) };
  }

  async saveCp(options = {}) {
    const projectId = requireProjectId(options);
    const cp = await this.store.saveCp(projectId, options.cp || options);
    return { cp };
  }

  async deleteCp(options = {}) {
    const projectId = requireProjectId(options);
    const cp = await this.store.deleteCp(projectId, text(options.cpId, 60));
    return { ok: true, cp };
  }

  async browserLogin(options = {}) {
    const url = text(options.url, 500) || "https://m.weibo.cn/";
    await resolvePublicHost(url);
    await this.browser.ensure({ startUrl: url });
    if (url) {
      try {
        await this.browser.navigate(url, { waitMs: 400 });
      } catch {
        // the user can still navigate manually in the window
      }
    }
    const status = await this.browser.status();
    return { ok: true, browser: status, hint: "在弹出的浏览器里登录 m.weibo.cn；登录完成后回来点「检测登录」。" };
  }

  async browserStatus() {
    const browser = await this.browser.status();
    return { browser };
  }

  async browserStop() {
    const result = await this.browser.stop();
    return { ok: true, ...result };
  }

  async collect(options = {}) {
    const projectId = requireProjectId(options);
    const project = await this.store.getProject(projectId);
    if (!project) fail(CODES.NOT_FOUND, `项目不存在：${projectId}`);
    const settings = await this.store.getSettings();
    const platform = text(options.platform, 20) || "weibo";
    const kind = text(options.kind, 20) || "search";
    const target = text(options.target, 500);
    const pages = Math.min(settings.limits.maxPages, Math.max(1, Number(options.pages) || 1));
    const limit = Math.min(settings.limits.maxAssetsPerRun, Math.max(1, Number(options.limit) || 30));
    const jobId = ids.job();
    const signal = { cancelled: false };
    this.cancelled.set(jobId, signal);
    const job = {
      jobId,
      projectId,
      platform,
      kind,
      target,
      status: "running",
      startedAt: nowIso(),
      finishedAt: "",
      progress: { page: 0, pages, count: 0 },
      summary: "",
      error: "",
      logs: [],
    };
    await this.store.saveJob(job);
    const progress = (value) => {
      job.progress = { ...job.progress, ...value };
      this.store.saveJob(job).catch(() => undefined);
    };
    const maxRuntime = settings.limits.maxRuntimeMs;
    const budget = createBudget({
      maxRequests: settings.limits.maxRequestsPerRun,
      maxRuntimeMs: settings.limits.maxRuntimeMs,
    });
    const started = Date.now();
    try {
      let result = { assets: [], errors: [] };
      if (platform === "weibo") {
        result = await collectWeibo({
          browser: this.browser,
          projectId,
          kind,
          target,
          type: options.type || "all",
          pages,
          limit,
          minDelayMs: settings.limits.minDelayMs,
          maxDelayMs: settings.limits.maxDelayMs,
          signal,
          budget,
          progress,
          log: (entry) => this.log(entry),
        });
      } else if (platform === "bilibili") {
        result = await collectBilibili({
          browser: this.browser,
          projectId,
          kind,
          target,
          pages,
          limit,
          minDelayMs: settings.limits.minDelayMs,
          maxDelayMs: settings.limits.maxDelayMs,
          signal,
          budget,
          progress,
          log: (entry) => this.log(entry),
        });
      } else if (platform === "web") {
        if (kind === "url") {
          try {
            const asset = await collectWebUrl({ browser: this.browser, projectId, url: target, budget });
            result = { assets: [asset], errors: [] };
          } catch (error) {
            result = { assets: [], errors: [{ error: error.message, code: error.code || "" }] };
          }
        } else {
          result = await collectWebSearch({
            browser: this.browser,
            projectId,
            engine: options.engine || "bing",
            query: target,
            pages,
            limit,
            minDelayMs: settings.limits.minDelayMs,
            maxDelayMs: settings.limits.maxDelayMs,
            signal,
            budget,
            progress,
            log: (entry) => this.log(entry),
          });
        }
      } else if (platform === "ao3" || platform === "lofter" || platform === "fanwork") {
        try {
          const fanwork = await collectFanwork({ browser: this.browser, projectId, url: target, budget });
          const saved = await this.store.saveFanwork(projectId, fanwork);
          result = { assets: [], fanworks: [saved], errors: [] };
        } catch (error) {
          result = { assets: [], errors: [{ error: error.message, code: error.code || "" }] };
        }
      } else {
        fail(CODES.BAD_INPUT, `不支持的采集平台：${platform}`);
      }
      if (Date.now() - started > maxRuntime) {
        result.errors.push({ error: "超过单轮时间上限，已停止。", code: CODES.LIMIT_EXCEEDED });
      }
      const stored = result.assets?.length ? await this.store.putAssets(projectId, result.assets) : { added: [], duplicates: [] };
      job.finishedAt = nowIso();
      const codes = new Set(result.errors.map((item) => item.code).filter(Boolean));
      job.status = codes.has(CODES.NEEDS_LOGIN)
        ? "needs-login"
        : codes.has(CODES.RATE_LIMITED)
          ? "rate-limited"
          : codes.has(CODES.BLOCKED)
            ? "blocked"
            : result.errors.length && !stored.added.length
              ? "failed"
              : signal.cancelled
                ? "cancelled"
                : "succeeded";
      job.summary = `抓取 ${result.assets?.length || 0} 条，入库 ${stored.added.length} 条，重复 ${stored.duplicates.length} 条，同人 ${result.fanworks?.length || 0} 条。`;
      job.error = result.errors.map((item) => item.error).filter(Boolean).join("；").slice(0, 800);
      job.progress = { ...job.progress, count: stored.added.length };
      await this.store.saveJob(job);
      await this.log({
        event: "collect",
        jobId,
        platform,
        kind,
        added: stored.added.length,
        duplicates: stored.duplicates.length,
        errors: result.errors.length,
      });
      return {
        job,
        assets: stored.added.map((asset) => assetMeta(asset)),
        duplicates: stored.duplicates,
        fanworks: result.fanworks || [],
        errors: result.errors,
      };
    } catch (error) {
      job.finishedAt = nowIso();
      job.status = signal.cancelled ? "cancelled" : "failed";
      job.error = error instanceof Error ? error.message : String(error);
      await this.store.saveJob(job).catch(() => undefined);
      await this.log({ event: "collect-failed", jobId, error: job.error });
      return { job, assets: [], duplicates: [], errors: [{ error: job.error, code: error?.code || "" }] };
    } finally {
      this.cancelled.delete(jobId);
    }
  }

  async collectBatch(options = {}) {
    const projectId = requireProjectId(options);
    const tasks = Array.isArray(options.tasks) ? options.tasks.slice(0, 6) : [];
    if (!tasks.length) fail(CODES.BAD_INPUT, "批量采集至少需要 1 个任务。");
    const results = [];
    for (const task of tasks) {
      const result = await this.collect({ ...task, projectId });
      results.push(result);
      if (["needs-login", "rate-limited", "blocked", "failed"].includes(result.job.status)) break;
      await sleep(Math.max(1500, Number(options.intervalMs) || 2000));
    }
    return {
      results,
      added: results.reduce((sum, item) => sum + item.assets.length, 0),
      errors: results.flatMap((item) => item.errors || []),
    };
  }

  async listJobs(options = {}) {
    return { jobs: await this.store.listJobs(text(options.projectId, 60)) };
  }

  async jobStatus(options = {}) {
    const job = await this.store.getJob(text(options.jobId, 60));
    if (!job) fail(CODES.NOT_FOUND, "任务不存在。");
    return { job };
  }

  async cancelJob(options = {}) {
    const jobId = text(options.jobId, 60);
    const signal = this.cancelled.get(jobId);
    if (signal) signal.cancelled = true;
    const job = await this.store.getJob(jobId);
    if (!job) fail(CODES.NOT_FOUND, "任务不存在。");
    const next = { ...job, status: signal ? "cancel-requested" : job.status };
    await this.store.saveJob(next);
    return { job: next };
  }

  async listAssets(options = {}) {
    const projectId = requireProjectId(options);
    const assets = await this.store.listAssets(projectId, {
      platform: text(options.platform, 20),
      classification: text(options.classification, 20),
      tag: text(options.tag, 40),
      query: text(options.query, 80),
      includeStale: options.includeStale !== false,
      limit: options.limit,
    });
    return { assets };
  }

  async getAsset(options = {}) {
    const projectId = requireProjectId(options);
    const asset = await this.store.getAsset(projectId, text(options.assetId, 60));
    return { asset };
  }

  async updateAsset(options = {}) {
    const projectId = requireProjectId(options);
    const assetId = text(options.assetId, 60);
    const patch = options.patch && typeof options.patch === "object" ? options.patch : options;
    const asset = await this.store.updateAsset(projectId, assetId, patch);
    return { asset };
  }

  async deleteAsset(options = {}) {
    const projectId = requireProjectId(options);
    const result = await this.store.deleteAsset(projectId, text(options.assetId, 60), {
      purge: Boolean(options.purge),
    });
    return { ok: true, ...result };
  }

  async ingestManual(options = {}) {
    const projectId = requireProjectId(options);
    const project = await this.store.getProject(projectId);
    if (!project) fail(CODES.NOT_FOUND, "项目不存在。");
    const settings = await this.store.getSettings();
    const budget = createBudget({
      maxRequests: settings.limits.maxRequestsPerRun,
      maxRuntimeMs: settings.limits.maxRuntimeMs,
    });
    const urls = Array.isArray(options.urls) ? options.urls.map((item) => text(item, 500)).filter(Boolean).slice(0, 10) : [];
    const errors = [];
    const assets = [];
    if (urls.length) {
      for (const url of urls) {
        try {
          const asset = await collectWebUrl({ browser: this.browser, projectId, url, note: "手工链接", budget });
          assets.push(asset);
        } catch (error) {
          errors.push({ url, error: error.message, code: error.code || "" });
        }
      }
    }
    const manualText = String(options.text ?? "").trim();
    let manualWarnings = [];
    if (manualText) {
      const platform = text(options.platform, 20) || "manual";
      const manualClassification = classifyAsset({
        platform,
        author: { name: text(options.author, 80) || "手工导入", verified: false, verifiedReason: "" },
        text: manualText,
        kind: text(options.kind, 20) || "note",
      });
      const manualScan = scanText(manualText);
      manualWarnings = manualScan.findings;
      assets.push({
        projectId,
        platform,
        kind: text(options.kind, 20) || "note",
        url: text(options.url, 500) || `manual://${newId("m")}`,
        platformId: "",
        platformBid: "",
        author: {
          id: "",
          name: text(options.author, 80) || "手工导入",
          url: text(options.url, 500),
          verified: false,
          verifiedReason: "",
        },
        publishedAt: text(options.publishedAt, 40),
        capturedAt: nowIso(),
        text: manualText.slice(0, 4000),
        excerpt: excerpt(manualText, 500),
        topics: [],
        mentions: [],
        media: [],
        stats: { likes: 0, comments: 0, reposts: 0 },
        context: { sourceType: "manual", title: text(options.title, 120) },
        classification: manualClassification.classification,
        confidence: manualClassification.confidence,
        riskFlags: manualClassification.riskFlags,
        tags: ["手工"],
        sourceQuery: "manual",
        parseMode: "manual",
        extra: { warnings: manualScan.findings },
      });
    }
    if (!assets.length && !errors.length) fail(CODES.BAD_INPUT, "没有可导入的文本或链接。");
    const stored = await this.store.putAssets(projectId, assets);
    return { ok: true, assets: stored.added, duplicates: stored.duplicates, errors, warnings: manualWarnings };
  }

  async timeline(options = {}) {
    const projectId = requireProjectId(options);
    const [events, assets] = await Promise.all([
      this.store.listEvents(projectId),
      this.store.listAssets(projectId, { limit: 300 }),
    ]);
    const moments = assets
      .filter((asset) => !asset.stale && asset.publishedAt)
      .sort((a, b) => String(b.publishedAt).localeCompare(String(a.publishedAt)))
      .slice(0, 100);
    return { events, moments };
  }

  async saveEvent(options = {}) {
    const projectId = requireProjectId(options);
    const event = await this.store.saveEvent(projectId, options.event || options);
    return { event };
  }

  async deleteEvent(options = {}) {
    const projectId = requireProjectId(options);
    await this.store.deleteEvent(projectId, text(options.eventId, 60));
    return { ok: true };
  }

  async listClaims(options = {}) {
    const projectId = requireProjectId(options);
    return { claims: await this.store.listClaims(projectId, { review: text(options.review, 20), status: text(options.status, 20) }) };
  }

  async saveClaim(options = {}) {
    const projectId = requireProjectId(options);
    const input = options.claim && typeof options.claim === "object" ? options.claim : options;
    const claim = await this.store.saveClaim(projectId, { ...input, projectId });
    return { claim };
  }

  async reviewClaim(options = {}) {
    const projectId = requireProjectId(options);
    const claimId = text(options.claimId, 60);
    const review = ["confirmed", "rejected", "pending"].includes(options.review) ? options.review : "confirmed";
    const claims = await this.store.listClaims(projectId);
    const existing = claims.find((item) => item.claimId === claimId);
    if (!existing) fail(CODES.NOT_FOUND, "说法不存在。");
    const claim = await this.store.saveClaim(projectId, { ...existing, review });
    return { claim };
  }

  async deleteClaim(options = {}) {
    const projectId = requireProjectId(options);
    await this.store.deleteClaim(projectId, text(options.claimId, 60));
    return { ok: true };
  }

  async cpProfile(options = {}) {
    const projectId = requireProjectId(options);
    const [project, subjects, cps, assets, claims, fanworks] = await Promise.all([
      this.store.getProject(projectId),
      this.store.listSubjects(projectId),
      this.store.listCps(projectId),
      this.store.listAssets(projectId, { limit: 500 }),
      this.store.listClaims(projectId),
      this.store.listFanworks(projectId),
    ]);
    const cp = cps.find((item) => item.cpId === text(options.cpId, 60)) || cps[0] || null;
    const memberIds = new Set(cp?.members || []);
    return {
      project,
      cp,
      members: subjects.filter((subject) => memberIds.has(subject.subjectId) || memberIds.has(subject.name)),
      subjects,
      assets: assets.filter((asset) => !asset.stale).slice(0, 200),
      claims: claims.filter((claim) => !cp || claim.cpId === cp.cpId || memberIds.has(claim.subjectId)),
      fanworks,
      stats: fanworkStats(fanworks),
    };
  }

  async saveCpProfile(options = {}) {
    const projectId = requireProjectId(options);
    const cp = await this.store.saveCp(projectId, options.cp || options);
    return { cp };
  }

  async scanFanworks(options = {}) {
    const projectId = requireProjectId(options);
    const single = text(options.url, 500);
    const urls = single
      ? [single]
      : Array.isArray(options.urls)
        ? options.urls.map((item) => text(item, 500)).filter(Boolean)
        : [];
    if (urls.length !== 1) fail(CODES.BAD_INPUT, "一次只支持一个 AO3/LOFTER 作品链接；批量请拆成多次请求。");
    const saved = [];
    const errors = [];
    for (const url of urls) {
      try {
        const fanwork = await collectFanwork({ browser: this.browser, projectId, url });
        saved.push(await this.store.saveFanwork(projectId, fanwork));
      } catch (error) {
        errors.push({ url, error: error.message, code: error.code || "" });
      }
      await sleep(1200);
    }
    return { fanworks: saved, errors };
  }

  async listFanworks(options = {}) {
    const projectId = requireProjectId(options);
    const fanworks = await this.store.listFanworks(projectId);
    return { fanworks, stats: fanworkStats(fanworks) };
  }

  async deleteFanwork(options = {}) {
    const projectId = requireProjectId(options);
    await this.store.deleteFanwork(projectId, text(options.fanworkId, 60));
    return { ok: true };
  }

  async brief(options = {}) {
    const projectId = requireProjectId(options);
    const [project, subjects, cps, assets, claims, events, fanworks] = await Promise.all([
      this.store.getProject(projectId),
      this.store.listSubjects(projectId),
      this.store.listCps(projectId),
      this.store.listAssets(projectId, { limit: 500, includeStale: false }),
      this.store.listClaims(projectId),
      this.store.listEvents(projectId),
      this.store.listFanworks(projectId),
    ]);
    if (!project) fail(CODES.NOT_FOUND, "项目不存在。");
    const built = buildBrief({ project, subjects, cps, assets, claims, events, fanworks });
    const scan = scanText(built.markdown);
    if (!scan.ok) {
      built.warnings = [...(built.warnings || []), ...scan.findings.map((item) => `[${item.severity}] ${item.message}`)];
    }
    const brief = await this.store.saveBrief(projectId, built);
    return { brief, markdown: brief.markdown };
  }

  async saveBrief(options = {}) {
    const projectId = requireProjectId(options);
    const input = options.brief && typeof options.brief === "object" ? options.brief : options;
    const scan = scanText(String(input.markdown ?? ""));
    if (!scan.ok) fail(CODES.CONTENT_BLOCKED, "简报包含阻断内容（隐私/未成年/露骨），不能保存。", scan.findings);
    const brief = await this.store.saveBrief(projectId, { ...input, projectId });
    return { brief };
  }

  async listBriefs(options = {}) {
    const projectId = requireProjectId(options);
    return { briefs: await this.store.listBriefs(projectId) };
  }

  async getBrief(options = {}) {
    const projectId = requireProjectId(options);
    return { brief: await this.store.getBrief(projectId, text(options.briefId, 60)) };
  }

  async check(options = {}) {
    const projectId = requireProjectId(options);
    const body = String(options.text ?? "");
    if (!body.trim()) fail(CODES.BAD_INPUT, "要检查的文本不能为空。");
    const scan = scanText(body);
    return { projectId, ok: scan.ok, findings: scan.findings };
  }

  async export(options = {}) {
    const projectId = requireProjectId(options);
    const format = ["markdown", "json", "kit", "fanfic", "persona"].includes(options.format)
      ? options.format
      : "markdown";
    const [project, subjects, cps, assets, claims, events, fanworks, briefs] = await Promise.all([
      this.store.getProject(projectId),
      this.store.listSubjects(projectId),
      this.store.listCps(projectId),
      this.store.listAssets(projectId, { limit: 1000 }),
      this.store.listClaims(projectId),
      this.store.listEvents(projectId),
      this.store.listFanworks(projectId),
      this.store.listBriefs(projectId),
    ]);
    if (!project) fail(CODES.NOT_FOUND, "项目不存在。");
    const latestBrief = briefs[0] ? await this.store.getBrief(projectId, briefs[0].briefId).catch(() => null) : null;
    let payload;
    let extension = "json";
    if (format === "markdown") {
      payload = buildMarkdownDossier({ project, subjects, cps, assets, claims, events, fanworks, brief: latestBrief });
      extension = "md";
    } else if (format === "json") {
      payload = JSON.stringify(buildSnapshot({ project, subjects, cps, assets, claims, events, fanworks, brief: latestBrief }), null, 2);
    } else if (format === "kit") {
      payload = JSON.stringify(buildKitSources({ project, assets }), null, 2);
    } else if (format === "fanfic") {
      payload = JSON.stringify(buildFanficProposal({ project, subjects, cps, claims, assets }), null, 2);
    } else {
      payload = JSON.stringify(buildPersonaProposal({ project, subjects, claims }), null, 2);
    }
    const textToScan = typeof payload === "string" ? payload : JSON.stringify(payload);
    const scan = scanText(textToScan);
    if (!scan.ok) {
      fail(CODES.CONTENT_BLOCKED, "导出包包含阻断内容（隐私/未成年/露骨），已拒绝导出。", scan.findings);
    }
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const fileName = `${stamp}-${format}.${extension}`;
    const outDir = this.store.projectFile(projectId, "exports");
    await fs.mkdir(outDir, { recursive: true });
    const outPath = path.join(outDir, fileName);
    await fs.writeFile(outPath, typeof payload === "string" ? payload : `${JSON.stringify(payload, null, 2)}\n`, "utf8");
    const stat = await fs.stat(outPath);
    await this.log({ event: "export", projectId, format, file: outPath, bytes: stat.size });
    return { ok: true, format, path: outPath, bytes: stat.size, disclaimer: project.disclaimer || DISCLAIMER };
  }

  async getSettings() {
    return { settings: await this.store.getSettings() };
  }

  async saveSettings(options = {}) {
    const patch = options.settings && typeof options.settings === "object" ? options.settings : options;
    return { settings: await this.store.saveSettings(patch) };
  }

  async listSources(options = {}) {
    const projectId = requireProjectId(options);
    return { sources: await this.store.listSources(projectId) };
  }

  async saveSource(options = {}) {
    const projectId = requireProjectId(options);
    return { source: await this.store.saveSource(projectId, options.source || options) };
  }
}
