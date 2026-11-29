import test from "node:test";
import assert from "node:assert/strict";
import { createBudget } from "../lib/budget.mjs";

test("budget stops after maxRequests", () => {
  const budget = createBudget({ maxRequests: 2, maxRuntimeMs: 60_000 });
  budget.check();
  budget.check();
  assert.throws(() => budget.check(), /请求上限/);
});

test("budget stops after maxRuntime", async () => {
  const budget = createBudget({ maxRequests: 100, maxRuntimeMs: 1 });
  await new Promise((resolve) => setTimeout(resolve, 5));
  assert.throws(() => budget.check(), /时间上限/);
});
