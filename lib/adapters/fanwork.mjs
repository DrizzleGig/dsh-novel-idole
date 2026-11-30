import { fail, CODES } from "../core/errors.mjs";
import { stripHtml, excerpt } from "../core/text.mjs";
import { nowIso } from "../core/time.mjs";
import { canonicalizeUrl, detectPlatform, ao3WorkIdFromUrl } from "../core/url.mjs";
import { classifyAsset } from "../classify.mjs";

function firstMatch(text, regex) {
  const match = String(text ?? "").match(regex);
  return match ? stripHtml(match[1] || "").trim() : "";
}

function allMatches(text, regex, limit = 30) {
  const out = [];
  for (const match of String(text ?? "").matchAll(regex)) {
    const value = stripHtml(match[1] || "").trim();
    if (value && !out.includes(value)) out.push(value);
    if (out.length >= limit) break;
  }
  return out;
}

function allRawMatches(text, regex, limit = 10) {
  const out = [];
  for (const match of String(text ?? "").matchAll(regex)) {
    out.push(String(match[1] || ""));
    if (out.length >= limit) break;
  }
  return out;
}

function stripUnsafeBlocks(html) {
  return String(html ?? "")
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script\b[\s\S]*?<\/script>/gi, "")
    .replace(/<style\b[\s\S]*?<\/style>/gi, "");
}

