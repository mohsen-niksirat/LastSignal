import { test } from "node:test";
import assert from "node:assert/strict";
import { Run } from "../src/core/run.mjs";
import { BossCycle, createBossAttack, inDanger } from "../src/core/boss.mjs";
import { bossPlans } from "../src/data/bosses.mjs";
import { applyWave, spawnWavePack } from "../src/core/wave-director.mjs";
import { wavePlans } from "../src/data/waves.mjs";

const newRun = (map, id = "reach", notify = () => {}) => {
  const r = new Run(notify);
  r.reset(map, 0, 16157, id);
  return r;
};

test("both kits start differently, exclude the other attack, and their combos change the rules", () => {
  const close = newRun(1, "guard");
  const ranged = newRun(1);
  assert.ok(close.weapons.drone && close.weapons.nova && !close.weapons.pulse);
  assert.ok(
    ranged.weapons.pulse && !ranged.weapons.drone && !ranged.weapons.nova,
  );
  assert.equal(close.choose("pulse"), false);
  assert.equal(ranged.choose("drone"), false);
  for (const id of ["nova", "drone", "drone"]) assert.ok(close.choose(id));
  assert.equal(close.combo, true);
  const victim = close.spawn(1, false, {
    x: close.player.x + 2,
    z: close.player.z,
  });
  assert.ok(victim);
  close.novaWait = 0;
  close.update(1 / 60, 0, 0);
  assert.ok(close.shield > 0);
  const hp = close.player.hp;
  close.hurt(20);
  assert.equal(close.shield, 0);
  assert.equal(close.player.hp, hp);
  for (const id of ["pulse", "magnet", "magnet"]) assert.ok(ranged.choose(id));
  assert.equal(ranged.combo, true);
  ranged.drop(ranged.player.x + 7, ranged.player.z, 0, 2);
  const drop = ranged.drops.at(0),
    x = drop.x;
  ranged.update(1 / 60, 0, 0);
  assert.ok(drop.x < x);
});

test("wave types create a front, a genuine spawn break, and a pincer", () => {
  const run = newRun(1);
  const north = run.player.z;
  applyWave(run, 2);
  spawnWavePack(run, 2);
  assert.equal(run.enemies.count, 3);
  for (let i = 0; i < 3; i++) assert.ok(run.enemies.at(i).z < north - 8);
  applyWave(run, 3);
  for (let i = 0; i < 180; i++) spawnWavePack(run, 1 / 60);
  assert.equal(run.enemies.count, 3);
  assert.ok(run.repairBox);
  applyWave(run, 4);
  spawnWavePack(run, 8);
  const m = run.player.x;
  assert.ok(run.enemies.at(3).x > m + 8);
  assert.ok(run.enemies.at(4).x < m - 8);
  for (const stage of wavePlans)
    for (const plan of stage)
      assert.equal(
        plan.weights.reduce((a, b) => a + b),
        100,
      );
});

test("boss footprints demand three different counters", () => {
  const origin = { x: 10, z: 10 },
    aim = { x: 20, z: 10 };
  const [lane, ring, sector] = bossPlans.map((plan) =>
    createBossAttack(origin, aim, plan),
  );
  assert.equal(inDanger(lane, { x: 14, z: 10 }), true);
  assert.equal(inDanger(lane, { x: 14, z: 12.1 }), false);
  assert.equal(inDanger(ring, { x: 15, z: 10 }), true);
  assert.equal(inDanger(ring, { x: 11, z: 10 }), false);
  assert.equal(inDanger(ring, { x: 18, z: 10 }), false);
  assert.equal(inDanger(sector, { x: 15, z: 11 }), true);
  assert.equal(inDanger(sector, { x: 9, z: 11 }), false);
  assert.equal(inDanger(sector, { x: 23, z: 10 }), false);
});

test("tower tracks a fresh direction on each of three warnings and then exposes the boss", () => {
  const events = [];
  const cycle = new BossCycle(2);
  const run = {
    boss: { x: 10, z: 10 },
    player: { x: 13, z: 10 },
    notify: (kind) => events.push(kind),
    hurt() {},
    blast() {},
  };
  const advance = () => cycle.tick(run, cycle.remaining + 0.001);
  advance();
  assert.equal(cycle.danger.dx, 1);
  advance();
  advance();
  run.player.x = 7;
  advance();
  assert.equal(cycle.danger.dx, -1);
  advance();
  advance();
  advance();
  advance();
  advance();
  assert.equal(cycle.open, true);
  assert.deepEqual(events, [
    "bossWarn",
    "bossStrike",
    "bossWarn",
    "bossStrike",
    "bossWarn",
    "bossStrike",
    "bossOpen",
  ]);
});
