import { test } from "node:test";
import assert from "node:assert/strict";
import { Run } from "../src/core/run.mjs";
import { readSave } from "../src/core/storage.mjs";
import {
  defaultSave,
  packBackup,
  sanitizeSave,
  unpackBackup,
} from "../src/core/profile.mjs";
import { awardMedals, buyUpgrade, equipOrBuy } from "../src/core/garage.mjs";
import { loadouts, canUseLoadout } from "../src/data/loadouts.mjs";
import { nightBossPlans } from "../src/data/bosses.mjs";
import { Incident } from "../src/core/incident.mjs";
import {
  PATROL_OPEN,
  PATROL_CLOSE,
  recordPatrol,
} from "../src/core/patrol.mjs";
import { MAX_MINES } from "../src/core/arsenal.mjs";
import { fieldEffects } from "../src/render/field-effects.mjs";

const newRun = (
  map = 1,
  kit = "relay",
  night = false,
  extras = {},
  event = () => {},
) => {
  const run = new Run(event);
  run.reset(map, 0, 3187, kit, night, extras);
  run.spawnWait = 999;
  return run;
};

const indexEnemies = (run) => {
  run.grid.clear();
  for (let i = 0; i < run.enemies.count; i++) {
    const e = run.enemies.at(i);
    run.grid.add(e.poolSlot, e.x, e.z);
  }
};

test("v2 migration preserves district mastery, good inventory, and settings; incompatible newer saves are recognized separately", () => {
  const raw = {
    coins: 143,
    gems: 6,
    cleared: 3,
    unlocked: 2,
    skins: [0, 2, 999, 2],
    equipped: 2,
    loadout: "guard",
    readability: true,
    muted: false,
    quality: "2d",
    dossiers: 7,
    campaign: {
      times: [52, 78, 114],
      mastery: [3, 2, 1],
      dispatchMask: 7,
      endings: 2,
      lastEnding: "broadcast",
      nightTimes: [49, 0, 0],
    },
  };
  const profile = sanitizeSave(raw);
  assert.equal(profile.version, 5);
  assert.deepEqual(profile.skins, [0, 2]);
  for (const key of [
    "coins",
    "gems",
    "cleared",
    "unlocked",
    "equipped",
    "loadout",
    "readability",
    "muted",
    "quality",
    "dossiers",
  ])
    assert.equal(profile[key], raw[key]);
  for (const key of Object.keys(raw.campaign))
    assert.deepEqual(profile.campaign[key], raw.campaign[key]);
  assert.deepEqual(profile.workshop, { chassis: 0, sensor: 0, reserve: 0 });
  assert.equal(sanitizeSave({ loadout: "relay" }).loadout, "reach");
  assert.equal(canUseLoadout("relay", 1), true);
  const original = globalThis.localStorage;
  globalThis.localStorage = { getItem: () => '{"version":99,"coins":87}' };
  try {
    assert.equal(readSave("test", sanitizeSave, defaultSave).state, "future");
  } finally {
    globalThis.localStorage = original;
  }
});

test("backup round trips profile only and rejects another game, future versions and oversize files", () => {
  const profile = sanitizeSave({
    cleared: 1,
    loadout: "relay",
    skins: [0, 3],
    equipped: 3,
    coins: 8,
    workshop: { reserve: 2 },
  });
  assert.deepEqual(unpackBackup(packBackup(profile)), profile);
  assert.throws(
    () => unpackBackup('{"game":"last-signal","profile":{"version":99}}'),
    /future-save/,
  );
  assert.throws(
    () => unpackBackup('{"game":"other","profile":{"version":3}}'),
    /backup-format/,
  );
  assert.throws(() => unpackBackup(" ".repeat(65537)), /backup-size/);
});

