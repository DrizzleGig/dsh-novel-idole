import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { setTimeout as wait } from "node:timers/promises";
import { IdoleStore } from "../lib/store.mjs";
import { IdoleService } from "../lib/service.mjs";
import { hasJob } from "../lib/job-runner.mjs";

function deferred() {
  let resolve;
  const promise = new Promise(done => { resolve = done; });
  return { promise, resolve };
}

async function fixture(t) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "idole-033-"));
  t.after(() => fs.rm(dir, { recursive: true, force: true, maxRetries: 3 }));
  const store = await new IdoleStore(dir).init();
  const service = new IdoleService({store, fetchImpl: async () => assert.fail("unexpected call")});
  service.browser = { status: async () => ({running:false}) };
  const { projectId } = await store.createProject({title: "Review"});
  const add = async (text, fields = {}) => (await service.ingestManual({projectId, text, ...fields})).assets[0];
  const save = async fields => (await service.saveBrief({projectId, ...fields})).brief;
  const read = async (format, extra = {}) => fs.readFile((await service.export({projectId, format, ...extra})).path, "utf8");
  const file = rel => store.projectFile(projectId, rel);
  const finish = async ({jobId}) => {
    assert.ok(jobId);
    const until = Date.now() + 30000;
    while (hasJob(dir, jobId) && Date.now() < until) await wait(15);
    assert(!hasJob(dir,jobId));
    return store.getJob(jobId);
  };
  async function mockSummary(opts = {}) {
    const keyRef = "IDOLE_TEST_LOCAL_033";
    process.env[keyRef] = "mock-only";
    t.after(() => { delete process.env[keyRef]; });
    await store.saveSettings({summarizer:{enabled:true,endpoint:"https://mock.invalid",model:"mock",keyRef,...opts}});
    const sent = [];
    service.fetchImpl = async (_, init) => {
      const items = JSON.parse(JSON.parse(init.body).messages.at(-1).content).items;
      sent.push(items);
      const content = JSON.stringify({items:items.map(x => ({sourceToken:x.sourceToken,summary:"ok"}))});
      return Response.json({choices:[{message:{content}}]});
    };
    return sent;
  }
  return {dir, store, service, projectId, add, save, read, file, finish, mockSummary};
}

test("radar preserves legacy Markdown and updates require exact revision", async t => {
  const {service, projectId, save, read} = await fixture(t);
  const {briefId} = await save({markdown:"Original manuscript"});
  await assert.rejects(save({briefId,markdown:"stale"}), {code:"conflict"});
  const {brief} = await service.applyBriefRadar({projectId, briefId, expectedRevision:1});
  assert.match(brief.markdown,/Original manuscript/);
  assert.match(brief.markdown,/同人雷达快照/);
  await assert.rejects(read("markdown",{briefId,expectedRevision:1}),{code:"conflict"});
  const other = await save({markdown:"Different"});
  assert.match(await read("markdown",{briefId,expectedRevision:2}),/Original manuscript/);
  assert.notEqual(other.briefId,briefId);
});

test("limits reject the whole edit or import and preserve the last good version", async t => {
  const {save, store, projectId, add} = await fixture(t);
  const original = await save({markdown:"KEEP"});
  for (const fields of [
    {markdown:"x".repeat(80001)},
    {sections:Array.from({length:21},()=>({body:"x"}))},
    {sections:[{body:"a".repeat(41000)},{body:"b".repeat(41000)}]},
  ]) await assert.rejects(save({briefId:original.briefId,expectedRevision:1,...fields}),{code:"limit-exceeded"});
  assert.deepEqual(await store.getBrief(projectId,original.briefId),original);
  await assert.rejects(add("文".repeat(4001)),{code:"limit-exceeded"});
  assert.equal((await store.listAssets(projectId)).length,0);
});

test("citations in Markdown, locked sections and local notes have a single policy", async t => {
  const {save, add} = await fixture(t);
  await assert.rejects(save({markdown:"[[cite:a_invalid]]"}),{code:"brief-citation-invalid"});
  const a = await add("one"), b = await add("two");
  const brief = await save({sections:[{id:"x",locked:true,body:"[[cite:"+a.assetId+"]]"}]});
  assert.match(brief.markdown,new RegExp(a.assetId));
  await assert.rejects(save({briefId:brief.briefId,expectedRevision:1,sections:[{...brief.sections[0],citations:[{assetId:b.assetId}]}]}),{code:"conflict"});
});

test("purge invalidates exports, candidate copies and the final month segment", async t => {
  const {store,service,projectId,read,file} = await fixture(t);
  const marker = "PURGE_MARKER";
  const {candidateId} = (await store.putCandidates(projectId,[{payload:{url:"https://example.test/source",text:marker,publishedAt:"2026-01-01"}}])).added[0];
  const {promotedTo:assetId} = await store.reviewCandidate(projectId,candidateId,"promote");
  const {brief} = await service.brief({projectId});
  assert.match(brief.markdown,/PURGE_MARKER/);
  await service.deleteAsset({projectId,assetId,purge:true});
  for (const format of ["markdown","json"]) assert.doesNotMatch(await read(format),/PURGE_MARKER/);
  assert.match((await store.getBrief(projectId,brief.briefId)).markdown,/PURGE_MARKER/);
  assert.deepEqual(await fs.readdir(file("assets/index")),[]);
  assert.doesNotMatch(JSON.stringify(await store.listCandidates(projectId)),/PURGE_MARKER/);
  await assert.rejects(store.reviewCandidate(projectId,candidateId,"promote"));
});

