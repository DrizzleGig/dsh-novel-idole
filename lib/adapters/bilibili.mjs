import { fail, CODES } from "../core/errors.mjs";
import { stripHtml, excerpt } from "../core/text.mjs";
import { parseUnixSeconds, nowIso } from "../core/time.mjs";
import { canonicalizeUrl, bilibiliVideoIdFromUrl, detectPlatform } from "../core/url.mjs";
import { classifyCollectorError } from "../collect-state.mjs";
import { classifyAsset } from "../classify.mjs";

export const BILIBILI_BASE = "https://www.bilibili.com/";

export function bilibiliSearchUrl(keyword, page = 1) {
  return `https://api.bilibili.com/x/web-interface/search/type?search_type=video&order=pubdate&keyword=${encodeURIComponent(keyword)}&page=${page}`;
}

export function bilibiliViewUrl(id) {
  const text = String(id ?? "").trim();
  if (/^BV[0-9A-Za-z]+$/.test(text)) return `https://api.bilibili.com/x/web-interface/view?bvid=${text}`;
  if (/^av\d+$/i.test(text)) return `https://api.bilibili.com/x/web-interface/view?aid=${text.slice(2)}`;
  const fromUrl = bilibiliVideoIdFromUrl(text);
  if (fromUrl) return bilibiliViewUrl(fromUrl);
  fail(CODES.BAD_INPUT, "没有识别出 B 站 BV/av 号。");
}

export function bilibiliPlayerUrl(aid, cid) {
  return `https://api.bilibili.com/x/player/v2?aid=${encodeURIComponent(aid)}&cid=${encodeURIComponent(cid)}`;
}

function absoluteSubtitle(url) {
  const text = String(url ?? "").trim();
  if (!text) return "";
  if (text.startsWith("//")) return `https:${text}`;
  if (text.startsWith("http://") || text.startsWith("https://")) return text;
  return `https://${text.replace(/^\/+/, "")}`;
}

function searchResultToAsset(item, { projectId = "", query = "", page = 1 } = {}) {
  const bvid = String(item?.bvid || "");
  const aid = String(item?.aid || "");
  const url = bvid ? `https://www.bilibili.com/video/${bvid}` : `https://www.bilibili.com/video/av${aid}`;
  const title = stripHtml(item?.title || "");
  const description = stripHtml(item?.description || "");
  const author = String(item?.author || "");
  const classification = classifyAsset({
    platform: "bilibili",
    author: { name: author, verified: false, verifiedReason: "" },
    text: `${title}\n${description}`,
    kind: "video",
  });
  return {
    projectId,
    platform: "bilibili",
    kind: "video",
    url,
    canonicalUrl: canonicalizeUrl(url),
    platformId: bvid || aid,
    platformBid: bvid,
    author: { id: String(item?.mid || ""), name: author, url: item?.mid ? `https://space.bilibili.com/${item.mid}` : "", verified: false, verifiedReason: "" },
    publishedAt: parseUnixSeconds(item?.pubdate),
    capturedAt: nowIso(),
    text: `${title}\n\n${description}`.trim(),
    excerpt: excerpt(`${title} ${description}`, 500),
    topics: [],
    mentions: [],
    media: item?.pic ? [{ type: "image", url: absoluteSubtitle(item.pic), width: 0, height: 0 }] : [],
    stats: { likes: 0, comments: Number(item?.review || 0), reposts: 0, plays: Number(item?.play || 0) },
    context: { sourceType: "search", query, page, searchType: "video" },
    classification: classification.classification,
    confidence: classification.confidence,
    riskFlags: classification.riskFlags,
    tags: [],
    sourceQuery: String(query || ""),
    parseMode: "json",
    extra: {},
  };
}

function subtitleText(body) {
  if (!Array.isArray(body)) return "";
  const lines = [];
  for (const cue of body.slice(0, 3000)) {
    const content = String(cue?.content ?? "").trim();
    if (content) lines.push(content);
  }
  return lines.join("\n").slice(0, 8000);
}

