import assert from "node:assert/strict";
import { test } from "node:test";
import { Run } from "../src/core/run.mjs";
import { ObjectPool, SpatialGrid } from "../src/core/pools.mjs";
import { readSave, writeSave } from "../src/core/storage.mjs";
import { enemies } from "../src/data/enemies.mjs";
import { districtRules } from "../src/data/districts.mjs";
import { upgrades } from "../src/data/upgrades.mjs";
import { sampleRuns } from "./trace.mjs";

test("seeded complete simulations are repeatable, including perks and wave events", () => {
  assert.deepEqual(sampleRuns(Run), sampleRuns(Run));
});

test("bounded pool recycles slots without double-free or breaking active iteration", () => {
  const pool = new ObjectPool(3, (slot) => ({ slot }));
  const first = pool.take(),
    second = pool.take(),
    third = pool.take();
  assert.equal(pool.take(), null);
  assert.equal(pool.put(second), true);
  assert.equal(pool.put(second), false);
  assert.equal(pool.at(1), third);
  assert.equal(pool.take(), second);
  assert.equal(pool.count, 3);
  pool.reset();
  assert.equal(pool.count, 0);
  assert.equal(pool.freeCount, 3);
  assert.ok(!first.alive && !second.alive && !third.alive);
});

test("spatial grid finds the closest live target in range", () => {
  const pool = new ObjectPool(3, () => ({}));
  const grid = new SpatialGrid(49, 49, 3, 3);
  const near = Object.assign(pool.take(), { x: 4, z: 4 });
  const far = Object.assign(pool.take(), { x: 7, z: 4 });
  for (const item of [near, far]) grid.add(item.poolSlot, item.x, item.z);
  assert.equal(grid.nearest(pool, 3, 4, 6), near);
  pool.put(near);
  assert.equal(grid.nearest(pool, 3, 4, 6), far);
  assert.equal(grid.nearest(pool, 3, 4, 2), null);
});

test("malformed or missing storage does not prevent boot", () => {
  const fallback = { coins: 0 };
  assert.equal(readSave("save", (x) => x, fallback).state, "blocked");
  assert.equal(writeSave("save", fallback), false);
  globalThis.localStorage = { getItem: () => "{oops" };
  assert.deepEqual(
    readSave("save", (x) => x, fallback),
    { value: fallback, state: "invalid" },
  );
  delete globalThis.localStorage;
});

test("district and upgrade data are internally consistent", () => {
  assert.equal(districtRules.stages.length, 3);
  assert.equal(enemies.archetypes.length, 7);
  for (const enemy of enemies.archetypes)
    assert.ok(enemy.hp > 0 && enemy.speed > 0 && enemy.radius > 0);
  for (const upgrade of Object.values(upgrades))
    assert.equal(upgrade.max, upgrade.notes.length);
});
