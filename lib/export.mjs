import { DISCLAIMER } from "./schema.mjs";
import { dateOnly } from "./core/time.mjs";
import { excerpt } from "./core/text.mjs";
import { usableClaims } from "./safety.mjs";
import { publicData, displayUrlOf, sanitizeUrlsInText } from "./core/url.mjs";

function cleanText(value, max = 500) {
  return excerpt(value, max);
}

function publicAsset(asset) {
  const url = displayUrlOf(asset);
  const { rawUrl: _rawUrl, ...rest } = asset || {};
  return { ...rest, url, displayUrl: url, canonicalUrl: url };
}

function publicBrief(brief) {
  if (!brief) return null;
  const { sourceVersion, baseline, ...content } = brief;
  return {
    ...content,
    markdown: sanitizeUrlsInText(brief.markdown || ""),
    sections: (brief.sections || []).map((section) => ({
      ...section,
      body: sanitizeUrlsInText(section.body || ""),
      citations: (section.citations || []).map((citation) => ({
        ...citation,
        url: displayUrlOf(citation.url || ""),
      })),
    })),
  };
}

export function buildMarkdownDossier({ project, subjects = [], cps = [], assets = [], claims = [], events = [], fanworks = [], brief = null }) {
  const visible = usableClaims(claims, assets);
  const excluded = new Set(claims);
  for (const claim of visible) excluded.delete(claim);
  const outdatedBrief = brief?.markdown && [...excluded].some(c => c.statement && brief.markdown.includes(c.statement));
  claims = visible;
  const liveAssets = assets.filter((asset) => !asset.stale);
  const lines = [
    `# ${project.title} · 二创资料包`,
    "",
    `> ${project.disclaimer || DISCLAIMER}`,
    `> 导出时间：${new Date().toLocaleString("zh-CN")}`,
    `> 素材 ${liveAssets.length} 条 · 说法 ${claims.length} 条 · 事件 ${events.length} 条 · 同人 ${fanworks.length} 条`,
    "",
    "## 项目",
    "",
    `- 类型：${project.type}`,
    `- 圈层：${project.fandom || "未填"}`,
    `- 别名：${project.aliases?.length ? project.aliases.join("、") : "未填"}`,
    "",
    "## 人物",
    "",
  ];
  for (const subject of subjects) {
    lines.push(`### ${subject.name}`);
    lines.push(`- 别名：${subject.aliases?.length ? subject.aliases.join("、") : "未填"}`);
    if (subject.works?.length) {
      lines.push(`- 作品：${subject.works.map((work) => `${work.title}${work.role ? `（${work.role}）` : ""}`).join("、")}`);
    }
    if (subject.tags?.length) lines.push(`- 标签：${subject.tags.join("、")}`);
    lines.push("");
  }
  if (cps.length) {
    lines.push("## CP", "");
    for (const cp of cps) {
      lines.push(`### ${cp.name}`);
      lines.push(`- 方向：${cp.direction || "未填"}`);
      lines.push(`- 别名：${cp.aliases?.length ? cp.aliases.join("、") : "未填"}`);
      if (cp.tropes?.length) lines.push(`- 标签：${cp.tropes.join("、")}`);
      if (cp.dynamics) lines.push(`- 关系动态：${cp.dynamics}`);
      if (cp.warnings) lines.push(`- 雷点：${cp.warnings}`);
      lines.push(`- 声明：${cp.disclaimer || DISCLAIMER}`);
      lines.push("");
    }
  }
  if (claims.length) {
    lines.push("## 资料与说法", "");
    for (const claim of claims) {
      const links = (claim.evidence || [])
        .map((id) => liveAssets.find((asset) => asset.assetId === id))
        .filter(Boolean)
        .map((asset) => displayUrlOf(asset))
        .filter(Boolean);
      lines.push(`- [${claim.status}] ${claim.statement}${links.length ? ` （${links.map((url) => `[来源](${url})`).join(" ")}）` : ""}`);
    }
    lines.push("");
  }
  if (events.length) {
    lines.push("## 时间线", "");
    for (const event of events) {
      const links = (event.evidence || [])
        .map((id) => liveAssets.find((asset) => asset.assetId === id))
        .filter(Boolean)
        .map((asset) => displayUrlOf(asset))
        .filter(Boolean)
        .map((url) => `[来源](${url})`)
        .join(" ");
      lines.push(`- ${event.date || "日期未定"} · ${event.title}（${event.status}）${links ? ` ${links}` : ""}`);
    }
    lines.push("");
  }
  lines.push("## 素材", "");
  for (const asset of liveAssets) {
    lines.push(`### ${asset.platform} · ${asset.authorName || asset.author?.name || "未知作者"} · ${dateOnly(asset.publishedAt) || "日期未知"}`);
    lines.push(`- 分类：${asset.classification} · 置信度 ${Math.round((asset.confidence || 0) * 100)}%`);
    lines.push(`- 链接：${displayUrlOf(asset)}`);
    lines.push(`- 摘录：${cleanText(asset.excerpt || asset.text, 500)}`);
    lines.push("");
  }
  if (fanworks.length) {
    lines.push("## 已有同人", "");
    for (const work of fanworks) {
      lines.push(`- [${work.title}](${displayUrlOf(work)})${work.author ? ` · ${work.author}` : ""}${work.pairing ? ` · ${work.pairing}` : ""}`);
      if (work.tags?.length) lines.push(`  - tag：${work.tags.join("、")}`);
      if (work.excerpt) lines.push(`  - 摘要：${cleanText(work.excerpt, 300)}`);
    }
    lines.push("");
  }
  if (outdatedBrief) {
    lines.push("## 写前简报", "", "最新简报含已拒绝或来源失效的说法，已省略。请重新生成简报。", "");
  } else if (brief?.markdown) {
    lines.push("## 写前简报", "", sanitizeUrlsInText(brief.markdown), "");
  }
  lines.push("---", "", "本资料包只用于虚构同人创作；不表示现实中存在恋爱关系，也不把未经证实的信息当作事实。");
  return lines.join("\n");
}

