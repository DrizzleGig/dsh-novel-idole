import { execFile } from "node:child_process";
import { promisify } from "node:util";
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { setTimeout as sleep } from "node:timers/promises";
import { IdoleStore } from "../lib/store.mjs";
import { IdoleService } from "../lib/service.mjs";
import { hasJob } from "../lib/job-runner.mjs";
import { downloadAssetMedia } from "../lib/media.mjs";
import { parseWeiboTime } from "../lib/core/time.mjs";
import { scanText } from "../lib/safety.mjs";
import { writeAssetIndex } from "../lib/core/asset-index.mjs";
import { normalizeAsset, assetMeta } from "../lib/schema.mjs";

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-stability-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const store = await new IdoleStore(dir).init();
  const service = new IdoleService({ store, fetchImpl: async () => { throw Error("unexpected request"); } });
  const { projectId } = await store.createProject({ title: "模拟" });
  const readExport = async format => fs.readFile((await service.export({ projectId, format })).path, "utf8");
  const completed = async ({ jobId }) => {
    assert.ok(jobId);
    const until = Date.now() + 30000;
    while (hasJob(dir, jobId) && Date.now() < until) await sleep(20);
    assert.equal(hasJob(dir, jobId), false);
    return store.getJob(jobId);
  };
  return { store, service, dir, projectId, readExport, completed };
}

test("brief updates require a matching project and respect revisions and locks in both formats", async t => {
  const { store, service, projectId } = await fixture(t);
  const { brief } = await service.saveBrief({ projectId, sections: [{ id: "x", body: "original" }] });
  const { briefId } = brief;
  const other = await store.createProject({ title: "B" });
  await assert.rejects(service.saveBrief({ projectId: other.projectId, briefId, expectedRevision: 1, markdown: "copy" }));
  assert.equal((await store.listBriefs(other.projectId)).length, 0);
  const locked = await service.setBriefSectionLock({ projectId, briefId, sectionId: "x", locked: true, expectedRevision: 1 });
  for (const expectedRevision of [1, 2, undefined]) {
    await assert.rejects(service.saveBrief({ projectId, briefId, expectedRevision, sections: [], markdown: "overwrite" }), { code: "conflict" });
  }
  assert.deepEqual(await store.getBrief(projectId, briefId), locked.brief);
  const legacy = (await service.saveBrief({ projectId, markdown: "v1" })).brief;
  const updated = await service.saveBrief({ projectId, briefId: legacy.briefId, markdown: "v2", expectedRevision: 1 });
  assert.equal(updated.brief.revision, 2);
  await assert.rejects(service.saveBrief({ projectId, briefId: legacy.briefId, markdown: "v3", expectedRevision: 1 }), { code: "conflict" });
});

test("concurrent instances keep each acknowledged ID and reject duplicate accounts", async t => {
  const { dir, store, projectId } = await fixture(t);
  const stores = Array.from({ length: 10 }, () => new IdoleStore(dir));
  const saved = await Promise.all(stores.map((s, i) => s.saveSubject(projectId, { name: "N" + i })));
  const ids = entries => entries.map(x => x.subjectId).sort();
  assert.deepEqual(ids(await store.listSubjects(projectId)), ids(saved));
  const results = await Promise.allSettled(stores.slice(0, 2).map((s, i) => s.saveSubject(projectId, {
    name: "account" + i, accounts: [{ uid: "same" }],
  })));
  assert.equal(results.filter(r => r.status === "fulfilled").length, 1);
  assert.equal(results.find(r => r.status === "rejected").reason.code, "identity-conflict");
  await Promise.all([stores[0].saveSettings({ limits: { maxPages: 8 } }), stores[1].saveSettings({ retention: { logDays: 27 } })]);
  const settings = await store.getSettings();
  assert.equal(settings.limits.maxPages, 8);
  assert.equal(settings.retention.logDays, 27);
});

test("independent processes preserve all successful inserts into one workspace", async t => {
  const { dir, store, projectId } = await fixture(t);
  const source = [
    "const { IdoleStore } = await import(process.argv[1]);",
    "const store = new IdoleStore(process.argv[2]);",
    "for (let i=0; i<5; i++) await store.saveSubject(process.argv[3], { name: process.argv[4] + i });",
  ].join("\n");
  const results = await Promise.allSettled(["A", "B"].map(prefix => promisify(execFile)(process.execPath, [
    "--input-type=module", "-e", source, new URL("../lib/store.mjs", import.meta.url).href, dir, projectId, prefix,
  ], { windowsHide: true })));
  for (const result of results) if (result.status === "rejected") throw result.reason;
  assert.deepEqual((await store.listSubjects(projectId)).map(s => s.name).sort(),
    ["A0", "A1", "A2", "A3", "A4", "B0", "B1", "B2", "B3", "B4"]);
});