test("fixed-price local cosmetics only charge unowned items and workshop stops at rank cap", () => {
  const save = sanitizeSave({ coins: 114, gems: 4 });
  assert.equal(equipOrBuy(save, "missing"), false);
  assert.equal(equipOrBuy(save, "courier-ice"), false);
  assert.equal(equipOrBuy(save, "courier-violet"), true);
  assert.equal(save.gems, 0);
  assert.equal(equipOrBuy(save, "courier-violet"), true);
  assert.equal(save.gems, 0);
  assert.equal(save.coins, 114);
  assert.equal(buyUpgrade(save, "chassis"), true);
  assert.equal(buyUpgrade(save, "chassis"), true);
  assert.equal(buyUpgrade(save, "chassis"), false);
  assert.equal(save.coins, 24);
});

test("workshop benefits apply in story only, rerolls consume once and change available option", () => {
  const workshop = { chassis: 2, sensor: 2, reserve: 1 };
  const r = newRun(1, "relay", false, { workshop });
  assert.equal(r.player.max, 116);
  assert.equal(r.pickupBoost, 0.7);
  assert.equal(r.rerolls, 1);
  r.level = 2;
  const first = r.options();
  assert.deepEqual(first, ["coil", "trap", "speed"]);
  const second = r.reroll(first);
  assert(second.some((key) => !first.includes(key)));
  assert.equal(r.reroll(second), null);
  for (const mode of ["night", "relief"]) {
    r.reset(1, 0, 14, "relay", mode === "night", {
      workshop,
      relief: mode === "relief",
    });
    assert.equal(r.player.max, 100);
    assert.equal(r.pickupBoost + r.rerolls, 0);
  }
});

test("relay weapon chains between living targets, triggers an armed mine nearby, and has a mine cap", () => {
  const r = newRun();
  for (const [key, rank] of Object.entries(loadouts.relay.combo.requires))
    while (r.weapons[key] < rank) assert(r.choose(key));
  assert(r.combo);
  const e1 = r.spawn(1, false, { x: 28, z: 24.5 });
  const e2 = r.spawn(1, false, { x: 30, z: 24.5 });
  const e3 = r.spawn(1, false, { x: 32, z: 24.5 });
  const e4 = r.spawn(1, false, { x: 34, z: 24.5 });
  const e5 = r.spawn(1, false, { x: 37, z: 24.5 });
  indexEnemies(r);
  assert(r.arsenal.strike(r, r.weapons.coil, r.weapons.trap));
  assert.equal(r.arsenal.arcs.length, 4);
  for (const enemy of [e1, e2, e3, e4]) assert(enemy.hp < enemy.max);
  assert.equal(e5.hp, e5.max);
  r.arsenal.mines.push({ x: 29, z: 25.2, age: 1 });
  r.arsenal.strike(r, 3, 2);
  assert.equal(r.arsenal.mines.length, 0);
  assert.equal(r.arsenal.bursts.length, 1);
  const rings = [],
    lines = [];
  fieldEffects(
    r,
    (...args) => rings.push(args),
    (...args) => lines.push(args),
  );
  assert.equal(rings.length, 3);
  assert.equal(rings[2][2], r.arsenal.bursts[0].radius * 0.46);
  assert.equal(lines.length, r.arsenal.arcs.length * 2);
  r.player.vx = 3;
  r.enemies.reset();
  for (let i = 0; i < 90; i++) r.arsenal.tick(r, 0.15, true);
  assert(r.arsenal.mines.length <= MAX_MINES);
  r.arsenal.tick(r, 9, false);
  assert.equal(r.arsenal.mines.length, 0);
});

test("optional encounter has a real ring hit, bounded time, and pays once without ending campaign run", () => {
  const events = [];
  const r = newRun(1, "reach", false, { incident: true }, (kind) =>
    events.push(kind),
  );
  const i = r.incident;
  r.elapsed = 12;
  i.tick(r, 0);
  assert.equal(i.state, "ready");
  Object.assign(r.player, { x: i.x, z: i.z });
  i.tick(r, 0);
  assert.equal(i.state, "active");
  assert.equal(i.enemy.type, 6);
  const e = i.enemy;
  i.tick(r, 2.51);
  const ring = i.danger;
  assert.equal(ring.shape, "annulus");
  Object.assign(r.player, { x: ring.x + 3.1, z: ring.z });
  i.tick(r, 1.36);
  assert(r.player.hp < r.player.max);
  const coins = r.coins;
  r.damage(e, 999);
  assert.equal(i.state, "won");
  assert.equal(r.coins, coins + 12);
  r.damage(e, 999);
  assert.equal(r.coins, coins + 12);
  assert(!r.complete);
  for (const event of [
    "incidentReady",
    "incidentActive",
    "incidentWarn",
    "incidentStrike",
    "incidentWon",
  ])
    assert(events.includes(event));
  const repeat = new Incident(1);
  const old = r.coins;
  r.elapsed = 12;
  repeat.tick(r, 0);
  Object.assign(r.player, { x: repeat.x, z: repeat.z });
  repeat.tick(r, 0);
  r.elapsed = repeat.expires + 0.1;
  repeat.tick(r, 0);
  assert.equal(repeat.state, "closed");
  assert.equal(r.coins, old);
});

