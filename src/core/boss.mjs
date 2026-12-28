import { bossPlans } from "../data/bosses.mjs";

const hypot = Math.hypot;
export function inDanger(f, p) {
  const dx = p.x - f.x,
    dz = p.z - f.z;
  if (f.shape === "disc") return hypot(dx, dz) <= f.radius;
  if (f.shape === "annulus") {
    const r = hypot(dx, dz);
    return r >= f.inner && r <= f.radius;
  }
  const front = dx * f.dx + dz * f.dz;
  const side = dx * f.dz - dz * f.dx;
  if (f.shape === "lane")
    return front >= 0 && front <= f.length && Math.abs(side) <= f.width / 2;
  const r = hypot(dx, dz);
  return r <= f.radius && (r < 0.001 || front / r >= Math.cos(f.halfAngle));
}

export function createBossAttack(boss, player, plan) {
  const vectorX = player.x - boss.x,
    vectorZ = player.z - boss.z;
  const length = Math.max(0.001, hypot(vectorX, vectorZ));
  const dx = length <= 0.001 ? 1 : vectorX / length;
  return {
    ...plan,
    x: boss.x,
    z: boss.z,
    dx,
    dz: length <= 0.001 ? 0 : vectorZ / length,
  };
}

export class BossCycle {
  constructor(map, plan = bossPlans[map]) {
    this.plan = plan;
    this.state = "pursuit";
    this.remaining = Math.min(2.15, plan.wait);
    this.footprint = null;
    this.strike = 0;
  }
  get open() {
    return this.state === "recover";
  }
  get danger() {
    return this.state === "warn" || this.state === "impact"
      ? this.footprint
      : null;
  }
  tick(run, dt) {
    if (!run.boss) return;
    this.remaining -= dt;
    if (this.remaining > 0) return;
    const p = this.plan;
    switch (this.state) {
      case "pursuit":
      case "between": {
        const repeat = this.state === "between";
        this.state = "warn";
        this.remaining = repeat ? p.shortWindup : p.windup;
        this.footprint = createBossAttack(run.boss, run.player, p);
        run.notify("bossWarn", { ...p, strike: this.strike + 1 });
        break;
      }
      case "warn":
        this.state = "impact";
        this.remaining = 0.26;
        run.blast(this.footprint.x, this.footprint.z, "#ff986e", 15);
        if (inDanger(this.footprint, run.player)) run.hurt(p.damage);
        run.notify("bossStrike");
        break;
      case "impact":
        this.footprint = null;
        if (++this.strike < (p.series ?? 1)) {
          this.state = "between";
          this.remaining = p.between;
        } else {
          this.state = "recover";
          this.remaining = p.exposure;
          run.notify("bossOpen");
        }
        break;
      case "recover":
        this.state = "pursuit";
        this.remaining = Math.max(1.2, p.wait - p.exposure);
        this.strike = 0;
        break;
    }
  }
}