export async function fetchBilibiliSubtitle(browser, aid, cid, budget) {
  const warnings = [];
  const add = (code, message) => warnings.push({ code, message, scope: "subtitle" });
  let payload;
  try {
    budget?.check("bilibili-subtitle");
    payload = await browser.fetchJson(bilibiliPlayerUrl(aid, cid), { baseUrl: BILIBILI_BASE });
  } catch (error) {
    add("subtitle-api-failed", `字幕接口请求失败：${error.message}`);
    return { text: "", language: "", warnings };
  }
  const subtitles = payload?.data?.subtitle?.subtitles;
  if (!Array.isArray(subtitles) || !subtitles.length) {
    add("subtitle-none", "该视频没有公开字幕。");
    return { text: "", language: "", warnings };
  }
  const preferred = subtitles.find((item) => /zh|中文/i.test(`${item.lan} ${item.lan_doc}`)) || subtitles[0];
  const url = absoluteSubtitle(preferred.subtitle_url);
  if (!url) {
    add("subtitle-url-missing", "字幕列表缺少可用地址。");
    return { text: "", language: "", warnings };
  }
  let json;
  try {
    json = await browser.fetchJson(url, { baseUrl: BILIBILI_BASE });
  } catch (error) {
    add("subtitle-fetch-failed", `字幕文件下载失败：${error.message}`);
    return { text: "", language: "", warnings };
  }
  const text = subtitleText(json?.body);
  if (!text) {
    add("subtitle-empty", "字幕文件没有可用文本。");
    return { text: "", language: String(preferred.lan_doc || preferred.lan || ""), warnings };
  }
  return { text, language: String(preferred.lan_doc || preferred.lan || ""), warnings };
}

