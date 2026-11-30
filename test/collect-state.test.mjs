import test from "node:test";
import assert from "node:assert/strict";
import { COLLECT_STATUS, classifyCollectorError, decideCursor } from "../lib/collect-state.mjs";

test("collector errors classify risk, transient and malformed", () => {
  assert.equal(classifyCollectorError(new Error("触发风控，请稍后再试")), COLLECT_STATUS.RATE_LIMITED_OR_RISK);
  assert.equal(classifyCollectorError(Object.assign(new Error("http"), { status: 429 })), COLLECT_STATUS.RATE_LIMITED_OR_RISK);
  assert.equal(classifyCollectorError(Object.assign(new Error("boom"), { code: "ETIMEDOUT" })), COLLECT_STATUS.TRANSIENT_ERROR);
  assert.equal(classifyCollectorError(new Error("页面结构 unexpected")), COLLECT_STATUS.MALFORMED);
});

test("cursor advances on data, holds on empty, freezes on risk", () => {
  assert.deepEqual(decideCursor({ status: COLLECT_STATUS.OK_POPULATED, currentCursor: "a", nextCursor: "b" }), {
    status: COLLECT_STATUS.OK_POPULATED, cursor: "b", consecutiveEmpty: 0, stop: false, advance: true,
  });
  assert.deepEqual(decideCursor({ status: COLLECT_STATUS.OK_EMPTY, currentCursor: "a", consecutiveEmpty: 2 }), {
    status: COLLECT_STATUS.OK_EMPTY, cursor: "a", consecutiveEmpty: 3, stop: true, advance: false,
  });
  assert.deepEqual(decideCursor({ status: COLLECT_STATUS.RATE_LIMITED_OR_RISK, currentCursor: "a" }), {
    status: COLLECT_STATUS.RATE_LIMITED_OR_RISK, cursor: "a", consecutiveEmpty: 0, stop: true, advance: false, frozen: true,
  });
});
