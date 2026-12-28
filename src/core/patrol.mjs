import { inDanger } from "./boss.mjs";
import { hypot } from "./math.mjs";
import { boundedInt } from "./storage.mjs";

export const PATROL_OPEN = 95;
export const PATROL_CLOSE = 145;
const stations = [
  { x: 34.5, z: 30.6, starts: 14, ends: 38, radius: 1.7, label: "ایستگاه یک" },
  { x: 16, z: 16.7, starts: 40, ends: 64, radius: 1.7, label: "ایستگاه دو" },
  { x: 30.3, z: 13.9, starts: 67, ends: 92, radius: 1.7, label: "ایستگاه سه" },
];
const exit = { x: 24.5, z: 33, radius: 2.12, label: "خروج · مکث کن" };
export const emptyPatrolRecord = () => ({ score: 0, seconds: 0, stations: 0 });
export function restorePatrolRecord(raw) {
  return {
    score: boundedInt(raw?.score, 99999),
    seconds: boundedInt(raw?.seconds, PATROL_CLOSE),
    stations: boundedInt(raw?.stations, 3),
  };
}
export function recordPatrol(profile, run) {
  const p = run.patrol;
  if (!run.complete || !p?.extracted || p.score <= profile.patrolRecord.score)
    return false;
  profile.patrolRecord = {
    score: p.score,
    seconds: Math.min(PATROL_CLOSE, Math.ceil(run.elapsed)),
    stations: p.links,
  };
  return true;
}

export class Patrol {
  constructor() {
    this.links = 0;
    this.visited = 0;
    this.broadcast = -1;
    this.extraction = false;
    this.extracted = false;
    this.hold = 0;
    this.score = 0;
    this.nextSurge = 108;
    this.surge = null;
  }
  marker() {
    if (this.extracted) return null;
    if (this.extraction) return exit;
    if (this.broadcast >= 0 && !(this.visited & (1 << this.broadcast)))
      return stations[this.broadcast];
    return null;
  }
  warning() {
    return this.surge && { danger: this.surge.area, state: this.surge.state };
  }
  tickSurge(run) {
    const now = run.elapsed;
    const p = run.player;
    if (this.surge && now >= this.surge.at) {
      if (this.surge.state === "warn") {
        this.surge.state = "impact";
        this.surge.at = now + 0.22;
        if (inDanger(this.surge.area, p)) run.hurt(22);
        run.notify("patrolSurgeHit");
      } else this.surge = null;
    }
    if (this.surge || now < this.nextSurge || run.defeated) return;
    this.surge = {
      area: {
        shape: "disc",
        x: p.x,
        z: p.z,
        radius: 4.25,
      },
      state: "warn",
      at: now + 1.48,
    };
    this.nextSurge += 12;
    run.notify("patrolSurge");
  }
  tick(run, dt) {
    const { elapsed, player: p } = run;
    if (elapsed >= PATROL_CLOSE) {
      run.defeated = true;
      run.notify("patrolTimeout");
      return;
    }
    if (!this.extraction && elapsed >= PATROL_OPEN) {
      this.extraction = true;
      run.notify("patrolOpen");
    }
    if (this.extraction) {
      const held =
        hypot(p.x - exit.x, p.z - exit.z) < exit.radius &&
        hypot(p.vx, p.vz) < 2.4;
      this.hold = held ? Math.min(1, this.hold + dt / 0.85) : 0;
      if (this.hold >= 1) {
        this.extracted = run.complete = true;
        // Overtime raises the score, not the amount of purchasable money.
        this.score = Math.min(
          99999,
          run.kills * 8 +
            this.links * 320 +
            Math.floor(elapsed - PATROL_OPEN) * 12,
        );
        run.coins += 28 + this.links * 8;
        run.notify("patrolClear");
      } else this.tickSurge(run);
      return;
    }
    const onAir = stations.findIndex(
      ({ starts, ends }) => elapsed >= starts && elapsed < ends,
    );
    if (this.broadcast !== onAir && onAir >= 0)
      run.notify("patrolStation", onAir);
    this.broadcast = onAir;
    const marker = this.marker();
    if (!marker || hypot(p.x - marker.x, p.z - marker.z) >= marker.radius)
      return;
    this.visited |= 1 << onAir;
    this.links++;
    p.hp = Math.min(p.max, p.hp + 17);
    run.blast(marker.x, marker.z, "#b6ffd1", 12);
    run.notify("patrolLinked", this.links);
  }
}
