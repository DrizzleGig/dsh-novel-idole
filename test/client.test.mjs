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
  const launchers = new Map(), opened = [];
  const services = {
    sidebarRightTabs: { register: (options) => { registeredTab = options; return options; } },
    sidebarRight: { openTab: kind => opened.push(kind) },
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
            else launchers.set(options.name, options);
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
  for (const slot of ["conversation.hero.options", "conversation.session.header.utilities"]) {
    launchers.get(slot).inject().open();
  }
  assert.deepEqual(opened, ["novel-idole", "novel-idole"]);
});

test("client has a load generation guard for project switches", async () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const source = await fs.readFile(path.join(here, "..", "client.js"), "utf8");
  assert.match(source, /loadSeq\.current/);
  assert.match(source, /projectRef\.current/);
  assert.match(source, /seq !== loadSeq\.current/);
  assert.match(source, /projectRef\.current !== pid/);
});


test("dirty brief switch supports cancel, discard and save without carrying content across projects", async () => {
  const projects = ["A", "B", "empty"].map(projectId => ({ projectId, title: projectId }));
  const briefs = new Map(projects.slice(0, 2).map(({ projectId }) => [projectId, {
    briefId: "b_" + projectId, projectId, title: projectId, revision: 1,
    sections: [{ id: "section", title: "note", body: projectId + "-text" }],
  }]));
  const writes = [];
  const remote = new Proxy({
    status: async () => ({ projects, project: projects[0] }),
    listBriefs: async (_, { projectId }) => ({ briefs: briefs.has(projectId) ? [briefs.get(projectId)] : [] }),
    getBrief: async (_, { projectId }) => ({ brief: briefs.get(projectId) }),
    saveBrief: async (_, input) => {
      writes.push(input);
      briefs.set(input.projectId, { ...input, revision: 2 });
      return { brief: briefs.get(input.projectId) };
    },
  }, { get: (obj, key) => obj[key] || (async () => ({})) });
  let cursor = 0;
  const state = [], effects = [];
  const react = {
    createElement: (type, props, ...children) => ({ type, props, children }),
    useState(init) {
      const i = cursor++;
      if (!(i in state)) state[i] = typeof init === "function" ? init() : init;
      return [state[i], v => { state[i] = typeof v === "function" ? v(state[i]) : v; }];
    },
    useRef(v) { return state[cursor++] ??= { current: v }; },
    useEffect(fn) { effects.push(fn); },
    useMemo(fn) { return fn(); },
  };
  let Panel;
  const ctx = {
    remote: { $mount: async () => () => {} },
    get: key => key === "remote.idolePanel" ? remote : { register() {} },
    effect: fn => fn(),
    inject: (_, fn) => fn(ctx),
    slots: {
      inject: (_, fn) => fn(),
      register({ name }, component) { if (name === "sidebar.right.pane.tab") Panel = component; },
    },
  };
  await captured.factory(() => react).apply(ctx);
  function render() {
    cursor = 0;
    effects.length = 0;
    return Panel({ sessionId: "mock", remote });
  }
  function find(root, predicate) {
    if (!root || typeof root !== "object") return;
    if (predicate(root)) return root;
    for (const child of (Array.isArray(root) ? root : root.children || [])) {
      const result = find(child, predicate);
      if (result) return result;
    }
  }
  const button = label => find(render(), node => node.children?.[0] === label && node.props?.onClick);
  const area = value => find(render(), node => node.type === "textarea" && node.props.value === value);
  const change = (from, value) => find(render(), node => node.type === "select" && node.props.value === from).props.onChange({ target: { value } });
  render();
  effects.forEach(fn => fn());
  await new Promise(resolve => setImmediate(resolve));
  button("准备").props.onClick();
  area("A-text").props.onChange({ target: { value: "A-draft" } });
  await change("A", "B");
  button("取消切换").props.onClick();
  assert.ok(area("A-draft"));
  await change("A", "B");
  await button("保存并切换").props.onClick();
  assert.ok(area("B-text"));
  assert.equal(area("A-draft"), undefined);
  assert.deepEqual(writes.map(x => [x.projectId, x.briefId, x.sections[0].body]), [["A", "b_A", "A-draft"]]);
  area("B-text").props.onChange({ target: { value: "B-draft" } });
  await change("B", "empty");
  await button("放弃并切换").props.onClick();
  assert.equal(button("保存分节编辑"), undefined);
  await change("empty", "B");
  assert.ok(area("B-text"));
  assert.equal(writes.length, 1);
});
