import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { IdoleStore } from "../lib/store.mjs";
import { IdoleService } from "../lib/service.mjs";

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-authoring-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const store = await new IdoleStore(dir).init();
  const service = new IdoleService({ store, fetchImpl: () => assert.fail("offline expected") });
  const { projectId } = await store.createProject({ title: "雾港" });
  const add = async text => (await service.ingestManual({ projectId, text })).assets[0].assetId;
  const a = await add("车票夹在蓝伞里");
  const b = await add("钟楼的暗号是紫罗兰");
  const person = async name => (await store.saveSubject(projectId, { name })).subjectId;
  const one = await person("林遥"), two = await person("沈川");
  const claim = await store.saveClaim(projectId, { statement: "两人都去过钟楼", subjectId: one, evidence: [a,b], review: "confirmed" });
  const args = { projectId, claimId: claim.claimId };
  const pin = brief => ({ projectId, briefId: brief.briefId, expectedRevision: brief.revision });
  const choose = (preview, role = "replace") => ({ token: preview.token, choices: Object.fromEntries(preview.changes.map(row => [row.id, row.locked ? "keep" : role])) });
  return { service, store, dir, add, projectId, a, b, one, two, claim, args, pin, choose };
}

test("scene survives a new store, defaults to unknown and never emits the hidden citation or excerpt", async t => {
  const { service, dir, projectId, a, b, one, two, store } = await fixture(t);
  const input = { projectId, branch: "雨夜", goal: "重逢", chapter: 4, povId: one, assetIds: [b,a],
    links: [{ assetId: a, knows: [{ subjectId: one, from: 1 }] }, { assetId: b, knows: [{ subjectId: two, from: 5 }] }] };
  const {scene} = await service.saveScene(input);
  const reopened = new IdoleService({ store: await new IdoleStore(dir).init() });
  const list = await reopened.listScenes({projectId});
  assert.deepEqual(list.scenes, [scene]);
  assert.doesNotMatch(JSON.stringify(scene), /紫罗兰|车票/);
  const edit = { ...input, links: scene.links, sceneId: scene.sceneId, expectedRevision: 1 };
  const {prompt, hidden} = await reopened.scenePrompt(edit);
  assert.equal(hidden, 1);
  assert.match(prompt, /林遥/);
  assert.match(prompt, /车票/);
  assert(!prompt.includes(b) && !prompt.includes("紫罗兰"));
  await assert.rejects(reopened.scenePrompt({...edit,povId:two}), /不知情/);
  const other = await reopened.scenePrompt({...edit,povId:two,chapter:5});
  assert(!other.prompt.includes(a) && other.prompt.includes("紫罗兰"));
  const foreign = await store.createProject({title:"外部"});
  await assert.rejects(service.saveScene({...edit, projectId:foreign.projectId}), /不属于/);
  await assert.rejects(service.saveScene({...input, povId:"s_foreign"}), /角色/);
  await service.saveScene(edit);
  await assert.rejects(reopened.saveScene(edit), /重新打开/);
});

test("asset edits require the exact inspected version, deletion cannot be bypassed", async t => {
  const { service, store, projectId, a } = await fixture(t);
  const input = { projectId, goal:"找车票", assetIds:[a] };
  const {scene} = await service.saveScene(input);
  const edit = { ...input, sceneId:scene.sceneId, expectedRevision:1 };
  await store.updateAsset(projectId,a,{excerpt:"改为船票"});
  await assert.rejects(service.scenePrompt(edit),/版本/);
  await assert.rejects(service.saveScene(edit),/版本/);
  const { sources:[row] } = await service.inspectScene(edit);
  assert(row.changed && row.quote.includes("船票"));
  const links = [{assetId:a,version:row.version,reviewedVersion:row.version}];
  await service.saveScene({...edit,links});
  await store.deleteAsset(projectId,a);
  await assert.rejects(service.scenePrompt({...edit,links,expectedRevision:2}),/失效/);
});

