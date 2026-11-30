import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

let captured = null;
globalThis.window = {
  __ModuleLoader__: {
    load(config) {
      captured = config;
    },
  },
};

const fakeReact = {
  createElement: () => null,
  useState: (value) => [value, () => {}],
  useEffect: () => {},
  useMemo: (fn) => fn(),
  useRef: (value) => ({ current: value }),
};

await import("../client.js");

test("client module registers a factory and tab", async () => {
  assert.equal(captured?.id, "dsh-novel-idole");
  const module = captured.factory((name) => {
    if (name === "react") return fakeReact;
    throw new Error(`unexpected require: ${name}`);
  });
  assert.deepEqual(module.inject, ["slots", "remote"]);
  assert.equal(typeof module.apply, "function");

  let registeredTab = null;
  let registeredBody = null;
  const services = {
    sidebarRightTabs: { register: (options) => { registeredTab = options; return options; } },
    sidebarRight: { openTab: () => {} },
  };
  const ctx = {
    remote: { $mount: async () => () => {} },
    get: (key) => (key === "remote.idolePanel" ? { status: async () => ({}) } : null),
    effect: (fn) => { const cleanup = fn(); return cleanup; },
    inject: (_deps, callback) => {
      const scoped = {
        get: (key) => services[key],
        effect: (fn) => { const cleanup = fn(); return cleanup; },
        slots: {
          inject: (_name, factory) => factory(),
          register: (options, component) => {
            if (options?.name === "sidebar.right.pane.tab") registeredBody = { options, component };
            return options;
          },
        },
      };
      callback(scoped);
      return () => {};
    },
  };
  await module.apply(ctx);
  assert.equal(registeredTab?.id, "dsh-novel-idole");
  assert.equal(registeredTab?.title(), "偶像");
  assert.equal(registeredBody?.options?.key, "dsh-novel-idole");
  assert.equal(typeof registeredBody?.component, "function");
});

test("client has a load generation guard for project switches", async () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const source = await fs.readFile(path.join(here, "..", "client.js"), "utf8");
  assert.match(source, /loadSeq\.current/);
  assert.match(source, /projectRef\.current/);
  assert.match(source, /seq !== loadSeq\.current/);
  assert.match(source, /projectRef\.current !== pid/);
});
