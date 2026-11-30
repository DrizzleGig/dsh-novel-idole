import fs from "node:fs/promises";
import path from "node:path";
import { spawn } from "node:child_process";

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

export async function runLocalExtract({ kind = "ocr", root, inputPath = "", env = process.env, spawnImpl = spawn, timeoutMs = LOCAL_EXTRACT_LIMITS.timeoutMs, maxOutputBytes = LOCAL_EXTRACT_LIMITS.maxOutputBytes } = {}) {
  const config = localExtractConfig(env)[kind];
  if (!config || !config.enabled) return { status: "disabled", text: "", isMock: false };
  if (!config.cmd) return { status: "failed", reason: "missing-command", text: "", isMock: false };
  if (inputPath) {
    const absolute = path.resolve(root, inputPath);
    if (!inside(root, absolute)) return { status: "failed", reason: "path-outside-root", text: "", isMock: false };
    try { await fs.access(absolute); } catch { return { status: "failed", reason: "input-missing", text: "", isMock: false }; }
  }
  const args = config.args.map((item) => item.replaceAll("{input}", inputPath || ""));
  return new Promise((resolve) => {
    let output = "";
    let bytes = 0;
    let settled = false;
    const finish = (result) => { if (settled) return; settled = true; clearTimeout(timer); resolve(result); };
    const child = spawnImpl(config.cmd, args, { shell: false, windowsHide: true, stdio: ["ignore", "pipe", "ignore"] });
    const timer = setTimeout(() => {
      try { child.kill("SIGKILL"); } catch { /* ignore */ }
      finish({ status: "timeout", text: "", isMock: false });
    }, Math.min(120000, Math.max(1000, timeoutMs)));
    child.on?.("error", () => finish({ status: "failed", reason: "spawn-error", text: "", isMock: false }));
    child.stdout?.on?.("data", (chunk) => {
      bytes += chunk.byteLength;
      if (bytes > maxOutputBytes) {
        try { child.kill("SIGKILL"); } catch { /* ignore */ }
        finish({ status: "failed", reason: "output-too-large", text: "", isMock: false });
        return;
      }
      output += chunk.toString("utf8");
    });
    child.on?.("close", (code) => {
      const text = output.trim();
      if (code !== 0) finish({ status: "failed", reason: `exit-${code}`, text: "", isMock: false });
      else if (!text) finish({ status: "empty", text: "", isMock: false });
      else finish({ status: "ok", text: text.slice(0, 20000), isMock: false });
    });
  });
}