test("opposed evidence stays in the dossier, named branch only adopts explicitly chosen evidence", async t => {
  const { service, store, args, projectId, a, b, pin } = await fixture(t);
  const {rows,token} = await service.compareEvidence(args);
  assert.equal(rows.length,2);
  const choice = { ...args, token, branch:"平行线", statement:"只有林遥到过灯塔", expectedRevision:0,
    choices:[{assetId:a,role:"use",kind:"interview"},{assetId:b,role:"oppose",kind:"fan"}] };
  await service.saveEvidence(choice);
  await assert.rejects(service.saveEvidence(choice), /重新对照/);
  const compare = await service.compareEvidence(args);
  assert.equal(compare.versions[0].choices.find(c=>c.assetId===b).role,"oppose");
  const {brief} = await service.brief({projectId,branch:"平行线"});
  const body = brief.sections.find(s=>s.id==="claims").body;
  assert(body.includes("同人") && body.includes("灯塔") && body.includes(a) && !body.includes(b));
  const other = (await service.brief({projectId,branch:"另一条线"})).brief;
  assert(other.markdown.includes("钟楼") && !other.markdown.includes("灯塔"));
  const file = (await service.export({...pin(brief),format:"json"})).path;
  const json = JSON.parse(await fs.readFile(file,"utf8"));
  assert(json.brief.markdown.includes("灯塔") && !json.brief.baseline);
  await store.updateAsset(projectId,b,{excerpt:"已改写"});
  await assert.rejects(service.saveEvidence({...choice,expectedRevision:1}), /重新对照/);
  const changes = await service.previewBriefUpdate(pin(brief));
  const changed = changes.changes.find(s=>s.id==="claims");
  assert(changed.conflicts.length && !changed.after.includes("灯塔"));
});

test("incremental review preserves manual edits, locks, selected CP and rejects stale previews", async t => {
  const {service,store,projectId,one,two,pin,choose,add} = await fixture(t);
  await store.saveCp(projectId,{name:"海面",members:[one,two]});
  const cp = await store.saveCp(projectId,{name:"月台",members:[two,one]});
  const {brief} = await service.brief({projectId,cpId:cp.cpId});
  const {brief:edited} = await service.saveBrief({...pin(brief),sections:brief.sections.map(s=>s.id==="overview"?{...s,body:"手写开场",edited:true}:s)});
  const {brief:locked} = await service.setBriefSectionLock({...pin(edited),sectionId:"overview",locked:true});
  assert.deepEqual((await service.previewBriefUpdate(pin(locked))).changes,[]);
  const id = await add("新证据");
  const p = await service.previewBriefUpdate(pin(locked));
  assert(p.changes.find(s=>s.id==="overview").locked);
  await store.saveClaim(projectId,{statement:"从月台出发",evidence:[id],review:"confirmed"});
  await assert.rejects(service.applyBriefUpdate({...pin(locked),...choose(p)}),/来源已变化/);
  const fresh = await service.previewBriefUpdate(pin(locked));
  assert(fresh.changes.find(s=>s.id==="claims").added.some(row=>row.assetId===id));
  await assert.rejects(service.applyBriefUpdate({...pin(locked), token:fresh.token}),/逐节/);
  const options = {...pin(locked),...choose(fresh)};
  await assert.rejects(service.applyBriefUpdate({...options,choices:{...options.choices,overview:"replace"}}),/锁定/);
  const {brief:next} = await service.applyBriefUpdate(options);
  assert.equal(next.cpId,cp.cpId);
  assert.deepEqual(next.sections[0],locked.sections[0]);
  assert(next.markdown.includes("从月台出发"));
  await assert.rejects(service.applyBriefUpdate(options),/版本/);
  assert.deepEqual((await service.previewBriefUpdate(pin(next))).changes,[]);
});

test("missing evidence blocks keep, allows replacing the affected sections and keeps other edits", async t => {
  const { service, store, projectId, b, pin, choose } = await fixture(t);
  const {brief} = await service.brief({projectId});
  await store.deleteAsset(projectId,b);
  const preview = await service.previewBriefUpdate(pin(brief));
  assert(preview.changes.find(row=>row.id==="claims").invalid.some(ref=>ref.assetId===b));
  await assert.rejects(service.applyBriefUpdate({...pin(brief),...choose(preview,"keep")}),/失效/);
  const options = choose(preview);
  options.choices.overview = "keep";
  const updated = (await service.applyBriefUpdate({...pin(brief),...options})).brief;
  assert.equal(updated.sections[0].body,brief.sections[0].body);
  assert(!updated.markdown.includes("两人都去过钟楼"));
  assert(!JSON.stringify(updated.citations).includes(b));
});