test("only reviewed claims with live evidence are shared, edited claims need review", async t => {
  const {service,store,projectId,read,add} = await fixture(t);
  const a = await add("one"), b = await add("two");
  const {claim} = await service.saveClaim({projectId,status:"fact",statement:"NO_PROOF"});
  assert.doesNotMatch(await read("fanfic"),/NO_PROOF/);
  const other = await store.createProject({title:"B"});
  await assert.rejects(service.saveClaim({projectId:other.projectId,statement:"wrong",evidence:[a.assetId]}));
  await assert.rejects(service.saveEvent({projectId:other.projectId,title:"wrong",evidence:[a.assetId]}));
  const opts={projectId,claimId:claim.claimId};
  await service.saveClaim({...opts,evidence:[a.assetId]});
  await service.reviewClaim({...opts,review:"confirmed"});
  const edit=await service.saveClaim({...opts,statement:"REVISED"});
  assert.equal(edit.claim.review,"pending");
  await service.deleteAsset({projectId,assetId:a.assetId});
  await service.saveClaim({...opts,evidence:[b.assetId]});
  const fixed=await service.reviewClaim({...opts,review:"confirmed"});
  assert.equal(fixed.claim.stale,false);
  await service.brief({projectId});
  assert.match(await read("fanfic"),/REVISED/);
  await service.reviewClaim({...opts,review:"rejected"});
  await service.deleteClaim(opts);
  assert.doesNotMatch(await read("markdown"),/REVISED/);
});

test("missing segments reject export and new writes until backed up and rebuilt", async t => {
  const {service,projectId,add,read,file,store}=await fixture(t);
  const old=await add("OLD");
  const [segment]=await fs.readdir(file("assets/index"));
  await fs.rm(file("assets/index/"+segment));
  assert.match((await service.status()).indexError,/素材索引/);
  await assert.rejects(read("json"));
  await assert.rejects(add("NEW"));
  const result=await service.rebuildAssetIndex({projectId,confirm:true});
  assert.ok((await fs.stat(result.backup)).isDirectory());
  assert.equal((await store.listAssets(projectId))[0].assetId,old.assetId);
});

test("a failed index commit cannot split item detail and exported excerpt",async t=>{
  const {store,projectId,read,add}=await fixture(t);
  const {assetId}=await add("before");
  const save=store.writeJsonUnlocked.bind(store);
  let once=true;
  store.writeJsonUnlocked=async (file,data,...args)=>{
    if(once && /[/\\]assets[/\\]index[/\\]/.test(file)){
      once=false;
      throw Object.assign(Error("mock full disk"),{code:"ENOSPC"});
    }
    return save(file,data,...args);
  };
  await assert.rejects(store.updateAsset(projectId,assetId,{excerpt:"after"}),{code:"ENOSPC"});
  const detail=await store.getAsset(projectId,assetId);
  assert.equal(detail.excerpt,"before");
  assert.equal(JSON.parse(await read("kit")).sources[0].excerpt,detail.excerpt);
});


test("restoring a transaction after restart is idempotent for a new store",async t=>{
  const {store,projectId,file,dir,add}=await fixture(t);
  const a=await add("RECOVER");
  const item="assets/items/"+a.assetId+".json";
  const files=[[item,await fs.readFile(file(item),"base64")],["assets/items/a_partial.json",null]];
  await fs.writeFile(file("assets/rollback.json"), JSON.stringify({projectId,files}));
  await fs.writeFile(file(item),"{");
  await fs.writeFile(file("assets/items/a_partial.json"),"{}");
  const restarted=await new IdoleStore(dir).init();
  assert.equal((await restarted.getAsset(projectId,a.assetId)).text,"RECOVER");
  await assert.rejects(fs.stat(file("assets/rollback.json")),{code:"ENOENT"});
  await assert.rejects(fs.stat(file("assets/items/a_partial.json")),{code:"ENOENT"});
  assert.deepEqual(await store.listAssets(projectId),await restarted.listAssets(projectId));
});

test("deleted project is not recreated by a paused writer",async t=>{
  const {store,service,projectId,file}=await fixture(t);
  const dir=store.projectDir(projectId);
  const ready=deferred(),resume=deferred();
  const write=store.writeJsonUnlocked.bind(store);
  store.writeJsonUnlocked=async (target,...args)=>{
    if(target===file("subjects.json")){ready.resolve();await resume.promise;}
    return write(target,...args);
  };
  const pending=service.saveSubject({projectId,name:"paused"});
  await ready.promise;
  const deletion=service.deleteProject({projectId});
  await wait(50);
  resume.resolve();
  const [result]=await Promise.allSettled([pending]);
  await deletion;
  if(result.status==="rejected") assert.match(result.reason.message,/项目/);
  assert.equal(await store.getProject(projectId),null);
  await assert.rejects(fs.stat(dir),{code:"ENOENT"});
});

test("old brief omitted until the author explicitly rechecks sources",async t=>{
  const {projectId,save,service,add,read}=await fixture(t);
  const {briefId}=await save({markdown:"MANUAL_DRAFT"});
  await add("More");
  const before=await service.export({projectId,format:"json",briefId,expectedRevision:1});
  assert.match(before.warning,/省略/);
  assert.doesNotMatch(await fs.readFile(before.path,"utf8"),/MANUAL_DRAFT/);
  await save({briefId,markdown:"MANUAL_DRAFT",expectedRevision:1});
  assert.doesNotMatch(await read("markdown"),/MANUAL_DRAFT/);
  await save({briefId,markdown:"MANUAL_DRAFT",expectedRevision:2,confirmSources:true});
  assert.match(await read("markdown"),/MANUAL_DRAFT/);
});

test("web links require review and do not bypass existing pending or flagged candidates",async t=>{
  const {projectId,service,store,read}=await fixture(t);
  const urls=["https://example.test/ok","https://example.test/flag"];
  service.browser.capture=async url=>({url,title:"Test",text:url===urls[0]?"WAITING_WEB":"家庭住址（模拟字段名）"});
  await service.collect({projectId,platform:"web",kind:"url",target:urls[0]});
  const result=await service.ingestManual({projectId,urls});
  assert.equal(result.assets.length,0);
  assert.equal(result.duplicates[0].status,"pending");
  assert.equal(result.candidates[0].status,"risk");
  assert.equal((await store.listCandidates(projectId)).length,2);
  assert.doesNotMatch(await read("markdown"),/WAITING_WEB|家庭住址/);
});

