import { test } from "node:test";
import assert from "node:assert/strict";
import { Run } from "../src/core/run.mjs";
import {
  canRunNight,
  emptyCampaign,
  recordClear,
  restoreCampaign,
} from "../src/core/campaign.mjs";

const create = (map) => {
  const events = [];
  const run = new Run((...args) => events.push(args));
  run.reset(map, 0, 11985);
  return { run, events };
};
function point(run, marker) {
  Object.assign(run.player, { x: marker.x, z: marker.z, vx: 0, vz: 0 });
}
function ticks(run, count) {
  for (let i = 0; i < count; i++) run.update(1 / 60, 0, 0);
}

test("clock pads require sustained time in order, not merely driving over them or waiting", () => {
  const { run, events } = create(1);
  const clock = run.duty;
  const [a, b] = clock.config.pads;
  point(run, b);
  ticks(run, 100);
  assert.equal(clock.index, 0);
  point(run, a);
  ticks(run, 44);
  assert.ok(clock.progress > 0);
  point(run, { x: 10, z: 10 });
  ticks(run, 1);
  assert.equal(clock.progress, 0);
  assert.equal(clock.speedScale(a, 1), 0.67);
  assert.equal(clock.speedScale(a, 3), 1);
  point(run, a);
  ticks(run, 91);
  assert.equal(clock.index, 1);
  point(run, b);
  ticks(run, 91);
  assert.ok(clock.done);
  assert.deepEqual(
    events.filter(([name]) => name === "clockChime"),
    [
      ["clockChime", 1],
      ["clockChime", 2],
    ],
  );
  assert.equal(clock.bossReady({ ...run, elapsed: 20 }), false);
  assert.equal(clock.bossReady({ ...run, elapsed: 60 }), true);
});

test("tower choice only opens after hearing the message and affects real game state", () => {
  const quiet = create(2),
    broadcast = create(2);
  for (const { run } of [quiet, broadcast]) {
    const duty = run.duty;
    point(run, duty.config.choices[0]);
    ticks(run, 1);
    assert.equal(duty.choice, null);
    point(run, duty.config.receiver);
    ticks(run, 1);
    assert.equal(duty.received, true);
    point(run, duty.config.silence);
    ticks(run, 1);
    assert.equal(duty.silent, true);
  }
  const a = quiet.run,
    b = broadcast.run;
  point(a, a.duty.config.choices[0]);
  ticks(a, 1);
  point(b, b.duty.config.choices[1]);
  ticks(b, 1);
  assert.equal(a.duty.choice, "quiet");
  assert.equal(a.repairOnBoss, 19);
  assert.equal(b.duty.choice, "broadcast");
  assert.equal(b.repairOnBoss, 0);
  assert.equal(b.coins, 8);
  assert.equal(b.enemies.count, 2);
  point(b, b.duty.config.choices[0]);
  ticks(b, 1);
  assert.equal(b.duty.choice, "broadcast");
});

test("night unlock requires two kits on the same district; mode bests and ending records remain separate", () => {
  const campaign = emptyCampaign();
  const sample = { map: 0, loadoutId: "reach", delivery: { express: "done" } };
  recordClear(campaign, sample, 61);
  recordClear(campaign, { ...sample, map: 1, loadoutId: "guard" }, 80);
  assert.equal(canRunNight(campaign), false);
  recordClear(campaign, { ...sample, loadoutId: "guard" }, 68);
  assert.equal(canRunNight(campaign), true);
  recordClear(campaign, { ...sample, night: true }, 53);
  assert.deepEqual(campaign.times, [61, 80, 0]);
  assert.deepEqual(campaign.nightTimes, [53, 0, 0]);
  recordClear(
    campaign,
    { map: 2, loadoutId: "guard", duty: { choice: "quiet" } },
    91,
  );
  recordClear(
    campaign,
    { map: 2, loadoutId: "reach", duty: { choice: "broadcast" } },
    85,
  );
  assert.equal(campaign.endings, 3);
  assert.equal(campaign.lastEnding, "broadcast");
  assert.equal(campaign.expressClear, true);
  assert.deepEqual(
    restoreCampaign(JSON.parse(JSON.stringify(campaign))),
    campaign,
  );
  assert.deepEqual(restoreCampaign(null, 44).times, [44, 0, 0]);
});
