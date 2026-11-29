import test from "node:test";
import assert from "node:assert/strict";
import { classifyAsset, detectPrivacyRisks } from "../lib/classify.mjs";

test("official verified account", () => {
  const result = classifyAsset({ platform: "weibo", author: { verified: true, verifiedReason: "演员" }, text: "新剧开播" });
  assert.equal(result.classification, "official");
  assert.ok(result.confidence >= 0.8);
});

test("media verified account", () => {
  const result = classifyAsset({ platform: "weibo", author: { verified: true, verifiedReason: "新闻媒体" }, text: "报道" });
  assert.equal(result.classification, "media");
});

test("rumor and fanon take precedence over verified author", () => {
  const rumor = classifyAsset({ platform: "weibo", author: { verified: true, verifiedReason: "演员" }, text: "网传恋情" });
  assert.equal(rumor.classification, "rumor");
  assert.ok(rumor.riskFlags.includes("defamation-risk"));
  const fanon = classifyAsset({ platform: "weibo", author: {}, text: "同人 AU 设定" });
  assert.equal(fanon.classification, "fanon");
});

test("privacy and minor flags", () => {
  assert.ok(detectPrivacyRisks("他的手机号和住址").includes("privacy-risk"));
  assert.ok(detectPrivacyRisks("未成年 高中生").includes("minor-risk"));
});
