import { buildBrief } from "./brief.mjs";
import { fail, CODES } from "./core/errors.mjs";
import { digest } from "./authoring.mjs";
import { normalizeBrief } from "./schema.mjs";
import { usableClaims } from "./safety.mjs";

const references = section => [...new Set([
  ...(section.citations || []).map(item => item.assetId),
  ...Array.from(section.body.matchAll(/\[\[cite:([a-z0-9_]+)\]\]/gi), match => match[1]),
])];

function liveMap(assets) {
  return new Map(assets.filter(a => !a.stale).map(a => [a.assetId, a]));
}

// Store only digests of the generated content. An author's own edits should never trigger a refresh.
export function generate(inputs, cpId) {
  const pair = cpId && inputs.cps.find(cp => cp.cpId === cpId);
  if (cpId && !pair) fail(CODES.BAD_INPUT, "所选 CP 不属于当前项目，请刷新。");
  const live = liveMap(inputs.assets);
  const issues = [...(inputs.issues || [])];
  for (const claim of usableClaims(inputs.claims, inputs.assets)) {
    if (claim.conflict) issues.push({ claimId: claim.claimId, subjectId: claim.subjectId,
      label: "证据有分歧 · " + claim.statement.slice(0, 42), ids: claim.evidence });
  }
  const events = inputs.events.filter(event => (event.evidence || []).every(id => live.has(id)));
  const built = buildBrief({ ...inputs, events, cps: pair ? [pair] : inputs.cps });
  if (events.length !== inputs.events.length) built.warnings.push("有事件引用了失效素材，已略过。");
  if (inputs.issues?.length) built.warnings.push("分支依据已变化，相关写法已略过，请回到档案复核。");
  if (inputs.branch) {
    built.title += " · " + inputs.branch;
    built.markdown = "# " + built.title + built.markdown.slice(built.markdown.indexOf("\n"));
  }
  const baseline = built.sections.map(section => {
    section.origin = "deterministic";
    const refs = references(section).map(assetId => ({ assetId, version: digest(live.get(assetId) || null) }));
    const conflicts = issues.filter(issue => section.id === "claims" || (section.id === "people" && issue.subjectId));
    return { id: section.id, hash: digest([section.title, section.body, refs, conflicts]), refs, conflicts };
  });
  return { ...built, baseline, cpId: pair?.cpId || inputs.cps[0]?.cpId || "", branch: inputs.branch || "", sourceVersion: inputs.sourceVersion };
}

export function previewUpdate(current, inputs) {
  if (!current.sections?.length) fail(CODES.BAD_INPUT, "全文简报没有可更新分节，请先生成分节简报。");
  const built = generate(inputs, current.cpId);
  const live = liveMap(inputs.assets);
  const changes = [];
  const show = id => {
    const a = live.get(id);
    return { assetId: id, label: a?.title || a?.excerpt?.slice(0, 36) || id };
  };
  for (const before of current.sections) {
    const after = built.sections.find(s => s.id === before.id);
    const base = current.baseline?.find(s => s.id === before.id);
    const next = built.baseline.find(s => s.id === before.id);
    const oldIds = references(before);
    const missing = oldIds.filter(id => !live.has(id));
    if (!after || before.origin === "radar" || before.origin === "manual") {
      if (missing.length) fail(CODES.CONFLICT, "「" + before.title + "」有失效来源，请先修正原稿。");
      continue;
    }
    if (base?.hash === next.hash && !missing.length) continue;
    const prior = new Map((base?.refs || oldIds.map(assetId => ({ assetId }))).map(row => [row.assetId, row.version]));
    const newIds = new Set(next.refs.map(ref => ref.assetId));
    changes.push({
      id: before.id, title: before.title, locked: before.locked, edited: before.edited,
      before: before.body, after: after.body,
      added: [...newIds].filter(id => !prior.has(id)).map(show),
      invalid: missing.map(id => ({ assetId: id, label: before.citations?.find(c => c.assetId === id)?.title?.slice(0, 36) || id })),
      removed: [...prior.keys()].filter(id => live.has(id) && !newIds.has(id)).map(show),
      modified: next.refs.filter(ref => prior.get(ref.assetId) && prior.get(ref.assetId) !== ref.version).map(ref => show(ref.assetId)),
      conflicts: next.conflicts,
    });
  }
  const token = digest([current.briefId, current.revision, current.sourceVersion, inputs.sourceVersion, changes]);
  return { built, preview: { changes, token, warnings: built.warnings, outdated: current.sourceVersion !== inputs.sourceVersion } };
}

export function mergeUpdate(current, built, preview, options) {
  if (preview.token !== options.token) fail(CODES.CONFLICT, "预览后来源已变化，请重新检查更新。");
  const choices = options.choices || {};
  for (const row of preview.changes) {
    const choice = choices[row.id];
    if (row.locked && choice === "replace") fail(CODES.CONFLICT, "不能覆盖已锁定分节。");
    if (choice !== "keep" && choice !== "replace") fail(CODES.BAD_INPUT, "请逐节选择更新或保留。");
    if (choice === "keep" && row.invalid.length) {
      fail(CODES.CONFLICT, "「" + row.title + "」引用已失效，请先解锁并更新该节。");
    }
  }
  const sections = current.sections.map(section => {
    if (!preview.changes.some(row => row.id === section.id) || choices[section.id] !== "replace") return section;
    const next = built.sections.find(s => s.id === section.id);
    return { ...next, revision: section.revision + 1, updatedAt: built.generatedAt };
  });
  return normalizeBrief({ ...current, sections, warnings: built.warnings, baseline: built.baseline, cpId: built.cpId,
    sourceVersion: built.sourceVersion, revision: current.revision + 1 });
}
