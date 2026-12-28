// Input-only soak of the production simulation. Expected deaths are distinct
// from invariant failures. FX mode must not change gameplay state or scoring.
import assert from "node:assert/strict";
import { Run } from "../src/core/run.mjs";
import { seededRandom } from "../src/core/math.mjs";
import { pilot } from "./pilot.mjs";

const modes = ["base", "night", "incident", "contract", "relief", "patrol"];
const kits = ["reach", "guard", "relay"];
const counters = {
  pairs: 0,
  frames: 0,
  checkpoints: 0,
  deaths: 0,
  clears: 0,
  timeLimit: 0,
};
const record = {
  longest: 0,
  maxEnemies: 0,
  maxDrops: 0,
  maxBullets: 0,
  maxParticles: 0,
};
const step = 1 / 60;
function samplePool(pool, label) {
  assert(pool.count >= 0 && pool.count <= pool.cap, label);
  assert.equal(pool.count + pool.freeCount, pool.cap, label);
  const seen = new Set();
  for (let i = 0; i < pool.count; i++) {
    const entity = pool.at(i);
    assert(entity.alive && entity.activeSlot === i, label);
    assert(!seen.has(entity.poolSlot), label);
    assert(Number.isFinite(entity.x) && Number.isFinite(entity.z), label);
    seen.add(entity.poolSlot);
  }
  for (let i = 0; i < pool.freeCount; i++) {
    const slot = pool.free[i];
    assert(!seen.has(slot) && !pool.items[slot].alive, label);
    seen.add(slot);
  }
  assert.equal(seen.size, pool.cap, label);
}
function verify(run, label) {
  counters.checkpoints++;
  const p = run.player;
  for (const stat of [
    run.elapsed,
    run.xp,
    run.level,
    run.coins,
    run.gems,
    run.points,
    p.x,
    p.z,
    p.vx,
    p.vz,
    p.hp,
  ])
    assert(Number.isFinite(stat), label);
  assert(p.hp >= 0 && p.hp <= p.max, label);
  assert(p.x >= 0.78 && p.x <= 48.22 && p.z >= 0.78 && p.z <= 48.22, label);
  assert(!(run.defeated && run.complete), label);
  for (const key of ["enemies", "drops", "bullets", "particles"])
    samplePool(run[key], label + ":" + key);
  record.maxEnemies = Math.max(record.maxEnemies, run.enemies.count);
  record.maxDrops = Math.max(record.maxDrops, run.drops.count);
  record.maxBullets = Math.max(record.maxBullets, run.bullets.count);
  record.maxParticles = Math.max(record.maxParticles, run.particles.count);
  record.longest = Math.max(record.longest, Math.round(run.elapsed));
}
function compare(a, b, label) {
  const state = (r) => [
    r.player.x,
    r.player.z,
    r.player.hp,
    r.level,
    r.elapsed,
    r.kills,
    r.coins,
    r.gems,
    r.xp,
    r.hitsTaken,
    r.boss?.hp,
    r.bossCycle?.state,
    r.delivery?.step,
    r.duty?.done,
    r.duty?.choice,
    r.patrol?.score,
    r.complete,
    r.defeated,
    r.enemies.count,
    r.drops.count,
    r.wave,
    r.arsenal.mines.length,
    ...Object.values(r.weapons),
  ];
  assert.deepEqual(state(a), state(b), label);
}
for (const mode of modes)
  for (const kit of kits)
    for (let i = 0; i < 5; i++) {
      const map = mode === "patrol" ? 1 : i % 3;
      const seed =
        310119 + i * 6151 + kits.indexOf(kit) * 784 + modes.indexOf(mode) * 53;
      const tag = `${mode}/${kit}/${map}/${seed}`;
      const rng = seededRandom(seed ^ 7912938);
      const makeRun = () => {
        const r = new Run(() => {});
        r.reset(map, 0, seed, kit, mode === "night", {
          incident: mode === "incident",
          dispatch: mode === "contract",
          relief: mode === "relief",
          patrol: mode === "patrol",
          workshop: i % 2 ? { chassis: 2, sensor: 2, reserve: 2 } : {},
        });
        return r;
      };
      counters.pairs++;
      const visible = makeRun();
      const reduced = makeRun();
      reduced.motion = false;
      reduced.readable = true;
      let phase = 0;
      let dx = 0,
        dz = 0;
      for (
        let frame = 0;
        frame < 225 * 60 && !visible.defeated && !visible.complete;
        frame++
      ) {
        if (frame % (i % 2 ? 46 : 140) === 0) {
          const p = visible.player;
          phase += (Math.PI * 0.7 + rng() * 2) * (i % 2 ? 1 : -1);
          const tx = i === 0 ? p.x : 24.5 + Math.cos(phase) * (11 + i);
          const tz = i === 0 ? p.z : 24.5 + Math.sin(phase) * (11 + i);
          const dist = Math.hypot(tx - p.x, tz - p.z) || 1;
          dx = (tx - p.x) / dist;
          dz = (tz - p.z) / dist;
        }
        const prior = visible.level;
        visible.update(step, dx, dz);
        reduced.update(step, dx, dz);
        counters.frames += 2;
        if (visible.level !== prior) {
          let u = visible.options(),
            v = reduced.options();
          if (i % 3 === 0) {
            u = visible.reroll(u) ?? u;
            v = reduced.reroll(v) ?? v;
          }
          assert.deepEqual(u, v, tag);
          const key = u[Math.floor(rng() * u.length)];
          assert(visible.choose(key) && reduced.choose(key), tag);
        }
        if (frame % 180 === 0) {
          verify(visible, tag + "/normal");
          verify(reduced, tag + "/readable");
          compare(visible, reduced, tag);
        }
      }
      verify(visible, tag + "/normal");
      verify(reduced, tag + "/readable");
      compare(visible, reduced, tag);
      counters[
        visible.defeated ? "deaths" : visible.complete ? "clears" : "timeLimit"
      ]++;
    }
const overtime = [];
for (const kit of kits)
  for (const seed of [14595, 28937, 25262, 8127]) {
    const result = pilot(1, kit, seed, "patrol", {
      delayExitUntil: 121,
      watch: (run) => verify(run, `patrol-overtime/${kit}/${seed}`),
    });
    if (result.clear) assert(result.time >= 121 && result.time <= 145);
    overtime.push(result);
  }
const late = overtime.filter((r) => r.clear).length;
assert(late >= 1, "at least one full overtime extraction path in the matrix");
console.log(
  JSON.stringify({
    ...counters,
    ...record,
    latePatrol: `${late}/${overtime.length}`,
    lateSeconds: overtime.filter((r) => r.clear).map((r) => r.time),
  }),
);
