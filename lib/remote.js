/**
 * Host half of the idole sidebar. Every UI call goes through the same
 * IdoleService as the agent tools, so the panel and the agent never disagree.
 */
import fs from "node:fs/promises";
import path from "node:path";
import { Remote, TypertRemoteService } from "@deepseek-ai/dsh-typert-protocol";
import { SessionId } from "@deepseek-ai/dsh-session";
import { DESCRIPTORS } from "./remote-contract.js";
import { bindRemoteMethods, runRemoteInitializers } from "./typert-bind.js";
import { IdoleStore } from "./store.mjs";
import { IdoleService } from "./service.mjs";
import { REMOTE_INJECT } from "./inject.mjs";

const fail = (message) => {
  throw new Error(message);
};

function requireText(options, key) {
  const value = options?.[key];
  if (typeof value !== "string" || !value.trim()) fail(`缺少 ${key}`);
  return value.trim();
}

class IdolePanelRemote extends TypertRemoteService {
  static inject = REMOTE_INJECT;

  constructor(ctx) {
    super(ctx, "idolePanel");
    this.initializing = new Map();
    runRemoteInitializers(this);
    ctx.typert.register({
      package: "dsh-novel-idole",
      face: "host",
      schemas: [],
      model: { services: [], events: [], objects: [] },
      invocations: DESCRIPTORS,
    });
  }

  agent(id) {
    const agent = this.ctx.agents.get(SessionId(id));
    if (!agent) fail("会话尚未加载或已关闭，请重新打开会话后重试。");
    return agent;
  }

  async dirFor(id) {
    const agent = this.agent(id);
    const dir = await this.ctx.workingDirectory.ensure(agent);
    if (!dir) fail("拿不到当前工作区。");
    await fs.mkdir(path.join(dir, ".dsh-novel-idole"), { recursive: true }).catch(() => undefined);
    return dir;
  }

  async service(id) {
    const dir = await this.dirFor(id);
    // Opening one tab requests several lists at once. Share only the
    // in-flight initialization for this directory, never an agent or result.
    if (!this.initializing.has(dir)) {
      const pending = new IdoleStore(dir).init().finally(() => this.initializing.delete(dir));
      this.initializing.set(dir, pending);
    }
    const store = await this.initializing.get(dir);
    return new IdoleService({ store, ctx: this.ctx, agent: this.agent(id), sessionId: id });
  }

  async status(id) {
    const service = await this.service(id);
    return service.status();
  }

  async listProjects(id) {
    const service = await this.service(id);
    return service.listProjects();
  }

  async createProject(id, options = {}) {
    const service = await this.service(id);
    return service.createProject(options);
  }

  async updateProject(id, options = {}) {
    const service = await this.service(id);
    return service.updateProject(options);
  }

  async deleteProject(id, options = {}) {
    const service = await this.service(id);
    return service.deleteProject(options);
  }

  async listSubjects(id, options = {}) {
    const service = await this.service(id);
    return service.listSubjects(options);
  }

  async saveSubject(id, options = {}) {
    const service = await this.service(id);
    return service.saveSubject(options);
  }

  async deleteSubject(id, options = {}) {
    const service = await this.service(id);
    return service.deleteSubject(options);
  }

  async listCps(id, options = {}) {
    const service = await this.service(id);
    return service.listCps(options);
  }

  async saveCp(id, options = {}) {
    const service = await this.service(id);
    return service.saveCp(options);
  }

  async deleteCp(id, options = {}) {
    const service = await this.service(id);
    return service.deleteCp(options);
  }

  async browserLogin(id, options = {}) {
    const service = await this.service(id);
    return service.browserLogin(options);
  }

  async browserStatus(id) {
    const service = await this.service(id);
    return service.browserStatus();
  }

  async browserStop(id) {
    const service = await this.service(id);
    return service.browserStop();
  }

  async collect(id, options = {}) {
    const service = await this.service(id);
    return service.collect(options);
  }

  async startCollect(id, options = {}) {
    const service = await this.service(id);
    return service.startCollect(options);
  }

  async startCollectBatch(id, options = {}) {
    const service = await this.service(id);
    return service.startCollectBatch(options);
  }

  async startWatchlistCheck(id, options = {}) {
    const service = await this.service(id);
    return service.startWatchlistCheck(options);
  }

  async collectBatch(id, options = {}) {
    const service = await this.service(id);
    return service.collectBatch(options);
  }

  async listJobs(id, options = {}) {
    const service = await this.service(id);
    return service.listJobs(options);
  }

  async jobStatus(id, options = {}) {
    const service = await this.service(id);
    return service.jobStatus(options);
  }

  async cancelJob(id, options = {}) {
    const service = await this.service(id);
    return service.cancelJob(options);
  }

  async listAssets(id, options = {}) {
    const service = await this.service(id);
    return service.listAssets(options);
  }

  async listCandidates(id, options = {}) {
    const service = await this.service(id);
    return service.listCandidates(options);
  }

  async reviewCandidates(id, options = {}) {
    const service = await this.service(id);
    return service.reviewCandidates(options);
  }

  async searchIdentities(id, options = {}) {
    const service = await this.service(id);
    return service.searchIdentities(options);
  }

  async confirmIdentity(id, options = {}) {
    const service = await this.service(id);
    return service.confirmIdentity(options);
  }

