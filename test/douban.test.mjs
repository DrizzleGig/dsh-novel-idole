import test from "node:test";
import assert from "node:assert/strict";
import { parseDoubanHtml } from "../lib/adapters/douban.mjs";

test("parseDoubanHtml extracts single-page fields", () => {
  const html = `<html><head><title>某剧 (2026)</title></head><body>
    <span property="v:itemreviewed">某剧</span>
    <span class="pl">导演: 某人</span><span class="pl">类型: 剧情</span>
    <strong class="rating_num">8.7</strong>
    <span class="all hidden">简介内容</span>
    <span class="short">短评一</span><span class="short">短评二</span>
  </body></html>`;
  const page = parseDoubanHtml(html, "https://movie.douban.com/subject/1/");
  assert.equal(page.title, "某剧");
  assert.equal(page.rating, 8.7);
  assert.match(page.summary, /简介内容/);
  assert.deepEqual(page.excerpts, ["短评一", "短评二"]);
  assert.equal(page.degraded, false);
});

test("parseDoubanHtml marks login/verification pages degraded", () => {
  const page = parseDoubanHtml("<html><body>请登录后查看 安全验证</body></html>", "https://www.douban.com/note/1/");
  assert.equal(page.degraded, true);
  assert.match(page.degradeReason, /login/);
});
