import { ARENA_SIZE } from "../data/districts.mjs";
import { clamp, hypot } from "./math.mjs";

export const MAX_MINES = 5;
export const MAX_ARCS = 4;
export const ARC_LIFE = 0.17;
export const MINE_LIFE = 0.3;

export class Arsenal {
  constructor() {
    this.mines = [];
    this.arcs = [];
    this.bursts = [];
    this.coilWait = 0.22;
    this.mineWait = 0.18;
  }
  pop(run, mine, rank) {
    const index = this.mines.indexOf(mine);
    if (index === -1) return;
    this.mines.splice(index, 1);
    const radius = 1.65 + rank * 0.27;
    if (this.bursts.length >= MAX_MINES) this.bursts.shift();
    this.bursts.push({ x: mine.x, z: mine.z, radius, life: MINE_LIFE });
    let hit = false;
    run.grid.visit(mine.x, mine.z, radius + 1.2, (id) => {
      const enemy = run.enemies.items[id];
      if (
        !run.complete &&
        enemy.alive &&
        hypot(enemy.x - mine.x, enemy.z - mine.z) < radius + enemy.r
      ) {
        hit = true;
        run.damage(enemy, 46 + 9 * rank, mine.x, mine.z);
      }
    });
    if (
      hit &&
      run.second &&
      !run.complete &&
      run.player.hp < run.player.max &&
      run.elapsed >= run.recycleAt
    ) {
      run.recycleAt = run.elapsed + 4.5;
      run.player.hp = Math.min(run.player.max, run.player.hp + 7);
      run.markFeedback("repair", 0.36);
      run.notify("mineRestore");
    }
    run.blast(mine.x, mine.z, "#ffb773", 10);
    run.juice?.explosion(run, mine.x, mine.z, radius, "#ffb773");
    run.notify("mineBlast");
  }
  strike(run, rank, trapRank) {
    const { player, combo, enemies, grid } = run;
    this.arcs.length = 0;
    const hit = [];
    let x = player.x,
      z = player.z;
    for (let hop = 0; hop < Math.min(3, rank) + Number(combo); hop++) {
      const range = hop ? 4.35 : 7.2 + rank * 0.69;
      let target,
        distance = range;
      if (
        hop === 0 &&
        run.bossCycle?.open &&
        run.boss?.alive &&
        hypot(run.boss.x - x, run.boss.z - z) < range
      ) {
        target = run.boss;
      } else {
        grid.visit(x, z, range, (id) => {
          const candidate = enemies.items[id];
          if (!candidate.alive || hit.includes(id)) return;
          const d = hypot(candidate.x - x, candidate.z - z);
          if (d < distance) {
            distance = d;
            target = candidate;
          }
        });
      }
      if (!target || run.complete) break;
      this.arcs.push({ x, z, toX: target.x, toZ: target.z, life: ARC_LIFE });
      hit.push(target.poolSlot);
      run.damage(target, (24 + 5 * rank) * (hop ? 0.69 : 1), x, z);
      x = target.x;
      z = target.z;
      if (combo && !run.complete) {
        const near = this.mines.find(
          (mine) => mine.age > 0.3 && hypot(mine.x - x, mine.z - z) < 2.65,
        );
        if (near) this.pop(run, near, trapRank);
      }
    }
    if (hit.length) {
      run.juice?.cast(run, player.x, player.z, "#b7faff");
      run.notify("coilArc");
    }
    return hit.length > 0;
  }
  tick(run, dt, allowed) {
    const { player: p, weapons } = run;
    for (const list of [this.arcs, this.bursts]) {
      for (let i = list.length - 1; i >= 0; i--)
        if ((list[i].life -= dt) <= 0) list.splice(i, 1);
    }
    if (!weapons.coil || !weapons.trap) return;
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const mine = this.mines[i];
      mine.age += dt;
      if (mine.age > 8.2) this.mines.splice(i, 1);
      else if (
        allowed &&
        mine.age > 0.32 &&
        run.grid.nearest(run.enemies, mine.x, mine.z, 1.35)
      ) {
        this.pop(run, mine, weapons.trap);
        if (run.complete) return;
      }
    }
    if (!allowed) return;
    if ((this.mineWait -= dt) <= 0 && hypot(p.vx, p.vz) > 1.25) {
      this.mineWait = 1.72 - 0.22 * weapons.trap;
      const x = clamp(p.x - p.dx * 0.82, 0.55, ARENA_SIZE - 0.55);
      let z = clamp(p.z - p.dz * 0.82, 0.55, ARENA_SIZE - 0.55);
      if (run.delivery) z = run.delivery.safeZ(x, z, 0.6);
      if (this.mines.length >= MAX_MINES) this.mines.shift();
      this.mines.push({ x, z, age: 0 });
    }
    this.coilWait = Math.max(0, this.coilWait - dt);
    if (!this.coilWait && this.strike(run, weapons.coil, weapons.trap))
      this.coilWait = 0.92 - weapons.coil * 0.09;
  }
}
