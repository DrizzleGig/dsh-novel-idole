import { createHash } from "node:crypto";

export const BUILTIN_ALIAS_VERSION = "2026-11-30.1";

// Small, conservative fandom vocabulary. Deliberately not a general
// traditional/simplified converter and never used for character names.
export const BUILTIN_ALIAS_ENTRIES = Object.freeze([
  { from: "happy ending", to: "HE" },
  { from: "happyend", to: "HE" },
  { from: "he向", to: "HE" },
  { from: "he结局", to: "HE" },
  { from: "bad ending", to: "BE" },
  { from: "badend", to: "BE" },
  { from: "be向", to: "BE" },
  { from: "be结局", to: "BE" },
  { from: "alternate universe", to: "AU" },
  { from: "alternateuniverse", to: "AU" },
  { from: "架空", to: "AU" },
  { from: "canon divergence", to: "原作分歧" },
  { from: "canondivergence", to: "原作分歧" },
  { from: "hurt/comfort", to: "Hurt/Comfort" },
  { from: "hurt comfort", to: "Hurt/Comfort" },
  { from: "hurtcomfort", to: "Hurt/Comfort" },
  { from: "伤害/治愈", to: "Hurt/Comfort" },
  { from: "甜文", to: "Fluff" },
  { from: "fluff", to: "Fluff" },
  { from: "虐文", to: "Angst" },
  { from: "angst", to: "Angst" },
  { from: "slow burn", to: "Slow Burn" },
  { from: "slowburn", to: "Slow Burn" },
  { from: "慢热", to: "Slow Burn" },
  { from: "pwp", to: "PWP" },
  { from: "porn without plot", to: "PWP" },
  { from: "omegaverse", to: "ABO" },
  { from: "omega verse", to: "ABO" },
  { from: "abo", to: "ABO" },
  { from: "αβω", to: "ABO" },
  { from: "fanart", to: "Fanart" },
  { from: "同人图", to: "Fanart" },
]);

const ZERO_WIDTH = /[\u200b-\u200d\u2060\ufeff]/g;

export function normalizeTagText(value) {
  return String(value ?? "")
    .normalize("NFKC")
    .replace(ZERO_WIDTH, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}

export function tagKey(value) {
  return normalizeTagText(value).toLowerCase();
}

function compileEntries(entries) {
  const map = new Map();
  for (const entry of entries || []) {
    const from = tagKey(entry?.from);
    const to = normalizeTagText(entry?.to);
    if (!from || !to || from === tagKey(to)) continue;
    map.set(from, to);
  }
  return map;
}

export function compileAliases(config = {}) {
  const disabled = new Set((config.disabledBuiltin || []).map((item) => String(item || "")));
  const builtin = BUILTIN_ALIAS_ENTRIES.filter((entry) => !disabled.has(entry.from));
  const map = compileEntries(builtin);
  for (const [key, value] of compileEntries(config.entries)) map.set(key, value);
  const digest = createHash("sha256")
    .update(JSON.stringify([...map.entries()].sort(([a], [b]) => a.localeCompare(b))))
    .digest("hex")
    .slice(0, 16);
  return { map, digest, builtinVersion: BUILTIN_ALIAS_VERSION };
}

export function normalizeTag(tag, aliases = compileAliases()) {
  const raw = normalizeTagText(tag);
  const key = tagKey(raw);
  if (!key) return { raw: "", key: "", normalized: "", aliasUsed: false };
  let normalized = raw;
  let current = key;
  let aliasUsed = false;
  const seen = new Set([key]);
  for (let step = 0; step < 3; step += 1) {
    const next = aliases.map?.get(current);
    if (!next) break;
    const nextKey = tagKey(next);
    if (!nextKey || seen.has(nextKey)) break;
    seen.add(nextKey);
    normalized = next;
    current = nextKey;
    aliasUsed = true;
  }
  return { raw, key, normalized, aliasUsed };
}

export function normalizeFanworkTags(tags, aliases = compileAliases()) {
  const rawTags = Array.isArray(tags) ? tags.map(normalizeTagText).filter(Boolean) : [];
  const byNormalized = new Map();
  for (const raw of rawTags) {
    const item = normalizeTag(raw, aliases);
    if (!item.normalized) continue;
    const key = tagKey(item.normalized);
    if (!byNormalized.has(key)) byNormalized.set(key, { normalized: item.normalized, raw: [] });
    byNormalized.get(key).raw.push(raw);
  }
  const mappings = [...byNormalized.entries()].map(([key, item]) => ({
    key,
    normalized: item.normalized,
    raw: item.raw,
    merged: item.raw.length,
    aliasUsed: item.raw.some((raw) => normalizeTag(raw, aliases).aliasUsed),
  }));
  return {
    rawTags,
    normalizedTags: mappings.map((item) => item.normalized),
    tagMappings: mappings,
    aliasUsed: mappings.filter((item) => item.aliasUsed).length,
    aliasDigest: aliases.digest,
  };
}
