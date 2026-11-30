import test from "node:test";
import assert from "node:assert/strict";
import { parseAo3Html, parseLofterHtml, parseFanworkHtml, fanworkStats } from "../lib/adapters/fanwork.mjs";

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
  assert.match(work.excerpt, /摘要/);
  assert.ok(work.tags.includes("娱乐圈AU"));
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