  async getAsset(id, options = {}) {
    const service = await this.service(id);
    return service.getAsset(options);
  }

  async updateAsset(id, options = {}) {
    const service = await this.service(id);
    return service.updateAsset(options);
  }

  async deleteAsset(id, options = {}) {
    const service = await this.service(id);
    return service.deleteAsset(options);
  }

  async ingestManual(id, options = {}) {
    const service = await this.service(id);
    return service.ingestManual(options);
  }

  async timeline(id, options = {}) {
    const service = await this.service(id);
    return service.timeline(options);
  }

  async saveEvent(id, options = {}) {
    const service = await this.service(id);
    return service.saveEvent(options);
  }

  async deleteEvent(id, options = {}) {
    const service = await this.service(id);
    return service.deleteEvent(options);
  }

  async listClaims(id, options = {}) {
    const service = await this.service(id);
    return service.listClaims(options);
  }

  async saveClaim(id, options = {}) {
    const service = await this.service(id);
    return service.saveClaim(options);
  }

  async reviewClaim(id, options = {}) {
    const service = await this.service(id);
    return service.reviewClaim(options);
  }

  async deleteClaim(id, options = {}) {
    const service = await this.service(id);
    return service.deleteClaim(options);
  }

  async cpProfile(id, options = {}) {
    const service = await this.service(id);
    return service.cpProfile(options);
  }

  async saveCpProfile(id, options = {}) {
    const service = await this.service(id);
    return service.saveCpProfile(options);
  }

  async scanFanworks(id, options = {}) {
    const service = await this.service(id);
    return service.scanFanworks(options);
  }

  async listFanworks(id, options = {}) {
    const service = await this.service(id);
    return service.listFanworks(options);
  }

  async fanworkRadar(id, options = {}) {
    const service = await this.service(id);
    return service.fanworkRadar(options);
  }

  async getRadarAliases(id) {
    const service = await this.service(id);
    return service.getRadarAliases();
  }

  async saveRadarAliases(id, options = {}) {
    const service = await this.service(id);
    return service.saveRadarAliases(options);
  }

  async startSummarize(id, options = {}) {
    const service = await this.service(id);
    return service.startSummarize(options);
  }

  async getSummary(id, options = {}) {
    const service = await this.service(id);
    return service.getSummary(options);
  }

  async listSummaries(id, options = {}) {
    const service = await this.service(id);
    return service.listSummaries(options);
  }

  async applyBriefRadar(id, options = {}) {
    const service = await this.service(id);
    return service.applyBriefRadar(options);
  }

  async setBriefSectionLock(id, options = {}) {
    const service = await this.service(id);
    return service.setBriefSectionLock(options);
  }

  async deleteFanwork(id, options = {}) {
    const service = await this.service(id);
    return service.deleteFanwork(options);
  }

  async listScenes(id, options = {}) {
    return (await this.service(id)).listScenes(options);
  }

  async inspectScene(id, options = {}) {
    return (await this.service(id)).inspectScene(options);
  }

  async saveScene(id, options = {}) {
    return (await this.service(id)).saveScene(options);
  }

  async compareEvidence(id, options = {}) {
    return (await this.service(id)).compareEvidence(options);
  }

  async relinkEvidence(id, options = {}) {
    return (await this.service(id)).relinkEvidence(options);
  }

  async saveEvidence(id, options = {}) {
    return (await this.service(id)).saveEvidence(options);
  }

  async previewBriefUpdate(id, options = {}) {
    return (await this.service(id)).previewBriefUpdate(options);
  }

  async applyBriefUpdate(id, options = {}) {
    return (await this.service(id)).applyBriefUpdate(options);
  }

  async scenePrompt(id, options = {}) {
    return (await this.service(id)).scenePrompt(options);
  }

  async brief(id, options = {}) {
    const service = await this.service(id);
    return service.brief(options);
  }

  async saveBrief(id, options = {}) {
    const service = await this.service(id);
    return service.saveBrief(options);
  }

  async listBriefs(id, options = {}) {
    const service = await this.service(id);
    return service.listBriefs(options);
  }

  async getBrief(id, options = {}) {
    const service = await this.service(id);
    return service.getBrief(options);
  }

  async check(id, options = {}) {
    const service = await this.service(id);
    return service.check(options);
  }

  async export(id, options = {}) {
    const service = await this.service(id);
    return service.export(options);
  }

  async getSettings(id) {
    const service = await this.service(id);
    return service.getSettings();
  }

  async cleanup(id, options = {}) {
    return (await this.service(id)).cleanup(options);
  }

  async rebuildAssetIndex(id, options = {}) {
    return (await this.service(id)).rebuildAssetIndex(options);
  }

  async saveSettings(id, options = {}) {
    const service = await this.service(id);
    return service.saveSettings(options);
  }

  async listSources(id, options = {}) {
    const service = await this.service(id);
    return service.listSources(options);
  }

  async saveSource(id, options = {}) {
    const service = await this.service(id);
    return service.saveSource(options);
  }
}

bindRemoteMethods(
  IdolePanelRemote,
  Object.fromEntries(DESCRIPTORS.map((descriptor) => [descriptor.method, "IdoleResult"])),
  (method, name) => Remote(name),
);

export default IdolePanelRemote;
export { requireText };