test("flagged candidate cannot be promoted, legacy risk blocks all summary reference types",async t=>{
  const {projectId,service,store,mockSummary}=await fixture(t);
  const sent=await mockSummary();
  for(const kind of ["asset","fanwork"]){
    const payload={title:"Marked",text:"Marked",url:"https://example.test/"+kind};
    const {candidateId}= (await store.putCandidates(projectId,[{kind,payload}])).added[0];
    const act=action=>store.reviewCandidate(projectId,candidateId,action);
    await act("mark-risk");
    await assert.rejects(act("promote"));
    await act("clear-risk");
    const {promotedTo}=await act("promote");
    const sourceRefs=[{kind,id:promotedTo},{kind:"candidate",id:candidateId}];
    const preview=await service.startSummarize({projectId,sourceRefs,previewOnly:true});
    assert.equal(preview.status,"preview");
    const candidate=await store.getCandidate(projectId,candidateId);
    await store.writeCandidate(projectId,{...candidate,riskFlags:["user-flagged"]});
    const result=await service.startSummarize({projectId,sourceRefs});
    assert.equal(result.jobId,"");
  }
  assert.deepEqual(sent,[]);
});

test("preview and outgoing summary prefer edited excerpts and reject replaced previews",async t=>{
  const {projectId,service,store,add,mockSummary,finish}=await fixture(t);
  const sent=await mockSummary();
  const {assetId}=await add("PRIVATE_ORIGINAL");
  const options={projectId,sourceRefs:[{kind:"asset",id:assetId}]};
  const preview=()=>service.startSummarize({...options,previewOnly:true});
  const stale=await preview();
  await store.updateAsset(projectId,assetId,{excerpt:"SHARE_THIS"});
  await assert.rejects(service.startSummarize({...options,digest:stale.digest}),{code:"conflict"});
  const current=await preview();
  assert.equal(sent.length,0);
  assert.equal(current.preview[0].text,"SHARE_THIS");
  await finish(await service.startSummarize({...options,digest:current.digest}));
  assert.equal(sent[0][0].text,"SHARE_THIS");
  assert.doesNotMatch(JSON.stringify(sent),/PRIVATE_ORIGINAL/);
});

test("a deleted source cannot be sent in a later batch",async t=>{
  const {projectId,service,add,mockSummary,finish}=await fixture(t);
  const sent=await mockSummary({mapBatch:1});
  const a=await add("ONE"), b=await add("TWO");
  const start=deferred(), resume=deferred();
  const send=service.fetchImpl;
  service.fetchImpl=async(...args)=>{start.resolve();await resume.promise;return send(...args);};
  const job=await service.startSummarize({projectId,sourceRefs:[a,b].map(item=>({kind:"asset",id:item.assetId}))});
  await start.promise;
  try { await service.deleteAsset({projectId,assetId:b.assetId,purge:true}); }
  finally { resume.resolve(); }
  const result=await finish(job);
  assert.equal(result.status,"partial");
  assert.equal(sent.length,1);
  assert.doesNotMatch(JSON.stringify(sent),/TWO/);
  assert.deepEqual(result.counts,{requested:2,skipped:1,sent:1,succeeded:1});
});

test("summary budget truncation is visible in job and saved detail",async t=>{
  const {store,projectId,service,add,mockSummary,finish}=await fixture(t);
  const sent=await mockSummary({maxItems:1});
  const a=await add("first"),b=await add("second");
  const job=await finish(await service.startSummarize({projectId,sourceRefs:[a,b].map(item=>({kind:"asset",id:item.assetId}))}));
  const detail=await store.getSummary(projectId,job.summaryId);
  assert.equal(sent.length,1);
  assert.equal(job.status,"partial");
  assert.equal(detail.status,"degraded");
  assert.deepEqual(job.counts,{requested:2,skipped:1,sent:1,succeeded:1});
  assert.deepEqual(detail.counts,job.counts);
  assert.equal(detail.sourceRefs.length,2);
});

test("watchlist keeps the old boundary until limit overflow is drained",async t=>{
  const {store,projectId,service,finish}=await fixture(t);
  await store.saveSettings({limits:{maxAssetsPerRun:1}});
  const {sourceId}=await store.saveSource(projectId,{platform:"bilibili",kind:"search",url:"demo"});
  let page=[];
  service.browser={
    navigate:async()=>{},
    fetchJson:async()=>({code:0,data:{result:page.map(i=>({bvid:"BVTEST"+i,title:"demo-"+i,pubdate:1700000000+i}))}}),
  };
  const run=async next=>{
    page=next;
    const job=await finish((await service.startWatchlistCheck({projectId,sourceIds:[sourceId]})).jobs[0]);
    const [source]=await store.listSources(projectId);
    return [job.status,source.cursor.position.publishedAt];
  };
  const [,old]=await run([1]);
  assert.deepEqual(await run([3,2,1]),["window-incomplete",old]);
  const [,latest]=await run([3,2,1]);
  assert(latest>old);
  await run([3,2,1]);
  const seen=(await store.listCandidates(projectId,{all:true})).map(x=>x.payload.platformId);
  assert.deepEqual(seen.sort(),["BVTEST1","BVTEST2","BVTEST3"]);
});

test("queued watchlist work cannot advance an edited source",async t=>{
  const {store,projectId,service,finish}=await fixture(t);
  const {sourceId}=await store.saveSource(projectId,{platform:"bilibili",kind:"search",url:"old"});
  const first=deferred(),resume=deferred();
  const requested=[];
  service.browser={
    navigate:async()=>{},
    capture:async url=>{first.resolve();await resume.promise;return {url,text:"wait"};},
    fetchJson:async url=>{
      const name=new URL(url).searchParams.get("keyword");
      requested.push(name);
      return {code:0,data:{result:[{bvid:"BV"+name,title:name,pubdate:1700000000}]}};
    },
  };
  const blocker=await service.startCollect({projectId,platform:"web",kind:"url",target:"https://example.test/wait"});
  await first.promise;
  const check=async()=> (await service.startWatchlistCheck({projectId,sourceIds:[sourceId]})).jobs[0];
  const queued=await check();
  await store.saveSource(projectId,{sourceId,url:"new"});
  resume.resolve();
  await finish(blocker);
  const stale=await finish(queued);
  const [source]=await store.listSources(projectId);
  assert.notEqual(source.lastRunId,stale.jobId);
  assert(!source.cursor?.position?.publishedAt);
  assert.equal((await finish(await check())).candidateCount,1);
  assert.deepEqual(requested,["new"]);
});

