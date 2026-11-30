import fs from "node:fs/promises";
import path from "node:path";
import net from "node:net";
import { spawn, execFile } from "node:child_process";
import { fail, CODES } from "./core/errors.mjs";
import { resolvePublicHost } from "./core/url.mjs";
import { nowIso } from "./core/time.mjs";

const SESSION_FILE = "browser/session.json";
const BROWSER_CANDIDATES = [
  process.env.DSH_BROWSER_PATH,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
].filter(Boolean);

const DEFAULT_START_URL = "https://m.weibo.cn/";

async function exists(target) {
  try {
    await fs.access(target);
    return true;
  } catch {
    return false;
  }
}

export async function detectBrowserPath() {
  for (const candidate of BROWSER_CANDIDATES) {
    if (await exists(candidate)) return candidate;
  }
  fail(
    CODES.BROWSER_UNAVAILABLE,
    "没有找到 Edge/Chrome。可设置 DSH_BROWSER_PATH 指向 msedge.exe 或 chrome.exe。",
  );
}

async function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function httpJson(url, timeoutMs = 1500) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

function runFile(command, args, timeoutMs = 6000) {
  return new Promise((resolve) => {
    execFile(command, args, { windowsHide: true, timeout: timeoutMs }, (error, stdout) => {
      resolve(error ? "" : String(stdout || ""));
    });
  });
}

/** Read PID identity without killing anything. Exported for tests. */
export async function readProcessInfo(pid) {
  const value = Number(pid);
  if (!Number.isInteger(value) || value <= 0) return null;
  if (process.platform === "win32") {
    const script = `$p = Get-CimInstance Win32_Process -Filter "ProcessId=${value}" -ErrorAction SilentlyContinue; if ($p) { $p | Select-Object Name,CommandLine | ConvertTo-Json -Compress }`;
    const stdout = await runFile("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", script]);
    if (!stdout.trim()) return null;
    try {
      const data = JSON.parse(stdout.trim());
      if (!data?.Name) return null;
      return { name: String(data.Name || ""), commandLine: String(data.CommandLine || "") };
    } catch {
      return null;
    }
  }
  const stdout = await runFile("ps", ["-p", String(value), "-o", "comm=,args="]);
  const line = stdout.trim();
  if (!line) return null;
  const [name, ...rest] = line.split(/\s+/);
  return { name, commandLine: rest.join(" ") };
}

/**
 * A PID may be reused after the browser exits; never kill a process unless its
 * image and command line still point at this plugin's profile/CDP port.
 */
export async function verifySessionProcess(session, { info = readProcessInfo } = {}) {
  if (!session?.pid) return { ok: false, reason: "stale" };
  let processInfo = null;
  try {
    processInfo = await info(session.pid);
  } catch {
    processInfo = null;
  }
  if (!processInfo) return { ok: false, reason: "stale" };
  const expectedName = path.basename(String(session.browserPath || "")).toLowerCase();
  const actualName = path.basename(String(processInfo.name || "")).toLowerCase();
  if (!expectedName || actualName !== expectedName) {
    return { ok: false, reason: "pid-mismatch", expectedName, actualName };
  }
  const commandLine = String(processInfo.commandLine || "");
  const profile = String(session.profile || "");
  const port = String(session.port || "");
  if (!profile || !port || !commandLine.includes(`--user-data-dir=${profile}`) || !commandLine.includes(`--remote-debugging-port=${port}`)) {
    return { ok: false, reason: "pid-mismatch", expectedName, actualName };
  }
  return { ok: true };
}

class Cdp {
  constructor(wsUrl) {
    this.wsUrl = wsUrl;
    this.ws = null;
    this.nextId = 1;
    this.pending = new Map();
    this.listeners = new Map();
  }