test("one-time badges never repeat or grant gems on a failed attempt", () => {
  const save = sanitizeSave({
    campaign: { times: [34, 55, 65], expressClear: true },
  });
  const run = newRun();
  run.combo = true;
  assert.deepEqual(awardMedals(save, run), []);
  assert.equal(save.gems, 0);
  run.complete = true;
  assert.deepEqual(
    awardMedals(save, run).map((m) => m.id),
    ["express", "circuit", "workbench"],
  );
  assert.equal(save.gems, 5);
  assert.deepEqual(awardMedals(save, run), []);
  assert.equal(save.gems, 5);
});

test("night only uses the alternate pattern with more strikes", () => {
  for (const [map, count] of [2, 2, 4].entries()) {
    const r = newRun(map, "reach", true);
    r.elapsed = r.info.duration;
    if (r.delivery) {
      r.delivery.step = "delivered";
      r.delivery.deliveredAt = 4;
    }
    if (r.duty) r.duty.finishedAt = 3;
    if (map === 2) r.duty.choice = "quiet";
    r.update(1 / 60, 0, 0);
    assert.equal(r.bossCycle?.plan, nightBossPlans[map]);
    assert.equal(r.bossCycle.plan.series, count);
  }
});

test("patrol stations only count once, extraction requires holding, and campaign stats stay untouched", () => {
  const events = [];
  const r = newRun(
    1,
    "relay",
    false,
    { patrol: true, relief: true, incident: true, workshop: { chassis: 2 } },
    (kind) => events.push(kind),
  );
  const p = r.patrol;
  assert.equal(r.relief, false);
  assert.equal(r.incident, null);
  assert.equal(r.player.max, 100);
  assert.equal(r.duty, null);
  for (const [index, time] of [14, 40, 67].entries()) {
    r.elapsed = time;
    p.tick(r, 0.016);
    const station = p.marker();
    assert(station);
    Object.assign(r.player, { x: station.x, z: station.z });
    p.tick(r, 0.016);
    p.tick(r, 0.016);
    assert.equal(p.links, index + 1);
    assert.equal(p.marker(), null);
  }
  r.elapsed = PATROL_OPEN;
  p.tick(r, 0.016);
  assert.equal(p.extraction, true);
  const marker = p.marker();
  Object.assign(r.player, { x: marker.x, z: marker.z, vx: 5 });
  p.tick(r, 1);
  assert.equal(r.complete, false);
  r.player.vx = 0;
  p.tick(r, 0.86);
  assert.equal(r.complete, true);
  assert.equal(p.score, 960);
  assert.equal(r.coins, 52);
  const save = structuredClone(defaultSave);
  assert(recordPatrol(save, r));
  assert.deepEqual(save.patrolRecord, {
    score: 960,
    seconds: PATROL_OPEN,
    stations: 3,
  });
  assert.deepEqual(save.campaign.times, [0, 0, 0]);
  assert.deepEqual(
    awardMedals(save, r).map((x) => x.id),
    ["patrol"],
  );
  assert(!recordPatrol(save, r));
  const lost = newRun(1, "reach", false, { patrol: true });
  lost.elapsed = PATROL_CLOSE;
  lost.update(1 / 60, 0, 0);
  assert(lost.defeated && !lost.complete);
  assert(!recordPatrol(save, lost));
  assert(events.includes("patrolClear"));
});
