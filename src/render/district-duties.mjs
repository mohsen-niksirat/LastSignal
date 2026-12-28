import { ClockDuty } from "../core/district-duty.mjs";
import { clockDuty, towerDuty } from "../data/district-duties.mjs";
import {
  BoxGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  DoubleSide,
  RingGeometry,
} from "../vendor/three.mjs";

const palette = {
  gold: "#ffc981",
  quiet: "#a5f5e3",
  broadcast: "#f0a9f7",
  violet: "#b59afa",
  white: "#ffedcb",
};
const colorFor = (marker) =>
  marker.kind === "quiet"
    ? palette.quiet
    : marker.kind === "broadcast"
      ? palette.broadcast
      : marker.kind === "chime"
        ? palette.gold
        : palette.violet;

export function drawDistrictCanvas(ctx, run, X, Y, scale) {
  const duty = run.duty;
  if (!duty || run.boss) return;
  ctx.save();
  if (duty instanceof ClockDuty) {
    const zone = duty.config.slowZone,
      x = X(zone.x),
      z = Y(zone.z),
      r = zone.radius * scale;
    const active = duty.ringActive(run.elapsed);
    ctx.lineWidth = active ? 4 : 2;
    ctx.strokeStyle = active ? "#ffd584" : "#b28069";
    ctx.fillStyle = active ? "#d9994b2e" : "#793d4926";
    ctx.beginPath();
    ctx.arc(x, z, r, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    const angle = run.motion
      ? (run.elapsed * 2 * Math.PI) / duty.config.period - Math.PI / 2
      : -Math.PI / 2;
    for (let i = 0; i < 12; i++) {
      const theta = (i * Math.PI) / 6,
        inner = i % 3 ? 0.92 : 0.84;
      ctx.beginPath();
      ctx.moveTo(
        x + r * inner * Math.cos(theta),
        z + r * inner * Math.sin(theta),
      );
      ctx.lineTo(x + r * Math.cos(theta), z + r * Math.sin(theta));
      ctx.stroke();
    }
    ctx.lineWidth = 3;
    ctx.strokeStyle = "#fab97288";
    ctx.beginPath();
    ctx.moveTo(x, z);
    ctx.lineTo(x + r * 0.83 * Math.cos(angle), z + r * 0.83 * Math.sin(angle));
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x, z);
    ctx.lineTo(
      x + r * 0.5 * Math.cos(angle / 4 - 0.7),
      z + r * 0.5 * Math.sin(angle / 4 - 0.7),
    );
    ctx.stroke();
    ctx.fillStyle = "#ffbb6f";
    ctx.fillRect(x - 4, z - 4, 8, 8);
  } else {
    const zone = duty.config.silence,
      x = X(zone.x),
      z = Y(zone.z),
      r = zone.radius * scale;
    ctx.lineWidth = 2;
    ctx.fillStyle = "#100923b2";
    ctx.strokeStyle = "#a98be4";
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(x, z, r, 0, 2 * Math.PI);
    ctx.fill();
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "#9b7eca";
    for (const offset of [-0.65, 0.65])
      ctx.fillRect(X(zone.x + offset) - 2, Y(zone.z) - 15, 4, 30);
    ctx.fillRect(X(zone.x) - 11, Y(zone.z) - 12, 22, 3);
    ctx.strokeStyle = "#a98be4a5";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x - r * 0.61, z + r * 0.61);
    ctx.lineTo(x + r * 0.61, z - r * 0.61);
    ctx.stroke();
  }
  for (const mark of duty.markers()) {
    const x = X(mark.x),
      z = Y(mark.z),
      r = mark.radius * scale;
    const color = colorFor(mark);
    ctx.globalAlpha = mark.done ? 0.5 : mark.active ? 1 : 0.45;
    ctx.strokeStyle = color;
    ctx.fillStyle = color + "25";
    ctx.lineWidth = 2.7;
    ctx.beginPath();
    ctx.arc(x, z, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (mark.active && duty.progress) {
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(
        x,
        z,
        r,
        -Math.PI / 2,
        -Math.PI / 2 + (Math.PI * 2 * duty.progress) / duty.config.hold,
      );
      ctx.stroke();
    }
    ctx.fillStyle = color;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "bold 14px sans-serif";
    ctx.fillText(mark.done ? "✓" : mark.label, x, z);
  }
  ctx.restore();
}

