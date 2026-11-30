import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { IdoleStore } from "../lib/store.mjs";
import { downloadAssetMedia } from "../lib/media.mjs";

test("media downloader writes validated image inside project media", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-media-"));
  const store = new IdoleStore(dir);
  await store.init();
  try {
    const project = await store.createProject({ title: "媒体" });
    const projectId = project.projectId;
    const stored = await store.putAssets(projectId, [{
      projectId,
      url: "https://example.com/a.png",
      text: "图",
      media: [{ url: "https://example.com/a.png" }],
    }]);
    const assetId = stored.added[0].assetId;
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);
    const result = await downloadAssetMedia({
      store,
      projectId,
      assetId,
      indices: [0],
      fetchImpl: async () => new Response(png, { status: 200, headers: { "content-type": "image/png", "content-length": String(png.length) } }),
    });
    assert.equal(result.results[0].status, "ok");
    const asset = await store.getAsset(projectId, assetId);
    assert.equal(asset.media.length, 1);
    assert.match(asset.media[0].localPath, /^projects\/.+\/media\//);
    const target = path.join(dir, ".dsh-novel-idole", asset.media[0].localPath);
    assert.equal((await fs.stat(target)).size, png.length);
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("media downloader does not write after cancellation", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-media-"));
  const store = new IdoleStore(dir);
  await store.init();
  try {
    const project = await store.createProject({ title: "媒体" });
    const projectId = project.projectId;
    const stored = await store.putAssets(projectId, [{ projectId, url: "https://example.com/a.png", text: "图", media: [{ url: "https://example.com/a.png" }] }]);
    const assetId = stored.added[0].assetId;
    const controller = new AbortController();
    const result = await downloadAssetMedia({
      store,
      projectId,
      assetId,
      indices: [0],
      signal: controller.signal,
      fetchImpl: async (_url, { signal }) => new Promise((_resolve, reject) => {
        signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })));
        setTimeout(() => controller.abort(), 10);
      }),
    });
    assert.equal(result.cancelled, true);
    assert.equal(result.results[0].status, "cancelled");
    const asset = await store.getAsset(projectId, assetId);
    assert.equal(asset.media[0].localPath || "", "");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("media downloader rejects non-HTTPS URLs", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-media-"));
  const store = new IdoleStore(dir);
  await store.init();
  try {
    const project = await store.createProject({ title: "媒体" });
    const projectId = project.projectId;
    const stored = await store.putAssets(projectId, [{ projectId, url: "http://example.com/a.png", text: "图", media: [{ url: "http://example.com/a.png" }] }]);
    const assetId = stored.added[0].assetId;
    const result = await downloadAssetMedia({ store, projectId, assetId, indices: [0], fetchImpl: async () => { throw new Error("must not fetch"); } });
    assert.equal(result.results[0].status, "rejected_url");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("media downloader rejects HTML and oversized files", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-media-"));
  const store = new IdoleStore(dir);
  await store.init();
  try {
    const project = await store.createProject({ title: "媒体" });
    const projectId = project.projectId;
    const stored = await store.putAssets(projectId, [{ projectId, url: "https://example.com/a", text: "a", media: [{ url: "https://example.com/a" }, { url: "https://example.com/b" }] }]);
    const assetId = stored.added[0].assetId;
    const result = await downloadAssetMedia({
      store,
      projectId,
      assetId,
      indices: [0, 1],
      fetchImpl: async (url) => url.endsWith("/a")
        ? new Response("<html>login</html>", { status: 200, headers: { "content-type": "text/html" } })
        : new Response("x", { status: 200, headers: { "content-type": "image/png", "content-length": "99999999" } }),
      limits: { maxItemsPerAsset: 6, maxImageBytes: 100, maxAudioBytes: 100, timeoutMs: 1000 },
    });
    assert.equal(result.results[0].status, "rejected_mime");
    assert.equal(result.results[1].status, "too-large");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("media downloader rejects a MIME/magic mismatch", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-media-"));
  const store = new IdoleStore(dir);
  await store.init();
  try {
    const project = await store.createProject({ title: "媒体" });
    const projectId = project.projectId;
    const stored = await store.putAssets(projectId, [{ projectId, url: "https://example.com/a", text: "a", media: [{ url: "https://example.com/a" }] }]);
    const assetId = stored.added[0].assetId;
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const result = await downloadAssetMedia({
      store,
      projectId,
      assetId,
      indices: [0],
      fetchImpl: async () => new Response(png, { status: 200, headers: { "content-type": "image/jpeg" } }),
    });
    assert.equal(result.results[0].status, "mime-mismatch");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
