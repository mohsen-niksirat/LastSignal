import { dispatches } from "../data/dispatch.mjs";

const near = (p, m) => Math.hypot(p.x - m.x, p.z - m.z) <= m.radius;
export class Dispatch {
  constructor(map) {
    this.data = dispatches[map];
    if (!this.data) throw RangeError("Unknown dispatch district");
    this.state = "pending";
    this.started = false;
    this.progress = 0;
    this.loadHits = 0;
    this.usedBlue = false;
  }
  markFor(run) {
    if (this.state !== "pending" || run.boss) return null;
    if (this.data.id === "clinic" && run.delivery.step === "relay")
      return this.data.mark;
    if (this.data.id === "witness" && run.duty.index === 1)
      return this.data.mark;
    if (this.data.id === "relay" && run.duty.received) return this.data.mark;
    return null;
  }
  deliveryGuide(run) {
    if (this.data.id !== "clinic" || this.state !== "loaded") return null;
    const { wall, bypass, relay } = run.delivery.config;
    // Stay in the lane until the courier is past the fence's collision margin.
    if (this.usedBlue && run.player.z < wall.z - wall.halfDepth - 1.05)
      return { ...relay, kind: "relay" };
    return {
      x: (bypass.left + bypass.right) * 0.5,
      z: wall.z - 2.4,
      kind: "bypass",
    };
  }
  resolve(run, success) {
    if (this.state === "complete" || this.state === "missed") return;
    this.state = success ? "complete" : "missed";
    if (success) run.coins += 6;
    run.notify(success ? "dispatchComplete" : "dispatchMissed", this.data);
  }
  tick(run, dt) {
    if (this.state === "complete" || this.state === "missed") return;
    const { data } = this;
    if (data.id === "clinic") {
      if (this.state === "loaded") {
        if (run.hitsTaken - this.loadHits >= 3) {
          this.resolve(run, false);
          return;
        }
      }
      if (run.delivery.step === "delivered") {
        this.resolve(run, this.state === "loaded" && this.usedBlue);
        return;
      }
    }
    if (data.id === "witness" && run.duty.done) {
      this.resolve(run, this.state === "loaded");
      return;
    }
    if (data.id === "relay" && run.duty.done) {
      this.resolve(
        run,
        this.state === "loaded" && run.duty.choice === "broadcast",
      );
      return;
    }
    const marker = this.markFor(run);
    if (!marker) return;
    if (!this.started) {
      this.started = true;
      run.notify("dispatchReady", data);
    }
    if (!near(run.player, marker)) {
      this.progress = 0;
      return;
    }
    this.progress += dt;
    if (this.progress < (data.hold ?? 0)) return;
    this.state = "loaded";
    this.loadHits = run.hitsTaken;
    if (data.id === "clinic")
      run.player.hp = Math.min(run.player.max, run.player.hp + 15);
    if (data.id === "witness") run.spawnWait = Math.max(run.spawnWait, 3.8);
    if (data.id === "relay") {
      run.spawn(2);
      run.spawn(2);
    }
    run.markFeedback("delivery", 0.6);
    run.notify("dispatchLoaded", data);
  }
}