export async function collectBilibili({
  browser,
  projectId,
  kind = "search",
  target = "",
  pages = 1,
  limit = 20,
  minDelayMs = 2000,
  maxDelayMs = 4000,
  signal,
  budget,
  progress,
  log,
  sincePublishedAt = "",
  seenAtCursor = new Set(),
  startPage = 1,
} = {}) {
  const assets = [];
  const errors = [];
  const warnings = [];
  const maxPages = Math.min(5, Math.max(1, Number(pages) || 1));
  const maxItems = Math.min(100, Math.max(1, Number(limit) || 20));
  const delay = () => new Promise((resolve) => setTimeout(resolve, minDelayMs + Math.random() * Math.max(0, maxDelayMs - minDelayMs)));
  try {
    await browser.navigate(BILIBILI_BASE, { waitMs: 900 });
  } catch {
    // a transient homepage failure should not block the API call; report it through the adapter error instead
  }

  if (kind === "video") {
    try {
      budget?.check("bilibili-video");
      const payload = await browser.fetchJson(bilibiliViewUrl(target), { baseUrl: BILIBILI_BASE });
      if (payload?.code !== 0 || !payload?.data) {
        const code = Number(payload?.code);
        if (code === -412) fail(CODES.RATE_LIMITED, `B 站视频接口限流：${payload?.message || code}`);
        if (code === -352 || code === -403) fail(CODES.BLOCKED, `B 站视频接口风控：${payload?.message || code}`);
        fail(CODES.NOT_FOUND, `B 站视频读取失败：${payload?.message || "未知错误"}`);
      }
      const data = payload.data;
      const pageList = Array.isArray(data.pages) ? data.pages : [];
      const firstPage = pageList[0] || {};
      const subtitle = await fetchBilibiliSubtitle(browser, data.aid, firstPage.cid || data.cid, budget);
      warnings.push(...(subtitle.warnings || []).map((item) => ({ ...item, page: 1 })));
      const text = `${data.title || ""}\n\n${stripHtml(data.desc || "")}${subtitle.text ? `\n\n【字幕】\n${subtitle.text}` : ""}`.trim();
      const classification = classifyAsset({
        platform: "bilibili",
        author: { name: data.owner?.name || "", verified: false, verifiedReason: "" },
        text,
        kind: "video",
      });
      assets.push({
        projectId,
        platform: "bilibili",
        kind: "video",
        url: `https://www.bilibili.com/video/${data.bvid || target}`,
        canonicalUrl: canonicalizeUrl(`https://www.bilibili.com/video/${data.bvid || target}`),
        platformId: String(data.bvid || data.aid || target),
        platformBid: String(data.bvid || ""),
        author: {
          id: String(data.owner?.mid || ""),
          name: String(data.owner?.name || ""),
          url: data.owner?.mid ? `https://space.bilibili.com/${data.owner.mid}` : "",
          verified: false,
          verifiedReason: "",
        },
        publishedAt: parseUnixSeconds(data.pubdate),
        capturedAt: nowIso(),
        text,
        excerpt: excerpt(text, 500),
        topics: [],
        mentions: [],
        media: data.pic ? [{ type: "image", url: data.pic, width: 0, height: 0 }] : [],
        stats: {
          likes: Number(data.stat?.like || 0),
          comments: Number(data.stat?.reply || 0),
          reposts: Number(data.stat?.share || 0),
          plays: Number(data.stat?.view || 0),
        },
        context: { sourceType: "video", subtitleLanguage: subtitle.language, pages: pageList.length },
        classification: classification.classification,
        confidence: classification.confidence,
        riskFlags: classification.riskFlags,
        tags: subtitle.text ? ["有字幕"] : [],
        sourceQuery: `video:${target}`,
        parseMode: "json",
        extra: {},
      });
      progress?.({ page: 1, pages: 1, count: 1, label: "video" });
    } catch (error) {
      errors.push({ page: 1, error: error.message, code: error.code || "" });
    }
    return { assets, errors, warnings, fetched: assets.length };
  }

  let nextPage = 0;
  for (let page = startPage; page < startPage + maxPages; page += 1) {
    if (signal?.cancelled) break;
    try {
      budget?.check("bilibili");
      const payload = await browser.fetchJson(bilibiliSearchUrl(target, page), { baseUrl: BILIBILI_BASE });
      if (payload?.code !== 0) {
        const code = Number(payload?.code);
        if (code === -412) fail(CODES.RATE_LIMITED, `B 站搜索限流：${payload?.message || code}`);
        if (code === -352 || code === -403) fail(CODES.BLOCKED, `B 站搜索风控：${payload?.message || code}`);
        fail(CODES.BLOCKED, `B 站搜索失败：${payload?.message || payload?.code}`);
      }
      const results = Array.isArray(payload?.data?.result) ? payload.data.result : [];
      nextPage = 0;
      if (!results.length) break;
      let pastBoundary = false;
      const before = assets.length;
      for (const item of results) {
        if (item?.type && item.type !== "video") continue;
        const asset = searchResultToAsset(item, { projectId, query: target, page });
        if (sincePublishedAt && asset.publishedAt && asset.publishedAt < sincePublishedAt) {
          pastBoundary = true;
          continue;
        }
        if (!seenAtCursor.has(asset.platformId)) assets.push(asset);
        if (assets.length >= maxItems) break;
      }
      progress?.({ page, pages: maxPages, count: assets.length, label: "search" });
      const fresh = assets.length - before;
      await log?.({ event: "bilibili-page", page, added: fresh });
      // A page consisting of known IDs does not exhaust an unfinished window.
      if (pastBoundary && !fresh) break;
      if (!pastBoundary && Number(payload.data.numPages) > page) nextPage = page + 1;
      if (assets.length >= maxItems) break;
    } catch (error) {
      errors.push({ page, error: error.message, code: error.code || "" });
      break;
    }
    await delay();
  }
  return { assets, errors, warnings, nextPage, fetched: assets.length };
}

