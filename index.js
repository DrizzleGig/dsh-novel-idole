/**
 * dsh-novel-idole — Host half.
 *
 * Registers model-facing tools. All persistence lives under
 * `<workspace>/.dsh-novel-idole/`; this plugin never writes another
 * novel plugin's directory and never edits prose.
 */
import { publicData } from "./lib/core/url.mjs";
import path from "node:path";
import { access } from "node:fs/promises";
import { IdoleStore } from "./lib/store.mjs";
import { IdoleService } from "./lib/service.mjs";
import { TOOL_INJECT } from "./lib/inject.mjs";
import { asErrorPayload } from "./lib/core/errors.mjs";
import { runLocalExtract } from "./lib/localextract.mjs";

export const name = "novel-idole";
export const inject = TOOL_INJECT;

const output = {
  schema: { type: "object", additionalProperties: true },
  render: (_args, value) => [
    { type: "text", text: typeof value === "string" ? value : JSON.stringify(value, null, 2) },
  ],
};

const dirParam = {
  type: "string",
  description: "工作区根目录（绝对路径）。插件只在这个目录下的 .dsh-novel-idole/ 读写。",
};

let hostCtx = null;

async function requireDir(args, exec) {
  const raw = args?.dir ?? exec?.cwd;
  if (typeof raw !== "string" || !raw.trim()) throw new Error("dir 不能为空（传工作区绝对路径）");
  const dir = path.resolve(raw);
  try {
    await access(dir);
  } catch {
    throw new Error(`dir 不存在：${dir}`);
  }
  return dir;
}

async function serviceFor(dir, exec) {
  const store = new IdoleStore(dir);
  await store.init();
  return new IdoleService({
    store,
    ctx: hostCtx,
    agent: exec?.agent ?? null,
    sessionId: exec?.agent?.session?.id ?? exec?.sessionId ?? "",
  });
}

function guarded(fn) {
  return async (args, exec) => {
    try {
      return publicData({ ok: true, ...(await fn(args ?? {}, exec)) });
    } catch (error) {
      return publicData(asErrorPayload(error));
    }
  };
}

const projectId = { type: "string", description: "项目 ID（p_ 开头）" };
const platformEnum = ["weibo", "bilibili", "web", "ao3", "lofter", "jjwxc", "fanwork"];
const kindEnum = ["search", "user", "supertopic", "post", "comments", "repost", "hot", "video", "url"];