test("synchronous capture shares a serial browser queue",async t=>{
  const {service,projectId}=await fixture(t);
  let inFlight=0,max=0,calls=0;
  service.browser.capture=async url=>{
    inFlight++;max=Math.max(inFlight,max);calls++;
    await wait(50);inFlight--;
    return {url,title:"example",text:"example"};
  };
  await Promise.all([1,2,3].map(i=>service.collect({projectId,platform:"web",kind:"url",target:"https://example.test/"+i})));
  assert.equal(calls,3);
  assert.equal(max,1);
});

test("known profile URL and UID collide and a ninth account fails without a partial save",async t=>{
  const {store,service,projectId}=await fixture(t);
  for(const [platform,url] of [["weibo","https://weibo.com/u/123456"],["bilibili","https://space.bilibili.com/123456"]]){
    await store.saveSubject(projectId,{name:platform,accounts:[{platform,uid:"123456"}]});
    await assert.rejects(store.saveSubject(projectId,{name:"second",accounts:[{platform,url}]}));
  }
  const group=await store.saveSubject(projectId,{name:"many",accounts:Array.from({length:8},(_,i)=>({platform:"weibo",uid:"u"+i}))});
  await assert.rejects(service.confirmIdentity({projectId,subjectId:group.subjectId,platform:"weibo",uid:"u8"}),{code:"limit-exceeded"});
  assert.equal((await store.listSubjects(projectId)).find(x=>x.subjectId===group.subjectId).accounts.length,8);
});

test("retention previews do not mutate, daily opt-in removes only eligible expired data",async t=>{
  const {store,projectId,service,dir}=await fixture(t);
  const policy={logDays:1,cacheDays:1,candidateDays:1};
  await service.saveSettings({retention:policy});
  const old=new Date(Date.now()-31*86400000);
  const files=[store.rel("logs",old.toISOString().slice(0,10)+".jsonl"),store.rel("cache","old.txt")];
  for(const name of files){await fs.writeFile(name,"{}\n");await fs.utimes(name,old,old);}
  const rows=await store.putCandidates(projectId,["pending","risk","discarded","promoted"].map(status=>({
    createdAt:old.toISOString(),payload:{text:status,url:"https://example.test/"+status},
  })));
  const [pending,risk,discarded,promoted]=rows.added;
  await store.writeCandidate(projectId,{...risk,status:"risk",riskFlags:["user-flagged"]});
  await store.writeCandidate(projectId,{...discarded,status:"discarded",reviewedAt:old.toISOString()});
  await store.reviewCandidate(projectId,promoted.candidateId,"promote");
  await new IdoleStore(dir).init();
  const preview=await service.cleanup();
  assert.deepEqual([preview.applied,preview.logs,preview.cache,preview.candidates],[false,1,1,1]);
  for(const name of files) await fs.stat(name);
  assert.equal((await store.listCandidates(projectId)).length,4);
  await service.saveSettings({retention:{...policy,auto:true}});
  const restart=await new IdoleStore(dir).init();
  for(const name of files) await assert.rejects(fs.stat(name),{code:"ENOENT"});
  const keep=(await restart.listCandidates(projectId)).map(c=>c.candidateId);
  assert.deepEqual(keep.sort(),[pending,risk,promoted].map(c=>c.candidateId).sort());
  assert.equal((await service.cleanup()).last.candidates,1);
});

// A small deterministic component harness modeled on test/client.test.mjs.
// The packaged client runs event handlers, with no mounted browser or real remote.
let moduleInfo;
globalThis.window={__ModuleLoader__:{load(info){moduleInfo=info}}};
await import('../client.js');
async function mount({service:s,store:st,projectId:p}, overrides={}) {
 let index=0,Panel,loaded=false;
 const slots=[], effects=[];
 const projects=await st.listProjects();
 const stub={
   status:async()=>({projects,project:projects.find(x=>x.projectId===p)}),
   listBriefs:async(_,o)=>{const result=await s.listBriefs(o);loaded=true;return result},
   getBrief:async(_,o)=>s.getBrief(o),
   ...Object.fromEntries(["listAssets","ingestManual","check","reviewCandidates","listCandidates","listFanworks",
     "startSummarize","jobStatus","listSummaries","export","saveBrief"].map(name=>[name,(_,opts)=>s[name](opts)])),
   ...overrides
 };
 const remote=new Proxy(stub,{get(t,k){return t[k]|| (async()=>({}))}});
 const react={
   createElement:(type,props,...children)=>({type,props,children}),
   useState(initial){const i=index++;if(!(i in slots))slots[i]=typeof initial==='function'?initial():initial;return [slots[i],v=>{slots[i]=typeof v==='function'?v(slots[i]):v}]},
   useMemo(fn){return fn()},useRef(v){return slots[index++]??={current:v}},
   useEffect(fn,deps){const i=index++;if(!slots[i]||!deps||deps.some((x,j)=>x!==slots[i][j]))effects.push(fn);slots[i]=deps}
 };
 const ctx={remote:{$mount:async()=>()=>{}},get:key=>key==='remote.idolePanel'?remote:{register(){}},effect:fn=>fn(),inject:(_,fn)=>fn(ctx),slots:{inject:(_,fn)=>fn(),register({name},body){if(name==='sidebar.right.pane.tab')Panel=body}}};
 await moduleInfo.factory(()=>react).apply(ctx);
 function render(){index=0;const tree=Panel({sessionId:'mock',remote});for(const fn of effects.splice(0))fn();return tree}
 const all=(node,out=[])=>{if(!node||typeof node!=='object')return out;if(!Array.isArray(node))out.push(node);for(const c of Array.isArray(node)?node:node.children||[])all(c,out);if(node.props?.actions)all(node.props.actions,out);return out};
 const find=where=>{const n=all(render()).find(where);assert(n,'missing node: '+where);return n};
 const click=label=>{const button=find(n=>n.children?.[0]===label&&n.props?.onClick);assert(!button.props.disabled,label+' disabled');return button.props.onClick()};
 const field=where=>find(n=>n.type==='textarea'&&where(n.props));
 const type=(where,text)=>field(where).props.onChange({target:{value:text}});
 const switchTo=(pid,target)=>{const n=find(x=>x.type==='select'&&x.props.value===pid);assert(!n.props.disabled);return n.props.onChange({target:{value:target}})};
 const shown=needle=>JSON.stringify(render()).includes(needle);
 render();
 for(let i=0;i<300&&!loaded&&!shown('重建「');i++)await wait(15);
 assert(loaded || shown('重建「'));
 for(let i=0;i<300&&!shown('准备')&&!shown('重建「');i++)await wait(15);
 return {click,find,type,switchTo,shown,render};
}

