#!/usr/bin/env node
/**
 * Contract audit: every Remote method the sidebar actually calls must exist in
 * the descriptor table and in the Host Remote class; the client's descriptor
 * mirror must match the Host descriptor table.
 *
 * This is intentionally source-text based: the Web client is a bundle entry and
 * the Host Remote class imports DSH packages that are provided by the profile,
 * not by this package's own node_modules. The audit is a static guard; runtime
 * contract tests still call the methods.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DESCRIPTORS } from "../lib/remote-contract.js";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

function read(relative) {
  return fs.readFileSync(path.join(ROOT, relative), "utf8");
}

function uniqueSorted(values) {
  return [...new Set(values)].sort();
}

function classMethods(source, className, endMarker) {
  const start = source.indexOf(`class ${className}`);
  const end = endMarker ? source.indexOf(endMarker, start) : source.length;
  const body = start >= 0 ? source.slice(start, end > start ? end : source.length) : "";
  const names = [];
  const re = /^\s{2}(?:async\s+)?([A-Za-z_$][\w$]*)\s*\(/gm;
  for (const match of body.matchAll(re)) {
    if (match[1] !== "constructor") names.push(match[1]);
  }
  return uniqueSorted(names);
}

function clientCalls(source) {
  // Strip block/line comments conservatively; the client has no template literals
  // containing `remote.foo(` calls, so a line scanner is enough for this guard.
  const withoutComments = source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "");
  return uniqueSorted([...withoutComments.matchAll(/\bremote\.([A-Za-z_][\w$]*)\s*\(/g)].map((match) => match[1]));
}

function clientMirror(source) {
  return uniqueSorted([...source.matchAll(/invoke\("([A-Za-z_$][\w$]*)"/g)].map((match) => match[1]));
}

export function auditContract({ root = ROOT } = {}) {
  const contractSource = fs.readFileSync(path.join(root, "lib/remote-contract.js"), "utf8");
  const remoteSource = fs.readFileSync(path.join(root, "lib/remote.js"), "utf8");
  const clientSource = fs.readFileSync(path.join(root, "client.js"), "utf8");
  const serviceSource = fs.readFileSync(path.join(root, "lib/service.mjs"), "utf8");

  const descriptors = DESCRIPTORS.map((item) => item.method);
  const descriptorSet = new Set(descriptors);
  const remoteMethods = classMethods(remoteSource, "IdolePanelRemote", "bindRemoteMethods(");
  const remoteSet = new Set(remoteMethods);
  const serviceMethods = classMethods(serviceSource, "IdoleService");
  const serviceSet = new Set(serviceMethods);
  const calls = clientCalls(clientSource);
  const mirror = clientMirror(clientSource);

  const duplicateDescriptors = descriptors.filter((name, index) => descriptors.indexOf(name) !== index);
  const missingDescriptor = calls.filter((name) => !descriptorSet.has(name));
  const missingRemote = descriptors.filter((name) => !remoteSet.has(name));
  const missingService = descriptors.filter((name) => !serviceSet.has(name));
  const mirrorMissing = descriptors.filter((name) => !mirror.includes(name));
  const mirrorExtra = mirror.filter((name) => !descriptorSet.has(name));

  const errors = [
    ...missingDescriptor.map((name) => `client 调用缺 descriptor：${name}`),
    ...missingRemote.map((name) => `descriptor 缺 Remote Host 实现：${name}`),
    ...missingService.map((name) => `descriptor 缺 service 方法：${name}`),
    ...mirrorMissing.map((name) => `client descriptor 镜像缺：${name}`),
    ...mirrorExtra.map((name) => `client descriptor 镜像多：${name}`),
    ...duplicateDescriptors.map((name) => `descriptor 重复：${name}`),
  ];

  return {
    ok: errors.length === 0,
    counts: {
      descriptors: descriptors.length,
      remoteMethods: remoteMethods.length,
      serviceMethods: serviceMethods.length,
      clientCalls: calls.length,
      clientMirror: mirror.length,
    },
    missingDescriptor,
    missingRemote,
    missingService,
    mirrorMissing,
    mirrorExtra,
    duplicateDescriptors,
    errors,
    contractSourceLength: contractSource.length,
  };
}

function main() {
  const result = auditContract();
  if (result.ok) {
    console.log(`contract ok: ${result.counts.descriptors} descriptors, ${result.counts.clientCalls} client calls`);
  } else {
    console.error(JSON.stringify(result, null, 2));
    process.exitCode = 1;
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();
