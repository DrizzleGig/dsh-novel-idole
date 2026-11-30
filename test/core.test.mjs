import test from "node:test";
import assert from "node:assert/strict";
import { stripHtml, excerpt, hashText, extractTopics, extractMentions } from "../lib/core/text.mjs";
import { parseWeiboTime, dateOnly } from "../lib/core/time.mjs";
import { canonicalizeUrl, detectPlatform, displayUrlFor, displayUrlOf, weiboIdFromUrl, supertopicIdFromUrl, weiboUidFromUrl, assertPublicHttpUrl } from "../lib/core/url.mjs";

test("stripHtml removes markup and decodes entities", () => {
  const value = stripHtml("<p>你好 &amp; 世界</p><br><a href='#'>@某人</a><script>x</script>");
  assert.equal(value, "你好 & 世界\n\n@某人");
});

test("excerpt truncates and normalizes whitespace", () => {
  assert.equal(excerpt("a   b\n c", 20), "a b c");
  assert.equal(excerpt("一二三四五六", 5), "一二三四…");
});

test("hashText ignores urls and whitespace changes", () => {
  assert.equal(hashText("a  b https://x.test/1"), hashText("a b"));
  assert.notEqual(hashText("a"), hashText("b"));
});

test("extractTopics/mentions", () => {
  assert.deepEqual(extractTopics("#甲# 和 #乙# #甲#"), ["甲", "乙"]);
  assert.deepEqual(extractMentions("@甲 @乙-"), ["甲", "乙"]);
});

test("parseWeiboTime handles absolute and relative values", () => {
  const now = new Date("2026-11-29T12:00:00+08:00");
  assert.equal(parseWeiboTime("Sun Nov 29 12:00:03 +0800 2026"), "2026-11-29T04:00:03.000Z");
  assert.equal(parseWeiboTime("3分钟前", now), "2026-11-29T03:57:00.000Z");
  assert.equal(parseWeiboTime("今天 09:30", now), "2026-11-29T01:30:00.000Z");
  assert.equal(parseWeiboTime("not-a-date"), "");
  assert.equal(dateOnly("2026-11-29T04:00:03.000Z"), "2026-11-29");
});

test("canonicalizeUrl drops tracking params and hashes", () => {
  assert.equal(
    canonicalizeUrl("https://m.weibo.cn/status/ABC?from=page&utm_source=x#comment"),
    "https://m.weibo.cn/status/ABC",
  );
  assert.equal(
    canonicalizeUrl("https://www.bilibili.com/video/BV1xx?p=2&vd_source=abc"),
    "https://www.bilibili.com/video/BV1xx?p=2",
  );
  assert.equal(
    canonicalizeUrl("https://archiveofourown.org/works/123?view_adult=true&token=secret"),
    "https://archiveofourown.org/works/123",
  );
});

test("displayUrlFor strips secrets and rejects non-http(s)", () => {
  assert.equal(
    displayUrlFor("https://example.test/a?token=secret&utm_source=x&id=7"),
    "https://example.test/a?id=7",
  );
  assert.equal(displayUrlFor("file:///C:/secret"), "");
  assert.equal(displayUrlFor("manual://x"), "");
  assert.equal(displayUrlFor("not a url"), "");
});

test("displayUrlOf handles old asset shape and never returns rawUrl", () => {
  assert.equal(displayUrlOf({ url: "https://m.weibo.cn/status/ABC?token=secret" }), "https://m.weibo.cn/status/ABC");
  assert.equal(displayUrlOf({ url: "https://x.test/a?auth=1", displayUrl: "https://x.test/a" }), "https://x.test/a");
  assert.equal(displayUrlOf(null), "");
});

test("detectPlatform and id extractors", () => {
  assert.equal(detectPlatform("https://m.weibo.cn/status/ABC"), "weibo");
  assert.equal(detectPlatform("https://www.bilibili.com/video/BV1xx"), "bilibili");
  assert.equal(detectPlatform("https://archiveofourown.org/works/123"), "ao3");
  assert.equal(weiboIdFromUrl("https://m.weibo.cn/status/AbC123"), "AbC123");
  assert.equal(weiboUidFromUrl("https://weibo.com/u/123456"), "123456");
  assert.equal(supertopicIdFromUrl("https://m.weibo.cn/p/index?containerid=10080851e11e267593446a5fbd5aa48cce540f"), "51e11e267593446a5fbd5aa48cce540f");
});

test("assertPublicHttpUrl blocks localhost/private/file", () => {
  assert.throws(() => assertPublicHttpUrl("http://127.0.0.1/x"), /内网/);
  assert.throws(() => assertPublicHttpUrl("http://localhost/x"), /本机|内网/);
  assert.throws(() => assertPublicHttpUrl("http://[::1]/x"), /内网/);
  assert.throws(() => assertPublicHttpUrl("http://169.254.169.254/latest/meta-data"), /内网/);
  assert.throws(() => assertPublicHttpUrl("http://0.0.0.0/x"), /内网/);
  assert.throws(() => assertPublicHttpUrl("file:///C:/x"), /http/);
  assert.throws(() => assertPublicHttpUrl("https://user:pass@example.com/x"), /账号密码/);
  assert.equal(assertPublicHttpUrl("https://m.weibo.cn/status/ABC").hostname, "m.weibo.cn");
});