test("panel clears a pass on edit, shows blockers, and drops late checks and timeouts",async t=>{
  const f=await fixture(t);
  let mode="normal";
  const gate=deferred();
  const ui=await mount(f,{check:async(_,o)=>{
    if(mode==="pause") await gate.promise;
    if(mode==="timeout") throw Error("check timed out");
    return f.service.check(o);
  }});
  await ui.click("准备");
  ui.type(x=>x["aria-label"]==="要检查的文本","示例");
  await ui.click("检查");
  assert(ui.shown("没有 blocker"));
  ui.type(x=>x.value==="示例","家庭住址（模拟字段名）");
  assert(!ui.shown("没有 blocker"));
  await ui.click("检查");
  assert(ui.shown("存在 blocker"));
  assert(!ui.shown("调用失败"));
  mode="pause";
  const checking=ui.click("检查");
  ui.type(x=>x.value.includes("家庭住址"),"改后文本");
  gate.resolve();
  await checking;
  assert(!ui.shown("存在 blocker"));
  mode="timeout";
  await ui.click("检查");
  assert(ui.shown("check timed out"));
  assert(!ui.shown("没有 blocker"));
});

test("panel export requires an explicit choice and pins the displayed revision",async t=>{
  const f=await fixture(t);
  const orig=await f.save({sections:[{id:"x",body:"ORIGINAL_BODY"}]});
  const calls=[];
  const ui=await mount(f,{export:async(_,o)=>{
    const result=await f.service.export(o);
    calls.push({...o,body:await fs.readFile(result.path,"utf8")});
    return result;
  }});
  await ui.click("准备");
  for(let i=0;i<300&&!ui.shown("ORIGINAL_BODY");i++)await wait(10);
  ui.type(x=>x.value==="ORIGINAL_BODY","UNSAVED_BODY");
  await ui.click("导出 Markdown");
  await ui.click("取消导出");
  assert.equal(calls.length,0);
  await f.save({markdown:"NEWER_BRIEF"});
  await ui.click("导出 Markdown");
  await ui.click("导出已保存版本");
  assert.match(calls[0].body,/ORIGINAL_BODY/);
  assert.doesNotMatch(calls[0].body,/UNSAVED_BODY|NEWER_BRIEF/);
  assert(ui.shown("UNSAVED_BODY"));
  await ui.click("导出 Markdown");
  await ui.click("保存并导出");
  assert.match(calls[1].body,/UNSAVED_BODY/);
  assert.deepEqual(calls.map(c=>[c.briefId,c.expectedRevision]),[[orig.briefId,1],[orig.briefId,2]]);
});

test("panel keeps project and list together on load failure",async t=>{
  const f=await fixture(t);
  const b=await f.store.createProject({title:"B"});
  await f.add("FROM_PROJECT_A");
  const ui=await mount(f,{listClaims:async(_,o)=>{
    if(o.projectId!==f.projectId)throw Error("listClaims synthetic timeout");
    return {claims:[]};
  }});
  await ui.click("素材");
  await ui.switchTo(f.projectId,b.projectId);
  assert(ui.find(x=>x.type==="select"&&x.props.value===f.projectId));
  assert(ui.shown("FROM_PROJECT_A"));
  assert(ui.shown("synthetic timeout"));
});

test("panel ignores late details and restores manual notes only to their project",async t=>{
  const f=await fixture(t);
  const b=await f.store.createProject({title:"B"});
  const a=await f.add("FROM_A_DELAYED");
  const gate=deferred();
  const ui=await mount(f,{getAsset:async(_,o)=>{await gate.promise;return f.service.getAsset(o);}});
  await ui.click("采集");
  ui.type(x=>x.placeholder?.includes("采访摘录"),"A_MANUAL_NOTES");
  await ui.click("素材");
  const pending=ui.find(x=>x.props?.key===a.assetId&&x.props.onClick).props.onClick();
  await ui.switchTo(f.projectId,b.projectId);
  gate.resolve();
  await pending;
  assert(!ui.shown("FROM_A_DELAYED"));
  assert(!ui.shown("以此为证据写说法"));
  await ui.click("采集");
  assert(!ui.shown("A_MANUAL_NOTES"));
  await ui.switchTo(b.projectId,f.projectId);
  assert(ui.shown("A_MANUAL_NOTES"));
});

test("panel preserves a rejected long note and only failed URLs after partial import",async t=>{
  const f=await fixture(t);
  f.service.browser.capture=async url=>{
    if(url.endsWith("fail"))throw Error("synthetic capture failed");
    return {url,title:"success",text:"captured"};
  };
  const ui=await mount(f);
  await ui.click("采集");
  const note=x=>x.placeholder?.includes("采访摘录");
  const text="文".repeat(4000)+"重要结尾";
  ui.type(note,text);
  await ui.click("导入");
  assert.equal(ui.find(n=>n.type==="textarea"&&note(n.props)).props.value,text);
  assert(ui.shown("4 字符"));
  ui.type(note,"");
  const bad="https://example.test/fail";
  ui.type(x=>x.value===""&&!x.placeholder,"https://example.test/pass\n"+bad);
  await ui.click("导入");
  assert(ui.find(n=>n.type==="textarea"&&n.props.value===bad));
  assert(ui.shown("synthetic capture failed"));
  assert.equal((await f.store.listCandidates(f.projectId)).length,1);
  assert.equal((await f.store.listAssets(f.projectId)).length,0);
});

