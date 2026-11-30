#!/usr/bin/env node
// 本地模拟 smoke：不访问真实供应商、不读真实 key、不写工作区。
// 运行：node scripts/smoke-summarizer.mjs
import { Readable } from "node:stream";
import { gzipSync } from "node:zlib";
import { callChat } from "../lib/summarizer/index.mjs";

const config = { endpoint: "https://mock.invalid/v1", model: "mock-model", timeoutMs: 2000, maxOutputTokens: 100 };
const payload = JSON.stringify({ choices: [{ message: { content: JSON.stringify({ items: [] }) } }] });

function response({ status = 200, encoding = "", body = "" }) {
  return { status, headers: encoding ? { "content-encoding": encoding } : {}, body: Readable.from([Buffer.isBuffer(body) ? body : Buffer.from(body)]) };
}

async function run() {
  const results = [];
  const ok = await callChat({ config, key: "mock-key", messages: [], transport: async () => response({ encoding: "gzip", body: gzipSync(payload) }) });
  results.push(["gzip", ok.ok === true]);
  const bomb = await callChat({ config, key: "mock-key", messages: [], transport: async () => response({ encoding: "gzip", body: gzipSync(Buffer.alloc(2 * 1024 * 1024)) }) });
  results.push(["bomb-limit", bomb.ok === false && bomb.reason === "decoded-response-too-large"]);
  const rate = await callChat({ config, key: "mock-key", messages: [], transport: async () => response({ status: 429, body: "{}" }) });
  results.push(["429-degrade", rate.ok === false && rate.reason === "rate-limit"]);
  let failed = 0;
  for (const [name, pass] of results) {
    console.log(`[模拟] ${name}: ${pass ? "ok" : "FAIL"}`);
    if (!pass) failed += 1;
  }
  if (failed) process.exitCode = 1;
}

run().catch((error) => {
  console.error("[模拟] smoke 失败：", error?.message || error);
  process.exitCode = 1;
});
