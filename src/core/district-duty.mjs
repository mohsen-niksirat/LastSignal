import { clockDuty, towerDuty } from "../data/district-duties.mjs";

const touches = ({ x, z }, p) => Math.hypot(x - p.x, z - p.z) <= p.radius;
export class ClockDuty {
  constructor(config = clockDuty) {
    this.config = config;
    this.index = 0;
    this.progress = 0;
    this.finishedAt = null;
  }
  target() {
    return this.config.pads[this.index] ?? null;
  }
  markers() {
    return this.config.pads.map((pad, index) => ({
      ...pad,
      done: index < this.index,
      active: index === this.index,
    }));
  }
  get choice() {
    return null;
  }
  get done() {
    return this.finishedAt !== null;
  }
  ringActive(elapsed) {
    return elapsed % this.config.period < 2;
  }
  speedScale(player, elapsed) {
    return this.ringActive(elapsed) && touches(player, this.config.slowZone)
      ? 0.67
      : 1;
  }
  update(run, dt) {
    const target = this.target();
    if (this.done || !target) return;
    if (!touches(run.player, target)) {
      this.progress = 0;
      return;
    }
    this.progress += dt;
    if (this.progress < this.config.hold) return;
    this.progress = 0;
    this.index++;
    run.player.hp = Math.min(run.player.max, run.player.hp + 12);
    run.markFeedback("repair", 0.5);
    run.blast(target.x, target.z, "#ffd185", 12);
    if (this.index === this.config.pads.length) this.finishedAt = run.elapsed;
    run.notify("clockChime", this.index);
  }
  bossReady(run) {
    return (
      this.done &&
      run.elapsed >=
        Math.max(this.finishedAt + this.config.releaseTime, run.info.duration)
    );
  }
}

export class TowerDuty {
  constructor(config = towerDuty) {
    this.config = config;
    this.received = false;
    this.choice = null;
    this.finishedAt = null;
    this.silent = false;
  }
  get done() {
    return this.choice !== null;
  }
  target() {
    return this.received ? null : this.config.receiver;
  }
  markers() {
    if (this.done)
      return this.config.choices
        .filter((p) => p.kind === this.choice)
        .map((p) => ({ ...p, done: true }));
    return this.received
      ? this.config.choices.map((p) => ({ ...p, active: true }))
      : [{ ...this.config.receiver, active: true }];
  }
  update(run) {
    const p = run.player;
    this.silent = touches(p, this.config.silence);
    if (this.done) return;
    if (!this.received && touches(p, this.config.receiver)) {
      this.received = true;
      run.notify("towerMessage");
    }
    if (!this.received) return;
    const marker = this.config.choices.find((m) => touches(p, m));
    if (!marker) return;
    this.choice = marker.kind;
    this.finishedAt = run.elapsed;
    if (this.choice === "broadcast") {
      if (!run.rewardless) run.coins += 8;
      for (let i = 0; i < 2; i++) run.spawn(2);
    } else {
      run.repairOnBoss = 19;
    }
    run.markFeedback("delivery", 0.66);
    run.blast(marker.x, marker.z, "#cbafff", 15);
    run.notify("towerChoice", this.choice);
  }
  bossReady(run) {
    return (
      this.done &&
      run.elapsed >= Math.max(this.finishedAt + 3, this.config.earliestBoss)
    );
  }
}
