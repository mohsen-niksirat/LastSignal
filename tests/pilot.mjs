import { pathToFileURL } from "node:url";
// Input-only scripted pilots for reproducible win-path QA, not human play or balance evidence.
import { Run } from "../src/core/run.mjs";
import { inDanger } from "../src/core/boss.mjs";
const { hypot, cos, sin, PI } = Math;
const points = Array.from({ length: 16 }, (_, i) => [
  cos((i * PI) / 8),
  sin((i * PI) / 8),
]).concat([[0, 0]]);
export function pilot(map, kit, seed, mode = "base", options = {}) {
  const { watch, motion = false, delayExitUntil = 0, daily } = options;
  const run = options.activeRun ?? new Run(() => {});
  let level = 1,
    dir = [0, 0];
  if (!options.activeRun)
    run.reset(map, 0, seed, kit, mode === "night", {
      dispatch: mode === "contract",
      relief: mode === "relief",
      incident: mode === "incident",
      patrol: mode === "patrol",
      daily,
    });
  run.motion = motion;
  level = run.level;
  const priority =
    kit === "guard"
      ? ["nova", "drone", "armor", "speed", "magnet"]
      : kit === "relay"
        ? ["coil", "trap", "armor", "speed", "magnet"]
        : ["pulse", "magnet", "speed", "armor"];
  let blueProgress = 0;
  for (
    let tick = 0;
    tick < 60 * 230 && !run.complete && !run.defeated;
    tick++
  ) {
    if (tick % 8 === 0) {
      const p = run.player;
      let target = null,
        weight = 0,
        stop = false;
      if (run.delivery && run.delivery.step !== "delivered") {
        target = run.delivery.nextMarker(p);
        weight = 8;
      }
      if (run.duty && !run.duty.done) {
        target = run.duty.target() ?? run.duty.markers()[0];
        weight = 7;
        stop = run.map === 1;
      }
      const dispatch = run.dispatch;
      if (dispatch?.markFor(run)) {
        target = dispatch.data.mark;
        weight = 8;
        stop = map === 1;
      } else if (dispatch?.deliveryGuide(run)) {
        const guide = dispatch.deliveryGuide(run);
        if (!blueProgress && hypot(p.x - guide.x, p.z - 18) < 1.5)
          blueProgress = 1;
        target =
          guide.kind === "bypass" && !blueProgress
            ? { x: guide.x, z: 18 }
            : guide;
        weight = 9;
      } else if (dispatch?.state === "loaded" && map === 2 && !run.duty.done) {
        target = run.duty
          .markers()
          .find((marker) => marker.kind === "broadcast");
        weight = 8;
      }
      const incidentTarget = run.incident?.marker();
      if (incidentTarget) {
        target = run.incident.enemy ?? incidentTarget;
        weight = run.incident.enemy ? 2.1 : 12;
        stop = false;
      }
      const patrolTarget = run.patrol?.marker();
      if (
        patrolTarget &&
        (!run.patrol.extraction || run.elapsed >= delayExitUntil)
      ) {
        target = patrolTarget;
        weight = 12;
        stop = run.patrol.extraction;
      }
      if (!target && run.boss) {
        target = run.boss;
        weight = 0.82;
      }
      if (!target) {
        let score = 4.5;
        if (run.repairBox && !run.repairBox.taken && p.hp < p.max - 14) {
          const d = hypot(run.repairBox.x - p.x, run.repairBox.z - p.z);
          if (d < 12) {
            target = run.repairBox;
            score = d * 0.3;
            weight = 2.8;
          }
        }
        for (let i = 0; i < run.drops.count; i++) {
          const drop = run.drops.at(i),
            d = hypot(drop.x - p.x, drop.z - p.z);
          const value =
            drop.kind === 0
              ? d * 0.77
              : drop.kind === 2 && p.hp < p.max - 14
                ? d * 0.4
                : 999;
          if (value < score) {
            score = value;
            target = drop;
            weight = 2;
          }
        }
      }
      let max = -Infinity;
      const baseSpeed = 4.88 + run.weapons.speed * 0.73,
        t = 0.59;
      for (const [dx, dz] of points) {
        const next = {
          x: p.x + (dx * baseSpeed * 0.93 + 0.06 * p.vx) * t,
          z: p.z + (dz * baseSpeed * 0.93 + 0.06 * p.vz) * t,
        };
        if (run.delivery) {
          const proxy = { x: p.x, z: p.z };
          run.delivery.move(proxy, next.x, next.z, 0.78);
          next.x = proxy.x;
          next.z = proxy.z;
        } else {
          next.x = Math.min(48.22, Math.max(0.78, next.x));
          next.z = Math.min(48.22, Math.max(0.78, next.z));
        }
        let value = dx || dz ? 0 : -0.07;
        const edge = Math.min(next.x, 49 - next.x, next.z, 49 - next.z);
        value -= Math.max(0, 2.9 - edge) * 0.46;
        if (target) {
          const goal = hypot(next.x - target.x, next.z - target.z);
          const loss =
            (run.boss && target === run.boss) ||
            (run.incident?.enemy && target === run.incident.enemy)
              ? Math.abs(
                  goal -
                    (kit === "guard"
                      ? 2.65
                      : kit === "relay"
                        ? 4.7
                        : target === run.incident?.enemy
                          ? 4.9
                          : 5.9),
                )
              : goal;
          value -= loss * weight;
          if (
            stop &&
            hypot(p.x - target.x, p.z - target.z) < target.radius * 0.72 &&
            goal < target.radius * 0.82 &&
            dx === 0 &&
            dz === 0
          )
            value += 2.0;
        }
        for (let i = 0; i < run.enemies.count; i++) {
          const enemy = run.enemies.at(i),
            speed =
              enemy.big && run.bossCycle?.state !== "pursuit" ? 0 : enemy.speed;
          if (enemy.big && run.bossCycle?.open) continue;
          const foe = {
            x: enemy.x + enemy.lookX * speed * t,
            z: enemy.z + enemy.lookZ * speed * t,
          };
          const d = hypot(foe.x - next.x, foe.z - next.z) - enemy.r;
          if (d < 4.6)
            value -=
              Math.max(0, (kit === "guard" ? 3.45 : 4.6) - d) ** 2 *
              (run.boss ? 1.15 : 1.6);
        }
        if (run.incident?.danger && inDanger(run.incident.danger, next))
          value -= 24;
        if (run.bossCycle?.danger && inDanger(run.bossCycle.danger, next))
          value -= 27;
        const surge = run.patrol?.warning()?.danger;
        if (surge && inDanger(surge, next)) value -= 34;
        if (value > max) {
          max = value;
          dir = [dx, dz];
        }
      }
    }
    run.update(1 / 60, ...dir);
    if (watch && tick % 120 === 0) watch(run, tick);
    if (run.level !== level) {
      const opts = run.options();
      const preferCombo =
        kit === "relay" &&
        run.weapons.coil >= 2 &&
        run.weapons.trap < 2 &&
        opts.includes("trap");
      const pick =
        run.player.hp < 0.64 * run.player.max && opts.includes("repair")
          ? "repair"
          : preferCombo
            ? "trap"
            : (priority.find((k) => opts.includes(k)) ?? opts[0]);
      run.choose(pick);
      level = run.level;
    }
  }
  return {
    mode,
    kit,
    map,
    seed,
    clear: run.complete,
    time: Math.round(run.elapsed),
    objective: run.delivery?.step ?? run.duty?.done,
    contract: run.dispatch?.state ?? "n/a",
    incident: run.incident?.state ?? "n/a",
    links: run.patrol?.links ?? "n/a",
    coins: run.coins,
    bossHP: Math.round(run.boss?.hp ?? 0),
    hp: run.player.hp,
    kills: run.kills,
    level,
    combo: run.combo,
  };
}
if (
  process.argv[1] &&
  pathToFileURL(process.argv[1]).href === import.meta.url
) {
  const picks = [];
  for (let map = 0; map < 3; map++)
    for (const kit of ["reach", "guard", "relay"]) {
      for (const seed of [11512 + map * 3083, 28936 + map])
        picks.push(pilot(map, kit, seed));
    }
  for (let map = 0; map < 3; map++)
    picks.push(pilot(map, "reach", 11512 + map * 3083, "contract"));
  picks.push(pilot(1, "guard", 14595, "relief"));
  for (const map of [0, 1, 2]) {
    picks.push(pilot(map, "relay", 11512 + map * 3083, "night"));
    picks.push(pilot(map, "reach", 11512 + map * 3083, "incident"));
  }
  picks.push(pilot(1, "relay", 14595, "patrol"));
  console.table(picks);
  if (
    picks.some(
      (run) =>
        !run.clear ||
        (run.mode === "contract" && run.contract !== "complete") ||
        (run.mode === "incident" && run.incident !== "won") ||
        (run.mode === "patrol" && run.links !== 3),
    )
  )
    process.exitCode = 1;
}
