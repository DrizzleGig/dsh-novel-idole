import fs from "node:fs/promises";
import path from "node:path";
import { createHash } from "node:crypto";
import { retention } from "./core/retention.mjs";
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
import { renderBriefSections, renderCiteTokens } from "./brief.mjs";
import { branchName, branchClaims, sceneAction, evidenceAction, digest } from "./authoring.mjs";
import { generate, previewUpdate, mergeUpdate } from "./brief-update.mjs";
import { classifyAsset } from "./classify.mjs";
import { createBudget } from "./budget.mjs";
import { registerJob, unregisterJob, hasJob, enqueueJob } from "./job-runner.mjs";
import { scanText, scanExport } from "./safety.mjs";
import { publicData, resolvePublicHost, displayUrlOf } from "./core/url.mjs";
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

const VERSION = "0.4.0";
const SHARED_CANCELLED = new Map();

function checkedCitations(body, citations, known) {
  const ids = new Set((Array.isArray(citations) ? citations : []).map(item => item?.assetId));
  const rest = String(body ?? "").replace(/\[\[cite:([a-z0-9_]+)\]\]/gi, (_, id) => {
    ids.add(id);
    return "";
  });
  if (/\[\[cite:/i.test(rest)) fail(CODES.BRIEF_CITATION_INVALID, "引用标记格式不完整，请检查 [[cite:assetId]]。");
  for (const id of ids) {
    if (!known.has(id)) fail(CODES.BRIEF_CITATION_INVALID, "简报来源无效或不属于当前项目 " + (id || "（空）"));
  }
  return ids;
}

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
    let indexError = "";
    let counts = { assets: 0, staleAssets: 0, pendingClaims: 0, conflicts: 0, events: 0, fanworks: 0, briefs: 0 };
    let subjects = [];
    let cps = [];
    if (projectId) {
      project = await this.store.getProject(projectId);
      if (project) {
        try {
          counts = await this.store.counts(projectId);
        } catch (error) {
          if (error.code !== CODES.PARSE_FAILED || !/素材索引|assets[\\/]index/.test(error.message)) throw error;
          indexError = error.message;
          counts = null;
        }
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
      ...(indexError ? { indexError } : {}),
      settings,
      browser,
      jobs: jobs.slice(0, 6),
      lastRetention: await this.store.readJson("retention.json", null),
      retentionError: await this.store.readJson("retention-error.json", null),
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
    return enqueueJob(this.store.dir, () => this.runCollect(options));
  }

  async runCollect(options) {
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
      source = sources.find(item => item.sourceId === options.sourceId);
      if (!source || !source.enabled || source.url !== target || source.platform !== platform ||
          (source.kind === "profile" ? "user" : source.kind) !== kind ||
          (options._sourceRevision !== undefined && (source.revision || 0) !== options._sourceRevision)) {
        fail(CODES.CONFLICT, "关注源已变更，已取消旧任务，请重新检查。");
      }
    }
    const sincePublishedAt = text(source?.cursor?.position?.publishedAt, 40);
    let knownUrls = [];
    const seenAtCursor = new Set();
    if (source) {
      const [knownAssets, knownCandidates] = await Promise.all([
        this.store.listAssets(projectId, { all: true, includeStale: true }),
        this.store.listCandidates(projectId, { all: true }),
      ]);
      for (const item of [...knownAssets, ...knownCandidates.map(candidate => candidate.payload)]) {
        if (item?.platform === platform && (item.kind === "comment") === (kind === "comments") && item.platformId) {
          seenAtCursor.add(item.platformId);
        }
      }
      knownUrls = [
        ...knownAssets.map((item) => item.canonicalUrl).filter(Boolean),
        ...knownCandidates.map((item) => item.payload?.canonicalUrl).filter(Boolean),
      ];
    }
    const pages = Math.min(settings.limits.maxPages, Math.max(1, Number(options.pages) || 1));
    const cap = Math.floor(Math.min(settings.limits.maxAssetsPerRun, Math.max(1, Number(options.limit) || 30)));
    // Read one extra result from the same response, never make an extra request for it.
    const limit = source ? cap + 1 : cap;
    const resume = source?.cursor?.resumePage;
    const startPage = Number.isSafeInteger(resume) && resume > 0 ? resume : 1;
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
          startPage,
          log: (entry) => this.log(entry),
        });
      } else if (platform === "weibo" && kind === "hot") {
        result = await collectWeiboHot({
          seenAtCursor,
          browser: this.browser,
          projectId,
          limit,
          budget,
          signal,
        });
      } else if (platform === "weibo" && kind === "repost") {
        result = await collectWeiboReposts({
          seenAtCursor,
          browser: this.browser,
          projectId,
          target,
          limit,
          budget,
          signal,
        });
      } else if (platform === "bilibili" && kind === "comments") {
        result = await collectBilibiliComments({
          seenAtCursor,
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
          startPage,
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
      const overflow = source && incoming.length > cap;
      if (overflow) incoming.length = cap;
      const insert = () => incoming.length
        ? this.store.putCandidates(projectId, incoming, { jobId, sourceId:source?.sourceId, skipDuplicates:!!source })
        : { added: [], duplicates: [] };
      const stored = !source ? await insert() : await this.store.projectAccess(projectId, async () => {
        const latest = (await this.store.listSources(projectId)).find(x => x.sourceId === source.sourceId);
        if (!latest || latest.revision !== source.revision || JSON.stringify(latest.cursor) !== JSON.stringify(source.cursor)) {
          fail(CODES.CONFLICT, "关注源或游标已改变，本批未提交。");
        }
        return insert();
      });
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
        const newest = [source.cursor?.pendingNewest, ...incoming.map(item =>
          item.payload?.publishedAt || item.payload?.updatedAt)].filter(Boolean).sort().pop();
        const complete = job.status === "succeeded" && !result.errors.length;
        const truncated = complete && (overflow || result.nextPage);
        const empty = complete && !truncated && !incoming.length;
        let cursor = source.cursor || {};
        if (truncated) {
          job.status = "window-incomplete";
          cursor = { ...cursor, pendingNewest:newest || "", resumePage:overflow ? startPage : result.nextPage };
          job.warnings = [{code:"window-incomplete",message:"本轮达到上限，已保留原时间边界，下次检查继续。"}];
        } else if (complete && !newest && cursor.resumePage) {
          cursor = { ...cursor };
          delete cursor.resumePage;
          delete cursor.pendingNewest;
        } else if (complete && newest) {
          cursor = {
            version: 1, platform, kind: source.kind, strategy: "published-at-overlap",
            position: { id: "", publishedAt: newest }, completedAt: nowIso(), confidence: "best-effort",
          };
        }
        await this.store.finishSourceRun(projectId, source, {
          lastCapturedAt: nowIso(),
          lastRunId: jobId,
          lastStatus: truncated ? "window-incomplete" : empty ? "empty" : complete ? "succeeded" : result.errors.length ? "window-incomplete" : job.status,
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
      job.warnings = [...job.warnings, ...(result.warnings || [])].slice(0, 50);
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
        const result = await this.runCollect({ ...options, projectId, _jobId: jobId, _signal: signal, _job: job });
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
        _sourceRevision: source.revision || 0,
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
    return { assets: page.assets, total:page.total, nextCursor: page.nextCursor, hasMore: page.hasMore };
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
    const manualText = String(options.text ?? "").trim();
    if (manualText.length > 4000) fail(CODES.LIMIT_EXCEEDED, "手工笔记超出 4000 字符上限 " + (manualText.length - 4000) + " 字符，请分段导入。");
    if (Array.isArray(options.urls) && options.urls.length > 10) fail(CODES.LIMIT_EXCEEDED, "每次最多导入 10 个链接。");
    const urls = Array.isArray(options.urls) ? options.urls.map((item) => String(item).trim()).filter(Boolean) : [];
    if (urls.some(url => url.length > 500)) fail(CODES.LIMIT_EXCEEDED, "链接超过 500 字符，请核对后重试。");
    const errors = [];
    const assets = [];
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
        text: manualText,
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
    if (!assets.length && !urls.length) fail(CODES.BAD_INPUT, "没有可导入的文本或链接。");
    const stored = assets.length ? await this.store.putAssets(projectId, assets) : {added:[], duplicates:[]};
    const candidates = [], failedIndices = [];
    if (urls.length) await enqueueJob(this.store.dir, async () => {
      for (const [index, url] of urls.entries()) {
        try {
          const payload = await collectWebUrl({browser:this.browser, projectId, url, note:"手工链接", budget});
          const flagged = !scanText(payload.text).ok || payload.riskFlags?.some(f => f !== "real-person");
          const result = await this.store.putCandidates(projectId, [{
            kind:"asset", payload, status:flagged ? "risk" : "pending", riskFlags:flagged ? ["content-risk"] : [],
          }], {skipDuplicates:true});
          candidates.push(...result.added);
          stored.duplicates.push(...result.duplicates);
        } catch (error) {
          failedIndices.push(index);
          errors.push({index, error:error.message, code:error.code || ""});
          if ([CODES.RATE_LIMITED,CODES.CAPTCHA,CODES.BLOCKED,CODES.NEEDS_LOGIN].includes(error.code)) {
            for (let i=index+1; i<urls.length; i++) failedIndices.push(i);
            break;
          }
        }
      }
    });
    return publicData({ok:true, assets:stored.added, candidates, duplicates:stored.duplicates, failedIndices, errors, warnings:manualWarnings});
  }

  async listCandidates(options = {}) {
    const projectId = requireProjectId(options);
    const page = await this.store.listCandidatesPage(projectId, {
      status: text(options.status, 20),
      kind: text(options.kind, 20),
      limit: options.limit || 200,
      cursor: String(options.cursor || ""),
    });
    return { candidates: page.candidates, pending:page.pending, nextCursor: page.nextCursor, hasMore: page.hasMore };
  }

  async reviewCandidates(options = {}) {
    const projectId = requireProjectId(options);
    const action = ["promote", "discard", "mark-risk", "clear-risk"].includes(options.action) ? options.action : "";
    if (!action) fail(CODES.BAD_INPUT, "action 必须是 promote/discard/mark-risk/clear-risk。");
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
      this.store.listAssets(projectId, { all: true }),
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
        const fanwork = await enqueueJob(this.store.dir, () => collectFanwork({ browser: this.browser, projectId, url }));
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

  async cleanup(options = {}) {
    return retention(this.store, {apply:options.confirm === true});
  }

  async rebuildAssetIndex(options = {}) {
    const projectId = requireProjectId(options);
    if (options.confirm !== true) fail(CODES.BAD_INPUT, "请明确确认重建素材索引。");
    return this.store.rebuildAssetIndex(projectId);
  }

  async briefInputs(projectId, branch = "") {
    const [project, subjects, cps, assets, claims, events, fanworks, promoted] = await Promise.all([
      this.store.ensureProject(projectId),
      this.store.listSubjects(projectId),
      this.store.listCps(projectId),
      this.store.listAssets(projectId, { all: true }),
      this.store.listClaims(projectId, { all: true }),
      this.store.listEvents(projectId),
      this.store.listFanworks(projectId),
      this.store.listCandidates(projectId, { status: "promoted", all: true }),
    ]);
    // A candidate can be flagged after promotion without rewriting its asset.
    const flagged = new Set(promoted.filter(row => row.riskFlags?.length).map(row => row.promotedTo));
    const inputs = { project, subjects, cps,
      assets: assets.filter(a => !flagged.has(a.assetId) && !a.riskFlags?.some(flag => flag !== "real-person")),
      claims, events, fanworks: fanworks.filter(work => !flagged.has(work.fanworkId)) };
    if (branch) {
      const overlay = await branchClaims(this, projectId, branch, claims);
      return { ...inputs, branch, claims: overlay.claims, issues: overlay.issues,
        sourceVersion: digest([inputs, branch, overlay]) };
    }
    // Include removed records and changes to evidence via a digest of the entire snapshot.
    const sourceVersion = createHash("sha256").update(JSON.stringify(inputs)).digest("hex");
    return { ...inputs, sourceVersion };
  }

  async listScenes(options = {}) {
    const projectId = requireProjectId(options);
    return this.store.projectAccess(projectId, () => sceneAction(this, projectId, options, "list"));
  }

  async inspectScene(options = {}) {
    const projectId = requireProjectId(options);
    return this.store.projectAccess(projectId, () => sceneAction(this, projectId, options, "inspect"));
  }

  async saveScene(options = {}) {
    const projectId = requireProjectId(options);
    return this.store.projectAccess(projectId, () => sceneAction(this, projectId, options, "save"));
  }

  async compareEvidence(options = {}) {
    const projectId = requireProjectId(options);
    return this.store.projectAccess(projectId, () => evidenceAction(this, projectId, options, "compare"));
  }

  async relinkEvidence(options = {}) {
    const projectId = requireProjectId(options);
    return this.store.projectAccess(projectId, () => evidenceAction(this, projectId, options, "relink"));
  }

  async saveEvidence(options = {}) {
    const projectId = requireProjectId(options);
    return this.store.projectAccess(projectId, () => evidenceAction(this, projectId, options, "save"));
  }

  async previewBriefUpdate(options = {}) {
    const projectId = requireProjectId(options);
    return this.store.projectAccess(projectId, () => this.refreshSections(projectId, options, false));
  }

  async applyBriefUpdate(options = {}) {
    const projectId = requireProjectId(options);
    return this.store.projectAccess(projectId, () => this.refreshSections(projectId, options, true));
  }

  async scenePrompt(options = {}) {
    const projectId = requireProjectId(options);
    return this.store.projectAccess(projectId, () => sceneAction(this, projectId, options, "prompt"));
  }

  async refreshSections(projectId, options, apply) {
    const current = await this.store.getBrief(projectId, text(options.briefId, 60));
    if (current.projectId !== projectId || current.revision !== options.expectedRevision) {
      fail(CODES.CONFLICT, "简报版本已变化，请重新加载。");
    }
    const inputs = await this.briefInputs(projectId, current.branch);
    const { built, preview } = previewUpdate(current, inputs);
    if (!apply) return preview;
    const merged = mergeUpdate(current, built, preview, options);
    return this.saveBrief({ ...merged, expectedRevision: current.revision, confirmSources: true }, merged.baseline);
  }

  async brief(options = {}) {
    const projectId = requireProjectId(options);
    return this.store.projectAccess(projectId, async () => {
      const inputs = await this.briefInputs(projectId, branchName(options.branch));
      const built = generate(inputs, options.cpId);
      const scan = scanText(built.markdown);
      if (!scan.ok) {
        built.warnings = [...(built.warnings || []), ...scan.findings.map((item) => `[${item.severity}] ${item.message}`)];
      }
      const brief = await this.store.saveBrief(projectId, built);
      return { brief, markdown: brief.markdown };
    });
  }

  async saveBrief(options = {}, reviewedBaseline = null) {
    const projectId = requireProjectId(options);
    return this.store.projectAccess(projectId, async () => {
      const input = options.brief && typeof options.brief === "object" ? options.brief : options;
      if (input.projectId && input.projectId !== projectId) fail(CODES.CONFLICT, "简报不属于当前项目。");
      const briefId = text(input.briefId, 60);
      const current = briefId ? await this.store.getBrief(projectId, briefId) : null;
      const expected = input.expectedRevision ?? options.expectedRevision;
      if ((current && (current.projectId !== projectId || expected === undefined))
          || (expected !== undefined && (!current || Number(expected) !== Number(current.revision || 1)))) {
        fail(CODES.CONFLICT, "简报已被修改或不属于当前项目，请重新加载。");
      }
      const {project, assets, sourceVersion} = await this.briefInputs(projectId, current?.branch);
      const known = new Map(assets.filter(a => !a.stale).map(a => [a.assetId, a]));
      const revision = current ? Number(current.revision || 1) + 1 : 1;
      let briefInput = {
        ...input, projectId, revision,
        branch: current?.branch || "", cpId: current?.cpId || "", baseline: reviewedBaseline || current?.baseline || [],
        sourceVersion: current && input.confirmSources !== true ? current.sourceVersion || "" : sourceVersion,
      };
      if (Array.isArray(input.sections) && input.sections.length) {
        const normalized = normalizeBrief(briefInput);
        const idsSeen = new Set();
        for (const section of normalized.sections) {
          if (idsSeen.has(section.id)) fail(CODES.BAD_INPUT, `简报 section id 重复：${section.id}`);
          idsSeen.add(section.id);
          const locked = current?.sections?.find(item => item.id === section.id && item.locked);
          if (locked && (!section.locked || section.title !== locked.title || section.body !== locked.body || JSON.stringify(section.citations) !== JSON.stringify(locked.citations))) {
            fail(CODES.CONFLICT, "已锁定分节的内容及引用不能更改。");
          }
          const prior = current?.sections?.find(row => row.id === section.id);
          if (prior && !locked && prior.body !== section.body && section.edited) {
            // Removing a literal marker must also remove its inherited citation metadata.
            section.citations = section.citations.filter(ref => !prior.body.includes("[[cite:" + ref.assetId + "]]") ||
              section.body.includes("[[cite:" + ref.assetId + "]]"));
          }
          const refs = checkedCitations(section.body, section.citations, known);
          if (locked) { Object.assign(section, locked); continue; }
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
        }
        if (current) {
          for (const locked of (current.sections || []).filter((section) => section.locked)) {
            const incoming = normalized.sections.find((section) => section.id === locked.id);
            if (!incoming || incoming.locked === false || incoming.body !== locked.body || incoming.title !== locked.title) {
              fail(CODES.CONFLICT, `分节「${locked.title || locked.id}」已锁定，不能通过普通保存改写或解锁。`);
            }
          }
        }
        normalized.citations = [...new Map(normalized.sections.flatMap(s => s.citations).map(c => [c.assetId, c])).values()];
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
        normalizeBrief(briefInput);
        const refs = checkedCitations(input.markdown, input.citations, known);
        briefInput.markdown = renderCiteTokens(input.markdown, assets);
        briefInput.citations = [...refs].map(assetId => ({assetId, url: displayUrlOf(known.get(assetId))}));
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
    return this.store.projectAccess(projectId, async () => {
      const format = ["markdown", "json", "kit", "fanfic", "persona"].includes(options.format)
        ? options.format
        : "markdown";
      const { project, subjects, cps, assets, claims, events, fanworks, sourceVersion } = await this.briefInputs(projectId);
      const includeBrief = format === "markdown" || format === "json";
      const id = includeBrief ? options.briefId || (await this.store.listBriefs(projectId))[0]?.briefId : "";
      const selected = id ? await this.store.getBrief(projectId, id) : null;
      if (id && !selected) fail(CODES.CONFLICT, "指定简报已不存在，请重新加载。");
      if (includeBrief && options.expectedRevision !== undefined && selected?.revision !== options.expectedRevision) {
        fail(CODES.CONFLICT, "要导出的简报版本已改变，请重新加载。");
      }
      const selectedVersion = selected?.branch ? (await this.briefInputs(projectId, selected.branch)).sourceVersion : sourceVersion;
      const latestBrief = selected?.sourceVersion === selectedVersion ? selected : null;
      const warning = selected && !latestBrief ? "简报的来源已有变化或旧版无法核对，本次已省略简报。请复核后确认或重新生成。" : "";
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
      if (warning) {
        if (format === "markdown") payload += "\n> " + warning + "\n";
        else payload.briefWarning = warning;
      }
      payload = publicData(payload);
      const scan = scanExport(payload);
      if (!scan.ok) {
        const blockedIds = assets.filter(asset => !scanExport(asset).ok).map(asset => asset.assetId);
        const hint = blockedIds.length ? " 请核对素材 " + blockedIds.slice(0, 10).join("、") : "";
        fail(CODES.CONTENT_BLOCKED, "导出包包含阻断内容（隐私/未成年/露骨），已拒绝导出。" + hint, scan.findings);
      }
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      const fileName = `${stamp}-${format}.${extension}`;
      const outDir = this.store.projectFile(projectId, "exports");
      await fs.mkdir(outDir, { recursive: true });
      const outPath = path.join(outDir, fileName);
      await fs.writeFile(outPath, typeof payload === "string" ? payload : `${JSON.stringify(payload, null, 2)}\n`, "utf8");
      const stat = await fs.stat(outPath);
      await this.log({ event: "export", projectId, format, file: outPath, bytes: stat.size });
      return { ok: true, format, warning, path: outPath, bytes: stat.size, disclaimer: project.disclaimer || DISCLAIMER };
    });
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

  async sourceAllowed(projectId, record, kind, id) {
    if (!record.sourceCandidateId) return true;
    const c = await this.store.getCandidate(projectId, record.sourceCandidateId);
    return c.kind === kind && c.status === "promoted" && c.promotedTo === id && !c.riskFlags?.length;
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
          if (!await this.sourceAllowed(projectId, asset, kind, id) || asset.stale || asset.riskFlags?.some(flag => flag !== "real-person")) continue;
          records.push({ ...ref, title: asset.title || asset.author?.name || "素材", text: asset.excerpt || asset.text, tags: asset.tags });
        } else if (kind === "fanwork") {
          const work = (await this.store.listFanworks(projectId)).find(item => item.fanworkId === id);
          if (work && await this.sourceAllowed(projectId, work, kind, id)) records.push({ ...ref, title: work.title, text: work.excerpt || work.title, tags: work.tags });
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
    if (options.sourceRefs?.length > 30) fail(CODES.LIMIT_EXCEEDED, "一次最多选择 30 条。");
    const { refs, records } = await this.summarizeRecords(projectId, options.sourceRefs);
    const built = buildSummarySources(records, config);
    if (refs.length > records.length) built.warnings.unshift({ code: "ineligible-source", message: "已跳过未入库、标记风险或失效的条目。" });
    if (!built.sources.length) {
      return { status: SUMMARY_DEGRADED, reasonCode: built.warnings[0]?.code || "empty", jobId: "", warnings: built.warnings };
    }
    const preview = built.sources.map(({title, text, tags}) => ({title, text, tags}));
    const digest = createHash("sha256").update(JSON.stringify([config.endpoint,config.model,refs,preview])).digest("hex");
    if (options.previewOnly === true) return { status:"preview", preview, digest, endpoint:config.endpoint, model:config.model, warnings:built.warnings };
    if (options.digest && options.digest !== digest) fail(CODES.CONFLICT, "摘要输入已变更，请重新预览。");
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
    let sent = 0;
    let failed = 0;
    const currentSources = async batch => {
      const settings = summarizeConfig(await this.store.getSettings());
      if (!settings.enabled || settings.endpoint !== config.endpoint || settings.model !== config.model || settings.keyRef !== config.keyRef) return [];
      const {records} = await this.summarizeRecords(projectId, batch);
      const fresh = buildSummarySources(records, config).sources;
      return batch.filter(source => fresh.some(item =>
        item.kind === source.kind && item.id === source.id && item.title === source.title &&
        item.text.startsWith(source.text) && JSON.stringify(item.tags) === JSON.stringify(source.tags)));
    };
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
      const current = await currentSources(batch);
      if (current.length !== batch.length) warnings.push({code:"source-changed",message:"素材已删除、更改、标风险或配置已变更，相关条目未发送。"});
      if (signal.cancelled || !current.length) continue;
      requests += 1;
      sent += current.length;
      const callConfig = { ...config, timeoutMs: Math.max(1000, Math.min(config.timeoutMs, deadline - Date.now())) };
      const response = await callChat({ config: callConfig, key, messages: mapMessages(current), signal: signal.abortSignal, fetchImpl: this.fetchImpl, transport: this.transport });
      if (!response.ok) {
        failed += 1;
        warnings.push({ code: response.reason || "request-failed", message: "部分条目摘要失败，已保留其他条目。" });
        if (response.reason === "rate-limit") break;
        continue;
      }
      const parsed = parseSummaryPayload(response.content, current.map((item) => item.token));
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
    let merge = !warnings.some(w => w.code === "rate-limit") && items.length > 1 && batches.length > 1 && requests < config.maxRequestsPerRun && !signal.cancelled && Date.now() < deadline;
    if (merge && (await currentSources(items.map(item => byToken.get(item.sourceToken)))).length !== items.length) {
      merge = false;
      warnings.push({code:"source-changed",message:"来源已变化，已跳过摘要合并。"});
    }
    if (merge && !signal.cancelled) {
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
    const requested = refs.length;
    const counts = { requested, skipped:requested-sent, sent, succeeded:items.length };
    const status = !failed && !warnings.length && items.length === requested ? SUMMARY_OK : SUMMARY_DEGRADED;
    const fingerprints = {};
    for (const source of sources) fingerprints[source.token] = sourceFingerprint(source);
    const summary = await this.store.saveSummary(projectId, {
      status,
      reasonCode: status === SUMMARY_OK ? "" : warnings.find(w => w.code === "rate-limit")?.code || warnings[0]?.code || (items.length ? "partial" : "no-valid-items"),
      items,
      warnings,
      sourceRefs: refs,
      sourceFingerprints: fingerprints,
      counts,
      model: config.model,
      jobId,
    });
    job.status = !items.length ? (summary.reasonCode === "rate-limit" ? "rate-limited" : "failed")
      : status === SUMMARY_OK ? "succeeded" : "partial";
    job.finishedAt = nowIso();
    job.counts = counts;
    job.warnings = warnings;
    job.summary = "摘要完成 " + items.length + "/" + requested + " 条，发出 " + sent + " 条，跳过 " + counts.skipped + " 条。" + (warnings[0]?.message || "");
    job.summaryId = summary.summaryId;
    job.candidateCount = items.length;
    job.error = items.length ? "" : summary.reasonCode;
    await this.store.saveJob(job).catch(() => undefined);
  }

  async applyBriefRadar(options = {}) {
    const projectId = requireProjectId(options);
    return this.store.projectAccess(projectId, async () => {
      const briefId = text(options.briefId, 60);
      if (!briefId) fail(CODES.BAD_INPUT, "缺少 briefId。");

      const radar = await this.fanworkRadar({ projectId, window: options.window || "90d", status: options.status || "all", asOf: options.asOf, view: "overview", limit: 20 });
      const snapshotId = text(options.snapshotId, 80) || radar.snapshotId;
      if (snapshotId !== radar.snapshotId) fail(CODES.CONFLICT, "雷达快照已变化，请刷新后重试。");
      const current = await this.store.getBrief(projectId, briefId);
      if (options.expectedRevision !== Number(current.revision || 1)) {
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
      const prior = current.sections?.length ? current.sections : [{
        id: "legacy-body", origin: "legacy", title: "原稿", body: current.markdown || "", citations: current.citations || [],
      }];
      const nextSections = [...prior, section];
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
    return this.store.projectAccess(projectId, async () => {

      const briefId = text(options.briefId, 60);
      const sectionId = text(options.sectionId, 60);
      const current = await this.store.getBrief(projectId, briefId);
      if (options.expectedRevision !== Number(current.revision || 1)) {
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
