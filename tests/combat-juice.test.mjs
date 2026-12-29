import { test } from "node:test";
import assert from "node:assert/strict";
import { Run } from "../src/core/run.mjs";
import {
  MAX_DECALS,
  MAX_DEBRIS,
  MAX_CORPSES,
  KNOCK_TIME,
  FLASH_TIME,
  SPREAD,
  FINISHER_STOP,
  BOSS_FINISHER_STOP,
  SHAKE_TIME,
} from "../src/core/combat-juice.mjs";
import { ARENA_SIZE } from "../src/data/districts.mjs";
import { makeEngineAudio } from "../src/audio/sound.mjs";

const dt = 1 / 60;
function newRun(seed = 4242, kit = "reach") {
  const events = [];
  const run = new Run((...args) => events.push(args));
  run.reset(0, 0, seed, kit);
  run.spawnWait = 9999;
  run.fireWait = 9999;
  return { run, events };
}
function target(run, type = 0, x = 28, z = 24.5) {
  const enemy = run.spawn(type, false, { x, z });
  run.grid.clear();
  for (let i = 0; i < run.enemies.count; i++) {
    const e = run.enemies.at(i);
    run.grid.add(e.poolSlot, e.x, e.z);
  }
  return enemy;
}

test("decal ring buffer stays capped and drops the oldest mark first", () => {
  const { run } = newRun();
  for (let i = 0; i < MAX_DECALS + 20; i++)
    run.juice.decal("splatter", 5 + (i % 30), 5 + (i % 17), 0.4, "#ff777a");
  assert.equal(run.juice.decals.count, MAX_DECALS);
  assert.equal(run.juice.decals.cap, MAX_DECALS);
  const first = run.juice.decals.at(0);
  const last = run.juice.decals.at(MAX_DECALS - 1);
  assert.equal(first.x, 5 + (20 % 30));
  assert.equal(last.x, 5 + ((MAX_DECALS + 19) % 30));
  for (let i = 0; i < MAX_DECALS; i++) {
    const d = run.juice.decals.at(i);
    assert(d.x >= 0.35 && d.x <= ARENA_SIZE - 0.35);
    assert(d.z >= 0.35 && d.z <= ARENA_SIZE - 0.35);
  }
});

test("hits flash white, knock back visually, and never move simulation positions", () => {
  for (const motion of [false, true]) {
    const { run } = newRun();
    run.motion = motion;
    const enemy = target(run, 1, 28, 24.5);
    const hp = enemy.hp;
    run.damage(enemy, 6, 24.5, 24.5);
    assert.equal(enemy.hp, hp - 6);
    assert.equal(enemy.x, 28);
    assert.equal(enemy.z, 24.5);
    assert.equal(enemy.flash, motion ? FLASH_TIME : 0);
    assert.equal(enemy.knock, motion ? KNOCK_TIME : 0);
    assert.equal(enemy.impactX > 0, motion);
    assert(Math.abs(enemy.impactX) <= 0.25);
    assert(Math.abs(enemy.impactZ) <= 0.25);
    if (motion) {
      run.update(dt, 0, 0);
      assert(enemy.knock < KNOCK_TIME && enemy.flash < FLASH_TIME);
      for (let i = 0; i < 40; i++) run.update(dt, 0, 0);
      assert.equal(enemy.knock, 0);
      assert.equal(enemy.flash, 0);
    }
  }
  const { run } = newRun();
  const boss = run.spawn(4, true, { x: 28, z: 24.5 });
  run.damage(boss, 20, 24.5, 24.5);
  const normal = newRun().run;
  const enemy = target(normal, 0, 28, 24.5);
  normal.damage(enemy, 20, 24.5, 24.5);
  assert(Math.abs(boss.impactX) < Math.abs(enemy.impactX));
});

test("killing blows fling a corpse, leave splatter and debris, and clamp at arena walls", () => {
  const { run, events } = newRun();
  const enemy = target(run, 0, 48.2, 24.5);
  enemy.hp = 1;
  run.damage(enemy, 50, 46, 24.5);
  assert.equal(run.juice.corpses.length, 1);
  assert(run.juice.debris.length > 0);
  assert(run.juice.decals.count > 0);
  assert(events.some(([name]) => name === "finisher"));
  assert(run.juice.hitStop > 0);
  const corpse = run.juice.corpses[0];
  assert(corpse.vx > 0);
  for (let i = 0; i < 60; i++) run.update(dt, 0, 0);
  assert.equal(corpse.hitWall, true);
  assert(corpse.x <= ARENA_SIZE - 0.45 + 1e-9);
  assert(corpse.x >= 0.45);
  assert.equal(run.juice.corpses.length, 0);
  assert(run.juice.decals.count > 0);
  assert(run.juice.debris.length <= MAX_DEBRIS);
  for (let i = 0; i < 80; i++) run.update(dt, 0, 0);
  assert.equal(run.juice.debris.length, 0);
  const kinds = new Set();
  for (let i = 0; i < run.juice.decals.count; i++)
    kinds.add(run.juice.decals.at(i).kind);
  assert(kinds.has("splatter"));
  assert(kinds.has("smear") || kinds.has("chip"));
});

