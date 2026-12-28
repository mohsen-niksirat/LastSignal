import { test } from "node:test";
import assert from "node:assert/strict";
import { dailyPlan, localDay } from "../src/core/daily.mjs";
import { Run } from "../src/core/run.mjs";
import {
  sequenceLeg,
  launchSequenceLeg,
  makeSequence,
  sealSequenceLeg,
} from "../src/core/sequence.mjs";

test("sequence legs use a fixed kit and map and carry earned gear, partial body and XP", () => {
  const run = new Run(() => {});
  const state = makeSequence("relay");
  assert.equal(sequenceLeg(3), null);
  assert.throws(() => makeSequence("not-a-kit"), RangeError);
  assert(launchSequenceLeg(state, run, 1));
  assert.equal(launchSequenceLeg(state, run, 2), false);
  assert.equal(sealSequenceLeg(state, run, "clear"), false);
  assert.equal(run.seed, sequenceLeg(0).seed);
  assert.equal(run.delivery.config.earliestBoss, sequenceLeg(0).bossAt);
  run.choose("armor");
  run.choose("coil");
  run.player.hp = 36;
  run.level = 3;
  run.xp = 7;
  run.xpNeed = 14;
  run.elapsed = 35.1;
  run.damage(run.spawn(4, true), 10000);
  assert(sealSequenceLeg(state, run, "clear"));
  assert.equal(state.splits[0].seconds, 36);
  assert.equal(state.status, "between");
  assert.equal(sealSequenceLeg(state, run, "clear"), false);
  assert(launchSequenceLeg(state, run, 1));
  assert.equal(run.map, 1);
  assert.equal(run.loadoutId, "relay");
  assert.equal(run.weapons.coil, 2);
  assert.equal(run.player.hp, 71);
  assert.equal(run.player.max, 114);
  assert.equal(run.elapsed, 0);
  assert.equal(run.xp, 7);
  assert.equal(run.xpNeed, 14);
  assert.equal(run.level, 3);
  assert.equal(run.enemies.count, 0);
  assert.equal(run.coins + run.gems, 0);
});

test("a sequence locks out conflicting modes, awards nothing, and ends after the clock", () => {
  const events = [];
  const run = new Run((name) => events.push(name));
  run.reset(0, 0, 33, "guard", true, {
    sequence: 2,
    incident: true,
    dispatch: true,
    patrol: true,
    relief: true,
    workshop: { reserve: 2 },
  });
  assert.equal(run.map, 2);
  assert(
    !run.night &&
      !run.incident &&
      !run.dispatch &&
      !run.relief &&
      !run.patrol &&
      !run.rerolls,
  );
  assert.equal(run.duty.config.earliestBoss, sequenceLeg(2).bossAt);
  const choice = run.duty.config.choices[1];
  run.duty.received = true;
  Object.assign(run.player, { x: choice.x, z: choice.z });
  run.duty.update(run, 0);
  assert.equal(run.duty.choice, "broadcast");
  assert.equal(run.coins, 0);
  const limit = run.sequence.limit;
  run.elapsed = limit - 1 / 120;
  run.update(1 / 60, 0, 0);
  assert.equal(run.elapsed, limit);
  assert.equal(events.at(-1), "sequenceTimeout");
  assert(run.defeated);
  run.reset(2, 0, 33, "guard");
  run.duty.received = true;
  Object.assign(run.player, { x: choice.x, z: choice.z });
  run.duty.update(run, 0);
  assert.equal(run.coins, 8);
});

test("daily Tower broadcast pays nothing even after a conflicting sequence flag", () => {
  let day = localDay(new Date(2026, 11, 26, 12));
  while (dailyPlan(day).map !== 2) day++;
  const run = new Run(() => {});
  run.reset(0, 0, 7, "reach", false, { daily: day, sequence: 1 });
  assert.equal(run.map, 2);
  assert.equal(run.sequence, null);
  const choice = run.duty.config.choices[1];
  run.duty.received = true;
  Object.assign(run.player, { x: choice.x, z: choice.z });
  run.duty.update(run, 0);
  assert.equal(run.duty.choice, "broadcast");
  assert.equal(run.coins, 0);
});