test("panel separates clearing risk from promotion and allows declining summary preview",async t=>{
  const f=await fixture(t);
  const sent=await f.mockSummary();
  const row=(await f.store.putCandidates(f.projectId,[{kind:"fanwork",
    payload:{title:"MARKED_WORK",excerpt:"SAMPLE_TEXT",url:"https://archiveofourown.org/works/13"}}])).added[0];
  const ui=await mount(f);
  await ui.click("素材");
  await ui.click("候选 1");
  await ui.click("标风险");
  assert(ui.find(n=>n.children?.[0]==="入库").props.disabled);
  window.confirm=()=>true;
  t.after(()=>{delete window.confirm;});
  await ui.click("解除风险");
  assert.equal((await f.store.getCandidate(f.projectId,row.candidateId)).status,"pending");
  await ui.click("入库");
  await ui.click("同人");
  let preview="";
  window.confirm=message=>{preview=message;return false;};
  await ui.click("摘要");
  assert.match(preview,/mock.invalid/);
  assert.match(preview,/MARKED_WORK/);
  assert.equal(sent.length,0);
  window.confirm=()=>true;
  await ui.click("摘要");
  assert.equal(sent[0][0].title,"MARKED_WORK");
});

test("panel can recover a missing segment on cold start with explicit confirmation",async t=>{
  const f=await fixture(t);
  await f.add("REBUILD_ROW");
  const [name]=await fs.readdir(f.file("assets/index"));
  await fs.rm(f.file("assets/index/"+name));
  const ui=await mount(f,{status:()=>f.service.status(),rebuildAssetIndex:(_,opts)=>f.service.rebuildAssetIndex(opts)});
  window.confirm=()=>true;
  t.after(()=>{delete window.confirm;});
  await ui.click("备份并重建「Review」索引");
  await ui.click("素材");
  assert(ui.shown("REBUILD_ROW"));
  assert(!ui.shown("备份并重建「Review」索引"));
});

test("501 assets retain authors, newest publication and total across panel pages",async t=>{
  const f=await fixture(t);
  const {service,store,projectId,read}=f;
  const items=Array.from({length:501},(_,i)=>({
    url:"https://example.test/"+i,text:"Entry "+i,author:{name:"Artist"},
    publishedAt:i===0?"2026-10-01T00:00:00.000Z":"2026-01-01T00:00:00.000Z",
  }));
  const first=(await store.putAssets(projectId,items.slice(0,1))).added[0];
  await wait(10);
  await store.putAssets(projectId,items.slice(1));
  const page=await service.listAssets({projectId,limit:500});
  const next=await service.listAssets({projectId,limit:500,cursor:page.nextCursor});
  assert.deepEqual([page.assets.length,next.assets.length,page.total],[500,1,501]);
  const {moments}=await service.timeline({projectId});
  assert.equal(moments[0].assetId,first.assetId);
  const kit=JSON.parse(await read("kit"));
  assert.equal(kit.sources.filter(x=>x.author==="Artist").length,501);
  const ui=await mount(f);
  await ui.click("素材");
  assert(ui.shown("素材 501"));
  assert(ui.shown("已加载 500 条"));
  await ui.click("加载更多素材");
  assert(ui.shown("已加载 501 条"));
  assert(ui.shown("素材 501"));
});

test("watchlist continues a known page after overflow before advancing the date",async t=>{
  const {store,projectId,service,finish}=await fixture(t);
  await store.saveSettings({limits:{maxAssetsPerRun:1}});
  const {sourceId}=await store.saveSource(projectId,{platform:"bilibili",kind:"search",url:"pages"});
  const pages=[];
  service.browser={navigate:async()=>{},fetchJson:async url=>{
    const page=Number(new URL(url).searchParams.get("page"));
    pages.push(page);
    return {code:0,data:{numPages:2,result:(page===1?[4,3]:[2]).map(i=>({bvid:"BVTEST"+i,title:"demo-"+i,pubdate:1700000000+i}))}};
  }};
  const run=async()=>finish((await service.startWatchlistCheck({projectId,sourceIds:[sourceId]})).jobs[0]);
  assert.equal((await run()).status,"window-incomplete");
  assert.equal((await run()).status,"window-incomplete");
  const [mid]=await store.listSources(projectId);
  assert(!mid.cursor.position?.publishedAt);
  assert.equal(mid.cursor.resumePage,2);
  assert.equal((await run()).status,"succeeded");
  assert.deepEqual(pages,[1,1,2]);
  assert.equal((await store.listCandidates(projectId)).length,3);
  const [done]=await store.listSources(projectId);
  assert.equal(done.cursor.position.publishedAt,new Date(1700000004000).toISOString());
});

test("flagging an already promoted source stops a queued summary batch",async t=>{
  const {store,projectId,service,add,mockSummary,finish}=await fixture(t);
  const sent=await mockSummary({mapBatch:1});
  const a=await add("ONE");
  const row=(await store.putCandidates(projectId,[{payload:{text:"SECOND",url:"https://example.test/risk"}}])).added[0];
  const {promotedTo}=await store.reviewCandidate(projectId,row.candidateId,"promote");
  const send=service.fetchImpl;
  service.fetchImpl=async (...args)=>{
    if(!sent.length) {
      await store.reviewCandidate(projectId,row.candidateId,"mark-risk");
      await store.updateAsset(projectId,promotedTo,{sourceCandidateId:""});
    }
    return send(...args);
  };
  const result=await finish(await service.startSummarize({projectId,sourceRefs:[a.assetId,promotedTo].map(id=>({kind:"asset",id}))}));
  assert.equal(sent.length,1);
  assert.equal(result.status,"partial");
  assert.equal(result.counts.skipped,1);
  assert.doesNotMatch(JSON.stringify(sent),/SECOND/);
});

