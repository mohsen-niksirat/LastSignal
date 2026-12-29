import { DAILY_LIMIT, dailyPlan } from "./daily.mjs";
import { sequenceLeg } from "./sequence.mjs";
import { mirrorRoute } from "../data/mirror-route.mjs";
import { towerDuty } from "../data/district-duties.mjs";
import { Practice } from "./practice.mjs";
import { DodgePractice, dodgeLesson } from "./dodge-practice.mjs";
import { Patrol, PATROL_OPEN } from "./patrol.mjs";
import { Arsenal } from "./arsenal.mjs";
import { Incident } from "./incident.mjs";
import { nightBossPlans } from "../data/bosses.mjs";
import { boundedInt } from "./storage.mjs";
import { Dispatch } from "./dispatch.mjs";
import { ClockDuty, TowerDuty } from "./district-duty.mjs";
import { BossCycle } from "./boss.mjs";
import {
  loadouts,
  isLoadout,
  comboReady,
  meetsRecipe,
  starterId,
} from "../data/loadouts.mjs";
import { applyWave, spawnWavePack } from "./wave-director.mjs";
import { ARENA_SIZE, districtRules, districts } from "../data/districts.mjs";

import { TAU, clamp, hypot, seededRandom } from "./math.mjs";

import { ObjectPool, SpatialGrid } from "./pools.mjs";

import { CombatJuice, KNOCK_TIME, FLASH_TIME } from "./combat-juice.mjs";

import { bulletColor } from "../render/palette.mjs";

import { enemies, enemyHitColors } from "../data/enemies.mjs";

import { upgrades, evolutions, novaRadius } from "../data/upgrades.mjs";

import { MirrorDelivery } from "./mirror-delivery.mjs";

const POOL_CAPACITY = { enemy: 280, bullet: 100, drop: 250, particles: 180 };

