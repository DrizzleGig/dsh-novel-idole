import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { IdoleStore, activeJob } from "./store.mjs";
import { BrowserSession } from "./browser.mjs";
import { collectWeibo, collectWeiboHot, collectWeiboReposts } from "./adapters/weibo.mjs";
import { collectBilibili, collectBilibiliComments } from "./adapters/bilibili.mjs";
import { collectWebSearch, collectWebUrl } from "./adapters/web.mjs";
import { collectFanwork, fanworkStats } from "./adapters/fanwork.mjs";
import { compileAliases, BUILTIN_ALIAS_VERSION } from "./radar/aliases.mjs";
import { radarStats, radarSummaryLine } from "./radar/stats.mjs";
import { createHttpsTransport } from "./summarizer/transport.mjs";
import { downloadAssetMedia } from "./media.mjs";
import {
  buildSummarySources,
  callChat,
  mapMessages,
  parseSummaryPayload,
  reduceMessages,
  sourceFingerprint,
  summarizeConfig,
  normalizeEndpoint,
  SUMMARY_DEGRADED,
  SUMMARY_DISABLED,
  SUMMARY_OK,
} from "./summarizer/index.mjs";
import { buildBrief, renderBriefSections } from "./brief.mjs";
import { classifyAsset } from "./classify.mjs";
import { createBudget } from "./budget.mjs";
import { registerJob, unregisterJob, hasJob, enqueueJob } from "./job-runner.mjs";
import { scanText, scanExport } from "./safety.mjs";
import { publicData, resolvePublicHost, displayUrlOf } from "./core/url.mjs";
import { withWorkspaceLock } from "./core/workspace-lock.mjs";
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
import { normalizeBrief, normalizeClaim, normalizeEvent, normalizeFanwork, assetMeta, DISCLAIMER } from "./schema.mjs";

