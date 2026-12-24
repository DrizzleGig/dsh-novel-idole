/**
 * Typert remote contract for the idole sidebar.
 * Mirrored in client.js — keep both copies in sync.
 */

const scalar = (validate) => ({
  parse(value) {
    validate(value);
    return value;
  },
  safeParse(value) {
    try {
      validate(value);
      return { success: true, data: value };
    } catch (error) {
      return { success: false, error };
    }
  },
});

const sessionIdSchema = scalar((v) => {
  if (typeof v !== "string" || v.length === 0) throw new Error("sessionId must be a non-empty string");
});
const jsonObjectSchema = scalar((v) => {
  if (v === null || typeof v !== "object" || Array.isArray(v)) throw new Error("options must be a JSON object");
});
const resultSchema = scalar((v) => {
  if (v === null || typeof v !== "object") throw new Error("result must be a JSON object");
});

const codec = (typeSymbol, schema) => ({ mode: "strict", typeSymbol, create: () => schema });
const param = (name, schema) => ({ name, wire: name, source: "json", codec: codec(name, schema) });
const invocation = (method, params = []) => ({
  id: `dsh-novel-idole#idolePanel/${method}`,
  namespace: "idolePanel",
  service: "idolePanel",
  method,
  invocation: { kind: "direct" },
  parameters: [param("sessionId", sessionIdSchema), ...params],
  result: codec("IdoleResult", resultSchema),
});

export const DESCRIPTORS = [
  invocation("status"),
  invocation("listProjects"),
  invocation("createProject", [param("options", jsonObjectSchema)]),
  invocation("updateProject", [param("options", jsonObjectSchema)]),
  invocation("deleteProject", [param("options", jsonObjectSchema)]),
  invocation("listSubjects", [param("options", jsonObjectSchema)]),
  invocation("saveSubject", [param("options", jsonObjectSchema)]),
  invocation("deleteSubject", [param("options", jsonObjectSchema)]),
  invocation("listCps", [param("options", jsonObjectSchema)]),
  invocation("saveCp", [param("options", jsonObjectSchema)]),
  invocation("deleteCp", [param("options", jsonObjectSchema)]),
  invocation("browserLogin", [param("options", jsonObjectSchema)]),
  invocation("browserStatus"),
  invocation("browserStop"),
  invocation("collect", [param("options", jsonObjectSchema)]),
  invocation("startCollect", [param("options", jsonObjectSchema)]),
  invocation("startCollectBatch", [param("options", jsonObjectSchema)]),
  invocation("startWatchlistCheck", [param("options", jsonObjectSchema)]),
  invocation("collectBatch", [param("options", jsonObjectSchema)]),
  invocation("listJobs", [param("options", jsonObjectSchema)]),
  invocation("jobStatus", [param("options", jsonObjectSchema)]),
  invocation("cancelJob", [param("options", jsonObjectSchema)]),
  invocation("listAssets", [param("options", jsonObjectSchema)]),
  invocation("listCandidates", [param("options", jsonObjectSchema)]),
  invocation("reviewCandidates", [param("options", jsonObjectSchema)]),
  invocation("searchIdentities", [param("options", jsonObjectSchema)]),
  invocation("confirmIdentity", [param("options", jsonObjectSchema)]),
  invocation("getAsset", [param("options", jsonObjectSchema)]),
  invocation("updateAsset", [param("options", jsonObjectSchema)]),
  invocation("deleteAsset", [param("options", jsonObjectSchema)]),
  invocation("ingestManual", [param("options", jsonObjectSchema)]),
  invocation("timeline", [param("options", jsonObjectSchema)]),
  invocation("saveEvent", [param("options", jsonObjectSchema)]),
  invocation("deleteEvent", [param("options", jsonObjectSchema)]),
  invocation("listClaims", [param("options", jsonObjectSchema)]),
  invocation("saveClaim", [param("options", jsonObjectSchema)]),
  invocation("reviewClaim", [param("options", jsonObjectSchema)]),
  invocation("deleteClaim", [param("options", jsonObjectSchema)]),
  invocation("cpProfile", [param("options", jsonObjectSchema)]),
  invocation("saveCpProfile", [param("options", jsonObjectSchema)]),
  invocation("scanFanworks", [param("options", jsonObjectSchema)]),
  invocation("listFanworks", [param("options", jsonObjectSchema)]),
  invocation("fanworkRadar", [param("options", jsonObjectSchema)]),
  invocation("getRadarAliases"),
  invocation("saveRadarAliases", [param("options", jsonObjectSchema)]),
  invocation("startSummarize", [param("options", jsonObjectSchema)]),
  invocation("getSummary", [param("options", jsonObjectSchema)]),
  invocation("listSummaries", [param("options", jsonObjectSchema)]),
  invocation("applyBriefRadar", [param("options", jsonObjectSchema)]),
  invocation("setBriefSectionLock", [param("options", jsonObjectSchema)]),
  invocation("deleteFanwork", [param("options", jsonObjectSchema)]),
  invocation("listScenes", [param("options", jsonObjectSchema)]),
  invocation("inspectScene", [param("options", jsonObjectSchema)]),
  invocation("saveScene", [param("options", jsonObjectSchema)]),
  invocation("compareEvidence", [param("options", jsonObjectSchema)]),
  invocation("relinkEvidence", [param("options", jsonObjectSchema)]),
  invocation("saveEvidence", [param("options", jsonObjectSchema)]),
  invocation("previewBriefUpdate", [param("options", jsonObjectSchema)]),
  invocation("applyBriefUpdate", [param("options", jsonObjectSchema)]),
  invocation("scenePrompt", [param("options", jsonObjectSchema)]),
  invocation("brief", [param("options", jsonObjectSchema)]),
  invocation("saveBrief", [param("options", jsonObjectSchema)]),
  invocation("listBriefs", [param("options", jsonObjectSchema)]),
  invocation("getBrief", [param("options", jsonObjectSchema)]),
  invocation("check", [param("options", jsonObjectSchema)]),
  invocation("export", [param("options", jsonObjectSchema)]),
  invocation("getSettings"),
  invocation("cleanup", [param("options", jsonObjectSchema)]),
  invocation("rebuildAssetIndex", [param("options", jsonObjectSchema)]),
  invocation("saveSettings", [param("options", jsonObjectSchema)]),
  invocation("listSources", [param("options", jsonObjectSchema)]),
  invocation("saveSource", [param("options", jsonObjectSchema)]),
];