const Run = class {
  constructor(t) {
    ((this.notify = t),
      (this.enemies = new ObjectPool(POOL_CAPACITY.enemy, () => ({
        x: 0,
        z: 0,
      }))),
      (this.bullets = new ObjectPool(POOL_CAPACITY.bullet, () => ({
        x: 0,
        z: 0,
      }))),
      (this.drops = new ObjectPool(POOL_CAPACITY.drop, () => ({ x: 0, z: 0 }))),
      (this.particles = new ObjectPool(POOL_CAPACITY.particles, () => ({
        x: 0,
        z: 0,
      }))),
      (this.grid = new SpatialGrid(
        ARENA_SIZE,
        ARENA_SIZE,
        3,
        POOL_CAPACITY.enemy,
      )),
      (this.motion = !0),
      (this.juice = new CombatJuice()),
      this.reset(0, 0, 1));
  }
  reset(t, e, n, loadoutId = starterId, night = false, extras = {}) {
    this.daily = dailyPlan(extras.daily);
    this.sequence = this.daily ? null : sequenceLeg(extras.sequence);
    this.rewardless = Boolean(this.daily || this.sequence);
    if (this.sequence) {
      t = this.sequence.map;
      n = this.sequence.seed;
      night = false;
      extras = {};
    }
    if (this.daily) {
      t = this.daily.map;
      n = this.daily.seed;
      loadoutId = this.daily.kit;
      night = false;
      extras = {};
    }
    const dodge = dodgeLesson(extras.dodge);
    if (dodge) {
      t = dodge.map;
      night = false;
      extras = {};
    }
    this.practice = dodge
      ? new DodgePractice(dodge)
      : extras.practice === true && t === 0
        ? new Practice()
        : null;
    this.dodge = Boolean(dodge);
    this.lastWarnShape = null;

    this.patrol = extras.patrol === true && t === 1 ? new Patrol() : null;
    this.dispatch =
      !this.practice && !this.patrol && extras.dispatch
        ? new Dispatch(t)
        : null;
    this.relief = !this.practice && !this.patrol && extras.relief === true;
    this.hitsTaken = 0;
    this.wavePacks = 0;
    this.arsenal = new Arsenal();
    this.incident =
      !this.practice && !this.patrol && extras.incident
        ? new Incident(t)
        : null;
    const gear =
      night || this.relief || this.patrol || this.practice
        ? {}
        : (extras.workshop ?? {});
    const chassis = boundedInt(gear.chassis, 2);
    this.pickupBoost = boundedInt(gear.sensor, 2) * 0.35;
    this.rerolls = boundedInt(gear.reserve, 2);
    this.night = !this.practice && !this.patrol && night;
    this.loadoutId =
      !this.practice && isLoadout(loadoutId) ? loadoutId : starterId;
    const loadout = loadouts[this.loadoutId];
    this.combo = false;
    this.second = false;
    this.recycleAt = 0;
    this.gravityUntil = 0;
    this.hitCueAt = 0;
    this.pickupCueAt = 0;
    this.duty =
      this.patrol || this.practice
        ? null
        : districts[t].route === "clock"
          ? new ClockDuty()
          : districts[t].route === "tower"
            ? new TowerDuty(
                this.sequence
                  ? { ...towerDuty, earliestBoss: this.sequence.bossAt }
                  : undefined,
              )
            : null;
    this.repairOnBoss = 0;
    this.shield = 0;
    ((this.map = t),
      (this.skin = e),
      (this.seed = n),
      (this.rng = seededRandom(n)),
      (this.fxRng = seededRandom((n ^ 2176141937) >>> 0)),
      this.juice.reset(n),
      (this.info = this.patrol
        ? { ...districts[t], duration: PATROL_OPEN }
        : this.sequence
          ? {
              ...districts[t],
              duration: this.sequence.bossAt,
              boss: this.sequence.bossHp,
            }
          : districts[t]),
      (this.delivery =
        !this.practice && this.info.route === "mirror"
          ? new MirrorDelivery(
              this.sequence
                ? { ...mirrorRoute, earliestBoss: this.sequence.bossAt }
                : undefined,
            )
          : null),
      (this.player = {
        x: 24.5,
        z: 24.5,
        dx: 0,
        dz: -1,
        vx: 0,
        vz: 0,
        hp: 100 + loadout.starter.armor * 14 + chassis * 8,
        max: 100 + loadout.starter.armor * 14 + chassis * 8,
        grace: 0,
        lean: 0,
        pace: 0,
        circle: loadout.starter.drone,
        nova: 0,
        blink: 0,
        fireFx: 0,
        fireDir: 0,
        recoilKick: 0,
        muzzleFlash: 0,
        castKick: 0,
        fitFx: 0,
        fitKind: 0,
        fitSignature: false,
        pickupFx: 0,
        pickupKind: 0,
      }),
      (this.weapons = { ...loadout.starter }),
      (this.elapsed = 0),
      (this.anim = 0),
      (this.spawnWait = 0.5),
      (this.fireWait = 0.3),
      (this.droneWait = 0.14),
      (this.novaWait = loadout.starter.nova ? 1.18 : 2),
      (this.bossCycle = null),
      (this.boss = null),
      (this.bossSpawned = !1),
      (this.level = 1),
      (this.xp = 0),
      (this.xpNeed = districtRules.earlyXp),
      (this.kills = 0),
      (this.cache = null),
      (this.cacheSpawned = !1),
      (this.repairBox = null),
      (this.sightedXp = !1),
      (this.coins = 0),
      (this.gems = 0),
      (this.wave = 1),
      (this.waveAt = -10),
      (this.points = 0),
      (this.pendingSplit = []),
      (this.defeated = !1),
      (this.complete = !1),
      (this.feedback = { kind: "", until: 0 }));
    for (let s of [this.enemies, this.bullets, this.drops, this.particles])
      s.reset();
    this.grid.clear();
  }
  choose(t) {
    if (t === "repair")
      return (
        (this.player.hp = Math.min(this.player.max, this.player.hp + 26)),
        !0
      );
    if (
      !loadouts[this.loadoutId].gear.includes(t) ||
      this.weapons[t] >= upgrades[t].max
    )
      return false;
    this.weapons[t]++;
    const gainedCombo = !this.combo && comboReady(this.loadoutId, this.weapons);
    if (gainedCombo) this.combo = true;
    const gainedSecond =
      !this.second &&
      meetsRecipe(loadouts[this.loadoutId].second, this.weapons);
    if (gainedSecond) this.second = true;
    const signature =
      gainedCombo || gainedSecond || !!evolutions[t]?.[this.weapons[t]];
    if (signature) this.markFeedback("evolution", 0.56);
    let e = this.player;
    return (
      t === "armor" && ((e.max += 14), (e.hp = Math.min(e.max, e.hp + 24))),
      t === "drone" && (e.circle = this.weapons.drone),
      (e.fitFx = signature ? 0.95 : 0.72),
      (e.fitSignature = signature),
      (e.fitKind =
        t === "pulse"
          ? 1
          : t === "drone"
            ? 2
            : t === "nova"
              ? 3
              : t === "coil"
                ? 4
                : t === "trap"
                  ? 5
                  : 0),
      this.notify("upgradeChosen", t),
      gainedCombo &&
        this.notify("loadoutCombo", loadouts[this.loadoutId].combo),
      gainedSecond &&
        this.notify("secondCombo", loadouts[this.loadoutId].second),
      !0
    );
  }
  canReroll(previous) {
    return (
      this.rerolls > 0 &&
      loadouts[this.loadoutId].gear.some(
        (key) =>
          this.weapons[key] < upgrades[key].max && !previous.includes(key),
      )
    );
  }
  reroll(previous) {
    if (!this.rerolls) return null;
    const alternatives = loadouts[this.loadoutId].gear.filter(
      (key) => this.weapons[key] < upgrades[key].max && !previous.includes(key),
    );
    if (!alternatives.length) return null;
    this.rerolls--;
    const next = this.options(true);
    if (!next.some((key) => alternatives.includes(key)))
      next[next.length - 1] =
        alternatives[Math.floor(this.rng() * alternatives.length)];
    return next;
  }
  options(randomize = false) {
    const initial = loadouts[this.loadoutId].firstPicks?.[this.level - 2];
    if (initial && !randomize) return initial.slice();
    if (!randomize && this.level === 2)
      return this.loadoutId === "reach"
        ? ["pulse", "magnet", "speed"]
        : ["nova", "drone", "armor"];
    if (!randomize && this.level === 3)
      return this.loadoutId === "reach"
        ? ["magnet", "pulse", "armor"]
        : ["drone", "nova", "speed"];
    let t = loadouts[this.loadoutId].gear.filter(
      (key) => this.weapons[key] < upgrades[key].max,
    );
    for (let e = t.length - 1; e > 0; e--) {
      let n = Math.floor(this.rng() * (e + 1));
      [t[e], t[n]] = [t[n], t[e]];
    }
    return (
      (t.length < 3 || this.player.hp < this.player.max * 0.47) &&
        t.splice(Math.min(2, t.length), 0, "repair"),
      t.slice(0, 3)
    );
  }
  spawn(t, e = false, position = null) {
    let n = this.enemies.take();
    if (!n) return null;
    let s = this.player,
      r = 0,
      a = 0,
      o = 0,
      l = 0;
    if (position) {
      r = position.x;
      a = position.z;
    } else
      for (
        let h = 0;
        h < 8 &&
        ((o = this.rng() * TAU),
        (l = (e ? 8 : 8.6) + this.rng() * 8),
        (r = clamp(s.x + Math.cos(o) * l, 1.25, ARENA_SIZE - 1.25)),
        (a = clamp(s.z + Math.sin(o) * l, 1.25, ARENA_SIZE - 1.25)),
        !(hypot(r - s.x, a - s.z) > 8.1));
        h++
      );
    const archetype = enemies.archetypes[t];
    const radius = archetype.radius;
    if (this.delivery) a = this.delivery.safeZ(r, a, radius);

    return (
      Object.assign(n, {
        type: t,
        big: e,
        variant: 1,
        x: r,
        z: a,
        flank: (this.wavePacks >> 2) % 2 === 0 ? 1 : -1,
        r: radius,
        hp:
          (e ? this.info.boss : archetype.hp * (1 + this.map * 0.12)) *
          (this.night ? 1.16 : 1),
        speed: e ? 1.71 + this.map * 0.27 : archetype.speed + 0.1 * this.map,
        spin: 0,
        lookX: 0,
        lookZ: 0,
        hit: 0,
        flash: 0,
        knock: 0,
        impactX: 0,
        impactZ: 0,
        weak: false,
        touchWait: 0,
        lastShot: -1,
        child: !1,
        rushPhase: 0,
        rushTime: 0,
        rushRest: 0.9 + this.rng() * 2,
        rushDX: 0,
        rushDZ: 0,
      }),
      (n.max = n.hp),
      n
    );
  }
  blast(t, e, n, s = 8) {
    if (this.motion)
      for (let r = 0; r < s; r++) {
        let a = this.fxRng() * TAU,
          o = this.fxRng() * 3.3 + 1.5,
          l = this.particles.take();
        if (!l) break;
        Object.assign(l, {
          x: t,
          y: 0.35 + this.fxRng() * 0.69,
          z: e,
          vx: Math.cos(a) * o,
          vz: Math.sin(a) * o,
          l: 0.16 + this.fxRng() * 0.32,
          color: n,
        });
      }
  }
  drop(t, e, n, s) {
    let r = this.drops.take();
    if (r) {
      Object.assign(r, { x: t, z: e, kind: n, v: s, draw: 0.44 });
      return;
    }
    let a = null,
      o = 1 / 0;
    for (let l = 0; l < this.drops.count; l++) {
      let c = this.drops.at(l);
      if (c.kind !== n) continue;
      let h = c.x - t,
        u = c.z - e,
        d = h * h + u * u;
      d < o && ((a = c), (o = d));
    }
    a && (a.v += s);
  }
  kill(t, sourceX = this.player.x, sourceZ = this.player.z) {
    if (this.practice && t.alive) {
      this.blast(t.x, t.z, "#a5ffe7", 7);
      this.practice.defeatedTarget(this, t);
      this.enemies.put(t);
      return;
    }
    if (!t.alive) return;
    this.kills++;
    this.points += t.big ? 400 : 10;
    this.blast(
      t.x,
      t.z,
      t.big ? "#ffc387" : enemyHitColors[t.type],
      t.big ? 32 : 7,
    );
    this.juice.finisher(this, t, sourceX, sourceZ);
    if (t.big) {
      this.boss = null;
      this.bossCycle = null;
      this.complete = true;
      this.coins += this.rewardless ? 0 : this.info.reward[0];
      this.gems += this.rewardless ? 0 : this.info.reward[1];
      this.notify("clear");
    } else {
      this.incident?.win(this, t);
      this.drop(t.x, t.z, 0, t.type === 6 ? 7 : t.type === 1 ? 3 : 2);
      if (!this.rewardless && this.rng() < 0.37)
        this.drop(
          clamp(t.x + 0.4, 0.4, ARENA_SIZE - 0.4),
          clamp(t.z + 0.29, 0.4, ARENA_SIZE - 0.4),
          1,
          t.type === 3 ? 2 : 1,
        );
      if (this.kills % 19 === 0)
        this.drop(t.x - 0.16, t.z + 0.21, 2, 17);
    }
    if (t.type === 3 && !t.big) this.pendingSplit.push([t.x, t.z]);
    this.enemies.put(t);
  }
  damage(target, amount, sourceX = this.player.x, sourceZ = this.player.z) {
    if (!target.alive || this.complete) return;
    const exposed = target.big && this.bossCycle?.open;
    target.hp -= amount * (target.big ? (exposed ? 1.7 : 0.58) : 1);
    target.weak = !!exposed;
    target.hit = 0.125;
    this.juice.hit(this, target, amount, sourceX, sourceZ);
    if (this.elapsed >= this.hitCueAt) {
      this.hitCueAt = this.elapsed + (exposed ? 0.21 : 0.14);
      this.notify("enemyImpact", {
        kind: exposed
          ? "open"
          : target.big || target.type === 1 || target.type === 6
            ? "steel"
            : "light",
        pan: clamp((target.x - this.player.x) / 10, -0.6, 0.6),
      });
    }
    if (target.hp <= 0) this.kill(target, sourceX, sourceZ);
    else if (this.motion)
      this.blast(
        target.x,
        target.z,
        exposed
          ? "#ffeea7"
          : target.big
            ? "#ffb382"
            : enemyHitColors[target.type],
        exposed ? 5 : 2,
      );
  }
  hurt(t) {
    if (this.practice) return;
    let e = this.player;
    if (!(e.grace > 0 || this.complete)) {
      if (this.shield > 0) {
        this.shield = 0;
        e.grace = 0.34;
        this.blast(e.x, e.z, "#9fffe0", 8);
        this.juice.kick(-e.dx, -e.dz, 0.08);
        if (this.motion) this.juice.decal("ring", e.x, e.z, 1.1, "#9fffe0");
        this.markFeedback("shield", 0.48);
        this.notify("shieldBlock");
        return;
      }
      ((e.hp = Math.max(0, e.hp - t)),
        (e.grace = 0.98),
        (e.blink = 0.21),
        this.juice.kick(-e.dx, -e.dz, 0.11),
        this.blast(e.x, e.z, "#ffc595", 10));
      for (let n = 0; n < this.enemies.count; n++) {
        let s = this.enemies.at(n),
          r = s.x - e.x,
          a = s.z - e.z,
          o = hypot(r, a);
        if (!s.big && o > 0 && o < 2.05) {
          this.moveActor(
            s,
            s.x + (r / o) * (2.1 - o),
            s.z + (a / o) * (2.1 - o),
            s.r,
            0.4,
          );
        }
      }
      (this.hitsTaken++,
        this.markFeedback("hit", 0.43),
        this.notify("hurt"),
        e.hp || ((this.defeated = !0), this.notify("failed")));
    }
  }
  fire(t) {
    let e = this.player,
      n = this.weapons.pulse,
      s = Math.atan2(t.z - e.z, t.x - e.x);
    ((e.fireFx = 0.13),
      (e.fireDir = s),
      (e.recoilKick = 1),
      (e.muzzleFlash = 1),
      this.juice.kick(-Math.cos(s), -Math.sin(s), 0.025 + n * 0.012));
    for (let r of n >= 4 ? [-0.11, 0.11] : [0]) {
      let a = s + r + this.juice.spread(),
        o = this.bullets.take();
      if (!o) break;
      let l = 16 + n * 0.65;
      Object.assign(o, {
        x: e.x + Math.cos(a) * 0.65,
        z: e.z + Math.sin(a) * 0.65,
        originX: e.x,
        originZ: e.z,
        vx: Math.cos(a) * l,
        vz: Math.sin(a) * l,
        dir: -a,
        l: 0.91,
        dmg: 17 + n * 4.7,
        pierce: n >= 3 ? 1 : 0,
        rank: n,
        rapid:
          this.loadoutId === "reach" && this.second && hypot(e.vx, e.vz) > 4.4,
        r: 0.21 + (n - 1) * 0.029,
        last: -1,
      });
    }
    this.notify("fire");
  }
  markFeedback(kind, seconds) {
    this.feedback.kind = kind;
    this.feedback.until = this.elapsed + seconds;
  }
  moveActor(actor, x, z, radius, margin) {
    if (this.delivery) {
      this.delivery.move(actor, x, z, radius, margin);
    } else {
      actor.x = clamp(x, margin, ARENA_SIZE - margin);
      actor.z = clamp(z, margin, ARENA_SIZE - margin);
    }
  }
  update(t, e, n) {
    this.juice.tick(this, t);
    if (this.complete || this.defeated) return;
    ((this.elapsed += t), (this.anim += t));
    if (this.daily && this.elapsed >= DAILY_LIMIT) {
      this.elapsed = DAILY_LIMIT;
      this.defeated = true;
      this.notify("dailyTimeout");
      return;
    }
    if (this.sequence && this.elapsed >= this.sequence.limit) {
      this.elapsed = this.sequence.limit;
      this.defeated = true;
      this.notify("sequenceTimeout");
      return;
    }
    let s = this.player,
      r =
        (4.88 + this.weapons.speed * 0.73) *
        (this.boss ? 1 : (this.duty?.speedScale?.(s, this.elapsed) ?? 1)),
      a = 0.78;
    this.shield = Math.max(0, this.shield - t);
    ((s.fireFx = Math.max(0, s.fireFx - t)),
      (s.recoilKick = Math.max(0, s.recoilKick - t * 9)),
      (s.muzzleFlash = Math.max(0, s.muzzleFlash - t * 7.5)),
      (s.castKick = Math.max(0, s.castKick - t * 5)),
      (s.fitFx = Math.max(0, s.fitFx - t)),
      (s.pickupFx = Math.max(0, s.pickupFx - t)),
      (s.nova = Math.max(0, s.nova - t)),
      (s.grace = Math.max(0, s.grace - t)),
      (s.blink = Math.max(0, s.blink - t)));
    let o = 1 - Math.exp(-t * 14);
    ((s.vx += (e * r - s.vx) * o),
      (s.vz += (n * r - s.vz) * o),
      (s.lean += (e - s.lean) * o),
      hypot(e, n) > 0.1 && ((s.dx = e), (s.dz = n)));
    if (this.delivery) {
      this.delivery.updateGate(this.elapsed, s, this.enemies);
    }
    const previousZ = s.z;
    this.moveActor(s, s.x + s.vx * t, s.z + s.vz * t, a, a);
    if (this.dispatch?.state === "loaded" && this.delivery) {
      const { wall, bypass } = this.delivery.config;
      if (
        previousZ >= wall.z &&
        s.z < wall.z &&
        s.x >= bypass.left &&
        s.x <= bypass.right
      )
        this.dispatch.usedBlue = true;
    }
    this.delivery?.tick(this);
    this.duty?.update(this, t);
    this.dispatch?.tick(this, t);
    this.patrol?.tick(this, t);
    if (this.patrol && (this.complete || this.defeated)) return;
    this.incident?.tick(this, t);
    if (this.defeated) return;
    this.practice?.update(this, t);
    let l = this.practice ? 0 : clamp(this.elapsed / this.info.duration, 0, 1),
      c = Math.min(4, 1 + Math.floor(l * 3.999));
    if (
      (c !== this.wave && applyWave(this, c),
      !this.patrol && !this.rewardless && !this.cacheSpawned && l >= 0.34)
    ) {
      this.cacheSpawned = !0;
      let h = clamp(s.x + 3.7 * Math.sign(24.5 - s.x || 1), 3, ARENA_SIZE - 3),
        u = clamp(s.z + 4.9 * Math.sign(24.5 - s.z || -1), 3, ARENA_SIZE - 3);
      if (this.delivery) u = this.delivery.safeZ(h, u, 0.98);
      ((this.cache = { x: h, z: u, found: !1 }), this.notify("cacheSpawn"));
    }
    if (
      (this.cache &&
        !this.cache.found &&
        hypot(this.cache.x - s.x, this.cache.z - s.z) < 0.98 &&
        ((this.cache.found = !0),
        (this.coins += 4),
        (this.points += 30),
        this.blast(this.cache.x, this.cache.z, "#e5a4ff", 22),
        this.notify("cacheOpen")),
      this.map === 2 &&
        !this.repairBox &&
        this.elapsed >= this.info.duration - 22 &&
        this.elapsed < this.info.duration &&
        s.hp <= s.max * 0.44)
    ) {
      let h = -1 / 0,
        u = null;
      for (let d = 0; d < 12; d++) {
        let g = (d * TAU) / 12,
          x = clamp(s.x + Math.cos(g) * 3.2, 2, ARENA_SIZE - 2),
          _ = clamp(s.z + Math.sin(g) * 3.2, 2, ARENA_SIZE - 2),
          f = hypot(x - s.x, _ - s.z);
        if (f < 1.9) continue;
        let m = 6;
        for (let A = 0; A < this.enemies.count; A++) {
          let b = this.enemies.at(A);
          m = Math.min(m, hypot(b.x - x, b.z - _) - b.r);
        }
        let v = m + (0.24 * (s.dx * (x - s.x) + s.dz * (_ - s.z))) / f;
        v > h && ((h = v), (u = { x, z: _, taken: !1 }));
      }
      u && ((this.repairBox = u), this.notify("repairCache"));
    }
    if (
      (this.repairBox &&
        !this.repairBox.taken &&
        hypot(this.repairBox.x - s.x, this.repairBox.z - s.z) < 0.88 &&
        ((this.repairBox.taken = !0),
        (s.hp = Math.min(s.max, s.hp + 19)),
        this.blast(this.repairBox.x, this.repairBox.z, "#a1f7aa", 11),
        this.notify("repairDrop")),
      this.pendingSplit.length)
    ) {
      let h = 0;
      for (let u = 0; u < this.enemies.count; u++) {
        let d = this.enemies.at(u);
        hypot(d.x - s.x, d.z - s.z) < 8 && h++;
      }
      for (let [u, d] of this.pendingSplit) {
        if (h + enemies.split.extra > enemies.split.maxNearby) break;
        for (let g = 0; g < enemies.split.extra; g++) {
          let x = this.spawn(0);
          if (!x) break;
          ((x.x = clamp(u + (g ? 1 : -1) * 0.49, 0.5, ARENA_SIZE - 0.5)),
            (x.z = clamp(d + (g ? -1 : 1) * 0.26, 0.5, ARENA_SIZE - 0.5)),
            (x.r = 0.28),
            (x.child = !0),
            (x.hp = x.max = enemies.split.childHp),
            (x.speed = 2.7),
            h++);
        }
      }
      this.pendingSplit.length = 0;
    }
    if (!this.practice) spawnWavePack(this, t);
    (!this.patrol &&
      !this.practice &&
      !this.bossSpawned &&
      (this.delivery
        ? this.delivery.bossReady(this.elapsed)
        : this.duty
          ? this.duty.bossReady(this)
          : l >= 1) &&
      ((this.bossSpawned = !0),
      (this.boss = this.spawn(4, !0)),
      (this.bossCycle = new BossCycle(
        this.map,
        this.night ? nightBossPlans[this.map] : undefined,
      )),
      this.repairOnBoss > 0 &&
        (s.hp = Math.min(s.max, s.hp + this.repairOnBoss)),
      this.notify("boss")),
      this.grid.clear());
    for (let h = 0; h < this.enemies.count; h++) {
      let u = this.enemies.at(h);
      this.grid.add(u.poolSlot, u.x, u.z);
    }
    for (let h = 0; h < this.enemies.count; h++) {
      let u = this.enemies.at(h);
      u.hit = Math.max(0, u.hit - t);
      u.flash = Math.max(0, u.flash - t);
      u.knock = Math.max(0, u.knock - t);
      let d = s.x - u.x,
        g = s.z - u.z,
        x = Math.max(1e-4, hypot(d, g));
      ((u.lookX = d / x), (u.lookZ = g / x));
      let _ = d / x,
        f = g / x;
      if (this.delivery) {
        const target = this.delivery.steerTarget(u, s, u.r);
        if (target !== s) {
          const distance = Math.max(
            1e-4,
            hypot(target.x - u.x, target.z - u.z),
          );
          _ = (target.x - u.x) / distance;
          f = (target.z - u.z) / distance;
          u.lookX = _;
          u.lookZ = f;
        }
      }
      u.spin = Math.atan2(_, f);
      let m = 0,
        v = 0,
        A = 0;
      this.grid.visit(u.x, u.z, 1.35, (p) => {
        let T = this.enemies.items[p];
        if (T === u || !T.alive) return;
        let L = u.x - T.x,
          I = u.z - T.z,
          O = L * L + I * I;
        if (
          O > 0.001 &&
          O < 0.97 &&
          ((m += L * (1 - O)), (v += I * (1 - O)), ++A >= 5)
        )
          return !1;
      });
      let b = u.speed,
        w = _,
        M = f;
      if (
        u.type === 5 &&
        x > 1.7 &&
        x < 8.1 &&
        (!this.delivery || this.delivery.steerTarget(u, s, u.r) === s)
      ) {
        const angle = u.flank * Math.min(0.82, (x - 1.7) * 0.18);
        w = _ * Math.cos(angle) - f * Math.sin(angle);
        M = f * Math.cos(angle) + _ * Math.sin(angle);
        u.spin = Math.atan2(w, M);
      }
      if (u.type === 6 && this.incident?.phase !== "hunt") b = m = v = 0;
      (u.type === 2 &&
        ((u.rushRest = Math.max(0, u.rushRest - t)),
        u.rushPhase === 0 &&
          u.rushRest === 0 &&
          x > 2.2 &&
          x < 6.8 &&
          ((u.rushPhase = 1),
          (u.rushTime = enemies.burst.prep),
          (u.rushDX = _),
          (u.rushDZ = f)),
        u.rushPhase &&
          ((u.rushTime -= t),
          u.rushTime <= 0 &&
            (u.rushPhase === 1
              ? ((u.rushPhase = 2),
                (u.rushTime = enemies.burst.active),
                (u.rushDX = _),
                (u.rushDZ = f))
              : ((u.rushPhase = 0), (u.rushRest = enemies.burst.rest)))),
        u.rushPhase === 1 && (b *= 0.24),
        u.rushPhase === 2 &&
          ((b *= enemies.burst.speed), (w = u.rushDX), (M = u.rushDZ))),
        u.big && this.bossCycle?.state !== "pursuit" && (b = m = v = 0),
        this.moveActor(
          u,
          u.x + (w * b + m * 1.22) * t,
          u.z + (M * b + v * 1.22) * t,
          u.r,
          0.4,
        ),
        x < u.r + 0.5 &&
          !(u.big && this.bossCycle?.open) &&
          this.hurt(
            u.big
              ? 27
              : u.type === 6
                ? 19
                : u.type === 1
                  ? 15
                  : u.child
                    ? 6
                    : 9 + this.map * 2,
          ));
    }
    if (!this.defeated) {
      this.bossCycle?.tick(this, t);
      if (this.defeated) return;
      this.arsenal.tick(this, t, !this.duty?.silent || !!this.boss);
      if (this.complete) return;
      if (
        (!this.duty?.silent || this.boss) &&
        this.weapons.pulse > 0 &&
        ((this.fireWait -= t), this.fireWait <= 0)
      ) {
        let h = this.grid.nearest(
          this.enemies,
          s.x,
          s.z,
          this.combo && this.loadoutId === "reach"
            ? 13.8
            : this.weapons.pulse >= 3
              ? 11.9
              : 10.5,
        );
        h &&
          (this.fire(h),
          (this.fireWait =
            (0.73 - 0.082 * this.weapons.pulse) *
            (this.loadoutId === "reach" &&
            this.second &&
            hypot(s.vx, s.vz) > 4.4
              ? 0.84
              : 1)));
      }
      for (let h = this.bullets.count - 1; h >= 0; h--) {
        let u = this.bullets.at(h);
        if (
          ((u.l -= t),
          (u.x += u.vx * t),
          (u.z += u.vz * t),
          u.l <= 0 ||
            u.x < 0 ||
            u.x > ARENA_SIZE ||
            u.z < 0 ||
            u.z > ARENA_SIZE)
        ) {
          if (u.x < 0 || u.x > ARENA_SIZE || u.z < 0 || u.z > ARENA_SIZE)
            this.juice.wallHit(
              this,
              u.x,
              u.z,
              u.vx,
              u.vz,
              bulletColor(u.rank, u.rapid),
            );
          this.bullets.put(u);
          continue;
        }
        if (
          (this.grid.visit(u.x, u.z, 1.68, (d) => {
            let g = this.enemies.items[d];
            if (
              !(!g.alive || d === u.last) &&
              hypot(g.x - u.x, g.z - u.z) < u.r + g.r
            )
              return (
                (u.last = d),
                this.damage(
                  g,
                  u.dmg *
                    (this.combo &&
                    this.loadoutId === "reach" &&
                    hypot(g.x - u.originX, g.z - u.originZ) > 5.5
                      ? 1.38
                      : 1),
                  u.x - u.vx * t,
                  u.z - u.vz * t,
                ),
                u.pierce === 0 ? (this.bullets.put(u), !1) : (u.pierce--, !1)
              );
          }),
          this.complete)
        )
          return;
      }
      if (
        (!this.duty?.silent || this.boss) &&
        this.weapons.drone > 0 &&
        ((this.droneWait -= t), this.droneWait <= 0)
      ) {
        this.droneWait = 0.13;
        let h = this.weapons.drone >= 3,
          u = this.anim * (h ? 4 : 2.3),
          d = h ? 2.2 : 1.55,
          g = s.x + Math.cos(u) * d,
          x = s.z + Math.sin(u) * d,
          _ = !1;
        (this.grid.visit(g, x, 2, (f) => {
          let m = this.enemies.items[f];
          m.alive &&
            hypot(m.x - g, m.z - x) < m.r + 0.34 + 0.18 * this.weapons.drone &&
            ((_ = !0), this.damage(m, 11 + 5 * this.weapons.drone, g, x));
        }),
          _ &&
            (this.juice.spark(this, g, x, s.x - g, s.z - x, "#c7a4ff", 2, 2.4),
            this.notify("drone", Math.cos(u) * 0.51)));
      }
      if (
        (!this.duty?.silent || this.boss) &&
        this.weapons.nova > 0 &&
        ((this.novaWait -= t), this.novaWait <= 0)
      ) {
        ((this.novaWait = 5.2 - this.weapons.nova * 0.46), (s.nova = 0.4));
        let h = novaRadius(this.weapons.nova);
        s.castKick = 1;
        this.juice.kick(s.dx, s.dz, 0.11);
        if (this.motion) {
          this.juice.decal("ring", s.x, s.z, h * 0.8, "#ffc4ef");
          this.juice.spark(this, s.x, s.z, s.dx, s.dz, "#ffc4ef", 6, 4.5);
        }
        let targetsHit = 0;
        (this.grid.visit(s.x, s.z, h + 1.2, (u) => {
          let d = this.enemies.items[u];
          d.alive &&
            hypot(d.x - s.x, d.z - s.z) < d.r + h &&
            (++targetsHit, this.damage(d, 29 + this.weapons.nova * 7));
        }),
          this.notify("nova"));
        if (targetsHit && this.combo && this.loadoutId === "guard")
          this.shield = 4.8;
        if (this.second && this.loadoutId === "guard")
          this.gravityUntil = this.elapsed + 0.68;
      }
      if (!this.complete) {
        for (let h = this.drops.count - 1; h >= 0; h--) {
          let u = this.drops.at(h),
            d = s.x - u.x,
            g = s.z - u.z,
            x = hypot(d, g);
          if (
            (u.kind === 0 &&
              !this.sightedXp &&
              x < 5.8 &&
              ((this.sightedXp = !0), this.notify("xpNearby")),
            x < 0.57)
          ) {
            (u.kind === 1
              ? (this.coins += u.v)
              : u.kind === 2
                ? ((s.hp = Math.min(s.max, s.hp + u.v)),
                  this.markFeedback("repair", 0.53),
                  this.notify("repairDrop"))
                : (this.xp += u.v),
              this.drops.put(u));
            if (u.kind < 2 && this.elapsed >= this.pickupCueAt) {
              this.pickupCueAt = this.elapsed + 0.18;
              s.pickupFx = 0.19;
              s.pickupKind = u.kind;
              this.notify(u.kind === 0 ? "xpTick" : "coinTick");
            }
            continue;
          }
          const gravity = u.kind === 0 && this.gravityUntil > this.elapsed;
          let pull =
            this.combo && this.loadoutId === "reach" && u.kind === 0
              ? 7.75
              : (this.loadoutId === "guard" ? 2.45 : 1.63) +
                this.weapons.magnet * 0.87 +
                this.pickupBoost;
          if (gravity) pull = Math.max(pull, 6.7);
          if (x < pull * (this.relief ? 0.75 : 1)) {
            let _ = Math.min(
              1,
              ((8 + this.weapons.magnet * 1.3 + (gravity ? 3.4 : 0)) * t) / x,
            );
            ((u.x += d * _), (u.z += g * _));
          }
        }
        this.xp >= this.xpNeed &&
          ((this.xp -= this.xpNeed),
          this.level++,
          (this.xpNeed = 7 + Math.ceil(Math.pow(this.level - 1, 1.16) * 3.2)),
          this.notify("level"));
        for (let h = this.particles.count - 1; h >= 0; h--) {
          let u = this.particles.at(h);
          ((u.l -= t),
            (u.x += u.vx * t),
            (u.z += u.vz * t),
            (u.y += t * 0.7),
            u.l <= 0 && this.particles.put(u));
        }
      }
    }
  }
};

export { Run };
