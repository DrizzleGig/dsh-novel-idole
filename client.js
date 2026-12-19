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

    const VERSION = "0.3.3";
    const C = {
      bg: "var(--dsw-alias-bg-l0,#f7f6f2)",
      card: "var(--dsw-alias-bg-l1,#ffffff)",
      soft: "var(--dsw-alias-bg-l2,#f1efe9)",
      ink: "var(--dsw-alias-label-primary,#292f2b)",
      muted: "var(--dsw-alias-label-secondary,#6b716a)",
      faint: "var(--dsw-alias-label-tertiary,#8d928b)",
      line: "var(--dsw-alias-border-l1,#e5e4de)",
      line2: "var(--dsw-alias-border-l2,#d8d6cf)",
      accent: "#9a5f7a",
      accentSoft: "rgba(154,95,122,.12)",
      blue: "#4f6f9a",
      green: "#3f6b55",
      red: "#a34f4f",
      amber: "#9a6a3f",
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
      root: { padding: "10px 10px 28px", color: C.ink, fontSize: 13, lineHeight: 1.55, background: C.bg, minHeight: "100%" },
      row: { display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" },
      col: { display: "flex", flexDirection: "column", gap: 6 },
      card: { border: `1px solid ${C.line}`, background: C.card, borderRadius: 10, padding: 10, marginBottom: 8 },
      softCard: { border: `1px solid ${C.line}`, background: C.soft, borderRadius: 9, padding: 8, marginBottom: 6 },
      input: { width: "100%", boxSizing: "border-box", border: `1px solid ${C.line2}`, background: C.card, color: C.ink, borderRadius: 7, padding: "6px 8px", fontSize: 12.5, outline: "none" },
      textarea: { width: "100%", boxSizing: "border-box", border: `1px solid ${C.line2}`, background: C.card, color: C.ink, borderRadius: 7, padding: "6px 8px", fontSize: 12.5, minHeight: 64, resize: "vertical", outline: "none", fontFamily: "inherit" },
      button: { border: `1px solid ${C.line2}`, background: C.card, color: C.ink, borderRadius: 7, padding: "5px 9px", fontSize: 12, cursor: "pointer" },
      primary: { border: `1px solid ${C.accent}`, background: C.accent, color: "#fff", borderRadius: 7, padding: "6px 10px", fontSize: 12, cursor: "pointer" },
      ghost: { border: "1px solid transparent", background: "transparent", color: C.muted, borderRadius: 7, padding: "4px 6px", fontSize: 12, cursor: "pointer" },
      danger: { border: `1px solid ${C.red}`, background: "transparent", color: C.red, borderRadius: 7, padding: "5px 9px", fontSize: 12, cursor: "pointer" },
      title: { fontSize: 15, fontWeight: 700, margin: 0 },
      sub: { color: C.muted, fontSize: 11.5 },
      label: { color: C.muted, fontSize: 11, marginBottom: 2 },
      chip: { display: "inline-flex", alignItems: "center", gap: 4, borderRadius: 999, padding: "1px 7px", fontSize: 10.5, fontWeight: 600 },
      tab: (active) => ({ border: `1px solid ${active ? C.accent : C.line}`, background: active ? C.accentSoft : C.card, color: active ? C.accent : C.muted, borderRadius: 999, padding: "3px 10px", fontSize: 12, cursor: "pointer" }),
      link: { color: C.blue, textDecoration: "none", fontSize: 11.5 },
      pre: { whiteSpace: "pre-wrap", wordBreak: "break-word", background: C.soft, border: `1px solid ${C.line}`, borderRadius: 8, padding: 9, fontSize: 12, lineHeight: 1.6, maxHeight: 420, overflow: "auto", fontFamily: "inherit" },
      error: { background: "#fdf0ef", border: "1px solid #e8c4c0", color: "#8a3f3a", borderRadius: 8, padding: "6px 8px", fontSize: 12 },
      notice: { background: "#eef5ef", border: "1px solid #c8ddcc", color: "#2f6b4a", borderRadius: 8, padding: "6px 8px", fontSize: 12 },
      split: { height: 1, background: C.line, margin: "8px 0" },
    };

    function unwrap(value) {
      if (value && value.ok === false) throw new Error(value.message || value.error || "调用失败");
      return value;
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
      return h("label", { style: { display: "block", marginBottom: 6 } },
        label ? h("div", { style: S.label }, label) : null,
        children,
        hint ? h("div", { style: { ...S.sub, marginTop: 2 } }, hint) : null,
      );
    }

    function Card({ title, sub, actions, children }) {
      return h("div", { style: S.card },
        (title || actions) ? h("div", { style: { ...S.row, justifyContent: "space-between", marginBottom: 6 } },
          h("div", null,
            title ? h("div", { style: { fontWeight: 700, fontSize: 13 } }, title) : null,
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
      const [tab, setTab] = React.useState("project");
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
        collect: { platform: "weibo", kind: "search", target: "", type: "all", engine: "bing", biliKind: "search", webKind: "search", pages: 1, limit: 30 },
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

      const setFormPart = (key, patch) => setForm((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
      const flash = (message) => { setNotice(message); setTimeout(() => setNotice(""), 2800); };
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

      const run = async (fn, success = "") => {
        setBusy(true);
        setError("");
        try {
          const value = await fn();
          if (success) flash(success);
          return value;
        } catch (e) {
          setError(String(e?.message ?? e));
          return null;
        } finally {
          setBusy(false);
        }
      };

      const loadAll = async (pid = projectRef.current) => {
        const seq = ++loadSeq.current;
        const status = unwrap(await remote.status(sessionId));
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
        setForm((prev) => ({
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
          setRepairProject(null);
          const previous = projectRef.current;
          if (previous !== nextPid) {
            detailSeq.current++;
            checkSeq.current++;
            if (previous) forms.current.set(previous, currentForm.current);
            const restored = forms.current.get(nextPid) || blankForm.current;
            setForm(current => ({ ...restored, settings: current.settings }));
            setIdentityCandidates([]);
            setCheckResult(null);
            setExportResult(null);
            setPendingExport("");
            setAssetPlatform(""); setAssetClass(""); setAssetQuery("");
            setSummaryDetail(null); setSummaryNotice(""); setNotice("");
            setBrief(drafts.current.get(nextPid) || null);
            setSelectedAsset(null);
            setAssetNext("");
          }
          projectRef.current = nextPid;
          setData({ ...status, project: selectedProject });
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
        const [subValue, cpValue, assetValue, candidateValue, claimValue, timelineValue, fanValue, jobValue, sourceValue, radarValue, summaryValue] = await Promise.all([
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
        commitProject();
        setSummaries(loadedSummaries);
        setJobs(loadedJobs);
        setSources(loadedSources);
        setSubjects(loadedSubjects);
        setCps(loadedCps);
        setAssets(loadedAssets);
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
          setAliasRevision(aliases.revision || 1);
          setAliasText((aliases.entries || []).map((entry) => `${entry.from} => ${entry.to}`).join("\n"));
        } catch { /* 别名读取失败不阻塞主界面 */ }
        if (seq !== loadSeq.current) return false;
        let briefList = [];
        try {
          briefList = unwrap(await remote.listBriefs(sessionId, { projectId: nextPid })).briefs || [];
          if (seq !== loadSeq.current) return false;
          if (briefList.length) {
            const latest = unwrap(await remote.getBrief(sessionId, { projectId: nextPid, briefId: briefList[0].briefId })).brief;
            if (seq !== loadSeq.current) return false;
            setBrief(drafts.current.get(nextPid) || latest);
          } else {
            setBrief(drafts.current.get(nextPid) || null);
          }
        } catch {
          if (seq === loadSeq.current) setBrief(drafts.current.get(nextPid) || null);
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
        loadAll().catch((e) => { setError(String(e?.message ?? e)); setPhase("error"); });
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
        const value = await run(async () => unwrap(await remote.createProject(sessionId, form.project)), "项目已创建");
        if (!value?.project) return;
        setShowCreateProject(false);
        setFormPart("project", { title: "", fandom: "" });
        await loadAll(value.project.projectId);
        setTab("collect");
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

      const addSubject = async () => {        if (!form.subject.name.trim()) { setError("先填人物名。"); return; }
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
        await loadAll();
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
        await loadAll();
      };

      const saveCurrentSource = async (override = {}) => {
        const target = form.collect.target.trim();
        if (!target) { setError("先填采集目标，再保存为关注源。"); return; }
        const platform = override.platform || form.collect.platform;
        const rawKind = override.kind || form.collect.kind;
        const kind = rawKind;
        const value = await run(async () => unwrap(await remote.saveSource(sessionId, {
          projectId,
          platform,
          kind,
          url: target,
          engine: form.collect.engine,
          type: form.collect.type,
          title: target.slice(0, 80),
        })), "已保存关注源");
        if (value) await loadAll();
      };

      const checkSource = async (sourceId) => {
        const value = await run(async () => unwrap(await remote.startWatchlistCheck(sessionId, { projectId, sourceIds: [sourceId] })));
        if (!value) return;
        flash(`已启动检查：${value.jobs?.length || 0} 个任务；完成后去候选审阅`);
        await loadAll();
      };

      const cancelJob = async (jobId) => {
        const value = await run(async () => unwrap(await remote.cancelJob(sessionId, { jobId })), "已请求取消");
        if (value) await loadAll();
      };

      const collect = async (override = {}) => {
        if (busy) return;
        const pid = projectRef.current;
        const cfg = { ...form.collect, ...override };
        if (!cfg.target.trim() && !(cfg.platform === "weibo" && cfg.kind === "hot")) { setError("先填采集目标（关键词/UID/超话/链接）。"); return; }
        setBusy(true);
        setError("");
        try {
          const started = unwrap(await remote.startCollect(sessionId, {
            projectId,
            platform: cfg.platform,
            kind: cfg.kind,
            target: cfg.target.trim(),
            type: cfg.type,
            engine: cfg.engine,
            pages: Number(cfg.pages) || 1,
            limit: Number(cfg.limit) || 30,
          }));
          flash(`任务已提交：${started.jobId}`);
          let finalJob = null;
          for (let i = 0; i < 180; i += 1) {
            await new Promise((resolve) => setTimeout(resolve, 1000));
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
          await loadAll();
          if (projectRef.current === pid && (finalJob?.candidateCount || 0) > 0) setTab("assets");
        } catch (error) {
          setError(String(error?.message ?? error));
        } finally {
          setBusy(false);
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
        setAliasRevision(value.revision || aliasRevision + 1);
        setAliasText((value.entries || []).map((entry) => `${entry.from} => ${entry.to}`).join("\n"));
        await loadAll();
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
        setBrief(value.brief);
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
            await loadAll();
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
        await loadAll();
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
        await run(() => loadAll());
        if (failed.size) setError("以下链接未导入，已保留供重试。" +
          (value.errors || []).map(item => " 第 " + (item.index + 1) + " 条 " + item.error).join(" "));
      };

      const updateAsset = async (assetId, patch) => {
        const value = await run(async () => unwrap(await remote.updateAsset(sessionId, { projectId, assetId, patch })), "素材已更新");
        if (!value) return;
        await loadAll();
        if (projectRef.current === projectId && selectedAsset?.assetId === assetId) setSelectedAsset(value.asset);
      };

      const deleteAsset = async (assetId) => {
        if (!ask("删除这条素材？引用它的说法会标记为来源失效。")) return;
        const value = await run(async () => unwrap(await remote.deleteAsset(sessionId, { projectId, assetId })), "素材已删除");
        if (!value) return;
        detailSeq.current++;
        setSelectedAsset(null);
        await loadAll();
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
        await loadAll();
      };

      const reviewClaim = async (claimId, review) => {
        const value = await run(async () => unwrap(await remote.reviewClaim(sessionId, { projectId, claimId, review })));
        if (value?.claim?.review === "pending" && review === "confirmed") {
          setError("缺少有效证据，说法仍为待审。请先补充本项目的有效素材。");
        } else if (value) flash(review === "rejected" ? "已拒绝" : "已接受");
        if (value) await loadAll();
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
        await loadAll();
      };

      const generateBrief = async () => {
        if (drafts.current.has(projectId)) { setError("请先保存分节编辑。"); return; }
        const value = await run(async () => unwrap(await remote.brief(sessionId, { projectId })), "简报已生成");
        if (!value || projectRef.current !== projectId || drafts.current.has(projectId)) return;
        setExportResult(null);
        setPendingExport("");
        setBrief(value.brief);
        setTab("prepare");
      };

      const editSection = (sectionId, transform) => {
        if (!brief || brief.projectId !== projectId || projectRef.current !== projectId) return;
        const draft = drafts.current.get(projectId) || brief;
        const sections = draft.sections.map(section => section.id === sectionId && !section.locked
          ? { ...section, body: transform(section.body), edited: true } : section);
        const next = { ...draft, sections };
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
        setBrief(value.brief);
        return value.brief;
      };

      const finishSwitch = async (save) => {
        if (save && !await saveBriefSections()) return;
        if (projectRef.current !== projectId) return;
        drafts.current.delete(projectId);
        setPendingSwitch("");
        await run(() => loadAll(pendingSwitch));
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
          const result = await remote.check(sessionId, {projectId, text:form.check.text});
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
        if (result) await loadAll();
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
        if (value) await loadAll();
      };

      const browserLogin = async () => {
        const value = await run(async () => unwrap(await remote.browserLogin(sessionId, { url: "https://m.weibo.cn/" })), "登录窗口已打开");
        if (value) flash(value.hint || "登录窗口已打开");
        await loadAll();
      };

      const browserStatus = async () => {
        await run(async () => { unwrap(await remote.browserStatus(sessionId)); }, "");
        await loadAll();
      };

      const browserStop = async () => {
        const value = await run(async () => unwrap(await remote.browserStop(sessionId)));
        if (value?.stopped) flash("浏览器已关闭");
        else if (value?.reason === "pid-mismatch") setError("未关闭：进程核验不匹配（PID 可能已被复用）。");
        else if (value?.reason === "stale") flash("浏览器已经退出。");
        await loadAll();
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
        await loadAll();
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
          return `${asset.excerpt || ""} ${asset.authorName || ""} ${(asset.tags || []).join(" ")}`.toLowerCase().includes(q);
        }
        return true;
      }), [assets, assetPlatform, assetClass, assetQuery]);

      const selectedFull = selectedAsset || null;
      const theme = BG_THEMES.find((item) => item.id === bgId) || BG_THEMES[0];
      const rootStyle = { ...S.root, background: theme.bg };
      const browser = data?.browser || { running: false };
      const counts = data?.counts || {};

      const renderHeader = () => h("div", { style: { ...S.row, justifyContent: "space-between", marginBottom: 6 } },
        h("div", null,
          h("div", { style: { ...S.title, fontSize: 16 } }, "偶像"),
          h("div", { style: S.sub }, `明星 / CP 二创资料工作台 · v${VERSION}`),
        ),
        h("div", { style: S.row },
          h("select", {
            style: { ...S.input, width: 150, padding: "4px 6px" },
            value: projectId, disabled: busy || Boolean(pendingSwitch),
            onChange: (e) => switchProject(e.target.value),
          },
          h("option", { value: "" }, data?.projects?.length ? "选择项目" : "还没有项目"),
          (data?.projects || []).map((project) => h("option", { key: project.projectId, value: project.projectId }, project.title)),
          ),
          h(Button, { kind: "ghost", onClick: () => setShowCreateProject((value) => !value), title: "新建项目" }, "+ 项目"),
          h(Button, { kind: "ghost", onClick: () => loadAll().catch(() => undefined), title: "刷新" }, "刷新"),
        ),
      );

      const renderStatusBar = () => h("div", { style: { ...S.row, gap: 4, marginBottom: 6 } },
        h("span", { style: { ...S.chip, background: browser.running ? "#e7f1ea" : "#f0f0ed", color: browser.running ? "#2f6b4a" : "#6b716a" } }, browser.running ? "浏览器已开" : "浏览器未开"),
        h("span", { style: { ...S.chip, background: C.soft, color: C.muted } }, `素材 ${counts.assets || 0}`),
        h("span", { style: { ...S.chip, background: counts.candidates ? "#f8eee2" : C.soft, color: counts.candidates ? "#8a5a2f" : C.muted } }, `候选 ${counts.candidates || 0}`),
        h("span", { style: { ...S.chip, background: counts.pendingClaims ? "#f8eee2" : C.soft, color: counts.pendingClaims ? "#8a5a2f" : C.muted } }, `待审 ${counts.pendingClaims || 0}`),
        h("span", { style: { ...S.chip, background: C.soft, color: C.muted } }, `同人 ${counts.fanworks || 0}`),
        counts.staleAssets ? h("span", { style: { ...S.chip, background: "#fdf0ef", color: "#8a3f3a" } }, `失效 ${counts.staleAssets}`) : null,
        h("div", { style: { ...S.row, gap: 4, marginLeft: 2 }, title: "界面底色" },
          h("span", { style: { ...S.sub, fontSize: 10.5 } }, "底色"),
          h("span", {
            style: {
              width: 16,
              height: 16,
              borderRadius: 5,
              border: `1px solid ${C.line2}`,
              background: theme.bg,
              flex: "0 0 auto",
            },
          }),
          h("select", {
            style: { ...S.input, width: 84, padding: "3px 5px", fontSize: 11.5 },
            value: bgId,
            title: "界面底色",
            onChange: (e) => setBgId(e.target.value),
          },
          BG_THEMES.map((item) => h("option", { key: item.id, value: item.id }, item.name)),
          ),
        ),
      );

      const renderProject = () => {
        if (!projectId) {
          return h(Card, { title: "新建项目", sub: "先建一个明星/团体/CP，再开始采集。" },
            h("div", { style: { display: "grid", gridTemplateColumns: "1fr 110px", gap: 6 } },
              h(Field, { label: "标题" }, h("input", { style: S.input, value: form.project.title, placeholder: "例：博君一肖 / 王一博", onChange: (e) => setFormPart("project", { title: e.target.value }) })),
              h(Field, { label: "类型" }, h("select", { style: S.input, value: form.project.type, onChange: (e) => setFormPart("project", { type: e.target.value }) },
                h("option", { value: "solo" }, "单人"),
                h("option", { value: "group" }, "团体"),
                h("option", { value: "cp" }, "CP"),
              )),
            ),
            h(Field, { label: "圈层（可选）" }, h("input", { style: S.input, value: form.project.fandom, placeholder: "内娱 / 韩娱 / 体育 …", onChange: (e) => setFormPart("project", { fandom: e.target.value }) })),
            h("div", { style: { ...S.row, marginTop: 4 } }, h(Button, { kind: "primary", onClick: createProject, disabled: busy }, "创建项目")),
            h("div", { style: { ...S.sub, marginTop: 6 } }, "创建后建议先加人物、CP，再登录微博采集。"),
          );
        }
        const project = data?.project;
        return h("div", null,
          h(Card, { title: project?.title || "项目", sub: `${project?.type || ""}${project?.fandom ? ` · ${project.fandom}` : ""}`,
            actions: h(Button, { kind: "danger", onClick: async () => { if (!ask("删除整个项目？素材/说法/导出都会删除。")) return; const ok = await run(async () => unwrap(await remote.deleteProject(sessionId, { projectId })), "项目已删除"); if (ok) await loadAll(""); } }, "删除项目") },
            h("div", { style: S.sub }, project?.disclaimer || ""),
            h("div", { style: { ...S.row, marginTop: 6 } },
              h("span", { style: { ...S.chip, background: C.soft, color: C.muted } }, `素材 ${counts.assets || 0}`),
              h("span", { style: { ...S.chip, background: C.soft, color: C.muted } }, `事件 ${counts.events || 0}`),
              h("span", { style: { ...S.chip, background: C.soft, color: C.muted } }, `同人 ${counts.fanworks || 0}`),
              h("span", { style: { ...S.chip, background: C.soft, color: C.muted } }, `简报 ${counts.briefs || 0}`),
            ),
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
              h(Button, { kind: "ghost", onClick: async () => { if (!ask(`删除人物 ${subject.name}？`)) return; const ok = await run(async () => unwrap(await remote.deleteSubject(sessionId, { projectId, subjectId: subject.subjectId })), "已删除"); if (ok) await loadAll(); } }, "删除"),
            )) : h("div", { style: S.sub }, "还没有人物。"),
          ),
          h(Card, { title: "CP", sub: "方向固定；逆 CP 建议另建项目。", actions: h(Button, { onClick: () => setShowCpForm((v) => !v) }, showCpForm ? "收起" : "+ CP") },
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
        );
      };

      const renderCollect = () => h("div", null,
        h(Card, { title: "采集浏览器", sub: "独立 Edge/Chrome；登录由你本人完成，插件不存密码。",
          actions: h("div", { style: S.row },
            h(Button, { onClick: browserLogin, disabled: busy }, "打开登录窗口"),
            h(Button, { onClick: browserStatus }, "检测"),
            h(Button, { kind: "ghost", onClick: browserStop }, "关闭"),
          ) },
          h("div", { style: S.sub }, browser.running ? `运行中 · 端口 ${browser.port} · ${browser.tabs?.length || 0} 个标签页` : "未启动。先打开登录窗口，在窗口里登录 m.weibo.cn。"),
        ),
        h(Card, { title: "微博", sub: "搜索 / 主页 / 超话 / 帖子 / 评论；单页单次，默认低频。" },
          h("div", { style: { display: "grid", gridTemplateColumns: "110px 1fr", gap: 6 } },
            h(Field, { label: "类型" }, h("select", { style: S.input, value: form.collect.kind, onChange: (e) => setFormPart("collect", { kind: e.target.value }) },
              h("option", { value: "search" }, "关键词搜索"),
              h("option", { value: "user" }, "明星主页"),
              h("option", { value: "supertopic" }, "超话"),
              h("option", { value: "post" }, "帖子详情"),
              h("option", { value: "comments" }, "评论"),
              h("option", { value: "repost" }, "转发"),
              h("option", { value: "hot" }, "热搜榜"),
            )),
            h(Field, { label: "目标" }, h("input", { style: S.input, value: form.collect.target, placeholder: form.collect.kind === "user" ? "微博 uid 或主页链接" : form.collect.kind === "supertopic" ? "100808 超话链接/ID" : "关键词 / 帖子链接", onChange: (e) => setFormPart("collect", { target: e.target.value }) })),
          ),
          h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 6 } },
            h(Field, { label: "搜索类型" }, h("select", { style: S.input, value: form.collect.type, onChange: (e) => setFormPart("collect", { type: e.target.value }) },
              h("option", { value: "all" }, "综合"), h("option", { value: "realtime" }, "实时"), h("option", { value: "hot" }, "热门"), h("option", { value: "image" }, "图片"), h("option", { value: "video" }, "视频"), h("option", { value: "supertopic" }, "超话"), h("option", { value: "user" }, "用户"),
            )),
            h(Field, { label: "页数" }, h("input", { style: S.input, type: "number", min: 1, max: 10, value: form.collect.pages, onChange: (e) => setFormPart("collect", { pages: e.target.value }) })),
            h(Field, { label: "条数上限" }, h("input", { style: S.input, type: "number", min: 1, max: 300, value: form.collect.limit, onChange: (e) => setFormPart("collect", { limit: e.target.value }) })),
            h("div", { style: { display: "flex", alignItems: "flex-end" } }, h(Button, { kind: "primary", onClick: () => collect({ platform: "weibo" }), disabled: busy }, busy ? "采集中…" : "开始采集")),
          ),
        ),
        h(Card, { title: "B 站 / 全网", sub: "B 站搜索/视频（有字幕会一起取）；全网搜索给候选。" },
          h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 } },
            h("div", null,
              h(Field, { label: "B 站" }, h("select", { style: S.input, value: form.collect.biliKind, onChange: (e) => setFormPart("collect", { biliKind: e.target.value }) },
                h("option", { value: "search" }, "搜索视频"),
                h("option", { value: "video" }, "视频详情"),
                h("option", { value: "comments" }, "评论区"),
              )),
              h(Button, { onClick: () => collect({ platform: "bilibili", kind: form.collect.biliKind }) }, "采 B 站"),
              h(Button, { kind: "ghost", onClick: () => saveCurrentSource({ platform: "bilibili", kind: form.collect.biliKind }), disabled: busy }, "存为关注源"),
            ),
            h("div", null,
              h(Field, { label: "全网" }, h("select", { style: S.input, value: form.collect.webKind, onChange: (e) => setFormPart("collect", { webKind: e.target.value }) },
                h("option", { value: "search" }, "搜索候选"),
                h("option", { value: "url" }, "单 URL 抓取"),
              )),
              h(Field, { label: "引擎" }, h("select", { style: S.input, value: form.collect.engine, onChange: (e) => setFormPart("collect", { engine: e.target.value }) },
                h("option", { value: "bing" }, "必应"), h("option", { value: "baidu" }, "百度"), h("option", { value: "sogou" }, "搜狗"), h("option", { value: "so360" }, "360"),
              )),
              h(Button, { onClick: () => collect({ platform: "web", kind: form.collect.webKind, engine: form.collect.engine }) }, "采全网"),
              h(Button, { kind: "ghost", onClick: () => saveCurrentSource({ platform: "web", kind: form.collect.webKind }), disabled: busy }, "存为关注源"),
            ),
          ),
        ),
        h(Card, { title: "同人链接", sub: "AO3/LOFTER 单链接；只存元数据与短摘要，不抓全文。" },
          h(Field, { label: "AO3 / LOFTER 单作品链接" }, h("textarea", { style: S.textarea, value: form.fanwork.urls, placeholder: "https://archiveofourown.org/works/... 或 https://xxx.lofter.com/post/...", onChange: (e) => setFormPart("fanwork", { urls: e.target.value }) })),
          h(Button, { kind: "primary", onClick: scanFanworks, disabled: busy }, "扫描链接"),
        ),
        h(Card, { title: "手工导入", sub: "笔记直接入库，网页抓取后进入候选，需审阅后入库。" },
          h(Field, { label: "文本" }, h("textarea", { style: S.textarea, value: form.manual.text, placeholder: "采访摘录、公开资料、你自己整理的笔记…", onChange: (e) => setFormPart("manual", { text: e.target.value }) })),
          h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 } },
            h(Field, { label: "来源 URL（可选）" }, h("input", { style: S.input, value: form.manual.url, onChange: (e) => setFormPart("manual", { url: e.target.value }) })),
            h(Field, { label: "标题（可选）" }, h("input", { style: S.input, value: form.manual.title, onChange: (e) => setFormPart("manual", { title: e.target.value }) })),
          ),
          h(Field, { label: "或链接列表（每行一个，最多 10）" }, h("textarea", { style: S.textarea, value: form.manual.urls, onChange: (e) => setFormPart("manual", { urls: e.target.value }) })),
          h(Button, { onClick: ingestManual, disabled: busy }, "导入"),
        ),
        h(Card, { title: "关注源", sub: "保存后可按 source 检查更新；只取游标之后的新内容，能力标 best-effort。",
          actions: h(Button, { kind: "ghost", onClick: saveCurrentSource, disabled: busy }, "保存当前目标") },
          sources.length ? sources.map((source) => h("div", { key: source.sourceId, style: { ...S.softCard, ...S.row, justifyContent: "space-between" } },
            h("div", null,
              h("div", { style: { fontWeight: 600 } }, source.title || source.url),
              h("div", { style: S.sub }, `${PLATFORM_LABEL[source.platform] || source.platform} · ${source.kind} · 上次 ${shortTime(source.lastCapturedAt) || "未检查"}${source.lastStatus ? ` · ${source.lastStatus}` : ""}`),
            ),
            h(Button, { kind: "ghost", onClick: () => checkSource(source.sourceId), disabled: busy }, "检查更新"),
          )) : h("div", { style: S.sub }, "还没有关注源。填好上面的采集目标后点「保存当前目标」。"),
        ),
        h(Card, { title: "任务记录", sub: "最近 6 次采集。" },
          jobs.length ? jobs.map((job) => h("div", { key: job.jobId, style: S.softCard },
            h("div", { style: { ...S.row, justifyContent: "space-between" } },
              h("span", { style: { fontWeight: 600 } }, `${PLATFORM_LABEL[job.platform] || job.platform} · ${job.kind}`),
              h("span", { style: { ...S.chip, background: job.status === "succeeded" ? "#e7f1ea" : job.status === "running" ? "#e8eef6" : "#f8eee2", color: job.status === "succeeded" ? "#2f6b4a" : job.status === "running" ? "#3f5f8a" : "#8a5a2f" } }, job.status),
            ),
            h("div", { style: S.sub }, job.summary || job.target || ""),
            job.error ? h("div", { style: { ...S.sub, color: C.red } }, job.error) : null,
            job.warnings?.length ? h("div", { style: { ...S.sub, color: C.amber } }, `提示：${job.warnings.map((item) => item.message || item.code).join("；")}`) : null,
            ["queued", "running", "cancel-requested"].includes(job.status)
              ? h(Button, { kind: "ghost", onClick: () => cancelJob(job.jobId) }, "取消任务")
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
                  h("span", { style: { ...S.chip, background: candidate.status === "promoted" ? "#e7f1ea" : candidate.status === "discarded" ? "#f0f0ed" : "#f8eee2", color: candidate.status === "promoted" ? "#2f6b4a" : candidate.status === "discarded" ? "#6b716a" : "#8a5a2f" } }, candidate.status),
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
          h("button", { style: S.tab(assetView === "library"), onClick: () => setAssetView("library") }, `正式素材 ${assets.length}`),
          h("button", { style: S.tab(assetView === "candidates"), onClick: () => setAssetView("candidates") }, `候选 ${candidates.filter((item) => item.status === "pending" || item.status === "risk").length}`),
        ),
        assetView === "candidates" ? renderCandidates() : h("div", null,
        h("div", { style: { ...S.row, marginBottom: 6 } },
          h("input", { style: { ...S.input, flex: "1 1 140px" }, placeholder: "搜素材…", value: assetQuery, onChange: (e) => setAssetQuery(e.target.value) }),
          h("select", { style: { ...S.input, width: 100 }, value: assetPlatform, onChange: (e) => setAssetPlatform(e.target.value) },
            h("option", { value: "" }, "全部平台"),
            Object.entries(PLATFORM_LABEL).map(([id, label]) => h("option", { key: id, value: id }, label)),
          ),
          h("select", { style: { ...S.input, width: 100 }, value: assetClass, onChange: (e) => setAssetClass(e.target.value) },
            h("option", { value: "" }, "全部分类"),
            Object.entries(TONE).map(([id, tone]) => h("option", { key: id, value: id }, tone.label)),
          ),
        ),
        h("div", { style: { ...S.sub, marginBottom: 6 } }, `已加载 ${assets.length} 条，匹配 ${filteredAssets.length} 条${assetNext ? "，还有更多" : ""}`),
        assetNext ? h(Button, { onClick: loadMoreAssets, disabled: busy }, "加载更多素材") : null,
        h("div", { style: { display: "grid", gridTemplateColumns: selectedFull ? "1fr" : "1fr", gap: 8 } },
          selectedFull ? h(Card, { title: "素材详情", actions: h(Button, { kind: "ghost", onClick: () => { detailSeq.current++; setSelectedAsset(null); } }, "关闭") },
            h("div", { style: { ...S.row, marginBottom: 4 } },
              h(Badge, { tone: selectedFull.classification }),
              h("span", { style: S.sub }, `${PLATFORM_LABEL[selectedFull.platform] || selectedFull.platform} · ${selectedFull.kind}`),
              selectedFull.stale ? h("span", { style: { ...S.chip, background: "#fdf0ef", color: "#8a3f3a" } }, "来源失效") : null,
            ),
            h("div", { style: { fontWeight: 600 } }, selectedFull.authorName || selectedFull.author?.name || "未知作者"),
            h("div", { style: S.sub }, `${shortTime(selectedFull.publishedAt)} · ${selectedFull.displayUrl || selectedFull.url}`),
            h("div", { style: { ...S.row, margin: "6px 0" } },
              Object.entries(TONE).map(([id]) => h(Button, { key: id, kind: selectedFull.classification === id ? "primary" : "normal", onClick: () => updateAsset(selectedFull.assetId, { classification: id }) }, TONE[id].label)),
            ),
            h("div", { style: S.pre }, selectedFull.text || selectedFull.excerpt || "（无正文）"),
            h("div", { style: { ...S.row, marginTop: 6 } },
              h("a", { href: selectedFull.displayUrl || selectedFull.url, target: "_blank", rel: "noreferrer", style: S.link }, "打开原帖"),
              selectedFull.rawUrl && selectedFull.rawUrl !== (selectedFull.displayUrl || selectedFull.url)
                ? h("a", { href: selectedFull.rawUrl, target: "_blank", rel: "noreferrer", style: { ...S.link, color: C.muted } }, "原始链接（含追踪参数）")
                : null,
              h(Button, { kind: "ghost", onClick: () => { setFormPart("claim", { evidence: selectedFull.assetId, statement: "" }); setArchiveTab("claims"); setTab("archive"); } }, "以此为证据写说法"),
              h(Button, { kind: "danger", onClick: () => deleteAsset(selectedFull.assetId) }, "删除"),
            ),
          ) : null,
          filteredAssets.map((asset) => h("div", {
            key: asset.assetId,
            style: { ...S.card, cursor: "pointer", borderColor: selectedAsset?.assetId === asset.assetId ? C.accent : C.line },
            onClick: async () => {
              const request = ++detailSeq.current;
              setSelectedAsset(asset);
              try {
                const full = unwrap(await remote.getAsset(sessionId, { projectId, assetId: asset.assetId }));
                if (projectRef.current === projectId && detailSeq.current === request &&
                    full.asset?.assetId === asset.assetId && full.asset.projectId === projectId) setSelectedAsset(full.asset);
              } catch {
                // keep the meta
              }
            },
          },
            h("div", { style: { ...S.row, justifyContent: "space-between" } },
              h("div", { style: { ...S.row } },
                h("span", { style: { ...S.chip, background: C.soft, color: C.muted } }, PLATFORM_LABEL[asset.platform] || asset.platform),
                h(Badge, { tone: asset.classification }),
                asset.stale ? h("span", { style: { ...S.chip, background: "#fdf0ef", color: "#8a3f3a" } }, "失效") : null,
              ),
              h("span", { style: S.sub }, shortTime(asset.publishedAt) || "日期未知"),
            ),
            h("div", { style: { fontWeight: 600, marginTop: 3, fontSize: 12.5 } }, asset.authorName || "未知作者"),
            h("div", { style: { ...S.sub, marginTop: 2 } }, asset.excerpt || "（无摘录）"),
            h("div", { style: { ...S.row, marginTop: 4 } },
              (asset.tags || []).slice(0, 4).map((tag) => h("span", { key: tag, style: { ...S.chip, background: C.soft, color: C.muted } }, tag)),
              (asset.riskFlags || []).includes("privacy-risk") ? h("span", { style: { ...S.chip, background: "#fdf0ef", color: "#8a3f3a" } }, "隐私风险") : null,
              (asset.riskFlags || []).includes("minor-risk") ? h("span", { style: { ...S.chip, background: "#fdf0ef", color: "#8a3f3a" } }, "未成年") : null,
            ),
          )),
        ),
        !filteredAssets.length ? h(Empty, { title: "还没有素材", desc: "去「采集」页跑一次微博搜索，或手工导入。", action: h(Button, { onClick: () => setTab("collect") }, "去采集") }) : null,
      ),
    );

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
            )) : h("div", { style: S.sub }, "还没有事件。可以从素材详情里复制 assetId 作为证据。"),
            h("div", { style: { ...S.softCard, marginTop: 8 } },
              h("div", { style: { display: "grid", gridTemplateColumns: "100px 1fr", gap: 6 } },
                h(Field, { label: "日期" }, h("input", { style: S.input, type: "date", value: form.event.date, onChange: (e) => setFormPart("event", { date: e.target.value }) })),
                h(Field, { label: "标题" }, h("input", { style: S.input, value: form.event.title, onChange: (e) => setFormPart("event", { title: e.target.value }) })),
              ),
              h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 6 } },
                h(Field, { label: "类型" }, h("select", { style: S.input, value: form.event.type, onChange: (e) => setFormPart("event", { type: e.target.value }) },
                  [["interaction", "互动"], ["work", "作品"], ["statement", "发言"], ["controversy", "争议"], ["birthday", "生日"], ["stage", "舞台"], ["award", "获奖"], ["brand", "品牌"], ["other", "其它"]].map(([id, label]) => h("option", { key: id, value: id }, label)),
                )),
                h(Field, { label: "状态" }, h("select", { style: S.input, value: form.event.status, onChange: (e) => setFormPart("event", { status: e.target.value }) },
                  h("option", { value: "fact" }, "事实"), h("option", { value: "reported" }, "报道"), h("option", { value: "rumor" }, "传闻"), h("option", { value: "fanon" }, "同人"),
                )),
                h(Field, { label: "证据 assetId（逗号）" }, h("input", { style: S.input, value: form.event.evidence, onChange: (e) => setFormPart("event", { evidence: e.target.value }) })),
              ),
              h(Button, { kind: "primary", onClick: saveEvent, disabled: busy }, "保存事件"),
            ),
          ),
          h(Card, { title: "素材时间轴", sub: "按发布时间排序；不等于事件。" },
            moments.length ? moments.slice(0, 40).map((asset) => h("div", { key: asset.assetId, style: { ...S.softCard, cursor: "pointer" }, onClick: () => { detailSeq.current++; setSelectedAsset(asset); setTab("assets"); } },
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
                h("span", { style: { ...S.chip, background: claim.review === "confirmed" ? "#e7f1ea" : claim.review === "rejected" ? "#f0f0ed" : "#f8eee2", color: claim.review === "confirmed" ? "#2f6b4a" : claim.review === "rejected" ? "#6b716a" : "#8a5a2f" } }, claim.review || "pending"),
              ),
              h("div", { style: { marginTop: 3 } }, claim.statement),
              claim.evidence?.length ? h("div", { style: S.sub }, `证据：${claim.evidence.join("、")}`) : h("div", { style: { ...S.sub, color: C.red } }, "无来源"),
              h("div", { style: { ...S.row, marginTop: 4 } },
                h(Button, { kind: "ghost", onClick: () => reviewClaim(claim.claimId, "confirmed") }, "接受"),
                h(Button, { kind: "ghost", onClick: () => reviewClaim(claim.claimId, "rejected") }, "拒绝"),
                h(Button, { kind: "ghost", onClick: async () => { if (!ask("删除这条说法？")) return; const ok = await run(async () => unwrap(await remote.deleteClaim(sessionId, { projectId, claimId: claim.claimId })), "已删除"); if (ok) await loadAll(); } }, "删除"),
              ),
            )) : h("div", { style: S.sub }, "还没有说法。"),
          ),
          h(Card, { title: "新增说法", sub: "一条说法至少要有一个证据素材。" },
            h(Field, { label: "说法" }, h("textarea", { style: { ...S.textarea, minHeight: 48 }, value: form.claim.statement, onChange: (e) => setFormPart("claim", { statement: e.target.value }) })),
            h("div", { style: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 } },
              h(Field, { label: "状态" }, h("select", { style: S.input, value: form.claim.status, onChange: (e) => setFormPart("claim", { status: e.target.value }) },
                h("option", { value: "fact" }, "事实"), h("option", { value: "reported" }, "报道"), h("option", { value: "rumor" }, "传闻"), h("option", { value: "fanon" }, "同人"),
              )),
              h(Field, { label: "主体（可选）" }, h("select", { style: S.input, value: form.claim.subjectId, onChange: (e) => setFormPart("claim", { subjectId: e.target.value }) },
                h("option", { value: "" }, "不指定"),
                subjects.map((subject) => h("option", { key: subject.subjectId, value: subject.subjectId }, subject.name)),
              )),
            ),
            h(Field, { label: "证据 assetId（逗号分隔）" }, h("input", { style: S.input, value: form.claim.evidence, onChange: (e) => setFormPart("claim", { evidence: e.target.value }) })),
            h(Button, { kind: "primary", onClick: saveClaim, disabled: busy }, "保存说法"),
          ),
        ) : null,
        archiveTab === "cp" ? renderCpProfile() : null,
      );

      const renderCpProfile = () => {
        const cp = cps[0];
        if (!cp) return h(Empty, { title: "还没有 CP 档案", desc: "去「项目」页建一个 CP。", action: h(Button, { onClick: () => { setTab("project"); setShowCpForm(true); } }, "去建 CP") });
        return h(Card, { title: cp.name, sub: `${cp.direction || "方向未填"} · ${cp.tropes?.join("、") || "还没有标签"}` },
          h(Field, { label: "方向" }, h("input", { style: S.input, value: cp.direction, onChange: (e) => setFormPart("cp", { direction: e.target.value }) })),
          h(Field, { label: "标签（逗号）" }, h("input", { style: S.input, defaultValue: (cp.tropes || []).join("、"), onChange: (e) => setFormPart("cp", { tropes: e.target.value }) })),
          h(Field, { label: "关系动态" }, h("textarea", { style: S.textarea, defaultValue: cp.dynamics || "", onChange: (e) => setFormPart("cp", { dynamics: e.target.value }) })),
          h(Field, { label: "雷点/注意" }, h("textarea", { style: { ...S.textarea, minHeight: 44 }, defaultValue: cp.warnings || "", onChange: (e) => setFormPart("cp", { warnings: e.target.value }) })),
          h(Button, { kind: "primary", onClick: async () => {
            const value = await run(async () => unwrap(await remote.saveCpProfile(sessionId, {
              projectId,
              cpId: cp.cpId,
              name: cp.name,
              direction: form.cp.direction || cp.direction,
              tropes: splitList(form.cp.tropes || (cp.tropes || []).join("、")),
              dynamics: form.cp.dynamics || cp.dynamics,
              warnings: form.cp.warnings || cp.warnings,
            })), "CP 档案已保存");
            if (value) await loadAll();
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

      const renderPrepare = () => h("div", null,
        h(Card, { title: "写前简报", sub: "确定性生成、每条带来源；可再让 Agent 改写后保存。",
          actions: h(Button, { kind: "primary", onClick: generateBrief, disabled: busy }, busy ? "生成中…" : "生成简报") },
          brief ? h("div", null,
            brief.warnings?.length ? h("div", { style: S.error }, brief.warnings.join("；")) : null,
            brief.sections?.length ? h("div", null,
              brief.sections.map((section) => h("div", { key: section.id, style: S.softCard },
                h("div", { style: { ...S.row, justifyContent: "space-between" } },
                  h("div", { style: { fontWeight: 600 } }, section.title || section.id),
                  h("span", { style: S.sub }, `引用 ${section.citations?.length || 0} 条${section.edited ? " · 已改" : ""}`),
                ),
                h("textarea", { style: { ...S.textarea, minHeight: 70, marginTop: 4 }, disabled: busy || section.locked, value: section.body || "", onChange: (e) => updateBriefSection(section.id, e.target.value) }),
                h("div", { style: { ...S.row, marginTop: 3 } },
                  h(Button, { kind: "ghost", disabled: busy || section.locked, onClick: () => keepOnlySourced(section.id) }, "只保留有出处"),
                ),
              )),
              h(Button, { kind: "primary", onClick: saveBriefSections, disabled: busy, style: { marginBottom: 6 } }, "保存分节编辑"),
              h("div", { style: S.sub }, "正文里的 [[cite:assetId]] 是出处标记；导出时会渲染成来源链接。无出处句子只标记/过滤，不自动删素材。"),
            ) : h("pre", { style: S.pre }, brief.markdown || ""),
            h("div", { style: { ...S.row, marginTop: 6 } },
              h(Button, { onClick: () => doExport("markdown") }, "导出 Markdown"),
              h(Button, { onClick: () => doExport("json") }, "导出 JSON"),
              h(Button, { onClick: () => doExport("kit") }, "导出 kit 来源包"),
              h(Button, { onClick: () => doExport("fanfic") }, "导出 fanfic 提案"),
              h(Button, { onClick: () => doExport("persona") }, "导出 persona 提案"),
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
        h(Card, { title: "边界检查", sub: "隐私/未成年/露骨/诽谤/拉踩/缺少虚构声明。" },
          h(Field, { label: "要检查的文本" }, h("textarea", { style: S.textarea, value: form.check.text, onChange: (e) => { checkSeq.current++; setCheckResult(null); setFormPart("check", { text:e.target.value }); } })),
          h(Button, { onClick: doCheck, disabled: busy }, "检查"),
          checkResult ? h("div", { style: { marginTop: 6 } },
            h("div", { style: checkResult.ok ? S.notice : S.error }, checkResult.ok ? "没有 blocker；仍请人工核对。" : "存在 blocker，先改再导出。"),
            (checkResult.findings || []).map((item, index) => h("div", { key: index, style: { ...S.sub, marginTop: 4 } }, `[${item.severity}] ${item.message}`)),
          ) : null,
        ),
        h(Card, { title: "限额与保留", sub: "默认人工在环；调大之前先想清楚平台风控。" },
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
            h("textarea", { style: { ...S.textarea, minHeight: 72 }, value: aliasText, onChange: (e) => setAliasText(e.target.value), placeholder: "happy ending => HE" }),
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

      if (phase === "loading") {
        return h("div", { style: rootStyle }, renderHeader(), h("div", { style: { ...S.sub, padding: 20, textAlign: "center" } }, "加载中…"), error ? h("div", { style: S.error }, error) : null);
      }
      if (phase === "error") {
        return h("div", { style: rootStyle }, renderHeader(), repairButton, h("div", { style: S.error }, error || "加载失败"), h("div", { style: { marginTop: 8 } }, h(Button, { onClick: () => loadAll().catch(() => undefined) }, "重试")));
      }

      return h("div", { style: rootStyle },
        renderHeader(),
        showCreateProject && projectId ? h(Card, { title: "新建项目", actions: h(Button, { kind: "ghost", onClick: () => setShowCreateProject(false) }, "关闭") },
          h("div", { style: S.row },
            h("input", { style: { ...S.input, flex: "1 1 120px" }, placeholder: "项目标题", value: form.project.title, onChange: (e) => setFormPart("project", { title: e.target.value }) }),
            h("select", { style: { ...S.input, width: 90 }, value: form.project.type, onChange: (e) => setFormPart("project", { type: e.target.value }) },
              h("option", { value: "cp" }, "CP"), h("option", { value: "solo" }, "单人"), h("option", { value: "group" }, "团体"),
            ),
            h(Button, { kind: "primary", onClick: createProject, disabled: busy }, "创建"),
          ),
        ) : null,
        pendingSwitch ? h(Card, { title: "当前简报有未保存的编辑" },
          h(Button, { disabled: busy, kind: "primary", onClick: () => finishSwitch(true) }, "保存并切换"),
          h(Button, { disabled: busy, onClick: () => finishSwitch(false) }, "放弃并切换"),
          h(Button, { disabled: busy, onClick: () => setPendingSwitch("") }, "取消切换"),
        ) : null,
        renderStatusBar(),
        repairButton,
        error ? h("div", { style: { ...S.error, marginBottom: 6 } }, error) : null,
        notice ? h("div", { style: { ...S.notice, marginBottom: 6 } }, notice) : null,
        h("div", { style: { ...S.row, margin: "6px 0 8px" } },
          [["project", "项目"], ["collect", "采集"], ["assets", "素材"], ["archive", "档案"], ["fanworks", "同人"], ["prepare", "准备"]].map(([id, label]) => h("button", { key: id, style: S.tab(tab === id), onClick: () => setTab(id) }, label)),
        ),
        tab === "project" ? renderProject() : null,
        tab === "collect" ? (projectId ? renderCollect() : h(Empty, { title: "先建项目", desc: "采集需要项目归属。", action: h(Button, { onClick: () => setTab("project") }, "去建项目") })) : null,
        tab === "assets" ? (projectId ? renderAssets() : h(Empty, { title: "先建项目", desc: "素材需要项目归属。", action: h(Button, { onClick: () => setTab("project") }, "去建项目") })) : null,
        tab === "archive" ? (projectId ? renderArchive() : h(Empty, { title: "先建项目", desc: "档案需要项目归属。", action: h(Button, { onClick: () => setTab("project") }, "去建项目") })) : null,
        tab === "fanworks" ? (projectId ? renderFanworks() : h(Empty, { title: "先建项目", desc: "同人雷达需要项目归属。", action: h(Button, { onClick: () => setTab("project") }, "去建项目") })) : null,
        tab === "prepare" ? (projectId ? renderPrepare() : h(Empty, { title: "先建项目", desc: "简报需要项目归属。", action: h(Button, { onClick: () => setTab("project") }, "去建项目") })) : null,
      );
    }

    const TAB_ID = "dsh-novel-idole";
    const TAB_KIND = "novel-idole";

    function OpenButton({ open }) {
      return h("button", {
        type: "button", onClick: open, title: "打开偶像二创面板",
        style: {
          border: "1px solid var(--dsw-alias-border-l1,#e8e7e0)",
          background: "var(--dsw-alias-bg-l1,#fff)",
          color: "var(--dsw-alias-label-primary,#292f2b)",
          borderRadius: 8, padding: "3px 9px", cursor: "pointer", fontSize: 12,
        },
      }, "偶像");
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
          scoped.effect(() => scoped.slots.inject("conversation.session.header.utilities", () => scoped.slots.register(
            { name: "conversation.session.header.utilities", id: "dsh-novel-idole-open", order: 39,
              inject: () => ({ open: () => { try { right.openTab(TAB_KIND); } catch (e) { console.error("[novel-idole] openTab", e); } } }) },
            OpenButton,
          )), "novel-idole: header button");
        });
        ctx.effect(() => () => { try { seat?.(); } catch { /* gone */ } });
      },
    };
  },
});