export async function collectBilibiliComments({
  seenAtCursor = new Set(),
  browser,
  projectId,
  target = "",
  pages = 1,
  limit = 20,
  minDelayMs = 2000,
  maxDelayMs = 4000,
  budget,
  signal,
} = {}) {
  const maxPages = Math.min(3, Math.max(1, Number(pages) || 1));
  const maxItems = Math.min(50, Math.max(1, Number(limit) || 20));
  const delay = () => new Promise((resolve) => setTimeout(resolve, minDelayMs + Math.random() * Math.max(0, maxDelayMs - minDelayMs)));
  if (signal?.cancelled) return { assets: [], errors: [], fetched: 0 };
  budget?.check("bilibili-comments");
  const view = await browser.fetchJson(bilibiliViewUrl(target));
  if (Number(view?.code) === -412) fail(CODES.RATE_LIMITED, "B 站评论限流。");
  if ([-352, -403].includes(Number(view?.code))) fail(CODES.BLOCKED, "B 站评论风控。");
  if (Number(view?.code) !== 0) fail(CODES.NO_RESULT, `B 站视频信息不可用（code=${view?.code ?? "?"}）。`);
  const aid = view?.data?.aid;
  const bvid = String(view?.data?.bvid || (bilibiliVideoIdFromUrl(target) || ""));
  if (!aid) fail(CODES.NO_RESULT, "没有取得视频 aid，评论区可能不可用。");
  const videoUrl = bvid ? `https://www.bilibili.com/video/${bvid}` : `https://www.bilibili.com/video/av${aid}`;
  const assets = [];
  const errors = [];
  let failureStatus = "";
  for (let page = 1; page <= maxPages; page += 1) {
    if (signal?.cancelled) break;
    budget?.check("bilibili-comments");
    try {
      const payload = await browser.fetchJson(`https://api.bilibili.com/x/v2/reply?type=1&oid=${encodeURIComponent(aid)}&pn=${page}&sort=2`);
      if (Number(payload?.code) !== 0) fail(CODES.NO_RESULT, `B 站评论不可用（code=${payload?.code ?? "?"}，可能是风控/限流）。`);
      const replies = Array.isArray(payload?.data?.replies) ? payload.data.replies : [];
      if (!replies.length) break;
      for (const reply of replies) {
        const text = stripHtml(reply?.content?.message || "");
        if (!text) continue;
        const author = stripHtml(reply?.member?.uname || "B 站用户");
        const rpid = String(reply?.rpid || "");
        if (seenAtCursor.has(rpid)) continue;
        const url = `${videoUrl}?reply=${encodeURIComponent(rpid)}`;
        const body = `${author}：${text}`;
        const classification = classifyAsset({
          platform: "bilibili",
          author: { name: author, verified: Boolean(reply?.member?.official_verify?.type), verifiedReason: "" },
          text: body,
          kind: "comment",
        });
        assets.push({
          projectId,
          platform: "bilibili",
          kind: "comment",
          url,
          canonicalUrl: canonicalizeUrl(url),
          platformId: rpid,
          platformBid: bvid,
          author: { id: String(reply?.member?.mid || ""), name: author, url: "", verified: false, verifiedReason: "" },
          publishedAt: reply?.ctime ? new Date(Number(reply.ctime) * 1000).toISOString() : "",
          capturedAt: nowIso(),
          text: body,
          excerpt: excerpt(body, 300),
          topics: [],
          mentions: [],
          media: [],
          stats: { likes: Number(reply?.like || 0), comments: Number(reply?.rcount || 0), reposts: 0 },
          context: { sourceType: "comment", page, videoUrl, rpid },
          classification: classification.classification,
          confidence: Math.min(classification.confidence, 0.5),
          riskFlags: classification.riskFlags,
          tags: ["评论"],
          sourceQuery: `bilibili:comments:${bvid || aid}`,
          parseMode: "api",
          extra: {},
        });
        if (assets.length >= maxItems) break;
      }
      if (assets.length >= maxItems) break;
    } catch (error) {
      errors.push({ page, error: error.message, code: error.code || "" });
      failureStatus = classifyCollectorError(error);
      break;
    }
  }
  return { assets, errors, fetched: assets.length, status: failureStatus || (assets.length ? "ok_populated" : "ok_empty") };
}

