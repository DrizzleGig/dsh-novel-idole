import { fail, CODES } from "../core/errors.mjs";
import { createHash } from "node:crypto";
import { stripHtml, excerpt, extractTopics, extractMentions } from "../core/text.mjs";
import { parseWeiboTime, nowIso } from "../core/time.mjs";
import { canonicalizeUrl, supertopicIdFromUrl, weiboIdFromUrl, weiboUidFromUrl } from "../core/url.mjs";
import { classifyAsset } from "../classify.mjs";

export const WEIBO_BASE = "https://m.weibo.cn/";

const SEARCH_TYPES = {
  all: "1",
  realtime: "61",
  image: "63",
  video: "64",
  user: "3",
  topic: "38",
  supertopic: "98",
  hot: "60",
};

export function normalizeWeiboSearchType(value) {
  const text = String(value ?? "all").toLowerCase();
  return SEARCH_TYPES[text] || (Object.values(SEARCH_TYPES).includes(text) ? text : "1");
}

export function buildWeiboTarget({ kind, target, page = 1, type = "all" }) {
  const raw = String(target ?? "").trim();
  if (!raw) fail(CODES.BAD_INPUT, "微博采集缺少关键词/UID/超话/帖子。");
  if (kind === "search") {
    const searchType = normalizeWeiboSearchType(type);
    const containerid = `100103type=${searchType}&q=${raw}`;
    return `https://m.weibo.cn/api/container/getIndex?containerid=${encodeURIComponent(containerid)}&page_type=searchall&page=${page}`;
  }
  if (kind === "user") {
    const uid = weiboUidFromUrl(raw);
    if (!uid) fail(CODES.BAD_INPUT, "没有识别出微博 UID。请填数字 UID 或主页链接。");
    return `https://m.weibo.cn/api/container/getIndex?type=uid&value=${uid}&containerid=107603${uid}&page=${page}`;
  }
  if (kind === "supertopic") {
    const topicId = supertopicIdFromUrl(raw);
    if (!topicId) fail(CODES.BAD_INPUT, "没有识别出超话 ID。请填 100808 开头的超话链接或 ID。");
    return `https://m.weibo.cn/api/container/getIndex?containerid=100808${topicId}&page=${page}`;
  }
  if (kind === "post") {
    const id = weiboIdFromUrl(raw);
    if (!id) fail(CODES.BAD_INPUT, "没有识别出微博 ID。请填帖子链接或数字 ID。");
    return `https://m.weibo.cn/api/statuses/show?id=${id}`;
  }
  if (kind === "comments") {
    const id = weiboIdFromUrl(raw);
    if (!id) fail(CODES.BAD_INPUT, "没有识别出微博 ID。");
    return `https://m.weibo.cn/api/comments/show?id=${id}&page=${page}`;
  }
  fail(CODES.BAD_INPUT, `不支持的微博采集类型：${kind}`);
}

export function extractMblogs(payload) {
  const out = [];
  const seen = new Set();
  const push = (mblog) => {
    if (!mblog || typeof mblog !== "object") return;
    const id = String(mblog.id || mblog.mid || "");
    if (!id || seen.has(id)) return;
    seen.add(id);
    out.push(mblog);
  };
  const walkCards = (cards) => {
    if (!Array.isArray(cards)) return;
    for (const card of cards) {
      if (!card || typeof card !== "object") continue;
      if (card.mblog) push(card.mblog);
      if (Array.isArray(card.card_group)) walkCards(card.card_group);
      if (Array.isArray(card.cards)) walkCards(card.cards);
    }
  };
  const data = payload?.data;
  if (Array.isArray(data?.cards)) walkCards(data.cards);
  if (Array.isArray(payload?.cards)) walkCards(payload.cards);
  if (data && typeof data === "object" && (data.text || data.id) && data.user) push(data);
  if (data?.status && typeof data.status === "object") push(data.status);
  if (Array.isArray(data?.list)) {
    for (const item of data.list) if (item && typeof item === "object") push(item);
  }
  if (Array.isArray(data)) {
    for (const item of data) if (item && typeof item === "object") push(item);
  }
  return out;
}

export function extractComments(payload) {
  const data = payload?.data;
  const out = [];
  const push = (comment) => {
    if (comment && typeof comment === "object" && (comment.text || comment.id)) out.push(comment);
  };
  if (Array.isArray(data)) data.forEach(push);
  if (Array.isArray(data?.comments)) data.comments.forEach(push);
  if (Array.isArray(data?.data)) data.data.forEach(push);
  return out;
}

