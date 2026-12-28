import { test } from "node:test";
import assert from "node:assert/strict";
import { MirrorDelivery } from "../src/core/mirror-delivery.mjs";
import { Run } from "../src/core/run.mjs";

const empty = { count: 0 };
const body = (x, z) => ({ x, z, hp: 52, max: 100 });
const eventNames = (events) => events.map(([name]) => name);
function routeHarness() {
  const events = [],
    route = new MirrorDelivery();
  const run = {
    elapsed: 0,
    player: body(24.5, 24.5),
    coins: 0,
    notify: (...event) => events.push(event),
    blast() {},
    spawn(type) {
      events.push(["spawn", type]);
    },
  };
  function at(marker, elapsed) {
    Object.assign(run.player, { x: marker.x, z: marker.z });
    run.elapsed = elapsed;
    route.tick(run);
  }
  return { route, run, events, at };
}

test("closed shortcut blocks high velocity, bypass stays open, and player holds a closing gate until clear", () => {
  const route = new MirrorDelivery();
  const active = body(18, 14);
  route.updateGate(8, active, empty);
  assert.equal(route.gateHeld, true);
  route.move(active, 18, 12, 0.78);
  route.updateGate(8.1, active, empty);
  assert.equal(route.gateOpen, false);
  const center = body(18, 17);
  route.move(center, 18, 10, 0.78);
  assert.ok(center.z > route.config.wall.z);
  const bypass = body(37, 18);
  route.move(bypass, 37, 10, 0.78);
  assert.equal(bypass.z, 10);
  route.updateGate(12.1, bypass, empty);
  route.move(center, 18, 10, 0.78);
  assert.equal(center.z, 10);
});

test("delivery, not merely elapsed time, unlocks the boss", () => {
  const { route, at, events } = routeHarness();
  const { parcel, relay } = route.config;
  assert.equal(route.bossReady(900), false);
  at(relay, 120);
  assert.equal(route.step, "parcel");
  at(parcel, 121);
  assert.equal(route.step, "relay");
  at(relay, 130);
  assert.equal(route.step, "delivered");
  assert.equal(route.bossReady(132.9), false);
  assert.equal(route.bossReady(133), true);
  assert.deepEqual(events, [["parcelReady"], ["parcelDelivered", false]]);
});

test("express adds pursuit and grants coins and repair once only when successful", () => {
  const { route, at, run, events } = routeHarness();
  const { parcel, express, relay } = route.config;
  at(parcel, 1);
  at(express, 3);
  assert.equal(route.deadline, 16);
  at(relay, 8);
  at(relay, 9);
  assert.equal(route.express, "done");
  assert.equal(run.coins, 8);
  assert.equal(run.player.hp, 78);
  assert.deepEqual(events, [
    ["parcelReady"],
    ["expressStarted"],
    ["spawn", 2],
    ["parcelDelivered", true],
  ]);
});

test("expired express does not remove the base delivery, does not charge, and cannot be retriggered", () => {
  const { route, at, run, events } = routeHarness();
  const { parcel, express, relay } = route.config;
  at(parcel, 1);
  at(express, 3);
  at(express, 17);
  at(express, 18);
  assert.equal(route.express, "missed");
  at(relay, 19);
  assert.equal(route.step, "delivered");
  assert.equal(run.coins, 0);
  assert.equal(run.player.hp, 52);
  assert.deepEqual(eventNames(events), [
    "parcelReady",
    "expressStarted",
    "spawn",
    "expressMissed",
    "parcelDelivered",
  ]);
});

// Drive real fixed-step movement and combat with no direct changes to the player's state.
function drive(run, x, z, seconds = 9) {
  for (let frame = 0; frame < seconds * 60; frame++) {
    const dx = x - run.player.x,
      dz = z - run.player.z,
      distance = Math.hypot(dx, dz);
    if (distance < 0.33) return true;
    run.update(1 / 60, dx / distance, dz / distance);
    if (run.defeated) return false;
  }
  return false;
}

test("real fixed-step run lets a single directional input take the short delivery and fight the boss", () => {
  const events = [];
  const run = new Run((...event) => events.push(event));
  run.reset(0, 0, 11512);
  for (const [x, z] of [
    [22, 22],
    [17.2, 18.4],
    [18.2, 12.2],
    [24.5, 7],
  ])
    assert.ok(drive(run, x, z), `could not drive to ${x},${z}`);
  assert.equal(run.delivery.step, "delivered");
  assert.equal(run.delivery.express, "done");
  assert.ok(run.elapsed < 8);
  let level = run.level,
    corner = 0;
  const lap = [
    [37, 7],
    [37, 23],
    [15, 23],
    [18, 16],
    [18, 10],
    [25, 7],
  ];
  for (let step = 0; step < 9000 && !run.defeated && !run.complete; step++) {
    const [x, z] = lap[corner];
    const dx = x - run.player.x,
      dz = z - run.player.z,
      distance = Math.hypot(dx, dz);
    if (distance < 0.75) corner = (corner + 1) % lap.length;
    run.update(
      1 / 60,
      dx / Math.max(distance, 0.02),
      dz / Math.max(distance, 0.02),
    );
    if (run.level > level) {
      run.choose(run.options()[0]);
      level = run.level;
    }
  }
  assert.ok(
    eventNames(events).includes("boss"),
    `died at ${run.elapsed.toFixed(2)}; level ${run.level}; ${run.kills} kills`,
  );
  assert.ok(eventNames(events).includes("bossWarn"));
});

test("real movement can skip the express and reach the relay via the always-open bypass", () => {
  const run = new Run(() => {});
  run.reset(0, 0, 11512);
  for (const [x, z] of [
    [22, 22],
    [37, 17],
    [37, 11],
    [24.5, 7],
  ])
    assert.ok(drive(run, x, z), `could not drive to ${x},${z}`);
  assert.equal(run.delivery.step, "delivered");
  assert.equal(run.delivery.express, "available");
});
