import { test } from "node:test";
import assert from "node:assert/strict";
import { Run } from "../src/core/run.mjs";
import {
  emptyCampaign,
  recordClear,
  reliefUnlocked,
  restoreCampaign,
} from "../src/core/campaign.mjs";
import { applyWave } from "../src/core/wave-director.mjs";

function stage(map, extras = { dispatch: true }) {
  const events = [];
  const run = new Run((...args) => events.push(args));
  run.reset(map, 0, 11512, "reach", false, extras);
  return { run, events };
}
function point(run, marker) {
  Object.assign(run.player, { x: marker.x, z: marker.z, vx: 0, vz: 0 });
}
function step(run, n = 1) {
  for (let i = 0; i < n; i++) run.update(1 / 60, 0, 0);
}
function drive(run, x, z) {
  for (let i = 0; i < 720; i++) {
    const dx = x - run.player.x,
      dz = z - run.player.z,
      d = Math.hypot(dx, dz);
    if (d < 0.3) return;
    run.update(1 / 60, dx / d, dz / d);
  }
  assert.fail(`not reached ${x},${z}`);
}

test("clinic contract checks an actual blue-gate crossing while carrying the sample", () => {
  const { run } = stage(0);
  for (const [x, z] of [
    [22, 22],
    [31.2, 20.6],
    [37, 17],
    [37, 11],
    [24.5, 7],
  ])
    drive(run, x, z);
  assert.equal(run.dispatch.state, "complete");
  assert.equal(run.dispatch.usedBlue, true);
  assert.equal(run.delivery.step, "delivered");
  assert.ok(run.coins >= 6);
});

test("clinic failure from three hits is irreversible but does not block regular delivery", () => {
  const { run } = stage(0);
  point(run, run.delivery.config.parcel);
  step(run);
  point(run, run.dispatch.data.mark);
  step(run);
  assert.equal(run.dispatch.state, "loaded");
  for (let i = 0; i < 3; i++) {
    run.player.grace = 0;
    run.hurt(10);
  }
  step(run);
  assert.equal(run.dispatch.state, "missed");
  point(run, run.delivery.config.relay);
  step(run);
  assert.equal(run.delivery.step, "delivered");
  assert.equal(run.dispatch.state, "missed");
});

test("holding for the witness grants a real lull and completes only with the second bell", () => {
  const { run } = stage(1);
  const [first, second] = run.duty.config.pads;
  point(run, first);
  step(run, 82);
  assert.equal(run.dispatch.markFor(run)?.label, "نگهبان");
  point(run, run.dispatch.data.mark);
  step(run, 62);
  assert.equal(run.dispatch.state, "pending");
  step(run, 2);
  assert.equal(run.dispatch.state, "loaded");
  assert.ok(run.spawnWait > 3.6);
  point(run, second);
  step(run, 84);
  assert.equal(run.dispatch.state, "complete");
});

test("receiving the second signal creates risk and still leaves the quiet branch open", () => {
  for (const choice of ["quiet", "broadcast"]) {
    const { run } = stage(2);
    point(run, run.duty.config.receiver);
    step(run);
    const enemies = run.enemies.count;
    point(run, run.dispatch.data.mark);
    step(run);
    assert.equal(run.enemies.count, enemies + 2);
    point(
      run,
      run.duty.config.choices.find((mark) => mark.kind === choice),
    );
    step(run);
    assert.equal(run.duty.choice, choice);
    assert.equal(
      run.dispatch.state,
      choice === "quiet" ? "missed" : "complete",
    );
  }
});

test("all three secured contracts unlock the relief kit; its records stay separate", () => {
  const c = emptyCampaign();
  for (const map of [0, 1, 2]) {
    const { run } = stage(map);
    run.dispatch.state = "complete";
    recordClear(c, run, 100 + map);
    assert.equal(reliefUnlocked(c), map === 2);
  }
  const { run } = stage(0, { relief: true });
  run.player.hp = 60;
  applyWave(run, 2);
  assert.equal(run.player.hp, 75);
  // A drop at x+1.45 is inside the ordinary 1.63 magnet range but outside relief's 75% envelope.
  run.drop(run.player.x + 1.45, run.player.z, 0, 2);
  const before = run.drops.at(0).x;
  step(run);
  assert.equal(run.drops.at(0).x, before);
  recordClear(c, run, 55);
  assert.deepEqual(c.times, [100, 101, 102]);
  assert.deepEqual(c.reliefTimes, [55, 0, 0]);
  assert.deepEqual(restoreCampaign(JSON.parse(JSON.stringify(c))), c);
});