function firstMedia(mblog) {
  const media = [];
  for (const pic of Array.isArray(mblog?.pics) ? mblog.pics : []) {
    const url = pic?.large?.url || pic?.url || "";
    if (!url) continue;
    media.push({
      type: "image",
      url,
      width: Number(pic?.large?.geo?.width || pic?.geo?.width || 0),
      height: Number(pic?.large?.geo?.height || pic?.geo?.height || 0),
    });
  }
  const pageInfo = mblog?.page_info || {};
  const pagePic = pageInfo?.page_pic?.url;
  if (pagePic && !media.some((item) => item.url === pagePic)) {
    media.push({ type: "image", url: pagePic, width: 0, height: 0 });
  }
  const mediaInfo = pageInfo?.media_info;
  if (mediaInfo?.stream_url) {
    media.push({ type: "video", url: mediaInfo.stream_url, width: 0, height: 0 });
  }
  return media.slice(0, 20);
}

export function weiboMblogToAsset(mblog, { projectId = "", query = "", kind = "search", page = 1 } = {}) {
  const id = String(mblog?.id || mblog?.mid || "");
  const bid = String(mblog?.bid || "");
  const text = stripHtml(mblog?.longText?.longTextContent || mblog?.text || mblog?.raw_text || "");
  const url = bid
    ? `https://m.weibo.cn/status/${bid}`
    : id
      ? `https://m.weibo.cn/detail/${id}`
      : "";
  if (!url) fail(CODES.PARSE_FAILED, "微博条目缺少 ID，无法生成来源链接。");
  const author = mblog?.user || {};
  const classification = classifyAsset({
    platform: "weibo",
    author: {
      name: author.screen_name || "",
      verified: Boolean(author.verified),
      verifiedReason: author.verified_reason || "",
    },
    text,
    kind: mblog?.page_info?.type === "article" ? "article" : "post",
  });
  const retweeted = mblog?.retweeted_status;
  const extra = retweeted
    ? {
        retweetOf: {
          id: String(retweeted.id || ""),
          author: String(retweeted.user?.screen_name || ""),
          text: excerpt(stripHtml(retweeted.text || ""), 300),
          url: retweeted.bid ? `https://m.weibo.cn/status/${retweeted.bid}` : "",
        },
      }
    : {};
  return {
    projectId,
    platform: "weibo",
    kind: mblog?.page_info?.type === "article" ? "article" : "post",
    url,
    canonicalUrl: canonicalizeUrl(url),
    platformId: id,
    platformBid: bid,
    author: {
      id: String(author.id || ""),
      name: String(author.screen_name || ""),
      url: String(author.profile_url || ""),
      verified: Boolean(author.verified),
      verifiedReason: String(author.verified_reason || ""),
    },
    publishedAt: parseWeiboTime(mblog?.created_at),
    capturedAt: nowIso(),
    text,
    excerpt: excerpt(text, 500),
    topics: extractTopics(text),
    mentions: extractMentions(text),
    media: firstMedia(mblog),
    stats: {
      likes: Number(mblog?.attitudes_count || 0),
      comments: Number(mblog?.comments_count || 0),
      reposts: Number(mblog?.reposts_count || 0),
    },
    context: {
      sourceType: kind,
      query,
      page,
      pageTitle: String(mblog?.page_info?.page_title || ""),
      supertopic: String(mblog?.page_info?.page_title || ""),
      region: String(mblog?.region_name || ""),
      via: String(mblog?.source || ""),
    },
    classification: classification.classification,
    confidence: classification.confidence,
    riskFlags: classification.riskFlags,
    tags: [],
    sourceQuery: String(query || ""),
    parseMode: "json",
    extra,
  };
}

