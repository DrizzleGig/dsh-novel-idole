import https from "node:https";
import dns from "node:dns/promises";
import net from "node:net";
import { isPrivateAddress } from "../core/url.mjs";

function addressList(records) {
  if (!Array.isArray(records)) return [];
  return records.map((item) => ({ address: item.address, family: item.family })).filter((item) => item.address);
}

export async function resolvePublicAddresses(hostname, { resolveHost = dns.lookup } = {}) {
  const host = String(hostname || "").toLowerCase().replace(/^\[|\]$/g, "");
  if (!host) throw new Error("endpoint 主机为空。");
  const records = await resolveHost(host, { all: true, verbatim: true });
  const addresses = addressList(records);
  if (!addresses.length) throw new Error("endpoint 域名没有地址记录。");
  if (addresses.some((item) => isPrivateAddress(item.address))) throw new Error("endpoint 解析到本机/内网地址。");
  return addresses;
}

/** HTTPS transport with a single pinned DNS address; Host/SNI stay the original name. */
export function createHttpsTransport({ resolveHost = dns.lookup, requestHttps = https.request } = {}) {
  return async ({ url, headers = {}, body = "", signal = null, maxAttempts = 3 }) => {
    const target = new URL(url);
    if (target.protocol !== "https:") throw new Error("摘要 endpoint 必须是 HTTPS。");
    const rawHost = target.hostname.toLowerCase().replace(/^\[|\]$/g, "");
    const literalIp = net.isIP(rawHost) !== 0;
    const abortPromise = new Promise((_, reject) => {
      if (signal?.aborted) { reject(new Error("请求已取消。")); return; }
      signal?.addEventListener?.("abort", () => reject(new Error("请求已取消。")), { once: true });
    });
    const addresses = await Promise.race([
      resolvePublicAddresses(rawHost, { resolveHost }),
      abortPromise,
    ]);
    const attempts = addresses.slice(0, Math.min(5, Math.max(1, Number(maxAttempts) || 3)));
    const deadline = Date.now() + 8000;
    let lastError = null;
    for (const pinned of attempts) {
      const remaining = deadline - Date.now();
      if (remaining <= 0) break;
      const attemptController = new AbortController();
      const onAbort = () => attemptController.abort();
      signal?.addEventListener?.("abort", onAbort, { once: true });
      const timer = setTimeout(() => attemptController.abort(), Math.min(3000, remaining));
      try {
        return await new Promise((resolve, reject) => {
          let committed = false;
          const req = requestHttps({
            protocol: "https:",
            hostname: rawHost,
            port: target.port || 443,
            path: `${target.pathname}${target.search}`,
            method: "POST",
            headers: { "content-length": Buffer.byteLength(body), ...(literalIp ? { host: target.host } : {}), ...headers },
            servername: literalIp ? undefined : target.hostname,
            agent: false,
            lookup: (hostname, options, callback) => {
              if (options?.all) callback(null, [{ address: pinned.address, family: pinned.family }]);
              else callback(null, pinned.address, pinned.family);
            },
            signal: attemptController.signal,
          }, (response) => {
            resolve({ status: response.statusCode || 0, headers: response.headers || {}, body: response });
          });
          req.on("socket", (socket) => {
            socket.once("secureConnect", () => {
              committed = true;
              try { req.end(body); } catch (error) { req.destroy?.(error); }
            });
          });
          req.on("error", (error) => {
            error.committed = committed;
            reject(error);
          });
        });
      } catch (error) {
        lastError = error;
        if (signal?.aborted || error?.committed) throw error;
      } finally {
        clearTimeout(timer);
        signal?.removeEventListener?.("abort", onAbort);
      }
    }
    throw lastError || new Error("摘要 endpoint 连接失败。");
  };
}
