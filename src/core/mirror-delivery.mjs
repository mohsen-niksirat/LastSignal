import { ARENA_SIZE } from "../data/districts.mjs";
import { mirrorRoute } from "../data/mirror-route.mjs";
import { clamp } from "./math.mjs";

const inside = (x, lane, radius) =>
  x >= lane.left + radius && x <= lane.right - radius;
const center = (lane) => (lane.left + lane.right) / 2;
const touches = (point, marker) =>
  Math.hypot(point.x - marker.x, point.z - marker.z) <= marker.radius;

// This collision fence is deliberately transparent to pulses and drones.
// Sliding along it preserves one-thumb movement; no extra action is required.
export class MirrorDelivery {
  constructor(config = mirrorRoute) {
    this.config = config;
    this.step = "parcel";
    this.express = "available";
    this.deadline = 0;
    this.gateOpen = true;
    this.gateHeld = false;
    this.gateIn = config.gateCycle.openFor;
    this.deliveredAt = null;
  }

  updateGate(elapsed, player, pool) {
    const { wall, shortcut, gateCycle } = this.config;
    const phase = elapsed % gateCycle.period;
    const scheduledOpen = phase < gateCycle.openFor;
    const inGate = (x, z, r) =>
      Math.abs(z - wall.z) < wall.halfDepth + r && inside(x, shortcut, r);
    let someoneInGate = false;
    if (!scheduledOpen && this.gateOpen) {
      someoneInGate = inGate(player.x, player.z, 0.78);
      for (let i = 0; !someoneInGate && i < pool.count; i++) {
        const { x, z, r } = pool.at(i);
        someoneInGate = inGate(x, z, r);
      }
    }
    this.gateOpen = scheduledOpen || someoneInGate;
    this.gateHeld = !scheduledOpen && someoneInGate;
    this.gateIn = scheduledOpen
      ? gateCycle.openFor - phase
      : gateCycle.period - phase;
  }

  blockedAt(x, z, radius) {
    const { wall, shortcut, bypass } = this.config;
    return (
      Math.abs(z - wall.z) < wall.halfDepth + radius - 1e-6 &&
      !inside(x, bypass, radius) &&
      !(this.gateOpen && inside(x, shortcut, radius))
    );
  }

  safeZ(x, z, radius) {
    const { wall, bypass } = this.config;
    if (
      Math.abs(z - wall.z) >= wall.halfDepth + radius ||
      inside(x, bypass, radius)
    )
      return z;
    return wall.z + (z < wall.z ? -1 : 1) * (wall.halfDepth + radius + 0.15);
  }

  move(actor, nextX, nextZ, radius, margin = radius) {
    const { wall } = this.config;
    nextX = clamp(nextX, margin, ARENA_SIZE - margin);
    nextZ = clamp(nextZ, margin, ARENA_SIZE - margin);
    // Axis-separated sliding and swept plane check prevent crossing a fence in a dash.
    if (!this.blockedAt(nextX, actor.z, radius)) actor.x = nextX;
    const crosses = (actor.z - wall.z) * (nextZ - wall.z) < 0;
    if (
      this.blockedAt(actor.x, nextZ, radius) ||
      (crosses && this.blockedAt(actor.x, wall.z, radius))
    ) {
      actor.z =
        wall.z + (actor.z < wall.z ? -1 : 1) * (wall.halfDepth + radius);
    } else {
      actor.z = nextZ;
    }
  }

  laneTo(from, to) {
    const { bypass, shortcut, wall } = this.config;
    const score = (lane) =>
      Math.hypot(center(lane) - from.x, wall.z - from.z) +
      Math.hypot(center(lane) - to.x, wall.z - to.z);
    return this.gateOpen && score(shortcut) < score(bypass) ? shortcut : bypass;
  }

  // Enemy pathfinding only needs to route around one fence. It targets just past
  // the selected gap, then follows the player again once it crosses.
  steerTarget(from, to, radius) {
    const { wall } = this.config;
    const side = to.z < wall.z ? -1 : 1;
    if ((from.z - wall.z) * side >= wall.halfDepth + radius + 0.35) return to;
    if (
      (from.z - wall.z) * side > 0 &&
      !this.blockedAt(from.x, wall.z, radius)
    ) {
      return { x: from.x, z: wall.z + side * (wall.halfDepth + radius + 0.9) };
    }
    return {
      x: center(this.laneTo(from, to)),
      z: wall.z + side * (wall.halfDepth + radius + 0.9),
    };
  }

  nextMarker(player) {
    if (this.step === "parcel")
      return { ...this.config.parcel, kind: "parcel" };
    if (this.step === "delivered") return null;
    const { wall, relay } = this.config;
    if (player.z < wall.z - wall.halfDepth - 0.9)
      return { ...relay, kind: "relay" };
    const lane = this.laneTo(player, relay);
    return {
      x: center(lane),
      z: wall.z - wall.halfDepth - 1.2,
      kind: lane === this.config.shortcut ? "shortcut" : "bypass",
    };
  }

  markers() {
    if (this.step === "parcel")
      return [{ ...this.config.parcel, kind: "parcel" }];
    if (this.step === "delivered") return [];
    const markers = [{ ...this.config.relay, kind: "relay" }];
    if (this.express === "available")
      markers.push({ ...this.config.express, kind: "express" });
    return markers;
  }

  tick(run) {
    const { parcel, express, relay } = this.config;
    const { elapsed, player } = run;
    if (this.step === "parcel" && touches(player, parcel)) {
      this.step = "relay";
      run.notify("parcelReady");
    }
    if (this.step !== "relay") return;
    if (this.express === "available" && touches(player, express)) {
      this.express = "active";
      this.deadline = elapsed + express.timeLimit;
      run.notify("expressStarted");
      run.spawn(2); // The live relay lights up and attracts a fast pursuer.
    }
    if (this.express === "active" && elapsed > this.deadline) {
      this.express = "missed";
      run.notify("expressMissed");
    }
    if (!touches(player, relay)) return;
    this.step = "delivered";
    this.deliveredAt = elapsed;
    if (this.express === "active") {
      this.express = "done";
      if (!run.rewardless) run.coins += express.coins;
      player.hp = Math.min(player.max, player.hp + express.repair);
    }
    run.blast(relay.x, relay.z, "#92ffdd", 18);
    run.markFeedback?.("delivery", 0.72);
    run.notify("parcelDelivered", this.express === "done");
  }

  bossReady(elapsed) {
    // Give the ordinary delivery confirmation some breathing room if delivery was very late.
    return (
      this.deliveredAt !== null &&
      elapsed >= Math.max(this.config.earliestBoss, this.deliveredAt + 3)
    );
  }
}