test("finisher hit-stop is throttled for crowds and longest on bosses", () => {
  const { run } = newRun();
  const first = target(run, 0, 28, 24.5);
  first.hp = 1;
  run.damage(first, 50, 26, 24.5);
  const normalStop = run.juice.hitStop;
  assert.equal(normalStop, FINISHER_STOP);
  const second = target(run, 0, 29, 24.5);
  second.hp = 1;
  run.damage(second, 50, 26, 24.5);
  assert.equal(run.juice.hitStop, normalStop);
  run.elapsed += 1;
  run.juice.hitStop = 0;
  const boss = run.spawn(4, true, { x: 28, z: 24.5 });
  boss.hp = 1;
  run.damage(boss, 999, 24.5, 24.5);
  assert.equal(run.juice.hitStop, BOSS_FINISHER_STOP);
  assert(BOSS_FINISHER_STOP > FINISHER_STOP);
  assert(run.complete);
  assert(run.juice.corpses.length >= 1);
  assert(run.juice.corpses.length <= MAX_CORPSES);
});

test("reduced motion and high readability suppress juice without changing simulation", () => {
  const make = (motion, readable) => {
    const { run } = newRun(9911);
    run.motion = motion;
    run.readable = readable;
    const enemy = target(run, 0, 28, 24.5);
    enemy.hp = 1;
    run.damage(enemy, 50, 24.5, 24.5);
    for (let i = 0; i < 30; i++) run.update(dt, 0, 0);
    return run;
  };
  const full = make(true, false);
  const reduced = make(false, true);
  assert(full.juice.decals.count > 0);
  assert.equal(reduced.juice.decals.count, 0);
  assert.equal(reduced.juice.corpses.length, 0);
  assert.equal(reduced.juice.debris.length, 0);
  assert.equal(reduced.juice.hitStop, 0);
  assert.equal(reduced.juice.shakePower, 0);
  assert.equal(full.kills, reduced.kills);
  assert.equal(full.coins, reduced.coins);
  assert.equal(full.xp, reduced.xp);
  assert.equal(full.player.x, reduced.player.x);
  assert.equal(full.player.z, reduced.player.z);
  assert.equal(full.elapsed, reduced.elapsed);
});

test("projectile spread is seeded, bounded, and leaves the simulation RNG stream untouched", () => {
  const fireAngles = (seed) => {
    const { run } = newRun(seed);
    const angles = [];
    for (let i = 0; i < 12; i++) {
      run.bullets.reset();
      run.fire({ x: run.player.x + 5, z: run.player.z });
      angles.push(Math.atan2(run.bullets.at(0).vz, run.bullets.at(0).vx));
    }
    return angles;
  };
  const a = fireAngles(777);
  const b = fireAngles(777);
  const c = fireAngles(778);
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, c);
  for (const angle of a) assert(Math.abs(angle) <= SPREAD + 1e-9);
  assert(new Set(a.map((x) => x.toFixed(5))).size > 1);
  const { run } = newRun(777);
  const before = run.rng();
  run.fire({ x: run.player.x + 5, z: run.player.z });
  const after = run.rng();
  const { run: control } = newRun(777);
  assert.equal(before, control.rng());
  assert.equal(after, control.rng());
});

test("recoil kick and directional shake stay bounded and decay", () => {
  const { run } = newRun();
  run.fire({ x: run.player.x + 5, z: run.player.z });
  assert.equal(run.player.recoilKick, 1);
  assert.equal(run.player.muzzleFlash, 1);
  assert(run.juice.shakePower > 0);
  assert(run.juice.shakeTime === SHAKE_TIME);
  assert(Math.abs(run.juice.shakeX) <= 1 && Math.abs(run.juice.shakeZ) <= 1);
  assert(Math.hypot(run.juice.shakeX, run.juice.shakeZ) <= 1.0001);
  for (let i = 0; i < 30; i++) run.update(dt, 0, 0);
  assert.equal(run.player.recoilKick, 0);
  assert.equal(run.player.muzzleFlash, 0);
  assert.equal(run.juice.shakeTime, 0);
  assert.equal(run.juice.shakePower, 0);
});

