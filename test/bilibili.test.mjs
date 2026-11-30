import test from "node:test";
import assert from "node:assert/strict";
import { fetchBilibiliSubtitle, collectBilibili, collectBilibiliComments } from "../lib/adapters/bilibili.mjs";

const budget = { check() {} };

function fakeBrowser(player, subtitle = null) {
  return {
    async fetchJson(url) {
      if (url.includes("/x/player/v2")) {
        if (player instanceof Error) throw player;
        return player;
      }
      if (subtitle instanceof Error) throw subtitle;
      return subtitle ?? { body: [] };
    },
  };
}

test("subtitle API failure is reported, not swallowed", async () => {
  const result = await fetchBilibiliSubtitle(fakeBrowser(new Error("network down")), 1, 2, budget);
  assert.equal(result.text, "");
  assert.equal(result.warnings[0].code, "subtitle-api-failed");
});

test("no subtitle list is reported as subtitle-none", async () => {
  const result = await fetchBilibiliSubtitle(fakeBrowser({ data: { subtitle: { subtitles: [] } } }), 1, 2, budget);
  assert.equal(result.warnings[0].code, "subtitle-none");
});

test("missing subtitle URL is reported", async () => {
  const result = await fetchBilibiliSubtitle(
    fakeBrowser({ data: { subtitle: { subtitles: [{ lan: "zh", lan_doc: "中文", subtitle_url: "" }] } } }),
    1,
    2,
    budget,
  );
  assert.equal(result.warnings[0].code, "subtitle-url-missing");
});

test("subtitle file failure is reported", async () => {
  const result = await fetchBilibiliSubtitle(
    fakeBrowser(
      { data: { subtitle: { subtitles: [{ lan: "zh", lan_doc: "中文", subtitle_url: "//i.test/sub.json" }] } } },
      new Error("404"),
    ),
    1,
    2,
    budget,
  );
  assert.equal(result.warnings[0].code, "subtitle-fetch-failed");
});

test("valid subtitle text has no warning", async () => {
  const result = await fetchBilibiliSubtitle(
    fakeBrowser(
      { data: { subtitle: { subtitles: [{ lan: "zh", lan_doc: "中文", subtitle_url: "//i.test/sub.json" }] } } },
      { body: [{ content: "第一句" }, { content: "第二句" }] },
    ),
    1,
    2,
    budget,
  );
  assert.equal(result.language, "中文");
  assert.match(result.text, /第一句/);
  assert.deepEqual(result.warnings, []);
});

test("bilibili search stops at the watermark", async () => {  const newTime = Math.floor(new Date("2026-11-29T00:00:00Z").getTime() / 1000);
  const oldTime = Math.floor(new Date("2026-11-20T00:00:00Z").getTime() / 1000);
  const pages = {
    1: { code: 0, data: { result: [
      { type: "video", bvid: "BVnew", title: "新的", pubdate: newTime, author: "UP" },
      { type: "video", bvid: "BVold", title: "旧的", pubdate: oldTime, author: "UP" },
    ] } },
    2: { code: 0, data: { result: [
      { type: "video", bvid: "BVolder", title: "更旧", pubdate: oldTime, author: "UP" },
    ] } },
  };
  let requests = 0;
  const browser = {
    async navigate() {},
    async fetchJson(url) {
      requests += 1;
      const page = Number(new URL(url).searchParams.get("page") || 1);
      return pages[page] || { code: 0, data: { result: [] } };
    },
  };
  const result = await collectBilibili({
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
  assert.equal(result.assets[0].platformId, "BVnew");
  assert.equal(requests, 2);
});

test("bilibili comments map public replies", async () => {
  const browser = {
    async fetchJson(url) {
      if (url.includes("/view?")) return { code: 0, data: { aid: 123, bvid: "BVtest" } };
      return { code: 0, data: { replies: [
        { rpid: 9, ctime: 1760000000, like: 3, member: { mid: 7, uname: "观众" }, content: { message: "评论一" } },
        { rpid: 10, ctime: 1760000000, like: 2, member: { mid: 8, uname: "观众二" }, content: { message: "评论二" } },
      ] } };
    },
  };
  const result = await collectBilibiliComments({ browser, projectId: "p_x", target: "BVtest", pages: 1, limit: 10, budget: { check() {} } });
  assert.equal(result.assets.length, 2);
  assert.equal(result.assets[0].kind, "comment");
  assert.equal(result.assets[0].author.name, "观众");
  assert.match(result.assets[0].url, /BVtest/);
  assert.notEqual(result.assets[0].canonicalUrl, result.assets[1].canonicalUrl);
});
