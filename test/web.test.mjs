import test from "node:test";
import assert from "node:assert/strict";
import { collectWebSearch, collectWebUrl } from "../lib/adapters/web.mjs";

test("web search stops after a page of known URLs", async () => {
  let navigations = 0;
  const browser = {
    async navigate() { navigations += 1; },
    async evaluate() {
      return {
        title: "测试搜索",
        url: "https://www.bing.com/search?q=x",
        results: [
          { url: "https://known.test/a", title: "已知 A", snippet: "旧" },
          { url: "https://known.test/b", title: "已知 B", snippet: "旧" },
        ],
      };
    },
  };
  const result = await collectWebSearch({
    browser,
    projectId: "p_x",
    engine: "bing",
    query: "测试",
    pages: 3,
    limit: 10,
    minDelayMs: 0,
    maxDelayMs: 0,
    knownUrls: ["https://known.test/a", "https://known.test/b"],
    budget: { check() {} },
  });
  assert.equal(result.assets.length, 0);
  assert.equal(navigations, 1);
});

test("web search keeps fresh results", async () => {  const browser = {
    async navigate() {},
    async evaluate() {
      return {
        title: "测试搜索",
        url: "https://www.bing.com/search?q=x",
        results: [{ url: "https://new.test/a", title: "新结果", snippet: "新" }],
      };
    },
  };
  const result = await collectWebSearch({
    browser,
    projectId: "p_x",
    engine: "bing",
    query: "测试",
    pages: 1,
    limit: 10,
    minDelayMs: 0,
    maxDelayMs: 0,
    knownUrls: ["https://known.test/a"],
    budget: { check() {} },
  });
  assert.equal(result.assets.length, 1);
  assert.equal(result.assets[0].canonicalUrl, "https://new.test/a");
});

test("collectWebUrl uses Douban single-page fields", async () => {
  const browser = {
    async capture() {
      return {
        url: "https://movie.douban.com/subject/1/",
        title: "某剧",
        text: "某剧 8.7",
        html: `<html><body><span property="v:itemreviewed">某剧</span><span class="pl">导演: 某人</span><strong class="rating_num">8.7</strong><span class="all hidden">简介内容</span></body></html>`,
        links: [],
      };
    },
  };
  const asset = await collectWebUrl({ browser, projectId: "p_x", url: "https://movie.douban.com/subject/1/", budget: { check() {} } });
  assert.equal(asset.platform, "douban");
  assert.match(asset.text, /简介内容/);
  assert.equal(asset.context.douban.rating, 8.7);
});