test("polling old running snapshots cannot overwrite terminal jobs", async t => {
  const { store, service, projectId } = await fixture(t);
  const snapshot = { jobId: "j_poll", projectId, status: "running" };
  const finish = { ...snapshot, status: "failed", error: "actual error" };
  await store.saveJob(finish);
  const read = store.getJob.bind(store);
  store.getJob = async () => snapshot;
  store.listJobs = async () => [snapshot];
  assert.deepEqual((await service.jobStatus(snapshot)).job, finish);
  assert.deepEqual((await service.listJobs({ projectId })).jobs, [finish]);
  await store.saveJob(snapshot);
  assert.deepEqual(await read(snapshot.jobId), finish);
});

test("manual notes remain editable and raw signed URLs are internal only", async t => {
  const { service, store, projectId, readExport } = await fixture(t);
  const note = await service.ingestManual({ projectId, text: "note" });
  const assetId = note.assets[0].assetId;
  await service.updateAsset({ projectId, assetId, patch: { classification: "fan" } });
  assert.match((await store.readStoredAsset(projectId, assetId)).rawUrl, /^manual:/);
  const url = "https://example.test/path?token=SECRET";
  const result = await service.ingestManual({ projectId, url, text: "signed" });
  const detail = await service.getAsset({ projectId, assetId: result.assets[0].assetId });
  const media = [{ url: "https://example.test/i?signature=SECRET" }];
  const updated = await service.updateAsset({ projectId, assetId, patch: { media } });
  assert.match((await store.readStoredAsset(projectId, assetId)).media[0].url, /SECRET/);
  await store.putCandidates(projectId, [{ payload: { url, text: "candidate", media } }]);
  const candidates = await service.listCandidates({ projectId });
  assert.doesNotMatch(JSON.stringify([result, detail, updated, candidates, await readExport("json")]), /SECRET|rawUrl/);
});

test("rejected and stale claims stay out of briefs, dossiers and proposals", async t => {
  const { store, projectId, service, readExport } = await fixture(t);
  const { subjectId } = await store.saveSubject(projectId, { name: "actor" });
  const { assetId } = (await store.putAssets(projectId, [{ url: "https://example.test/a", text: "post" }])).added[0];
  const proof = (await store.putAssets(projectId, [{ url: "https://example.test/b", text: "proof" }])).added[0];
  const base = { subjectId, review: "confirmed", status: "fact", evidence: [proof.assetId] };
  const rejected = await store.saveClaim(projectId, { ...base, statement: "RejectedClaim" });
  const stale = await store.saveClaim(projectId, { ...base, statement: "StaleClaim", evidence: [assetId] });
  await store.saveClaim(projectId, { ...base, statement: "ValidClaim" });
  await service.brief({ projectId });
  await service.reviewClaim({ projectId, claimId: rejected.claimId, review: "rejected" });
  await service.deleteAsset({ projectId, assetId });
  const reviewed = await service.reviewClaim({ projectId, claimId: stale.claimId, review: "confirmed" });
  assert.equal(reviewed.claim.stale, true);
  for (const format of ["markdown", "fanfic", "persona"]) {
    const content = await readExport(format);
    assert.doesNotMatch(content, /RejectedClaim|StaleClaim/);
    assert.match(content, /ValidClaim/);
  }
  assert.doesNotMatch((await service.brief({ projectId })).markdown, /RejectedClaim|StaleClaim/);
  assert.match(await readExport("json"), /RejectedClaim/);
});

