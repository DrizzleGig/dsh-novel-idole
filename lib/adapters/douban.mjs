import { stripHtml, excerpt } from "../core/text.mjs";

function first(text, regex) {
  const match = String(text ?? "").match(regex);
  return match ? stripHtml(match[1] || "").trim() : "";
}

function all(text, regex, limit = 10) {
  const out = [];
  for (const match of String(text ?? "").matchAll(regex)) {
    const value = stripHtml(match[1] || "").trim();
    if (value) out.push(value);
    if (out.length >= limit) break;
  }
  return out;
}

export function parseDoubanHtml(html, url = "") {
  const source = String(html ?? "");
  const title = first(source, /<span[^>]*property="v:itemreviewed"[^>]*>([\s\S]*?)<\/span>/i)
    || first(source, /<title[^>]*>([\s\S]*?)<\/title>/i)
    || first(source, /<h1[^>]*>([\s\S]*?)<\/h1>/i);
  const meta = all(source, /<span[^>]*class="[^"]*pl"[^>]*>([\s\S]*?)<\/span>/gi, 12);
  const ratingText = first(source, /<strong[^>]*class="[^"]*rating_num[^"]*"[^>]*>([\s\S]*?)<\/strong>/i);
  const rating = Number(ratingText) || null;
  const summary = first(source, /<span[^>]*class="[^"]*all hidden[^"]*"[^>]*>([\s\S]*?)<\/span>/i)
    || first(source, /<div[^>]*class="[^"]*intro[^"]*"[^>]*>([\s\S]*?)<\/div>/i);
  const excerpts = all(source, /<span[^>]*class="[^"]*short[^"]*"[^>]*>([\s\S]*?)<\/span>/gi, 10);
  const loginWall = /(登录|登录后|验证码|安全验证|异常请求)/.test(stripHtml(source).slice(0, 2000));
  return {
    platform: "douban",
    url,
    canonicalUrl: url,
    title: title || "豆瓣页面",
    subtitle: meta.slice(0, 6),
    rating,
    summary: excerpt(summary, 1000),
    excerpts,
    degraded: !title || loginWall,
    degradeReason: loginWall ? "login-wall-or-captcha" : (!title ? "title-missing" : ""),
  };
}
