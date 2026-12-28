import assert from "node:assert/strict";
import { dailyPlan, localDay, DAILY_LIMIT } from "../src/core/daily.mjs";
import { pilot } from "./pilot.mjs";

const results = [];
const start = localDay(new Date(2026, 11, 26, 12));
for (let offset = 0; offset < 27; offset++) {
  const p = dailyPlan(start + offset);
  const outcome = pilot(p.map, p.kit, p.seed, "daily", { daily: p.day });
  assert.equal(outcome.coins, 0);
  assert(outcome.time <= DAILY_LIMIT);
  results.push({ code: p.code, goal: p.goal.id, ...outcome });
}
assert.equal(
  new Set(results.map((r) => `${r.map}/${r.kit}/${r.goal}`)).size,
  27,
);
for (const row of results)
  if (!row.clear)
    console.log("Scripted defeat:", row.code, row.kit, row.map, row.goal);
const wins = results.filter((r) => r.clear);
console.log(
  `Daily matrix: ${wins.length}/${results.length} input-only clears; all 27 district/kit/goal combinations tested.`,
);
assert(wins.length >= 22, "daily script found a broad difficulty regression");
