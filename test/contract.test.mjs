import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DESCRIPTORS } from "../lib/remote-contract.js";
import { auditContract } from "../scripts/check-remote-contract.mjs";
import { tools } from "../index.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const clientSource = await fs.readFile(path.join(here, "..", "client.js"), "utf8");

test("remote descriptors are unique and complete", () => {
  const methods = DESCRIPTORS.map((item) => item.method);
  assert.equal(new Set(methods).size, methods.length);
  for (const key of ["status", "collect", "brief", "export", "browserLogin"]) {
    assert.ok(methods.includes(key), `missing ${key}`);
  }
  for (const descriptor of DESCRIPTORS) {
    assert.equal(descriptor.service, "idolePanel");
    assert.equal(descriptor.result.typeSymbol, "IdoleResult");
    assert.equal(descriptor.parameters[0].name, "sessionId");
  }
  const status = DESCRIPTORS.find((item) => item.method === "status");
  assert.equal(status.parameters.length, 1, "status takes only sessionId");
  assert.ok(clientSource.includes("remote.status(sessionId)"), "client must call status with one argument");
});

test("client mirrors every remote descriptor", () => {
  for (const descriptor of DESCRIPTORS) {
    assert.ok(
      clientSource.includes(`invoke("${descriptor.method}"`),
      `client.js missing invoke("${descriptor.method}")`,
    );
  }
});

test("client calls resolve to descriptors and Host implementations", () => {
  const result = auditContract();
  assert.deepEqual(result.missingDescriptor, []);
  assert.deepEqual(result.missingRemote, []);
  assert.deepEqual(result.missingService, []);
  assert.deepEqual(result.mirrorMissing, []);
  assert.deepEqual(result.mirrorExtra, []);
  assert.deepEqual(result.duplicateDescriptors, []);
  assert.ok(result.counts.clientCalls >= 30);
  assert.equal(result.counts.descriptors, DESCRIPTORS.length);
});

test("host tools are unique and well formed", () => {
  const names = tools.map((item) => item.name);
  assert.equal(new Set(names).size, names.length);
  assert.ok(names.includes("idole_collect"));
  assert.ok(names.includes("idole_export"));
  assert.ok(names.includes("idole_brief"));
  for (const tool of tools) {
    assert.ok(tool.name.startsWith("idole_"));
    assert.equal(typeof tool.execute, "function");
    assert.equal(tool.parameters.type, "object");
    assert.ok(tool.description.length > 4);
  }
});