  async open() {
    if (this.ws && this.ws.readyState === 1) return this;
    const WebSocketImpl = globalThis.WebSocket;
    if (typeof WebSocketImpl !== "function") {
      fail(CODES.BROWSER_UNAVAILABLE, "当前 Node 没有 WebSocket，无法连接 CDP。");
    }
    this.ws = new WebSocketImpl(this.wsUrl);
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("CDP 连接超时")), 8000);
      this.ws.addEventListener("open", () => {
        clearTimeout(timer);
        resolve();
      }, { once: true });
      this.ws.addEventListener("error", (event) => {
        clearTimeout(timer);
        reject(event?.error || new Error("CDP 连接失败"));
      }, { once: true });
    });
    this.ws.addEventListener("message", (event) => {
      let payload;
      try {
        payload = JSON.parse(String(event.data));
      } catch {
        return;
      }
      if (!payload.id) return;
      if (payload.method) {
        for (const handler of this.listeners.get(payload.method) || []) {
          try {
            handler(payload.params || {});
          } catch {
            // listeners must not break the CDP loop
          }
        }
      }
      const pending = this.pending.get(payload.id);
      if (!pending) return;
      this.pending.delete(payload.id);
      if (payload.error) pending.reject(new Error(payload.error.message || "CDP error"));
      else pending.resolve(payload.result);
    });
    return this;
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP ${method} 超时`));
      }, 30000);
      this.pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          resolve(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  on(method, handler) {
    if (!this.listeners.has(method)) this.listeners.set(method, new Set());
    this.listeners.get(method).add(handler);
    return () => {
      const set = this.listeners.get(method);
      if (!set) return;
      set.delete(handler);
      if (!set.size) this.listeners.delete(method);
    };
  }

  close() {
    try {
      this.ws?.close();
    } catch {
      // ignore
    }
    for (const pending of this.pending.values()) {
      pending.reject(new Error("CDP 连接已关闭"));
    }
    this.pending.clear();
    this.ws = null;
  }
}

export class BrowserSession {
  constructor({ dir, log } = {}) {
    this.dir = path.resolve(String(dir || "."));
    this.root = path.join(this.dir, ".dsh-novel-idole");
    this.sessionPath = path.join(this.root, SESSION_FILE);
    this.cdp = null;
    this.targetId = "";
    this.log = typeof log === "function" ? log : async () => undefined;
  }

  async readSession() {
    try {
      return JSON.parse(await fs.readFile(this.sessionPath, "utf8"));
    } catch {
      return null;
    }
  }

  async writeSession(value) {
    await fs.mkdir(path.dirname(this.sessionPath), { recursive: true });
    await fs.writeFile(this.sessionPath, `${JSON.stringify(value, null, 2)}\n`, "utf8");
  }

  async clearSession() {
    await fs.rm(this.sessionPath, { force: true }).catch(() => undefined);
  }

  async version(port) {
    try {
      return await httpJson(`http://127.0.0.1:${port}/json/version`, 1200);
    } catch {
      return null;
    }
  }

  async status() {
    const session = await this.readSession();
    if (!session?.port) return { running: false, loggedIn: null };
    const version = await this.version(session.port);
    if (!version) return { running: false, stale: true, port: session.port, pid: session.pid };
    let tabs = [];
    try {
      const list = await httpJson(`http://127.0.0.1:${session.port}/json/list`, 1500);
      tabs = (Array.isArray(list) ? list : [])
        .filter((item) => item.type === "page")
        .slice(0, 20)
        .map((item) => ({ id: item.id, title: item.title, url: item.url }));
    } catch {
      tabs = [];
    }
    return {
      running: true,
      port: session.port,
      pid: session.pid,
      browserPath: session.browserPath,
      profile: session.profile,
      startedAt: session.startedAt,
      tabs,
      version: version.Browser || "",
    };
  }

  async ensure({ startUrl = DEFAULT_START_URL } = {}) {
    if (startUrl) await resolvePublicHost(startUrl);
    const session = await this.readSession();
    if (session?.port && (await this.version(session.port))) {
      this.port = session.port;
      this.pid = session.pid;
      await this.ensurePage(startUrl);
      return this;
    }
    return this.launch({ startUrl });
  }

  async launch({ startUrl = DEFAULT_START_URL } = {}) {
    if (startUrl) await resolvePublicHost(startUrl);
    await fs.mkdir(this.root, { recursive: true });
    const browserPath = await detectBrowserPath();
    const profile = path.join(this.root, "browser", "profile");
    await fs.mkdir(profile, { recursive: true });
    const port = await freePort();
    const args = [
      `--remote-debugging-port=${port}`,
      "--remote-debugging-address=127.0.0.1",
      `--user-data-dir=${profile}`,
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-background-networking",
      "--disable-component-update",
      startUrl,
    ];
    const child = spawn(browserPath, args, {
      detached: true,
      stdio: "ignore",
      windowsHide: false,
    });
    child.unref();
    const startedAt = nowIso();
    let version = null;
    const deadline = Date.now() + 18000;
    while (Date.now() < deadline) {
      version = await this.version(port);
      if (version) break;
      await new Promise((resolve) => setTimeout(resolve, 350));
    }
    if (!version) {
      fail(CODES.BROWSER_UNAVAILABLE, "浏览器没有在 18 秒内启动（CDP 端口无响应）。");
    }
    const session = {
      pid: child.pid,
      port,
      profile,
      browserPath,
      startedAt,
      lastSeenAt: nowIso(),
    };
    await this.writeSession(session);
    this.port = port;
    this.pid = child.pid;
    await this.ensurePage(startUrl);
    await this.log({ event: "browser-launch", port, browserPath });
    return this;
  }

  async pageList() {
    if (!this.port) await this.ensure();
    const list = await httpJson(`http://127.0.0.1:${this.port}/json/list`, 2000);
    return (Array.isArray(list) ? list : []).filter((item) => item.type === "page");
  }

  async ensurePage(startUrl = DEFAULT_START_URL) {
    if (startUrl) await resolvePublicHost(startUrl);
    if (!this.port) await this.ensure({ startUrl });
    let pages = await this.pageList();
    let page = pages.find((item) => item.url && item.url !== "about:blank") || pages[0];
    if (!page) {
      try {
        const response = await fetch(`http://127.0.0.1:${this.port}/json/new?${encodeURIComponent(startUrl)}`, {
          method: "PUT",
          signal: AbortSignal.timeout(3000),
        });
        if (response.ok) page = await response.json();
      } catch {
        // fall through
      }
    }
    if (!page?.webSocketDebuggerUrl) {
      fail(CODES.BROWSER_UNAVAILABLE, "浏览器没有可用的页面 target。");
    }
    if (this.targetId !== page.id || !this.cdp) {
      this.cdp?.close();
      this.cdp = new Cdp(page.webSocketDebuggerUrl);
      await this.cdp.open();
      this.targetId = page.id;
      await this.cdp.send("Page.enable");
      await this.cdp.send("Runtime.enable");
      try {
        await this.cdp.send("Network.enable");
      } catch {
        // Network events are best-effort; final URL validation still runs.
      }
    }
    return page;
  }

  async navigate(url, { waitMs = 1200, timeoutMs = 25000 } = {}) {
    await resolvePublicHost(url);
    await this.ensurePage(url);
    const redirects = [];
    const offRedirect = this.cdp.on("Network.requestWillBeSent", (params) => {
      if (params?.redirectResponse && params?.request?.url) redirects.push(String(params.request.url));
    });
    try {
      await this.cdp.send("Page.navigate", { url });
      const deadline = Date.now() + timeoutMs;
      let complete = false;
      while (Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 250));
        try {
          const state = await this.evaluate("document.readyState");
          if (state === "complete") {
            complete = true;
            break;
          }
        } catch {
          // page is navigating; retry
        }
      }
      if (!complete) {
        fail(CODES.PARSE_FAILED, `页面在 ${Math.round(timeoutMs / 1000)} 秒内没有加载完成：${url}`);
      }
      if (waitMs > 0) await new Promise((resolve) => setTimeout(resolve, waitMs));
    } finally {
      offRedirect();
    }
    // Redirects are already followed by Chromium; this is an after-the-fact
    // check (not connection-level prevention), and deliberately does not claim
    // DNS pinning. Any hop into a private/non-public address aborts the run.
    for (const hop of redirects) {
      try {
        await resolvePublicHost(hop);
      } catch (error) {
        if (error?.code === CODES.UNSAFE_URL) throw error;
        throw error;
      }
    }
    let finalUrl = "";
    try {
      finalUrl = String(await this.evaluate("location.href") || "");
    } catch {
      // If the page is gone/opaque there is no final URL to prove; keep current behavior.
    }
    if (finalUrl) {
      if (!/^https?:/i.test(finalUrl)) {
        fail(CODES.UNSAFE_URL, `导航最终地址不是 HTTP(S)：${finalUrl.slice(0, 160)}`);
      }
      await resolvePublicHost(finalUrl);
    }
    return this;
  }

  async evaluate(expression) {
    if (!this.cdp) await this.ensurePage();
    const result = await this.cdp.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
      userGesture: true,
    });
    if (result?.exceptionDetails) {
      const message = result.exceptionDetails.exception?.description || result.exceptionDetails.text || "页面脚本执行失败";
      throw new Error(message);
    }
    return result?.result?.value;
  }

  async currentUrl() {
    try {
      return await this.evaluate("location.href");
    } catch {
      return "";
    }
  }

  async capture(url, { waitMs = 1600, textLimit = 30000, linkLimit = 300 } = {}) {
    await this.navigate(url, { waitMs });
    const data = await this.evaluate(`(() => {
      const text = document.body ? document.body.innerText : "";
      const links = [];
      for (const a of document.querySelectorAll("a[href]")) {
        if (links.length >= ${linkLimit}) break;
        const href = a.href || "";
        if (!/^https?:/i.test(href)) continue;
        links.push({ href, text: (a.innerText || a.title || "").trim().slice(0, 120) });
      }
      return {
        title: document.title || "",
        url: location.href,
        text: text.slice(0, ${textLimit}),
        html: document.documentElement ? document.documentElement.outerHTML.slice(0, 200000) : "",
        links,
      };
    })()`);
    return {
      title: String(data?.title || ""),
      url: String(data?.url || url),
      text: String(data?.text || ""),
      html: String(data?.html || ""),
      links: Array.isArray(data?.links) ? data.links : [],
      parseMode: "dom",
    };
  }

  async fetchJson(url, { baseUrl = "", timeoutMs = 25000 } = {}) {
    await resolvePublicHost(url);
    const target = new URL(url);
    const base = baseUrl ? new URL(baseUrl) : null;
    if (!base || base.origin !== target.origin) {
      await this.navigate(url, { waitMs: 600, timeoutMs });
      const body = await this.evaluate("document.body ? document.body.innerText : ''");
      return parseJsonBody(body, url);
    }
    await this.navigate(baseUrl, { waitMs: 700, timeoutMs });
    const payload = await this.evaluate(`(async () => {
      try {
        const response = await fetch(${JSON.stringify(url)}, {
          credentials: "include",
          headers: { "Accept": "application/json, text/plain, */*" },
        });
        const text = await response.text();
        return { status: response.status, text: text.slice(0, 400000) };
      } catch (error) {
        return { status: 0, text: String(error && error.message ? error.message : error) };
      }
    })()`);
    if (!payload || typeof payload !== "object") {
      fail(CODES.PARSE_FAILED, "浏览器没有返回可解析的 JSON。");
    }
    if (payload.status === 432 || payload.status === 401) {
      fail(CODES.NEEDS_LOGIN, "微博要求登录（432）。请在登录窗口里登录 m.weibo.cn 后重试。");
    }
    if (payload.status === 418 || payload.status === 429) {
      fail(CODES.RATE_LIMITED, "请求过于频繁（418/429），已停止。建议 10 分钟后再试。");
    }
    if (payload.status === 403) {
      fail(CODES.BLOCKED, "平台拒绝访问（403）。可能需要登录、验证或换网络。");
    }
    if (/安全风控|security control|错误号:\s*412|412 Precondition/i.test(String(payload.text || ""))) {
      fail(CODES.BLOCKED, "平台风控（412）。请先在采集浏览器里打开该平台首页/登录，再重试；插件不会绕过风控。");
    }
    if (payload.status >= 400) {
      fail(CODES.PARSE_FAILED, `平台返回 HTTP ${payload.status}。`);
    }
    return parseJsonBody(payload.text, url);
  }

  async stop() {
    const session = await this.readSession();
    this.cdp?.close();
    this.cdp = null;
    this.targetId = "";
    this.port = null;
    this.pid = null;
    if (!session?.pid) {
      await this.clearSession();
      return { stopped: false, reason: "stale" };
    }
    const check = await verifySessionProcess(session);
    if (!check.ok) {
      if (check.reason === "stale") {
        await this.clearSession();
        return { stopped: false, reason: "stale", pid: session.pid };
      }
      await this.log({ event: "browser-stop-refused", pid: session.pid, reason: check.reason });
      return { stopped: false, reason: check.reason, pid: session.pid };
    }
    if (process.platform === "win32") {
      await new Promise((resolve) => {
        execFile("taskkill", ["/PID", String(session.pid), "/T", "/F"], { windowsHide: true }, () => resolve());
      });
    } else {
      try {
        process.kill(session.pid, "SIGTERM");
      } catch {
        // already gone
      }
    }
    await this.clearSession();
    await this.log({ event: "browser-stop", pid: session.pid });
    return { stopped: true, pid: session.pid };
  }
}

function parseJsonBody(body, url) {
  const text = String(body ?? "").trim();
  if (!text) fail(CODES.PARSE_FAILED, `接口没有返回内容：${url}`);
  try {
    return JSON.parse(text);
  } catch {
    fail(CODES.PARSE_FAILED, `接口返回的不是 JSON（前 120 字）：${text.slice(0, 120)}`);
  }
}

export function browserStartUrl(platform) {
  if (platform === "weibo") return "https://m.weibo.cn/";
  if (platform === "bilibili") return "https://www.bilibili.com/";
  return DEFAULT_START_URL;
}
