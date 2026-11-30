import { fail, CODES } from "../core/errors.mjs";
import { stripHtml, excerpt } from "../core/text.mjs";
import { nowIso } from "../core/time.mjs";
import { canonicalizeUrl, detectPlatform, hostOf } from "../core/url.mjs";
import { classifyAsset } from "../classify.mjs";
import { parseDoubanHtml } from "./douban.mjs";

export const WEB_ENGINES = {
  bing: "https://www.bing.com/search?q=",
  baidu: "https://www.baidu.com/s?wd=",
  sogou: "https://www.sogou.com/web?query=",
  so360: "https://www.so.com/s?q=",
};

export function buildWebSearchUrl(engine, query) {
  const id = String(engine || "bing").toLowerCase();
  const base = WEB_ENGINES[id] || WEB_ENGINES.bing;
  return `${base}${encodeURIComponent(String(query ?? "").trim())}`;
}

const SKIP_HOSTS = ["bing.com", "baidu.com", "sogou.com", "so.com", "microsoft.com", "msn.com"];

export async function collectWebSearch({
  browser,
  projectId,
  engine = "bing",
  query = "",
  pages = 1,
  limit = 20,
  minDelayMs = 2000,
  maxDelayMs = 4000,
  signal,
  budget,
  progress,
  log,
  knownUrls = [],
} = {}) {
  const text = String(query ?? "").trim();
  if (!text) fail(CODES.BAD_INPUT, "全网搜索缺少关键词。");
  const assets = [];
  const errors = [];
  const known = new Set((Array.isArray(knownUrls) ? knownUrls : []).filter(Boolean));
  const maxPages = Math.min(3, Math.max(1, Number(pages) || 1));
  const maxItems = Math.min(60, Math.max(1, Number(limit) || 20));
  const delay = () => new Promise((resolve) => setTimeout(resolve, minDelayMs + Math.random() * Math.max(0, maxDelayMs - minDelayMs)));

  for (let page = 1; page <= maxPages; page += 1) {
    if (signal?.cancelled) break;
    const url = buildWebSearchUrl(engine, text);
    try {
      budget?.check("web-search");
      await browser.navigate(page === 1 ? url : `${url}&first=${(page - 1) * 10 + 1}`, { waitMs: 1500 });
      const serp = await browser.evaluate(`(() => {
        const out = [];
        const seen = new Set();
        const selectors = [
          "#b_results .b_algo h2 a",
          "#b_results .b_algo a",
          ".result .c-title a",
          ".result h3 a",
          ".vrwrap h3 a",
          "h3 a",
        ];
        const push = (a, snippet) => {
          const href = a && a.href ? a.href : "";
          const title = a ? (a.innerText || a.textContent || "").trim() : "";
          if (!/^https?:/i.test(href) || seen.has(href) || title.length < 4) return;
          seen.add(href);
          out.push({ url: href, title: title.slice(0, 200), snippet: String(snippet || "").slice(0, 400) });
        };
        for (const selector of selectors) {
          for (const a of document.querySelectorAll(selector)) {
            const holder = a.closest(".b_algo, .result, .vrwrap, li, div");
            const snippet = holder ? (holder.innerText || "").replace(/\\s+/g, " ").slice(0, 400) : "";
            push(a, snippet);
            if (out.length >= ${maxItems}) break;
          }
          if (out.length >= ${maxItems}) break;
        }
        if (out.length < 3) {
          for (const a of document.querySelectorAll("a[href]")) {
            const href = a.href || "";
            if (!/^https?:/i.test(href)) continue;
            const title = (a.innerText || "").trim();
            if (title.length < 8) continue;
            push(a, title);
            if (out.length >= ${maxItems}) break;
          }
        }
        return { title: document.title, url: location.href, results: out };
      })()`);

      const results = Array.isArray(serp?.results) ? serp.results : [];
      if (!results.length) {
        errors.push({ page, error: "没有解析到搜索结果（页面结构可能变了）。", code: CODES.NO_RESULT });
        break;
      }
      let fresh = 0;
      for (const result of results) {
        const host = hostOf(result.url);
        if (!host || SKIP_HOSTS.some((item) => host === item || host.endsWith(`.${item}`))) continue;
        const canonical = canonicalizeUrl(result.url);
        if (known.has(canonical) || known.has(result.url)) continue;
        fresh += 1;
        known.add(canonical);
        const body = `${result.title}\n${result.snippet}`.trim();
        const classification = classifyAsset({
          platform: detectPlatform(result.url),
          author: { name: host, verified: false, verifiedReason: "" },
          text: body,
          kind: "serp",
        });
        assets.push({
          projectId,
          platform: "web",
          kind: "serp",
          url: result.url,
          canonicalUrl: canonicalizeUrl(result.url),
          platformId: "",
          platformBid: "",
          author: { id: "", name: host, url: `https://${host}/`, verified: false, verifiedReason: "" },
          publishedAt: "",
          capturedAt: nowIso(),
          text: body,
          excerpt: excerpt(body, 500),
          topics: [],
          mentions: [],
          media: [],
          stats: { likes: 0, comments: 0, reposts: 0 },
          context: { sourceType: "search", engine, query: text, page, pageTitle: serp?.title || "" },
          classification: classification.classification,
          confidence: Math.min(classification.confidence, 0.5),
          riskFlags: classification.riskFlags,
          tags: ["搜索候选"],
          sourceQuery: `${engine}:${text}`,
          parseMode: "dom",
          extra: {},
        });
        if (assets.length >= maxItems) break;
      }
      progress?.({ page, pages: maxPages, count: assets.length, label: "web-search" });
      await log?.({ event: "web-search", engine, page, added: fresh });
      if (known.size && !fresh) break;
      if (assets.length >= maxItems) break;
    } catch (error) {
      errors.push({ page, error: error.message, code: error.code || "" });
      break;
    }
    if (page < maxPages) await delay();
  }
  return { assets, errors, fetched: assets.length };
}

export async function collectWebUrl({ browser, projectId, url, note = "", budget } = {}) {
  budget?.check("web-url");
  const captured = await browser.capture(url, { waitMs: 1500 });
  const platform = detectPlatform(captured.url || url);
  const douban = platform === "douban" ? parseDoubanHtml(captured.html || "", captured.url || url) : null;
  const text = douban
    ? [douban.title, ...(douban.subtitle || []), douban.summary, ...(douban.excerpts || [])].filter(Boolean).join("\n").slice(0, 12000)
    : stripHtml(captured.text || "");
  const classification = classifyAsset({
    platform,
    author: { name: hostOf(captured.url || url), verified: false, verifiedReason: "" },
    text,
    kind: "page",
  });
  return {
    projectId,
    platform,
    kind: "page",
    url: captured.url || url,
    canonicalUrl: canonicalizeUrl(captured.url || url),
    platformId: "",
    platformBid: "",
    author: {
      id: "",
      name: String(captured.title || hostOf(captured.url || url)),
      url: "",
      verified: false,
      verifiedReason: "",
    },
    publishedAt: "",
    capturedAt: nowIso(),
    text: text.slice(0, 12000),
    excerpt: excerpt(text, 500),
    topics: [],
    mentions: [],
    media: [],
    stats: { likes: 0, comments: 0, reposts: 0 },
    context: { sourceType: "page", pageTitle: captured.title || "", note, douban },
    classification: classification.classification,
    confidence: classification.confidence,
    riskFlags: classification.riskFlags,
    tags: [],
    sourceQuery: `url:${url}`,
    parseMode: "dom",
    extra: { links: (captured.links || []).slice(0, 30) },
  };
}

export { detectPlatform };
