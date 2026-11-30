import test from "node:test";
import assert from "node:assert/strict";
import { parseAo3Html, parseAo3Date, parseLofterHtml, parseFanworkHtml, fanworkStats } from "../lib/adapters/fanwork.mjs";

const ao3Html = `
<html><head><title>测试作品 - AO3</title></head><body>
<h2 class="title">测试作品</h2>
<h3 class="byline"><a rel="author" href="/users/x">作者甲</a></h3>
<div class="summary"><blockquote><p>这是一段摘要。</p></blockquote></div>
<dl class="stats">
  <dd class="words">1,234</dd>
  <dd class="kudos">56</dd>
  <dd class="status">Completed: 2026-01-01</dd>
</dl>
<dd class="tags"><a class="tag">王一博/肖战</a><a class="tag">Teen And Up Audiences</a><a class="tag">娱乐圈AU</a></dd>
</body></html>`;

test("parseAo3Html extracts metadata", () => {
  const work = parseAo3Html(ao3Html, "https://archiveofourown.org/works/123");
  assert.equal(work.platform, "ao3");
  assert.equal(work.title, "测试作品");
  assert.equal(work.author, "作者甲");
  assert.equal(work.pairing, "王一博/肖战");
  assert.equal(work.rating, "Teen And Up Audiences");
  assert.equal(work.wordCount, 1234);
  assert.equal(work.stats.kudos, 56);
  assert.equal(work.status, "complete");
  assert.equal(work.updatedAt, "2026-01-01T00:00:00.000Z");
  assert.match(work.excerpt, /摘要/);
  assert.ok(work.tags.includes("娱乐圈AU"));
});

test("parseAo3Html maps chapters, future and invalid dates", () => {
  const base = (status, chapters) => `<html><body><h2 class="title">T</h2><dl class="stats">
    <dt class="status">${status}</dt><dd class="status">2026-01-01</dd>
    <dd class="chapters">${chapters}</dd></dl></body></html>`;
  const ongoing = parseAo3Html(base("Updated:", "3/10"), "https://archiveofourown.org/works/1");
  assert.equal(ongoing.status, "ongoing");
  assert.equal(ongoing.chapterCurrent, 3);
  assert.equal(ongoing.chapterTotal, 10);
  const conflict = parseAo3Html(base("Completed:", "3/10"), "https://archiveofourown.org/works/2");
  assert.equal(conflict.status, "unknown");
  const future = parseAo3Html(`<html><body><h2 class="title">T</h2><dl class="stats">
    <dt class="status">Completed:</dt><dd class="status">2999-01-01</dd></dl></body></html>`, "https://archiveofourown.org/works/3");
  assert.equal(future.updatedAt, "");
  assert.ok(future.dateWarnings.includes("ao3-date-future"));
  assert.equal(future.status, "complete");
  const bad = parseAo3Html(`<html><body><h2 class="title">T</h2><dl class="stats">
    <dd class="status">Completed: 2026-02-30</dd></dl></body></html>`, "https://archiveofourown.org/works/4");
  assert.equal(bad.updatedAt, "");
  assert.ok(bad.dateWarnings.includes("ao3-date-invalid"));
  const substring = parseAo3Html(`<html><body><h2 class="title">T</h2><dl class="stats">
    <dd class="status">Completed: 2026-11-300</dd></dl></body></html>`, "https://archiveofourown.org/works/5");
  assert.equal(substring.updatedAt, "");
  assert.ok(substring.dateWarnings.includes("ao3-date-invalid"));
});

test("AO3 date is interpreted as a UTC calendar day", () => {
  assert.equal(parseAo3Date("2026-11-30", new Date("2026-11-30T23:59:59Z")).value, "2026-11-30T00:00:00.000Z");
  assert.equal(parseAo3Date("2026-11-30", new Date("2026-11-29T23:59:59Z")).future, true);
  assert.equal(parseAo3Date("2026-12-01", new Date("2026-11-30T23:59:59Z")).future, true);
  assert.equal(parseAo3Date("2026-12-01", new Date("2026-12-01T00:00:00Z")).value, "2026-12-01T00:00:00.000Z");
});

test("AO3 date pure function supports an explicit IANA timezone", () => {
  const now = new Date("2026-11-30T16:30:00Z");
  assert.equal(parseAo3Date("2026-12-01", { now, timeZone: "Asia/Shanghai" }).future, false);
  assert.equal(parseAo3Date("2026-12-01", { now, timeZone: "UTC" }).future, true);
  assert.throws(() => parseAo3Date("2026-12-01", { now, timeZone: "Not/AZone" }), /IANA/);
});

test("parseFanworkHtml falls back for unknown platforms", () => {
  const work = parseFanworkHtml("<html><head><title>某页</title><meta name='description' content='描述'></head></html>", "https://example.test/post/1");
  assert.equal(work.platform, "web");
  assert.equal(work.title, "某页");
  assert.match(work.excerpt, /描述/);
});

test("parseLofterHtml extracts tags", () => {
  const work = parseLofterHtml('<h1>LOFTER 文</h1><a class="author">作者</a><a class="tag">标签A</a><div class="post">正文摘要</div>', "https://x.lofter.com/post/1");
  assert.equal(work.platform, "lofter");
  assert.equal(work.title, "LOFTER 文");
  assert.ok(work.tags.includes("标签A"));
});

test("parseLofterHtml keeps nested post content and stops at the matching div", () => {
  const html = `
    <div class="header">头部</div>
    <div class="post-content post">
      <div class="inner"><p>第一段</p></div>
      <div class="outer"><span>第二段</span><div>第三段</div></div>
      尾部
    </div>
    <div class="outside">不该出现</div>`;
  const work = parseLofterHtml(html, "https://x.lofter.com/post/2");
  assert.match(work.excerpt, /第一段/);
  assert.match(work.excerpt, /第二段/);
  assert.match(work.excerpt, /第三段/);
  assert.match(work.excerpt, /尾部/);
  assert.doesNotMatch(work.excerpt, /不该出现/);
});

test("fanworkStats counts tags and recency", () => {
  const stats = fanworkStats([
    { tags: ["AU", "HE"], status: "complete", capturedAt: new Date().toISOString() },
    { tags: ["AU"], status: "ongoing", capturedAt: new Date().toISOString() },
  ]);
  assert.equal(stats.total, 2);
  assert.equal(stats.recent90d, 2);
  assert.equal(stats.topTags[0].tag, "AU");
  assert.equal(stats.topTags[0].count, 2);
  assert.equal(stats.complete, 1);
  assert.equal(stats.ongoing, 1);
});
