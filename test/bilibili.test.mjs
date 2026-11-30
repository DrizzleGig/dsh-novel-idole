import test from "node:test";
import assert from "node:assert/strict";
import { fetchBilibiliSubtitle } from "../lib/adapters/bilibili.mjs";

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