test("relinking repairs a stale claim only with the latest review token and forces a fresh review", async t => {
  const {store,service,args,projectId,a,b,add} = await fixture(t);
  const old = await service.compareEvidence(args);
  const c = await add("书店的线索");
  await store.deleteAsset(projectId,b);
  await assert.rejects(service.relinkEvidence({...args,token:old.token,evidence:[a,c]}),/重新对照/);
  const fresh = await service.compareEvidence(args);
  assert(fresh.rows.find(row=>row.assetId===b).unavailable);
  await assert.rejects(service.relinkEvidence({...args,token:fresh.token,evidence:[a,b]}),/失效/);
  const {claim} = await service.relinkEvidence({...args,token:fresh.token,evidence:[a,c]});
  assert.equal(claim.review,"pending");
  assert.equal(claim.stale,false);
  assert.deepEqual(claim.evidence,[a,c]);
  assert(!(await service.brief({projectId})).markdown.includes(claim.statement));
  await service.reviewClaim({...args,review:"confirmed"});
  assert((await service.brief({projectId})).markdown.includes(claim.statement));
});

test("marking a promoted candidate risky invalidates its old brief and blocks keeping the citation",async t=>{
  const {store,service,projectId,pin,choose} = await fixture(t);
  const candidate = (await store.putCandidates(projectId,[{kind:"asset",payload:{url:"https://example.test/scene",text:"蓝色的缎带"}}])).added[0];
  const review = action => store.reviewCandidate(projectId,candidate.candidateId,action);
  const {promotedTo} = await review("promote");
  await store.saveClaim(projectId,{statement:"缎带是蓝色的",evidence:[promotedTo],review:"confirmed"});
  const {brief} = await service.brief({projectId});
  assert(brief.markdown.includes("缎带"));
  await review("mark-risk");
  const file = await service.export({...pin(brief),format:"json"});
  assert(file.warning);
  const doc=JSON.parse(await fs.readFile(file.path,"utf8"));
  assert(!doc.brief && !doc.assets.some(item=>item.assetId===promotedTo));
  const preview = await service.previewBriefUpdate(pin(brief));
  assert(preview.changes.find(s=>s.id==="claims").invalid.some(item=>item.assetId===promotedTo));
  await assert.rejects(service.applyBriefUpdate({...pin(brief),...choose(preview,"keep")}), /失效/);
  assert(!(await service.applyBriefUpdate({...pin(brief),...choose(preview)})).brief.markdown.includes("缎带"));
});

test("unrelated branch versions and abandoned previews do not modify the original or named brief",async t=>{
  const {service,args,projectId,pin,a,b,store} = await fixture(t);
  const {brief} = await service.brief({projectId,branch:"东站"});
  const {token} = await service.compareEvidence(args);
  const decision={...args, token, expectedRevision:0, statement:"西站告别", branch:"西站",
    choices:[{assetId:a,role:"defer",kind:"official"},{assetId:b,role:"use",kind:"fiction"}]};
  await service.saveEvidence(decision);
  assert.equal((await service.previewBriefUpdate(pin(brief))).outdated,false);
  await service.saveEvidence({...decision,branch:"东站",statement:"东站告别"});
  assert((await service.previewBriefUpdate(pin(brief))).outdated);
  assert.deepEqual((await service.getBrief(pin(brief))).brief,brief);
  const other = await store.createProject({title:"另一项目"});
  await assert.rejects(service.compareEvidence({...args,projectId:other.projectId}));
  await assert.rejects(service.previewBriefUpdate({...pin(brief),projectId:other.projectId}));
  await assert.rejects(service.saveEvidence({...decision,projectId:other.projectId}));
});

test("damaged author archives are not silently replaced",async t=>{
  const {service,projectId,store,a} = await fixture(t);
  const file = store.projectFile(projectId,"scenes.json");
  const damaged = JSON.stringify({projectId:"p_other",version:1,items:[]});
  await fs.writeFile(file,damaged,"utf8");
  await assert.rejects(service.saveScene({projectId,goal:"不写坏档案",assetIds:[a]}),/未覆盖/);
  assert.equal(await fs.readFile(file,"utf8"),damaged);
});
