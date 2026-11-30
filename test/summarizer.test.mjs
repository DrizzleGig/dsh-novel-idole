import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { IdoleStore } from "../lib/store.mjs";
import { IdoleService } from "../lib/service.mjs";
import {
  buildSummarySources,
  normalizeEndpoint,
  parseSummaryPayload,
  summarizeConfig,
} from "../lib/summarizer/index.mjs";

test("summarizer input strips URLs and parses only known tokens", () => {
  const built = buildSummarySources([
    { kind: "asset", id: "a_1", title: "标题 https://x.test/?token=secret", text: "正文 https://x.test/a?token=secret", tags: ["A"] },
    { kind: "asset", id: "a_2", text: "" },
  ], { maxItems: 5, maxItemChars: 100, maxInputChars: 500 });
  assert.equal(built.sources.length, 1);
  assert.doesNotMatch(JSON.stringify(built.sources), /token=secret/);
  const parsed = parseSummaryPayload(JSON.stringify({ items: [
    { sourceToken: "S1", summary: "有效" },
    { sourceToken: "S9", summary: "伪造" },
    { sourceToken: "S1", summary: "重复" },
  ] }), ["S1"]);
  assert.equal(parsed.items.length, 1);
  assert.equal(parsed.items[0].summary, "有效");
});

test("endpoint validation rejects http and localhost", () => {
  assert.throws(() => normalizeEndpoint("http://api.test/v1"));
  assert.throws(() => normalizeEndpoint("https://localhost/v1"));
  assert.throws(() => normalizeEndpoint("https://[::1]/v1"));
  assert.throws(() => normalizeEndpoint("https://10.0.0.1/v1"));
  assert.throws(() => normalizeEndpoint("https://169.254.169.254/v1"));
  assert.equal(normalizeEndpoint("https://api.test/v1/"), "https://api.test/v1");
});

test("disabled summarizer makes no request", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-summary-"));
  const store = new IdoleStore(dir);
  await store.init();
  try {
    const service = new IdoleService({ store, fetchImpl: async () => { throw new Error("should not fetch"); } });
    const project = await service.createProject({ title: "摘要" });
    const result = await service.startSummarize({ projectId: project.project.projectId, sourceRefs: [] });
    assert.equal(result.status, "disabled");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("service summarizes an asset with a stub endpoint", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-summary-"));
  const store = new IdoleStore(dir);
  await store.init();
  const old = process.env.IDOLE_SUMMARIZER_API_KEY;
  process.env.IDOLE_SUMMARIZER_API_KEY = "test-key";
  try {
    const calls = [];
    const fetchImpl = async (url, init) => {
      calls.push({ url, body: init.body });
      return new Response(JSON.stringify({ choices: [{ message: { content: JSON.stringify({ items: [{ sourceToken: "S1", summary: "短摘要" }] }) } }] }), { status: 200, headers: { "content-type": "application/json" } });
    };
    const service = new IdoleService({ store, fetchImpl });
    const project = await service.createProject({ title: "摘要" });
    const projectId = project.project.projectId;
    await store.saveSettings({ summarizer: { enabled: true, endpoint: "https://api.example.test/v1", model: "test-model" } });
    const stored = await store.putAssets(projectId, [{ projectId, url: "https://m.weibo.cn/status/ABC", author: { name: "作者" }, text: "正文内容", excerpt: "正文内容" }]);
    const started = await service.startSummarize({ projectId, sourceRefs: [{ kind: "asset", id: stored.added[0].assetId }] });
    assert.equal(started.status, "queued");
    assert.ok(started.jobId);
    let summaries = [];
    for (let i = 0; i < 60; i += 1) {
      summaries = (await service.listSummaries({ projectId })).summaries;
      if (summaries.length) break;
      await new Promise((resolve) => setTimeout(resolve, 20));
    }
    assert.equal(summaries.length, 1);
    const detail = await service.getSummary({ projectId, summaryId: summaries[0].summaryId });
    assert.equal(detail.summary.status, "ok");
    assert.equal(detail.summary.items[0].summary, "短摘要");
    assert.equal(calls.length, 1);
    assert.match(calls[0].url, /\/chat\/completions$/);
    assert.doesNotMatch(calls[0].body, /test-key/);
  } finally {
    if (old === undefined) delete process.env.IDOLE_SUMMARIZER_API_KEY;
    else process.env.IDOLE_SUMMARIZER_API_KEY = old;
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("enabled but invalid config degrades before creating a job", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-summary-"));
  const store = new IdoleStore(dir);
  await store.init();
  try {
    const service = new IdoleService({ store, fetchImpl: async () => { throw new Error("should not fetch"); } });
    const project = await service.createProject({ title: "坏配置" });
    await store.saveSettings({ summarizer: { enabled: true, endpoint: "", model: "" } });
    const result = await service.startSummarize({ projectId: project.project.projectId, sourceRefs: [] });
    assert.equal(result.status, "degraded");
    assert.equal(result.reasonCode, "invalid-config");
    assert.equal(result.jobId, "");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("summary config defaults are bounded", () => {
  const config = summarizeConfig({ summarizer: { enabled: true, timeoutMs: 999999, maxItems: 999, mapBatch: 0 } });
  assert.equal(config.enabled, true);
  assert.equal(config.timeoutMs, 60000);
  assert.equal(config.maxItems, 30);
  assert.equal(config.mapBatch, 1);
});
