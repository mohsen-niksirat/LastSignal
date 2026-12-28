import { test } from "node:test";
import assert from "node:assert/strict";
import { Run } from "../src/core/run.mjs";

const dt = 1 / 60;
function practice() {
  const events = [];
  const run = new Run((...args) => events.push(args));
  run.reset(0, 2, 83211, "guard", true, {
    practice: true,
    incident: true,
    dispatch: true,
    relief: true,
    workshop: { chassis: 2, sensor: 2, reserve: 2 },
  });
  return { run, events };
}

test("practice uses real movement, auto-fire and pickup to reach one upgrade", () => {
  const { run, events } = practice();
  assert.equal(run.loadoutId, "reach");
  assert(!run.incident && !run.night && !run.dispatch && !run.relief);
  assert.equal(run.rerolls + run.pickupBoost, 0);
  for (let i = 0; i < 600; i++) run.update(dt, 0, 0);
  assert.equal(run.enemies.count, 0);
  for (let i = 0; i < 65; i++) run.update(dt, 1, 0);
  assert.equal(run.practice.stage, "fire");
  assert.equal(run.enemies.count, 1);
  for (let i = 0; i < 100; i++) run.update(dt, 0, 0);
  assert.equal(run.practice.stage, "pickup");
  assert.equal(run.enemies.count, 0);
  assert.equal(run.drops.count, 1);
  for (let i = 0; i < 80 && run.level === 1; i++) run.update(dt, 1, 0);
  assert.equal(run.level, 2);
  assert(run.choose("speed"));
  run.practice.upgraded();
  assert.equal(run.practice.stage, "complete");
  const names = events.map(([type]) => type);
  assert.deepEqual(
    names.filter((n) => n.startsWith("practice")),
    ["practiceFire", "practicePickup"],
  );
  assert(names.includes("fire") && names.includes("level"));
  assert.equal(run.coins + run.gems + run.points + run.kills, 0);
});

test("practice never deals damage or starts real waves, and ends on a normal reset", () => {
  const { run, events } = practice();
  run.elapsed = 10000;
  run.update(dt, 0, 0);
  run.hurt(5000);
  assert.equal(run.player.hp, run.player.max);
  assert.equal(run.wave, 1);
  assert(!run.boss && !run.cache && !run.defeated && !run.complete);
  assert(
    !events.some(([type]) =>
      ["clear", "failed", "boss", "wave"].includes(type),
    ),
  );
  run.reset(0, 2, 11512);
  assert.equal(run.practice, null);
  assert(run.delivery);
  run.hurt(12);
  assert.equal(run.player.hp, run.player.max - 12);
});
