import { excerpt, firstSentence, truncate } from "./core/text.mjs";
import { dateOnly } from "./core/time.mjs";
import { displayUrlOf } from "./core/url.mjs";
import { usableClaims } from "./safety.mjs";
import { DISCLAIMER } from "./schema.mjs";

function cite(asset) {
  return asset?.assetId ? `[[cite:${asset.assetId}]]` : "";
}

export function renderCiteTokens(text, assets = []) {
  const byId = new Map(assets.map((asset) => [asset.assetId, asset]));
  return String(text ?? "").replace(/\[\[cite:([a-z0-9_]+)\]\]/gi, (match, id) => {
    const asset = byId.get(id);
    if (!asset) return "（来源缺失）";
    const url = displayUrlOf(asset);
    return url ? `[来源](${url})` : `（本地素材 ${id}）`;
  });
}

export function renderBriefSections(sections, assets) {
  return (sections || []).map((section) => `## ${section.title}\n\n${renderCiteTokens(section.body, assets)}`).join("\n\n");
}

function uniqueCitations(assets) {
  const seen = new Set();
  const out = [];
  for (const asset of assets) {
    const url = displayUrlOf(asset);
    if (!url || seen.has(url)) continue;
    seen.add(url);
    out.push({
      assetId: asset.assetId || "",
      url,
      title: asset.excerpt || url,
      platform: asset.platform || "",
      capturedAt: asset.capturedAt || "",
    });
  }
  return out;
}

function list(items, empty = "资料未覆盖。") {
  return items.length ? items.join("\n") : empty;
}

function statusLabel(status) {
  return { fact: "事实", reported: "报道", rumor: "传闻", fanon: "同人" }[status] || status || "未标";
}

function classificationLabel(value) {
  return {
    official: "官方",
    media: "媒体",
    fan: "粉丝",
    rumor: "传闻",
    fanon: "同人",
    unknown: "未分类",
  }[value] || value || "未分类";
}

