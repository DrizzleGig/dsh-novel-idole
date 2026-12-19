import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { gzipSync, brotliCompressSync } from "node:zlib";
import { hasJob } from "../lib/job-runner.mjs";
import { IdoleStore } from "../lib/store.mjs";
import { IdoleService } from "../lib/service.mjs";
import {
  buildSummarySources,
  callChat,
  normalizeEndpoint,
  parseSummaryPayload,
  summarizeConfig,
} from "../lib/summarizer/index.mjs";
import { createHttpsTransport, resolvePublicAddresses } from "../lib/summarizer/transport.mjs";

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
    // The result file is published before the job's final write. Wait for both.
    const deadline = Date.now() + 30000;
    while (hasJob(dir, started.jobId) && Date.now() < deadline) {
      await new Promise(resolve => setTimeout(resolve, 20));
    }
    assert.equal(hasJob(dir, started.jobId), false);
    const { job } = await service.jobStatus({ jobId: started.jobId });
    assert.equal(job.status, "succeeded");
    const { summaries } = await service.listSummaries({ projectId });
    assert.equal(summaries[0]?.summaryId, job.summaryId);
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

test("streaming response over 256KiB is rejected without text()", async () => {
  const config = { endpoint: "https://api.test/v1", model: "m", timeoutMs: 5000, maxOutputTokens: 100 };
  const fetchImpl = async () => new Response("x".repeat(262145), { status: 200, headers: { "content-type": "application/json" } });
  const result = await callChat({ config, key: "k", messages: [], fetchImpl });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "response-too-large");
});

test("compressed responses are decoded and decompression is bounded", async () => {
  const config = { endpoint: "https://api.test/v1", model: "m", timeoutMs: 5000, maxOutputTokens: 100 };
  const payload = JSON.stringify({ choices: [{ message: { content: "{\"items\":[]}" } }] });
  const gzip = await callChat({
    config,
    key: "k",
    messages: [],
    fetchImpl: async () => new Response(gzipSync(payload), { status: 200, headers: { "content-encoding": "gzip" } }),
  });
  assert.equal(gzip.ok, true);
  const br = await callChat({
    config,
    key: "k",
    messages: [],
    fetchImpl: async () => new Response(brotliCompressSync(payload), { status: 200, headers: { "content-encoding": "br" } }),
  });
  assert.equal(br.ok, true);
  const bomb = await callChat({
    config,
    key: "k",
    messages: [],
    fetchImpl: async () => new Response(gzipSync(Buffer.alloc(2 * 1024 * 1024)), { status: 200, headers: { "content-encoding": "gzip" } }),
  });
  assert.equal(bomb.ok, false);
  assert.equal(bomb.reason, "decoded-response-too-large");
  const zstd = await callChat({
    config,
    key: "k",
    messages: [],
    fetchImpl: async () => new Response("{}", { status: 200, headers: { "content-encoding": "zstd" } }),
  });
  assert.equal(zstd.reason, "unsupported-content-encoding");
});

test("DNS pinning rejects private answers and pins one public address", async () => {
  await assert.rejects(
    () => resolvePublicAddresses("api.test", { resolveHost: async () => [{ address: "10.0.0.1", family: 4 }] }),
    /本机\/内网/,
  );
  let options = null;
  const transport = createHttpsTransport({
    resolveHost: async () => [{ address: "93.184.216.34", family: 4 }],
    requestHttps: (opts, onResponse) => {
      options = opts;
      setImmediate(() => onResponse({ statusCode: 200, headers: {}, on() {} }));
      return { on() {}, end() {} };
    },
  });
  await transport({ url: "https://api.test/v1/chat/completions", headers: {}, body: "{}" });
  assert.equal(options.servername, "api.test");
  let pinned = null;
  options.lookup("api.test", { all: false }, (error, address, family) => { pinned = { error, address, family }; });
  assert.equal(pinned.address, "93.184.216.34");
  assert.equal(pinned.family, 4);
});

test("transport retries the next pinned address without re-resolving DNS", async () => {
  let lookups = 0;
  let requests = 0;
  const pinned = [];
  const transport = createHttpsTransport({
    resolveHost: async () => {
      lookups += 1;
      return [{ address: "93.184.216.1", family: 4 }, { address: "93.184.216.2", family: 4 }];
    },
    requestHttps: (opts, onResponse) => {
      requests += 1;
      let errorHandler = null;
      opts.lookup("api.test", { all: false }, (error, address) => pinned.push(address));
      if (requests === 1) {
        return { on(event, handler) { if (event === "error") setImmediate(() => handler(new Error("refused"))); }, end() {} };
      }
      setImmediate(() => onResponse({ statusCode: 200, headers: {}, on() {} }));
      return { on() {}, end() {} };
    },
  });
  const response = await transport({ url: "https://api.test/v1/chat/completions", headers: {}, body: "{}" });
  assert.equal(response.status, 200);
  assert.equal(lookups, 1);
  assert.equal(requests, 2);
  assert.deepEqual(pinned, ["93.184.216.1", "93.184.216.2"]);
});
