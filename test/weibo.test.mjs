import test from "node:test";
import assert from "node:assert/strict";
import { buildWeiboTarget, extractMblogs, weiboMblogToAsset, collectWeibo, collectWeiboHot, collectWeiboReposts } from "../lib/adapters/weibo.mjs";

const payload = {
  ok: 1,
  data: {
    cards: [
      {
        card_type: 9,
        mblog: {
          id: "1001",
          bid: "B1001",
          text: "#测试# 正文 <a href='#'>@某人</a>",
          created_at: "Sun Nov 29 12:00:03 +0800 2026",
          user: { id: 9, screen_name: "官方账号", verified: true, verified_reason: "演员" },
          attitudes_count: 3,
          comments_count: 2,
          reposts_count: 1,
          pics: [{ large: { url: "https://wx.test/a.jpg", geo: { width: 10, height: 20 } } }],
        },
      },
      {
        card_type: 11,
        card_group: [
          {
            mblog: {
              id: "1002",
              bid: "B1002",
              text: "同人 架空 设定",
              created_at: "2026-11-29",
              user: { id: 8, screen_name: "粉丝" },
            },
          },
        ],
      },
    ],
  },
};

test("buildWeiboTarget encodes search and extracts ids", () => {
  const search = buildWeiboTarget({ kind: "search", target: "王一博", page: 1 });
  assert.match(search, /containerid=100103type%3D1%26q%3D/);
  assert.match(search, /page=1/);
  const user = buildWeiboTarget({ kind: "user", target: "https://weibo.com/u/5492443184", page: 2 });
  assert.match(user, /containerid=1076035492443184/);
  const topic = buildWeiboTarget({ kind: "supertopic", target: "10080851e11e267593446a5fbd5aa48cce540f" });
  assert.match(topic, /containerid=10080851e11e267593446a5fbd5aa48cce540f/);
});

test("extractMblogs flattens cards and card_group", () => {
  const mblogs = extractMblogs(payload);
  assert.equal(mblogs.length, 2);
  assert.equal(mblogs[0].id, "1001");
  assert.equal(mblogs[1].id, "1002");
});

test("weiboMblogToAsset maps evidence fields", () => {
  const mblog = extractMblogs(payload)[0];
  const asset = weiboMblogToAsset(mblog, { projectId: "p_x", query: "测试", kind: "search", page: 1 });
  assert.equal(asset.platform, "weibo");
  assert.equal(asset.platformId, "1001");
  assert.equal(asset.url, "https://m.weibo.cn/status/B1001");
  assert.equal(asset.author.name, "官方账号");
  assert.equal(asset.publishedAt, "2026-11-29T04:00:03.000Z");
  assert.deepEqual(asset.topics, ["测试"]);
  assert.equal(asset.media.length, 1);
  assert.equal(asset.classification, "official");
  assert.equal(asset.projectId, "p_x");
});

test("collectWeiboReposts maps public repost rows", async () => {
  const browser = {
    async fetchJson() {
      return { ok: 1, data: { data: [
        { id: 1, text: "转发内容", created_at: "2026-11-29", user: { id: 2, screen_name: "转发者" }, attitudes_count: 4 },
      ] } };
    },
  };
  const result = await collectWeiboReposts({ browser, projectId: "p_x", target: "https://m.weibo.cn/status/ABC123", limit: 10, budget: { check() {} } });
  assert.equal(result.assets.length, 1);
  assert.equal(result.assets[0].kind, "repost");
  assert.equal(result.assets[0].author.name, "转发者");
  assert.match(result.assets[0].text, /转发内容/);
});

test("collectWeiboHot maps public hot-search rows", async () => {
  let navigated = 0;
  const browser = {
    async navigate() { navigated += 1; },
    async evaluate() {
      return [
        { rank: "1", title: "测试热搜一", url: "https://s.weibo.com/weibo?q=%23测试热搜一%23", hot: "100万" },
        { rank: "2", title: "测试热搜二", url: "https://s.weibo.com/weibo?q=%23测试热搜二%23", hot: "80万" },
      ];
    },
  };
  const result = await collectWeiboHot({ browser, projectId: "p_x", limit: 1, budget: { check() {} } });
  assert.equal(navigated, 1);
  assert.equal(result.assets.length, 1);
  assert.equal(result.assets[0].kind, "hot");
  assert.equal(result.assets[0].author.name, "微博热搜");
  assert.match(result.assets[0].text, /测试热搜一/);
});

test("hot-search identities are stable and distinct", async () => {
  const browser = {
    async navigate() {},
    async evaluate() {
      return [
        { rank: "1", title: "话题甲", url: "https://s.weibo.com/weibo?q=%23话题甲%23", hot: "1" },
        { rank: "2", title: "话题乙", url: "https://s.weibo.com/weibo?q=%23话题乙%23", hot: "2" },
      ];
    },
  };
  const result = await collectWeiboHot({ browser, projectId: "p_x", limit: 10, budget: { check() {} } });
  assert.notEqual(result.assets[0].platformId, result.assets[1].platformId);
  assert.notEqual(result.assets[0].canonicalUrl, result.assets[1].canonicalUrl);
});

test("collectWeibo stops at the watermark and keeps only new posts", async () => {
  const pages = {
    1: {
      ok: 1,
      data: { cards: [
        { mblog: { id: "N1", bid: "BN1", text: "新的", created_at: "2026-11-29", user: { id: 1, screen_name: "甲" } } },
        { mblog: { id: "O1", bid: "BO1", text: "旧的", created_at: "2026-11-20", user: { id: 1, screen_name: "甲" } } },
      ] },
    },
    2: {
      ok: 1,
      data: { cards: [
        { mblog: { id: "O2", bid: "BO2", text: "更旧", created_at: "2026-11-19", user: { id: 1, screen_name: "甲" } } },
      ] },
    },
  };
  let requests = 0;
  const browser = {
    async navigate() {},
    async fetchJson(url) {
      requests += 1;
      const page = Number(new URL(url).searchParams.get("page") || 1);
      return pages[page] || { ok: 1, data: { cards: [] } };
    },
  };
  const result = await collectWeibo({
    browser,
    projectId: "p_x",
    kind: "search",
    target: "测试",
    pages: 3,
    limit: 50,
    minDelayMs: 0,
    maxDelayMs: 0,
    sincePublishedAt: "2026-11-25T00:00:00.000Z",
    budget: { check() {} },
  });
  assert.equal(result.assets.length, 1);
  assert.equal(result.assets[0].platformId, "N1");
  assert.equal(requests, 2);
});
