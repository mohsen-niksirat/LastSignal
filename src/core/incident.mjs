import { incidents } from "../data/incidents.mjs";
import { createBossAttack, inDanger } from "./boss.mjs";
import { ARENA_SIZE } from "../data/districts.mjs";
import { clamp, hypot, TAU } from "./math.mjs";

export class Incident {
  constructor(map) {
    this.plan = incidents[map];
    this.x = this.plan.x;
    this.z = this.plan.z;
    this.state = "waiting";
    this.danger = null;
    this.phase = "hunt";
    this.enemy = null;
  }
  marker() {
    if (this.state === "ready")
      return { x: this.x, z: this.z, label: "اخلالگر · اختیاری" };
    if (this.state === "active" && this.enemy?.alive)
      return { x: this.enemy.x, z: this.enemy.z, label: this.plan.name };
    return null;
  }
  win(run, enemy) {
    if (this.state !== "active" || this.enemy !== enemy) return false;
    this.state = "won";
    this.danger = null;
    this.enemy = null;
    run.coins += 12;
    run.points += 95;
    run.player.hp = Math.min(run.player.max, run.player.hp + 20);
    run.notify("incidentWon");
    return true;
  }
  stop(run, failed = false) {
    if (!["active", "ready", "waiting"].includes(this.state)) return;
    if (this.enemy?.alive) run.enemies.put(this.enemy);
    this.enemy = null;
    this.danger = null;
    this.state = "closed";
    if (failed) run.notify("incidentClosed");
  }
  tick(run, dt) {
    const p = run.player;
    if (run.bossSpawned && this.state !== "active") return this.stop(run);
    if (this.state === "waiting" && run.elapsed >= 12) {
      this.state = "ready";
      this.expires = run.elapsed + 27;
      run.notify("incidentReady");
    }
    if (this.state === "ready") {
      if (run.elapsed >= this.expires) return this.stop(run);
      if (hypot(this.x - p.x, this.z - p.z) >= 1.15) return;
      let best;
      for (let i = 0; i < 8; i++) {
        const angle = (i * TAU) / 8;
        const x = clamp(this.x + Math.cos(angle) * 5.8, 2.2, ARENA_SIZE - 2.2);
        let z = clamp(this.z + Math.sin(angle) * 5.8, 2.2, ARENA_SIZE - 2.2);
        if (run.delivery) z = run.delivery.safeZ(x, z, 0.9);
        const distance = hypot(p.x - x, p.z - z);
        if (!best || distance > best.distance) best = { x, z, distance };
      }
      this.enemy = run.spawn(6, false, best);
      if (!this.enemy) return;
      this.enemy.variant = this.plan.variant;
      this.enemy.hp = this.enemy.max = this.plan.hp * (run.night ? 1.14 : 1);
      this.enemy.speed = this.plan.speed;
      this.state = "active";
      this.expires = run.elapsed + 27;
      this.remaining = 2.5;
      run.notify("incidentActive", this.plan);
      return;
    }
    if (this.state !== "active") return;
    if (run.elapsed >= this.expires) return this.stop(run, true);
    if (run.bossSpawned && this.phase === "hunt") return;
    this.remaining -= dt;
    if (this.remaining > 0) return;
    if (this.phase === "hunt") {
      this.phase = "warn";
      this.remaining = this.plan.windup;
      this.danger = createBossAttack(this.enemy, p, this.plan.attack);
      run.notify("incidentWarn", this.plan);
    } else if (this.phase === "warn") {
      this.phase = "impact";
      this.remaining = 0.22;
      if (inDanger(this.danger, p)) run.hurt(this.plan.attack.damage);
      run.blast(this.danger.x, this.danger.z, "#ffc593", 10);
      run.notify("incidentStrike");
    } else {
      this.phase = "hunt";
      this.remaining = this.plan.recovery;
      this.danger = null;
    }
  }
  // Shared with the boss telegraph renderer; does not replace the main boss.
  warning() {
    return this.danger && { danger: this.danger, state: this.phase };
  }
}
