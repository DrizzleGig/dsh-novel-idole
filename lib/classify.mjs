import { detectPrivacyRisks } from "./safety.mjs";

const OFFICIAL_RE = /(演员|歌手|导演|工作室|官方|品牌|节目|组合|乐队|舞者|主持人|运动员|艺人|剧团|经纪)/;
const MEDIA_RE = /(媒体|新闻|日报|晚报|电视台|杂志|网站|资讯|记者|广播|报业)/;
const FANON_RE = /(同人|架空|AU|au|脑洞|设定|如果|paro|二创|糖点|刀点|嗑|CP向|cp向|拉郎|短打)/;
const RUMOR_RE = /(网传|疑似|爆料|听说|未证实|传闻|吃瓜|塌房|黑料|实锤|知情人士|据传)/;

export { detectPrivacyRisks };

export function classifyAsset({ platform = "web", author = {}, text = "", kind = "post" } = {}) {
  const body = String(text ?? "");
  const reason = String(author?.verifiedReason ?? "");
  const name = String(author?.name ?? "");
  const riskFlags = [];
  if (["weibo", "bilibili", "lofter", "ao3", "douyin", "xiaohongshu"].includes(platform)) riskFlags.push("real-person");
  riskFlags.push(...detectPrivacyRisks(body));

  if (kind === "fanwork") {
    return { classification: "fanon", confidence: 0.9, riskFlags: unique([...riskFlags, "copyright"]) };
  }
  if (FANON_RE.test(body)) {
    return { classification: "fanon", confidence: 0.6, riskFlags: unique(riskFlags) };
  }
  if (RUMOR_RE.test(body)) {
    return { classification: "rumor", confidence: 0.35, riskFlags: unique([...riskFlags, "defamation-risk"]) };
  }
  if (author?.verified && (OFFICIAL_RE.test(reason) || OFFICIAL_RE.test(name))) {
    return { classification: "official", confidence: 0.9, riskFlags: unique(riskFlags) };
  }
  if (author?.verified && MEDIA_RE.test(reason)) {
    return { classification: "media", confidence: 0.8, riskFlags: unique(riskFlags) };
  }
  if (platform === "weibo" || platform === "bilibili" || platform === "lofter") {
    return { classification: "fan", confidence: 0.5, riskFlags: unique(riskFlags) };
  }
  return { classification: "unknown", confidence: 0.4, riskFlags: unique(riskFlags) };
}

export function unique(items) {
  return [...new Set(items.filter(Boolean))];
}

export function confidenceFor(classification) {
  return { official: 0.9, media: 0.8, fan: 0.5, rumor: 0.35, fanon: 0.6, unknown: 0.4 }[classification] ?? 0.4;
}
