/**
 * Shared content-boundary rules. Used by POST /ingest, brief save, export and
 * the idole_check tool so the same text cannot pass one path and fail another.
 */
export const PRIVACY_RE = /(身份证|手机号|电话号码|住址|家庭住址|门牌|酒店房号|航班号|行程单|病历|诊断书|私生|跟机|蹲守|(?:\+?86[- ]?)?1[3-9]\d{9}|\b\d{17}[\dXx]\b)/;
export const MINOR_RE = /(未成年|未满18|高中生|初中生|小学生|16岁|17岁)/;
export const EXPLICIT_RE = /(露骨|性爱|床戏|裸|插入|口交|做爱)/;
export const DEFAMATION_RE = /(实锤|证实恋情|确认恋爱|真的在一起|已领证)/;
export const HARASSMENT_RE = /(黑称|拉踩|对家|挂人|控评|反黑)/;

const RULES = [
  { code: "privacy", severity: "blocker", regex: PRIVACY_RE, message: "出现隐私信息（证件/手机号/住址/行程/病历）。" },
  { code: "minor", severity: "blocker", regex: MINOR_RE, message: "涉及未成年人；不要写情感/亲密内容。" },
  { code: "explicit", severity: "blocker", regex: EXPLICIT_RE, message: "疑似真人露骨性内容；默认禁止。" },
  { code: "defamation", severity: "warning", regex: DEFAMATION_RE, message: "把 CP/传闻写成事实；改成「粉丝解读」或「传闻」。" },
  { code: "harassment", severity: "warning", regex: HARASSMENT_RE, message: "出现拉踩/挂人/控评等粉圈攻击词；建议删除。" },
];

export function detectPrivacyRisks(text) {
  const value = String(text ?? "");
  const flags = [];
  if (PRIVACY_RE.test(value)) flags.push("privacy-risk");
  if (MINOR_RE.test(value)) flags.push("minor-risk");
  return flags;
}

function hasUnnegatedMatch(value, regex) {
  const flags = regex.flags.includes("g") ? regex.flags : `${regex.flags}g`;
  const scan = new RegExp(regex.source, flags);
  let match;
  while ((match = scan.exec(value))) {
    const start = Math.max(0, match.index - 16);
    const prefix = value.slice(start, match.index);
    if (!/(不写|不要|禁止|避免|拒绝|不得|不生成|不做|不主张)/.test(prefix)) return true;
    if (match.index === scan.lastIndex) scan.lastIndex += 1;
  }
  return false;
}

// Hash digits and other generated identifiers are not user-authored text.
export function scanExport(payload) {
  if (typeof payload === "string") return scanText(payload);
  const fields = [];
  function visit(value, key) {
    if (typeof value === "string") {
      if (key === "hash" && /^[a-f0-9]{64}$/i.test(value)) return;
      fields.push(value);
    } else if (value && typeof value === "object") {
      for (const [name, child] of Object.entries(value)) visit(child, name);
    }
  }
  visit(payload);
  const findings = fields.flatMap(field => scanText(field).blockers);
  return { ok: !findings.length, findings };
}

export function usableClaims(claims, assets) {
  const live = assets && new Set(assets.filter(a => !a.stale).map(a => a.assetId));
  return claims.filter(c => c.review === "confirmed" && c.evidence?.length > 0 && !c.stale &&
    (!live || (c.evidence || []).every(id => live.has(id))));
}

export function scanText(text) {
  const value = String(text ?? "");
  const findings = [];
  for (const rule of RULES) {
    if (hasUnnegatedMatch(value, rule.regex)) {
      findings.push({ code: rule.code, severity: rule.severity, message: rule.message });
    }
  }
  if (!/虚构|同人|AU|架空|非真实/.test(value)) {
    findings.push({ code: "disclaimer", severity: "warning", message: "文本没有出现「虚构/同人」声明；导出前建议补上。" });
  }
  return {
    ok: findings.every((item) => item.severity !== "blocker"),
    findings,
    blockers: findings.filter((item) => item.severity === "blocker"),
  };
}