test("summary admission blocks discarded, unreviewed, risky and sensitive input without requests", async t => {
  const { store, service, projectId } = await fixture(t);
  process.env.IDOLE_TEST_SUMMARY = "mock";
  t.after(() => { delete process.env.IDOLE_TEST_SUMMARY; });
  await store.saveSettings({ summarizer: { enabled: true, model: "mock", endpoint: "https://mock.invalid", keyRef: "IDOLE_TEST_SUMMARY" } });
  let calls = 0;
  service.fetchImpl = async () => { calls++; return new Response("{}", { status: 429 }); };
  await assert.rejects(service.ingestManual({ projectId, text: "家庭住址 虚构示例" }), { code: "content-blocked" });
  assert.equal((await store.listAssets(projectId)).length, 0);
  const candidates = (await store.putCandidates(projectId, [1, 2, 3].map(i => ({
    payload: { url: "https://example.test/c" + i, text: "candidate" },
  })))).added;
  await store.reviewCandidate(projectId, candidates[0].candidateId, "discard");
  await store.reviewCandidate(projectId, candidates[1].candidateId, "mark-risk");
  const assets = (await store.putAssets(projectId, [
    { url: "https://example.test/1", text: "家庭住址" },
    { url: "https://example.test/2", text: "entry", tags: ["家庭住址"] },
    { url: "https://example.test/3", text: "entry", author: { name: "家庭住址" } },
    { url: "https://example.test/4", text: "entry", riskFlags: ["privacy-risk"] },
  ])).added;
  const sourceRefs = [...candidates.map(c => ({ kind: "candidate", id: c.candidateId })), ...assets.map(a => ({ kind: "asset", id: a.assetId }))];
  const result = await service.startSummarize({ projectId, sourceRefs });
  assert.equal(result.status, "degraded");
  assert.equal(result.jobId, "");
  assert.equal(calls, 0);
});

test("HTTP 429 cannot be reported as successful, partial results are explicit", async t => {
  const { store, service, projectId, completed } = await fixture(t);
  process.env.IDOLE_TEST_SUMMARY = "mock";
  t.after(() => { delete process.env.IDOLE_TEST_SUMMARY; });
  await store.saveSettings({ summarizer: { enabled: true, model: "mock", endpoint: "https://mock.invalid", keyRef: "IDOLE_TEST_SUMMARY", mapBatch: 1 } });
  const assets = (await store.putAssets(projectId, [1, 2].map(i => ({ url: "https://example.test/" + i, text: "hello" })))).added;
  const sourceRefs = assets.map(a => ({ kind: "asset", id: a.assetId }));
  for (const partial of [false, true]) {
    let calls = 0;
    service.fetchImpl = async () => {
      calls++;
      if (!partial || calls > 1) return new Response("{}", { status: 429 });
      const content = JSON.stringify({ items: [{ sourceToken: "S1", summary: "ok" }] });
      return Response.json({ choices: [{ message: { content } }] });
    };
    const job = await completed(await service.startSummarize({ projectId, sourceRefs }));
    assert.equal(job.status, partial ? "partial" : "rate-limited");
    assert.equal(job.candidateCount, Number(partial));
    assert.equal(calls, partial ? 2 : 1);
    assert.equal((await store.getSummary(projectId, job.summaryId)).status, "degraded");
  }
});

test("different comments with a shared post URL survive promotion and repeated collection", async t => {
  const { store, service, projectId } = await fixture(t);
  const comments = ["1", "2", "3"].map(id => ({ id, text: "message " + id }));
  service.browser = { fetchJson: async () => ({ ok: 1, data: { comments } }) };
  const run = () => service.collect({ projectId, platform: "weibo", kind: "comments", target: "https://m.weibo.cn/detail/1234567890123456", limit: 3 });
  const first = await run();
  assert.equal(first.candidates.length, 3);
  const promoted = await service.reviewCandidates({ projectId, action: "promote", candidateIds: first.candidates.map(c => c.candidateId) });
  assert.equal(new Set(promoted.results.map(r => r.promotedTo)).size, 3);
  assert.equal((await run()).duplicates.length, 3);
  assert.equal((await store.listAssets(projectId)).length, 3);
});

test("watchlist keeps non-URL targets, separates platforms and stops on rate limit", async t => {
  const { store, service, projectId, completed } = await fixture(t);
  const save = (platform, url) => store.saveSource(projectId, { platform, kind: "search", url });
  const first = await save("weibo", "关键词");
  const other = await save("bilibili", "关键词");
  const next = await save("bilibili", "关键词2");
  assert.notEqual(first.sourceId, other.sourceId);
  assert.equal((await save("weibo", "关键词")).sourceId, first.sourceId);
  assert.equal((await store.listSources(projectId))[0].url, "关键词");
  const tasks = [other, next].map(x => ({ platform: x.platform, target: x.url, kind: x.kind }));
  let calls = 0;
  service.browser = { navigate: async () => {}, fetchJson: async () => { calls++; return { code: -412 }; } };
  for (const mode of ["watch", "batch"]) {
    calls = 0;
    const { jobs } = mode === "watch" ? await service.startWatchlistCheck({ projectId, sourceIds: [other.sourceId, next.sourceId] })
      : await service.startCollectBatch({ projectId, tasks });
    const results = await Promise.all(jobs.map(completed));
    assert.deepEqual(results.map(r => r.status), ["rate-limited", "cancelled"]);
    assert.equal(results[0].target, "关键词");
    assert.equal(calls, 1);
  }
});

