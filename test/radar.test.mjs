import test from "node:test";
import assert from "node:assert/strict";
import { compileAliases, normalizeFanworkTags, normalizeTag } from "../lib/radar/aliases.mjs";
import { radarStats } from "../lib/radar/stats.mjs";

const asOf = "2026-11-30T00:00:00.000Z";

function work(index, tags, extra = {}) {
  return {
    fanworkId: `f_${index}`,
    title: `作品 ${index}`,
    tags,
    status: "complete",
    updatedAt: "2026-11-20T00:00:00.000Z",
    capturedAt: "2026-11-20T00:00:00.000Z",
    ...extra,
  };
}

test("aliases normalize case/width/space and keep raw variants", () => {
  const aliases = compileAliases();
  assert.equal(normalizeTag("  ＨＥ  ", aliases).normalized, "HE");
  assert.equal(normalizeTag("happy ending", aliases).normalized, "HE");
  const normalized = normalizeFanworkTags(["happy ending", "HE", "he"], aliases);
  assert.deepEqual(normalized.normalizedTags, ["HE"]);
  assert.equal(normalized.tagMappings[0].merged, 3);
  assert.equal(normalized.aliasUsed, 1);
});

test("radar computes cooccurrence, cliche and blank spot candidates", () => {
  const works = [];
  for (let i = 1; i <= 6; i += 1) works.push(work(i, ["A", "B", "C"]));
  for (let i = 7; i <= 10; i += 1) works.push(work(i, ["A", "C"]));
  for (let i = 11; i <= 20; i += 1) works.push(work(i, ["D"]));
  works.push(work(21, ["E"]));

  const stats = radarStats(works, { asOf, window: "90d", aliases: compileAliases() });
  assert.equal(stats.taggedSampleCount, 21);
  assert.equal(stats.metrics.completed, 21);
  const ab = stats.pairs.find((pair) => pair.a === "A" && pair.b === "B");
  assert.ok(ab, "A+B pair should exist");
  assert.equal(ab.count, 6);
  assert.equal(ab.expected, 60 / 21);
  assert.ok(ab.lift > 1.2);
  assert.ok(stats.cliches.some((pair) => pair.a === "A" && pair.b === "B"));
  assert.ok(stats.blankSpots.some((pair) => (pair.a === "C" && pair.b === "D") || (pair.a === "D" && pair.b === "C")));
  assert.deepEqual(stats.rareTags.map((item) => item.tag), ["E"]);
});

test("small sample hides candidates but keeps descriptive stats", () => {
  const stats = radarStats([work(1, ["A", "B"]), work(2, ["A"]), work(3, ["B"])], { asOf });
  assert.equal(stats.taggedSampleCount, 3);
  assert.equal(stats.cliches.length, 0);
  assert.equal(stats.blankSpots.length, 0);
  assert.ok(stats.warnings.some((item) => item.code === "sample-small"));
  assert.ok(stats.pairs.length >= 1);
});

test("date fallback and future dates are reported", () => {
  const stats = radarStats([
    work(1, ["A"], { updatedAt: "bad-date" }),
    work(2, ["B"], { updatedAt: "2027-01-01T00:00:00.000Z" }),
    work(3, ["C"], { updatedAt: "2026-11-01T00:00:00.000Z" }),
    work(4, ["D"], { updatedAt: "", dateWarnings: ["ao3-date-future"], capturedAt: "2026-11-20T00:00:00.000Z" }),
  ], { asOf });
  assert.equal(stats.dateFallbackCount, 1);
  assert.equal(stats.futureDateCount, 2);
  assert.equal(stats.taggedSampleCount, 2);
  assert.ok(stats.warnings.some((item) => item.code === "date-fallback"));
  assert.ok(stats.warnings.some((item) => item.code === "date-future"));
});