export function buildBrief({ project, subjects = [], cps = [], assets = [], claims = [], events = [], fanworks = [] } = {}) {
  if (!project) throw new Error("缺少项目。");
  claims = usableClaims(claims, assets);
  const liveAssets = assets.filter((asset) => !asset.stale);
  const used = [];
  const warnings = [];
  const sections = [];

  const subjectById = new Map(subjects.map((item) => [item.subjectId, item]));
  const cp = cps[0] || null;
  const cpMembers = cp ? (cp.members || []).map((id) => subjectById.get(id)).filter(Boolean) : [];

  if (!liveAssets.length) warnings.push("还没有素材；先采集或手工导入，简报才有依据。");
  if (!subjects.length) warnings.push("还没有人物；人物卡部分为空。");
  if (!cp) warnings.push("还没有 CP；关系部分为空。");
  if (liveAssets.some((asset) => asset.classification === "rumor")) warnings.push("存在传闻类素材，简报中已标注，不要当事实使用。");
  if (claims.some((claim) => claim.conflict)) warnings.push("存在互相冲突的说法，需要作者确认。");

  const add = (id, title, body, citations = []) => {
    const sectionCitations = uniqueCitations(citations);
    sections.push({ id, title, body, citations: sectionCitations });
    used.push(...citations);
  };

  const overviewLines = [];
  overviewLines.push(`**${project.title}**（${project.type === "cp" ? "CP" : project.type === "group" ? "团体" : "单人"}${project.fandom ? ` · ${project.fandom}` : ""}）`);
  if (subjects.length) {
    overviewLines.push(`涉及：${subjects.map((item) => item.name).join("、")}。`);
  }
  overviewLines.push(`当前素材 ${liveAssets.length} 条，说法 ${claims.length} 条，事件 ${events.length} 条，同人 ${fanworks.length} 条。`);
  const official = liveAssets.filter((asset) => asset.classification === "official");
  if (official.length) overviewLines.push(`其中 ${official.length} 条来自官方/认证账号。`);
  add("overview", "一句话概览", overviewLines.join("\n"), official.slice(0, 3));

  const peopleLines = [];
  const peopleCitations = [];
  for (const subject of subjects) {
    const related = liveAssets.filter((asset) => (asset.tags || []).includes(subject.name) || (asset.excerpt || "").includes(subject.name));
    peopleCitations.push(...related.slice(0, 5));
    const facts = claims.filter((claim) => claim.subjectId === subject.subjectId && claim.review !== "rejected");
    peopleLines.push(`### ${subject.name}`);
    peopleLines.push(`- 别名：${subject.aliases.length ? subject.aliases.join("、") : "未填"}`);
    peopleLines.push(`- 身份：${subject.kind === "group" ? "团体" : "个人"}${subject.official?.agency ? ` · ${subject.official.agency}` : ""}`);
    if (subject.works.length) peopleLines.push(`- 作品：${subject.works.map((work) => `${work.title}${work.role ? `（${work.role}）` : ""}`).join("、")}`);
    if (subject.tags.length) peopleLines.push(`- 标签：${subject.tags.join("、")}`);
    if (facts.length) {
      peopleLines.push(`- 可核对说法：`);
      for (const claim of facts.slice(0, 6)) {
        const links = claim.evidence.map((id) => liveAssets.find((asset) => asset.assetId === id)).filter(Boolean).map(cite).join(" ");
        peopleLines.push(`  - ${claim.statement}（${statusLabel(claim.status)}）${links ? ` ${links}` : ""}`);
      }
    } else {
      peopleLines.push(`- 可核对说法：资料未覆盖（先补官方资料/采访）。`);
    }
    if (!related.length) peopleLines.push(`- 注意：素材里还没有明显提到 TA 的条目。`);
    peopleLines.push("");
  }
  add("people", "人物", peopleLines.join("\n") || "资料未覆盖。", peopleCitations);

  const timelineEvents = events
    .filter((event) => event.status !== "fanon")
    .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")));
  const timelineLines = [];
  for (const event of timelineEvents.slice(-40)) {
    const links = (event.evidence || []).map((id) => liveAssets.find((asset) => asset.assetId === id)).filter(Boolean).map(cite).join(" ");
    timelineLines.push(`- ${event.date || "日期未定"} · ${event.title}（${statusLabel(event.status)}）${links ? ` ${links}` : ""}`);
  }
  if (!timelineLines.length) {
    const moments = liveAssets.filter((asset) => asset.publishedAt).slice(0, 15);
    if (moments.length) {
      timelineLines.push("还没有手工确认的事件；下面是按发布时间排的物料（不是事件）：");
      for (const asset of moments) {
        timelineLines.push(`- ${dateOnly(asset.publishedAt)} · ${firstSentence(asset.excerpt || asset.text, 80)} ${cite(asset)}`);
      }
    }
  }
  const timelineCitations = timelineEvents
    .flatMap((event) => (event.evidence || []).map((id) => liveAssets.find((asset) => asset.assetId === id)).filter(Boolean));
  add("timeline", "关系时间线", list(timelineLines), timelineCitations);

  const cpLines = [];
  if (cp) {
    cpLines.push(`**${cp.name}**${(cp.aliases || []).length ? `（${cp.aliases.join("、")}）` : ""}`);
    cpLines.push(`- 方向：${cp.direction || "未填"}`);
    cpLines.push(`- 成员：${cpMembers.length ? cpMembers.map((item) => item.name).join(" × ") : (cp.members || []).join("、") || "未填"}`);
    if ((cp.tropes || []).length) cpLines.push(`- 常见标签：${cp.tropes.join("、")}`);
    if (cp.dynamics) cpLines.push(`- 关系动态：${cp.dynamics}`);
    if (cp.warnings) cpLines.push(`- 雷点/注意：${cp.warnings}`);
    cpLines.push(`- 声明：${cp.disclaimer || DISCLAIMER}`);
  } else {
    cpLines.push("还没有 CP 档案；先建 CP，或只把它当单人资料库。");
  }
  add("cp", "CP 关系", cpLines.join("\n"), liveAssets.filter((asset) => asset.classification === "fanon").slice(0, 6));

  const claimLines = [];
  for (const claim of claims.filter((item) => item.review !== "rejected").slice(0, 40)) {
    const links = (claim.evidence || []).map((id) => liveAssets.find((asset) => asset.assetId === id)).filter(Boolean).map(cite).join(" ");
    claimLines.push(`- [${statusLabel(claim.status)}] ${claim.statement}${links ? ` ${links}` : "（无来源）"}`);
  }
  const claimCitations = claims
    .flatMap((claim) => (claim.evidence || []).map((id) => liveAssets.find((asset) => asset.assetId === id)).filter(Boolean));
  add("claims", "资料与说法", list(claimLines), claimCitations);

  const fanworkLines = [];
  if (fanworks.length) {
    const tagCount = new Map();
    for (const work of fanworks) for (const tag of work.tags || []) tagCount.set(tag, (tagCount.get(tag) || 0) + 1);
    const topTags = [...tagCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 12);
    fanworkLines.push(`已收录 ${fanworks.length} 条同人元数据。`);
    if (topTags.length) fanworkLines.push(`- 高频标签：${topTags.map(([tag, count]) => `${tag}(${count})`).join("、")}`);
    fanworkLines.push("");
    for (const work of fanworks.slice(0, 8)) {
      fanworkLines.push(`- ${work.title}${work.author ? ` · ${work.author}` : ""}${work.pairing ? ` · ${work.pairing}` : ""} [链接](${displayUrlOf(work)})`);
    }
    fanworkLines.push("");
    fanworkLines.push("说明：只收元数据与短摘要，不复制全文；不提供全文比对。");
  }
  add("fanworks", "已有同人", list(fanworkLines), []);

  const directionLines = [];
  const tropes = cp?.tropes || [];
  if (tropes.length) directionLines.push(`- 顺着已有标签写：${tropes.slice(0, 6).join("、")}`);
  directionLines.push("- 从时间线缺口写：挑一个资料里没有展开的节点，做「那一天/那次没被拍到的对话」。");
  directionLines.push("- 从公开物料里找反差：把采访里的自我描述与粉丝解读并置，写认知差。");
  directionLines.push("- 架空 AU：把关系动态抽出来，换到娱乐圈/校园/职场/古风等背景；标清楚是 AU。");
  if (fanworks.length) directionLines.push("- 避开已写烂的梗：先看「已有同人」的高频标签，换一个少人写的切面。");
  directionLines.push("");
  directionLines.push("这些是**基于资料的写作建议**，不是市场结论；写之前仍要作者自己判断。");
  add("directions", "可写方向", directionLines.join("\n"), []);

  const gapLines = [];
  if (!liveAssets.some((asset) => asset.classification === "official")) gapLines.push("- 缺官方/认证来源：优先补明星本人/工作室/作品官微。");
  if (!subjects.some((subject) => subject.works.length)) gapLines.push("- 缺作品表：补代表作/角色，方便写娱乐圈/剧组 AU。");
  if (!events.length) gapLines.push("- 缺事件：把关键合作、同台、采访整理成时间线。");
  if (!fanworks.length) gapLines.push("- 缺同人雷达：补 AO3/LOFTER 链接，看看别人写过什么。");
  if (!claims.length) gapLines.push("- 缺可核对说法：从官方资料/采访里提炼 5–10 条，逐条挂来源。");
  if (!gapLines.length) gapLines.push("- 资料覆盖看起来不错；下一步是补最近的增量与同人 tag。");
  add("gaps", "资料缺口", gapLines.join("\n"), []);

  const boundary = [
    `- ${project.disclaimer || DISCLAIMER}`,
    "- 真人只做虚构二创；CP 关系是粉丝解读，不是事实。",
    "- 不写未成年人相关的情感/亲密内容；不写真人露骨性内容、换脸、声克隆、伪造记录。",
    "- 传闻/未证实信息只作为创作素材，不作为事实陈述。",
  ];
  add("boundaries", "边界", boundary.join("\n"), []);

  const citations = uniqueCitations(used);
  const markdown = [
    `# ${project.title} · 写前简报`,
    "",
    `> ${project.disclaimer || DISCLAIMER}`,
    `> 生成时间：${new Date().toLocaleString("zh-CN")}`,
    "",
    ...sections.flatMap((section) => [`## ${section.title}`, "", renderCiteTokens(section.body, liveAssets), ""]),
    "---",
    "",
    `素材 ${liveAssets.length} 条 · 说法 ${claims.length} 条 · 事件 ${events.length} 条 · 同人 ${fanworks.length} 条`,
    "",
    citations.length ? `### 引用来源\n${citations.map((item) => `- [${item.platform}] ${truncate(item.title, 80)} ${item.url}`).join("\n")}` : "",
  ].filter(Boolean).join("\n");

  return {
    title: `${project.title} · 写前简报`,
    markdown,
    sections,
    citations,
    warnings,
    generatedAt: new Date().toISOString(),
    model: "deterministic",
  };
}

export { classificationLabel, statusLabel };