const tools = [
  {
    name: "idole_status",
    description: "查看 dsh-novel-idole 的项目/素材/待审/登录态/设置摘要；只读本包目录。",
    parameters: { type: "object", properties: { dir: dirParam, projectId }, required: ["dir"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.status({ projectId: args.projectId });
    }),
  },
  {
    name: "idole_list_projects",
    description: "列出全部偶像/CP 资料项目；只读 .dsh-novel-idole/。",
    parameters: { type: "object", properties: { dir: dirParam }, required: ["dir"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.listProjects();
    }),
  },
  {
    name: "idole_create_project",
    description: "新建一个明星/团体/CP 资料项目。type = solo/group/cp。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        title: { type: "string" },
        type: { type: "string", enum: ["solo", "group", "cp"] },
        fandom: { type: "string" },
        aliases: { type: "array", items: { type: "string" } },
        note: { type: "string" },
      },
      required: ["dir", "title"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.createProject({
        title: args.title,
        type: args.type,
        fandom: args.fandom,
        aliases: args.aliases,
        note: args.note,
      });
    }),
  },
  {
    name: "idole_update_project",
    description: "修改项目标题/圈层/别名/声明。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        title: { type: "string" },
        fandom: { type: "string" },
        aliases: { type: "array", items: { type: "string" } },
        disclaimer: { type: "string" },
        note: { type: "string" },
      },
      required: ["dir", "projectId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.updateProject(args);
    }),
  },
  {
    name: "idole_delete_project",
    description: "删除一个项目及其素材/说法/时间线/导出（不可恢复，需明确调用）。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" } }, required: ["dir", "projectId"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.deleteProject(args);
    }),
  },
  {
    name: "idole_list_subjects",
    description: "列出项目里的明星/团体。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" } }, required: ["dir", "projectId"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.listSubjects(args);
    }),
  },
  {
    name: "idole_add_subject",
    description: "新增/更新一个明星或团体，可绑定微博 uid/主页、作品、标签。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        subjectId: { type: "string" },
        name: { type: "string" },
        kind: { type: "string", enum: ["person", "group"] },
        aliases: { type: "array", items: { type: "string" } },
        accounts: {
          type: "array",
          items: {
            type: "object",
            properties: { platform: { type: "string" }, uid: { type: "string" }, url: { type: "string" }, verified: { type: "boolean" } },
            additionalProperties: false,
          },
        },
        works: {
          type: "array",
          items: {
            type: "object",
            properties: { title: { type: "string" }, role: { type: "string" }, year: { type: "string" } },
            additionalProperties: false,
          },
        },
        tags: { type: "array", items: { type: "string" } },
        note: { type: "string" },
      },
      required: ["dir", "projectId", "name"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.saveSubject(args);
    }),
  },
  {
    name: "idole_list_cps",
    description: "列出项目里的 CP。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" } }, required: ["dir", "projectId"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.listCps(args);
    }),
  },
  {
    name: "idole_add_cp",
    description: "新增/更新 CP：成员用 subjectId 或名字，方向/标签/关系动态/雷点。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        cpId: { type: "string" },
        name: { type: "string" },
        aliases: { type: "array", items: { type: "string" } },
        members: { type: "array", items: { type: "string" } },
        direction: { type: "string" },
        tropes: { type: "array", items: { type: "string" } },
        dynamics: { type: "string" },
        warnings: { type: "string" },
      },
      required: ["dir", "projectId", "name"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.saveCp(args);
    }),
  },
  {
    name: "idole_browser_login",
    description: "打开独立 Edge/Chrome 登录窗口（默认 m.weibo.cn）；使用者在窗口里自行登录，插件不保存密码。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, url: { type: "string" } },
      required: ["dir"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.browserLogin({ url: args.url });
    }),
  },
  {
    name: "idole_browser_status",
    description: "查看采集浏览器是否运行、有哪些标签页。",
    parameters: { type: "object", properties: { dir: dirParam }, required: ["dir"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.browserStatus();
    }),
  },
  {
    name: "idole_browser_stop",
    description: "关闭插件自己启动的采集浏览器（不影响使用者自己的浏览器）。",
    parameters: { type: "object", properties: { dir: dirParam }, required: ["dir"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.browserStop();
    }),
  },
  {
    name: "idole_start_collect",
    description: "后台启动一次采集：先持久化 queued Job 并立即返回 jobId；用 idole_job_status 轮询，用 idole_cancel_job 取消。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        platform: { type: "string" },
        kind: { type: "string" },
        target: { type: "string" },
        type: { type: "string" },
        engine: { type: "string" },
        pages: { type: "number" },
        limit: { type: "number" },
      },
      required: ["dir", "projectId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.startCollect(args);
    }),
  },
  {
    name: "idole_start_watchlist_check",
    description: "对已启用的关注源启动增量检查（每次最多 6 个，顺序启动后台 Job）；只取游标之后的新内容。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, projectId: { type: "string" }, sourceIds: { type: "array", items: { type: "string" } } },
      required: ["dir", "projectId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.startWatchlistCheck(args);
    }),
  },
  {
    name: "idole_start_collect_batch",
    description: "后台启动受控批量采集（最多 6 个任务，顺序启动）；每个任务返回 jobId，进度用 idole_job_status。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        tasks: { type: "array", items: { type: "object" } },
        intervalMs: { type: "number" },
      },
      required: ["dir", "projectId", "tasks"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.startCollectBatch(args);
    }),
  },
  {
    name: "idole_collect",
    description: "单目标采集：微博搜索/主页/超话/帖子/评论/热搜/转发，B 站搜索/视频/评论，全网搜索/单 URL，AO3/LOFTER 单链接。默认人工在环、低频限量。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        platform: { type: "string", enum: platformEnum },
        kind: { type: "string", enum: kindEnum },
        target: { type: "string", description: "关键词/UID/超话/帖子/URL/BV 号" },
        type: { type: "string", description: "微博搜索类型：all/realtime/image/video/user/topic/supertopic/hot" },
        engine: { type: "string", description: "全网搜索引擎：bing/baidu/sogou/so360" },
        pages: { type: "number" },
        limit: { type: "number" },
      },
      required: ["dir", "projectId", "platform", "kind"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.collect(args);
    }),
  },
  {
    name: "idole_collect_batch",
    description: "受控批量采集：最多 6 个任务，顺序执行；遇到未登录/限流立即停止。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        intervalMs: { type: "number" },
        tasks: {
          type: "array",
          items: {
            type: "object",
            properties: {
              platform: { type: "string" },
              kind: { type: "string" },
              target: { type: "string" },
              type: { type: "string" },
              engine: { type: "string" },
              pages: { type: "number" },
              limit: { type: "number" },
            },
            additionalProperties: false,
          },
        },
      },
      required: ["dir", "projectId", "tasks"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.collectBatch(args);
    }),
  },
  {
    name: "idole_list_jobs",
    description: "列出采集任务历史。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" } }, required: ["dir"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.listJobs(args);
    }),
  },
  {
    name: "idole_job_status",
    description: "查看一个采集任务的进度/结果。",
    parameters: { type: "object", properties: { dir: dirParam, jobId: { type: "string" } }, required: ["dir", "jobId"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.jobStatus(args);
    }),
  },
  {
    name: "idole_cancel_job",
    description: "请求取消一个运行中的采集任务（在下一页/下一条前生效）。",
    parameters: { type: "object", properties: { dir: dirParam, jobId: { type: "string" } }, required: ["dir", "jobId"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.cancelJob(args);
    }),
  },
  {
    name: "idole_list_assets",
    description: "列出素材（可按平台/分类/标签/关键词过滤）。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        platform: { type: "string" },
        classification: { type: "string" },
        tag: { type: "string" },
        query: { type: "string" },
        limit: { type: "number" },
        cursor: { type: "string" },
      },
      required: ["dir", "projectId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.listAssets(args);
    }),
  },
  {
    name: "idole_list_candidates",
    description: "列出采集候选（可按 pending/risk/duplicate/promoted/discarded 与 asset/fanwork 过滤）。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        status: { type: "string" },
        kind: { type: "string" },
        limit: { type: "number" },
      },
      required: ["dir", "projectId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.listCandidates(args);
    }),
  },
  {
    name: "idole_review_candidates",
    description: "批量审阅候选：promote 入库、discard 丢弃、mark-risk 标风险，clear-risk 仅在人工复核后解除标记。逐条返回结果。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        candidateIds: { type: "array", items: { type: "string" } },
        action: { type: "string", enum: ["promote", "discard", "mark-risk", "clear-risk"] },
        reason: { type: "string" },
      },
      required: ["dir", "projectId", "candidateIds", "action"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.reviewCandidates(args);
    }),
  },
  {
    name: "idole_get_asset",
    description: "读一条素材的全文/证据字段。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" }, assetId: { type: "string" } }, required: ["dir", "projectId", "assetId"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.getAsset(args);
    }),
  },
  {
    name: "idole_update_asset",
    description: "改素材分类/标签/备注/摘录；不覆盖原文。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        assetId: { type: "string" },
        classification: { type: "string", enum: ["official", "media", "fan", "rumor", "fanon", "unknown"] },
        tags: { type: "array", items: { type: "string" } },
        note: { type: "string" },
        excerpt: { type: "string" },
      },
      required: ["dir", "projectId", "assetId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.updateAsset({ ...args, patch: args });
    }),
  },
  {
    name: "idole_delete_asset",
    description: "删除一条素材；引用它的说法会标 stale。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" }, assetId: { type: "string" }, purge: { type: "boolean" } }, required: ["dir", "projectId", "assetId"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.deleteAsset(args);
    }),
  },
  {
    name: "idole_search_identities",
    description: "按名字从已入库素材作者/候选作者/已有人物中找身份候选；只建议，不确认、不改档案。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, projectId: { type: "string" }, query: { type: "string" }, platform: { type: "string" } },
      required: ["dir", "projectId", "query"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.searchIdentities(args);
    }),
  },
  {
    name: "idole_confirm_identity",
    description: "确认一个公开账号映射到人物；同平台账号已被其它人物占用时拒绝（不自动合并）。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        subjectId: { type: "string" },
        platform: { type: "string" },
        uid: { type: "string" },
        url: { type: "string" },
      },
      required: ["dir", "projectId", "subjectId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.confirmIdentity(args);
    }),
  },
  {
    name: "idole_ingest_manual",
    description: "手工导入：粘贴文本（可带来源 URL/标题）或一组公开链接；网页单页抓取后进入候选待审。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        text: { type: "string" },
        urls: { type: "array", items: { type: "string" } },
        url: { type: "string" },
        title: { type: "string" },
        author: { type: "string" },
        platform: { type: "string" },
      },
      required: ["dir", "projectId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.ingestManual(args);
    }),
  },
  {
    name: "idole_timeline",
    description: "读时间线事件 + 按发布时间排序的素材（物料不是事件）。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" } }, required: ["dir", "projectId"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.timeline(args);
    }),
  },
  {
    name: "idole_save_event",
    description: "新增/更新时间线事件：日期、标题、类型、涉及主体、证据素材 ID。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        eventId: { type: "string" },
        date: { type: "string" },
        title: { type: "string" },
        type: { type: "string", enum: ["work", "interaction", "statement", "controversy", "birthday", "stage", "award", "brand", "other"] },
        subjectIds: { type: "array", items: { type: "string" } },
        evidence: { type: "array", items: { type: "string" } },
        status: { type: "string", enum: ["fact", "reported", "rumor", "fanon"] },
        note: { type: "string" },
      },
      required: ["dir", "projectId", "title"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.saveEvent(args);
    }),
  },
  {
    name: "idole_list_claims",
    description: "列出可核对说法（事实/报道/传闻/同人）及审阅状态。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" }, review: { type: "string" }, status: { type: "string" } }, required: ["dir", "projectId"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.listClaims(args);
    }),
  },
  {
    name: "idole_save_claim",
    description: "新增/更新一条说法：statement + status + evidence 素材 ID 列表。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        claimId: { type: "string" },
        subjectId: { type: "string" },
        cpId: { type: "string" },
        statement: { type: "string" },
        category: { type: "string" },
        status: { type: "string", enum: ["fact", "reported", "rumor", "fanon"] },
        evidence: { type: "array", items: { type: "string" } },
        confidence: { type: "number" },
        review: { type: "string", enum: ["pending", "confirmed", "rejected"] },
        date: { type: "string" },
        note: { type: "string" },
      },
      required: ["dir", "projectId", "statement"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.saveClaim(args);
    }),
  },
  {
    name: "idole_review_claim",
    description: "接受/拒绝/重置一条说法的审阅状态。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, projectId: { type: "string" }, claimId: { type: "string" }, review: { type: "string", enum: ["confirmed", "rejected", "pending"] } },
      required: ["dir", "projectId", "claimId", "review"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.reviewClaim(args);
    }),
  },
  {
    name: "idole_cp_profile",
    description: "读 CP 档案聚合：成员、素材、说法、同人统计。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" }, cpId: { type: "string" } }, required: ["dir", "projectId"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.cpProfile(args);
    }),
  },
  {
    name: "idole_save_cp_profile",
    description: "更新 CP 档案的关系动态/标签/雷点/方向。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        cpId: { type: "string" },
        name: { type: "string" },
        aliases: { type: "array", items: { type: "string" } },
        members: { type: "array", items: { type: "string" } },
        direction: { type: "string" },
        tropes: { type: "array", items: { type: "string" } },
        dynamics: { type: "string" },
        warnings: { type: "string" },
      },
      required: ["dir", "projectId", "name"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.saveCpProfile(args);
    }),
  },
  {
    name: "idole_scan_fanworks",
    description: "扫描一条同人作品链接（AO3/LOFTER 单链接），只存元数据与短摘要，不抓全文；一次只支持一个链接。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" }, url: { type: "string" } }, required: ["dir", "projectId", "url"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.scanFanworks(args);
    }),
  },
  {
    name: "idole_list_fanworks",
    description: "列出已有同人的元数据与 tag 统计。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" } }, required: ["dir", "projectId"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.listFanworks(args);
    }),
  },
  {
    name: "idole_fanwork_stats",
    description: "同人雷达 2.0：tag 归一/别名、共现、烂梗/空白点、样本与置信说明；只读本地已收录同人元数据。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        window: { type: "string", enum: ["90d", "all"] },
        status: { type: "string", enum: ["all", "complete", "ongoing", "unknown"] },
        view: { type: "string", enum: ["overview", "tags", "rareTags", "pairs", "cliches", "blankSpots"] },
        asOf: { type: "string" },
        cursor: { type: "string" },
        limit: { type: "number" },
      },
      required: ["dir", "projectId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.fanworkRadar(args);
    }),
  },
  {
    name: "idole_get_radar_aliases",
    description: "读取雷达 Tag 别名配置（内置版本、本地覆盖、revision）。",
    parameters: { type: "object", properties: { dir: dirParam }, required: ["dir"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.getRadarAliases();
    }),
  },
  {
    name: "idole_save_radar_aliases",
    description: "保存本地 Tag 别名覆盖（from/to），expectedRevision 防覆盖。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        expectedRevision: { type: "number" },
        entries: { type: "array", items: { type: "object", additionalProperties: true } },
        disabledBuiltin: { type: "array", items: { type: "string" } },
      },
      required: ["dir"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.saveRadarAliases(args);
    }),
  },
  {
    name: "idole_download_media",
    description: "逐项下载一条素材中用户选中的图片/音频到 .dsh-novel-idole/，受数量/大小/MIME/魔数/超时限制；只写本插件目录。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, projectId: { type: "string" }, assetId: { type: "string" }, indices: { type: "array", items: { type: "number" } } },
      required: ["dir", "projectId", "assetId", "indices"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.downloadMedia(args);
    }),
  },
  {
    name: "idole_extract_text",
    description: "可选本地 OCR/ASR：默认关闭；需设置 DSH_NOVEL_IDOLE_OCR_CMD/ASR_CMD 与 ARGS_JSON；只读 .dsh-novel-idole/ 内文件，不联网、不写文件。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        kind: { type: "string", enum: ["ocr", "asr"] },
        inputPath: { type: "string", description: "相对 .dsh-novel-idole/ 的媒体路径" },
      },
      required: ["dir", "kind", "inputPath"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args) => {
      const root = path.join(path.resolve(String(args.dir || "")), ".dsh-novel-idole");
      return runLocalExtract({ kind: args.kind, root, inputPath: args.inputPath, env: process.env });
    }),
  },
  {
    name: "idole_summarize",
    description: "启动可选摘要任务（默认关闭，需本地配置 endpoint/model/keyRef 环境变量）；仅处理已入库且通过检查的素材和同人，候选 ID 必须已入库，不接收任意正文或 URL。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        previewOnly: { type: "boolean", description: "设为 true 只预览发送字段，不发出请求" },
        digest: { type: "string", description: "提交时带回预览摘要值，防止实际内容变化" },
        sourceRefs: { type: "array", items: { type: "object", additionalProperties: true } },
      },
      required: ["dir", "projectId", "sourceRefs"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.startSummarize(args);
    }),
  },
  {
    name: "idole_get_summary",
    description: "读取一条摘要记录（含逐条来源引用、状态与降级原因）。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" }, summaryId: { type: "string" } }, required: ["dir", "projectId", "summaryId"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.getSummary(args);
    }),
  },
  {
    name: "idole_list_summaries",
    description: "列出摘要记录（最近优先）。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" }, limit: { type: "number" } }, required: ["dir", "projectId"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.listSummaries(args);
    }),
  },
  {
    name: "idole_apply_brief_radar",
    description: "把当前同人雷达快照作为新分节填入简报（只追加，不覆盖；同快照幂等）。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        briefId: { type: "string" },
        expectedRevision: { type: "number" },
        window: { type: "string", enum: ["90d", "all"] },
        status: { type: "string", enum: ["all", "complete", "ongoing", "unknown"] },
      },
      required: ["dir", "projectId", "briefId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.applyBriefRadar(args);
    }),
  },
  {
    name: "idole_set_brief_section_lock",
    description: "锁定/解锁简报分节，expectedRevision 防覆盖。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, projectId: { type: "string" }, briefId: { type: "string" }, sectionId: { type: "string" }, expectedRevision: { type: "number" }, locked: { type: "boolean" } },
      required: ["dir", "projectId", "briefId", "sectionId", "locked"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.setBriefSectionLock(args);
    }),
  },
  {
    name: "idole_brief",
    description: "生成写前简报（确定性、带引用）：人物/时间线/CP/说法/同人/可写方向/缺口/边界。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" } }, required: ["dir", "projectId"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.brief(args);
    }),
  },
  {
    name: "idole_list_briefs",
    description: "列出项目简报，供读取或选择导出。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" } }, required: ["dir", "projectId"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const service = await serviceFor(await requireDir(args, exec), exec);
      return service.listBriefs(args);
    }),
  },
  {
    name: "idole_get_brief",
    description: "读取指定简报及 revision，修改已有简报前需先核对版本。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" }, briefId: { type: "string" } }, required: ["dir", "projectId", "briefId"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const service = await serviceFor(await requireDir(args, exec), exec);
      return service.getBrief(args);
    }),
  },
  {
    name: "idole_save_brief",
    description: "保存 Agent 改写后的写前简报：可传 sections（推荐，带 [[cite:assetId]]）或旧 markdown。更新已有简报须传 expectedRevision。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        projectId: { type: "string" },
        briefId: { type: "string" },
        title: { type: "string" },
        markdown: { type: "string" },
        confirmSources: { type: "boolean", description: "仅在人工核对旧简报来源后设为 true" },
        sections: { type: "array", items: { type: "object", additionalProperties: true } },
        citations: { type: "array", items: { type: "object", additionalProperties: true } },
        warnings: { type: "array", items: { type: "string" } },
        model: { type: "string" },
        expectedRevision: { type: "number" },
      },
      required: ["dir", "projectId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.saveBrief(args);
    }),
  },
  {
    name: "idole_check",
    description: "写后边界检查：隐私/未成年/露骨/诽谤/拉踩/缺少虚构声明。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" }, text: { type: "string" } }, required: ["dir", "projectId", "text"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.check(args);
    }),
  },
  {
    name: "idole_export",
    description: "导出资料包：markdown / json / kit（community-sources）/ fanfic（canon 提案）/ persona（角色卡提案）。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, projectId: { type: "string" }, briefId: { type:"string" }, expectedRevision: { type:"number" }, format: { type: "string", enum: ["markdown", "json", "kit", "fanfic", "persona"] } },
      required: ["dir", "projectId"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.export(args);
    }),
  },
  {
    name: "idole_rebuild_asset_index",
    description: "素材索引损坏时从项目明细重建，先备份原索引。需要明确确认。",
    parameters: {
      type: "object",
      properties: {dir:dirParam, projectId:{type:"string"}, confirm:{type:"boolean"}},
      required:["dir","projectId","confirm"], additionalProperties:false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const service = await serviceFor(await requireDir(args,exec), exec);
      return service.rebuildAssetIndex(args);
    }),
  },
  {
    name: "idole_cleanup",
    description: "预览整个工作区的过期日志、缓存、重复和已丢弃候选数量。只有用户明确确认后才传 confirm=true 执行。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, confirm: { type: "boolean" } },
      required: ["dir"], additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const service = await serviceFor(await requireDir(args, exec), exec);
      return service.cleanup(args);
    }),
  },
  {
    name: "idole_settings",
    description: "读插件设置（限额/保留期/成人闸门）。",
    parameters: { type: "object", properties: { dir: dirParam }, required: ["dir"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.getSettings();
    }),
  },
  {
    name: "idole_save_settings",
    description: "改插件设置：limits（maxPages/maxAssetsPerRun/minDelayMs/maxDelayMs/maxRuntimeMs）、retention、adult。",
    parameters: {
      type: "object",
      properties: {
        dir: dirParam,
        limits: { type: "object", additionalProperties: true },
        retention: { type: "object", additionalProperties: true },
        adult: { type: "object", additionalProperties: true },
      },
      required: ["dir"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.saveSettings(args);
    }),
  },
  {
    name: "idole_list_sources",
    description: "列出项目的关注/采集源（watchlist）。",
    parameters: { type: "object", properties: { dir: dirParam, projectId: { type: "string" } }, required: ["dir", "projectId"], additionalProperties: false },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.listSources(args);
    }),
  },
  {
    name: "idole_save_source",
    description: "新增/更新关注源：platform/kind/url/title。",
    parameters: {
      type: "object",
      properties: { dir: dirParam, projectId: { type: "string" }, sourceId: { type: "string" }, platform: { type: "string" }, kind: { type: "string" }, engine: { type: "string" }, type: { type: "string" }, url: { type: "string" }, title: { type: "string" }, enabled: { type: "boolean" } },
      required: ["dir", "projectId", "url"],
      additionalProperties: false,
    },
    output,
    execute: guarded(async (args, exec) => {
      const dir = await requireDir(args, exec);
      const service = await serviceFor(dir, exec);
      return service.saveSource(args);
    }),
  },
];

export function apply(ctx) {
  hostCtx = ctx;
  for (const definition of tools) {
    if (typeof ctx.tools?.register !== "function") continue;
    ctx.effect(() => ctx.tools.register(definition));
  }
}

export { tools };
