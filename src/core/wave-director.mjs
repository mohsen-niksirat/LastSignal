import { ARENA_SIZE } from "../data/districts.mjs";
import { wavePlans } from "../data/waves.mjs";
import { clamp } from "./math.mjs";

const cardinal = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };
const typeFor = (weights, roll) => {
  let type = 0;
  for (; type < weights.length - 1 && roll >= weights[type]; type++)
    roll -= weights[type];
  return type;
};
function entryPoint(run, entry, index, pack) {
  if (entry === "circle") return null;
  const sides = entry.split("-");
  let [dx, dz] = cardinal[sides[index % sides.length]];
  const p = run.player,
    mid = ARENA_SIZE / 2;
  // Do not spawn in the rider when they are already at the chosen world edge.
  if (
    (dx && dx * (p.x - mid) > mid - 10) ||
    (dz && dz * (p.z - mid) > mid - 10)
  ) {
    dx = -dx;
    dz = -dz;
  }
  const depth = 10 + run.rng() * 3;
  const spread = (index - (pack - 1) / 2) * 2.4;
  return {
    x: clamp(p.x + dx * depth - dz * spread, 1.25, ARENA_SIZE - 1.25),
    z: clamp(p.z + dz * depth + dx * spread, 1.25, ARENA_SIZE - 1.25),
  };
}
export function applyWave(run, wave) {
  run.wave = wave;
  run.waveAt = run.elapsed;
  const plan = wavePlans[run.map][wave - 1];
  if (run.relief && run.player.hp < run.player.max) {
    run.player.hp = Math.min(run.player.max, run.player.hp + 15);
    run.markFeedback("repair", 0.55);
  }
  if (plan.lull) run.spawnWait = plan.lull;
  if (plan.repair && !run.repairBox) {
    const x = clamp(run.player.x + run.player.dx * 3, 2, ARENA_SIZE - 2);
    let z = clamp(run.player.z + run.player.dz * 3, 2, ARENA_SIZE - 2);
    if (run.delivery) z = run.delivery.safeZ(x, z, 1);
    run.repairBox = { x, z, taken: false };
  }
  run.notify("wave", plan);
}
export function spawnWavePack(run, dt) {
  run.spawnWait -= dt;
  if (run.spawnWait > 0) return;
  const plan = wavePlans[run.map][run.wave - 1];
  const count = run.bossSpawned ? Math.min(2, plan.pack) : plan.pack;
  run.wavePacks++;
  const towerBoss = run.map === 2 && run.bossSpawned;
  const cap =
    plan.cap +
    (run.patrol?.extraction ? 8 : towerBoss ? (run.night ? -8 : -5) : 0);
  for (let i = 0; i < count && run.enemies.count < cap; i++) {
    const baseType = typeFor(plan.weights, run.rng() * 100);
    const flank =
      i === 0 &&
      (run.map > 0 || run.night) &&
      run.wave >= 2 &&
      run.wavePacks % 4 === 0;
    run.spawn(
      flank ? 5 : baseType,
      false,
      entryPoint(run, plan.entry, i, count),
    );
  }
  run.spawnWait =
    (run.night ? (plan.nightRate ?? plan.rate) : plan.rate) *
    (run.bossSpawned ? (towerBoss ? (run.night ? 2.13 : 1.82) : 1.57) : 1) *
    (run.night
      ? run.map === 2
        ? 0.82
        : 0.76
      : run.patrol?.extraction
        ? 0.72
        : 1);
}
