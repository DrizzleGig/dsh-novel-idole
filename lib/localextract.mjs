import fs from "node:fs/promises";
import path from "node:path";

export const LOCAL_EXTRACT_LIMITS = {
  timeoutMs: 120000,
  maxOutputBytes: 1024 * 1024,
};

function parseArgs(value) {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    return Array.isArray(parsed) ? parsed.map((item) => String(item)) : null;
  } catch {
    return null;
  }
}

export function localExtractConfig(env = process.env) {
  const ocrCmd = String(env.DSH_NOVEL_IDOLE_OCR_CMD || "").trim();
  const asrCmd = String(env.DSH_NOVEL_IDOLE_ASR_CMD || "").trim();
  return {
    ocr: { enabled: Boolean(ocrCmd), cmd: ocrCmd, args: parseArgs(env.DSH_NOVEL_IDOLE_OCR_ARGS_JSON) || [] },
    asr: { enabled: Boolean(asrCmd), cmd: asrCmd, args: parseArgs(env.DSH_NOVEL_IDOLE_ASR_ARGS_JSON) || [] },
  };
}

function inside(root, target) {
  const base = path.resolve(root);
  const file = path.resolve(target);
  return file === base || file.startsWith(base + path.sep);
}

export async function runLocalExtract({ kind = "ocr", root, inputPath = "", env = process.env } = {}) {
  const config = localExtractConfig(env)[kind];
  if (!config || !config.enabled) return { status: "disabled", text: "", isMock: false };
  if (!config.cmd) return { status: "failed", reason: "missing-command", text: "", isMock: false };
  if (inputPath) {
    const absolute = path.resolve(root, inputPath);
    if (!inside(root, absolute)) return { status: "failed", reason: "path-outside-root", text: "", isMock: false };
    try { await fs.access(absolute); } catch { return { status: "failed", reason: "input-missing", text: "", isMock: false }; }
  }
  return { status: "deferred", reasonCode: "execution_deferred_0_3_2", text: "", isMock: false };
}
