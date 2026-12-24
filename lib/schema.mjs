import { hashText, excerpt, stripHtml, extractTopics, extractMentions } from "./core/text.mjs";
import { nowIso } from "./core/time.mjs";
import { canonicalizeUrl, detectPlatform, displayUrlFor, displayUrlOf, sanitizeUrlsInText } from "./core/url.mjs";
import { fail, CODES } from "./core/errors.mjs";

export const DISCLAIMER = "本资料库仅用于虚构同人创作，不表示现实中存在恋爱关系，也不把未经证实的信息当作事实。";
export const SCHEMA_VERSION = 1;

export const CLASSIFICATIONS = ["official", "media", "fan", "rumor", "fanon", "unknown"];
export const CLAIM_STATUSES = ["fact", "reported", "rumor", "fanon"];
export const REVIEW_STATUSES = ["pending", "confirmed", "rejected"];
export const PROJECT_TYPES = ["solo", "group", "cp"];
export const EVENT_TYPES = ["work", "interaction", "statement", "controversy", "birthday", "stage", "award", "brand", "other"];
export const CANDIDATE_STATUSES = ["pending", "risk", "duplicate", "promoted", "discarded"];

export const DEFAULT_SETTINGS = {
  version: SCHEMA_VERSION,
  limits: {
    maxPages: 3,
    maxAssetsPerRun: 60,
    minDelayMs: 2000,
    maxDelayMs: 4000,
    maxRuntimeMs: 300000,
    maxRequestsPerRun: 80,
  },
  retention: { logDays: 14, cacheDays: 7, candidateDays: 14 },
  adult: { enabled: false, intimacy: "blocked" },
  summarizer: {
    enabled: false,
    endpoint: "",
    model: "",
    keyRef: "IDOLE_SUMMARIZER_API_KEY",
    timeoutMs: 15000,
    maxRawBytes: 262144,
    maxDecodedBytes: 1048576,
    maxIpAttempts: 3,
    maxInputChars: 6000,
    maxItemChars: 500,
    maxItems: 12,
    mapBatch: 4,
    maxOutputTokens: 2048,
    maxRequestsPerRun: 4,
    maxRunMs: 60000,
  },
  disclaimerVersion: 1,
  disclaimerAckAt: "",
  updatedAt: "",
};

function text(value, max = 200) {
  return String(value ?? "").replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").trim().slice(0, max);
}

function textArray(value, max = 20, itemMax = 80) {
  if (!Array.isArray(value)) return [];
  const out = [];
  const seen = new Set();
  for (const item of value) {
    const valueText = text(item, itemMax);
    if (!valueText || seen.has(valueText)) continue;
    seen.add(valueText);
    out.push(valueText);
    if (out.length >= max) break;
  }
  return out;
}

