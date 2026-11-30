#!/usr/bin/env node
// 模拟宿主 smoke：临时工作区 + Service 路径，不启动真实 DSH 宿主、不访问外网。
// 运行：node scripts/smoke-host.mjs
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { IdoleStore } from "../lib/store.mjs";
import { IdoleService } from "../lib/service.mjs";

const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-smoke-host-"));
try {
  const store = new IdoleStore(dir);
  await store.init();
  const service = new IdoleService({ store, fetchImpl: async () => { throw new Error("no network in host smoke"); } });
  const created = await service.createProject({ title: "模拟 host smoke" });
  const projectId = created.project.projectId;
  const status = await service.status();
  const radar = await service.fanworkRadar({ projectId });
  const root = path.join(dir, ".dsh-novel-idole");
  const hasProject = await fs.stat(path.join(root, "projects", projectId, "project.json")).then(() => true).catch(() => false);
  const checks = [
    ["project-created", Boolean(projectId)],
    ["status", status.projects.some((item) => item.projectId === projectId)],
    ["radar", radar && Number.isFinite(radar.sampleCount)],
    ["data-boundary", hasProject],
  ];
  let failed = 0;
  for (const [name, pass] of checks) {
    console.log(`[模拟] host ${name}: ${pass ? "ok" : "FAIL"}`);
    if (!pass) failed += 1;
  }
  if (failed) process.exitCode = 1;
} finally {
  await fs.rm(dir, { recursive: true, force: true });
}
