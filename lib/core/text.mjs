import { createHash } from "node:crypto";

const NAMED_ENTITIES = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
  hellip: "…",
  mdash: "—",
  ndash: "–",
  rsquo: "’",
  lsquo: "‘",
  rdquo: "”",
  ldquo: "“",
  middot: "·",
  bull: "•",
  emsp: " ",
  ensp: " ",
  thinsp: " ",
  zwj: "",
  zwnj: "",
};

export function decodeEntities(input) {
  return String(input ?? "").replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, body) => {
    const lower = String(body).toLowerCase();
    if (lower.startsWith("#x")) {
      const code = Number.parseInt(lower.slice(2), 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    if (lower.startsWith("#")) {
      const code = Number.parseInt(lower.slice(1), 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : match;
    }
    return NAMED_ENTITIES[lower] ?? match;
  });
}

/** HTML -> readable plain text. Good enough for posts, page bodies, SERP snippets. */
export function stripHtml(input) {
  let text = String(input ?? "");
  text = text.replace(/<script[\s\S]*?<\/script>/gi, " ");
  text = text.replace(/<style[\s\S]*?<\/style>/gi, " ");
  text = text.replace(/<noscript[\s\S]*?<\/noscript>/gi, " ");
  text = text.replace(/<br\s*\/?>/gi, "\n");
  text = text.replace(/<\/(p|div|li|h[1-6]|tr|blockquote|section|article)>/gi, "\n");
  text = text.replace(/<[^>]+>/g, "");
  text = decodeEntities(text);
  text = text.replace(/\r\n?/g, "\n");
  text = text.replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, "");
  text = text.replace(/[ \t\f\v]+/g, " ");
  text = text.replace(/ *\n */g, "\n");
  text = text.replace(/\n{3,}/g, "\n\n");
  return text.trim();
}

export function truncate(value, max, ellipsis = "…") {
  const text = String(value ?? "");
  const limit = Math.max(1, Number(max) || 1);
  if (text.length <= limit) return text;
  return text.slice(0, Math.max(1, limit - ellipsis.length)).trimEnd() + ellipsis;
}

export function excerpt(text, max = 500) {
  const clean = stripHtml(text).replace(/\s+/g, " ").trim();
  return truncate(clean, max);
}

export function hashText(text) {
  const normalized = String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .replace(/https?:\/\/\S+/gi, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
  return createHash("sha256").update(normalized, "utf8").digest("hex");
}

export function extractTopics(text) {
  const found = new Set();
  const value = String(text ?? "");
  for (const match of value.matchAll(/#([^#\s<>]{1,40})#/g)) {
    const topic = match[1].trim();
    if (topic) found.add(topic);
  }
  return [...found].slice(0, 20);
}

export function extractMentions(text) {
  const found = new Set();
  const value = String(text ?? "");
  for (const match of value.matchAll(/@([A-Za-z0-9_\u4e00-\u9fa5·-]{1,30})/g)) {
    const name = match[1].replace(/[·-]+$/, "");
    if (name) found.add(name);
  }
  return [...found].slice(0, 20);
}

export function firstSentence(text, max = 120) {
  const clean = stripHtml(text).replace(/\s+/g, " ").trim();
  if (!clean) return "";
  const cut = clean.search(/[。！？!?\n]/);
  const sentence = cut >= 0 ? clean.slice(0, cut + 1) : clean;
  return truncate(sentence, max);
}

export function splitLines(text) {
  return String(text ?? "")
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
}

export function normalizeWhitespace(text) {
  return String(text ?? "").replace(/\s+/g, " ").trim();
}