test("malformed references and overlong evidence lists never pass via truncation",async t=>{
  const {store,projectId,add,save}=await fixture(t);
  const {assetId}=await add("test");
  await assert.rejects(save({markdown:"[[cite:broken-id]]"}),{code:"brief-citation-invalid"});
  await assert.rejects(save({sections:[{body:"[[cite:"}]}),{code:"brief-citation-invalid"});
  const evidence=[...Array(30).fill(assetId),"a_unknown"];
  await assert.rejects(store.saveClaim(projectId,{statement:"note",evidence}),{code:"limit-exceeded"});
  await assert.rejects(store.saveEvent(projectId,{title:"note",evidence}),{code:"limit-exceeded"});
});

test("a miscounted segment blocks writes and export without touching the original record",async t=>{
  const {store,projectId,add,file,read}=await fixture(t);
  const old=await add("TEST");
  const [name]=await fs.readdir(file("assets/index"));
  const segment=file("assets/index/"+name);
  const data=JSON.parse(await fs.readFile(segment,"utf8"));
  data.assets=[];
  await fs.writeFile(segment,JSON.stringify(data));
  await assert.rejects(read("markdown"),/素材索引/);
  await assert.rejects(store.updateAsset(projectId,old.assetId,{excerpt:"replacement"}),/素材索引/);
  assert.equal((await store.getAsset(projectId,old.assetId)).excerpt,"TEST");
});

test("failed brief and candidate index writes restore the corresponding details",async t=>{
  const {store,projectId,file,save}=await fixture(t);
  const brief=await save({markdown:"PREVIOUS"});
  const [candidate]=(await store.putCandidates(projectId,[{payload:{text:"NOTE",url:"https://example.test/note"}}])).added;
  const write=store.writeJsonUnlocked.bind(store);
  store.writeJsonUnlocked=async (name,...args)=>{
    if([file("briefs/index.json"),file("candidates/index.json")].includes(name)) throw Error("mock index failure");
    return write(name,...args);
  };
  await assert.rejects(save({briefId:brief.briefId,expectedRevision:1,markdown:"OVERWRITE"}),/mock index/);
  assert.deepEqual(await store.getBrief(projectId,brief.briefId),brief);
  assert.equal((await store.listBriefs(projectId))[0].revision,1);
  await assert.rejects(store.reviewCandidate(projectId,candidate.candidateId,"mark-risk"),/mock index/);
  assert.equal((await store.getCandidate(projectId,candidate.candidateId)).status,"pending");
  assert.equal((await store.listCandidates(projectId))[0].status,"pending");
});

test("purging an asset also removes exact duplicate candidate copies, preserving unrelated rows",async t=>{
  const {store,projectId}=await fixture(t);
  const entry={payload:{url:"https://example.test/one",text:"PURGE_DUP"}};
  const original=(await store.putCandidates(projectId,[entry])).added[0];
  const {promotedTo}=await store.reviewCandidate(projectId,original.candidateId,"promote");
  const batch=await store.putCandidates(projectId,[entry,{payload:{url:"https://example.test/other",text:"KEEP"}}]);
  assert.equal(batch.duplicates.length,1);
  await store.deleteAsset(projectId,promotedTo,{purge:true});
  const rows=await store.listCandidates(projectId,{all:true});
  assert.equal(rows.length,1);
  assert.equal(rows[0].payload.text,"KEEP");
  await assert.rejects(store.getCandidate(projectId,batch.duplicates[0].candidateId));
});

test("DSH wrapper: reads project, displays blocker findings, reports transport errors and retries", async t => {
  const f = await fixture(t);
  const wrap = value => ({ ok: true, value });
  let fail = false;
  const ui = await mount(f, {
    status: async () => wrap(await f.service.status()),
    listAssets: async (_, o) => wrap(await f.service.listAssets(o)),
    check: async (_, o) => fail
      ? { ok: false, error: { message: "模拟连接中断" } }
      : wrap(await f.service.check(o)),
  });
  await ui.click("准备");
  ui.type(p => !p.placeholder && p.value === "", "家庭住址（模拟）");
  await ui.click("检查");
  assert(ui.shown("存在 blocker"));
  fail = true;
  await ui.click("检查");
  assert(ui.shown("模拟连接中断"));
  assert(!ui.shown("存在 blocker"));
  fail = false;
  await ui.click("检查");
  assert(ui.shown("存在 blocker"));
});

test("DSH wrapped project creation opens its project and retains the first project's inputs", async t => {
  const f = await fixture(t);
  const ui = await mount(f, {
    status: async () => ({ ok:true, value:await f.service.status() }),
    createProject: async (_, o) => ({ ok:true, value:await f.service.createProject(o) }),
  });
  await ui.click("采集");
  ui.type(p => p.placeholder?.includes("采访摘录"), "只属于 A 的草稿");
  ui.find(n => n.props?.label === "新建项目" && n.props?.onClick).props.onClick();
  ui.find(n => n.props?.placeholder === "例：雾港来信").props.onChange({ target:{ value:"第二份档案" } });
  await ui.find(n => n.type === "form").props.onSubmit({preventDefault() {}});
  const [created] = await f.store.listProjects();
  assert.equal(created.title, "第二份档案");
  assert(ui.find(n => n.type === "select" && n.props.value === created.projectId));
  await ui.click("采集");
  assert(!ui.shown("只属于 A 的草稿"));
  await ui.switchTo(created.projectId, f.projectId);
  assert(ui.shown("只属于 A 的草稿"));
});

test("adding evidence from the library appends once and never erases a claim draft", async t => {
  const f = await fixture(t);
  const a = await f.add("灯光熄灭");
  const b = await f.add("台上只剩一把吉他");
  const ui = await mount(f, {getAsset:async (_, o) => ({ok:true,value:await f.service.getAsset(o)})});
  await ui.click("档案");
  await ui.click("说法");
  ui.type(p => p.value === "", "散场后他们没有离开");
  for (const item of [a,b,a]) {
    await ui.click("素材");
    await ui.find(n => n.props?.key === item.assetId && n.props.onClick).props.onClick();
    await ui.click("以此为证据写说法");
    assert(ui.shown("散场后他们没有离开"));
  }
  assert.equal(ui.find(n => n.props?.["aria-label"] === "证据 ID（逗号分隔）").props.value, a.assetId + "," + b.assetId);
});

