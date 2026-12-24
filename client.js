window.__ModuleLoader__.load({
  id: "dsh-novel-idole",
  factory(require) {
    const React = require("react");
    const h = React.createElement;

    /* remote contract mirrors lib/remote-contract.js */
    const scalar = (v) => ({
      parse: (x) => { v(x); return x; },
      safeParse: (x) => { try { v(x); return { success: true, data: x }; } catch (e) { return { success: false, error: e }; } },
    });
    const sid = scalar((v) => { if (typeof v !== "string" || !v) throw new Error("bad sessionId"); });
    const obj = scalar((v) => { if (!v || typeof v !== "object" || Array.isArray(v)) throw new Error("bad options"); });
    const res = scalar((v) => { if (!v || typeof v !== "object") throw new Error("bad result"); });
    const codec = (t, s) => ({ mode: "strict", typeSymbol: t, create: () => s });
    const param = (n, s) => ({ name: n, wire: n, source: "json", codec: codec(n, s) });
    const invoke = (m, ps) => ({
      id: `dsh-novel-idole#idolePanel/${m}`,
      namespace: "idolePanel",
      service: "idolePanel",
      method: m,
      invocation: { kind: "direct" },
      parameters: [param("sessionId", sid), ...ps],
      result: codec("IdoleResult", res),
    });
    const REMOTE = {
      package: "dsh-novel-idole",
      descriptors: [
        invoke("status", []),
        invoke("listProjects", []),
        invoke("createProject", [param("options", obj)]),
        invoke("updateProject", [param("options", obj)]),
        invoke("deleteProject", [param("options", obj)]),
        invoke("listSubjects", [param("options", obj)]),
        invoke("saveSubject", [param("options", obj)]),
        invoke("deleteSubject", [param("options", obj)]),
        invoke("listCps", [param("options", obj)]),
        invoke("saveCp", [param("options", obj)]),
        invoke("deleteCp", [param("options", obj)]),
        invoke("browserLogin", [param("options", obj)]),
        invoke("browserStatus", []),
        invoke("browserStop", []),
        invoke("collect", [param("options", obj)]),
        invoke("startCollect", [param("options", obj)]),
        invoke("startCollectBatch", [param("options", obj)]),
        invoke("startWatchlistCheck", [param("options", obj)]),
        invoke("collectBatch", [param("options", obj)]),
        invoke("listJobs", [param("options", obj)]),
        invoke("jobStatus", [param("options", obj)]),
        invoke("cancelJob", [param("options", obj)]),
        invoke("listAssets", [param("options", obj)]),
        invoke("listCandidates", [param("options", obj)]),
        invoke("reviewCandidates", [param("options", obj)]),
        invoke("searchIdentities", [param("options", obj)]),
        invoke("confirmIdentity", [param("options", obj)]),
        invoke("getAsset", [param("options", obj)]),
        invoke("updateAsset", [param("options", obj)]),
        invoke("deleteAsset", [param("options", obj)]),
        invoke("ingestManual", [param("options", obj)]),
        invoke("timeline", [param("options", obj)]),
        invoke("saveEvent", [param("options", obj)]),
        invoke("deleteEvent", [param("options", obj)]),
        invoke("listClaims", [param("options", obj)]),
        invoke("saveClaim", [param("options", obj)]),
        invoke("reviewClaim", [param("options", obj)]),
        invoke("deleteClaim", [param("options", obj)]),
        invoke("cpProfile", [param("options", obj)]),
        invoke("saveCpProfile", [param("options", obj)]),
        invoke("scanFanworks", [param("options", obj)]),
        invoke("listFanworks", [param("options", obj)]),
        invoke("fanworkRadar", [param("options", obj)]),
        invoke("getRadarAliases", []),
        invoke("saveRadarAliases", [param("options", obj)]),
        invoke("startSummarize", [param("options", obj)]),
        invoke("getSummary", [param("options", obj)]),
        invoke("listSummaries", [param("options", obj)]),
        invoke("applyBriefRadar", [param("options", obj)]),
        invoke("setBriefSectionLock", [param("options", obj)]),
        invoke("deleteFanwork", [param("options", obj)]),
        invoke("listScenes", [param("options", obj)]),
        invoke("inspectScene", [param("options", obj)]),
        invoke("saveScene", [param("options", obj)]),
        invoke("compareEvidence", [param("options", obj)]),
        invoke("relinkEvidence", [param("options", obj)]),
        invoke("saveEvidence", [param("options", obj)]),
        invoke("previewBriefUpdate", [param("options", obj)]),
        invoke("applyBriefUpdate", [param("options", obj)]),
        invoke("scenePrompt", [param("options", obj)]),
        invoke("brief", [param("options", obj)]),
        invoke("saveBrief", [param("options", obj)]),
        invoke("listBriefs", [param("options", obj)]),
        invoke("getBrief", [param("options", obj)]),
        invoke("check", [param("options", obj)]),
        invoke("export", [param("options", obj)]),
        invoke("getSettings", []),
        invoke("cleanup", [param("options", obj)]),
        invoke("rebuildAssetIndex", [param("options", obj)]),
        invoke("saveSettings", [param("options", obj)]),
        invoke("listSources", [param("options", obj)]),
        invoke("saveSource", [param("options", obj)]),
      ],
    };

    const VERSION = "0.4.0";
    const C = {
      bg: "color-mix(in srgb, var(--dsw-alias-bg-base,#fff) 95%, #9377bd)",
      card: "var(--dsw-alias-bg-layer-1,#fff)",
      soft: "var(--dsw-alias-bg-layer-2,#f4f3f8)",
      ink: "var(--dsw-alias-label-primary,#262338)",
      muted: "var(--dsw-alias-label-secondary,#656277)",
      faint: "var(--dsw-alias-label-tertiary,#757181)",
      line: "var(--dsw-alias-border-l1,#e6e3eb)",
      line2: "var(--dsw-alias-border-l2,#d6d1df)",
      accent: "color-mix(in srgb, #9356ba 66%, var(--dsw-alias-label-primary,#251a36))",
      accentSoft: "color-mix(in srgb, #996bcb 12%, var(--dsw-alias-bg-layer-1,#fff))",
      blue: "var(--dsw-alias-state-business-primary,#4057a4)",
      green: "color-mix(in srgb, #187449 72%, var(--dsw-alias-label-primary,#18251e))",
      red: "var(--dsw-alias-state-error-primary,#a63442)",
      amber: "color-mix(in srgb, #985909 72%, var(--dsw-alias-label-primary,#281909))",
    };
    const TONE = {
      official: { bg: "#e7f1ea", fg: "#2f6b4a", label: "官方" },
      media: { bg: "#e8eef6", fg: "#3f5f8a", label: "媒体" },
      fan: { bg: "#f4eef7", fg: "#7a4f8a", label: "粉丝" },
      rumor: { bg: "#f8eee2", fg: "#8a5a2f", label: "传闻" },
      fanon: { bg: "#fbeff3", fg: "#9a4f6a", label: "同人" },
      unknown: { bg: "#f0f0ed", fg: "#6b716a", label: "未分类" },
    };
    const STATUS_TONE = {
      fact: { bg: "#e7f1ea", fg: "#2f6b4a", label: "事实" },
      reported: { bg: "#e8eef6", fg: "#3f5f8a", label: "报道" },
      rumor: { bg: "#f8eee2", fg: "#8a5a2f", label: "传闻" },
      fanon: { bg: "#fbeff3", fg: "#9a4f6a", label: "同人" },
    };
    const PLATFORM_LABEL = {
      weibo: "微博",
      bilibili: "B站",
      web: "全网",
      ao3: "AO3",
      lofter: "LOFTER",
      jjwxc: "晋江",
      manual: "手工",
      xiaohongshu: "小红书",
      douban: "豆瓣",
    };
    const BG_THEMES = [
      { id: "auto", name: "跟随宿主", bg: C.bg },
      { id: "paper", name: "素纸", bg: "#f7f6f2" },
      { id: "mint", name: "薄荷", bg: "#e8f3ec" },
      { id: "sky", name: "天青", bg: "#e7f1f7" },
      { id: "lavender", name: "薰衣草", bg: "#eeeaf7" },
      { id: "peach", name: "蜜桃", bg: "#f9ece4" },
      { id: "rose", name: "藕粉", bg: "#f8e9ee" },
      { id: "sand", name: "沙金", bg: "#f6f0df" },
      { id: "lemon", name: "柠檬", bg: "#f7f5dc" },
      { id: "sage", name: "鼠尾草", bg: "#edf0e6" },
      { id: "ice", name: "冰蓝", bg: "#e9f3f4" },
      { id: "lilac", name: "丁香", bg: "#f1ebf4" },
      { id: "coral", name: "珊瑚", bg: "#fbeae6" },
      { id: "seafoam", name: "海沫", bg: "#e6f2ee" },
      { id: "wheat", name: "麦田", bg: "#f7f1e2" },
      { id: "cloud", name: "云白", bg: "#f2f3f4" },
      { id: "blush", name: "胭脂", bg: "#fbe9e9" },
      { id: "moss", name: "苔绿", bg: "#ebefe4" },
      { id: "ocean", name: "海盐", bg: "#e8f0f2" },
      { id: "plum", name: "梅子", bg: "#f3e9ef" },
    ];
    const S = {
      root: { display: "flex", flexDirection: "column", width: "100%", height: "100%", minHeight: 0, overflow: "hidden", overflowWrap: "anywhere", color: C.ink, fontSize: 13, lineHeight: 1.55, background: C.bg },
      row: { display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" },
      col: { display: "flex", flexDirection: "column", gap: 6 },
      card: { border: "1px solid " + C.line, background: C.card, borderRadius: 12, padding: 13, marginBottom: 10 },
      softCard: { border: `1px solid ${C.line}`, background: C.soft, borderRadius: 9, padding: 8, marginBottom: 6 },
      input: { width: "100%", boxSizing: "border-box", border: `1px solid ${C.line2}`, background: C.card, color: C.ink, borderRadius: 7, padding: "6px 8px", fontSize: 12.5, outline: "none" },
      textarea: { width: "100%", boxSizing: "border-box", border: `1px solid ${C.line2}`, background: C.card, color: C.ink, borderRadius: 7, padding: "6px 8px", fontSize: 12.5, minHeight: 64, resize: "vertical", outline: "none", fontFamily: "inherit" },
      button: { border: `1px solid ${C.line2}`, background: C.card, color: C.ink, borderRadius: 7, padding: "5px 9px", fontSize: 12, cursor: "pointer" },
      primary: { border: "1px solid #7040a0", background: "#7040a0", color: "#fff", borderRadius: 8, padding: "6px 12px", fontWeight: 600, fontSize: 13, cursor: "pointer" },
      ghost: { border: "1px solid transparent", background: "transparent", color: C.muted, borderRadius: 7, padding: "4px 6px", fontSize: 12, cursor: "pointer" },
      danger: { border: `1px solid ${C.red}`, background: "transparent", color: C.red, borderRadius: 7, padding: "5px 9px", fontSize: 12, cursor: "pointer" },
      title: { fontSize: 15, fontWeight: 700, margin: 0 },
      sub: { color: C.muted, fontSize: 12 },
      label: { color: C.muted, fontSize: 12, marginBottom: 4 },
      chip: { display: "inline-flex", alignItems: "center", gap: 4, borderRadius: 999, padding: "1px 7px", fontSize: 10.5, fontWeight: 600 },
      tab: (active) => ({ border: `1px solid ${active ? C.accent : C.line}`, background: active ? C.accentSoft : C.card, color: active ? C.accent : C.muted, borderRadius: 999, padding: "3px 10px", fontSize: 12, cursor: "pointer" }),
      link: { color: C.blue, textDecoration: "none", fontSize: 11.5 },
      pre: { whiteSpace: "pre-wrap", wordBreak: "break-word", background: C.soft, border: `1px solid ${C.line}`, borderRadius: 8, padding: 9, fontSize: 12, lineHeight: 1.6, maxHeight: 420, overflow: "auto", fontFamily: "inherit" },
      error: { background: "#fdf0ef", border: "1px solid #e8c4c0", color: "#8a3f3a", borderRadius: 8, padding: "6px 8px", fontSize: 12 },
      notice: { background: "#eef5ef", border: "1px solid #c8ddcc", color: "#2f6b4a", borderRadius: 8, padding: "6px 8px", fontSize: 12 },
      split: { height: 1, background: C.line, margin: "8px 0" },
    };

    // Typert wraps successful replies. Direct service calls return the payload.
    // A content check's { ok: false, findings } is a valid result, not an RPC failure.
    function unwrap(reply) {
      if (reply?.ok === true && Object.hasOwn(reply, "value")) return reply.value;
      if (reply?.ok === false && !Array.isArray(reply.findings)) {
        throw new Error(reply.error?.message || reply.message || String(reply.error || "调用失败"));
      }
      return reply;
    }

    const paths = {
      star: "M12 2 15 8.4 22 9.2 17 14 18.2 21 12 17.6 5.8 21 7 14 2 9.2 9 8.4Z",
      project: "M3 7V5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7h9",
      collect: "M12 3v12m-5-5 5 5 5-5M4 14v5a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-5",
      assets: "m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5",
      archive: "M7 5h10M7 12h14M7 19h8M3 5h.1M3 12h.1M3 19h.1",
      fanworks: "M21 12a9 9 0 1 1-9-9m5 9a5 5 0 1 1-5-5m0 5 8-8m-2-1v3h3",
      prepare: "M14 5H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8M9 15l1-4 9-9 3 3-9 9z",
      refresh: "M20 10A8 8 0 1 0 19 16M20 4v6h-6",
      plus: "M12 5v14M5 12h14",
      settings: "M3 7h5m4 0h9M3 17h9m4 0h5M12 7a2 2 0 1 1-4 0 2 2 0 0 1 4 0m4 10a2 2 0 1 1-4 0 2 2 0 0 1 4 0",
      close: "M6 6l12 12M6 18 18 6",
      arrow: "M4 12h16m-6-6 6 6-6 6",
    };
    function icon(name, size = 17) {
      return h("svg", { width: size, height: size, viewBox: "0 0 24 24", fill: name === "star" ? "currentColor" : "none", stroke: "currentColor", strokeWidth: 1.75, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, style: { flexShrink: 0 } },
        h("path", { d: paths[name] }));
    }

    // Scope all interaction styling to our slot. DSH clips overflowing tab bodies.
    const panelCss = `
      .idole-panel { container-type:inline-size; --idole-active:${C.accent}; --idole-tint:${C.accentSoft} }
      .idole-panel, .idole-panel * { box-sizing:border-box; min-width:0 }
      .idole-panel :is(input,select,textarea,button) { font-family:inherit; line-height:1.45; max-width:100% }
      .idole-panel :is(input:not([type=checkbox]),select,button) { min-height:32px }
      .idole-panel input[type=checkbox] { accent-color:#7040a0; width:16px; height:16px }
      .idole-panel button { transition:box-shadow .12s, background-color .12s; -webkit-app-region:no-drag }
      .idole-panel button:enabled:hover { box-shadow:inset 0 0 0 1px var(--idole-active) }
      .idole-panel button:enabled:active { filter:brightness(.91) }
      .idole-panel button:disabled { cursor:not-allowed!important; opacity:.55 }
      .idole-panel :is(button,summary,a,select,input,textarea):focus-visible { outline:2px solid var(--idole-active)!important; outline-offset:1px }
      .idole-panel summary { cursor:pointer; font-weight:600; padding:6px 0 }
      .idole-panel .idole-tool { display:grid; place-content:center; width:32px; flex:none }
      .idole-panel .idole-nav { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); gap:2px; padding:0 8px 8px }
      .idole-panel .idole-nav button { display:flex; flex-direction:column-reverse; align-items:center; justify-content:center; gap:3px; background:none; padding:6px 0; color:${C.muted}; cursor:pointer; border:none; border-radius:8px; font-size:12px }
      .idole-panel .idole-nav button[aria-pressed=true] { color:var(--idole-active); background:var(--idole-tint); font-weight:650 }
      .idole-panel .idole-scroll { flex:1; min-height:0; overflow:auto; overscroll-behavior:contain; padding:12px 12px 30px; scroll-padding:12px }
      .idole-panel .idole-row { display:flex; gap:6px; align-items:center; flex-wrap:wrap }
      .idole-panel .idole-compare { display:grid; grid-template-columns:repeat(auto-fit,minmax(min(100%,225px),1fr)); gap:6px }
      .idole-panel .idole-compare > div { border:1px solid ${C.line}; border-radius:8px; padding:8px; background:${C.card} }
      .idole-panel .idole-compare pre { white-space:pre-wrap; font:inherit; font-size:12px; overflow:auto; max-height:190px; margin:4px 0 0 }
      .idole-panel .idole-action { display:flex; align-items:center; justify-content:center; gap:6px }
      @container (min-width: 470px) {
        .idole-panel .idole-nav button { flex-direction:row-reverse; gap:6px; min-height:38px }
        .idole-panel .idole-scroll { padding:16px 18px 34px }
      }
      @container (max-width: 315px) {
        .idole-panel .idole-scroll { padding:8px 7px 25px }
        .idole-panel .idole-nav { padding:0 4px 6px }
      }
      @media (max-height: 480px) { .idole-panel .idole-nav svg { display:none } }
    `;

    function Tool({ name, label, ...props }) {
      return h(Button, { className: "idole-tool", title: label, "aria-label": label, kind: "ghost", ...props }, icon(name));
    }

    function Button({ children, kind = "normal", style, ...rest }) {
      const base = kind === "primary" ? S.primary : kind === "danger" ? S.danger : kind === "ghost" ? S.ghost : S.button;
      return h("button", { type: "button", style: { ...base, ...(style || {}) }, ...rest }, children);
    }

    function Badge({ tone = "unknown", children }) {
      const item = TONE[tone] || TONE.unknown;
      return h("span", { style: { ...S.chip, background: item.bg, color: item.fg } }, children || item.label);
    }

    function StatusBadge({ status }) {
      const item = STATUS_TONE[status] || { bg: "#f0f0ed", fg: "#6b716a", label: status || "未标" };
      return h("span", { style: { ...S.chip, background: item.bg, color: item.fg } }, item.label);
    }

    function Field({ label, children, hint }) {
      const id = React.useId();
      return h("div", { style: { marginBottom: 8 } },
        label ? h("label", { htmlFor: id, style: { ...S.label, display: "block" } }, label) : null,
        React.cloneElement(children, { id, "aria-describedby": hint ? id + "-hint" : undefined }),
        hint ? h("div", { id: id + "-hint", style: { ...S.sub, marginTop: 2 } }, hint) : null,
      );
    }

    function Card({ title, sub, actions, children }) {
      return h("div", { style: S.card },
        (title || actions) ? h("div", { style: { ...S.row, justifyContent: "space-between", marginBottom: 6 } },
          h("div", { style: { flex: "1 1 150px" } },
            title ? h("div", { style: { fontWeight: 650, fontSize: 14, marginBottom: 2 } }, title) : null,
            sub ? h("div", { style: S.sub }, sub) : null,
          ),
          actions ? h("div", { style: S.row }, actions) : null,
        ) : null,
        children,
      );
    }

    function Empty({ title, desc, action }) {
      return h("div", { style: { ...S.softCard, textAlign: "center", padding: "18px 10px" } },
        h("div", { style: { fontWeight: 600 } }, title),
        desc ? h("div", { style: { ...S.sub, marginTop: 4 } }, desc) : null,
        action ? h("div", { style: { marginTop: 8 } }, action) : null,
      );
    }

    function splitList(value) {
      return String(value || "")
        .split(/[\n,，、;；]+/)
        .map((item) => item.trim())
        .filter(Boolean);
    }

    function ask(message) {
      try {
        return typeof window.confirm === "function" ? window.confirm(message) : false;
      } catch {
        return false;
      }
    }

    function citationCount(section) {
      const ids = new Set((section.citations || []).map(item => item.assetId).filter(Boolean));
      for (const match of String(section.body || "").matchAll(/\[\[cite:([a-z0-9_]+)\]\]/gi)) ids.add(match[1]);
      return ids.size;
    }

    function shortTime(value) {
      if (!value) return "";
      const date = new Date(value);
      if (Number.isNaN(date.getTime())) return String(value).slice(0, 16);
      return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
    }

    function Panel({ sessionId, remote }) {
      const [phase, setPhase] = React.useState("loading");
      const [error, setError] = React.useState("");
      const [notice, setNotice] = React.useState("");
      const [busy, setBusy] = React.useState(false);
      const [data, setData] = React.useState(null);
      const [bgId, setBgId] = React.useState(() => {
        try { return localStorage.getItem("dsh-novel-idole-bg") || "auto"; } catch { return "auto"; }
      });
      const [projectId, setProjectId] = React.useState("");
      const [subjects, setSubjects] = React.useState([]);
      const [cps, setCps] = React.useState([]);
      const [assets, setAssets] = React.useState([]);
      const [candidates, setCandidates] = React.useState([]);
      const [candidateNext, setCandidateNext] = React.useState("");
      const [candidateHasMore, setCandidateHasMore] = React.useState(false);
      const [claims, setClaims] = React.useState([]);
      const [events, setEvents] = React.useState([]);
      const [moments, setMoments] = React.useState([]);
      const [fanworks, setFanworks] = React.useState([]);
      const [fanStats, setFanStats] = React.useState(null);
      const [radar, setRadar] = React.useState(null);
      const [radarItems, setRadarItems] = React.useState([]);
      const [radarCursor, setRadarCursor] = React.useState("");
      const [radarHasMore, setRadarHasMore] = React.useState(false);
      const radarRef = React.useRef("");
      const [aliasText, setAliasText] = React.useState("");
      const [aliasRevision, setAliasRevision] = React.useState(1);
      const [summaryNotice, setSummaryNotice] = React.useState("");
      const [summaries, setSummaries] = React.useState([]);
      const [summaryDetail, setSummaryDetail] = React.useState(null);
      const [jobs, setJobs] = React.useState([]);
      const [sources, setSources] = React.useState([]);
      const [brief, setBrief] = React.useState(null);
      const [selectedAsset, setSelectedAsset] = React.useState(null);
      const [tab, selectTab] = React.useState("project");
      const [collectTab, setCollectTab] = React.useState("manual");
      const [preview, setPreview] = React.useState("");
      const [scenes, setScenes] = React.useState([]);
      const [briefs, setBriefs] = React.useState([]);
      const [review, setReview] = React.useState(null);
      const [inspected, setInspected] = React.useState([]);
      const briefAnchor = React.useRef(null);
      const sceneAnchor = React.useRef(null);
      const checkAnchor = React.useRef(null);
      const [profileId, setProfileId] = React.useState("");
      const [collecting, setCollecting] = React.useState(false);
      const scroll = React.useRef(null);
      const activeTab = React.useRef(tab);
      const setTab = (next) => {
        activeTab.current = next;
        selectTab(next);
        if (scroll.current) scroll.current.scrollTop = 0;
      };
      const goAssets = (view) => { setAssetView(view); setTab("assets"); };
      const goArchive = (view) => { setArchiveTab(view); setTab("archive"); };
      const [archiveTab, setArchiveTab] = React.useState("timeline");
      const [assetQuery, setAssetQuery] = React.useState("");
      const [assetPlatform, setAssetPlatform] = React.useState("");
      const [assetClass, setAssetClass] = React.useState("");
      const [assetView, setAssetView] = React.useState("library");
      const [showCreateProject, setShowCreateProject] = React.useState(false);
      const [showSubjectForm, setShowSubjectForm] = React.useState(false);
      const [identityCandidates, setIdentityCandidates] = React.useState([]);
      const [showCpForm, setShowCpForm] = React.useState(false);
      const [checkResult, setCheckResult] = React.useState(null);
      const [exportResult, setExportResult] = React.useState(null);
      const [form, setForm] = React.useState({
        project: { title: "", type: "cp", fandom: "" },
        subject: { name: "", kind: "person", aliases: "", uid: "", url: "", tags: "" },
        cp: { name: "", aliases: "", members: [], direction: "AB", tropes: "", dynamics: "", warnings: "" },
        profiles: {},
        scene: { goal: "", ids: [], chapter: 1, branch: "", povId: "", links: [], dirty: false },
        comparison: null,
        briefBranch: "",
        collect: { weibo: "", bilibili: "", web: "", kind: "search", type: "all", engine: "bing", biliKind: "search", webKind: "search", pages: 1, limit: 30 },
        manual: { text: "", urls: "", url: "", title: "" },
        claim: { statement: "", status: "reported", evidence: "", subjectId: "" },
        event: { date: "", title: "", type: "interaction", evidence: "", status: "reported" },
        fanwork: { urls: "" },
        check: { text: "" },
        settings: {
          maxPages: 3,
          maxAssetsPerRun: 60,
          minDelayMs: 2000,
          maxDelayMs: 4000,
          maxRuntimeMs: 300000,
          maxRequestsPerRun: 80,
          logDays: 14,
          cacheDays: 7,
          candidateDays: 14,
          adultEnabled: false,
          adultIntimacy: "blocked",
          summarizerEnabled: false,
          summarizerEndpoint: "",
          summarizerModel: "",
          summarizerKeyRef: "IDOLE_SUMMARIZER_API_KEY",
          summarizerTimeoutMs: 15000,
          disclaimerAck: false,
        },
      });

      const settingsDirty = React.useRef(false);
      const aliasesDirty = React.useRef(false);
      const setFormPart = (key, patch) => {
        if (key === "settings") settingsDirty.current = true;
        setForm(prev => ({ ...prev, [key]: { ...prev[key], ...patch } }));
      };
      const noticeTimer = React.useRef();
      const flash = (message) => {
        clearTimeout(noticeTimer.current);
        setNotice(message);
        noticeTimer.current = setTimeout(() => setNotice(""), 3600);
      };
      const loadSeq = React.useRef(0);
      const projectRef = React.useRef("");
      const drafts = React.useRef(new Map());
      const [pendingSwitch, setPendingSwitch] = React.useState("");
      const forms = React.useRef(new Map());
      const blankForm = React.useRef(form);
      const currentForm = React.useRef(form);
      currentForm.current = form;
      const detailSeq = React.useRef(0);
      const checkSeq = React.useRef(0);
      const [pendingExport, setPendingExport] = React.useState("");
      const [repairProject, setRepairProject] = React.useState(null);
      const [assetNext, setAssetNext] = React.useState("");
      const operations = React.useRef(0);
      const reload = async (pid) => {
        operations.current++;
        setBusy(true);
        try {
          return await loadAll(pid);
        } catch (e) {
          setError(String(e?.message ?? e));
          return false;
        } finally {
          if (--operations.current === 0) setBusy(false);
        }
      };
      const refresh = async () => {
        setError("");
        if (await reload()) flash("已刷新");
      };
      const run = async (fn, success = "") => {
        operations.current++;
        setBusy(true);
        setError("");
        try {
          const value = await fn();
          if (success && value) flash(success);
          return value;
        } catch (e) {
          setError(String(e?.message ?? e));
          return null;
        } finally {
          if (--operations.current === 0) setBusy(false);
        }
      };

      const loadAll = async (pid = projectRef.current) => {
        const seq = ++loadSeq.current;
        if (!remote) throw new Error("未连接到偶像插件，请检查插件是否启用并重新打开会话。");
        const status = unwrap(await remote.status(sessionId));
        if (!Array.isArray(status?.projects)) throw new Error("项目列表读取失败，请刷新后重试。");
        if (seq !== loadSeq.current) return false;
        const nextPid = pid || status.project?.projectId || "";
        const selectedProject = (status.projects || []).find(item => item.projectId === nextPid)
          || (status.project?.projectId === nextPid ? status.project : null);
        if (nextPid && !selectedProject) throw new Error("项目已不存在，请重新选择。");
        if (status.indexError && status.project?.projectId === nextPid) {
          setRepairProject(selectedProject);
          throw new Error(status.indexError);
        }
        const settings = status.settings || {};
        if (!settingsDirty.current) setForm((prev) => ({
          ...prev,
          settings: {
            ...prev.settings,
            maxPages: settings.limits?.maxPages ?? prev.settings.maxPages,
            maxAssetsPerRun: settings.limits?.maxAssetsPerRun ?? prev.settings.maxAssetsPerRun,
            minDelayMs: settings.limits?.minDelayMs ?? prev.settings.minDelayMs,
            maxDelayMs: settings.limits?.maxDelayMs ?? prev.settings.maxDelayMs,
            maxRuntimeMs: settings.limits?.maxRuntimeMs ?? prev.settings.maxRuntimeMs,
            maxRequestsPerRun: settings.limits?.maxRequestsPerRun ?? prev.settings.maxRequestsPerRun,
            autoClean: settings.retention?.auto === true,
            logDays: settings.retention?.logDays ?? prev.settings.logDays,
            cacheDays: settings.retention?.cacheDays ?? prev.settings.cacheDays,
            candidateDays: settings.retention?.candidateDays ?? prev.settings.candidateDays,
            adultEnabled: Boolean(settings.adult?.enabled),
            adultIntimacy: settings.adult?.intimacy || "blocked",
            summarizerEnabled: Boolean(settings.summarizer?.enabled),
            summarizerEndpoint: settings.summarizer?.endpoint || "",
            summarizerModel: settings.summarizer?.model || "",
            summarizerKeyRef: settings.summarizer?.keyRef || "IDOLE_SUMMARIZER_API_KEY",
            summarizerTimeoutMs: settings.summarizer?.timeoutMs || 15000,
            disclaimerAck: Boolean(settings.disclaimerAckAt),
          },
        }));
        const commitProject = () => {
          setInspected([]); setReview(null);
          setRepairProject(null);
          const previous = projectRef.current;
          if (previous !== nextPid) {
            detailSeq.current++;
            checkSeq.current++;
            if (previous) forms.current.set(previous, currentForm.current);
            const restored = forms.current.get(nextPid) || blankForm.current;
            setForm(current => ({ ...restored, project: blankForm.current.project, settings: current.settings }));
            setIdentityCandidates([]);
            setPreview("");
            setProfileId("");
            setShowSubjectForm(false);
            setShowCpForm(false);
            setShowCreateProject(false);
            setAssetView("library");
            setArchiveTab("timeline");
            if (!nextPid) setTab("project");
            if (scroll.current) scroll.current.scrollTop = 0;
            setCheckResult(null);
            setExportResult(null);
            setPendingExport("");
            setAssetPlatform(""); setAssetClass(""); setAssetQuery("");
            setSummaryDetail(null); setSummaryNotice(""); setNotice("");
            setBrief(drafts.current.get(nextPid) || null);
            setScenes([]); setBriefs([]);
            setSelectedAsset(null);
            setAssetNext("");
          }
          projectRef.current = nextPid;
          setData({ ...status, project: selectedProject, counts: previous === nextPid ? data?.counts : {} });
          setProjectId(nextPid);
        };
        if (!nextPid) {
          commitProject();
          setSubjects([]); setCps([]); setAssets([]); setClaims([]); setEvents([]); setMoments([]);
          setFanworks([]); setFanStats(null); setRadar(null); setRadarItems([]); setRadarCursor(""); setRadarHasMore(false); setSummaries([]); setSummaryDetail(null); setJobs([]); setBrief(null); setCandidates([]); setSources([]);
          setCandidateNext(""); setCandidateHasMore(false);
          setPhase("ready");
          return true;
        }
        const [subValue, cpValue, assetValue, candidateValue, claimValue, timelineValue, fanValue, jobValue, sourceValue, radarValue, summaryValue, sceneValue] = await Promise.all([
          remote.listSubjects(sessionId, { projectId: nextPid }),
          remote.listCps(sessionId, { projectId: nextPid }),
          Promise.resolve(remote.listAssets(sessionId, { projectId: nextPid, limit: 500 })).then(unwrap).catch(e => {
            if (seq === loadSeq.current && /索引|index\.json|assets[\\/]index/.test(e.message)) setRepairProject(selectedProject);
            throw e;
          }),
          remote.listCandidates(sessionId, { projectId: nextPid }),
          remote.listClaims(sessionId, { projectId: nextPid }),
          remote.timeline(sessionId, { projectId: nextPid }),
          remote.listFanworks(sessionId, { projectId: nextPid }),
          remote.listJobs(sessionId, { projectId: nextPid }),
          remote.listSources(sessionId, { projectId: nextPid }),
          remote.fanworkRadar(sessionId, { projectId: nextPid, view: "tags", limit: 10 }),
          remote.listSummaries(sessionId, { projectId: nextPid, limit: 20 }),
          Promise.resolve(remote.listScenes(sessionId, { projectId: nextPid })).then(unwrap)
            .catch(e => ({ scenes: [], loadError: e.message })),
        ]);
        if (seq !== loadSeq.current) return false;
        const loadedSubjects = unwrap(subValue).subjects || [];
        const loadedCps = unwrap(cpValue).cps || [];
        const loadedAssets = unwrap(assetValue).assets || [];
        const loadedCandidates = unwrap(candidateValue).candidates || [];
        const candidatePage = unwrap(candidateValue);
        const loadedClaims = unwrap(claimValue).claims || [];
        const timeline = unwrap(timelineValue);
        const loadedEvents = timeline.events || [];
        const loadedMoments = timeline.moments || [];
        const fan = unwrap(fanValue);
        const loadedFanworks = fan.fanworks || [];
        const loadedJobs = unwrap(jobValue).jobs || [];
        const loadedSources = unwrap(sourceValue).sources || [];
        const radarData = unwrap(radarValue);
        const loadedSummaries = unwrap(summaryValue).summaries || [];
        const loadedScenes = sceneValue.scenes || [];
        commitProject();
        setScenes(loadedScenes);
        if (sceneValue.loadError) setError("场景档案无法读取，未覆盖。" + sceneValue.loadError);
        setPreview("");
        setSummaries(loadedSummaries);
        setJobs(loadedJobs);
        setSources(loadedSources);
        setSubjects(loadedSubjects);
        setCps(loadedCps);
        setAssets(loadedAssets);
        setSelectedAsset(prev => {
          if (!prev) return null;
          const current = loadedAssets.find(item => item.assetId === prev.assetId);
          return current && !current.stale && current.hash === prev.hash ? { ...prev, ...current } : null;
        });
        setAssetNext(unwrap(assetValue).nextCursor || "");
        setCandidates(loadedCandidates);
        setCandidateNext(candidatePage.nextCursor || "");
        setCandidateHasMore(Boolean(candidatePage.hasMore));
        setClaims(loadedClaims);
        setEvents(loadedEvents);
        setMoments(loadedMoments);
        setFanworks(loadedFanworks);
        setFanStats(fan.stats || null);
        setRadar(radarData);
        radarRef.current = radarData.snapshotId || "";
        setRadarItems(radarData.items || []);
        setRadarCursor(radarData.nextCursor || "");
        setRadarHasMore(Boolean(radarData.hasMore));
        try {
          const aliases = unwrap(await remote.getRadarAliases(sessionId));
          if (seq !== loadSeq.current) return false;
          if (!aliasesDirty.current) {
            setAliasRevision(aliases.revision || 1);
            setAliasText((aliases.entries || []).map(entry => entry.from + " => " + entry.to).join("\n"));
          }
        } catch { /* 别名读取失败不阻塞主界面 */ }
        if (seq !== loadSeq.current) return false;
        let briefList = [];
        try {
          briefList = unwrap(await remote.listBriefs(sessionId, { projectId: nextPid })).briefs || [];
          if (seq !== loadSeq.current) return false;
          setBriefs(briefList);
          if (briefList.length) {
            const selected = briefList.find(row => row.briefId === brief?.briefId) || briefList[0];
            const latest = unwrap(await remote.getBrief(sessionId, { projectId: nextPid, briefId: selected.briefId })).brief;
            if (seq !== loadSeq.current) return false;
            setBrief(drafts.current.get(nextPid) || latest);
          } else {
            setBrief(drafts.current.get(nextPid) || null);
          }
        } catch (e) {
          if (seq !== loadSeq.current) return false;
          setError("简报读取失败，请刷新重试。" + e.message);
        }
        if (seq !== loadSeq.current) return false;
        setData((prev) => prev ? {
          ...prev,
          counts: {
            assets: unwrap(assetValue).total ?? loadedAssets.length,
            candidates: candidatePage.pending ?? loadedCandidates.filter((item) => item.status === "pending" || item.status === "risk").length,
            staleAssets: loadedAssets.filter((item) => item.stale).length,
            pendingClaims: loadedClaims.filter((item) => item.review === "pending").length,
            conflicts: loadedClaims.filter((item) => item.conflict).length,
            events: loadedEvents.length,
            fanworks: loadedFanworks.length,
            briefs: briefList.length,
          },
        } : prev);
        setPhase("ready");
        return true;
      };

      React.useEffect(() => {
        try { localStorage.setItem("dsh-novel-idole-bg", bgId); } catch { /* ignore */ }
      }, [bgId]);

      React.useEffect(() => {
        let active = true;
        loadAll().catch(e => {
          if (active) { setError(String(e?.message ?? e)); setPhase("error"); }
        });
        return () => {
          active = false;
          clearTimeout(noticeTimer.current);
          loadSeq.current++;
          detailSeq.current++;
          projectRef.current = "";
        };
      }, []);

      React.useEffect(() => {
        setSummaryDetail(null);
        setSummaryNotice("");
      }, [projectId]);

      const switchProject = async (pid) => {
        if (!pid || pid === projectId) return;
        if (drafts.current.has(projectId)) {
          setPendingSwitch(pid);
          return;
        }
        await run(() => loadAll(pid));
      };

      const createProject = async () => {
        if (!form.project.title.trim()) { setError("请填写项目标题。"); return; }
        if (drafts.current.has(projectId)) { setError("请先保存当前简报，再创建项目。"); return; }
        await run(async () => {
          const value = unwrap(await remote.createProject(sessionId, form.project));
          if (!value?.project?.projectId) throw new Error("未收到新项目编号，请先刷新确认。");
          setShowCreateProject(false);
          setFormPart("project", { title: "", fandom: "" });
          try {
            if (await loadAll(value.project.projectId)) {
              setTab("project");
              flash("项目已创建");
            }
          } catch (err) {
            throw new Error("项目已创建，加载失败。请刷新，不要重复创建。" + err.message);
          }
        });
      };

      const findIdentities = async () => {
        if (!form.subject.name.trim()) { setError("先填人物名再搜身份候选。"); return; }
        const value = await run(async () => unwrap(await remote.searchIdentities(sessionId, { projectId, query: form.subject.name.trim() })));
        if (projectRef.current === projectId) setIdentityCandidates(value?.candidates || []);
      };

      const applyIdentity = (candidate) => {
        setFormPart("subject", {
          name: candidate.displayName || form.subject.name,
          uid: candidate.uid || form.subject.uid,
          url: candidate.url || form.subject.url,
        });
        setIdentityCandidates([]);
      };

      const addSubject = async () => {
        if (!form.subject.name.trim()) { setError("先填人物名。"); return; }
        const alias = splitList(form.subject.aliases);
        const accounts = form.subject.uid.trim()
          ? [{ platform: "weibo", uid: form.subject.uid.trim(), url: form.subject.url.trim(), verified: false }]
          : form.subject.url.trim()
            ? [{ platform: "weibo", uid: "", url: form.subject.url.trim(), verified: false }]
            : [];
        const value = await run(async () => unwrap(await remote.saveSubject(sessionId, {
          projectId,
          name: form.subject.name.trim(),
          kind: form.subject.kind,
          aliases: alias,
          accounts,
          tags: splitList(form.subject.tags),
        })), "人物已保存");
        if (!value) return;
        setShowSubjectForm(false);
        setFormPart("subject", { name: "", aliases: "", uid: "", url: "", tags: "" });
        await reload();
      };

      const addCp = async () => {
        if (!form.cp.name.trim()) { setError("先填 CP 名。"); return; }
        const value = await run(async () => unwrap(await remote.saveCp(sessionId, {
          projectId,
          name: form.cp.name.trim(),
          aliases: splitList(form.cp.aliases),
          members: form.cp.members,
          direction: form.cp.direction,
          tropes: splitList(form.cp.tropes),
          dynamics: form.cp.dynamics,
          warnings: form.cp.warnings,
        })), "CP 已保存");
        if (!value) return;
        setShowCpForm(false);
        setFormPart("cp", { name: "", aliases: "", members: [], tropes: "", dynamics: "", warnings: "" });
        await reload();
      };

      const collection = () => {
        const cfg = form.collect;
        const kind = { weibo: cfg.kind, web: cfg.webKind, bilibili: cfg.biliKind }[collectTab];
        return { platform: collectTab, target: (cfg[collectTab] || "").trim(), kind,
          pages: Number(cfg.pages) || 1, limit: Number(cfg.limit) || 30,
          type: collectTab === "weibo" ? cfg.type : "all", engine: cfg.engine };
      };
      const saveCurrentSource = async () => {
        const { platform, kind, target, type, engine } = collection();
        if (!target) { setError("先填写采集目标，再保存为关注源。"); return; }
        const value = await run(async () => unwrap(await remote.saveSource(sessionId, {
          projectId,
          platform,
          kind,
          url: target,
          engine, type,
          title: target.slice(0, 80),
        })), "已保存关注源");
        if (value) await reload();
      };

      const checkSource = async (sourceId) => {
        const value = await run(async () => unwrap(await remote.startWatchlistCheck(sessionId, { projectId, sourceIds: [sourceId] })));
        if (!value) return;
        flash(`已启动检查：${value.jobs?.length || 0} 个任务；完成后去候选审阅`);
        await reload();
      };

      const cancelJob = async (jobId) => {
        const value = await run(async () => unwrap(await remote.cancelJob(sessionId, { jobId })), "已请求取消");
        if (value) await reload();
      };

      const collect = async () => {
        if (busy || collecting) return;
        const pid = projectRef.current;
        const cfg = collection();
        if (!cfg.target && cfg.kind !== "hot") { setError("请先填写采集目标。"); return; }
        setCollecting(true);
        setError("");
        try {
          const started = unwrap(await remote.startCollect(sessionId, { projectId, ...cfg }));
          if (projectRef.current !== pid) return;
          flash(`任务已提交：${started.jobId}`);
          let finalJob = null;
          for (let i = 0; i < 180; i += 1) {
            await new Promise((resolve) => setTimeout(resolve, 1000));
            if (projectRef.current !== pid) return;
            const current = unwrap(await remote.jobStatus(sessionId, { jobId: started.jobId })).job;
            if (projectRef.current !== pid) break;
            setJobs((prev) => [current, ...prev.filter((item) => item.jobId !== current.jobId)].slice(0, 6));
            if (["succeeded", "window-incomplete", "failed", "cancelled", "needs-login", "rate-limited", "blocked", "interrupted"].includes(current.status)) {
              finalJob = current;
              break;
            }
          }
          if (projectRef.current !== pid) return;
          if (finalJob) {
            const summary = finalJob.summary || finalJob.error || finalJob.status;
            if (["failed", "needs-login", "rate-limited", "blocked", "interrupted"].includes(finalJob.status)) setError(summary);
            else flash(summary);
          }
          if (!finalJob) flash("任务仍在后台运行，可刷新任务记录查看进度");
          if (await reload(pid) && projectRef.current === pid && finalJob?.candidateCount > 0 && activeTab.current === "collect") {
            goAssets("candidates");
          }
        } catch (error) {
          if (projectRef.current === pid) setError(String(error?.message ?? error));
        } finally {
          setCollecting(false);
        }
      };

      const loadMoreRadar = async () => {
        if (!radarHasMore || !radarCursor || !radar) return;
        const pid = projectId;
        const snapshot = radar.snapshotId;
        const value = await run(async () => unwrap(await remote.fanworkRadar(sessionId, {
          projectId,
          view: "tags",
          limit: 10,
          cursor: radarCursor,
          asOf: radar.asOf,
          window: radar.scope?.window || "90d",
          status: radar.scope?.status || "all",
        })));
        if (!value || projectRef.current !== pid || radarRef.current !== snapshot) return;
        setRadarItems((prev) => {
          const seen = new Set(prev.map((item) => item.key || item.tag));
          return [...prev, ...(value.items || []).filter((item) => !seen.has(item.key || item.tag))];
        });
        setRadarCursor(value.nextCursor || "");
        setRadarHasMore(Boolean(value.hasMore));
      };

      const saveAliases = async () => {
        const pid = projectId;
        const lines = String(aliasText || "").split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
        const entries = [];
        for (const line of lines) {
          const parts = line.split("=>").map((item) => item.trim());
          if (parts.length !== 2 || !parts[0] || !parts[1]) { setError(`别名行格式应为「原标签 => 归一标签」：${line}`); return; }
          entries.push({ from: parts[0], to: parts[1] });
        }
        const value = await run(async () => unwrap(await remote.saveRadarAliases(sessionId, { expectedRevision: aliasRevision, entries })), "别名已保存");
        if (!value || projectRef.current !== pid) return;
        aliasesDirty.current = false;
        setAliasRevision(value.revision || aliasRevision + 1);
        setAliasText((value.entries || []).map((entry) => `${entry.from} => ${entry.to}`).join("\n"));
        await reload();
      };

      const loadSummaryDetail = async (summaryId) => {
        const pid = projectId;
        const value = await run(async () => unwrap(await remote.getSummary(sessionId, { projectId, summaryId })));
        if (value && projectRef.current === pid) setSummaryDetail(value.summary);
      };

      const applyRadarToBrief = async () => {
        if (drafts.current.has(projectId)) { setError("请先保存分节编辑。"); return; }
        if (!brief?.briefId) { setError("先生成一份简报，再填入雷达快照。"); return; }
        const value = await run(async () => unwrap(await remote.applyBriefRadar(sessionId, {
          projectId,
          briefId: brief.briefId,
          expectedRevision: brief.revision,
          snapshotId: radar?.snapshotId || "",
          asOf: radar?.asOf || "",
          window: radar?.scope?.window || "90d",
          status: radar?.scope?.status || "all",
        })));
        if (!value || projectRef.current !== projectId || drafts.current.has(projectId)) return;
        showBrief(value.brief);
        flash(value.alreadyApplied ? "该雷达快照已在简报中" : "已填入雷达快照");
      };

      const summarizeFanwork = async (fanwork) => {
        const pid = projectId;
        setSummaryNotice("");
        setSummaryDetail(null);
        const options = { projectId, sourceRefs: [{ kind: "fanwork", id: fanwork.fanworkId }] };
        const value = await run(async () => {
          const preview = unwrap(await remote.startSummarize(sessionId, { ...options, previewOnly: true }));
          if (preview.status !== "preview") return preview;
          if (projectRef.current !== pid || !preview.digest || !ask(
            "确认将以下字段发送给 " + preview.endpoint + " 的 " + preview.model + "？\n" +
            JSON.stringify(preview.preview, null, 2))) return null;
          return unwrap(await remote.startSummarize(sessionId, { ...options, digest: preview.digest }));
        });
        if (!value || projectRef.current !== pid) return;
        if (value.status !== "queued") {
          setSummaryNotice(value.warnings?.[0]?.message || (value.status === "disabled" ? "摘要器未开启，去设置里启用并配置 key 环境变量。" : `摘要未启动：${value.reasonCode || value.status}`));
          return;
        }
        setSummaryNotice(`摘要任务已启动：${value.jobId}，等待结果…`);
        for (let i = 0; i < 60; i += 1) {
          await new Promise((resolve) => setTimeout(resolve, 1000));
          if (projectRef.current !== pid) return;
          let job;
          try {
            job = unwrap(await remote.jobStatus(sessionId, { jobId: value.jobId })).job;
          } catch {
            break;
          }
          if (projectRef.current !== pid) return;
          if (!job) break;
          if (["succeeded", "partial", "rate-limited", "failed", "cancelled", "interrupted"].includes(job.status)) {
            setSummaryNotice(job.summary || job.error || `摘要任务：${job.status}`);
            await reload();
            break;
          }
        }
      };

      const scanFanworks = async () => {
        const urls = splitList(form.fanwork.urls);
        if (urls.length !== 1) { setError("一次只支持一个 AO3/LOFTER 链接；多个请拆开扫描。"); return; }
        const value = await run(async () => unwrap(await remote.scanFanworks(sessionId, { projectId, url: urls[0] })), "");
        if (!value) return;
        if (value.errors?.length) setError(value.errors.map((item) => `${item.url}：${item.error}`).join("；"));
        else flash(`已加入候选 ${value.candidates?.length || 0} 条；去「素材 → 候选」审阅`);
        if (await reload() && value.candidates?.length && ["collect", "fanworks"].includes(activeTab.current)) goAssets("candidates");
      };

      const ingestManual = async () => {
        const cfg = form.manual;
        if (!cfg.text.trim() && !cfg.urls.trim()) { setError("先贴文本或链接。"); return; }
        const value = await run(async () => unwrap(await remote.ingestManual(sessionId, {
          projectId,
          text: cfg.text.trim(),
          urls: cfg.urls.split(/\r?\n/).map(url => url.trim()).filter(Boolean),
          url: cfg.url.trim(),
          title: cfg.title.trim(),
        })));
        if (!value || projectRef.current !== projectId) return;
        const urls = cfg.urls.split(/\r?\n/).map(url => url.trim()).filter(Boolean);
        const failed = new Set(value.failedIndices || (value.errors?.length ? urls.map((_, i) => i) : []));
        const duplicates = (value.duplicates || []).map(item => item.status || "已入库");
        const added = value.assets?.length || 0;
        const pending = value.candidates?.length || 0;
        if (added || pending || duplicates.length) {
          flash(["笔记入库 " + added + " 条", "网页进入候选 " + pending + " 条",
            duplicates.length ? "重复 " + duplicates.length + " 条（" + duplicates.join("、") + "）" : ""].filter(Boolean).join("，"));
        }
        setForm(current => current.manual !== cfg ? current : { ...current, manual: {
          ...(added ? { text:"", title:"", url:"" } : cfg),
          urls: urls.filter((_, index) => failed.has(index)).join("\n"),
        } });
        const loaded = await reload();
        if (loaded && !failed.size && activeTab.current === "collect" && (pending || added)) {
          setAssetQuery(""); setAssetClass(""); setAssetPlatform("");
          setSelectedAsset(null);
          goAssets(pending ? "candidates" : "library");
        }
        if (failed.size) setError("以下链接未导入，已保留供重试。" +
          (value.errors || []).map(item => " 第 " + (item.index + 1) + " 条 " + item.error).join(" "));
      };

      const updateAsset = async (assetId, patch) => {
        const value = await run(async () => unwrap(await remote.updateAsset(sessionId, { projectId, assetId, patch })), "素材已更新");
        if (!value) return;
        await reload();
        if (projectRef.current === projectId && selectedAsset?.assetId === assetId) setSelectedAsset(value.asset);
      };

      const deleteAsset = async (assetId) => {
        if (!ask("删除这条素材？引用它的说法会标记为来源失效。")) return;
        const value = await run(async () => unwrap(await remote.deleteAsset(sessionId, { projectId, assetId })), "素材已删除");
        if (!value) return;
        detailSeq.current++;
        if (form.scene.ids.includes(assetId)) toggleScene(assetId);
        setSelectedAsset(null);
        await reload();
      };

      const saveClaim = async () => {
        if (!form.claim.statement.trim()) { setError("先写一条说法。"); return; }
        const value = await run(async () => unwrap(await remote.saveClaim(sessionId, {
          projectId,
          statement: form.claim.statement.trim(),
          status: form.claim.status,
          subjectId: form.claim.subjectId,
          evidence: splitList(form.claim.evidence),
        })), "说法已保存");
        if (!value) return;
        setFormPart("claim", { statement: "", evidence: "" });
        await reload();
      };

      const reviewClaim = async (claimId, review) => {
        const value = await run(async () => unwrap(await remote.reviewClaim(sessionId, { projectId, claimId, review })));
        if (value?.claim?.review === "pending" && review === "confirmed") {
          setError("缺少有效证据，说法仍为待审。请先补充本项目的有效素材。");
        } else if (value) flash(review === "rejected" ? "已拒绝" : "已接受");
        if (value && await reload() && comparison?.claim.claimId === claimId && !comparison.dirty) {
          await compare(claimId, true, comparison.branch);
        }
      };

      const saveEvent = async () => {
        if (!form.event.title.trim()) { setError("先写事件标题。"); return; }
        const value = await run(async () => unwrap(await remote.saveEvent(sessionId, {
          projectId,
          date: form.event.date,
          title: form.event.title.trim(),
          type: form.event.type,
          evidence: splitList(form.event.evidence),
          status: form.event.status,
        })), "事件已保存");
        if (!value) return;
        setFormPart("event", { title: "", evidence: "" });
        await reload();
      };

      const showBrief = next => {
        setReview(null); setExportResult(null); setPendingExport("");
        setBrief(next);
        setBriefs(items => [{ briefId: next.briefId, title: next.title, revision: next.revision,
          generatedAt: next.generatedAt }, ...items.filter(item => item.briefId !== next.briefId)]);
      };
      const generateBrief = async () => {
        if (drafts.current.has(projectId)) { setError("请先保存分节编辑。"); return; }
        const cpId = cps.find(cp => cp.cpId === profileId)?.cpId || cps[0]?.cpId;
        const value = await run(async () => unwrap(await remote.brief(sessionId, { projectId, cpId, branch: form.briefBranch.trim() })), "简报已生成");
        if (!value || projectRef.current !== projectId || drafts.current.has(projectId)) return;
        setExportResult(null);
        setPendingExport("");
        showBrief(value.brief);
        setData(prev => ({ ...prev, counts: { ...prev.counts, briefs: (prev.counts?.briefs || 0) + 1 } }));
        setTab("prepare");
      };

      const editSection = (sectionId, transform) => {
        if (!brief || brief.projectId !== projectId || projectRef.current !== projectId) return;
        const draft = drafts.current.get(projectId) || brief;
        const sections = draft.sections.map(section => section.id === sectionId && !section.locked
          ? { ...section, body: transform(section.body), edited: true } : section);
        const next = { ...draft, sections };
        setReview(null);
        drafts.current.set(projectId, next);
        setBrief(next);
      };

      const updateBriefSection = (id, body) => editSection(id, () => body);
      const keepOnlySourced = id => editSection(id, body => String(body || "").split("\n")
        .filter(line => !line.trim() || line.startsWith("#") || line.includes("[[cite:")).join("\n"));

      const saveBriefSections = async (confirmSources = false) => {
        if (!brief || brief.projectId !== projectId || projectRef.current !== projectId) return false;
        const draft = drafts.current.get(projectId) || brief;
        const value = await run(async () => unwrap(await remote.saveBrief(sessionId, {
          projectId,
          briefId: draft.briefId,
          title: draft.title,
          expectedRevision: draft.revision,
          sections: draft.sections,
          markdown: draft.sections?.length ? undefined : draft.markdown,
          citations: draft.citations,
          warnings: draft.warnings,
          confirmSources: confirmSources === true,
        })), "简报已保存");
        if (!value || projectRef.current !== projectId) return false;
        if (drafts.current.has(projectId) && drafts.current.get(projectId) !== draft) return false;
        drafts.current.delete(projectId);
        showBrief(value.brief);
        return value.brief;
      };

      const finishSwitch = async (save) => {
        if (save && !await saveBriefSections()) return;
        if (projectRef.current !== projectId) return;
        if (await run(() => loadAll(pendingSwitch))) {
          drafts.current.delete(projectId);
          setPendingSwitch("");
        }
      };

      const loadMoreAssets = async () => {
        const seq = loadSeq.current;
        const page = await run(async () => unwrap(await remote.listAssets(sessionId, { projectId, cursor: assetNext, limit: 500 })));
        if (!page || projectRef.current !== projectId || seq !== loadSeq.current) return;
        setAssets(prev => [...prev, ...page.assets]);
        setAssetNext(page.nextCursor || "");
        setData(prev => ({...prev,counts:{...prev.counts,assets:page.total ?? assets.length + page.assets.length}}));
      };

      const doExport = async (format, choice) => {
        if (busy || projectRef.current !== projectId) return;
        setExportResult(null);
        let selected = brief;
        if (drafts.current.has(projectId) && ["markdown", "json"].includes(format)) {
          if (!choice) { setPendingExport(format); return; }
          if (choice === "save") {
            selected = await saveBriefSections();
            if (!selected) return;
          }
        }
        setPendingExport("");
        const value = await run(async () => unwrap(await remote.export(sessionId, {
          projectId, format, briefId:selected?.briefId, expectedRevision:selected?.revision,
        })));
        if (value && projectRef.current === projectId) setExportResult(value);
      };

      const doCheck = async () => {
        const seq = ++checkSeq.current;
        setCheckResult(null);
        if (!form.check.text.trim()) { setError("先贴要检查的文本。"); return; }
        const value = await run(async () => {
          const result = unwrap(await remote.check(sessionId, { projectId, text: form.check.text }));
          if (typeof result?.ok !== "boolean" || !Array.isArray(result.findings)) throw new Error(result?.message || "检查未完成。");
          return result;
        });
        if (value && seq === checkSeq.current && projectRef.current === projectId) setCheckResult(value);
      };

      const cleanup = async () => {
        const preview = await run(async () => unwrap(await remote.cleanup(sessionId, {})));
        if (!preview || !ask("按已保存设置清理整个工作区的过期数据？日志 " + preview.logs + " 个，缓存 " +
          preview.cache + " 个，重复或已丢弃的候选 " + preview.candidates + " 条。确认后不可撤销。")) return;
        const result = await run(async () => unwrap(await remote.cleanup(sessionId, {confirm:true})));
        if (result) await reload();
      };

      const repair = async () => {
        const target = repairProject;
        if (!target || !ask("先备份「" + target.title + "」的索引，再按现有素材明细重建？")) return;
        const result = await run(async () => unwrap(await remote.rebuildAssetIndex(sessionId, {projectId:target.projectId,confirm:true})));
        if (result) {
          await run(() => loadAll(target.projectId));
          flash("已重建 " + result.count + " 条，备份在 " + result.backup);
        }
      };
      const repairButton = repairProject ? h(Button, {onClick:repair, disabled:busy}, "备份并重建「" + repairProject.title + "」索引") : null;

      const saveSettings = async () => {
        const value = await run(async () => unwrap(await remote.saveSettings(sessionId, {
          limits: {
            maxPages: Number(form.settings.maxPages) || 3,
            maxAssetsPerRun: Number(form.settings.maxAssetsPerRun) || 60,
            minDelayMs: Number(form.settings.minDelayMs) || 2000,
            maxDelayMs: Number(form.settings.maxDelayMs) || 4000,
            maxRuntimeMs: Number(form.settings.maxRuntimeMs) || 300000,
            maxRequestsPerRun: Number(form.settings.maxRequestsPerRun) || 80,
          },
          retention: {
            auto: Boolean(form.settings.autoClean),
            logDays: Number(form.settings.logDays) || 14,
            cacheDays: Number(form.settings.cacheDays) || 7,
            candidateDays: Number(form.settings.candidateDays) || 14,
          },
          adult: {
            enabled: Boolean(form.settings.adultEnabled),
            intimacy: form.settings.adultIntimacy === "allowed" ? "allowed" : "blocked",
          },
          summarizer: {
            enabled: Boolean(form.settings.summarizerEnabled),
            endpoint: form.settings.summarizerEndpoint,
            model: form.settings.summarizerModel,
            keyRef: form.settings.summarizerKeyRef,
            timeoutMs: Number(form.settings.summarizerTimeoutMs) || 15000,
          },
          disclaimerAckAt: form.settings.disclaimerAck ? new Date().toISOString() : "",
        })), "设置已保存");
        if (value) { settingsDirty.current = false; await reload(); }
      };

      const browserLogin = async () => {
        const value = await run(async () => unwrap(await remote.browserLogin(sessionId, { url: "https://m.weibo.cn/" })), "登录窗口已打开");
        if (value) flash(value.hint || "登录窗口已打开");
        await reload();
      };

      const browserStatus = async () => {
        await run(async () => { unwrap(await remote.browserStatus(sessionId)); }, "");
        await reload();
      };

      const browserStop = async () => {
        const value = await run(async () => unwrap(await remote.browserStop(sessionId)));
        if (value?.stopped) flash("浏览器已关闭");
        else if (value?.reason === "pid-mismatch") setError("未关闭：进程核验不匹配（PID 可能已被复用）。");
        else if (value?.reason === "stale") flash("浏览器已经退出。");
        await reload();
      };

      const reviewCandidate = async (candidateId, action) => {
        if (action === "clear-risk" && !ask("已人工核对风险，确认解除标记？待审记录仍需单独入库，已入库记录将恢复摘要资格。")) return;
        const value = await run(async () => unwrap(await remote.reviewCandidates(sessionId, {
          projectId,
          candidateIds: [candidateId],
          action,
        })));
        if (!value || projectRef.current !== projectId) return;
        const result = value.results?.find(item => item.candidateId === candidateId);
        if (!result || result.error) { setError(result?.error || "未收到审核结果。"); return; }
        flash({ promote:"已入库", discard:"已丢弃", "mark-risk":"已标风险", "clear-risk":"已解除风险标记" }[action]);
        await reload();
      };

      const loadMoreCandidates = async () => {
        if (!candidateNext) return;
        const seq = loadSeq.current;
        const value = await run(async () => unwrap(await remote.listCandidates(sessionId, { projectId, cursor: candidateNext })));
        if (!value || projectRef.current !== projectId || seq !== loadSeq.current) return;
        setCandidates((prev) => [...prev, ...(value.candidates || [])]);
        setCandidateNext(value.nextCursor || "");
        setCandidateHasMore(Boolean(value.hasMore));
      };

      const filteredAssets = React.useMemo(() => assets.filter((asset) => {
        if (assetPlatform && asset.platform !== assetPlatform) return false;
        if (assetClass && asset.classification !== assetClass) return false;
        if (assetQuery.trim()) {
          const q = assetQuery.trim().toLowerCase();
          return [asset.title, asset.excerpt, asset.authorName, ...(asset.tags || [])].join(" ").toLowerCase().includes(q);
        }
        return true;
      }), [assets, assetPlatform, assetClass, assetQuery]);

      const openAsset = async asset => {
        const request = ++detailSeq.current;
        setSelectedAsset(asset);
        goAssets("library");
        try {
          const full = unwrap(await remote.getAsset(sessionId, { projectId, assetId: asset.assetId }));
          if (projectRef.current !== projectId || detailSeq.current !== request) return;
          if (full.asset?.assetId !== asset.assetId || full.asset.projectId !== projectId) throw new Error("素材不属于当前项目。");
          setSelectedAsset(full.asset);
        } catch (e) {
          if (projectRef.current === projectId && detailSeq.current === request) {
            setSelectedAsset(null);
            setError("无法打开素材，请刷新后重试。" + e.message);
          }
        }
      };
      const assetName = asset => asset.title || asset.context?.title || asset.excerpt?.slice(0, 36) || asset.assetId;
      const evidenceTarget = React.useRef(null);
      const linkEvidence = (key, asset) => {
        const ids = new Set(splitList(form[key].evidence));
        ids.add(asset.assetId);
        if (ids.size > 30) { setError("每条记录最多关联 30 条素材。"); return; }
        setFormPart(key, { evidence: [...ids].join(",") });
        goArchive(key === "claim" ? "claims" : "timeline");
        flash("已关联素材，原有内容已保留");
        window.requestAnimationFrame?.(() => evidenceTarget.current?.focus());
      };
      const evidencePicker = key => {
        const ids = splitList(form[key].evidence);
        return h("div", { style: { marginBottom: 8 } },
          h(Field, { label: "关联证据" }, h("select", { value: "", style: S.input, disabled: busy || ids.length >= 30,
            onChange: e => setFormPart(key, { evidence: [...ids, e.target.value].join(",") }) },
            h("option", { value: "", disabled: true }, "从已加载的正式素材中选择"),
            assets.filter(a => !a.stale && !ids.includes(a.assetId)).map(a => h("option", { key: a.assetId, value: a.assetId }, assetName(a))))),
          ids.map(id => {
            const a = assets.find(item => item.assetId === id);
            return h("div", { key: id, className: "idole-row", style: S.softCard },
              h("span", { title: id, style: { flex: 1 } }, a ? assetName(a) : id),
              h(Tool, { name: "close", label: "移除证据 " + id, onClick: () => setFormPart(key, { evidence: ids.filter(x => x !== id).join(",") }) }));
          }),
          h("details", null, h("summary", { style: S.sub }, "按素材 ID 关联"),
            h("input", { style: S.input, "aria-label": "证据 ID（逗号分隔）", value: form[key].evidence, onChange: e => setFormPart(key, { evidence: e.target.value }) })));
      };

      const selectedFull = selectedAsset || null;
      const theme = BG_THEMES.find((item) => item.id === bgId) || BG_THEMES[0];
      const rootStyle = { ...S.root, background: theme.bg };
      const browser = data?.browser || { running: false };
      const counts = data?.counts || {};

      const tabs = [["project", "项目"], ["collect", "采集"], ["assets", "素材"], ["archive", "档案"], ["fanworks", "同人"], ["prepare", "准备"]];
      const renderHeader = () => h("div", { style: { flexShrink: 0, background: C.card, borderBottom: "1px solid " + C.line } },
        h("div", { style: { display: "flex", gap: 5, alignItems: "center", padding: "9px 10px" } },
          h("span", { style: { display: "grid", placeItems: "center", flex: "0 0 30px", height: 30, background: "linear-gradient(135deg,#bf73a5,#7651b2)", color: "white", borderRadius: 9 }, title: "偶像二创 v" + VERSION }, icon("star", 18)),
          projectId ? h("select", {
            style: { ...S.input, flex: 1, fontSize: 14, fontWeight: 600, padding: "4px", textOverflow: "ellipsis", borderColor: "transparent" },
            value: projectId, "aria-label": "切换项目", disabled: busy || Boolean(pendingSwitch),
            onChange: e => switchProject(e.target.value),
          }, data.projects.map(project => h("option", { key: project.projectId, value: project.projectId }, project.title)))
            : h("strong", { style: { fontSize: 15, flex: 1, marginLeft: 4 } }, "偶像二创"),
          projectId ? h(Tool, { name: "plus", label: "新建项目", disabled: busy || Boolean(pendingSwitch), onClick: () => {
            setShowCreateProject(!showCreateProject);
            setTab("project");
          } }) : null,
          h(Tool, { name: "refresh", label: "刷新", disabled: busy || phase === "loading", onClick: refresh }),
          phase === "ready" ? h(Tool, { name: "settings", label: "设置与底色", "aria-pressed": tab === "settings",
            style: tab === "settings" ? { background: C.accentSoft, color: C.accent } : {},
            onClick: () => setTab(tab === "settings" ? "project" : "settings") }) : null,
        ),
        projectId ? h("nav", { className: "idole-nav", "aria-label": "偶像工作台" }, tabs.map(([id, label]) =>
          h("button", { type: "button", key: id, "aria-pressed": tab === id, onClick: () => setTab(id) }, label, icon(id)))) : null,
      );

      const renderCreate = () => h(Card, { title: projectId ? "新建项目" : "建立第一份创作档案",
        sub: "人物、素材和简报按项目分开保存。", actions: projectId ? h(Tool, { name: "close", label: "取消新建", onClick: () => setShowCreateProject(false) }) : null },
        h("form", { onSubmit: e => { e.preventDefault(); if (!busy) return createProject(); } },
          h(Field, { label: "项目标题" }, h("input", { style: S.input, maxLength: 80, value: form.project.title, placeholder: "例：雾港来信", onChange: e => setFormPart("project", { title: e.target.value }) })),
          h("div", { style: { display: "grid", gridTemplateColumns: "90px 1fr", gap: 8 } },
            h(Field, { label: "类型" }, h("select", { style: S.input, value: form.project.type, onChange: e => setFormPart("project", { type: e.target.value }) },
              h("option", { value: "solo" }, "单人"), h("option", { value: "group" }, "团体"), h("option", { value: "cp" }, "CP"))),
            h(Field, { label: "圈层（可选）" }, h("input", { style: S.input, value: form.project.fandom, maxLength: 80, placeholder: "乐队、影视、体育…", onChange: e => setFormPart("project", { fandom: e.target.value }) })),
          ),
          h(Button, { type: "submit", kind: "primary", style: { width: "100%", marginTop: 8 }, disabled: busy }, busy ? "请稍候…" : "创建项目"),
        ),
      );

      const renderProject = () => {
        if (!projectId) return h("div", { style: { maxWidth: 480, margin: "0 auto" } },
          h("div", { style: { padding: "14px 4px 18px" } },
            h("div", { style: { fontSize: 20, fontWeight: 700, marginBottom: 6 } }, "从一条笔记开始写"),
            h("div", { style: S.sub }, "先记下打动你的细节，再把出处连到人物和时间线。写下一场戏时，可以只挑需要的资料。"),
          ),
          renderCreate(),
          h("div", { style: { ...S.sub, textAlign: "center" } }, "手写笔记无需登录 · 资料保存在当前工作区"),
        );
        const project = data.project;
        const actions = [
          ["素材 " + counts.assets, () => goAssets("library")],
          ["候选 " + counts.candidates, () => goAssets("candidates")],
          ["待审说法 " + counts.pendingClaims, () => goArchive("claims")],
          ["简报 " + counts.briefs, () => setTab("prepare")],
        ];
        return h("div", null,
          showCreateProject ? renderCreate() : null,
          h("div", { style: { ...S.card, background: "linear-gradient(120deg," + C.accentSoft + "," + C.card + ")" } },
            h("div", { style: { ...S.row, justifyContent: "space-between", marginBottom: 8 } },
              h("strong", { style: { fontSize: 15 } }, "创作进度"),
              h("span", { style: S.sub }, [{ solo: "单人", cp: "CP", group: "团体" }[project.type], project.fandom].filter(Boolean).join(" · "))),
            h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 } },
              actions.map(([label, action]) => h(Button, { key: label, onClick: action, className: "idole-action", style: { justifyContent: "space-between", padding: "7px 9px" } }, label, icon("arrow", 14)))),
            h("div", { style: { ...S.row, marginTop: 12 } },
              h(Button, { kind: "primary", onClick: () => { setCollectTab("manual"); setTab("collect"); } }, "记一条素材"),
              h(Button, { onClick: () => setTab("prepare") }, "准备本场戏")),
            counts.staleAssets ? h("div", { style: S.sub }, "已加载素材中有 " + counts.staleAssets + " 条来源失效") : null,
          ),
          h(Card, { title: "人物", sub: "明星/团体；微博 uid 用于主页采集。", actions: h(Button, { onClick: () => setShowSubjectForm((v) => !v) }, showSubjectForm ? "收起" : "+ 人物") },
            showSubjectForm ? h("div", { style: { ...S.softCard, marginBottom: 8 } },
              h("div", { style: { display: "grid", gridTemplateColumns: "1fr 90px", gap: 6 } },
                h(Field, { label: "名字" }, h("input", { style: S.input, value: form.subject.name, onChange: (e) => setFormPart("subject", { name: e.target.value }) })),
                h(Field, { label: "类型" }, h("select", { style: S.input, value: form.subject.kind, onChange: (e) => setFormPart("subject", { kind: e.target.value }) }, h("option", { value: "person" }, "个人"), h("option", { value: "group" }, "团体"))),
              ),
              h(Field, { label: "别名（逗号/顿号分隔）" }, h("input", { style: S.input, value: form.subject.aliases, onChange: (e) => setFormPart("subject", { aliases: e.target.value }) })),
              h("div", { style: { ...S.row, marginBottom: 6 } },
                h(Button, { kind: "ghost", onClick: findIdentities, disabled: busy }, "搜索身份候选"),
                h("span", { style: S.sub }, "从已入库作者/候选作者里找，不会自动确认。"),
              ),
              identityCandidates.length ? h("div", { style: { ...S.softCard, marginBottom: 6 } },
                identityCandidates.map((candidate) => h("div", { key: candidate.candidateId, style: { ...S.row, justifyContent: "space-between", padding: "3px 0" } },
                  h("span", null, `${candidate.displayName || "未命名"}${candidate.uid ? ` · uid ${candidate.uid}` : ""}`),
                  h(Button, { kind: "ghost", onClick: () => applyIdentity(candidate) }, "用这个"),
                )),
              ) : null,
              h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 } },
                h(Field, { label: "微博 UID" }, h("input", { style: S.input, value: form.subject.uid, placeholder: "数字 uid", onChange: (e) => setFormPart("subject", { uid: e.target.value }) })),
                h(Field, { label: "主页链接" }, h("input", { style: S.input, value: form.subject.url, placeholder: "https://weibo.com/u/...", onChange: (e) => setFormPart("subject", { url: e.target.value }) })),
              ),
              h(Field, { label: "标签（可选）" }, h("input", { style: S.input, value: form.subject.tags, placeholder: "演员、舞者、赛车", onChange: (e) => setFormPart("subject", { tags: e.target.value }) })),
              h(Button, { kind: "primary", onClick: addSubject, disabled: busy }, "保存人物"),
            ) : null,
            subjects.length ? subjects.map((subject) => h("div", { key: subject.subjectId, style: { ...S.softCard, display: "flex", justifyContent: "space-between", gap: 6 } },
              h("div", null,
                h("div", { style: { fontWeight: 600 } }, `${subject.name}${subject.kind === "group" ? " · 团体" : ""}`),
                h("div", { style: S.sub }, [subject.aliases?.join("、"), subject.works?.length ? `作品：${subject.works.map((w) => w.title).join("、")}` : "", subject.accounts?.[0]?.uid ? `微博 ${subject.accounts[0].uid}` : ""].filter(Boolean).join(" · ") || "还没有别名/账号"),
              ),
              h(Button, { kind: "ghost", disabled: busy, onClick: async () => { if (!ask(`删除人物 ${subject.name}？`)) return; const ok = await run(async () => unwrap(await remote.deleteSubject(sessionId, { projectId, subjectId: subject.subjectId })), "已删除"); if (ok) await reload(); } }, "删除"),
            )) : h("div", { style: S.sub }, "还没有人物。"),
          ),
          h(Card, { title: "CP", sub: "在「档案」中编辑方向、关系和雷点。", actions: h(Button, { onClick: () => setShowCpForm((v) => !v) }, showCpForm ? "收起" : "+ CP") },
            showCpForm ? h("div", { style: { ...S.softCard, marginBottom: 8 } },
              h(Field, { label: "CP 名" }, h("input", { style: S.input, value: form.cp.name, onChange: (e) => setFormPart("cp", { name: e.target.value }) })),
              h(Field, { label: "别名" }, h("input", { style: S.input, value: form.cp.aliases, onChange: (e) => setFormPart("cp", { aliases: e.target.value }) })),
              h(Field, { label: "成员（可多选）" }, h("select", { multiple: true, style: { ...S.input, minHeight: 70 }, value: form.cp.members, onChange: (e) => setFormPart("cp", { members: [...e.target.selectedOptions].map((item) => item.value) }) },
                subjects.map((subject) => h("option", { key: subject.subjectId, value: subject.subjectId }, subject.name)),
              )),
              h("div", { style: { display: "grid", gridTemplateColumns: "90px 1fr", gap: 6 } },
                h(Field, { label: "方向" }, h("input", { style: S.input, value: form.cp.direction, onChange: (e) => setFormPart("cp", { direction: e.target.value }) })),
                h(Field, { label: "标签（逗号分隔）" }, h("input", { style: S.input, value: form.cp.tropes, placeholder: "双强、宿敌、年下", onChange: (e) => setFormPart("cp", { tropes: e.target.value }) })),
              ),
              h(Field, { label: "关系动态" }, h("textarea", { style: S.textarea, value: form.cp.dynamics, onChange: (e) => setFormPart("cp", { dynamics: e.target.value }) })),
              h(Field, { label: "雷点/注意" }, h("textarea", { style: { ...S.textarea, minHeight: 44 }, value: form.cp.warnings, onChange: (e) => setFormPart("cp", { warnings: e.target.value }) })),
              h(Button, { kind: "primary", onClick: addCp, disabled: busy }, "保存 CP"),
            ) : null,
            cps.length ? cps.map((cp) => h("div", { key: cp.cpId, style: S.softCard },
              h("div", { style: { fontWeight: 600 } }, `${cp.name}${cp.direction ? ` · ${cp.direction}` : ""}`),
              h("div", { style: S.sub }, [cp.aliases?.join("、"), cp.members?.length ? `成员 ${cp.members.length}` : "", cp.tropes?.length ? cp.tropes.join("、") : ""].filter(Boolean).join(" · ") || "还没有标签"),
              cp.dynamics ? h("div", { style: { ...S.sub, marginTop: 3 } }, cp.dynamics) : null,
            )) : h("div", { style: S.sub }, "还没有 CP。"),
          ),
          h("details", { style: { ...S.card, ...S.sub } },
            h("summary", null, "项目声明与管理"),
            h("p", null, project.disclaimer),
            h(Button, { kind: "danger", disabled: busy || Boolean(pendingSwitch), onClick: async () => {
              if (!ask("删除「" + project.title + "」？素材、说法、简报和导出都会删除。")) return;
              const ok = await run(async () => unwrap(await remote.deleteProject(sessionId, { projectId })), "项目已删除");
              if (ok) { drafts.current.delete(projectId); await reload(""); forms.current.delete(projectId); }
            } }, "删除项目")),

        );
      };

      const renderCollect = () => h("div", null,
        h("div", { style: { ...S.row, marginBottom: 10 } },
          [["manual","手工"], ["weibo","微博"], ["bilibili","B 站"], ["web","全网"], ["fanwork","同人链接"]].map(([id, label]) =>
            h("button", { type: "button", key: id, "aria-pressed": collectTab === id, style: { ...S.tab(collectTab === id), padding: "4px 8px" },
              onClick: () => setCollectTab(id) }, label))),
        collectTab === "manual" ? renderManual() : collectTab === "fanwork" ?
          h(Card, { title: "同人链接", sub: "AO3 / LOFTER 单作品链接，只取元数据和短摘要。" },
            h(Field, { label: "作品链接" }, h("textarea", { style: S.textarea, value: form.fanwork.urls, onChange: e => setFormPart("fanwork", { urls: e.target.value }) })),
            h(Button, { kind: "primary", onClick: scanFanworks, disabled: busy }, "扫描链接"))
          : renderPlatform(),
        h(Card, { title: browser.running ? "采集浏览器已启动" : "采集浏览器未启动",
          sub: "需要登录时请在独立窗口操作。手写笔记无需启动浏览器。" },
          h("div", { style: S.row },
            h(Button, { onClick: browserLogin, disabled: busy }, "打开登录窗口"),
            h(Button, { onClick: browserStatus, disabled: busy }, "检测"),
            h(Button, { kind: "ghost", onClick: browserStop, disabled: busy || !browser.running }, "关闭浏览器"))),
        renderSources(),
      );

      const renderPlatform = () => {
        const cfg = collection();
        const choices = {
          weibo: ["kind", [["search","关键词搜索"], ["user","明星主页"], ["supertopic","超话"], ["post","帖子详情"], ["comments","评论"], ["repost","转发"], ["hot","热搜榜"]]],
          bilibili: ["biliKind", [["search","搜索视频"], ["video","视频详情"], ["comments","评论区"]]],
          web: ["webKind", [["search","搜索候选"], ["url","单 URL 抓取"]]],
        };
        const [key, kinds] = choices[collectTab];
        const field = (label, name, items) => h(Field, { label }, h("select", { style: S.input, value: form.collect[name], onChange: e => setFormPart("collect", { [name]: e.target.value }) },
          items.map(([id, text]) => h("option", { key: id, value: id }, text))));
        const target = cfg.kind === "search" ? "搜索关键词" : cfg.kind === "user" ? "微博 UID 或主页链接"
          : cfg.kind === "supertopic" ? "超话链接或 ID" : collectTab === "bilibili" ? "视频链接或 BV 号" : "网页链接";
        return h(Card, { title: PLATFORM_LABEL[collectTab] + "采集", sub: "结果先进入候选，审核通过后才能用于写作。" },
          field("采集类型", key, kinds),
          cfg.kind === "hot" ? null : h(Field, { label: target }, h("input", { style: S.input, value: form.collect[collectTab],
            onChange: e => setFormPart("collect", { [collectTab]: e.target.value }) })),
          collectTab === "weibo" && cfg.kind === "search" ? field("搜索类型", "type",
            [["all","综合"], ["realtime","实时"], ["hot","热门"], ["image","图片"], ["video","视频"], ["supertopic","超话"], ["user","用户"]]) : null,
          collectTab === "web" && cfg.kind === "search" ? field("搜索引擎", "engine",
            [["bing","必应"], ["baidu","百度"], ["sogou","搜狗"], ["so360","360"]]) : null,
          h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 } },
            h(Field, { label: "页数" }, h("input", { style: S.input, type: "number", min: 1, max: 10, value: form.collect.pages, onChange: e => setFormPart("collect", { pages: e.target.value }) })),
            h(Field, { label: "条数上限" }, h("input", { style: S.input, type: "number", min: 1, max: 300, value: form.collect.limit, onChange: e => setFormPart("collect", { limit: e.target.value }) }))),
          h("div", { style: S.row },
            h(Button, { kind: "primary", onClick: collect, disabled: busy || collecting }, collecting ? "采集中…" : "开始采集"),
            cfg.kind === "hot" ? null : h(Button, { onClick: saveCurrentSource, disabled: busy }, "存为关注源")));
      };

      const renderManual = () =>
        h(Card, { title: "手工导入", sub: "笔记直接入库，网页抓取后进入候选，需审阅后入库。" },
          h(Field, { label: "文本", hint: form.manual.text.length + " / 4000 字符" }, h("textarea", { style: { ...S.textarea, minHeight: 108 }, value: form.manual.text, placeholder: "采访摘录、公开资料、你自己整理的笔记…", onChange: e => setFormPart("manual", { text: e.target.value }) })),
          h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 } },
            h(Field, { label: "来源 URL（可选）" }, h("input", { style: S.input, value: form.manual.url, onChange: (e) => setFormPart("manual", { url: e.target.value }) })),
            h(Field, { label: "标题（可选）" }, h("input", { style: S.input, value: form.manual.title, onChange: (e) => setFormPart("manual", { title: e.target.value }) })),
          ),
          h(Field, { label: "或链接列表（每行一个，最多 10）" }, h("textarea", { style: S.textarea, value: form.manual.urls, onChange: (e) => setFormPart("manual", { urls: e.target.value }) })),
          h(Button, { kind: "primary", onClick: ingestManual, disabled: busy }, "导入"),
        );

      const renderSources = () => h("div", null,
        h(Card, { title: "关注源", sub: "检查新增内容，结果进入候选。" },
          sources.length ? sources.map((source) => h("div", { key: source.sourceId, style: { ...S.softCard, ...S.row, justifyContent: "space-between" } },
            h("div", null,
              h("div", { style: { fontWeight: 600 } }, source.title || source.url),
              h("div", { style: S.sub }, `${PLATFORM_LABEL[source.platform] || source.platform} · ${source.kind} · 上次 ${shortTime(source.lastCapturedAt) || "未检查"}${source.lastStatus ? ` · ${source.lastStatus}` : ""}`),
            ),
            h(Button, { kind: "ghost", onClick: () => checkSource(source.sourceId), disabled: busy }, "检查更新"),
          )) : h("div", { style: S.sub }, "在微博、B 站或全网填好目标后，点击「存为关注源」。"),
        ),
        h(Card, { title: "任务记录", sub: "最近 6 次采集。" },
          jobs.length ? jobs.slice(0, 6).map(job => h("div", { key: job.jobId, style: S.softCard },
            h("div", { style: { ...S.row, justifyContent: "space-between" } },
              h("span", { style: { fontWeight: 600 } }, `${PLATFORM_LABEL[job.platform] || job.platform} · ${job.kind}`),
              h("span", { style: { ...S.chip, background: job.status === "succeeded" ? "#e7f1ea" : job.status === "running" ? "#e8eef6" : "#f8eee2", color: job.status === "succeeded" ? "#2f6b4a" : job.status === "running" ? "#3f5f8a" : "#8a5a2f" } }, job.status),
            ),
            h("div", { style: S.sub }, job.summary || job.target || ""),
            job.error ? h("div", { style: { ...S.sub, color: C.red } }, job.error) : null,
            job.warnings?.length ? h("div", { style: { ...S.sub, color: C.amber } }, `提示：${job.warnings.map((item) => item.message || item.code).join("；")}`) : null,
            ["queued", "running", "cancel-requested"].includes(job.status)
              ? h(Button, { kind: "ghost", disabled: busy, onClick: () => cancelJob(job.jobId) }, "取消任务")
              : null,
          )) : h("div", { style: S.sub }, "还没有任务。"),
        ),
      );

      const renderCandidates = () => {
        const pending = candidates.filter((item) => item.status === "pending" || item.status === "risk").length;
        return h("div", null,
          h("div", { style: S.sub, marginBottom: 6 }, `候选 ${candidates.length} 条 · 待审 ${pending} 条；只有「入库」后才进正式素材/简报/导出。`),
          candidates.length ? candidates.map((candidate) => {
            const payload = candidate.payload || {};
            const title = payload.title || payload.excerpt || payload.displayUrl || payload.url || candidate.candidateId;
            return h("div", { key: candidate.candidateId, style: S.card },
              h("div", { style: { ...S.row, justifyContent: "space-between" } },
                h("div", { style: S.row },
                  h("span", { style: { ...S.chip, background: C.soft, color: C.muted } }, candidate.kind === "fanwork" ? "同人" : (PLATFORM_LABEL[payload.platform] || payload.platform || "素材")),
                  h("span", { style: { ...S.chip, background: candidate.status === "promoted" ? "#e7f1ea" : candidate.status === "discarded" ? "#f0f0ed" : "#f8eee2", color: candidate.status === "promoted" ? "#2f6b4a" : candidate.status === "discarded" ? "#6b716a" : "#8a5a2f" } }, { pending: "待审", promoted: "已入库", discarded: "已丢弃", risk: "风险", duplicate: "重复" }[candidate.status] || candidate.status),
                  candidate.riskFlags?.length ? h("span", { style:S.error }, "已标风险，暂停摘要") : null,
                  candidate.duplicateOf ? h("span", { style: { ...S.chip, background: "#fdf0ef", color: "#8a3f3a" } }, "重复") : null,
                ),
                h("span", { style: S.sub }, shortTime(payload.publishedAt || payload.updatedAt || candidate.createdAt)),
              ),
              h("div", { style: { fontWeight: 600, marginTop: 3, fontSize: 12.5 } }, title),
              h("div", { style: S.sub }, [payload.author?.name || payload.author || "", payload.displayUrl || payload.url || ""].filter(Boolean).join(" · ")),
              h("div", { style: { ...S.row, marginTop: 6 } },
                h(Button, { kind: "primary", disabled: busy || candidate.status === "risk" || !!candidate.riskFlags?.length || candidate.status === "promoted" || candidate.status === "discarded", onClick: () => reviewCandidate(candidate.candidateId, "promote") }, "入库"),
                h(Button, { kind: "ghost", disabled: busy || candidate.status === "promoted" || candidate.status === "discarded", onClick: () => reviewCandidate(candidate.candidateId, "discard") }, "丢弃"),
                h(Button, { kind: "ghost", disabled: busy || !!candidate.riskFlags?.length || candidate.status === "discarded", onClick: () => reviewCandidate(candidate.candidateId, "mark-risk") }, "标风险"),
                candidate.status === "risk" || candidate.riskFlags?.length ? h(Button, { disabled: busy, onClick: () => reviewCandidate(candidate.candidateId, "clear-risk") }, "解除风险") : null,
                candidate.promotedTo ? h("span", { style: { ...S.sub, color: C.green } }, `已入库：${candidate.promotedTo}`) : null,
              ),
            );
          }) : h(Empty, { title: "还没有候选", desc: "去「采集」页跑一次采集；结果会先进入这里，确认后才入库。", action: h(Button, { onClick: () => setTab("collect") }, "去采集") }),
          candidateHasMore ? h(Button, { kind: "ghost", onClick: loadMoreCandidates, disabled: busy }, "加载更多候选") : null,
        );
      };

      const renderAssets = () => h("div", null,
        h("div", { style: { ...S.row, marginBottom: 6 } },
          h("button", { type: "button", style: S.tab(assetView === "library"), "aria-pressed": assetView === "library", onClick: () => goAssets("library") }, "正式素材 " + counts.assets),
          h("button", { type: "button", style: S.tab(assetView === "candidates"), "aria-pressed": assetView === "candidates", onClick: () => goAssets("candidates") }, "候选 " + counts.candidates),
        ),
        assetView === "candidates" ? renderCandidates() : h("div", null,
        h("div", { style: { ...S.row, marginBottom: 6 } },
          h("input", { style: { ...S.input, flex: "1 1 100%" }, "aria-label": "搜索素材", placeholder: "搜标题、摘录、作者或标签", value: assetQuery, onChange: e => setAssetQuery(e.target.value) }),
          h("select", { "aria-label": "筛选平台", style: { ...S.input, flex: 1 }, value: assetPlatform, onChange: (e) => setAssetPlatform(e.target.value) },
            h("option", { value: "" }, "全部平台"),
            Object.entries(PLATFORM_LABEL).map(([id, label]) => h("option", { key: id, value: id }, label)),
          ),
          h("select", { "aria-label": "筛选分类", style: { ...S.input, flex: 1 }, value: assetClass, onChange: (e) => setAssetClass(e.target.value) },
            h("option", { value: "" }, "全部分类"),
            Object.entries(TONE).map(([id, tone]) => h("option", { key: id, value: id }, tone.label)),
          ),
        ),
        h("div", { style: { ...S.sub, marginBottom: 6 } }, `已加载 ${assets.length} 条，匹配 ${filteredAssets.length} 条${assetNext ? "，还有更多" : ""}`),
        assetNext ? h(Button, { onClick: loadMoreAssets, disabled: busy }, "加载更多素材") : null,
        h("div", { style: { display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 2 } },
          selectedFull ? h(Card, { title: "素材详情", actions: h(Button, { kind: "ghost", onClick: () => { detailSeq.current++; setSelectedAsset(null); } }, "关闭") },
            h("div", { style: { ...S.row, marginBottom: 4 } },
              h(Badge, { tone: selectedFull.classification }),
              h("span", { style: S.sub }, `${PLATFORM_LABEL[selectedFull.platform] || selectedFull.platform} · ${selectedFull.kind}`),
              selectedFull.stale ? h("span", { style: { ...S.chip, background: "#fdf0ef", color: "#8a3f3a" } }, "来源失效") : null,
            ),
            h("div", { style: { fontWeight: 600 } }, selectedFull.context?.title || selectedFull.authorName || selectedFull.author?.name || "未知作者"),
            h("div", { style: S.sub }, [shortTime(selectedFull.publishedAt || selectedFull.capturedAt), selectedFull.assetId].filter(Boolean).join(" · ")),
            h("div", { style: { ...S.row, margin: "6px 0" } },
              Object.entries(TONE).map(([id]) => h(Button, { key: id, kind: selectedFull.classification === id ? "primary" : "normal", disabled: busy, onClick: () => updateAsset(selectedFull.assetId, { classification: id }) }, TONE[id].label)),
            ),
            h("div", { style: S.pre }, selectedFull.text || selectedFull.excerpt || "（无正文）"),
            h("div", { style: { ...S.row, marginTop: 6 } },
              selectedFull.displayUrl ? h("a", { href: selectedFull.displayUrl, target: "_blank", rel: "noreferrer", style: S.link }, "打开原帖") : null,
              h(Button, { disabled: busy || selectedFull.stale, onClick: () => linkEvidence("claim", selectedFull) }, "以此为证据写说法"),
              h(Button, { disabled: busy || selectedFull.stale, onClick: () => linkEvidence("event", selectedFull) }, "关联到事件"),
              h(Button, { kind: "primary", disabled: busy || selectedFull.stale, onClick: () => toggleScene(selectedFull.assetId) },
                form.scene.ids.includes(selectedFull.assetId) ? "移出本场" : "加入本场"),
              form.scene.ids.length ? h(Button, { onClick: () => setTab("prepare") }, "准备本场戏") : null,
              h(Button, { kind: "danger", disabled: busy, onClick: () => deleteAsset(selectedFull.assetId) }, "删除"),
            ),
          ) : null,
          filteredAssets.map(asset => h("button", {
            key: asset.assetId, type: "button", "aria-label": "查看素材 " + assetName(asset), "aria-pressed": selectedFull?.assetId === asset.assetId,
            style: { ...S.card, textAlign: "left", color: C.ink, cursor: "pointer", borderColor: selectedFull?.assetId === asset.assetId ? C.accent : C.line },
            onClick: () => openAsset(asset),
          },
            h("div", { style: { ...S.row, justifyContent: "space-between" } },
              h("div", { style: { ...S.row } },
                h("span", { style: { ...S.chip, background: C.soft, color: C.muted } }, PLATFORM_LABEL[asset.platform] || asset.platform),
                h(Badge, { tone: asset.classification }),
                asset.stale ? h("span", { style: { ...S.chip, background: "#fdf0ef", color: "#8a3f3a" } }, "失效") : null,
              ),
              h("span", { style: S.sub }, shortTime(asset.publishedAt) || "日期未知"),
            ),
            h("div", { style: { fontWeight: 600, marginTop: 5, fontSize: 13 } }, asset.title || asset.authorName || "未知作者"),
            h("div", { style: { ...S.sub, marginTop: 2 } }, asset.excerpt || "（无摘录）"),
            h("div", { style: { ...S.row, marginTop: 4 } },
              (asset.tags || []).slice(0, 4).map((tag) => h("span", { key: tag, style: { ...S.chip, background: C.soft, color: C.muted } }, tag)),
              (asset.riskFlags || []).includes("privacy-risk") ? h("span", { style: { ...S.chip, background: "#fdf0ef", color: "#8a3f3a" } }, "隐私风险") : null,
              (asset.riskFlags || []).includes("minor-risk") ? h("span", { style: { ...S.chip, background: "#fdf0ef", color: "#8a3f3a" } }, "未成年") : null,
            ),
          )),
        ),
        !filteredAssets.length ? assets.length
          ? h(Empty, { title: "没有匹配的素材", action: h(Button, { onClick: () => { setAssetQuery(""); setAssetClass(""); setAssetPlatform(""); } }, "清除筛选") })
          : h(Empty, { title: "还没有正式素材", desc: "手写笔记可直接入库，采集结果先进入候选。", action: h(Button, { onClick: () => setTab("collect") }, "去采集") }) : null,
      ),
    );

      const comparison = form.comparison;
      const editComparison = patch => setFormPart("comparison", { ...patch, dirty: true });
      const selectVersion = (value, branch) => {
        const version = value.versions.find(row => row.branch === branch);
        const choices = value.rows.map(row => version?.choices.find(c => c.assetId === row.assetId) || {
          assetId: row.assetId, role: "defer",
          kind: ({ official: "official", fan: "fan", fanon: "fiction" })[row.classification] || "other",
        });
        setForm(prev => ({ ...prev, comparison: { ...value, branch, choices, loadedBranch: branch, evidence: value.claim.evidence, dirty: false,
          statement: version?.statement || value.claim.statement } }));
      };
      const compare = async (claimId, force = false, branch = "") => {
        if (!force && comparison?.dirty && !ask("放弃尚未保存的分支写法？")) return;
        const value = await run(async () => unwrap(await remote.compareEvidence(sessionId, { projectId, claimId })));
        if (value && projectRef.current === projectId) {
          selectVersion(value, branch || form.briefBranch || value.versions[0]?.branch || "");
        }
      };
      const saveEvidence = async () => {
        const { branch, statement, claim, versions, token, choices } = comparison;
        const current = versions.find(row => row.branch === branch.trim());
        if (current && current.branch !== comparison.loadedBranch && !ask("此分支已有保存的写法。确认用当前内容更新？")) return;
        const result = await run(async () => unwrap(await remote.saveEvidence(sessionId, {
          projectId, claimId: claim.claimId, token, choices, branch: branch.trim(), statement, expectedRevision: current?.revision || 0,
        })), "分支写法已保存，原说法仍保留");
        if (!result || projectId !== projectRef.current) return;
        setForm(prev => ({ ...prev, briefBranch: result.version.branch }));
        await compare(claim.claimId, true, result.version.branch);
      };
      const relink = async () => {
        if (!ask("更改原说法的证据后，需要重新接受说法并复核各分支。未保存的分支修改会丢失。继续？")) return;
        const { claim, token, evidence } = comparison;
        const result = await run(async () => unwrap(await remote.relinkEvidence(sessionId, {
          projectId, claimId: claim.claimId, token, evidence,
        })), "证据已更新，原说法已转为待审");
        if (result && projectId === projectRef.current && await reload()) await compare(claim.claimId, true, comparison.branch);
      };
      const renderComparison = claim => {
        if (comparison?.claim.claimId !== claim.claimId) return null;
        const { rows, versions, statement, branch, choices } = comparison;
        const target = versions.find(v => v.branch === branch.trim());
        const relinking = JSON.stringify(comparison.evidence) !== JSON.stringify(comparison.claim.evidence);
        const canSave = !relinking && claim.review === "confirmed" && !claim.stale && !rows.some(row => row.unavailable);
        const choiceField = (label, key, options, i) => h("select", {
          style: S.input, disabled: busy, value: choices[i][key], "aria-label": label + " " + (i + 1),
          onChange: e => editComparison({ choices: choices.map((c, j) => i === j ? { ...c, [key]: e.target.value } : c) }),
        }, options.map(([value, name]) => h("option", { key: value, value }, name)));
        return h("div", { style: { marginTop: 8 } },
          h("div", { style: S.sub }, "按日期从早到晚排列。取舍仅用于指定分支，采用的写法一律标为同人。"),
          versions.length ? h("div", { style: { ...S.row, margin: "6px 0" } },
            versions.map(item => h(Button, { key: item.branch, style: S.tab(item.branch === branch), disabled: busy,
              onClick: () => { if (!comparison.dirty || ask("放弃当前修改并读取分支？")) selectVersion(comparison, item.branch); } },
            item.branch + (item.outdated ? " · 待复核" : "")))) : null,
          h("div", { className: "idole-compare", style: { margin: "8px 0" } }, rows.map((row, i) => h("div", { key: row.assetId },
            row.unavailable ? h("div", { style: S.error }, row.assetId + " 已失效") :
              h("div", null,
                h("div", { style: { ...S.row, justifyContent: "space-between" } },
                  h(Badge, { tone: row.classification }), h("span", { style: S.sub }, shortTime(row.publishedAt || row.capturedAt) + (row.publishedAt ? "" : " 收录"))),
                h("div", { style: { margin: "5px 0", fontWeight: 550 } }, row.title || "来源 " + (i + 1)),
                h("div", { style: S.sub }, [row.author, row.url || "本地笔记"].filter(Boolean).join(" · ")),
                h("div", { style: { margin: "6px 0" } }, row.quote),
                h("div", { style: { display: "grid", gap: 4, gridTemplateColumns: "1.2fr 1fr" } },
                  choiceField("证据类别", "kind", [["official","官方资料"],["interview","采访"],["fan","粉丝解读"],["fiction","虚构设定"],["other","其他"]], i),
                  choiceField("取舍", "role", [["defer","待核对"],["use","采用"],["oppose","反对"]], i)))))),
          h("details", { style: { marginBottom: 6 } },
            h("summary", { style: S.sub }, "补充或移除原说法的证据"),
            h("div", { style: S.sub }, "更改后需重新接受原说法。请先保存分支修改。"),
            comparison.evidence.map((id, i) => h("div", { key: id, style: S.row },
              h("span", { style: { flex: 1 } }, assetName(assets.find(item => item.assetId === id) || { assetId: id })),
              h(Tool, { name: "close", label: "取消关联 " + (i + 1), disabled: busy,
                onClick: () => editComparison({ evidence: comparison.evidence.filter(other => other !== id) }) }))),
            h(Field, { label: "补充证据" }, h("select", { value: "", style: S.input, disabled: busy || comparison.evidence.length >= 30,
              onChange: e => editComparison({ evidence: [...comparison.evidence, e.target.value] }) },
              h("option", { disabled: true, value: "" }, "选择新来源"),
              assets.filter(item => !item.stale && !comparison.evidence.includes(item.assetId)).map(item =>
                h("option", { key: item.assetId, value: item.assetId }, assetName(item))))),
            h(Button, { disabled: busy || !relinking || !comparison.evidence.length, onClick: relink }, "更新原说法证据")),
          h(Field, { label: "写入分支" }, h("input", { style: S.input, disabled: busy, maxLength: 40, value: branch, placeholder: "如 雨夜线",
            onChange: e => editComparison({ branch: e.target.value }) })),
          h(Field, { label: "本分支写法" }, h("textarea", { style: S.textarea, disabled: busy, maxLength: 500, value: statement,
            onChange: e => editComparison({ statement: e.target.value }) })),
          !canSave ? h("div", { style: S.sub }, relinking ? "请先更新原说法证据，或重新对照放弃修改。" : "请先接受原说法并处理失效证据，再重新对照。") :
            h("div", { style: S.sub }, target?.outdated ? "来源变化，请逐项复核后保存。" :
              choices.some(c => c.role === "use") ? (target ? "将更新已有写法 · 第 " + target.revision + " 版" : "将新建分支写法") : "请至少采用一条依据。"),
          h("div", { style: { ...S.row, marginTop: 6 } },
            h(Button, { kind: "primary", disabled: busy || !canSave || !branch.trim() || !statement.trim() || !choices.some(c => c.role === "use"),
              onClick: saveEvidence }, "保存分支写法"),
            h(Button, { disabled: busy, onClick: () => compare(claim.claimId) }, "重新对照"),
            h(Button, { disabled: busy, kind: "ghost", onClick: () => {
              if (!comparison.dirty || ask("放弃尚未保存的写法？")) setForm(prev => ({ ...prev, comparison: null }));
            } }, "收起")));
      };

      const renderArchive = () => h("div", null,
        h("div", { style: { ...S.row, marginBottom: 6 } },
          [["timeline", "时间线"], ["claims", "说法"], ["cp", "CP 档案"]].map(([id, label]) => h("button", { key: id, style: S.tab(archiveTab === id), onClick: () => setArchiveTab(id) }, label)),
        ),
        archiveTab === "timeline" ? h("div", null,
          h(Card, { title: "事件", sub: "手工确认的事件；传闻/同人分开标。" },
            events.length ? events.map((event) => h("div", { key: event.eventId, style: S.softCard },
              h("div", { style: { ...S.row, justifyContent: "space-between" } },
                h("span", { style: { fontWeight: 600 } }, `${event.date || "日期未定"} · ${event.title}`),
                h(StatusBadge, { status: event.status }),
              ),
              event.note ? h("div", { style: S.sub }, event.note) : null,
            )) : h("div", { style: S.sub }, "可以直接关联已入库的素材。"),
            h("div", { style: { ...S.softCard, marginTop: 8 } },
              h("div", { style: { display: "grid", gridTemplateColumns: "minmax(126px, 2fr) 3fr", gap: 6 } },
                h(Field, { label: "日期" }, h("input", { style: S.input, type: "date", value: form.event.date, onChange: e => setFormPart("event", { date: e.target.value }) })),
                h(Field, { label: "标题" }, h("input", { ref: evidenceTarget, style: S.input, maxLength: 120, value: form.event.title, onChange: e => setFormPart("event", { title: e.target.value }) })),
              ),
              h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 } },
                h(Field, { label: "类型" }, h("select", { style: S.input, value: form.event.type, onChange: (e) => setFormPart("event", { type: e.target.value }) },
                  [["interaction", "互动"], ["work", "作品"], ["statement", "发言"], ["controversy", "争议"], ["birthday", "生日"], ["stage", "舞台"], ["award", "获奖"], ["brand", "品牌"], ["other", "其它"]].map(([id, label]) => h("option", { key: id, value: id }, label)),
                )),
                h(Field, { label: "状态" }, h("select", { style: S.input, value: form.event.status, onChange: (e) => setFormPart("event", { status: e.target.value }) },
                  h("option", { value: "fact" }, "事实"), h("option", { value: "reported" }, "报道"), h("option", { value: "rumor" }, "传闻"), h("option", { value: "fanon" }, "同人"),
                )),
              ),
              evidencePicker("event"),
              h(Button, { kind: "primary", onClick: saveEvent, disabled: busy }, "保存事件"),
            ),
          ),
          h(Card, { title: "素材时间轴", sub: "按发布时间排序；不等于事件。" },
            moments.length ? moments.slice(0, 40).map(asset => h("button", { key: asset.assetId, type: "button", style: { ...S.softCard, width: "100%", color: C.ink, cursor: "pointer", textAlign: "left" }, onClick: () => openAsset(asset) },
              h("div", { style: S.sub }, `${shortTime(asset.publishedAt)} · ${PLATFORM_LABEL[asset.platform] || asset.platform} · ${asset.authorName || ""}`),
              h("div", { style: { fontSize: 12.5 } }, asset.excerpt || ""),
            )) : h("div", { style: S.sub }, "还没有带发布时间的素材。"),
          ),
        ) : null,
        archiveTab === "claims" ? h("div", null,
          h(Card, { title: "说法", sub: "事实/报道/传闻/同人四分；接受后才算确认。" },
            claims.length ? claims.map((claim) => h("div", { key: claim.claimId, style: S.softCard },
              h("div", { style: { ...S.row, justifyContent: "space-between" } },
                h(StatusBadge, { status: claim.status }),
                h("span", { style: { ...S.chip, background: claim.review === "confirmed" ? "#e7f1ea" : claim.review === "rejected" ? "#f0f0ed" : "#f8eee2", color: claim.review === "confirmed" ? "#2f6b4a" : claim.review === "rejected" ? "#6b716a" : "#8a5a2f" } }, { confirmed: "已确认", rejected: "已拒绝" }[claim.review] || "待审"),
              ),
              h("div", { style: { marginTop: 3 } }, claim.statement),
              claim.evidence?.length ? h("div", { style: S.row }, claim.evidence.map(id => h(Button, { key: id, kind: "ghost", onClick: () => openAsset({ assetId: id, projectId }) }, "查看证据 · " + assetName(assets.find(row => row.assetId === id) || { assetId: id })))) : h("div", { style: { ...S.sub, color: C.red } }, "无来源"),
              h("div", { style: { ...S.row, marginTop: 4 } },
                h(Button, { disabled: busy, onClick: () => compare(claim.claimId) }, "证据对照"),
                h(Button, { kind: "ghost", disabled: busy, onClick: () => reviewClaim(claim.claimId, "confirmed") }, "接受"),
                h(Button, { kind: "ghost", disabled: busy, onClick: () => reviewClaim(claim.claimId, "rejected") }, "拒绝"),
                h(Button, { kind: "ghost", disabled: busy, onClick: async () => { if (!ask("删除这条说法？")) return; const ok = await run(async () => unwrap(await remote.deleteClaim(sessionId, { projectId, claimId: claim.claimId })), "已删除"); if (ok) await reload(); } }, "删除"),
              ),
              renderComparison(claim),
            )) : h("div", { style: S.sub }, "还没有说法。"),
          ),
          h(Card, { title: "新增说法", sub: "一条说法至少要有一个证据素材。" },
            h(Field, { label: "说法" }, h("textarea", { ref: evidenceTarget, style: S.textarea, maxLength: 500, value: form.claim.statement, onChange: e => setFormPart("claim", { statement: e.target.value }) })),
            h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 } },
              h(Field, { label: "状态" }, h("select", { style: S.input, value: form.claim.status, onChange: (e) => setFormPart("claim", { status: e.target.value }) },
                h("option", { value: "fact" }, "事实"), h("option", { value: "reported" }, "报道"), h("option", { value: "rumor" }, "传闻"), h("option", { value: "fanon" }, "同人"),
              )),
              h(Field, { label: "主体（可选）" }, h("select", { style: S.input, value: form.claim.subjectId, onChange: (e) => setFormPart("claim", { subjectId: e.target.value }) },
                h("option", { value: "" }, "不指定"),
                subjects.map((subject) => h("option", { key: subject.subjectId, value: subject.subjectId }, subject.name)),
              )),
            ),
            evidencePicker("claim"),
            h(Button, { kind: "primary", onClick: saveClaim, disabled: busy }, "保存说法"),
          ),
        ) : null,
        archiveTab === "cp" ? renderCpProfile() : null,
      );

      const renderCpProfile = () => {
        const cp = cps.find(item => item.cpId === profileId) || cps[0];
        if (!cp) return h(Empty, { title: "还没有 CP 档案", desc: "去「项目」页建一个 CP。", action: h(Button, { onClick: () => { setTab("project"); setShowCpForm(true); } }, "去建 CP") });
        const draft = form.profiles[cp.cpId] || { direction: cp.direction, tropes: (cp.tropes || []).join("、"), dynamics: cp.dynamics || "", warnings: cp.warnings || "" };
        const bind = key => ({ value: draft[key], disabled: busy, onChange: e => setFormPart("profiles", { [cp.cpId]: { ...draft, [key]: e.target.value } }) });
        return h(Card, { title: "CP 档案", sub: "关系动态仅用于虚构二创。" },
          h(Field, { label: "选择 CP" }, h("select", { style: S.input, value: cp.cpId, disabled: busy, onChange: e => setProfileId(e.target.value) },
            cps.map(item => h("option", { key: item.cpId, value: item.cpId }, item.name)))),
          h(Field, { label: "方向" }, h("input", { style: S.input, maxLength: 20, ...bind("direction") })),
          h(Field, { label: "标签（逗号）" }, h("input", { style: S.input, ...bind("tropes") })),
          h(Field, { label: "关系动态" }, h("textarea", { style: S.textarea, maxLength: 3000, ...bind("dynamics") })),
          h(Field, { label: "雷点/注意" }, h("textarea", { style: S.textarea, maxLength: 2000, ...bind("warnings") })),
          h(Button, { kind: "primary", disabled: busy, onClick: async () => {
            const value = await run(async () => unwrap(await remote.saveCpProfile(sessionId, {
              projectId, cpId: cp.cpId, name: cp.name, ...draft, tropes: splitList(draft.tropes),
            })), "CP 档案已保存");
            if (value && await reload()) setFormPart("profiles", { [cp.cpId]: null });
          } }, "保存 CP 档案"),
          h("div", { style: S.split }),
          h("div", { style: S.sub }, `素材 ${counts.assets || 0} 条 · 同人 ${counts.fanworks || 0} 条 · 待审 ${counts.pendingClaims || 0} 条`),
          h("div", { style: { ...S.sub, marginTop: 4 } }, cp.disclaimer || ""),
        );
      };

      const renderFanworks = () => h("div", null,
        h(Card, { title: "同人雷达", sub: "只收元数据与短摘要；AO3 只支持单作品链接。" },
          h(Field, { label: "AO3 / LOFTER 单作品链接" }, h("textarea", { style: S.textarea, value: form.fanwork.urls, onChange: (e) => setFormPart("fanwork", { urls: e.target.value }) })),
          h(Button, { kind: "primary", onClick: scanFanworks, disabled: busy }, "扫描到候选"),
        ),
        fanStats ? h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, marginBottom: 8 } },
          [["总数", fanStats.total], ["近 90 天", fanStats.recent90d], ["完结", fanStats.complete]].map(([label, value]) => h("div", { key: label, style: S.softCard },
            h("div", { style: S.sub }, label),
            h("div", { style: { fontSize: 18, fontWeight: 700 } }, value || 0),
          )),
        ) : null,
        radar ? h(Card, { title: "同人雷达 2.0", sub: radar.summaryLine || "只读本地已收录元数据；启发，不是市场结论。", actions: h(Button, { kind: "ghost", onClick: applyRadarToBrief, disabled: busy || !brief }, "填入简报") },
          h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6, marginBottom: 8 } },
            [["有效样本", radar.taggedSampleCount], ["完结", radar.metrics?.completed], ["连载", radar.metrics?.ongoing]].map(([label, value]) => h("div", { key: label, style: S.softCard },
              h("div", { style: S.sub }, label),
              h("div", { style: { fontSize: 18, fontWeight: 700 } }, value || 0),
            )),
          ),
          (radar.warnings || []).length ? h("div", { style: { ...S.sub, marginBottom: 6 } }, radar.warnings.map((item) => item.message).join(" ")) : null,
          (radarItems || []).length ? h("div", { style: { ...S.row, marginBottom: 6 } },
            radarItems.map((item) => h("span", { key: item.key || item.tag, style: { ...S.chip, background: C.soft, color: C.muted } }, `${item.tag} ${item.count}`)),
          ) : null,
          radarHasMore ? h(Button, { kind: "ghost", onClick: loadMoreRadar, disabled: busy }, "加载更多") : h("div", { style: S.sub }, radarItems.length ? "已全部显示" : "当前范围暂无雷达结果"),
          (radar.cliches || []).length ? h("div", { style: S.softCard },
            h("div", { style: { fontWeight: 600 } }, "高频组合候选（烂梗预警）"),
            radar.cliches.slice(0, 5).map((item) => h("div", { key: item.key, style: S.sub }, `${item.a} + ${item.b} · ${item.count} 次 · lift ${item.lift?.toFixed?.(2) ?? item.lift}`)),
          ) : null,
          (radar.blankSpots || []).length ? h("div", { style: S.softCard },
            h("div", { style: { fontWeight: 600 } }, "题材空白点（低供给组合）"),
            radar.blankSpots.slice(0, 5).map((item) => h("div", { key: item.key, style: S.sub }, `${item.a} + ${item.b} · 共现 ${item.count} 次 · 期望 ${item.expected?.toFixed?.(2) ?? item.expected}`)),
          ) : null,
        ) : null,
        summaryNotice ? h("div", { style: S.notice }, summaryNotice) : null,
        summaries.length ? h(Card, { title: "摘要记录", sub: "AI 摘要，供审阅；请结合原始来源核对。" },
          summaries.slice(0, 6).map((item) => h("div", { key: item.summaryId, style: { ...S.row, justifyContent: "space-between" } },
            h("span", { style: S.sub }, `${item.status} · ${item.itemCount || 0} 条 · ${item.createdAt || ""}`),
            h(Button, { kind: "ghost", onClick: () => loadSummaryDetail(item.summaryId), disabled: busy }, "查看"),
          )),
        ) : null,
        summaryDetail ? h(Card, { title: "摘要详情", sub: `${summaryDetail.status}${summaryDetail.reasonCode ? ` · ${summaryDetail.reasonCode}` : ""}` },
          summaryDetail.counts ? h("div", { style:S.sub },
            "选择 " + summaryDetail.counts.requested + " 条，跳过 " + summaryDetail.counts.skipped +
            " 条，发出 " + summaryDetail.counts.sent + " 条，成功 " + summaryDetail.counts.succeeded + " 条") : null,
          (summaryDetail.sourceRefs || []).filter(ref => !summaryDetail.items?.some(item =>
            item.sourceRef?.id === ref.id && item.sourceRef?.kind === ref.kind)).map((ref, index) =>
            h("div", { key:"missing-" + index, style:S.sub }, "未完成 " + ref.kind + " " + ref.id)),
          (summaryDetail.items || []).map((item, index) => h("div", { key: index, style: S.softCard },
            h("div", { style: S.sub }, `${item.sourceRef?.kind || ""} ${item.sourceRef?.id || ""}`),
            h("div", null, item.summary),
          )),
          (summaryDetail.warnings || []).length ? h("div", { style: { ...S.sub, marginTop: 4 } }, summaryDetail.warnings.map((item) => item.message).join(" ")) : null,
        ) : null,
        fanStats?.topTags?.length ? h(Card, { title: "高频 tag", sub: "来自已收录作品的元数据。" },
          h("div", { style: { ...S.row } }, fanStats.topTags.map((item) => h("span", { key: item.tag, style: { ...S.chip, background: C.soft, color: C.muted } }, `${item.tag} ${item.count}`))),
        ) : null,
        h(Card, { title: "作品", sub: "点链接去原站读；本插件不复制全文。" },
          fanworks.length ? fanworks.map((work) => h("div", { key: work.fanworkId, style: S.softCard },
            h("div", { style: { ...S.row, justifyContent: "space-between" } },
              h("a", { href: work.url, target: "_blank", rel: "noreferrer", style: { ...S.link, fontWeight: 600 } }, work.title),
              h("span", { style: S.sub }, work.platform),
              h(Button, { kind: "ghost", onClick: () => summarizeFanwork(work), disabled: busy }, "摘要"),
            ),
            h("div", { style: S.sub }, [work.author, work.pairing, work.rating, work.wordCount ? `${work.wordCount} 词` : ""].filter(Boolean).join(" · ")),
            work.tags?.length ? h("div", { style: { ...S.row, marginTop: 3 } }, work.tags.slice(0, 8).map((tag) => h("span", { key: tag, style: { ...S.chip, background: C.soft, color: C.muted } }, tag))) : null,
            work.excerpt ? h("div", { style: { ...S.sub, marginTop: 3 } }, work.excerpt) : null,
          )) : h("div", { style: S.sub }, "还没有同人元数据。"),
        ),
      );

      const scene = form.scene;
      const editScene = patch => {
        setPreview("");
        setFormPart("scene", { ...patch, dirty: true });
      };
      const toggleScene = id => {
        if (!id) return;
        setInspected([]);
        if (scene.ids.includes(id)) editScene({ ids: scene.ids.filter(x => x !== id), links: scene.links.filter(row => row.assetId !== id) });
        else if (scene.ids.length >= 6) setError("本场最多选 6 条素材，请先移除一条。");
        else { editScene({ ids: [...scene.ids, id] }); flash("已加入本场，可到「准备」查看"); }
      };
      const sceneParams = draft => ({
        projectId, goal: draft.goal, assetIds: draft.ids, links: draft.ids.map(assetId => draft.links.find(row => row.assetId === assetId) || { assetId, knows: [] }), chapter: draft.chapter,
        povId: draft.povId, branch: draft.branch, sceneId: draft.sceneId, expectedRevision: draft.revision,
      });
      const inspect = async (draft = scene) => {
        setInspected([]); setPreview("");
        const value = await run(async () => unwrap(await remote.inspectScene(sessionId, sceneParams(draft))));
        if (value && projectId === projectRef.current) setInspected(value.sources);
      };
      const openScene = (row, force = false) => {
        if (!force && scene.dirty && !ask("当前场景有未保存修改。放弃修改并切换？")) return;
        const draft = row ? { ...row, ids: row.links.map(link => link.assetId), dirty: false } : blankForm.current.scene;
        setPreview(""); setInspected([]);
        setForm(prev => ({ ...prev, scene: draft, briefBranch: draft.branch }));
        if (row && !force) return inspect(draft);
      };
      const saveScene = async () => {
        const value = await run(async () => unwrap(await remote.saveScene(sessionId, sceneParams(scene))), "场景已保存");
        if (!value || projectRef.current !== projectId || currentForm.current.scene !== scene) return;
        setScenes(items => [value.scene, ...items.filter(row => row.sceneId !== value.scene.sceneId)]);
        openScene(value.scene, true);
      };
      const linkFor = id => scene.links.find(row => row.assetId === id) || { assetId: id, knows: [] };
      const editLink = (id, patch) => editScene({ links: [...scene.links.filter(row => row.assetId !== id), { ...linkFor(id), ...patch }] });
      const fromChapter = id => linkFor(id).knows.find(k => k.subjectId === scene.povId)?.from;
      const isVisible = id => !scene.povId || (Number(fromChapter(id)) > 0 && Number(fromChapter(id)) <= Number(scene.chapter));
      const changeKnowledge = (id, from) => {
        const knows = linkFor(id).knows.filter(k => k.subjectId !== scene.povId);
        if (from !== null) knows.push({ subjectId: scene.povId, from });
        editLink(id, { knows });
      };
      const renderSource = (id, i) => {
        const asset = assets.find(item => item.assetId === id);
        const row = inspected.find(item => item.assetId === id);
        const changed = row?.changed && row.version !== linkFor(id).reviewedVersion;
        const from = fromChapter(id);
        const known = isVisible(id);
        const pov = subjects.find(s => s.subjectId === scene.povId)?.name;
        return h("div", { key: id, style: S.softCard },
          h("div", { style: S.row },
            h("span", { style: { flex: 1, fontWeight: 550 } }, (i + 1) + " · " + (row?.title || (asset ? assetName(asset) : id))),
            h(Tool, { name: "close", label: "移除素材 " + (i + 1), disabled: busy, onClick: () => toggleScene(id) })),
          row?.unavailable || asset?.stale ? h("div", { style: S.error }, "来源已失效或有风险，请移除。") :
            row ? h("div", { style: S.sub }, row.quote,
              changed ? h("div", { style: { color: C.amber } }, "与保存时不同，确认后再使用。",
                h(Button, { disabled: busy, onClick: () => editLink(id, { version: row.version, reviewedVersion: row.version }) }, "采用新版摘录")) : null) : null,
          linkFor(id).knows.some(k => !subjects.some(s => s.subjectId === k.subjectId)) ?
            h(Button, { disabled: busy, onClick: () => editLink(id, { knows: linkFor(id).knows.filter(k => subjects.some(s => s.subjectId === k.subjectId)) }) },
              "移除已删除角色的知情记录") : null,
          scene.povId ? h("div", { style: { ...S.row, marginTop: 4 } },
            h("span", { style: { ...S.sub, color: known ? C.green : C.amber, flex: "1 1 95px" } },
              (pov || "角色") + (known ? "已知" : "尚未知情 · 不引用")),
            from !== undefined ? h("label", { style: S.sub }, "第 ",
              h("input", { type: "number", min: 1, max: 99999, value: from, "aria-label": "素材 " + (i + 1) + " 知情章节",
                disabled: busy, style: { ...S.input, width: 66 }, onChange: e => changeKnowledge(id, e.target.value) }), " 章起") : null,
            h(Button, { disabled: busy, onClick: () => changeKnowledge(id, from === undefined ? scene.chapter : null) },
              from === undefined ? "本章得知" : "设为未知")) : null);
      };
      const previewScene = async copy => {
        const value = await run(async () => unwrap(await remote.scenePrompt(sessionId, sceneParams(scene))));
        if (projectRef.current !== projectId || currentForm.current.scene !== scene) return;
        setPreview(value?.prompt || "");
        if (!value?.prompt || !copy) return;
        if (preview !== value.prompt) { setError("素材有更新。请核对新预览后再复制。"); return; }
        try {
          await navigator.clipboard.writeText(value.prompt);
          flash("已复制，可粘贴到会话中");
        } catch {
          setError("无法访问剪贴板，请选中预览文本手动复制。");
        }
      };
      const renderScene = () => h(Card, { title: "本场戏", sub: scene.dirty ? "有未保存的场景修改" : "只在本地预览，不自动发送给 AI。",
        actions: h(Button, { disabled: busy, onClick: () => openScene(null) }, "新建场景") },
        scenes.length ? h(Field, { label: "场景档案" },
          h("select", { style: S.input, value: scene.sceneId || "", disabled: busy, onChange: e => openScene(scenes.find(item => item.sceneId === e.target.value)) },
            h("option", { value: "", disabled: true }, "打开已保存的场景"),
            scenes.map(item => h("option", { key: item.sceneId, value: item.sceneId },
              [item.branch, "第 " + item.chapter + " 章", item.goal].filter(Boolean).join(" · "))))) : null,
        h("div", { style: { display: "grid", gridTemplateColumns: "minmax(0,1fr) 80px", gap: 6 } },
          h(Field, { label: "故事分支" }, h("input", { style: S.input, value: scene.branch, placeholder: "留空使用原档案", maxLength: 40, disabled: busy,
            onChange: e => { const branch = e.target.value; editScene({ branch }); setForm(prev => ({ ...prev, briefBranch: branch })); } })),
          h(Field, { label: "章节" }, h("input", { style: S.input, type: "number", min: 1, max: 99999, value: scene.chapter,
            disabled: busy, onChange: e => editScene({ chapter: e.target.value }) }))),
        h(Field, { label: "叙述视角", hint: scene.povId ? "只给 AI 看本章已知的素材。场景目标也请避免剧透。" : "全知可见所有已选素材。选角色可设置知情章节。" },
          h("select", { style: S.input, value: scene.povId, disabled: busy, onChange: e => editScene({ povId: e.target.value }) },
            h("option", { value: "" }, "全知叙述"),
            scene.povId && !subjects.some(p => p.subjectId === scene.povId) ? h("option", { value: scene.povId }, "原角色已移除，请重选") : null,
            subjects.map(item => h("option", { key: item.subjectId, value: item.subjectId }, item.name)))),
        h(Field, { label: "这场戏要发生什么？" },
          h("textarea", { style: S.textarea, maxLength: 300, value: scene.goal, disabled: busy,
            placeholder: "例：散场后两人在后台重逢，谁先开口？", onChange: e => editScene({ goal: e.target.value }) })),
        h(Field, { label: "参考素材 · " + scene.ids.length + " / 6" },
          h("select", { style: S.input, value: "", disabled: busy || scene.ids.length >= 6,
            onChange: e => toggleScene(e.target.value) },
            h("option", { value: "", disabled: true }, assets.length ? "添加一条正式素材" : "还没有正式素材"),
            assets.filter(a => !a.stale && !scene.ids.includes(a.assetId)).map(a => h("option", { key: a.assetId, value: a.assetId }, assetName(a))))),
        scene.ids.map(renderSource),
        scene.ids.length ? h("div", { style: { ...S.row, marginBottom: 6 } },
          h("span", { style: { ...S.sub, flex: 1 } }, "本章可见 " + scene.ids.filter(isVisible).length + " / " + scene.ids.length),
          h(Button, { kind: "ghost", disabled: busy, onClick: () => inspect() }, "核对来源"),
          scene.sceneId ? h(Button, { kind: "ghost", disabled: busy, onClick: () => openScene(scenes.find(item => item.sceneId === scene.sceneId)) }, "重读存档") : null) : null,
        h("div", { style: S.row },
          h(Button, { kind: "primary", disabled: busy || !scene.goal.trim() || !scene.ids.length, onClick: () => previewScene(false) }, "预览提示词"),
          h(Button, { disabled: busy || !scene.goal.trim() || !scene.ids.length, onClick: saveScene }, "保存场景"),
          h(Button, { kind: "ghost", onClick: () => goAssets("library") }, "去选素材")),
        preview ? h("div", { style: { marginTop: 8 } },
          h("textarea", { style: { ...S.textarea, height: 200 }, "aria-label": "提示词预览", readOnly: true, value: preview }),
          h(Button, { disabled: busy, onClick: () => previewScene(true) }, "复制提示词")) : null,
      );

      const briefParams = () => ({ projectId, briefId: brief.briefId, expectedRevision: brief.revision });
      const briefBusy = busy || drafts.current.has(projectId);
      const openBrief = async briefId => {
        if (briefBusy) return;
        const value = await run(async () => unwrap(await remote.getBrief(sessionId, { projectId, briefId })));
        if (value && projectRef.current === projectId) showBrief(value.brief);
      };
      const toggleLock = async section => {
        if (briefBusy) return;
        const value = await run(async () => unwrap(await remote.setBriefSectionLock(sessionId, {
          ...briefParams(), sectionId: section.id, locked: !section.locked,
        })), section.locked ? "已解锁" : "已锁定，更新时保留原文");
        if (value && projectRef.current === projectId) showBrief(value.brief);
      };
      const inspectUpdates = async () => {
        setReview(null);
        const result = await run(async () => unwrap(await remote.previewBriefUpdate(sessionId, briefParams())));
        if (!result || projectRef.current !== projectId) return;
        const choices = Object.fromEntries(result.changes.filter(row => row.locked).map(row => [row.id, "keep"]));
        setReview({ ...result, choices });
      };
      const applyUpdates = async () => {
        if (briefBusy) return;
        const value = await run(async () => unwrap(await remote.applyBriefUpdate(sessionId, {
          ...briefParams(), choices: review.choices, token: review.token,
        })), "已按选择更新简报");
        if (value && projectRef.current === projectId) showBrief(value.brief);
      };
      const renderChanges = () => {
        if (!review) return null;
        const { changes, choices, outdated } = review;
        const outstanding = changes.filter(row => !choices[row.id] || (row.invalid.length && choices[row.id] === "keep")).length;
        const choose = (id, action) => setReview(prev => ({ ...prev, choices: { ...prev.choices, [id]: action } }));
        return h("div", { style: { marginTop: 8 } },
          h("div", { role: "status", style: { ...S.sub, marginBottom: 6 } }, changes.length ?
            "涉及 " + changes.length + " 节 · 还有 " + outstanding + " 节待处理" :
            outdated ? "来源有变动，分节内容无变化。确认后可更新来源记录。" : "已是最新版本，未发现分节变化。"),
          review.warnings.map((warning, i) => h("div", { style: { ...S.sub, color: C.amber }, key: i }, warning)),
          changes.map(row => h("div", { key: row.id, style: S.softCard },
            h("strong", null, row.title + (row.locked ? " · 锁定保留" : row.edited ? " · 含手写修改" : "")),
            [["added","新增",C.green],["modified","已变化",C.amber],["invalid","失效",C.red],["removed","不再引用",C.muted],["conflicts","复核",C.amber]].map(([key,label,color]) =>
              row[key].length ? h("div", { key, style: { ...S.sub, color } }, label + " · " + row[key].map(item => item.label).join("、")) : null),
            row.before === row.after ? h("div", { style: S.sub }, "本节文字不变，请核对引用。") :
              h("div", { className: "idole-compare", style: { margin: "6px 0" } },
                [["原文",row.before],["更新后",row.after]].map(([label, body]) => h("div", { key: label },
                  h("span", { style: { ...S.sub, color: label === "原文" ? C.muted : C.green } }, label),
                  h("pre", null, body || "（空）")))),
            row.locked ? (row.invalid.length ? h(Button, { disabled: briefBusy, onClick: () => toggleLock(row) }, "解锁后重新检查") : null) :
              h("div", { style: { ...S.row, marginTop: 6 } },
                [["replace","采用更新"],["keep","保留原文"]].map(([key,label]) => h(Button, {
                  key, disabled: busy || (key === "keep" && row.invalid.length > 0), "aria-pressed": choices[row.id] === key,
                  style: S.tab(choices[row.id] === key), onClick: () => choose(row.id, key), title: row.title + " · " + label,
                }, label))))),
          h("div", { style: { ...S.row, margin: "8px 0" } },
            changes.length || outdated ? h(Button, { kind: "primary", disabled: briefBusy || outstanding > 0, onClick: applyUpdates }, "确认逐节更新") : null,
            h(Button, { disabled: busy, onClick: () => setReview(null) }, "关闭预览")));
      };

      const renderPrepare = () => h("div", null,
        h("div", { style: { ...S.row, marginBottom: 8 } },
          [["场景",sceneAnchor],["简报",briefAnchor],["边界检查",checkAnchor]].map(([label, ref]) =>
            h(Button, { key: label, style: { flex: 1 }, onClick: () => ref.current?.scrollIntoView({ block: "start" }) }, label))),
        h("div", { ref: sceneAnchor }, renderScene()),
        h("div", { ref: briefAnchor }),
        h(Card, { title: "写前简报", sub: drafts.current.has(projectId) ? "先保存分节编辑，再锁定、切换或更新。" : "汇总项目资料和已确认说法，保留来源标记。",
          actions: h(Button, { kind: "primary", onClick: generateBrief, disabled: busy }, "生成简报") },
          h(Field, { label: "生成分支", hint: "留空按原档案生成。检查更新始终跟随当前简报的分支。" },
            h("input", { style: S.input, maxLength: 40, placeholder: "原档案", value: form.briefBranch, disabled: busy,
              onChange: e => { const briefBranch = e.target.value; setForm(prev => ({ ...prev, briefBranch })); } })),
          cps.length > 1 ? h(Field, { label: "本次生成使用的 CP" },
            h("select", { style: S.input, value: profileId || cps[0].cpId, disabled: busy, onChange: e => setProfileId(e.target.value) },
              cps.map(cp => h("option", { key: cp.cpId, value: cp.cpId }, cp.name)))) : null,
          brief ? h("div", null,
            h(Field, { label: "当前简报" },
              h("select", { style: S.input, disabled: briefBusy, value: brief.briefId, onChange: e => openBrief(e.target.value) },
                briefs.map((item, index) => h("option", { key: item.briefId, value: item.briefId },
                  (index + 1) + " · " + (item.title || "写前简报") + " · " + shortTime(item.generatedAt))))),
            brief.sections?.length ? h("div", { style: { ...S.row, marginBottom: 6 } },
              h(Button, { disabled: briefBusy, onClick: inspectUpdates }, "检查更新"),
              h("span", { style: S.sub }, (brief.branch || "原档案") + " · 第 " + brief.revision + " 版")) : null,
            renderChanges(),
            !review && brief.warnings?.length ? h("div", { style: S.error }, brief.warnings.join("；")) : null,
            brief.sections?.length ? h("div", null,
              brief.sections.map((section) => h("div", { key: section.id, style: S.softCard },
                h("div", { style: { ...S.row, justifyContent: "space-between" } },
                  h("div", { style: { fontWeight: 600 } }, section.title || section.id),
                  h("span", { style: S.sub }, `引用 ${citationCount(section)} 条${section.edited ? " · 已改" : ""}`),
                ),
                h("textarea", { style: { ...S.textarea, minHeight: 70, marginTop: 4 }, "aria-label": section.title || section.id, disabled: busy || section.locked, value: section.body || "", onChange: (e) => updateBriefSection(section.id, e.target.value) }),
                h("div", { style: { ...S.row, marginTop: 3 } },
                  h(Button, { disabled: briefBusy, title: section.title + (section.locked ? " · 解锁" : " · 锁定"),
                    onClick: () => toggleLock(section) }, section.locked ? "解锁本节" : "锁定本节"),
                  h(Button, { kind: "ghost", disabled: busy || section.locked, onClick: () => keepOnlySourced(section.id) }, "只保留有出处"),
                ),
              )),
              h(Button, { kind: "primary", onClick: saveBriefSections, disabled: busy, style: { marginBottom: 6 } }, "保存分节编辑"),
              h("div", { style: S.sub }, "正文里的 [[cite:assetId]] 是出处标记；导出时会渲染成来源链接。无出处句子只标记/过滤，不自动删素材。"),
            ) : h("pre", { style: S.pre }, brief.markdown || ""),
            h("div", { style: { ...S.row, marginTop: 6 } },
              h(Button, { disabled: busy, onClick: () => doExport("markdown") }, "导出 Markdown"),
              h(Button, { disabled: busy, onClick: () => doExport("json") }, "导出 JSON"),
              h(Button, { disabled: busy, onClick: () => doExport("kit") }, "导出 kit 来源包"),
              h(Button, { disabled: busy, onClick: () => doExport("fanfic") }, "导出 fanfic 提案"),
              h(Button, { disabled: busy, onClick: () => doExport("persona") }, "导出 persona 提案"),
            ),
          ) : h("div", { style: S.sub }, "还没有生成简报。生成后这里会显示人物/时间线/CP/说法/同人/可写方向/缺口/边界。"),
          pendingExport ? h(Card, {title:"还有未保存的简报编辑"},
            h(Button,{disabled:busy,onClick:()=>doExport(pendingExport,"save")},"保存并导出"),
            h(Button,{disabled:busy,onClick:()=>doExport(pendingExport,"stored")},"导出已保存版本"),
            h(Button,{disabled:busy,onClick:()=>setPendingExport("")},"取消导出"),
          ) : null,
          exportResult?.warning ? h("div", { style:S.error }, exportResult.warning,
            h(Button, { disabled: busy, onClick: async () => {
              if (ask("已逐项核对正文、已删除内容及引用，确认按当前来源保存此简报？")) {
                if (await saveBriefSections(true)) setExportResult(null);
              }
            } }, "已复核来源，保存简报"),
          ) : null,
          exportResult ? h("div", { style: { ...S.notice, marginTop: 6 } }, `已导出：${exportResult.path}`) : null,
        ),
        h("div", { ref: checkAnchor }),
        h(Card, { title: "边界检查", sub: "隐私/未成年/露骨/诽谤/拉踩/缺少虚构声明。" },
          h(Field, { label: "要检查的文本" }, h("textarea", { style: S.textarea, "aria-label": "要检查的文本", value: form.check.text, onChange: (e) => { checkSeq.current++; setCheckResult(null); setFormPart("check", { text:e.target.value }); } })),
          h(Button, { onClick: doCheck, disabled: busy }, "检查"),
          checkResult ? h("div", { style: { marginTop: 6 } },
            h("div", { style: checkResult.ok ? S.notice : S.error }, checkResult.ok ? "没有 blocker；仍请人工核对。" : "存在 blocker，先改再导出。"),
            (checkResult.findings || []).map((item, index) => h("div", { key: index, style: { ...S.sub, marginTop: 4 } }, `[${item.severity}] ${item.message}`)),
          ) : null,
        ),
      );

      const renderSettings = () => h("div", null,
        h(Card, { title: "工作台设置", sub: "偶像二创 v" + VERSION, actions: h(Button, { onClick: () => setTab("project") }, "返回项目") },
          h(Field, { label: "界面底色" }, h("select", { style: S.input, value: bgId, onChange: e => setBgId(e.target.value) },
            BG_THEMES.map(item => h("option", { key: item.id, value: item.id }, item.name))))),
        h(Card, { title: "限额与保留", sub: "适用于当前工作区的所有项目。" },
          h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 } },
            h(Field, { label: "单轮最多页数" }, h("input", { style: S.input, type: "number", min: 1, max: 10, value: form.settings.maxPages, onChange: (e) => setFormPart("settings", { maxPages: e.target.value }) })),
            h(Field, { label: "单轮最多素材" }, h("input", { style: S.input, type: "number", min: 1, max: 300, value: form.settings.maxAssetsPerRun, onChange: (e) => setFormPart("settings", { maxAssetsPerRun: e.target.value }) })),
            h(Field, { label: "最小间隔 ms" }, h("input", { style: S.input, type: "number", min: 1500, value: form.settings.minDelayMs, onChange: (e) => setFormPart("settings", { minDelayMs: e.target.value }) })),
            h(Field, { label: "最大间隔 ms" }, h("input", { style: S.input, type: "number", min: 2000, value: form.settings.maxDelayMs, onChange: (e) => setFormPart("settings", { maxDelayMs: e.target.value }) })),
            h(Field, { label: "单轮最长毫秒" }, h("input", { style: S.input, type: "number", min: 30000, max: 900000, value: form.settings.maxRuntimeMs, onChange: (e) => setFormPart("settings", { maxRuntimeMs: e.target.value }) })),
            h(Field, { label: "单轮最多请求" }, h("input", { style: S.input, type: "number", min: 5, max: 300, value: form.settings.maxRequestsPerRun, onChange: (e) => setFormPart("settings", { maxRequestsPerRun: e.target.value }) })),
            h(Field, { label: "日志保留天数" }, h("input", { style: S.input, type: "number", min: 1, max: 90, value: form.settings.logDays, onChange: (e) => setFormPart("settings", { logDays: e.target.value }) })),
            h(Field, { label: "缓存保留天数" }, h("input", { style: S.input, type: "number", min: 1, max: 90, value: form.settings.cacheDays, onChange: (e) => setFormPart("settings", { cacheDays: e.target.value }) })),
            h(Field, { label: "重复和已丢弃候选保留天数" }, h("input", { style: S.input, type: "number", min: 1, max: 90, value: form.settings.candidateDays, onChange: (e) => setFormPart("settings", { candidateDays: e.target.value }) })),
          ),
          h("div", { style: { ...S.softCard, marginTop: 6 } },
            h("label", { style: { ...S.row, cursor: "pointer" } },
              h("input", { type: "checkbox", checked: Boolean(form.settings.summarizerEnabled), onChange: (e) => setFormPart("settings", { summarizerEnabled: e.target.checked }) }),
              h("span", null, "可选摘要器（默认关闭）"),
            ),
            h("div", { style: { ...S.sub, marginTop: 2 } }, "启动摘要会将通过检查的已入库条目的标题、短片段和标签发送至配置的服务商。密钥仅从环境变量读取。"),
            form.settings.summarizerEnabled ? h("div", null,
              h(Field, { label: "OpenAI 兼容 API base（https）" }, h("input", { style: S.input, value: form.settings.summarizerEndpoint, onChange: (e) => setFormPart("settings", { summarizerEndpoint: e.target.value }), placeholder: "https://api.example.com/v1" })),
              h(Field, { label: "模型名" }, h("input", { style: S.input, value: form.settings.summarizerModel, onChange: (e) => setFormPart("settings", { summarizerModel: e.target.value }), placeholder: "供应商模型名" })),
              h(Field, { label: "Key 环境变量名" }, h("input", { style: S.input, value: form.settings.summarizerKeyRef, onChange: (e) => setFormPart("settings", { summarizerKeyRef: e.target.value }) })),
              h(Field, { label: "超时 ms" }, h("input", { style: S.input, type: "number", min: 1000, max: 60000, value: form.settings.summarizerTimeoutMs, onChange: (e) => setFormPart("settings", { summarizerTimeoutMs: e.target.value }) })),
            ) : null,
          ),
          h("div", { style: { ...S.softCard, marginTop: 6 } },
            h("div", { style: { fontWeight: 600 } }, "雷达 Tag 别名（当前工作区）"),
            h("div", { style: { ...S.sub, marginTop: 2 } }, "每行「原标签 => 归一标签」；只影响雷达归一，不改原始标签。"),
            h("textarea", { style: { ...S.textarea, minHeight: 72 }, disabled: busy, value: aliasText, onChange: e => { aliasesDirty.current = true; setAliasText(e.target.value); }, placeholder: "happy ending => HE" }),
            h(Button, { kind: "ghost", onClick: saveAliases, disabled: busy, style: { marginTop: 4 } }, "保存别名"),
          ),
          h("div", { style: { ...S.softCard, marginTop: 6 } },
            h("label", { style: { ...S.row, cursor: "pointer" } },
              h("input", { type: "checkbox", checked: Boolean(form.settings.adultEnabled), onChange: (e) => setFormPart("settings", { adultEnabled: e.target.checked }) }),
              h("span", null, "成人闸门（默认关闭）"),
            ),
            h("div", { style: { ...S.sub, marginTop: 2 } }, "真人亲密内容默认禁止；开启前请确认成年/架空/声明。" ),
            form.settings.adultEnabled ? h(Field, { label: "亲密内容策略" }, h("select", { style: S.input, value: form.settings.adultIntimacy, onChange: (e) => setFormPart("settings", { adultIntimacy: e.target.value }) },
              h("option", { value: "blocked" }, "禁止"),
              h("option", { value: "allowed" }, "允许（交 adult 分级）"),
            )) : null,
          ),
          h("label", { style: { ...S.row, marginTop: 8, cursor: "pointer" } },
            h("input", { type: "checkbox", checked: Boolean(form.settings.disclaimerAck), onChange: (e) => setFormPart("settings", { disclaimerAck: e.target.checked }) }),
            h("span", { style: S.sub }, "我已阅读并同意免责声明：仅整理公开资料，用于虚构二创。"),
          ),
          h("div", {style:S.sub}, "仅清理过期日志、缓存、重复和已丢弃的候选。保留待审、标风险和已入库记录。"),
          h("label", {style:S.row},
            h("input",{type:"checkbox",checked:!!form.settings.autoClean,onChange:e=>setFormPart("settings",{autoClean:e.target.checked})}),
            "启用每日首次使用时自动清理整个工作区"),
          h(Button,{disabled:busy,onClick:cleanup},"预览清理范围"),
          data?.lastRetention ? h("div",{style:S.sub},"最近清理 " + shortTime(data.lastRetention.at) + " · 日志 " +
            data.lastRetention.logs + " · 缓存 " + data.lastRetention.cache + " · 候选 " + data.lastRetention.candidates) : null,
          data?.retentionError && (!data.lastRetention || data.retentionError.at > data.lastRetention.at)
            ? h("div",{style:S.error},data.retentionError.message) : null,
          h(Button, { kind: "primary", onClick: saveSettings, disabled: busy, style: { marginTop: 6 } }, "保存设置"),
          h("div", { style: { ...S.sub, marginTop: 6 } }, "设置只影响本插件；不会改变 DSH 或其它插件的限额。"),
        ),
      );

      const views = { project: renderProject, collect: renderCollect, assets: renderAssets,
        archive: renderArchive, fanworks: renderFanworks, prepare: renderPrepare, settings: renderSettings };
      return h("div", { className: "idole-panel", style: rootStyle },
        h("style", null, panelCss),
        renderHeader(),
        pendingSwitch ? h("div", { style: { padding: "8px 12px", background: C.accentSoft, overflow: "auto", maxHeight: "36%" } },
          h("strong", null, "当前简报有未保存的编辑"),
          h("div", { className: "idole-row" },
            h(Button, { disabled: busy, kind: "primary", onClick: () => finishSwitch(true) }, "保存并切换"),
            h(Button, { disabled: busy, onClick: () => finishSwitch(false) }, "放弃并切换"),
            h(Button, { disabled: busy, onClick: () => setPendingSwitch("") }, "取消切换"))) : null,
        error || notice || busy ? h("div", { role: error ? "alert" : "status", style: { ...(error ? S.error : notice ? S.notice : S.softCard),
          display: "flex", flexShrink: 0, alignItems: "center", gap: 6, margin: "5px 8px 0", maxHeight: "22%", overflow: "auto" } },
          h("span", { style: { flex: 1 } }, error || notice || "处理中…"),
          (error || notice) && phase === "ready" ? h(Tool, { name: "close", label: "关闭提示", onClick: () => { setError(""); setNotice(""); } }) : null,
        ) : null,
        h("div", { className: "idole-scroll", ref: scroll },
          repairButton,
          phase === "loading" ? "正在读取项目…" : phase === "error" ? h(Button, { disabled: busy, onClick: refresh }, "重试")
            : views[tab](),
        ),
      );
    }

    const TAB_ID = "dsh-novel-idole";
    const TAB_KIND = "novel-idole";

    function OpenButton({ open }) {
      const [failed, setFailed] = React.useState(false);
      const label = failed ? "打开失败，请重试或从右侧栏选择偶像" : "打开偶像二创面板";
      return h("button", {
        type: "button", title: label, "aria-label": label,
        onClick: async () => {
          try { await open(); setFailed(false); }
          catch { setFailed(true); }
        },
        style: { display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 5,
          WebkitAppRegion: "no-drag", flexShrink: 0, whiteSpace: "nowrap", cursor: "pointer",
          background: C.accentSoft, color: C.accent, border: "1px solid rgba(133,80,190,.21)",
          fontSize: 12, fontWeight: 600, minHeight: 30, padding: "3px 9px", borderRadius: 9 },
      }, icon("star", 15), failed ? "重试偶像" : "偶像");
    }

    return {
      inject: ["slots", "remote"],
      async apply(ctx) {
        let remote = null;
        try {
          const dispose = await ctx.remote.$mount(REMOTE);
          remote = ctx.get("remote.idolePanel") ?? null;
          if (typeof dispose === "function") ctx.effect(() => () => { try { dispose(); } catch { /* gone */ } });
          if (!remote) console.error("[novel-idole] remote.idolePanel 未注册");
        } catch (e) {
          console.error("[novel-idole] remote mount 失败", e);
        }

        const seat = ctx.inject(["sidebarRightTabs", "sidebarRight"], (scoped) => {
          const tabs = scoped.get("sidebarRightTabs");
          const right = scoped.get("sidebarRight");
          if (!tabs || !right) return;
          scoped.effect(() => tabs.register({
            id: TAB_ID,
            kind: TAB_KIND,
            priority: "extension",
            keepMounted: true,
            title: () => "偶像",
            guide: [{ id: TAB_ID, order: 26, title: () => "偶像", description: () => "明星/CP 资料、素材、时间线、同人雷达与写前简报" }],
          }), "novel-idole: tab type");
          scoped.effect(() => scoped.slots.inject("sidebar.right.pane.tab", () => scoped.slots.register(
            { name: "sidebar.right.pane.tab", key: TAB_ID, inject: (sessionId) => ({ sessionId, remote }) },
            Panel,
          )), "novel-idole: tab body");
          // DSH hides header utilities on a fresh conversation.
          for (const name of ["conversation.session.header.utilities", "conversation.hero.options"]) {
            scoped.effect(() => scoped.slots.inject(name, () => scoped.slots.register(
              { name, id: "dsh-novel-idole-open", order: 39,
                inject: () => ({ open: () => right.openTab(TAB_KIND) }) },
              OpenButton,
            )), "novel-idole: " + name);
          }
        });
        ctx.effect(() => () => { try { seat?.(); } catch { /* gone */ } });
      },
    };
  },
});
