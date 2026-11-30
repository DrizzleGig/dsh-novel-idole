import { compileAliases, normalizeFanworkTags, tagKey } from "./aliases.mjs";

export const RADAR_ALGORITHM_VERSION = "radar-v1";
export const RADAR_MAX_PAIR_TAGS = 100;
export const RADAR_MAX_BLANK_TAGS = 50;
export const RADAR_MIN_SAMPLE = 10;

export function parseEffectiveTime(work, asOf) {
  const asOfMs = Date.parse(asOf);
  if (Array.isArray(work?.dateWarnings) && work.dateWarnings.includes("ao3-date-future")) {
    return { time: null, source: "date-warning", future: true };
  }
  for (const [value, source] of [[work?.updatedAt, "updatedAt"], [work?.capturedAt, "capturedAt"]]) {
    if (!value) continue;
    const time = Date.parse(value);
    if (!Number.isFinite(time)) continue;
    if (Number.isFinite(asOfMs) && time > asOfMs) return { time: null, source, future: true };
    return { time, source, future: false };
  }
  return { time: null, source: "none", future: false };
}

function pairKey(a, b) {
  return [a, b].sort((x, y) => x.localeCompare(y)).join("\u0001");
}

export function radarStats(fanworks, options = {}) {
  const asOf = options.asOf || new Date().toISOString();
  const window = options.window === "all" ? "all" : "90d";
  const status = ["all", "complete", "ongoing", "unknown"].includes(options.status) ? options.status : "all";
  const aliases = options.aliases?.map ? options.aliases : compileAliases(options.aliases || {});
  const asOfMs = Date.parse(asOf);
  const cutoff = window === "90d" && Number.isFinite(asOfMs) ? asOfMs - 90 * 86_400_000 : -Infinity;
  const warnings = [];

  const works = [];
  let dateFallbackCount = 0;
  let futureDateCount = 0;
  let unknownStatusCount = 0;
  for (const work of Array.isArray(fanworks) ? fanworks : []) {
    const workStatus = ["complete", "ongoing", "unknown"].includes(work?.status) ? work.status : "unknown";
    if (workStatus === "unknown") unknownStatusCount += 1;
    if (status !== "all" && workStatus !== status) continue;
    const parsed = parseEffectiveTime(work, asOf);
    if (parsed.future) {
      futureDateCount += 1;
      continue;
    }
    if (parsed.source === "capturedAt") dateFallbackCount += 1;
    const time = parsed.time;
    if (window === "90d" && (!Number.isFinite(time) || time < cutoff || time > asOfMs)) continue;
    const normalized = normalizeFanworkTags(work?.tags, aliases);
    works.push({ work, normalized, time, status: workStatus });
  }

  const allStatusWorks = [];
  for (const work of Array.isArray(fanworks) ? fanworks : []) {
    const workStatus = ["complete", "ongoing", "unknown"].includes(work?.status) ? work.status : "unknown";
    if (status !== "all" && workStatus !== status) continue;
    const parsed = parseEffectiveTime(work, asOf);
    allStatusWorks.push({ work, normalized: normalizeFanworkTags(work?.tags, aliases), time: parsed.time, status: workStatus });
  }

  const tagged = works.filter((item) => item.normalized.normalizedTags.length > 0);
  const N = tagged.length;
  const total = works.length;
  const taggedAll = allStatusWorks.filter((item) => item.normalized.normalizedTags.length > 0).length;
  const frequency = new Map();
  const rawFrequency = new Map();
  for (const item of tagged) {
    for (const tag of item.normalized.normalizedTags) {
      const key = tagKey(tag);
      frequency.set(key, (frequency.get(key) || 0) + 1);
    }
    for (const tag of item.normalized.rawTags) rawFrequency.set(tagKey(tag), (rawFrequency.get(tagKey(tag)) || 0) + 1);
  }

  const tags = [...frequency.entries()]
    .map(([key, count]) => ({
      key,
      tag: [...tagged].find((item) => item.normalized.normalizedTags.some((tag) => tagKey(tag) === key))?.normalized.normalizedTags.find((tag) => tagKey(tag) === key) || key,
      count,
      share: N ? count / N : 0,
      rawVariants: [...new Set(tagged.flatMap((item) => item.normalized.tagMappings.filter((mapping) => mapping.key === key).flatMap((mapping) => mapping.raw)))].slice(0, 12),
    }))
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));

  const pairTags = tags.slice(0, RADAR_MAX_PAIR_TAGS);
  const allowed = new Set(pairTags.map((item) => item.key));
  const pairCounts = new Map();
  for (const item of tagged) {
    const keys = [...new Set(item.normalized.normalizedTags.map(tagKey))].filter((key) => allowed.has(key)).sort();
    for (let i = 0; i < keys.length; i += 1) {
      for (let j = i + 1; j < keys.length; j += 1) {
        const key = pairKey(keys[i], keys[j]);
        pairCounts.set(key, (pairCounts.get(key) || 0) + 1);
      }
    }
  }

  const byKey = new Map(tags.map((item) => [item.key, item]));
  const pairs = [];
  for (const [key, count] of pairCounts.entries()) {
    const [aKey, bKey] = key.split("\u0001");
    const a = byKey.get(aKey);
    const b = byKey.get(bKey);
    if (!a || !b) continue;
    const expected = N ? (a.count * b.count) / N : 0;
    const support = N ? count / N : 0;
    const lift = expected > 0 ? count / expected : null;
    pairs.push({
      key,
      a: a.tag,
      b: b.tag,
      count,
      support,
      expected,
      lift,
      score: lift === null ? 0 : support * (1 - 1 / Math.max(lift, 1)),
    });
  }
  pairs.sort((x, y) => y.score - x.score || y.count - x.count || x.key.localeCompare(y.key));

  const cliches = N >= RADAR_MIN_SAMPLE
    ? pairs.filter((pair) => pair.count >= 3 && pair.support >= 0.2 && pair.lift !== null && pair.lift >= 1.2)
    : [];
  const blankTags = tags.filter((item) => item.count >= 3 && item.count / Math.max(N, 1) >= 0.1).slice(0, RADAR_MAX_BLANK_TAGS);
  const blankSpots = [];
  if (N >= RADAR_MIN_SAMPLE) {
    for (let i = 0; i < blankTags.length; i += 1) {
      for (let j = i + 1; j < blankTags.length; j += 1) {
        const a = blankTags[i];
        const b = blankTags[j];
        const expected = (a.count * b.count) / N;
        if (expected < 3) continue;
        const count = pairCounts.get(pairKey(a.key, b.key)) || 0;
        if (count > 1) continue;
        const lift = count / expected;
        if (lift > 0.5) continue;
        blankSpots.push({
          key: pairKey(a.key, b.key),
          a: a.tag,
          b: b.tag,
          count,
          expected,
          lift,
          score: Math.min(a.count / N, b.count / N) * (1 - lift),
        });
      }
    }
  }
  blankSpots.sort((x, y) => y.score - x.score || x.key.localeCompare(y.key));

  const recent = allStatusWorks.filter((item) => Number.isFinite(item.time) && item.time >= cutoff && item.time <= asOfMs).length;
  const complete = tagged.filter((item) => item.status === "complete").length;
  const ongoing = tagged.filter((item) => item.status === "ongoing").length;
  const rawWorks = allStatusWorks.filter((item) => item.normalized.rawTags.length > 0).length;
  const mergedTagCount = tagged.reduce((sum, item) => sum + item.normalized.tagMappings.reduce((n, mapping) => n + Math.max(0, mapping.merged - 1), 0), 0);
  const aliasPairs = tagged.reduce((sum, item) => sum + item.normalized.tagMappings.filter((mapping) => mapping.aliasUsed).reduce((n, mapping) => n + mapping.raw.length, 0), 0);
  const freqDelta = tags.reduce((sum, item) => sum + item.count - (rawFrequency.get(item.key) || 0), 0);

  if (N < RADAR_MIN_SAMPLE) warnings.push({ code: "sample-small", message: `有效样本 ${N} 条，少于 ${RADAR_MIN_SAMPLE} 条；烂梗/空白点候选已隐藏。` });
  if (tagged.length < total) warnings.push({ code: "untagged", message: `${total - tagged.length} 条作品没有可统计的 Tag，未计入频次分母。` });
  if (dateFallbackCount) warnings.push({ code: "date-fallback", message: `${dateFallbackCount} 条作品缺少可靠更新时间，已回退采集时间。` });
  if (futureDateCount) warnings.push({ code: "date-future", message: `${futureDateCount} 条作品的日期在未来，已从近期窗口排除。` });
  if (tags.length > pairTags.length) warnings.push({ code: "pairs-truncated", message: `共现只统计频次前 ${RADAR_MAX_PAIR_TAGS} 个 Tag。` });

  return {
    algorithmVersion: RADAR_ALGORITHM_VERSION,
    window,
    status,
    asOf,
    total,
    sampleCount: total,
    taggedSampleCount: N,
    allTimeTaggedSampleCount: taggedAll,
    untaggedCount: total - tagged.length,
    dateFallbackCount,
    futureDateCount,
    unknownStatusCount,
    metrics: {
      aliasHitRate: rawWorks ? aliasPairs / rawWorks : 0,
      mergedTagCount,
      freqDelta,
      window90dShare: taggedAll ? recent / taggedAll : 0,
      completed: complete,
      ongoing,
      completedVsSerialRatio: ongoing ? complete / ongoing : null,
      pairCoverage: Math.min(tags.length, pairTags.length),
    },
    tags: tags.slice(0, 100),
    rareTags: tags.filter((item) => item.count === 1).slice(0, 50),
    pairs: pairs.slice(0, 100),
    cliches: cliches.slice(0, 30),
    blankSpots: blankSpots.slice(0, 30),
    warnings,
  };
}

export function radarSummaryLine(stats) {
  const m = stats.metrics;
  return `近 ${stats.window === "all" ? "全时段" : "90 天"} · 样本 ${stats.sampleCount}（有效 Tag ${stats.taggedSampleCount}） · 完结 ${m.completed} · 连载 ${m.ongoing}`;
}