test("CP profile edits are controlled, scoped to one pair, and can clear saved text", async t => {
  const f = await fixture(t);
  const save = name => f.store.saveCp(f.projectId, {name,direction:"BA",dynamics:name,warnings:"旧雷点",tropes:["旧标签"]});
  const a = await save("初见"), b = await save("重逢");
  const ui = await mount(f, {
    listCps: (_,o) => f.service.listCps(o),
    saveCpProfile: async (_,o) => ({ok:true,value:await f.service.saveCpProfile(o)}),
  });
  await ui.click("档案");
  await ui.click("CP 档案");
  const change = (from,value) => ui.find(n => n.props?.value === from && n.props.onChange).props.onChange({target:{value}});
  change("初见","编辑中");
  change(a.cpId,b.cpId);
  assert(!ui.shown("编辑中"));
  change("BA","双向");
  change("旧雷点","");
  change("旧标签","");
  await ui.click("保存 CP 档案");
  const [left,right] = await f.store.listCps(f.projectId);
  assert.deepEqual([left.dynamics,left.direction,right.dynamics,right.direction,right.warnings,right.tropes],["初见","BA","重逢","双向","",[]]);
  change(b.cpId,a.cpId);
  assert(ui.shown("编辑中"));
});

test("scene preview respects selection order, project boundaries, risk and current source state", async t => {
  const f = await fixture(t);
  const a = await f.add("灯光熄灭",{url:"https://example.test/post?token=hidden"});
  const b = await f.add("吉他靠在墙边");
  await f.add("未选择的笔记");
  const preview = (assetIds, goal = "重逢") => f.service.scenePrompt({projectId:f.projectId,goal,assetIds});
  const {prompt} = await preview([b.assetId,a.assetId]);
  assert(prompt.includes(b.assetId) && prompt.includes(a.assetId));
  assert(prompt.indexOf("吉他") < prompt.indexOf("灯光"));
  assert.doesNotMatch(prompt, /未选择的笔记|hidden|manual:\/\//);
  assert.match(prompt, /虚构/);
  assert.equal((await f.store.listBriefs(f.projectId)).length,0);
  await assert.rejects(preview([]),/1 到 6/);
  await assert.rejects(preview(Array.from({length:7},(_,i)=>"a_"+i)),/1 到 6/);
  await assert.rejects(preview([a.assetId],"模拟家庭住址"),/边界/);
  const other = await f.store.createProject({title:"另一个项目"});
  await assert.rejects(f.service.scenePrompt({projectId:other.projectId,goal:"重逢",assetIds:[a.assetId]}));
  await f.service.deleteAsset({projectId:f.projectId,assetId:b.assetId});
  await assert.rejects(preview([b.assetId]));
  const row = (await f.store.putCandidates(f.projectId,[{kind:"asset",payload:{url:"https://example.test/live",text:"返场"}}])).added[0];
  const review = action => f.store.reviewCandidate(f.projectId,row.candidateId,action);
  const {promotedTo} = await review("promote");
  assert.match((await preview([promotedTo])).prompt,/返场/);
  await review("mark-risk");
  await assert.rejects(preview([promotedTo]),/风险/);
});

test("collection uses only the active platform target and opens the candidate queue", async t => {
  const f = await fixture(t);
  const calls = [];
  const ui = await mount(f, {
    startCollect: async (_,options) => {
      calls.push(options);
      return {ok:true,value:{jobId:"demo"}};
    },
    jobStatus: async () => ({ok:true,value:{job:{jobId:"demo",status:"succeeded",candidateCount:1}}}),
    listCandidates: async () => ({ok:true,value:{pending:1,candidates:[
      {candidateId:"demo",status:"pending",payload:{title:"待审视频"}},
    ]}}),
  });
  await ui.click("采集");
  await ui.click("微博");
  const target = () => ui.find(n => n.type === "input" && !n.props.type);
  target().props.onChange({target:{value:"微博词"}});
  await ui.click("B 站");
  assert.equal(target().props.value,"");
  target().props.onChange({target:{value:"彩排花絮"}});
  await ui.click("开始采集");
  assert.deepEqual(calls.map(c => [c.platform,c.kind,c.target]), [["bilibili","search","彩排花絮"]]);
  assert(ui.shown("待审视频"));
  await ui.click("采集");
  await ui.click("微博");
  assert.equal(target().props.value, "微博词");
});

test("a failed refresh is visible and preserves the current project and scene draft", async t => {
  const f = await fixture(t);
  let broken = false;
  const ui = await mount(f, {status:async () => broken ? {ok:false,error:{message:"读取超时"}} : f.service.status()});
  await ui.click("准备");
  ui.type(p => p.placeholder?.includes("例：散场"),"只有一把伞");
  const refresh = () => ui.find(n => n.props?.label === "刷新" && n.props.onClick).props.onClick();
  broken = true;
  await refresh();
  assert(ui.shown("读取超时") && ui.shown("只有一把伞"));
  broken = false;
  await refresh();
  assert(!ui.shown("读取超时") && ui.shown("只有一把伞"));
});

test("brief uses the selected CP and keeps the full project snapshot valid", async t => {
  const { projectId, service, store } = await fixture(t);
  await store.saveCp(projectId, {name:"默认组合", dynamics:"甲方案"});
  const second = await store.saveCp(projectId, {name:"目标组合", dynamics:"乙方案"});
  const {brief} = await service.brief({projectId,cpId:second.cpId});
  const cp = brief.sections.find(s => s.id === "cp");
  assert.match(cp.body,/目标组合/);
  assert.doesNotMatch(cp.body,/甲方案/);
  const result = await service.export({projectId,format:"markdown",briefId:brief.briefId,expectedRevision:brief.revision});
  assert(!result.warning);
  assert.match(await fs.readFile(result.path,"utf8"),/乙方案/);
  await assert.rejects(service.brief({projectId,cpId:"cp_unknown"}),/不属于当前项目/);
});
