import {
  BoxGeometry,
  Color,
  DynamicDrawUsage,
  InstancedMesh,
  MeshBasicMaterial,
  Object3D,
  RingGeometry,
} from "../vendor/three.mjs";
import { MAX_ARCS, MAX_MINES, ARC_LIFE, MINE_LIFE } from "../core/arsenal.mjs";
import { MAX_DECAL_RINGS } from "../core/combat-juice.mjs";
import { groundBaseColors, mixHex } from "./palette.mjs";

const amber = "#ffc67b";
const mint = "#b7faff";

export function segment(arc, idx) {
  return {
    x: (arc.x + arc.toX) / 2 + (arc.toZ - arc.z) * (idx % 2 ? 0.07 : -0.07),
    z: (arc.z + arc.toZ) / 2 + (arc.x - arc.toX) * (idx % 2 ? 0.07 : -0.07),
  };
}

export function fieldEffects(run, ring, line) {
  const { incident, arsenal, motion, patrol } = run;
  if (!run.readable) {
    const p = run.player;
    if (p.fitFx > 0 && p.fitSignature) {
      const phase = 1 - p.fitFx / 0.95;
      const size = motion ? 1.02 + 1.39 * phase : 1.58;
      ring(p.x, p.z, size, "#ffe9a0", 0.19);
      ring(p.x, p.z, size * 0.73, "#b9f6ff", 0.19);
    } else if (run.gravityUntil > run.elapsed) {
      ring(p.x, p.z, 1.25, "#b0e9ff", 0.14);
    } else if (motion && p.pickupFx > 0) {
      const size = 0.68 + 0.35 * (1 - p.pickupFx / 0.19);
      ring(p.x, p.z, size, p.pickupKind ? "#ffd991" : "#a9ffe7", 0.09);
    }
  }
  const practice = run.practice?.marker();
  if (practice) ring(practice.x, practice.z, 0.92, "#9affd6", 0.16);
  const relay = patrol?.marker();
  if (relay) {
    const color = patrol.extraction ? "#a8ffc3" : "#a5f0ff";
    ring(relay.x, relay.z, relay.radius, color, 0.17);
    ring(
      relay.x,
      relay.z,
      patrol.hold > 0 ? relay.radius * Math.max(0.36, patrol.hold) : 0.47,
      color,
      0.18,
    );
  }
  if (incident?.state === "ready") {
    ring(incident.x, incident.z, 1.12, incident.plan.tint, 0.13);
    ring(incident.x, incident.z, 0.47, amber, 0.14);
  }
  if (incident?.state === "active" && incident.enemy?.alive) {
    const { x, z, r } = incident.enemy;
    ring(x, z, r + 0.37, incident.plan.tint, 0.15);
  }
  for (const mine of arsenal.mines)
    ring(mine.x, mine.z, mine.age >= 0.32 ? 0.36 : 0.21, amber, 0.1);
  for (const burst of arsenal.bursts) {
    const radius =
      burst.radius * (motion ? 0.46 + (1 - burst.life / MINE_LIFE) * 0.54 : 1);
    ring(burst.x, burst.z, radius, amber, 0.12);
  }
  for (const [idx, arc] of arsenal.arcs.entries()) {
    const mid = segment(arc, idx);
    const width = motion ? 0.045 + (0.1 * arc.life) / ARC_LIFE : 0.09;
    line(arc.x, arc.z, mid.x, mid.z, width);
    line(mid.x, mid.z, arc.toX, arc.toZ, width);
  }
}

export function paintFieldEffects(ctx, run, X, Z, scale) {
  ctx.save();
  fieldEffects(
    run,
    (x, z, r, color) => {
      ctx.beginPath();
      ctx.arc(X(x), Z(z), r * scale, 0, Math.PI * 2);
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1.6, r * scale * 0.11);
      ctx.stroke();
    },
    (x, z, toX, toZ, width) => {
      ctx.beginPath();
      ctx.moveTo(X(x), Z(z));
      ctx.lineTo(X(toX), Z(toZ));
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(1.9, width * scale);
      ctx.strokeStyle = mint;
      ctx.stroke();
    },
  );
  ctx.restore();
}

export function makeFieldEffects(scene) {
  const matrix = new Object3D();
  const makeBatch = (geometry, material, count) => {
    const mesh = new InstancedMesh(geometry, material, count);
    mesh.count = 0;
    mesh.frustumCulled = false;
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    scene.add(mesh);
    return mesh;
  };
  const rings = makeBatch(
    new RingGeometry(0.81, 1, 20).rotateX(-Math.PI / 2),
    new MeshBasicMaterial({ color: "#fff", toneMapped: false }),
    2 * MAX_MINES + 5 + MAX_DECAL_RINGS,
  );
  const strips = makeBatch(
    new BoxGeometry(1, 0.05, 1),
    new MeshBasicMaterial({ color: mint, toneMapped: false }),
    MAX_ARCS * 2,
  );
  const tint = new Color();
  return (run, backdrop) => {
    rings.count = strips.count = 0;
    if (backdrop) return;
    fieldEffects(
      run,
      (x, z, r, color, y) => {
        matrix.position.set(x, y, z);
        matrix.rotation.y = 0;
        matrix.scale.set(r, 1, r);
        matrix.updateMatrix();
        rings.setColorAt(rings.count, tint.set(color));
        rings.setMatrixAt(rings.count++, matrix.matrix);
      },
      (x, z, toX, toZ, width) => {
        matrix.position.set((x + toX) / 2, 0.75, (z + toZ) / 2);
        matrix.rotation.y = -Math.atan2(toZ - z, toX - x);
        matrix.scale.set(Math.hypot(toX - x, toZ - z), 1, width);
        matrix.updateMatrix();
        strips.setMatrixAt(strips.count++, matrix.matrix);
      },
    );
    const decals = run.juice?.decals;
    if (decals && run.motion && !run.readable) {
      let added = 0;
      const base = groundBaseColors[run.map];
      for (let i = decals.count - 1; i >= 0 && added < MAX_DECAL_RINGS; i--) {
        const d = decals.at(i);
        if (d.kind !== "ring") continue;
        matrix.position.set(d.x, 0.018, d.z);
        matrix.rotation.y = 0;
        matrix.scale.set(d.r * 0.9, 1, d.r * 0.9);
        matrix.updateMatrix();
        rings.setColorAt(rings.count, tint.set(mixHex(d.color, base, 0.55)));
        rings.setMatrixAt(rings.count++, matrix.matrix);
        added++;
      }
    }
    if (rings.count)
      rings.instanceColor.needsUpdate = rings.instanceMatrix.needsUpdate = true;
    if (strips.count) strips.instanceMatrix.needsUpdate = true;
  };
}