test("same-second distinct posts keep source attribution without replaying old IDs", async t => {
  const { store, service, projectId } = await fixture(t);
  const { sourceId } = await store.saveSource(projectId, { platform: "bilibili", kind: "search", url: "q" });
  let bvid = "BVfirst";
  service.browser = { navigate: async () => {}, fetchJson: async () => ({ code: 0, data: { result: [
    { bvid: "BVfirst", title: "old", pubdate: 1700000000 },
    { bvid, title: "same", pubdate: 1700000000, pic: "https://image.test/p?signature=PRIVATE" },
  ] } }) };
  const run = () => service.collect({ projectId, platform: "bilibili", kind: "search", target: "q", sourceId, limit: 1 });
  const first = await run();
  assert.equal(first.candidates[0].sourceId, sourceId);
  assert.doesNotMatch(JSON.stringify(first), /PRIVATE/);
  bvid = "BVsecond";
  assert.equal((await run()).candidates.length, 1);
  assert.equal((await run()).candidates.length, 0);
});

test("hash digits do not block export and 1001 indexed assets can all be cited and exported", async t => {
  const { store, service, projectId, readExport } = await fixture(t);
  const assets = Array.from({ length: 1001 }, (_, i) => assetMeta(normalizeAsset({
    projectId, assetId: "a_" + i, url: "https://example.org/" + i, text: "Test row " + i,
    capturedAt: new Date(1700000000000 + i * 1000).toISOString(),
  })));
  assert.ok(assets.some(item => !scanText(item.hash).ok));
  await writeAssetIndex(store, projectId, assets);
  assert.equal(JSON.parse(await readExport("json")).assets.length, 1001);
  assert.equal((await readExport("markdown")).match(/^- 链接：/gm).length, 1001);
  const { brief } = await service.saveBrief({ projectId, sections: [{ body: "[[cite:a_0]]" }] });
  assert.match(brief.markdown, /example.org\/0/);
  await store.saveClaim(projectId, { statement: "家庭住址" });
  await assert.rejects(readExport("json"), { code: "content-blocked" });
});

test("Weibo dates without a year respect the reference date and year rollover", () => {
  assert.equal(parseWeiboTime("11-29 12:30", new Date(2026, 11, 18)), new Date(2026, 10, 29, 12, 30).toISOString());
  assert.equal(parseWeiboTime("12-30 12:30", new Date(2027, 0, 1)), new Date(2026, 11, 30, 12, 30).toISOString());
  assert.equal(parseWeiboTime("02-31 12:30", new Date(2026, 11, 18)), "");
});

test("streamed media signatures are read as bytes and purge removes only the owned directory", async t => {
  const { store, service, projectId } = await fixture(t);
  const formats = [
    ["image/gif", "474946383961"], ["image/webp", "524946460400000057454250"],
    ["audio/ogg", "4f676753"], ["audio/wav", "524946460400000057415645"],
    ["audio/mp4", "00000010667479704d344120"], ["audio/mpeg", "49443303"],
  ];
  const media = formats.map((_, i) => ({ url: "https://example.test/" + i + "?signature=KEEP" }));
  const { assetId } = (await store.putAssets(projectId, [{ url: "https://example.test/", text: "media", media }])).added[0];
  const result = await downloadAssetMedia({ store, projectId, assetId, indices: formats.map((_, i) => i), fetchImpl: async url => {
    assert.match(url, /KEEP/);
    const [mime, hex] = formats[Number(new URL(url).pathname.slice(1))];
    return new Response(Buffer.from(hex, "hex"), { headers: { "content-type": mime } });
  } });
  assert.deepEqual(result.results.map(item => item.status), Array(6).fill("ok"));
  const sibling = store.projectFile(projectId, "media/a_neighbor");
  await fs.mkdir(sibling);
  await service.deleteAsset({ projectId, assetId, purge: true });
  await assert.rejects(fs.stat(path.join(store.root, result.results[0].localPath)), { code: "ENOENT" });
  assert.ok((await fs.stat(sibling)).isDirectory());
});
