import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { localExtractConfig, runLocalExtract } from "../lib/localextract.mjs";

test("local extract is disabled by default", async () => {
  const result = await runLocalExtract({ kind: "ocr", root: os.tmpdir(), env: {} });
  assert.equal(result.status, "disabled");
  assert.equal(localExtractConfig({}).ocr.enabled, false);
});

test("local extract rejects input outside root", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-ocr-"));
  try {
    const result = await runLocalExtract({ kind: "ocr", root: dir, inputPath: "../outside.txt", env: { DSH_NOVEL_IDOLE_OCR_CMD: process.execPath, DSH_NOVEL_IDOLE_OCR_ARGS_JSON: "[]" } });
    assert.equal(result.status, "failed");
    assert.equal(result.reason, "path-outside-root");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test("local extract runs a configured local command", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-ocr-"));
  try {
    const file = path.join(dir, "a.txt");
    await fs.writeFile(file, "x");
    const result = await runLocalExtract({
      kind: "ocr",
      root: dir,
      inputPath: "a.txt",
      env: {
        DSH_NOVEL_IDOLE_OCR_CMD: process.execPath,
        DSH_NOVEL_IDOLE_OCR_ARGS_JSON: JSON.stringify(["-e", "process.stdout.write('识别文本')"]),
      },
    });
    assert.equal(result.status, "ok");
    assert.equal(result.text, "识别文本");
  } finally {
    await fs.rm(dir, { recursive: true, force: true });
  }
});