export function makeDistrictDutyMeshes(scene) {
  const clock = new Group(),
    tower = new Group();
  scene.add(clock, tower);
  const mat = (color, extra = {}) =>
    new MeshBasicMaterial({ color, toneMapped: false, ...extra });
  const box = new BoxGeometry(1, 1, 1),
    cone = new ConeGeometry(0.9, 2.2, 5),
    post = new CylinderGeometry(0.09, 0.18, 1, 6);
  const gold = mat("#ffd28c"),
    bronze = mat("#64404c"),
    lavender = mat("#ba9cff"),
    towerDark = mat("#251a43");
  function mesh(parent, geometry, material, x, y, z, w = 1, h = 1, d = 1) {
    const obj = new Mesh(geometry, material);
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    parent.add(obj);
    return obj;
  }
  function ring(parent, mark, material, width = 0.96) {
    const node = mesh(
      parent,
      new RingGeometry(mark.radius * width, mark.radius, 50),
      material,
      mark.x,
      0.084,
      mark.z,
    );
    node.rotation.x = -Math.PI / 2;
    return node;
  }
  const zone = clockDuty.slowZone;
  const rim = ring(clock, zone, mat("#b37f67", { side: DoubleSide }), 0.98);
  const fill = mesh(
    clock,
    new CylinderGeometry(zone.radius, zone.radius, 0.02, 56),
    mat("#af5945", { transparent: true, opacity: 0.15, depthWrite: false }),
    zone.x,
    0.012,
    zone.z,
  );
  const hand = new Group();
  clock.add(hand);
  hand.position.set(zone.x, 0.08, zone.z);
  mesh(
    hand,
    box,
    bronze,
    0,
    0.02,
    -zone.radius * 0.39,
    0.14,
    0.04,
    zone.radius * 0.78,
  );
  mesh(
    hand,
    box,
    gold,
    0,
    0.048,
    -zone.radius * 0.36,
    0.07,
    0.035,
    zone.radius * 0.69,
  );
  for (let k = 0; k < 12; k++) {
    const theta = (k * Math.PI) / 6;
    const node = mesh(
      clock,
      box,
      gold,
      zone.x + zone.radius * 0.91 * Math.cos(theta),
      0.055,
      zone.z + zone.radius * 0.91 * Math.sin(theta),
      0.12,
      0.07,
      k % 3 ? 0.54 : 1,
    );
    node.rotation.y = -theta + Math.PI / 2;
  }
  for (const [x, z] of [
    [19.7, 21],
    [28.4, 18],
    [24.5, 10.8],
  ]) {
    mesh(clock, box, bronze, x, 0.8, z, 1.15, 1.6, 0.7);
    mesh(clock, cone, gold, x, 1.65, z, 0.39, 0.31, 0.39);
  }
  const nullZone = towerDuty.silence;
  ring(tower, nullZone, lavender, 0.97);
  mesh(
    tower,
    new CylinderGeometry(
      nullZone.radius * 0.98,
      nullZone.radius * 0.98,
      0.024,
      46,
    ),
    mat("#4e3568", { transparent: true, opacity: 0.37, depthWrite: false }),
    nullZone.x,
    0.014,
    nullZone.z,
  );
  for (const [x, z, height] of [
    [21.3, 15, 3.5],
    [27.7, 15, 3.5],
    [24.5, 9.6, 4.7],
  ]) {
    mesh(tower, post, towerDark, x, height * 0.5, z, 2.7, height, 2.7);
    mesh(tower, cone, lavender, x, height, z, 0.56, 0.46, 0.56);
    for (const a of [-0.6, 0.6])
      mesh(tower, box, lavender, x + a, height - 0.8, z, 0.68, 0.06, 0.24);
  }
  const marks = new Map();
  for (const [parent, list] of [
    [clock, clockDuty.pads],
    [tower, [towerDuty.receiver, ...towerDuty.choices]],
  ]) {
    for (const marker of list) {
      const group = new Group();
      parent.add(group);
      const color = colorFor(marker),
        material = mat(color, { transparent: true });
      ring(group, marker, material, 0.92);
      const model = mesh(
        group,
        cone,
        material,
        marker.x,
        0.41,
        marker.z,
        0.36,
        0.36,
        0.36,
      );
      marks.set(marker.label, { group, material, model });
    }
  }
  return {
    draw(run, menu) {
      const duty = run.duty;
      clock.visible = !!duty && run.map === 1 && !menu && !run.boss;
      tower.visible = !!duty && run.map === 2 && !menu && !run.boss;
      if (!duty || menu || run.boss) return;
      for (const item of marks.values()) item.group.visible = false;
      for (const m of duty.markers()) {
        const item = marks.get(m.label);
        item.group.visible = true;
        item.material.opacity = m.done ? 0.5 : m.active ? 1 : 0.45;
        item.model.scale.y =
          m.active && duty.progress
            ? 0.36 + (0.3 * duty.progress) / duty.config.hold
            : 0.36;
      }
      if (clock.visible) {
        const active = duty.ringActive(run.elapsed);
        rim.material.color.set(active ? "#ffd584" : "#b37f67");
        fill.material.opacity = active ? 0.32 : 0.12;
        hand.rotation.y = run.motion
          ? (-run.elapsed * 2 * Math.PI) / duty.config.period
          : 0;
      }
    },
  };
}