/** Extract the inner HTML of the first div whose class matches, respecting nesting. */
export function extractDivByClass(html, classPattern = /post/i, maxDepth = 200) {
  const source = stripUnsafeBlocks(html);
  const openRe = /<div\b[^>]*\bclass\s*=\s*("[^"]*"|'[^']*')[^>]*>/gi;
  let open;
  let start = -1;
  while ((open = openRe.exec(source))) {
    const classText = open[1].replace(/^["']|["']$/g, "");
    if (classPattern.test(classText)) {
      start = open.index + open[0].length;
      break;
    }
  }
  if (start < 0) return "";
  const tagRe = /<\/?div\b[^>]*>/gi;
  tagRe.lastIndex = start;
  let depth = 1;
  let match;
  while ((match = tagRe.exec(source))) {
    if (/^<\//.test(match[0])) depth -= 1;
    else depth += 1;
    if (depth <= 0) return source.slice(start, match.index);
    if (depth > maxDepth) return "";
  }
  return "";
}

function firstPostBody(html) {
  const byPost = extractDivByClass(html, /(?:^|\s|[_-])post(?:$|\s|[_-])/i);
  if (byPost) return byPost;
  const byContent = extractDivByClass(html, /(?:content|text|article)/i);
  return byContent;
}

export function parseAo3Html(html, url) {
  const source = String(html ?? "");
  const title = firstMatch(source, /<h2[^>]*class="[^"]*title[^"]*"[^>]*>([\s\S]*?)<\/h2>/i)
    || firstMatch(source, /<title[^>]*>([\s\S]*?)<\/title>/i);
  const author = firstMatch(source, /<a[^>]*rel="author"[^>]*>([\s\S]*?)<\/a>/i)
    || firstMatch(source, /<h3[^>]*class="[^"]*byline[^"]*"[^>]*>([\s\S]*?)<\/h3>/i);
  const summary = firstMatch(source, /<div[^>]*class="[^"]*summary[^"]*"[^>]*>[\s\S]*?<blockquote[^>]*>([\s\S]*?)<\/blockquote>/i)
    || firstMatch(source, /<div[^>]*class="[^"]*summary[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
  const tagsBlocks = allRawMatches(source, /<dd[^>]*class="[^"]*tags[^"]*"[^>]*>([\s\S]*?)<\/dd>/gi, 8);
  const tags = [...new Set(tagsBlocks.flatMap((block) => allMatches(block, /<a[^>]*>([\s\S]*?)<\/a>/gi, 30)))];
  const rating = tags.find((tag) => /^(General|Teen|Mature|Explicit|Not Rated)/i.test(tag)) || "";
  const pairing = tags.find((tag) => /\//.test(tag)) || "";
  const wordsText = firstMatch(source, /<dd[^>]*class="[^"]*words[^"]*"[^>]*>([\s\S]*?)<\/dd>/i).replace(/[^\d]/g, "");
  const kudosText = firstMatch(source, /<dd[^>]*class="[^"]*kudos[^"]*"[^>]*>([\s\S]*?)<\/dd>/i).replace(/[^\d]/g, "");
  const updated = firstMatch(source, /<dd[^>]*class="[^"]*status[^"]*"[^>]*>([\s\S]*?)<\/dd>/i);
  return {
    platform: "ao3",
    url,
    canonicalUrl: canonicalizeUrl(url),
    title: title || `AO3 作品 ${ao3WorkIdFromUrl(url)}`,
    author,
    pairing,
    tags,
    rating,
    wordCount: Number(wordsText || 0),
    stats: { kudos: Number(kudosText || 0), comments: 0 },
    updatedAt: updated,
    status: /complete/i.test(updated) ? "complete" : "unknown",
    excerpt: excerpt(summary, 300),
    source: "user-link",
    capturedAt: nowIso(),
  };
}

export function parseLofterHtml(html, url) {
  const source = String(html ?? "");
  const title = firstMatch(source, /<h1[^>]*>([\s\S]*?)<\/h1>/i) || firstMatch(source, /<title[^>]*>([\s\S]*?)<\/title>/i);
  const author = firstMatch(source, /<a[^>]*class="[^"]*author[^"]*"[^>]*>([\s\S]*?)<\/a>/i);
  const tags = allMatches(source, /<a[^>]*class="[^"]*tag[^"]*"[^>]*>([\s\S]*?)<\/a>/gi, 20);
  const body = firstPostBody(source);
  return {
    platform: "lofter",
    url,
    canonicalUrl: canonicalizeUrl(url),
    title: title || "LOFTER 作品",
    author,
    pairing: tags.find((tag) => /\//.test(tag)) || "",
    tags,
    rating: "",
    wordCount: 0,
    stats: { kudos: 0, comments: 0 },
    updatedAt: "",
    status: "unknown",
    excerpt: excerpt(body, 300),
    source: "user-link",
    capturedAt: nowIso(),
  };
}

export function parseGenericHtml(html, url) {
  const source = String(html ?? "");
  const title = firstMatch(source, /<title[^>]*>([\s\S]*?)<\/title>/i);
  const description = firstMatch(source, /<meta[^>]*name=["']description["'][^>]*content=["']([^"']*)["']/i)
    || firstMatch(source, /<meta[^>]*content=["']([^"']*)["'][^>]*name=["']description["']/i)
    || firstMatch(source, /<meta[^>]*property=["']og:description["'][^>]*content=["']([^"']*)["']/i);
  return {
    platform: detectPlatform(url),
    url,
    canonicalUrl: canonicalizeUrl(url),
    title: title || url,
    author: "",
    pairing: "",
    tags: [],
    rating: "",
    wordCount: 0,
    stats: { kudos: 0, comments: 0 },
    updatedAt: "",
    status: "unknown",
    excerpt: excerpt(description, 300),
    source: "user-link",
    capturedAt: nowIso(),
  };
}

export function parseFanworkHtml(html, url) {
  const platform = detectPlatform(url);
  if (platform === "ao3") return parseAo3Html(html, url);
  if (platform === "lofter") return parseLofterHtml(html, url);
  return parseGenericHtml(html, url);
}

export async function collectFanwork({ browser, projectId, url, budget } = {}) {
  budget?.check("fanwork");
  const captured = await browser.capture(url, { waitMs: 1400 });
  const parsed = parseFanworkHtml(captured.html || "", captured.url || url);
  const classification = classifyAsset({
    platform: parsed.platform,
    author: { name: parsed.author, verified: false, verifiedReason: "" },
    text: `${parsed.title}\n${parsed.excerpt}`,
    kind: "fanwork",
  });
  return {
    projectId,
    ...parsed,
    riskFlags: classification.riskFlags,
    confidence: classification.confidence,
  };
}

export function fanworkStats(fanworks) {
  const tags = new Map();
  for (const work of fanworks) {
    for (const tag of work.tags || []) {
      tags.set(tag, (tags.get(tag) || 0) + 1);
    }
  }
  const tagList = [...tags.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  const now = Date.now();
  const recent = fanworks.filter((work) => {
    const time = Date.parse(work.updatedAt || work.capturedAt || "");
    return Number.isFinite(time) && now - time < 90 * 86_400_000;
  }).length;
  const emptyTags = tagList.filter((item) => item.count === 1).slice(0, 20);
  return {
    total: fanworks.length,
    recent90d: recent,
    topTags: tagList.slice(0, 20),
    rareTags: emptyTags,
    complete: fanworks.filter((work) => work.status === "complete").length,
    ongoing: fanworks.filter((work) => work.status === "ongoing").length,
  };
}
