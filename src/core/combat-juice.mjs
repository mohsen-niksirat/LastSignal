import { ARENA_SIZE } from "../data/districts.mjs";
import { enemyHitColors } from "../data/enemies.mjs";
import { clamp, hypot, seededRandom } from "./math.mjs";

export const MAX_DECALS = 96;
export const MAX_DEBRIS = 64;
export const MAX_CORPSES = 24;
export const MAX_DECAL_RINGS = 24;
export const KNOCK_TIME = 0.22;
export const FLASH_TIME = 0.09;
export const FINISHER_STOP = 0.045;
export const BOSS_FINISHER_STOP = 0.11;
export const FINISHER_COOLDOWN = 0.26;
export const SHAKE_TIME = 0.16;
export const SPREAD = 0.026;
export const DECAL_EDGE = 0.35;

const TAU = Math.PI * 2;
const BOSS_ICHOR = "#f1e4ff";
const DEBRIS_COLORS = ["#ffd27a", "#d8c7a4", "#9fb4c4", "#ffb0a0"];

class Ring {
  constructor(cap) {
    this.cap = cap;
    this.items = Array.from({ length: cap }, () => ({}));
    this.count = 0;
    this.head = 0;
  }
  push(entry) {
    let slot;
    if (this.count < this.cap) slot = this.count++;
    else {
      slot = this.head;
      this.head = (this.head + 1) % this.cap;
    }
    Object.assign(this.items[slot], entry);
    return this.items[slot];
  }
  at(i) {
    return this.items[(this.head + i) % this.count];
  }
  clear() {
    this.count = 0;
    this.head = 0;
  }
}

