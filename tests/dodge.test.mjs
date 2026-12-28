import { test } from "node:test";
import assert from "node:assert/strict";
import { Run } from "../src/core/run.mjs";
import { ARENA_SIZE } from "../src/data/districts.mjs";
import { sanitizeSave } from "../src/core/profile.mjs";
const dt = 1 / 60;
const steer = (run, x, z, frames) => {
  for (let n = 0; n < frames; n++) run.update(dt, x, z);
};
const tests = [
  ["lane", "lane", 0, -1],
  ["annulus", "annulus", 1, 0],
  ["sector", "sector", 0, -1],
  ["disc", "disc", 1, 0],
  ["series", "lane", 0, -1],
  ["ring series", "annulus", 1, 0],
];
for (const [index, [name, shape, x, z]] of tests.entries()) {
  test(`${name} dodge drill tests real movement against the field without rewards`, () => {
    const events = [];
    const run = new Run((name, data) => events.push([name, data]));
    run.reset(0, 0, 7, "relay", true, {
      dodge: index,
      workshop: { reserve: 2 },
      incident: true,
      dispatch: true,
    });
    assert.equal(run.dodge, true);
    assert.equal(run.duty, null);
    assert.equal(run.delivery, null);
    assert.equal(run.incident, null);
    assert.equal(run.rerolls, 0);
    assert.equal(run.night, false);
    steer(run, 0, 0, 180);
    assert.equal(run.practice.stage, "ready");
    let steps = 0;
    while (run.practice.stage === "ready" && steps++ < 120) steer(run, 1, 0, 1);
    assert.equal(run.practice.danger.shape, shape);
    assert.deepEqual(events[0], ["dodgeWarn", shape]);
    steer(run, 0, 0, 260);
    assert.equal(run.practice.safe, false);
    assert.deepEqual(
      run.practice.results,
      Array(run.practice.series).fill(false),
    );
    assert.deepEqual(events.at(-1), ["dodgeResult", false]);
    assert.equal(run.player.hp, run.player.max);
    run.reset(0, 0, 7, "reach", false, { dodge: index });
    steps = 0;
    while (run.practice.stage === "ready" && steps++ < 120) steer(run, 1, 0, 1);
    steer(run, x, z, 300);
    assert.equal(run.practice.safe, true);
    assert.deepEqual(
      run.practice.results,
      Array(run.practice.series).fill(true),
    );
    assert.deepEqual(events.at(-1), ["dodgeResult", true]);
    assert.equal(run.player.hp, run.player.max);
    assert.equal(
      run.coins + run.gems + run.kills + run.enemies.count + run.xp,
      0,
    );
    assert.equal(run.cache, null);
    run.reset(0, 0, 7, "reach");
    assert.equal(run.practice, null);
    assert.equal(run.dodge, false);
    assert(run.delivery);
  });
}

const room = (p, v) =>
  v[0] > 0
    ? ARENA_SIZE - p.x
    : v[0] < 0
      ? p.x
      : v[1] > 0
        ? ARENA_SIZE - p.z
        : p.z;

test("sweep chain alternates the follow side so every strike can be cleared", () => {
  const run = new Run(() => {});
  run.reset(2, 0, 7, "reach", false, { dodge: 6 });
  for (let n = 0; n < 180; n++) run.update(dt, 0, 0);
  let steps = 0;
  while (run.practice.stage === "ready" && steps++ < 120) run.update(dt, 1, 0);
  assert.equal(run.practice.series, 3);
  let dir = [0, 0];
  let last = null;
  let guard = 0;
  const axes = [];
  while (run.practice.stage !== "result" && guard++ < 2500) {
    const danger = run.practice.danger;
    if (!danger) {
      run.update(dt, 0, 0);
      continue;
    }
    if (danger !== last) {
      last = danger;
      const a = [-danger.dz, danger.dx];
      const b = [danger.dz, -danger.dx];
      dir = room(run.player, a) >= room(run.player, b) ? a : b;
      axes.push(dir[0] === 0 ? "z" : "x");
    }
    run.update(dt, dir[0], dir[1]);
  }
  assert.equal(run.practice.stage, "result");
  assert.deepEqual(run.practice.results, [true, true, true]);
  assert.deepEqual(axes, ["z", "x", "z"]);
  assert.equal(run.player.hp, run.player.max);
  assert.equal(run.coins + run.kills + run.xp + run.gems, 0);
  assert(run.player.x > 0 && run.player.x < ARENA_SIZE);
  assert(run.player.z > 0 && run.player.z < ARENA_SIZE);
});

test("longer drill pace stretches the warning and stays an optional save flag", () => {
  const run = new Run(() => {});
  run.reset(0, 0, 7, "reach", false, { dodge: 0 });
  run.drillSlow = true;
  for (let n = 0; n < 180; n++) run.update(dt, 0, 0);
  let steps = 0;
  while (run.practice.stage === "ready" && steps++ < 120) run.update(dt, 1, 0);
  assert.equal(run.practice.stage, "warning");
  assert(run.practice.remaining > 2.4 && run.practice.remaining <= 2.52);
  const fast = new Run(() => {});
  fast.reset(0, 0, 7, "reach", false, { dodge: 0 });
  for (let n = 0; n < 180; n++) fast.update(dt, 0, 0);
  steps = 0;
  while (fast.practice.stage === "ready" && steps++ < 120)
    fast.update(dt, 1, 0);
  assert(fast.practice.remaining <= 1.8);
  assert.equal(sanitizeSave({}).drillSlow, false);
  assert.equal(sanitizeSave({ drillSlow: true }).drillSlow, true);
  assert.equal(sanitizeSave({ drillSlow: "yes" }).drillSlow, false);
  assert.equal(sanitizeSave({}).version, 5);
  assert.deepEqual(sanitizeSave({}).drill, []);
  assert.deepEqual(
    sanitizeSave({ drill: [2, 2, 9, -1, "x", 1.5, 3] }).drill,
    [2, 3, 9],
  );
});