export function buildSnapshot({ project, subjects, cps, assets, claims, events, fanworks, brief }) {
  return publicData({
    format: "dsh-novel-idole.snapshot",
    version: 1,
    generatedAt: new Date().toISOString(),
    disclaimer: project.disclaimer || DISCLAIMER,
    project,
    subjects,
    cps,
    assets: (assets || []).map(publicAsset),
    claims,
    events,
    fanworks,
    brief: publicBrief(brief),
  });
}

export function buildKitSources({ project, assets }) {
  const live = assets.filter((asset) => !asset.stale);
  return {
    format: "dsh-novel-kit.community-sources",
    version: 1,
    generatedAt: new Date().toISOString(),
    projectId: project.projectId,
    projectTitle: project.title,
    disclaimer: project.disclaimer || DISCLAIMER,
    sources: live.map((asset) => ({
      sourceId: asset.assetId,
      url: displayUrlOf(asset),
      title: asset.excerpt || displayUrlOf(asset),
      excerpt: excerpt(asset.excerpt || asset.text, 500),
      platform: asset.platform,
      retrievedAt: asset.capturedAt,
      publishedAt: asset.publishedAt,
      classification: asset.classification,
      confidence: asset.confidence,
      author: asset.authorName || asset.author?.name || "",
      stale: Boolean(asset.stale),
    })),
  };
}

export function buildFanficProposal({ project, subjects, cps, claims, assets }) {
  claims = usableClaims(claims, assets);
  const live = assets.filter((asset) => !asset.stale);
  return {
    format: "dsh-novel-fanfic.canon-proposal",
    version: 1,
    generatedAt: new Date().toISOString(),
    fictional: true,
    disclaimer: project.disclaimer || DISCLAIMER,
    projectId: project.projectId,
    projectTitle: project.title,
    characters: subjects.map((subject) => ({
      name: subject.name,
      aliases: subject.aliases,
      kind: subject.kind,
      facts: claims
        .filter((claim) => claim.subjectId === subject.subjectId && claim.review !== "rejected")
        .map((claim) => ({ statement: claim.statement, status: claim.status, evidence: claim.evidence })),
    })),
    relationships: cps.map((cp) => ({
      name: cp.name,
      members: cp.members,
      direction: cp.direction,
      dynamics: cp.dynamics,
      tropes: cp.tropes,
      warnings: cp.warnings,
      evidence: live
        .filter((asset) => asset.classification === "fanon")
        .slice(0, 20)
        .map((asset) => asset.assetId),
    })),
    facts: claims
      .filter((claim) => claim.status === "fact" || claim.status === "reported")
      .map((claim) => ({ statement: claim.statement, status: claim.status, evidence: claim.evidence })),
  };
}

export function buildPersonaProposal({ project, subjects, claims, assets }) {
  claims = usableClaims(claims, assets);
  return {
    format: "dsh-novel-persona.card-proposal",
    version: 1,
    generatedAt: new Date().toISOString(),
    source: "idole-fanon",
    disclaimer: project.disclaimer || DISCLAIMER,
    projectId: project.projectId,
    cards: subjects.map((subject) => ({
      name: subject.name,
      aliases: subject.aliases,
      identity: {
        kind: subject.kind,
        agency: subject.official?.agency || "",
        works: subject.works,
      },
      traits: subject.tags,
      facts: claims
        .filter((claim) => claim.subjectId === subject.subjectId && claim.review === "confirmed")
        .map((claim) => claim.statement),
      note: "来自偶像二创资料库的提案；确认后才进入人设约束。",
    })),
  };
}