// Cosmetic-only combat feedback. Nothing here changes simulation state:
// positions, damage, drops and timers stay owned by Run so seeded runs and
// reduced-motion runs remain identical.
export class CombatJuice {
  constructor() {
    this.decals = new Ring(MAX_DECALS);
    this.debris = [];
    this.corpses = [];
    this.debrisFree = [];
    this.corpsesFree = [];
    this.reset(1);
  }
  reset(seed) {
    this.spreadRng = seededRandom((seed ^ 0x9e3779b9) >>> 0);
    this.fxRng = seededRandom((seed ^ 0x85ebca6b) >>> 0);
    this.decals.clear();
    this.debrisFree.push(...this.debris);
    this.corpsesFree.push(...this.corpses);
    this.debris.length = 0;
    this.corpses.length = 0;
    this.hitStop = 0;
    this.hitStopAt = -1;
    this.shakeTime = 0;
    this.shakeX = 0;
    this.shakeZ = 0;
    this.shakePower = 0;
    this.wallCueAt = -1;
    this.finisherAt = -1;
  }
  spread() {
    return (this.spreadRng() * 2 - 1) * SPREAD;
  }
  fx() {
    return this.fxRng();
  }
  fxJitter(amount) {
    return (this.fxRng() * 2 - 1) * amount;
  }
  kick(dx, dz, power) {
    const d = hypot(dx, dz) || 1;
    this.shakeX = dx / d;
    this.shakeZ = dz / d;
    this.shakePower = Math.max(this.shakePower, power);
    this.shakeTime = SHAKE_TIME;
  }
  decal(kind, x, z, r, color, opts = {}) {
    return this.decals.push({
      kind,
      x: clamp(x, DECAL_EDGE, ARENA_SIZE - DECAL_EDGE),
      z: clamp(z, DECAL_EDGE, ARENA_SIZE - DECAL_EDGE),
      r,
      rot: opts.rot ?? this.fx() * TAU,
      stretch: opts.stretch ?? 1,
      color,
    });
  }
  spark(run, x, z, dx, dz, color, count, speed = 3.4) {
    if (!run.motion) return;
    const d = hypot(dx, dz) || 1;
    const nx = dx / d,
      nz = dz / d;
    for (let i = 0; i < count; i++) {
      const p = run.particles.take();
      if (!p) break;
      const a = this.fxJitter(0.75);
      const c = Math.cos(a),
        s = Math.sin(a);
      const v = speed * (0.55 + this.fx() * 0.9);
      Object.assign(p, {
        x,
        y: 0.3 + this.fx() * 0.5,
        z,
        vx: (nx * c - nz * s) * v,
        vz: (nx * s + nz * c) * v,
        l: 0.1 + this.fx() * 0.16,
        color,
      });
    }
  }
  hit(run, target, amount, sourceX, sourceZ) {
    if (!run.motion) return;
    const dx = target.x - sourceX,
      dz = target.z - sourceZ;
    const d = hypot(dx, dz) || 1;
    const nx = dx / d,
      nz = dz / d;
    const mass = target.big
      ? 0.32
      : target.type === 1 || target.type === 6
        ? 0.62
        : 1;
    const strength =
      (target.type === 6 ? 0.095 : Math.min(0.25, 0.1 + amount / 390)) * mass;
    target.impactX = nx * strength;
    target.impactZ = nz * strength;
    target.knock = KNOCK_TIME;
    target.flash = FLASH_TIME;
    const color = target.big
      ? BOSS_ICHOR
      : (enemyHitColors[target.type] ?? "#ffd0a0");
    this.spark(
      run,
      target.x,
      target.z,
      nx,
      nz,
      color,
      target.big ? 5 : 3,
      target.big ? 2.6 : 3.6,
    );
  }
  wallHit(run, x, z, vx, vz, color) {
    const cx = clamp(x, DECAL_EDGE, ARENA_SIZE - DECAL_EDGE);
    const cz = clamp(z, DECAL_EDGE, ARENA_SIZE - DECAL_EDGE);
    const d = hypot(vx, vz) || 1;
    const nx = vx / d,
      nz = vz / d;
    if (run.motion) {
      this.decal("chip", cx, cz, 0.16 + this.fx() * 0.1, "#b9c2c9");
      this.spark(run, cx, cz, -nx, -nz, color, 4, 3.1);
    }
    if (run.elapsed >= this.wallCueAt) {
      this.wallCueAt = run.elapsed + 0.085;
      run.notify("wallHit", {
        pan: clamp((cx - run.player.x) / 10, -0.6, 0.6),
      });
    }
  }
  explosion(run, x, z, radius, color) {
    if (!run.motion) return;
    this.decal("ring", x, z, radius, "#ffd08a");
    this.decal("scorch", x, z, radius * 0.62, "#3a2a22");
    this.kick(x - run.player.x, z - run.player.z, 0.16);
    this.spark(run, x, z, 1, 0, color, 6, 4.2);
    this.spark(run, x, z, -1, 0, color, 6, 4.2);
  }
  cast(run, x, z, color) {
    if (!run.motion) return;
    this.kick(run.player.dx, run.player.dz, 0.07);
    this.spark(run, x, z, run.player.dx, run.player.dz, color, 4, 3.2);
  }
  finisher(run, target, sourceX, sourceZ) {
    const boss = Boolean(target.big);
    let dx = target.x - sourceX,
      dz = target.z - sourceZ;
    let d = hypot(dx, dz);
    if (d < 0.01) {
      dx = run.player.dx;
      dz = run.player.dz;
      d = hypot(dx, dz) || 1;
    }
    const nx = dx / d,
      nz = dz / d;
    const color = boss
      ? BOSS_ICHOR
      : (enemyHitColors[target.type] ?? "#ffd0a0");
    if (run.motion) {
      this.decal(
        "splatter",
        target.x,
        target.z,
        target.r * (boss ? 1.9 : 1.25),
        color,
        { stretch: 1.25 },
      );
      if (boss) this.decal("ring", target.x, target.z, 2.6, "#e9d8ff");
      const count = boss ? 8 : 4;
      for (let i = 0; i < count; i++) {
        const a = this.fxJitter(0.9);
        const c = Math.cos(a),
          s = Math.sin(a);
        const v = (boss ? 4.2 : 5.6) * (0.5 + this.fx() * 0.8);
        if (this.debris.length >= MAX_DEBRIS)
          this.debrisFree.push(this.debris.shift());
        const b = this.debrisFree.pop() ?? {};
        Object.assign(b, {
          x: target.x,
          z: target.z,
          vx: (nx * c - nz * s) * v,
          vz: (nx * s + nz * c) * v,
          rot: this.fx() * TAU,
          spin: this.fxJitter(14),
          life: 0.34 + this.fx() * 0.26,
          size: 0.09 + this.fx() * 0.07,
          color: DEBRIS_COLORS[Math.floor(this.fx() * DEBRIS_COLORS.length)],
        });
        this.debris.push(b);
      }
      if (this.corpses.length >= MAX_CORPSES)
        this.corpsesFree.push(this.corpses.shift());
      const body = this.corpsesFree.pop() ?? {};
      Object.assign(body, {
        x: target.x,
        z: target.z,
        vx: nx * (boss ? 6.2 : 9.6),
        vz: nz * (boss ? 6.2 : 9.6),
        rot: target.spin ?? 0,
        spin: this.fxJitter(9),
        type: target.type,
        variant: target.variant ?? 0,
        r: target.r,
        life: boss ? 0.62 : 0.46,
        maxLife: boss ? 0.62 : 0.46,
        hitWall: false,
        smear: 0,
        color,
      });
      this.corpses.push(body);
      this.kick(nx, nz, boss ? 0.46 : 0.17);
    }
    if (run.motion && !run.readable && run.elapsed >= this.hitStopAt) {
      this.hitStop = Math.max(
        this.hitStop,
        boss ? BOSS_FINISHER_STOP : FINISHER_STOP,
      );
      this.hitStopAt = run.elapsed + FINISHER_COOLDOWN;
    }
    if (run.elapsed >= this.finisherAt || boss) {
      this.finisherAt = run.elapsed + 0.045;
      run.notify("finisher", {
        boss,
        pan: clamp((target.x - run.player.x) / 10, -0.6, 0.6),
        type: target.type,
      });
    }
  }
  tick(run, dt) {
    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
      if (this.shakeTime === 0) this.shakePower = 0;
    }
    for (let i = this.debris.length - 1; i >= 0; i--) {
      const b = this.debris[i];
      b.life -= dt;
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      b.rot += b.spin * dt;
      const damp = Math.exp(-dt * 5.2);
      b.vx *= damp;
      b.vz *= damp;
      const edge = 0.4;
      if (b.x < edge || b.x > ARENA_SIZE - edge) {
        b.x = clamp(b.x, edge, ARENA_SIZE - edge);
        b.vx *= -0.35;
      }
      if (b.z < edge || b.z > ARENA_SIZE - edge) {
        b.z = clamp(b.z, edge, ARENA_SIZE - edge);
        b.vz *= -0.35;
      }
      if (b.life <= 0 || hypot(b.vx, b.vz) < 0.35) {
        this.decal("debris", b.x, b.z, b.size, b.color, {
          rot: b.rot,
          stretch: 1.5,
        });
        this.debrisFree.push(this.debris.splice(i, 1)[0]);
      }
    }
    for (let i = this.corpses.length - 1; i >= 0; i--) {
      const c = this.corpses[i];
      c.life -= dt;
      const speed = hypot(c.vx, c.vz);
      c.x += c.vx * dt;
      c.z += c.vz * dt;
      c.rot += c.spin * dt;
      const damp = Math.exp(-dt * 3.4);
      c.vx *= damp;
      c.vz *= damp;
      const edge = 0.45;
      let hit = false;
      if (c.x < edge || c.x > ARENA_SIZE - edge) {
        c.x = clamp(c.x, edge, ARENA_SIZE - edge);
        hit = true;
      }
      if (c.z < edge || c.z > ARENA_SIZE - edge) {
        c.z = clamp(c.z, edge, ARENA_SIZE - edge);
        hit = true;
      }
      if (hit && !c.hitWall) {
        c.hitWall = true;
        c.vx = c.vz = 0;
        c.life = Math.min(c.life, 0.1);
        if (run.motion) {
          this.decal("chip", c.x, c.z, 0.24, "#c7d0d6");
          this.spark(run, c.x, c.z, -Math.sign(c.x - ARENA_SIZE / 2), 0, "#d8e0e4", 4, 2.8);
        }
        if (run.elapsed >= this.wallCueAt) {
          this.wallCueAt = run.elapsed + 0.085;
          run.notify("wallHit", {
            pan: clamp((c.x - run.player.x) / 10, -0.6, 0.6),
          });
        }
      }
      c.smear += speed * dt;
      if (c.smear >= 0.42 && speed > 0.8) {
        c.smear = 0;
        this.decal("smear", c.x, c.z, c.r * 0.72, c.color, {
          rot: Math.atan2(c.vz, c.vx),
          stretch: 1.7,
        });
      }
      if (c.life <= 0) {
        this.decal("splatter", c.x, c.z, c.r * 1.05, c.color, {
          stretch: 1.15,
        });
        this.corpsesFree.push(this.corpses.splice(i, 1)[0]);
      }
    }
  }
}
