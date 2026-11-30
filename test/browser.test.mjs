import test from "node:test";
import assert from "node:assert/strict";
import { verifySessionProcess } from "../lib/browser.mjs";

const session = {
  pid: 4321,
  port: 9222,
  profile: "C:\\workspace\\.dsh-novel-idole\\browser\\profile",
  browserPath: "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
};

test("verified PID is allowed to stop", async () => {
  const result = await verifySessionProcess(session, {
    info: async () => ({
      name: "msedge.exe",
      commandLine: `msedge.exe --remote-debugging-port=9222 --user-data-dir=${session.profile}`,
    }),
  });
  assert.equal(result.ok, true);
});

test("reused PID or wrong image is refused", async () => {
  const result = await verifySessionProcess(session, {
    info: async () => ({
      name: "notepad.exe",
      commandLine: `notepad.exe --user-data-dir=${session.profile}`,
    }),
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "pid-mismatch");
});

test("same image without this profile/port is refused", async () => {
  const result = await verifySessionProcess(session, {
    info: async () => ({
      name: "msedge.exe",
      commandLine: "msedge.exe --remote-debugging-port=9333 --user-data-dir=C:\\other",
    }),
  });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "pid-mismatch");
});

test("missing process is stale", async () => {
  const result = await verifySessionProcess(session, { info: async () => null });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "stale");
});

test("missing session is stale", async () => {
  const result = await verifySessionProcess({}, { info: async () => null });
  assert.equal(result.reason, "stale");
});
