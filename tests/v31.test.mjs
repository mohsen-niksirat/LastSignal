import { test } from "node:test";
import assert from "node:assert/strict";
import { Run } from "../src/core/run.mjs";
import { MirrorDelivery } from "../src/core/mirror-delivery.mjs";
import { inDanger } from "../src/core/boss.mjs";
import { incidents } from "../src/data/incidents.mjs";
import { loadouts } from "../src/data/loadouts.mjs";
import {
  defaultSave,
  packBackup,
  sanitizeSave,
  unpackBackup,
} from "../src/core/profile.mjs";
import { fieldEffects } from "../src/render/field-effects.mjs";

const dt = 1 / 60;
function newRun(map, kit, extra = {}) {
  const events = [];
  const run = new Run((...args) => events.push(args));
  run.reset(map, 0, 3187, kit, false, extra);
  run.spawnWait = 99999;
  return { run, events };
}
function install(run, recipe) {
  for (const [key, rank] of Object.entries(recipe.requires))
    while (run.weapons[key] < rank) assert(run.choose(key));
}

test("the open and closed Mirror gate pins both reach the relay handoff", () => {
  for (const open of [true, false]) {
    const route = new MirrorDelivery();
    route.step = "relay";
    route.gateOpen = open;
    const rider = { x: 18, z: 19 };
    const waypoint = route.nextMarker(rider);
    assert.equal(waypoint.kind, open ? "shortcut" : "bypass");
    route.move(rider, waypoint.x, waypoint.z, 0.78);
    assert.equal(rider.z, waypoint.z);
    assert.equal(route.nextMarker(rider).kind, "relay");
  }
});

for (const [map, plan] of incidents.entries())
  test(`district ${map + 1} encounter warns before the ${plan.attack.shape} can hit`, () => {
    const { run, events } = newRun(map, "reach", { incident: true });
    const side = run.incident;
    run.elapsed = 12;
    side.tick(run, 0);
    Object.assign(run.player, { x: side.x, z: side.z });
    side.tick(run, 0);
    assert.equal(side.enemy.variant, map);
    assert.equal(side.enemy.max, plan.hp);
    assert.equal(side.marker().label, plan.name);
    side.tick(run, 2.51);
    const footprint = side.warning().danger;
    assert.equal(footprint.shape, plan.attack.shape);
    assert.equal(events.at(-1)[1].cue, plan.cue);
    const { x, z, dx, dz } = footprint;
    const inLane = { x: x + dx * 3, z: z + dz * 3 };
    const outside = { x: x - dx * 12, z: z - dz * 12 };
    assert(inDanger(footprint, inLane));
    assert(!inDanger(footprint, outside));
    Object.assign(run.player, inLane);
    side.tick(run, plan.windup - 0.05);
    assert.equal(run.player.hp, 100);
    side.tick(run, 0.06);
    assert.equal(run.player.hp, 100 - plan.attack.damage);
    side.tick(run, 0.23);
    run.bossSpawned = true;
    side.tick(run, 5);
    assert.equal(side.phase, "hunt");
    assert.equal(side.warning(), null);
  });

test("Patrol overtime warns at 1:48, holds the same extraction window, and has a dodgeable impact", () => {
  for (const dodge of [false, true]) {
    const { run, events } = newRun(1, "reach", { patrol: true });
    const p = run.patrol;
    run.elapsed = 107.9;
    p.tick(run, dt);
    assert(p.extraction);
    assert.equal(p.warning(), null);
    run.elapsed = 108;
    p.tick(run, dt);
    assert.equal(p.warning().state, "warn");
    assert.equal(p.warning().danger.shape, "disc");
    assert.equal(events.at(-1)[0], "patrolSurge");
    if (dodge) run.player.x += 6;
    run.elapsed = 109.47;
    p.tick(run, dt);
    assert.equal(run.player.hp, 100);
    run.elapsed = 109.49;
    p.tick(run, dt);
    assert.equal(p.warning().state, "impact");
    assert.equal(run.player.hp, dodge ? 100 : 78);
    run.elapsed = 109.8;
    p.tick(run, dt);
    assert.equal(p.warning(), null);
    run.elapsed = 120;
    p.tick(run, dt);
    assert.equal(p.warning().state, "warn");
    run.elapsed = 145;
    p.tick(run, dt);
    assert(run.defeated && !p.extracted);
  }
});

