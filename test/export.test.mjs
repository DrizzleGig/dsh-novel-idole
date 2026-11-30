import test from "node:test";
import assert from "node:assert/strict";
import { buildKitSources, buildFanficProposal, buildPersonaProposal, buildMarkdownDossier, buildSnapshot } from "../lib/export.mjs";

const project = { projectId: "p_1", title: "测试", disclaimer: "虚构。", aliases: [], fandom: "内娱", type: "cp" };
const subjects = [{ subjectId: "s_1", name: "甲", aliases: ["A"], kind: "person", works: [{ title: "剧", role: "角色" }], tags: ["演员"], official: { agency: "公司" } }];
const cps = [{ cpId: "cp_1", name: "甲乙", members: ["s_1"], direction: "AB", tropes: ["双强"], dynamics: "搭档", warnings: "", disclaimer: "虚构。" }];
const assets = [{ assetId: "a_1", platform: "weibo", url: "https://m.weibo.cn/status/1", excerpt: "官方合作", text: "官方合作", capturedAt: "2026-01-01", publishedAt: "2026-01-01", classification: "official", confidence: 0.9, author: { name: "官方" }, stale: false }];
const claims = [{ claimId: "c_1", subjectId: "s_1", statement: "甲出演剧", status: "fact", evidence: ["a_1"], review: "confirmed" }];

test("kit sources shape", () => {
  const kit = buildKitSources({ project, assets });
  assert.equal(kit.format, "dsh-novel-kit.community-sources");
  assert.equal(kit.sources.length, 1);
  assert.equal(kit.sources[0].sourceId, "a_1");
  assert.ok(kit.sources[0].excerpt.length <= 500);
});

test("fanfic proposal is explicitly fictional", () => {
  const fanfic = buildFanficProposal({ project, subjects, cps, claims, assets });
  assert.equal(fanfic.fictional, true);
  assert.equal(fanfic.characters[0].name, "甲");
  assert.equal(fanfic.relationships[0].name, "甲乙");
});

test("persona proposal uses idole-fanon", () => {
  const persona = buildPersonaProposal({ project, subjects, claims });
  assert.equal(persona.source, "idole-fanon");
  assert.equal(persona.cards[0].name, "甲");
});

test("markdown dossier includes disclaimer", () => {
  const markdown = buildMarkdownDossier({ project, subjects, cps, assets, claims, events: [], fanworks: [] });
  assert.match(markdown, /二创资料包/);
  assert.match(markdown, /虚构/);
  assert.match(markdown, /官方合作/);
});

test("exports never carry raw URL secrets", () => {
  const dirty = {
    ...assets[0],
    url: "https://m.weibo.cn/status/1?token=secret&utm_source=x",
    rawUrl: "https://m.weibo.cn/status/1?token=secret&utm_source=x",
    canonicalUrl: "https://m.weibo.cn/status/1?token=secret",
  };
  const kit = buildKitSources({ project, assets: [dirty] });
  assert.equal(kit.sources[0].url, "https://m.weibo.cn/status/1");
  assert.doesNotMatch(JSON.stringify(kit), /token=secret/);

  const markdown = buildMarkdownDossier({ project, subjects, cps, assets: [dirty], claims: [{ ...claims[0], evidence: ["a_1"] }], events: [], fanworks: [] });
  assert.doesNotMatch(markdown, /token=secret/);

  const snapshot = buildSnapshot({ project, subjects, cps, assets: [dirty], claims: [], events: [], fanworks: [], brief: null });
  assert.doesNotMatch(JSON.stringify(snapshot), /token=secret/);
  assert.equal(snapshot.assets[0].url, "https://m.weibo.cn/status/1");
  assert.equal(snapshot.assets[0].rawUrl, undefined);

  const snapshotWithBrief = buildSnapshot({
    project,
    subjects,
    cps,
    assets: [],
    claims: [],
    events: [],
    fanworks: [],
    brief: { markdown: "旧简报 https://m.weibo.cn/status/1?token=secret", sections: [], citations: [] },
  });
  assert.doesNotMatch(JSON.stringify(snapshotWithBrief), /token=secret/);
});
