import test from "node:test";
import assert from "node:assert/strict";
import { buildBrief } from "../lib/brief.mjs";

const project = {
  projectId: "p_1",
  title: "测试 CP",
  type: "cp",
  fandom: "内娱",
  aliases: [],
  disclaimer: "本资料库仅用于虚构同人创作。",
};
const subject = { subjectId: "s_1", name: "甲", aliases: ["A"], kind: "person", works: [{ title: "某剧", role: "男主" }], tags: ["演员"], official: { agency: "某公司" } };
const cp = { cpId: "cp_1", name: "甲乙", members: ["s_1"], direction: "AB", tropes: ["双强"], dynamics: "搭档", warnings: "不要拉踩", disclaimer: "虚构同人。" };
const asset = {
  assetId: "a_1",
  platform: "weibo",
  url: "https://m.weibo.cn/status/1",
  excerpt: "官宣合作",
  text: "官宣合作",
  publishedAt: "2026-01-01T00:00:00.000Z",
  classification: "official",
  capturedAt: "2026-01-01T00:00:00.000Z",
  stale: false,
};
const claim = { claimId: "c_1", subjectId: "s_1", statement: "甲出演某剧", status: "fact", evidence: ["a_1"], review: "confirmed" };

test("buildBrief includes sections and citations", () => {
  const brief = buildBrief({ project, subjects: [subject], cps: [cp], assets: [asset], claims: [claim], events: [], fanworks: [] });
  assert.match(brief.markdown, /写前简报/);
  assert.match(brief.markdown, /甲出演某剧/);
  assert.match(brief.markdown, /来源/);
  assert.match(brief.markdown, /虚构同人/);
  assert.ok(brief.sections.length >= 7);
  assert.ok(brief.citations.some((item) => item.assetId === "a_1"));
  assert.equal(brief.warnings.length, 0);
});

test("buildBrief warns when empty", () => {
  const brief = buildBrief({ project, subjects: [], cps: [], assets: [], claims: [], events: [], fanworks: [] });
  assert.ok(brief.warnings.some((item) => item.includes("还没有素材")));
  assert.ok(brief.warnings.some((item) => item.includes("人物")));
});
