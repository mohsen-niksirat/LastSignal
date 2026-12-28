import { test } from "node:test";
import assert from "node:assert/strict";
import { Run } from "../src/core/run.mjs";
import {
  defaultSave,
  packBackup,
  sanitizeSave,
  unpackBackup,
} from "../src/core/profile.mjs";
import {
  DAILY_LIMIT,
  dailyPlan,
  dailyWeek,
  localDay,
  restoreDailyRecords,
  retainDailyRecord,
  summarizeDaily,
} from "../src/core/daily.mjs";

const day = localDay(new Date(2026, 11, 26, 23, 59));

test("daily plan is pinned to a calendar date, remains stable during retries, and covers all map/kit pairs", () => {
  assert.equal(dailyPlan(day).date, "2026-12-26");
  assert.equal(dailyPlan(day).code, "LS-261226");
  assert.equal(localDay(new Date(2026, 11, 27, 0, 1)), day + 1);
  assert.equal(localDay(new Date(Number.NaN)), null);
  assert.equal(dailyPlan(day + 0.5), null);
  assert.equal(dailyPlan(Infinity), null);
  assert.deepEqual(dailyPlan(day), dailyPlan(day));
  const choices = Array.from({ length: 27 }, (_v, i) => dailyPlan(day + i));
  assert.equal(new Set(choices.map((x) => `${x.map}/${x.kit}`)).size, 9);
  assert.equal(
    new Set(choices.map((x) => `${x.map}/${x.kit}/${x.goal.id}`)).size,
    27,
  );
  assert.deepEqual(
    dailyWeek(day).map((x) => x.day),
    [day, day - 1, day - 2, day - 3, day - 4, day - 5, day - 6],
  );
});

test("daily rules use the date's map/kit/seed, deactivating workshop, night, missions and extra detours", () => {
  const plan = dailyPlan(day);
  const run = new Run(() => {});
  run.reset(2, 5, 99, "relay", true, {
    daily: day,
    relief: true,
    patrol: true,
    dispatch: true,
    incident: true,
    workshop: { chassis: 2, reserve: 2, sensor: 2 },
  });
  assert.equal(run.map, plan.map);
  assert.equal(run.loadoutId, plan.kit);
  assert.equal(run.seed, plan.seed);
  assert(
    !run.night && !run.incident && !run.patrol && !run.dispatch && !run.relief,
  );
  assert.equal(run.rerolls + run.pickupBoost, 0);
});

test("daily only scores clears, clocks out, and never grants the campaign boss payout", () => {
  const seen = [];
  const run = new Run((name) => seen.push(name));
  run.reset(0, 0, 1, "reach", false, { daily: day });
  assert.equal(summarizeDaily(run), null);
  run.elapsed = DAILY_LIMIT - 1 / 120;
  run.update(1 / 60, 0, 0);
  assert.equal(seen.at(-1), "dailyTimeout");
  assert(run.defeated);
  assert.equal(summarizeDaily(run), null);
  run.reset(0, 0, 1, "reach", false, { daily: day });
  run.elapsed = 60.2;
  run.hitsTaken = 1;
  run.kills = 32;
  run.combo = true;
  run.boss = run.spawn(4, true, { x: 24, z: 24 });
  run.damage(run.boss, 10000);
  const made = summarizeDaily(run);
  assert.equal(made.seconds, 61);
  assert.equal(made.hits, 1);
  assert(made.goal);
  assert.equal(made.score, 913);
  assert.equal(run.coins + run.gems, 0);
});

test("daily records are bounded, derive the score from play stats, and round-trip a migrated v3 profile", () => {
  const previous = { day, seconds: 69, hits: 2, goal: true, score: 999999 };
  const lower = { day, seconds: 130, hits: 8, goal: false };
  const saved = sanitizeSave({
    ...defaultSave,
    version: 3,
    coins: 89,
    dailyRecords: [previous, lower, { day: 0, seconds: 3 }],
  });
  assert.equal(saved.version, 5);
  assert.equal(saved.coins, 89);
  assert.equal(saved.dailyRecords.length, 1);
  assert.equal(saved.dailyRecords[0].score, 866);
  assert.deepEqual(
    unpackBackup(packBackup(saved)).dailyRecords,
    saved.dailyRecords,
  );
  const exact = retainDailyRecord(saved.dailyRecords, saved.dailyRecords[0]);
  assert(!exact.improved);
  const capped = restoreDailyRecords(
    Array.from({ length: 40 }, (_, i) => ({
      day: day - i,
      seconds: 39,
      hits: 2,
      goal: true,
    })),
  );
  assert.equal(capped.length, 21);
  assert.equal(capped.at(-1).day, day - 20);
});