export function weiboCommentToAsset(comment, { projectId = "", postUrl = "", postId = "" } = {}) {
  const id = String(comment?.id || comment?.idstr || "");
  if (!id) return null;
  const text = stripHtml(comment?.text || "");
  const author = comment?.user || {};
  const classification = classifyAsset({
    platform: "weibo",
    author: {
      name: author.screen_name || "",
      verified: Boolean(author.verified),
      verifiedReason: author.verified_reason || "",
    },
    text,
    kind: "comment",
  });
  return {
    projectId,
    platform: "weibo",
    kind: "comment",
    url: postUrl,
    canonicalUrl: canonicalizeUrl(postUrl),
    platformId: `${postId || "post"}:comment:${id}`,
    platformBid: "",
    author: {
      id: String(author.id || ""),
      name: String(author.screen_name || ""),
      url: String(author.profile_url || ""),
      verified: Boolean(author.verified),
      verifiedReason: String(author.verified_reason || ""),
    },
    publishedAt: parseWeiboTime(comment?.created_at),
    capturedAt: nowIso(),
    text,
    excerpt: excerpt(text, 500),
    topics: extractTopics(text),
    mentions: extractMentions(text),
    media: [],
    stats: { likes: Number(comment?.like_count || 0), comments: 0, reposts: 0 },
    context: { sourceType: "comment", postId, postUrl },
    classification: classification.classification,
    confidence: classification.confidence,
    riskFlags: classification.riskFlags,
    tags: [],
    sourceQuery: `comments:${postId}`,
    parseMode: "json",
    extra: {},
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function collectWeibo({
  browser,
  projectId,
  kind = "search",
  target = "",
  type = "all",
  pages = 1,
  limit = 30,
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
  const maxPages = Math.min(10, Math.max(1, Number(pages) || 1));
  const maxItems = Math.min(300, Math.max(1, Number(limit) || 30));
  const delay = () => sleep(minDelayMs + Math.random() * Math.max(0, maxDelayMs - minDelayMs));

  if (kind === "comments") {
    const postId = weiboIdFromUrl(target);
    const postUrl = postId ? `https://m.weibo.cn/detail/${postId}` : String(target || "");
    for (let page = 1; page <= maxPages; page += 1) {
      if (signal?.cancelled) break;
      const url = buildWeiboTarget({ kind, target, page });
      try {
        budget?.check("weibo-comments");
        const payload = await browser.fetchJson(url, { baseUrl: WEIBO_BASE });
        const comments = extractComments(payload);
        if (!comments.length) break;
        for (const comment of comments) {
          const asset = weiboCommentToAsset(comment, { projectId, postId, postUrl });
          if (asset && !seenAtCursor.has(asset.platformId)) assets.push(asset);
          if (assets.length >= maxItems) break;
        }
        progress?.({ page, pages: maxPages, count: assets.length, label: "comments" });
      } catch (error) {
        errors.push({ page, error: error.message, code: error.code || "" });
        break;
      }
      if (assets.length >= maxItems) break;
      await delay();
    }
    return { assets, errors, fetched: assets.length };
  }

  let nextPage = 0;
  for (let page = startPage; page < startPage + maxPages; page += 1) {
    if (signal?.cancelled) break;
    const url = buildWeiboTarget({ kind, target, page, type });
    try {
      budget?.check("weibo");
      const payload = await browser.fetchJson(url, { baseUrl: WEIBO_BASE });
      nextPage = 0;
      const mblogs = extractMblogs(payload);
      if (!mblogs.length) break;
      let addedThisPage = 0;
      const fresh = [];
      let pastBoundary = false;
      for (const mblog of mblogs) {
        const asset = weiboMblogToAsset(mblog, { projectId, query: target, kind, page });
        if (sincePublishedAt && asset.publishedAt && asset.publishedAt < sincePublishedAt) {
          pastBoundary = true;
          continue;
        }
        if (seenAtCursor.has(asset.platformId)) continue;
        fresh.push(asset);
      }
      // A whole page older than the watermark means the incremental window is exhausted.
      if (pastBoundary && !fresh.length) break;
      const info = payload?.data?.cardlistInfo || {};
      const pageSize = Number(info.pageSize || info.page_size);
      if (!pastBoundary && (Number(info.has_more) === 1 ||
          (pageSize > 0 && Number(info.total) > page * pageSize))) nextPage = page + 1;
      for (const asset of fresh) {
        assets.push(asset);
        addedThisPage += 1;
        if (assets.length >= maxItems) break;
      }
      progress?.({ page, pages: maxPages, count: assets.length, label: kind });
      await log?.({ event: "weibo-page", kind, page, added: addedThisPage });
      if ((!addedThisPage && !nextPage) || assets.length >= maxItems) break;
    } catch (error) {
      errors.push({ page, error: error.message, code: error.code || "" });
      break;
    }
    if (assets.length >= maxItems) break;
    await delay();
  }
  return { assets, errors, nextPage, fetched: assets.length };
}

export { SEARCH_TYPES };

export async function collectWeiboReposts({ browser, projectId, seenAtCursor = new Set(), target = "", limit = 20, budget, signal } = {}) {
  const id = weiboIdFromUrl(target) || String(target || "").trim();
  if (!id) fail(CODES.BAD_INPUT, "没有识别出微博帖子 ID。");
  if (signal?.cancelled) return { assets: [], errors: [], fetched: 0 };
  budget?.check("weibo-reposts");
  const payload = await browser.fetchJson(`https://m.weibo.cn/api/statuses/repostTimeline?id=${encodeURIComponent(id)}&page=1`);
  if (Number(payload?.ok) !== 1) fail(CODES.NO_RESULT, `微博转发接口不可用（ok=${payload?.ok ?? "?"}）。`);
  const rows = Array.isArray(payload?.data?.data) ? payload.data.data : [];
  if (!rows.length) return { assets: [], errors: [], fetched: 0, status: "ok_empty" };
  const max = Math.min(50, Math.max(1, Number(limit) || 20));
  const assets = [];
  for (const row of rows) {
    if (assets.length >= max) break;
    if (seenAtCursor.has(String(row.id))) continue;
    const text = stripHtml(row?.text || "");
    if (!text) continue;
    const author = stripHtml(row?.user?.screen_name || "微博用户");
    const url = row?.id ? `https://m.weibo.cn/detail/${encodeURIComponent(row.id)}` : `https://m.weibo.cn/detail/${encodeURIComponent(id)}`;
    const body = `${author} 转发：${text}`;
    const classification = classifyAsset({ platform: "weibo", author: { name: author, verified: false, verifiedReason: "" }, text: body, kind: "repost" });
    assets.push({
      projectId,
      platform: "weibo",
      kind: "repost",
      url,
      canonicalUrl: canonicalizeUrl(url),
      platformId: String(row?.id || ""),
      platformBid: "",
      author: { id: String(row?.user?.id || ""), name: author, url: "", verified: false, verifiedReason: "" },
      publishedAt: row?.created_at ? parseWeiboTime(row.created_at) : "",
      capturedAt: nowIso(),
      text: body,
      excerpt: excerpt(body, 300),
      topics: extractTopics(body),
      mentions: [],
      media: [],
      stats: { likes: Number(row?.attitudes_count || 0), comments: Number(row?.comments_count || 0), reposts: 0 },
      context: { sourceType: "repost", sourceId: id },
      classification: classification.classification,
      confidence: Math.min(classification.confidence, 0.5),
      riskFlags: classification.riskFlags,
      tags: ["转发"],
      sourceQuery: `weibo:reposts:${id}`,
      parseMode: "api",
      extra: {},
    });
  }
  return { assets, errors: [], fetched: assets.length, status: "ok_populated" };
}

export async function collectWeiboHot({ browser, projectId, seenAtCursor = new Set(), limit = 20, budget, signal } = {}) {
  if (signal?.cancelled) return { assets: [], errors: [], fetched: 0 };
  budget?.check("weibo-hot");
  await browser.navigate("https://s.weibo.com/top/summary", { waitMs: 1200 });
  const rows = await browser.evaluate(`(() => {
    const out = [];
    for (const tr of document.querySelectorAll("#pl_top_realtimehot table tbody tr")) {
      const link = tr.querySelector("td.td-02 a");
      const rank = tr.querySelector("td.td-01")?.innerText?.trim() || "";
      const hot = tr.querySelector("td.td-02 span")?.innerText?.trim() || "";
      if (!link) continue;
      out.push({ rank, title: (link.innerText || "").trim(), url: link.href || "", hot });
    }
    return out;
  })()`);
  const max = Math.min(50, Math.max(1, Number(limit) || 20));
  if (!Array.isArray(rows) || !rows.length) fail(CODES.NO_RESULT, "热搜榜没有解析到条目（页面结构或登录态可能变了）。");
  const assets = rows.map((row, index) => {
    const title = stripHtml(row.title).trim();
    const url = row.url || `https://s.weibo.com/weibo?q=${encodeURIComponent(`#${title}#`)}`;
    const body = `${title}\n热搜第 ${row.rank || index + 1} 位${row.hot ? ` · ${row.hot}` : ""}`;
    const classification = classifyAsset({ platform: "weibo", author: { name: "微博热搜", verified: false, verifiedReason: "" }, text: body, kind: "hot" });
    return {
      projectId,
      platform: "weibo",
      kind: "hot",
      url,
      canonicalUrl: canonicalizeUrl(url),
      platformId: `hot-${createHash("sha256").update(title).digest("hex").slice(0, 16)}`,
      platformBid: "",
      author: { id: "", name: "微博热搜", url: "https://s.weibo.com/top/summary", verified: false, verifiedReason: "" },
      publishedAt: "",
      capturedAt: nowIso(),
      text: body,
      excerpt: excerpt(body, 300),
      topics: extractTopics(body),
      mentions: [],
      media: [],
      stats: { likes: 0, comments: 0, reposts: 0 },
      context: { sourceType: "hot-search", rank: row.rank || String(index + 1), hot: row.hot || "" },
      classification: classification.classification,
      confidence: Math.min(classification.confidence, 0.6),
      riskFlags: classification.riskFlags,
      tags: ["热搜"],
      sourceQuery: "weibo:hot",
      parseMode: "dom",
      extra: {},
    };
  }).filter(asset => !seenAtCursor.has(asset.platformId)).slice(0, max);
  return { assets, errors: [], fetched: assets.length, status: "ok_populated" };
}