test("wall hits leave chips and notify the stone channel with throttling", () => {
  const { run, events } = newRun();
  run.bullets.take();
  const bullet = run.bullets.at(0);
  Object.assign(bullet, {
    x: 48.95,
    z: 24.5,
    vx: 16,
    vz: 0,
    dir: 0,
    l: 0.5,
    dmg: 20,
    pierce: 0,
    rank: 1,
    rapid: false,
    r: 0.21,
    last: -1,
  });
  run.update(dt, 0, 0);
  assert.equal(run.bullets.count, 0);
  assert(run.juice.decals.count > 0);
  assert.equal(events.filter(([name]) => name === "wallHit").length, 1);
  for (let i = 0; i < 2; i++) {
    run.bullets.take();
    Object.assign(run.bullets.at(0), {
      x: 48.95,
      z: 24.5,
      vx: 16,
      vz: 0,
      dir: 0,
      l: 0.5,
      dmg: 20,
      pierce: 0,
      rank: 1,
      rapid: false,
      r: 0.21,
      last: -1,
    });
    run.update(dt, 0, 0);
  }
  assert.equal(events.filter(([name]) => name === "wallHit").length, 1);
});

function fakeAudio() {
  const events = [];
  const gain = () => ({
    gain: {
      value: 0,
      setValueAtTime() {},
      exponentialRampToValueAtTime() {},
      cancelScheduledValues() {},
      setTargetAtTime() {},
    },
    connect() {},
    disconnect() {},
  });
  const ctx = {
    currentTime: 0,
    state: "running",
    destination: {},
    createOscillator() {
      return {
        type: "sine",
        frequency: {
          value: 0,
          setValueAtTime(v, t) {
            events.push({ v, t });
          },
          exponentialRampToValueAtTime() {},
          cancelScheduledValues() {},
          setTargetAtTime() {},
        },
        connect() {},
        disconnect() {},
        start() {},
        stop() {
          this.onended?.();
        },
      };
    },
    createGain: gain,
    createStereoPanner() {
      return { pan: { value: 0 }, connect() {}, disconnect() {} };
    },
    createDynamicsCompressor() {
      return {
        threshold: { value: 0 },
        knee: { value: 0 },
        ratio: { value: 0 },
        connect() {},
        disconnect() {},
      };
    },
    createBiquadFilter() {
      return {
        type: "",
        frequency: {
          value: 0,
          cancelScheduledValues() {},
          setTargetAtTime() {},
        },
        connect() {},
        disconnect() {},
      };
    },
  };
  return { ctx, events };
}

test("four combat audio channels fire, vary pitch within bounds, and throttle", () => {
  const { ctx, events } = fakeAudio();
  const engine = makeEngineAudio(() => ctx);
  engine.tick(true, true, 5.5, false);
  const first = (cue, opts, at) => {
    ctx.currentTime = at;
    const start = events.length;
    engine.cue(cue, opts);
    const fresh = events.slice(start);
    return fresh.length ? fresh[0].v : null;
  };
  const firePitches = [1, 2, 3, 4, 5, 6].map((i) =>
    first("fire", { rank: 1 }, i),
  );
  assert(firePitches.every((v) => v !== null));
  for (const v of firePitches) assert(v >= 510 * 0.89 && v <= 510 * 1.11);
  assert(new Set(firePitches.map((v) => v.toFixed(2))).size > 1);
  const impact = first("enemyImpact", { kind: "steel" }, 10);
  assert(impact >= 392 * 0.87 && impact <= 392 * 1.13);
  const wall = first("wallHit", {}, 20);
  assert(wall >= 1250 * 0.84 && wall <= 1250 * 1.16);
  assert.equal(first("wallHit", {}, 20.01), null);
  assert(first("wallHit", {}, 20.2) !== null);
  const shield = first("shieldBlock", {}, 30);
  assert(shield >= 880 * 0.91 && shield <= 880 * 1.09);
  const normalFinisher = first("finisher", { boss: false }, 40);
  const bossFinisher = first("finisher", { boss: true }, 40.01);
  assert(normalFinisher >= 122 * 0.91 && normalFinisher <= 122 * 1.09);
  assert(bossFinisher >= 96 * 0.91 && bossFinisher <= 96 * 1.09);
  assert(bossFinisher < normalFinisher);
});
