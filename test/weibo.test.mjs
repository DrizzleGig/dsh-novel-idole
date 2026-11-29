import test from "node:test";
import assert from "node:assert/strict";
import { buildWeiboTarget, extractMblogs, weiboMblogToAsset } from "../lib/adapters/weibo.mjs";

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
