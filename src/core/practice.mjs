import { ARENA_SIZE } from "../data/districts.mjs";
import { clamp, hypot } from "./math.mjs";

// The practice lane uses the same steering, targeting, pickups and choices as
// the campaign, but it cannot advance the campaign or earn rewards.
export class Practice {
  constructor() {
    this.stage = "move";
    this.point = { x: 29.5, z: 24.5, label: "به حلقه برس" };
    this.target = null;
  }
  marker() {
    if (this.stage === "move") return this.point;
    if (this.stage === "fire" && this.target?.alive)
      return { x: this.target.x, z: this.target.z, label: "هدف تمرینی" };
    if (this.stage === "pickup") return { ...this.point, label: "نشان تجربه" };
    return null;
  }
  update(run) {
    if (this.stage !== "move") return;
    const { x, z } = run.player;
    if (hypot(x - this.point.x, z - this.point.z) > 0.85) return;
    const direction = x < ARENA_SIZE - 8 ? 1 : -1;
    const target = run.spawn(0, false, {
      x: clamp(x + direction * 5.6, 2, ARENA_SIZE - 2),
      z,
    });
    if (!target) return;
    target.speed = 0;
    target.hp = target.max = 44;
    this.target = target;
    this.stage = "fire";
    run.notify("practiceFire");
  }
  defeatedTarget(run, target) {
    if (this.stage !== "fire" || target !== this.target) return;
    this.point = { x: target.x, z: target.z };
    this.stage = "pickup";
    this.target = null;
    run.drop(target.x, target.z, 0, run.xpNeed);
    run.notify("practicePickup");
  }
  upgraded() {
    this.stage = "complete";
  }
}