function number(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function boolean(value) {
  return Boolean(value);
}

function object(value) {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

export function normalizeSettings(input) {
  const source = object(input);
  const limits = object(source.limits);
  const retention = object(source.retention);
  const adult = object(source.adult);
  const summarizer = object(source.summarizer);
  return {
    version: SCHEMA_VERSION,
    limits: {
      maxPages: Math.min(10, Math.max(1, number(limits.maxPages, DEFAULT_SETTINGS.limits.maxPages))),
      maxAssetsPerRun: Math.min(300, Math.max(1, number(limits.maxAssetsPerRun, DEFAULT_SETTINGS.limits.maxAssetsPerRun))),
      minDelayMs: Math.max(1500, number(limits.minDelayMs, DEFAULT_SETTINGS.limits.minDelayMs)),
      maxDelayMs: Math.max(2000, number(limits.maxDelayMs, DEFAULT_SETTINGS.limits.maxDelayMs)),
      maxRuntimeMs: Math.min(900000, Math.max(30000, number(limits.maxRuntimeMs, DEFAULT_SETTINGS.limits.maxRuntimeMs))),
      maxRequestsPerRun: Math.min(300, Math.max(5, number(limits.maxRequestsPerRun, DEFAULT_SETTINGS.limits.maxRequestsPerRun))),
    },
    retention: {
      auto: retention.auto === true,
      logDays: Math.min(90, Math.max(1, number(retention.logDays, DEFAULT_SETTINGS.retention.logDays))),
      cacheDays: Math.min(90, Math.max(1, number(retention.cacheDays, DEFAULT_SETTINGS.retention.cacheDays))),
      candidateDays: Math.min(90, Math.max(1, number(retention.candidateDays, DEFAULT_SETTINGS.retention.candidateDays))),
    },
    adult: {
      enabled: boolean(adult.enabled),
      intimacy: adult.intimacy === "allowed" ? "allowed" : "blocked",
    },
    summarizer: {
      enabled: boolean(summarizer.enabled),
      endpoint: text(summarizer.endpoint, 300),
      model: text(summarizer.model, 80),
      keyRef: text(summarizer.keyRef, 80) || "IDOLE_SUMMARIZER_API_KEY",
      timeoutMs: Math.min(60000, Math.max(1000, number(summarizer.timeoutMs, DEFAULT_SETTINGS.summarizer.timeoutMs))),
      maxRawBytes: Math.min(1048576, Math.max(65536, number(summarizer.maxRawBytes, DEFAULT_SETTINGS.summarizer.maxRawBytes))),
      maxDecodedBytes: Math.min(4194304, Math.max(65536, number(summarizer.maxDecodedBytes, DEFAULT_SETTINGS.summarizer.maxDecodedBytes))),
      maxIpAttempts: Math.min(5, Math.max(1, number(summarizer.maxIpAttempts, DEFAULT_SETTINGS.summarizer.maxIpAttempts))),
      maxInputChars: Math.min(20000, Math.max(500, number(summarizer.maxInputChars, DEFAULT_SETTINGS.summarizer.maxInputChars))),
      maxItemChars: Math.min(2000, Math.max(100, number(summarizer.maxItemChars, DEFAULT_SETTINGS.summarizer.maxItemChars))),
      maxItems: Math.min(30, Math.max(1, number(summarizer.maxItems, DEFAULT_SETTINGS.summarizer.maxItems))),
      mapBatch: Math.min(10, Math.max(1, number(summarizer.mapBatch, DEFAULT_SETTINGS.summarizer.mapBatch))),
      maxOutputTokens: Math.min(8192, Math.max(64, number(summarizer.maxOutputTokens, DEFAULT_SETTINGS.summarizer.maxOutputTokens))),
      maxRequestsPerRun: Math.min(10, Math.max(1, number(summarizer.maxRequestsPerRun, DEFAULT_SETTINGS.summarizer.maxRequestsPerRun))),
      maxRunMs: Math.min(180000, Math.max(5000, number(summarizer.maxRunMs, DEFAULT_SETTINGS.summarizer.maxRunMs))),
    },
    disclaimerVersion: number(source.disclaimerVersion, 1),
    disclaimerAckAt: text(source.disclaimerAckAt, 40),
    updatedAt: text(source.updatedAt, 40) || nowIso(),
  };
}

export function normalizeProject(input, existing = null) {
  const source = object(input);
  const title = text(source.title ?? existing?.title, 80);
  if (!title) fail(CODES.BAD_INPUT, "项目标题不能为空。");
  const type = PROJECT_TYPES.includes(source.type) ? source.type : existing?.type || "solo";
  return {
    projectId: existing?.projectId || text(source.projectId, 60),
    title,
    type,
    fandom: text(source.fandom ?? existing?.fandom, 80),
    aliases: textArray(source.aliases ?? existing?.aliases, 20, 40),
    disclaimer: text(source.disclaimer ?? existing?.disclaimer, 300) || DISCLAIMER,
    note: text(source.note ?? existing?.note, 2000),
    revision: number(existing?.revision, 0) + 1,
    createdAt: existing?.createdAt || nowIso(),
    updatedAt: nowIso(),
  };
}

export function normalizeSubject(input, existing = null) {
  const source = object(input);
  const name = text(source.name ?? existing?.name, 60);
  if (!name) fail(CODES.BAD_INPUT, "明星/团体的名字不能为空。");
  const accounts = [];
  const rawAccounts = Array.isArray(source.accounts) ? source.accounts : existing?.accounts || [];
  if (rawAccounts.length > 8) fail(CODES.LIMIT_EXCEEDED, "每个人物最多绑定 8 个账号。");
  for (const account of rawAccounts) {
    const item = object(account);
    const platform = text(item.platform, 20) || "weibo";
    const uid = text(item.uid, 40);
    const url = text(item.url, 300);
    if (!uid && !url) continue;
    accounts.push({ platform, uid, url, verified: boolean(item.verified) });
  }
  const works = [];
  for (const work of (Array.isArray(source.works) ? source.works : existing?.works || []).slice(0, 100)) {
    const item = object(work);
    const title = text(item.title, 80);
    if (!title) continue;
    works.push({ title, role: text(item.role, 60), year: text(item.year, 10) });
  }
  return {
    subjectId: existing?.subjectId || text(source.subjectId, 60),
    name,
    kind: source.kind === "group" ? "group" : existing?.kind || "person",
    aliases: textArray(source.aliases ?? existing?.aliases, 20, 40),
    accounts,
    official: {
      agency: text(source.official?.agency ?? existing?.official?.agency, 80),
      verifiedReason: text(source.official?.verifiedReason ?? existing?.official?.verifiedReason, 120),
    },
    works,
    tags: textArray(source.tags ?? existing?.tags, 20, 30),
    note: text(source.note ?? existing?.note, 2000),
    createdAt: existing?.createdAt || nowIso(),
    updatedAt: nowIso(),
  };
}

export function normalizeCp(input, existing = null) {
  const source = object(input);
  const name = text(source.name ?? existing?.name, 60);
  if (!name) fail(CODES.BAD_INPUT, "CP 名不能为空。");
  return {
    cpId: existing?.cpId || text(source.cpId, 60),
    name,
    aliases: textArray(source.aliases ?? existing?.aliases, 20, 40),
    members: textArray(source.members ?? existing?.members, 8, 60),
    direction: text(source.direction ?? existing?.direction, 20) || "AB",
    tropes: textArray(source.tropes ?? existing?.tropes, 30, 40),
    dynamics: text(source.dynamics ?? existing?.dynamics, 3000),
    warnings: text(source.warnings ?? existing?.warnings, 2000),
    disclaimer: text(source.disclaimer ?? existing?.disclaimer, 300) || DISCLAIMER,
    createdAt: existing?.createdAt || nowIso(),
    updatedAt: nowIso(),
  };
}

export function normalizeAsset(input) {
  const source = object(input);
  const rawUrl = text(source.rawUrl ?? source.url, 500);
  const displayUrl = text(source.displayUrl, 500) || displayUrlFor(rawUrl);
  if (!rawUrl && !displayUrl) fail(CODES.BAD_INPUT, "素材缺少 URL。");
  const url = displayUrl || rawUrl;
  const platform = text(source.platform, 20) || detectPlatform(url);
  const rawText = stripHtml(source.text ?? "");
  const fullText = rawText.slice(0, 4000);
  const canonicalUrl = displayUrlFor(url) || canonicalizeUrl(rawUrl);
  const normalized = {
    assetId: text(source.assetId, 60),
    projectId: text(source.projectId, 60),
    platform,
    kind: text(source.kind, 20) || "post",
    url,
    displayUrl,
    rawUrl,
    canonicalUrl,
    platformId: text(source.platformId, 80),
    platformBid: text(source.platformBid, 40),
    sourceCandidateId: text(source.sourceCandidateId, 60),
    author: {
      id: text(source.author?.id, 80),
      name: text(source.author?.name, 80),
      url: text(source.author?.url, 400),
      verified: boolean(source.author?.verified),
      verifiedReason: text(source.author?.verifiedReason, 120),
    },
    publishedAt: text(source.publishedAt, 40),
    capturedAt: text(source.capturedAt, 40) || nowIso(),
    text: fullText,
    excerpt: text(source.excerpt, 500) || excerpt(fullText, 500),
    topics: textArray(source.topics, 20, 40),
    mentions: textArray(source.mentions, 20, 40),
    media: Array.isArray(source.media)
      ? source.media.slice(0, 20).map((item) => {
        const entry = object(item);
        return {
          type: text(entry.type, 20) || "image",
          url: text(entry.url, 500),
          width: number(entry.width, 0),
          height: number(entry.height, 0),
          localPath: text(entry.localPath, 300),
          bytes: number(entry.bytes, 0),
          contentType: text(entry.contentType, 80),
          downloadedAt: text(entry.downloadedAt, 40),
        };
      })
      : [],
    stats: {
      likes: number(source.stats?.likes),
      comments: number(source.stats?.comments),
      reposts: number(source.stats?.reposts),
      kudos: number(source.stats?.kudos),
      words: number(source.stats?.words),
      plays: number(source.stats?.plays),
    },
    context: object(source.context),
    classification: CLASSIFICATIONS.includes(source.classification) ? source.classification : "unknown",
    confidence: Math.min(1, Math.max(0, number(source.confidence, 0.4))),
    tags: textArray(source.tags, 30, 40),
    riskFlags: textArray(source.riskFlags, 10, 30),
    hash: text(source.hash, 80) || hashText(`${platform}\n${canonicalUrl}\n${fullText}`),
    sourceQuery: text(source.sourceQuery, 120),
    parseMode: text(source.parseMode, 20) || "json",
    stale: boolean(source.stale),
    deletedAt: text(source.deletedAt, 40),
    note: text(source.note, 2000),
    extra: object(source.extra),
  };
  if (!normalized.topics.length) normalized.topics = extractTopics(fullText);
  if (!normalized.mentions.length) normalized.mentions = extractMentions(fullText);
  if (!normalized.riskFlags.length && (platform === "weibo" || platform === "bilibili")) {
    normalized.riskFlags = ["real-person"];
  }
  return normalized;
}

export function assetMeta(asset) {
  const url = displayUrlOf(asset);
  return {
    assetId: asset.assetId,
    projectId: asset.projectId,
    title: text(asset.context?.title, 120),
    platform: asset.platform,
    kind: asset.kind,
    url,
    displayUrl: url,
    canonicalUrl: url,
    platformId: asset.platformId,
    authorName: asset.author?.name || "",
    publishedAt: asset.publishedAt,
    capturedAt: asset.capturedAt,
    indexedAt: asset.indexedAt || asset.capturedAt,
    excerpt: asset.excerpt,
    classification: asset.classification,
    confidence: asset.confidence,
    tags: asset.tags,
    riskFlags: asset.riskFlags,
    stale: asset.stale,
    hash: asset.hash,
    sourceQuery: sanitizeUrlsInText(asset.sourceQuery || ""),
  };
}

function evidenceIds(value) {
  if (value == null) return [];
  if (!Array.isArray(value) || value.some(id => typeof id !== "string" || !id.trim() || id.length > 60)) {
    fail(CODES.BAD_INPUT, "证据必须为有效的素材 ID 列表。");
  }
  if (value.length > 30) fail(CODES.LIMIT_EXCEEDED, "证据超过 30 条，未保存。");
  return textArray(value, 30, 60);
}

export function normalizeClaim(input, existing = null) {
  const source = object(input);
  const statement = text(source.statement ?? existing?.statement, 500);
  if (!statement) fail(CODES.BAD_INPUT, "说法不能为空。");
  const cpId = text(source.cpId ?? existing?.cpId, 60);
  const isCp = Boolean(cpId);
  const status = isCp ? "fanon" : CLAIM_STATUSES.includes(source.status) ? source.status : existing?.status || "reported";
  return {
    claimId: existing?.claimId || text(source.claimId, 60),
    projectId: text(source.projectId ?? existing?.projectId, 60),
    subjectId: text(source.subjectId ?? existing?.subjectId, 60),
    cpId,
    statement,
    category: text(source.category ?? existing?.category, 30) || "other",
    status,
    evidence: evidenceIds(source.evidence ?? existing?.evidence),
    confidence: Math.min(1, Math.max(0, number(source.confidence ?? existing?.confidence, 0.5))),
    review: REVIEW_STATUSES.includes(source.review) ? source.review : existing?.review || "pending",
    date: text(source.date ?? existing?.date, 40),
    conflict: boolean(source.conflict ?? existing?.conflict),
    stale: Boolean(existing?.stale || source.stale),
    note: text(source.note ?? existing?.note, 1000),
    createdAt: existing?.createdAt || nowIso(),
    updatedAt: nowIso(),
  };
}

export function normalizeEvent(input, existing = null) {
  const source = object(input);
  const title = text(source.title ?? existing?.title, 120);
  if (!title) fail(CODES.BAD_INPUT, "事件标题不能为空。");
  return {
    eventId: existing?.eventId || text(source.eventId, 60),
    projectId: text(source.projectId ?? existing?.projectId, 60),
    date: text(source.date ?? existing?.date, 40),
    title,
    type: EVENT_TYPES.includes(source.type) ? source.type : existing?.type || "other",
    subjectIds: textArray(source.subjectIds ?? existing?.subjectIds, 8, 60),
    evidence: evidenceIds(source.evidence ?? existing?.evidence),
    status: CLAIM_STATUSES.includes(source.status) ? source.status : existing?.status || "reported",
    note: text(source.note ?? existing?.note, 1000),
    createdAt: existing?.createdAt || nowIso(),
    updatedAt: nowIso(),
  };
}

export function normalizeFanwork(input, existing = null) {
  const source = object(input);
  const rawUrl = text(source.rawUrl ?? source.url ?? existing?.rawUrl ?? existing?.url, 500);
  const displayUrl = text(source.displayUrl ?? existing?.displayUrl, 500) || displayUrlFor(rawUrl);
  if (!rawUrl && !displayUrl) fail(CODES.BAD_INPUT, "同人作品缺少 URL。");
  return {
    fanworkId: existing?.fanworkId || text(source.fanworkId, 60),
    projectId: text(source.projectId ?? existing?.projectId, 60),
    platform: text(source.platform, 20) || detectPlatform(displayUrl || rawUrl),
    url: displayUrl || rawUrl,
    displayUrl,
    rawUrl,
    canonicalUrl: displayUrlFor(displayUrl || rawUrl) || canonicalizeUrl(rawUrl),
    sourceCandidateId: text(source.sourceCandidateId ?? existing?.sourceCandidateId, 60),
    title: text(source.title ?? existing?.title, 200) || "未命名作品",
    author: text(source.author ?? existing?.author, 100),
    pairing: text(source.pairing ?? existing?.pairing, 100),
    tags: textArray(source.tags ?? existing?.tags, 30, 50),
    rating: text(source.rating ?? existing?.rating, 20),
    wordCount: number(source.wordCount ?? existing?.wordCount),
    stats: {
      kudos: number(source.stats?.kudos ?? existing?.stats?.kudos),
      comments: number(source.stats?.comments ?? existing?.stats?.comments),
      likes: number(source.stats?.likes ?? existing?.stats?.likes),
    },
    updatedAt: text(source.updatedAt ?? existing?.updatedAt, 40),
    chapterCurrent: source.chapterCurrent === null ? null : number(source.chapterCurrent ?? existing?.chapterCurrent, null),
    chapterTotal: source.chapterTotal === null ? null : number(source.chapterTotal ?? existing?.chapterTotal, null),
    dateWarnings: textArray(source.dateWarnings ?? existing?.dateWarnings, 10, 60),
    status: ["complete", "ongoing", "unknown"].includes(source.status) ? source.status : existing?.status || "unknown",
    excerpt: text(source.excerpt ?? existing?.excerpt, 300),
    source: text(source.source ?? existing?.source, 30) || "manual",
    capturedAt: text(source.capturedAt ?? existing?.capturedAt, 40) || nowIso(),
    createdAt: existing?.createdAt || nowIso(),
  };
}

export function normalizeBrief(input) {
  const source = object(input);
  if (source.citations?.length > 500 || (Array.isArray(source.sections) && source.sections.some(s => s?.citations?.length > 500))) {
    fail(CODES.LIMIT_EXCEEDED, "简报引用列表超过 500 条，未保存。");
  }
  if (source.sections?.length > 20) fail(CODES.LIMIT_EXCEEDED, "简报最多 20 节，超出 " + (source.sections.length - 20) + " 节，未保存。");
  for (const body of [source.markdown, ...(Array.isArray(source.sections) ? source.sections.map(s => s?.body) : [])]) {
    const excess = String(body ?? "").length - 80000;
    if (excess > 0) fail(CODES.LIMIT_EXCEEDED, "简报正文或分节超过 80000 字符上限，超出 " + excess + "，未保存。");
  }
  const sections = Array.isArray(source.sections) ? source.sections.map((section, index) => {
    const item = object(section);
    return {
      id: text(item.id, 60) || `section-${index + 1}`,
      title: text(item.title, 120),
      body: String(item.body ?? ""),
      citations: Array.isArray(item.citations)
        ? item.citations.slice(0, 500).map((citation) => {
          const entry = object(citation);
          return {
            assetId: text(entry.assetId, 60),
            url: text(entry.url, 500),
            title: text(entry.title, 200),
            locator: text(entry.locator, 200),
          };
        })
        : [],
      edited: Boolean(item.edited),
      locked: Boolean(item.locked),
      origin: ["legacy", "manual", "deterministic", "radar"].includes(item.origin) ? item.origin : "legacy",
      sourceSnapshotId: text(item.sourceSnapshotId, 80),
      radarEvidence: item.radarEvidence && typeof item.radarEvidence === "object" ? item.radarEvidence : null,
      updatedAt: text(item.updatedAt, 40),
      revision: Math.max(1, number(item.revision, 1)),
    };
  }) : [];
  return {
    briefId: text(source.briefId, 60),
    sourceVersion: text(source.sourceVersion, 64),
    cpId: text(source.cpId, 60),
    branch: text(source.branch, 40),
    baseline: Array.isArray(source.baseline) ? source.baseline.slice(0, 20).map(item => ({
      id: text(item.id, 60), hash: text(item.hash, 64),
      refs: (item.refs || []).map(ref => ({ assetId: text(ref.assetId, 60), version: text(ref.version, 64) })),
    })) : [],
    projectId: text(source.projectId, 60),
    title: text(source.title, 120) || "写前简报",
    markdown: String(source.markdown ?? ""),
    sections,
    citations: Array.isArray(source.citations) ? source.citations.slice(0, 500) : [],
    warnings: textArray(source.warnings, 30, 200),
    generatedAt: text(source.generatedAt, 40) || nowIso(),
    model: text(source.model, 80) || "deterministic",
    revision: Math.max(1, number(source.revision, 1)),
    schemaVersion: 2,
  };
}

export function normalizeCandidate(input, existing = null) {
  const source = object(input);
  const kind = source.kind === "fanwork" ? "fanwork" : "asset";
  const rawPayload = object(source.payload);
  const payload = kind === "fanwork"
    ? normalizeFanwork({ ...rawPayload, projectId: source.projectId ?? existing?.projectId }, existing?.payload || null)
    : normalizeAsset({ ...rawPayload, projectId: source.projectId ?? existing?.projectId }, existing?.payload || null);
  const dedupeKey = text(source.dedupeKey, 120)
    || (payload.platformId ? `${payload.platform}:${payload.platformId}` : "")
    || (payload.canonicalUrl ? `url:${payload.canonicalUrl}` : "");
  return {
    candidateId: existing?.candidateId || text(source.candidateId, 60),
    projectId: text(source.projectId ?? existing?.projectId, 60),
    kind,
    payload,
    status: CANDIDATE_STATUSES.includes(source.status) ? source.status : existing?.status || "pending",
    riskFlags: textArray(source.riskFlags ?? existing?.riskFlags, 20, 30),
    dedupeKey,
    duplicateOf: text(source.duplicateOf ?? existing?.duplicateOf, 60),
    sourceId: text(source.sourceId ?? existing?.sourceId, 60),
    jobId: text(source.jobId ?? existing?.jobId, 60),
    createdAt: existing?.createdAt || nowIso(),
    indexedAt: existing?.indexedAt || text(source.indexedAt, 40) || existing?.createdAt || nowIso(),
    reviewedAt: text(source.reviewedAt ?? existing?.reviewedAt, 40),
    promotedTo: text(source.promotedTo ?? existing?.promotedTo, 60),
    warnings: textArray(source.warnings ?? existing?.warnings, 20, 200),
  };
}

export function normalizeSource(input, existing = null) {
  const source = object(input);
  const url = text(source.url ?? existing?.url, 500);
  if (!url) fail(CODES.BAD_INPUT, "来源缺少 URL。");
  const rawCursor = source.cursor ?? existing?.cursor;
  const cursor = rawCursor && typeof rawCursor === "object" && !Array.isArray(rawCursor)
    ? rawCursor
    : rawCursor
      ? { version: 0, strategy: "legacy-opaque", value: text(rawCursor, 500) }
      : {};
  return {
    sourceId: existing?.sourceId || text(source.sourceId, 60),
    projectId: text(source.projectId ?? existing?.projectId, 60),
    platform: text(source.platform ?? existing?.platform, 20) || detectPlatform(url),
    kind: text(source.kind ?? existing?.kind, 30) || "profile",
    type: text(source.type ?? existing?.type, 20) || "all",
    engine: text(source.engine ?? existing?.engine, 20) || "bing",
    url: displayUrlFor(url) || url,
    displayUrl: displayUrlFor(url),
    rawUrl: text(source.rawUrl ?? source.url ?? existing?.rawUrl ?? url, 500),
    title: text(source.title ?? existing?.title, 120),
    enabled: source.enabled === undefined ? existing?.enabled !== false : boolean(source.enabled),
    lastCapturedAt: text(source.lastCapturedAt ?? existing?.lastCapturedAt, 40),
    lastRunId: text(source.lastRunId ?? existing?.lastRunId, 60),
    lastStatus: text(source.lastStatus ?? existing?.lastStatus, 40),
    emptyStreak: number(source.emptyStreak ?? existing?.emptyStreak, 0),
    cursor,
    createdAt: existing?.createdAt || nowIso(),
    updatedAt: nowIso(),
  };
}

export function publicSettings(settings) {
  return normalizeSettings(settings);
}
