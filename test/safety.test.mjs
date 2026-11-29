import test from "node:test";
import assert from "node:assert/strict";
import { scanText } from "../lib/safety.mjs";

test("scanText blocks real privacy/minor/explicit content", () => {
  const result = scanText("手机号 13800138000，未满18，露骨内容");
  assert.equal(result.ok, false);
  assert.ok(result.blockers.some((item) => item.code === "privacy"));
  assert.ok(result.blockers.some((item) => item.code === "minor"));
  assert.ok(result.blockers.some((item) => item.code === "explicit"));
});

test("scanText ignores negated boundary language", () => {
  const result = scanText("不写未成年人相关的情感/亲密内容；不写真人露骨性内容。本资料仅用于虚构同人。");
  assert.equal(result.ok, true);
});

test("scanText warns on missing fiction disclaimer", () => {
  const result = scanText("普通的一段文字");
  assert.equal(result.ok, true);
  assert.ok(result.findings.some((item) => item.code === "disclaimer"));
});