const VERSION = "0.3.2";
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
  constructor({ store, ctx = null, agent = null, sessionId = "", fetchImpl = null, transport = null } = {}) {
    if (!(store instanceof IdoleStore)) throw new Error("IdoleService requires IdoleStore");
    this.store = store;
    this.ctx = ctx;
    this.agent = agent;
    this.sessionId = sessionId;
    this.fetchImpl = fetchImpl || fetch;
    this.transport = transport || (fetchImpl ? null : createHttpsTransport());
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
    const incoming = options.subject || options;
    const subject = await this.store.saveSubject(projectId, incoming);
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
    let source = null;
    if (options.sourceId) {
      const sources = await this.store.listSources(projectId);
      source = sources.find((item) => item.sourceId === options.sourceId) || null;
    }
    const sincePublishedAt = text(source?.cursor?.position?.publishedAt, 40);
    let knownUrls = [];
    const seenAtCursor = new Set();
    if (source && (platform === "web" || sincePublishedAt)) {
      const [knownAssets, knownCandidates] = await Promise.all([
        this.store.listAssets(projectId, { all: true, includeStale: true }),
        this.store.listCandidates(projectId, { all: true }),
      ]);
      for (const item of [...knownAssets, ...knownCandidates.map(candidate => candidate.payload)]) {
        if (item?.platform === platform && item.publishedAt === sincePublishedAt && item.platformId) {
          seenAtCursor.add(item.platformId);
        }
      }
      knownUrls = [
        ...knownAssets.map((item) => item.canonicalUrl).filter(Boolean),
        ...knownCandidates.map((item) => item.payload?.canonicalUrl).filter(Boolean),
      ];
    }
    const pages = Math.min(settings.limits.maxPages, Math.max(1, Number(options.pages) || 1));
    const limit = Math.min(settings.limits.maxAssetsPerRun, Math.max(1, Number(options.limit) || 30));
    const jobId = text(options._jobId, 60) || ids.job();
    const ownedRunner = !options._jobId;
    const signal = options._signal || { cancelled: false };
    if (!this.cancelled.has(jobId)) this.cancelled.set(jobId, signal);
    const job = options._job
      ? {
          ...options._job,
          status: "running",
          startedAt: options._job.startedAt || nowIso(),
          finishedAt: "",
          progress: { ...(options._job.progress || {}), page: 0, pages, count: 0 },
          warnings: options._job.warnings || [],
        }
      : {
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
          warnings: [],
          candidateCount: 0,
          logs: [],
        };
    job.jobId = jobId;
    job.runnerPid = process.pid;
    if (ownedRunner) registerJob(this.store.dir, jobId, { signal, promise: null });
    try {
      await this.store.saveJob(job);
    } catch (error) {
      if (ownedRunner) unregisterJob(this.store.dir, jobId);
      this.cancelled.delete(jobId);
      throw error;
    }
    const progress = (value) => {
      job.progress = { ...job.progress, ...value };
      job.heartbeatAt = nowIso();
      this.store.saveJob(job).catch(() => undefined);
    };
    const maxRuntime = settings.limits.maxRuntimeMs;
    const budget = createBudget({
      maxRequests: settings.limits.maxRequestsPerRun,
      maxRuntimeMs: settings.limits.maxRuntimeMs,
    });
    const started = Date.now();
    try {
      let result = { assets: [], errors: [], warnings: [] };
      if (platform === "weibo" && kind !== "hot" && kind !== "repost") {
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
          sincePublishedAt,
          seenAtCursor,
          log: (entry) => this.log(entry),
        });
      } else if (platform === "weibo" && kind === "hot") {
        result = await collectWeiboHot({
          browser: this.browser,
          projectId,
          limit,
          budget,
          signal,
        });
      } else if (platform === "weibo" && kind === "repost") {
        result = await collectWeiboReposts({
          browser: this.browser,
          projectId,
          target,
          limit,
          budget,
          signal,
        });
      } else if (platform === "bilibili" && kind === "comments") {
        result = await collectBilibiliComments({
          browser: this.browser,
          projectId,
          target,
          pages,
          limit,
          minDelayMs: settings.limits.minDelayMs,
          maxDelayMs: settings.limits.maxDelayMs,
          budget,
          signal,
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
          sincePublishedAt,
          seenAtCursor,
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
            knownUrls,
            log: (entry) => this.log(entry),
          });
        }
      } else if (platform === "ao3" || platform === "lofter" || platform === "fanwork") {
        try {
          const fanwork = await collectFanwork({ browser: this.browser, projectId, url: target, budget });
          result = { assets: [], fanworks: [fanwork], errors: [] };
        } catch (error) {
          result = { assets: [], errors: [{ error: error.message, code: error.code || "" }] };
        }
      } else {
        fail(CODES.BAD_INPUT, `不支持的采集平台：${platform}`);
      }
      if (Date.now() - started > maxRuntime) {
        result.errors.push({ error: "超过单轮时间上限，已停止。", code: CODES.LIMIT_EXCEEDED });
      }
      if (signal.cancelled) {
        result = { ...result, assets: [], fanworks: [] };
      }
      const incoming = [
        ...(result.assets || []).map((asset) => ({ kind: "asset", payload: asset })),
        ...(result.fanworks || []).map((fanwork) => ({ kind: "fanwork", payload: fanwork })),
      ].filter((item) => {
        if (!sincePublishedAt) return true;
        const publishedAt = item.payload?.publishedAt || item.payload?.updatedAt || "";
        return !publishedAt || String(publishedAt) >= sincePublishedAt;
      });
      const stored = incoming.length
        ? await this.store.putCandidates(projectId, incoming, { jobId, sourceId: source?.sourceId })
        : { added: [], duplicates: [] };
      job.finishedAt = nowIso();
      const codes = new Set(result.errors.map((item) => item.code).filter(Boolean));
      if (result.status === "rate_limited_or_risk") codes.add(CODES.RATE_LIMITED);
      job.status = codes.has(CODES.NEEDS_LOGIN)
        ? "needs-login"
        : codes.has(CODES.RATE_LIMITED)
          ? "rate-limited"
          : codes.has(CODES.BLOCKED) || codes.has(CODES.CAPTCHA)
            ? "blocked"
            : result.errors.length && !stored.added.length
              ? "failed"
              : signal.cancelled
                ? "cancelled"
                : "succeeded";
      if (source) {
        const newest = incoming.map(item => item.payload?.publishedAt || item.payload?.updatedAt || "").filter(Boolean).sort().pop();
        const complete = job.status === "succeeded" && !result.errors.length;
        const empty = complete && (!incoming.length || result.status === "ok_empty");
        const cursor = complete && !empty && newest ? {
          version: 1, platform, kind: source.kind, strategy: "published-at-overlap",
          position: { id: "", publishedAt: newest }, completedAt: nowIso(), confidence: "best-effort",
        } : source.cursor || {};
        await this.store.finishSourceRun(projectId, source, {
          lastCapturedAt: nowIso(),
          lastRunId: jobId,
          lastStatus: empty ? "empty" : complete ? "succeeded" : result.errors.length ? "window-incomplete" : job.status,
          emptyStreak: empty ? Number(source.emptyStreak || 0) + 1 : 0,
          cursor,
        });
      }
      if (source && result.errors.length && stored.added.length && job.status === "succeeded") {
        job.status = "window-incomplete";
      }
      job.summary = `抓取 ${incoming.length} 条，候选 ${stored.added.length} 条，重复 ${stored.duplicates.length} 条。`;
      job.candidateCount = stored.added.length;
      job.error = result.errors.map((item) => item.error).filter(Boolean).join("；").slice(0, 800);
      job.warnings = (result.warnings || []).slice(0, 50);
      job.progress = { ...job.progress, count: stored.added.length };
      await this.store.saveJob(job);
      await this.log({
        event: "collect",
        jobId,
        platform,
        kind,
        candidates: stored.added.length,
        duplicates: stored.duplicates.length,
        errors: result.errors.length,
      });
      return publicData({
        job,
        candidates: stored.added,
        duplicates: stored.duplicates,
        assets: [],
        fanworks: [],
        warnings: job.warnings,
        errors: result.errors,
      });
    } catch (error) {
      job.finishedAt = nowIso();
      job.status = signal.cancelled ? "cancelled"
        : error.code === CODES.RATE_LIMITED ? "rate-limited"
        : error.code === CODES.NEEDS_LOGIN ? "needs-login"
        : [CODES.CAPTCHA, CODES.BLOCKED].includes(error.code) ? "blocked" : "failed";
      job.error = error instanceof Error ? error.message : String(error);
      await this.store.saveJob(job).catch(() => undefined);
      await this.log({ event: "collect-failed", jobId, error: job.error });
      return publicData({ job, candidates: [], assets: [], duplicates: [], warnings: job.warnings || [], errors: [{ error: job.error, code: error?.code || "" }] });
    } finally {
      if (ownedRunner) unregisterJob(this.store.dir, jobId);
      this.cancelled.delete(jobId);
    }
  }

  async startCollect(options = {}, stopped = null) {
    const projectId = requireProjectId(options);
    const project = await this.store.getProject(projectId);
    if (!project) fail(CODES.NOT_FOUND, `项目不存在：${projectId}`);
    const jobId = ids.job();
    const signal = { cancelled: false };
    const handle = { promise: null, signal };
    const job = {
      runnerPid: process.pid,
      jobId,
      projectId,
      platform: text(options.platform, 20) || "weibo",
      kind: text(options.kind, 20) || "search",
      target: text(options.target, 500),
      status: "queued",
      createdAt: nowIso(),
      startedAt: "",
      finishedAt: "",
      progress: { page: 0, pages: Number(options.pages) || 1, count: 0 },
      summary: "",
      error: "",
      warnings: [],
      candidateCount: 0,
      mode: "collect",
      logs: [],
    };
    registerJob(this.store.dir, jobId, handle);
    try {
      await this.store.saveJob(job);
    } catch (error) {
      unregisterJob(this.store.dir, jobId);
      throw error;
    }
    this.cancelled.set(jobId, signal);
    const promise = enqueueJob(this.store.dir, async () => {
      try {
        const reason = stopped?.get(job.platform);
        if (reason || signal.cancelled) {
          await this.store.saveJob({ ...job, status: "cancelled", finishedAt: nowIso(),
            summary: reason ? "本批同平台任务已停止，跳过本次请求：" + reason : "用户已取消。" });
          return;
        }
        const result = await this.collect({ ...options, projectId, _jobId: jobId, _signal: signal, _job: job });
        if (["needs-login", "blocked", "rate-limited"].includes(result.job.status)) {
          stopped?.set(job.platform, result.job.status);
        }
      } catch (error) {
        await this.store.saveJob({ ...job, status: "failed", finishedAt: nowIso(), error: error.message });
      } finally {
        this.cancelled.delete(jobId);
      }
    });
    handle.promise = promise;
    promise.finally(() => unregisterJob(this.store.dir, jobId)).catch(() => undefined);
    return { jobId, status: "queued" };
  }

  async startWatchlistCheck(options = {}) {
    const projectId = requireProjectId(options);
    const all = await this.store.listSources(projectId);
    const wanted = Array.isArray(options.sourceIds) ? options.sourceIds.map((item) => text(item, 60)).filter(Boolean) : [];
    const sources = all.filter((source) => source.enabled !== false && (!wanted.length || wanted.includes(source.sourceId))).slice(0, 6);
    if (!sources.length) fail(CODES.BAD_INPUT, "没有可检查的关注源。");
    const jobs = [];
    const stopped = new Map();
    for (const source of sources) {
      const kind = source.kind === "profile" ? "user" : (source.kind || "search");
      const started = await this.startCollect({
        projectId,
        platform: source.platform,
        kind,
        target: source.url,
        engine: source.engine,
        type: source.type,
        sourceId: source.sourceId,
        pages: 1,
        limit: 30,
      }, stopped);
      jobs.push({ sourceId: source.sourceId, ...started });
    }
    return { jobs };
  }

  async startCollectBatch(options = {}) {
    const projectId = requireProjectId(options);
    const tasks = Array.isArray(options.tasks) ? options.tasks.slice(0, 6) : [];
    if (!tasks.length) fail(CODES.BAD_INPUT, "批量启动至少需要 1 个任务。");
    const jobs = [];
    const stopped = new Map();
    for (const task of tasks) {
      jobs.push(await this.startCollect({ ...task, projectId }, stopped));
    }
    return { jobs, taskCount: jobs.length };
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
      candidates: results.reduce((sum, item) => sum + (item.candidates?.length || 0), 0),
      errors: results.flatMap((item) => item.errors || []),
    };
  }

  async reconcileJob(job) {
    if (!activeJob(job) || hasJob(this.store.dir, job.jobId)) return job;
    return this.store.updateJob(job.jobId, current => {
      if (!activeJob(current) || hasJob(this.store.dir, job.jobId)) return current;
      if (current.runnerPid && current.runnerPid !== process.pid) {
        try { process.kill(current.runnerPid, 0); return current; }
        catch (error) { if (error.code !== "ESRCH") return current; }
      }
      return { ...current, status: "interrupted", finishedAt: nowIso(), error: current.error || "任务运行器已退出，已标记为中断。" };
    });
  }

  async listJobs(options = {}) {
    const jobs = await this.store.listJobs(text(options.projectId, 60));
    return { jobs: (await Promise.all(jobs.map(job => this.reconcileJob(job)))).filter(Boolean) };
  }

  async jobStatus(options = {}) {
    const job = await this.reconcileJob(await this.store.getJob(text(options.jobId, 60)));
    if (!job) fail(CODES.NOT_FOUND, "任务不存在。");
    return { job };
  }

  async cancelJob(options = {}) {
    const jobId = text(options.jobId, 60);
    const signal = this.cancelled.get(jobId);
    if (signal) {
      signal.cancelled = true;
      signal.abort?.();
    }
    const job = await this.store.updateJob(jobId, current => {
      if (!current) fail(CODES.NOT_FOUND, "任务不存在。");
      return signal && activeJob(current) ? { ...current, status: "cancel-requested" } : current;
    });
    return { job };
  }

  async listAssets(options = {}) {
    const projectId = requireProjectId(options);
    const page = await this.store.listAssetsPage(projectId, {
      platform: text(options.platform, 20),
      classification: text(options.classification, 20),
      tag: text(options.tag, 40),
      query: text(options.query, 80),
      includeStale: options.includeStale !== false,
      limit: options.limit || 200,
      cursor: String(options.cursor || ""),
    });
    return { assets: page.assets, nextCursor: page.nextCursor, hasMore: page.hasMore };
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
      if (!manualScan.ok) fail(CODES.CONTENT_BLOCKED, "手工内容包含隐私或其他阻断信息，未入库。", manualScan.blockers);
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
    return publicData({ ok: true, assets: stored.added, duplicates: stored.duplicates, errors, warnings: manualWarnings });
  }

  async listCandidates(options = {}) {
    const projectId = requireProjectId(options);
    const page = await this.store.listCandidatesPage(projectId, {
      status: text(options.status, 20),
      kind: text(options.kind, 20),
      limit: options.limit || 200,
      cursor: String(options.cursor || ""),
    });
    return { candidates: page.candidates, nextCursor: page.nextCursor, hasMore: page.hasMore };
  }

  async reviewCandidates(options = {}) {
    const projectId = requireProjectId(options);
    const action = ["promote", "discard", "mark-risk"].includes(options.action) ? options.action : "";
    if (!action) fail(CODES.BAD_INPUT, "action 必须是 promote/discard/mark-risk。");
    const ids = Array.isArray(options.candidateIds)
      ? options.candidateIds.map((item) => text(item, 60)).filter(Boolean).slice(0, 100)
      : [];
    if (!ids.length) fail(CODES.BAD_INPUT, "candidateIds 不能为空。");
    const results = [];
    for (const candidateId of ids) {
      try {
        results.push(await this.store.reviewCandidate(projectId, candidateId, action, { reason: text(options.reason, 30) }));
      } catch (error) {
        results.push({ candidateId, error: error.message, code: error.code || "" });
      }
    }
    return { results };
  }

  async searchIdentities(options = {}) {
    const projectId = requireProjectId(options);
    const query = text(options.query, 80);
    if (!query) fail(CODES.BAD_INPUT, "请输入要消歧的名字。");
    const [assets, candidates, subjects] = await Promise.all([
      this.store.listAssets(projectId, { limit: 500, includeStale: true }),
      this.store.listCandidates(projectId, { limit: 500 }),
      this.store.listSubjects(projectId),
    ]);
    const seen = new Set();
    const out = [];
    const add = (account, source) => {
      const key = `${account.platform || "weibo"}:${account.uid || account.url || account.name}`;
      if (!key || seen.has(key)) return;
      seen.add(key);
      out.push({
        candidateId: ids.identity(),
        displayName: account.name || "",
        labelType: "public-name",
        platform: account.platform || "weibo",
        uid: account.uid || "",
        url: account.url || "",
        source,
        evidenceExcerpt: "",
        persistable: Boolean(account.uid || account.url),
        status: "suggested",
      });
    };
    for (const subject of subjects) {
      if (query && !`${subject.name} ${(subject.aliases || []).join(" ")}`.includes(query)) continue;
      if ((subject.accounts || []).length) {
        for (const account of subject.accounts) add({ ...account, name: subject.name }, { subjectId: subject.subjectId });
      } else {
        add({ platform: "weibo", uid: "", url: "", name: subject.name }, { subjectId: subject.subjectId });
      }
    }
    for (const asset of assets) {
      const haystack = `${asset.excerpt || ""} ${asset.authorName || ""}`;
      if (!haystack.includes(query)) continue;
      add({ platform: asset.platform, uid: "", url: "", name: asset.authorName || "" }, { assetId: asset.assetId, url: asset.displayUrl || asset.url });
    }
    for (const candidate of candidates) {
      const payload = candidate.payload || {};
      const haystack = `${payload.excerpt || ""} ${payload.author?.name || ""}`;
      if (!haystack.includes(query)) continue;
      add({ platform: payload.platform, uid: "", url: "", name: payload.author?.name || "" }, { candidateId: candidate.candidateId, url: payload.displayUrl || payload.url });
    }
    return { query, candidates: out.slice(0, 20) };
  }

  async confirmIdentity(options = {}) {
    const projectId = requireProjectId(options);
    const subjectId = text(options.subjectId, 60);
    const platform = text(options.platform, 20) || "weibo";
    const uid = text(options.uid, 60);
    const url = text(options.url, 300);
    if (!uid && !url) fail(CODES.BAD_INPUT, "至少提供 uid 或主页链接。");
    const saved = await this.store.saveSubject(projectId, { subjectId }, { platform, uid, url, verified: false });
    return { subject: saved };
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
    const claims = await this.store.listClaims(projectId, { all: true });
    const existing = claims.find((item) => item.claimId === claimId);
    if (!existing) fail(CODES.NOT_FOUND, "说法不存在。");
    const claim = await this.store.saveClaim(projectId, { claimId, review });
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
      this.store.listClaims(projectId, { all: true }),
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
    const candidates = [];
    const errors = [];
    for (const url of urls) {
      try {
        const fanwork = await collectFanwork({ browser: this.browser, projectId, url });
        const stored = await this.store.putCandidates(projectId, [{ kind: "fanwork", payload: fanwork }]);
        candidates.push(...stored.added);
          if (stored.duplicates.length) errors.push({ url, error: "该同人链接已存在候选或已入库。", code: "duplicate" });
      } catch (error) {
        errors.push({ url, error: error.message, code: error.code || "" });
      }
      await sleep(1200);
    }
    return publicData({ candidates, errors });
  }

  async listFanworks(options = {}) {
    const projectId = requireProjectId(options);
    const fanworks = await this.store.listFanworks(projectId);
    return { fanworks, stats: fanworkStats(fanworks) };
  }

  async fanworkRadar(options = {}) {
    const projectId = requireProjectId(options);
    const fanworks = await this.store.listFanworks(projectId);
    const aliasConfig = await this.store.getRadarAliases();
    const aliases = compileAliases(aliasConfig);
    const asOf = text(options.asOf, 40) || nowIso();
    if (!Number.isFinite(Date.parse(asOf))) fail(CODES.BAD_INPUT, "asOf 不是有效日期。");
    const window = options.window === "all" ? "all" : "90d";
    const status = ["all", "complete", "ongoing", "unknown"].includes(options.status) ? options.status : "all";
    const view = ["overview", "tags", "rareTags", "pairs", "cliches", "blankSpots"].includes(options.view) ? options.view : "overview";
    const limit = Math.min(100, Math.max(1, Number(options.limit) || 20));
    const stats = radarStats(fanworks, { asOf, window, status, aliases });
    const contentDigest = createHash("sha256")
      .update(JSON.stringify(fanworks.map((work) => [work.fanworkId, work.updatedAt, work.status, work.tags]).sort()))
      .digest("hex")
      .slice(0, 20);
    const snapshotId = createHash("sha256")
      .update(JSON.stringify({ projectId, asOf, window, status, aliasDigest: aliases.digest, version: stats.algorithmVersion, total: fanworks.length, contentDigest }))
      .digest("hex")
      .slice(0, 20);
    const allItems = {
      overview: [...stats.tags.slice(0, 10), ...stats.pairs.slice(0, 5)],
      tags: stats.tags,
      rareTags: stats.rareTags,
      pairs: stats.pairs,
      cliches: stats.cliches,
      blankSpots: stats.blankSpots,
    }[view];
    let offset = 0;
    if (options.cursor) {
      try {
        const parsed = JSON.parse(Buffer.from(String(options.cursor), "base64url").toString("utf8"));
        if (parsed.snapshotId !== snapshotId || parsed.view !== view || !Number.isFinite(Number(parsed.offset))) {
          fail(CODES.PAGE_CURSOR_INVALID, "雷达分页已失效，请刷新后重试。");
        }
        offset = Math.max(0, Number(parsed.offset));
      } catch (error) {
        if (error?.code === CODES.PAGE_CURSOR_INVALID) throw error;
        fail(CODES.PAGE_CURSOR_INVALID, "雷达分页已失效，请刷新后重试。");
      }
    }
    const items = allItems.slice(offset, offset + limit);
    const hasMore = offset + limit < allItems.length;
    const nextCursor = hasMore
      ? Buffer.from(JSON.stringify({ snapshotId, view, offset: offset + limit }), "utf8").toString("base64url")
      : "";
    return {
      scope: { projectId, window, status, asOf, algorithmVersion: stats.algorithmVersion, aliasDigest: aliases.digest },
      snapshotId,
      asOf,
      versions: { radar: stats.algorithmVersion, aliases: BUILTIN_ALIAS_VERSION, aliasRevision: aliasConfig.revision },
      view,
      summaryLine: radarSummaryLine(stats),
      metrics: stats.metrics,
      sampleCount: stats.sampleCount,
      taggedSampleCount: stats.taggedSampleCount,
      untaggedCount: stats.untaggedCount,
      dateFallbackCount: stats.dateFallbackCount,
      futureDateCount: stats.futureDateCount,
      unknownStatusCount: stats.unknownStatusCount,
      items,
      tags: stats.tags,
      rareTags: stats.rareTags,
      pairs: stats.pairs,
      cliches: stats.cliches,
      blankSpots: stats.blankSpots,
      warnings: stats.warnings,
      nextCursor,
      hasMore,
      total: allItems.length,
    };
  }

  async getRadarAliases() {
    const config = await this.store.getRadarAliases();
    const aliases = compileAliases(config);
    return {
      ...config,
      builtinVersion: BUILTIN_ALIAS_VERSION,
      aliasDigest: aliases.digest,
    };
  }

  async saveRadarAliases(options = {}) {
    const config = await this.store.saveRadarAliases(options);
    const aliases = compileAliases(config);
    return {
      ...config,
      builtinVersion: BUILTIN_ALIAS_VERSION,
      aliasDigest: aliases.digest,
    };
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
      this.store.listAssets(projectId, { all: true, includeStale: false }),
      this.store.listClaims(projectId, { all: true }),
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
    return withWorkspaceLock(this.store.dir, "briefs", async () => {
    const projectId = requireProjectId(options);
    const input = options.brief && typeof options.brief === "object" ? options.brief : options;
    const project = await this.store.getProject(projectId);
    if (!project) fail(CODES.NOT_FOUND, "项目不存在。");
    const assets = await this.store.listAssets(projectId, { all: true, includeStale: true });
    const known = new Map(assets.map((asset) => [asset.assetId, asset]));
    if (input.projectId && input.projectId !== projectId) fail(CODES.CONFLICT, "简报不属于当前项目。");
    const briefId = text(input.briefId, 60);
    const current = briefId ? await this.store.getBrief(projectId, briefId) : null;
    const expected = input.expectedRevision ?? options.expectedRevision;
    if ((current && current.projectId !== projectId)
        || (expected !== undefined && (!current || Number(expected) !== Number(current.revision || 1)))) {
      fail(CODES.CONFLICT, "简报已被修改或不属于当前项目，请重新加载。");
    }
    const revision = current ? Number(current.revision || 1) + 1 : 1;
    let briefInput = { ...input, projectId, revision };
    if (Array.isArray(input.sections) && input.sections.length) {
      const normalized = normalizeBrief(briefInput);
      const idsSeen = new Set();
      for (const section of normalized.sections) {
        if (idsSeen.has(section.id)) fail(CODES.BAD_INPUT, `简报 section id 重复：${section.id}`);
        idsSeen.add(section.id);
        const refs = new Set(section.citations.map((item) => item.assetId).filter(Boolean));
        for (const match of String(section.body || "").matchAll(/\[\[cite:([a-z0-9_]+)\]\]/gi)) refs.add(match[1]);
        for (const assetId of refs) {
          if (!known.has(assetId)) fail(CODES.BRIEF_CITATION_INVALID, `简报引用了不存在或不属于本项目的素材：${assetId}`);
        }
        section.citations = [...refs].map((assetId) => {
          const existing = (section.citations || []).find((item) => item.assetId === assetId) || {};
          const asset = known.get(assetId);
          return {
            assetId,
            url: displayUrlOf(asset),
            title: existing.title || asset?.excerpt || "",
            locator: existing.locator || "",
          };
        });
        const stale = section.citations.filter((item) => known.get(item.assetId)?.stale).map((item) => item.assetId);
        if (stale.length) normalized.warnings.push(`本节引用已失效：${stale.join("、")}`);
      }
      if (current) {
        for (const locked of (current.sections || []).filter((section) => section.locked)) {
          const incoming = normalized.sections.find((section) => section.id === locked.id);
          if (!incoming || incoming.locked === false || incoming.body !== locked.body || incoming.title !== locked.title) {
            fail(CODES.CONFLICT, `分节「${locked.title || locked.id}」已锁定，不能通过普通保存改写或解锁。`);
          }
        }
      }
      normalized.revision = revision;
      normalized.title = normalized.title || `${project.title} · 写前简报`;
      normalized.markdown = [
        `# ${normalized.title}`,
        "",
        `> ${project.disclaimer || DISCLAIMER}`,
        "",
        renderBriefSections(normalized.sections, assets),
        "",
        "---",
        "",
        normalized.warnings.length ? `> 提示：${normalized.warnings.join("；")}` : "",
      ].filter(Boolean).join("\n");
      briefInput = normalized;
    } else {
      if (current?.sections?.some(section => section.locked)) {
        fail(CODES.CONFLICT, "简报包含锁定分节，不能用全文覆盖。");
      }
      if (!String(input.markdown ?? "").trim()) fail(CODES.BAD_INPUT, "简报正文不能为空。");
    }
    const scan = scanText(String(briefInput.markdown ?? ""));
    if (!scan.ok) fail(CODES.CONTENT_BLOCKED, "简报包含阻断内容（隐私/未成年/露骨），不能保存。", scan.findings);
    const brief = await this.store.saveBrief(projectId, briefInput);
    return { brief };
    });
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
      this.store.listAssets(projectId, { all: true }),
      this.store.listClaims(projectId, { all: true }),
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
      payload = buildSnapshot({ project, subjects, cps, assets, claims, events, fanworks, brief: latestBrief });
    } else if (format === "kit") {
      payload = buildKitSources({ project, assets });
    } else if (format === "fanfic") {
      payload = buildFanficProposal({ project, subjects, cps, claims, assets });
    } else {
      payload = buildPersonaProposal({ project, subjects, claims, assets });
    }
    payload = publicData(payload);
    const scan = scanExport(payload);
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

  async downloadMedia(options = {}) {
    const projectId = requireProjectId(options);
    const assetId = text(options.assetId, 60);
    return downloadAssetMedia({
      validateUrl: resolvePublicHost,
      store: this.store,
      projectId,
      assetId,
      indices: options.indices || [],
      fetchImpl: this.fetchImpl,
      signal: options.signal || null,
    });
  }

  async getSummary(options = {}) {
    const projectId = requireProjectId(options);
    return { summary: await this.store.getSummary(projectId, text(options.summaryId, 60)) };
  }

  async listSummaries(options = {}) {
    const projectId = requireProjectId(options);
    return { summaries: await this.store.listSummaries(projectId, { limit: options.limit || 50 }) };
  }

  async summarizeRecords(projectId, sourceRefs) {
    const refs = (Array.isArray(sourceRefs) ? sourceRefs : [])
      .slice(0, 30)
      .map((item) => ({ kind: String(item?.kind || ""), id: String(item?.id || "").trim() }))
      .filter((item) => ["asset", "candidate", "fanwork"].includes(item.kind) && item.id);
    const records = [];
    for (const ref of refs) {
      try {
        let kind = ref.kind;
        let id = ref.id;
        if (kind === "candidate") {
          const candidate = await this.store.getCandidate(projectId, id);
          if (candidate.status !== "promoted" || !candidate.promotedTo || candidate.riskFlags?.length) continue;
          kind = candidate.kind;
          id = candidate.promotedTo;
        }
        if (kind === "asset") {
          const asset = await this.store.getAsset(projectId, id);
          if (asset.stale || asset.riskFlags?.some(flag => flag !== "real-person")) continue;
          records.push({ ...ref, title: asset.title || asset.author?.name || "素材", text: asset.text || asset.excerpt, tags: asset.tags });
        } else if (kind === "fanwork") {
          const work = (await this.store.listFanworks(projectId)).find(item => item.fanworkId === id);
          if (work) records.push({ ...ref, title: work.title, text: work.excerpt || work.title, tags: work.tags });
        }
      } catch {
        // A missing/stale source is reported as skipped by the input builder.
      }
    }
    return { refs, records };
  }

  async startSummarize(options = {}) {
    const projectId = requireProjectId(options);
    const settings = await this.store.getSettings();
    const config = summarizeConfig(settings);
    if (!config.enabled) {
      return { status: SUMMARY_DISABLED, reasonCode: "summarizer-disabled", jobId: "", job: null };
    }
    try {
      if (!config.endpoint || !config.model) throw new Error("endpoint/model 未配置");
      normalizeEndpoint(config.endpoint);
    } catch (error) {
      return { status: SUMMARY_DEGRADED, reasonCode: "invalid-config", jobId: "", warnings: [{ code: "invalid-config", message: error.message }] };
    }
    const { refs, records } = await this.summarizeRecords(projectId, options.sourceRefs);
    const built = buildSummarySources(records, config);
    if (refs.length > records.length) built.warnings.unshift({ code: "ineligible-source", message: "已跳过未入库、标记风险或失效的条目。" });
    if (!built.sources.length) {
      return { status: SUMMARY_DEGRADED, reasonCode: built.warnings[0]?.code || "empty", jobId: "", warnings: built.warnings };
    }
    const key = process.env[config.keyRef];
    if (!key) {
      return { status: SUMMARY_DEGRADED, reasonCode: "missing-key", jobId: "", warnings: [{ code: "missing-key", message: `未配置环境变量 ${config.keyRef}，仍可使用原文和雷达。` }] };
    }
    const jobId = ids.job();
    const job = {
      jobId,
      projectId,
      kind: "summary",
      platform: "summary",
      target: `${refs.length} 条`,
      status: "queued",
      startedAt: nowIso(),
      finishedAt: "",
      summary: "",
      error: "",
      candidateCount: 0,
      warnings: built.warnings,
    };
    job.runnerPid = process.pid;
    const controller = new AbortController();
    const signal = { cancelled: false, abortSignal: controller.signal, abort: () => controller.abort() };
    this.cancelled.set(jobId, signal);
    registerJob(this.store.dir, jobId, { signal, promise: null });
    try {
      await this.store.saveJob(job);
    } catch (error) {
      unregisterJob(this.store.dir, jobId);
      this.cancelled.delete(jobId);
      throw error;
    }
    this.runSummary({ projectId, jobId, job, config, key, sources: built.sources, refs, signal })
      .catch(async (error) => {
        job.status = "failed";
        job.finishedAt = nowIso();
        job.error = `摘要任务失败：${error instanceof Error ? error.message : String(error)}`;
        await this.store.saveJob(job).catch(() => undefined);
      })
      .finally(() => {
        unregisterJob(this.store.dir, jobId);
        this.cancelled.delete(jobId);
      });
    return { jobId, status: "queued", job };
  }

  async runSummary({ projectId, jobId, job, config, key, sources, refs, signal }) {
    const warnings = [...(job.warnings || [])];
    const byToken = new Map(sources.map((item) => [item.token, item]));
    const items = [];
    const batches = [];
    for (let i = 0; i < sources.length; i += Math.max(1, config.mapBatch)) batches.push(sources.slice(i, i + config.mapBatch));
    let requests = 0;
    let failed = 0;
    const deadline = Date.now() + Math.max(5000, config.maxRunMs);
    for (const batch of batches) {
      if (signal.cancelled) break;
      if (Date.now() >= deadline) {
        warnings.push({ code: "time-budget", message: "摘要时间预算已用完，保留已完成条目。" });
        break;
      }
      if (requests >= config.maxRequestsPerRun) {
        warnings.push({ code: "request-budget", message: "摘要请求预算已用完。" });
        break;
      }
      requests += 1;
      const callConfig = { ...config, timeoutMs: Math.max(1000, Math.min(config.timeoutMs, deadline - Date.now())) };
      const response = await callChat({ config: callConfig, key, messages: mapMessages(batch), signal: signal.abortSignal, fetchImpl: this.fetchImpl, transport: this.transport });
      if (!response.ok) {
        failed += 1;
        warnings.push({ code: response.reason || "request-failed", message: "部分条目摘要失败，已保留其他条目。" });
        if (response.reason === "rate-limit") break;
        continue;
      }
      const parsed = parseSummaryPayload(response.content, batch.map((item) => item.token));
      if (!parsed.ok) {
        failed += 1;
        warnings.push({ code: parsed.reason || "invalid-output", message: "模型输出未通过校验，已丢弃该批。" });
        continue;
      }
      for (const item of parsed.items) {
        const source = byToken.get(item.sourceToken);
        if (source) items.push({ sourceRef: { kind: source.kind, id: source.id }, sourceToken: source.token, summary: item.summary });
      }
    }
    if (!warnings.some(w => w.code === "rate-limit") && items.length > 1 && batches.length > 1 && requests < config.maxRequestsPerRun && !signal.cancelled && Date.now() < deadline) {
      const mergeConfig = { ...config, timeoutMs: Math.max(1000, Math.min(config.timeoutMs, deadline - Date.now())) };
      const merged = await callChat({
        config: mergeConfig,
        key,
        messages: reduceMessages(items.map((item) => ({ sourceToken: item.sourceToken, summary: item.summary }))),
        signal: signal.abortSignal,
        fetchImpl: this.fetchImpl,
        transport: this.transport,
      });
      if (merged.ok) {
        const parsed = parseSummaryPayload(merged.content, items.map((item) => item.sourceToken));
        if (parsed.ok) {
          const next = new Map(parsed.items.map((item) => [item.sourceToken, item.summary]));
          items.forEach((item) => { if (next.has(item.sourceToken)) item.summary = next.get(item.sourceToken); });
        }
      } else {
        warnings.push({ code: merged.reason || "reduce-failed", message: "摘要合并失败，保留分批结果。" });
      }
    }
    if (signal.cancelled) {
      job.status = "cancelled";
      job.finishedAt = nowIso();
      job.error = "用户取消。";
      await this.store.saveJob(job).catch(() => undefined);
      return;
    }
    let status = items.length === sources.length ? SUMMARY_OK : SUMMARY_DEGRADED;
    if (failed || warnings.some((item) => item.code !== "max-items" && item.code !== "max-input")) status = SUMMARY_DEGRADED;
    const fingerprints = {};
    for (const source of sources) fingerprints[source.token] = sourceFingerprint(source);
    const summary = await this.store.saveSummary(projectId, {
      status,
      reasonCode: status === SUMMARY_OK ? "" : warnings.find(w => w.code === "rate-limit")?.code || warnings[0]?.code || (items.length ? "partial" : "no-valid-items"),
      items,
      warnings,
      sourceRefs: refs,
      sourceFingerprints: fingerprints,
      model: config.model,
      jobId,
    });
    job.status = !items.length ? (summary.reasonCode === "rate-limit" ? "rate-limited" : "failed")
      : status === SUMMARY_OK ? "succeeded" : "partial";
    job.finishedAt = nowIso();
    job.summary = status === SUMMARY_OK ? `摘要 ${items.length} 条。` : `摘要未完成：${warnings[0]?.message || "无有效结果"}`;
    job.summaryId = summary.summaryId;
    job.candidateCount = items.length;
    job.error = items.length ? "" : summary.reasonCode;
    await this.store.saveJob(job).catch(() => undefined);
  }

  async applyBriefRadar(options = {}) {
    const projectId = requireProjectId(options);
    const briefId = text(options.briefId, 60);
    if (!briefId) fail(CODES.BAD_INPUT, "缺少 briefId。");
    return withWorkspaceLock(this.store.dir, "briefs", async () => {
    const radar = await this.fanworkRadar({ projectId, window: options.window || "90d", status: options.status || "all", asOf: options.asOf, view: "overview", limit: 20 });
    const snapshotId = text(options.snapshotId, 80) || radar.snapshotId;
    if (snapshotId !== radar.snapshotId) fail(CODES.CONFLICT, "雷达快照已变化，请刷新后重试。");
    const current = await this.store.getBrief(projectId, briefId);
    if (options.expectedRevision !== undefined && Number(options.expectedRevision) !== Number(current.revision || 1)) {
      fail(CODES.CONFLICT, "简报已被修改，请重新加载后再填入雷达。");
    }
    const existing = (current.sections || []).find((section) => section.sourceSnapshotId === snapshotId && section.origin === "radar");
    if (existing) return { brief: current, appliedSectionId: existing.id, alreadyApplied: true };
    if ((current.sections || []).length >= 20) fail(CODES.LIMIT_EXCEEDED, "简报分节已达 20 节上限，未填入。");
    const top = (radar.tags || []).slice(0, 12).map((item) => `${item.tag} ${item.count}`).join("、") || "暂无";
    const cliches = (radar.cliches || []).slice(0, 5).map((item) => `${item.a}+${item.b}（${item.count}）`).join("；") || "样本未达到门槛";
    const blanks = (radar.blankSpots || []).slice(0, 5).map((item) => `${item.a}+${item.b}`).join("；") || "样本未达到门槛";
    const body = [
      `范围：${radar.summaryLine}`,
      `Top Tag：${top}`,
      `高频组合候选：${cliches}`,
      `空白点候选：${blanks}`,
      "统计只来自本项目已收录的同人元数据；启发，不是市场结论。",
    ].join("\n");
    const section = {
      id: `radar-${snapshotId.slice(0, 10)}`,
      title: "同人雷达快照",
      body,
      citations: [],
      origin: "radar",
      sourceSnapshotId: snapshotId,
      radarEvidence: {
        window: radar.scope.window,
        status: radar.scope.status,
        asOf: radar.asOf,
        sampleCount: radar.sampleCount,
        taggedSampleCount: radar.taggedSampleCount,
        algorithmVersion: radar.scope.algorithmVersion,
        source: "idole.fanworkRadar",
      },
      edited: false,
      locked: false,
    };
    const nextSections = [...(current.sections || []), section];
    const project = await this.store.getProject(projectId);
    const assets = await this.store.listAssets(projectId, { all: true, includeStale: true });
    const markdown = [
      `# ${current.title || `${project.title} · 写前简报`}`,
      "",
      `> ${project.disclaimer || DISCLAIMER}`,
      "",
      renderBriefSections(nextSections, assets),
      "",
      "---",
      "",
      (current.warnings || []).length ? `> 提示：${current.warnings.join("；")}` : "",
    ].filter(Boolean).join("\n");
    const saved = await this.store.saveBrief(projectId, {
      ...current,
      sections: nextSections,
      revision: Number(current.revision || 1) + 1,
      markdown,
    });
    return { brief: saved, appliedSectionId: section.id, alreadyApplied: false };
    });
  }

  async setBriefSectionLock(options = {}) {
    const projectId = requireProjectId(options);
    return withWorkspaceLock(this.store.dir, "briefs", async () => {
    const briefId = text(options.briefId, 60);
    const sectionId = text(options.sectionId, 60);
    const current = await this.store.getBrief(projectId, briefId);
    if (options.expectedRevision !== undefined && Number(options.expectedRevision) !== Number(current.revision || 1)) {
      fail(CODES.CONFLICT, "简报已被修改，请重新加载后再锁定。");
    }
    const sections = (current.sections || []).map((section) => (section.id === sectionId ? { ...section, locked: Boolean(options.locked) } : section));
    if (!sections.some((section) => section.id === sectionId)) fail(CODES.NOT_FOUND, "简报分节不存在。");
    const project = await this.store.getProject(projectId);
    const assets = await this.store.listAssets(projectId, { all: true, includeStale: true });
    const markdown = [
      `# ${current.title || `${project.title} · 写前简报`}`,
      "",
      `> ${project.disclaimer || DISCLAIMER}`,
      "",
      renderBriefSections(sections, assets),
      "",
      "---",
      "",
      (current.warnings || []).length ? `> 提示：${current.warnings.join("；")}` : "",
    ].filter(Boolean).join("\n");
    const saved = await this.store.saveBrief(projectId, { ...current, sections, revision: Number(current.revision || 1) + 1, markdown });
    return { brief: saved };
    });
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