test("secondary recipes activate once, coexist with the original recipes, and never survive a run reset", () => {
  for (const [kit, row] of Object.entries(loadouts)) {
    const { run, events } = newRun(1, kit);
    install(run, row.second);
    assert(run.second);
    assert(run.player.fitSignature);
    install(run, row.combo);
    assert(run.second && run.combo);
    assert.equal(events.filter(([n]) => n === "secondCombo").length, 1);
    assert.equal(events.filter(([n]) => n === "loadoutCombo").length, 1);
    run.reset(1, 0, 3187, kit);
    assert(!run.second && !run.combo);
  }
});

test("Reach cadence bonus requires movement and marks the two faster pulse shots", () => {
  for (const moving of [false, true]) {
    const { run } = newRun(1, "reach");
    install(run, loadouts.reach.second);
    run.duty.index = 2;
    run.duty.finishedAt = 1;
    run.fireWait = 0;
    if (moving) run.player.vx = 5;
    run.spawn(1, false, { x: 27.5, z: 24.5 });
    run.update(dt, moving ? 1 : 0, 0);
    const expected = (0.73 - 0.082 * run.weapons.pulse) * (moving ? 0.84 : 1);
    assert.equal(run.fireWait, expected);
    assert.equal(run.bullets.count, 2);
    assert.equal(run.bullets.at(0).rapid, moving);
    assert.equal(run.bullets.at(1).rapid, moving);
  }
});

test("Guard secondary Nova briefly pulls XP, without extending the range for coins", () => {
  const { run } = newRun(1, "guard");
  install(run, loadouts.guard.second);
  run.duty.index = 2;
  run.duty.finishedAt = 1;
  run.novaWait = 0;
  run.drop(30.5, 24.5, 0, 1);
  run.drop(30.5, 24.5, 1, 1);
  run.update(dt, 0, 0);
  assert.equal(run.gravityUntil, run.elapsed + 0.68);
  const points = Array.from({ length: run.drops.count }, (_, i) =>
    run.drops.at(i),
  );
  assert(points.find((e) => e.kind === 0).x < 30.5);
  assert.equal(points.find((e) => e.kind === 1).x, 30.5);
});

test("Relay secondary repairs only on contact with a target and obeys its cooldown", () => {
  const { run, events } = newRun(1, "relay");
  install(run, loadouts.relay.second);
  run.player.hp = 56;
  const target = run.spawn(1, false, { x: 27.5, z: 24.5 });
  target.hp = target.max = 900;
  run.grid.add(target.poolSlot, target.x, target.z);
  const pop = (x) => {
    const mine = { x, z: 24.5, age: 1 };
    run.arsenal.mines.push(mine);
    run.arsenal.pop(run, mine, 3);
  };
  pop(38);
  assert.equal(run.player.hp, 56);
  pop(27.5);
  assert.equal(run.player.hp, 63);
  pop(27.5);
  assert.equal(run.player.hp, 63);
  run.elapsed = 4.51;
  pop(27.5);
  assert.equal(run.player.hp, 70);
  assert.equal(events.filter(([type]) => type === "mineRestore").length, 2);
});

test("hit reaction stays cosmetic, visible pickup embellishments honor motion settings and cues are throttled", () => {
  for (const motion of [false, true]) {
    const { run, events } = newRun(1, "reach");
    run.motion = motion;
    const enemy = run.spawn(1, false, { x: 28, z: 24.5 });
    const hp = enemy.hp;
    run.damage(enemy, 6, 24.5, 24.5);
    run.damage(enemy, 6, 24.5, 24.5);
    assert.equal(enemy.hp, hp - 12);
    assert.equal(enemy.x, 28);
    assert.equal(enemy.z, 24.5);
    assert.equal(enemy.impactX > 0, motion);
    assert.equal(events.filter(([n]) => n === "enemyImpact").length, 1);
    run.player.pickupFx = 0.19;
    const rings = [];
    fieldEffects(
      run,
      (...args) => rings.push(args),
      () => {},
    );
    assert.equal(rings.length, Number(motion));
    run.readable = true;
    fieldEffects(
      run,
      () => {
        assert.fail("embellishment in high readability");
      },
      () => {},
    );
  }
});

test("the BGM preference defaults on for old saves, is independent of mute, and survives export/import", () => {
  assert.equal(sanitizeSave({ muted: true }).musicOn, true);
  const state = unpackBackup(
    packBackup({ ...defaultSave, muted: false, musicOn: false }),
  );
  assert.equal(state.musicOn, false);
  assert.equal(state.muted, false);
});
