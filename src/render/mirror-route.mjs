import { ARENA_SIZE } from "../data/districts.mjs";
import { mirrorRoute } from "../data/mirror-route.mjs";
import {
  BoxGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  OctahedronGeometry,
  RingGeometry,
} from "../vendor/three.mjs";

const colors = {
  wall: "#4d8da2",
  trim: "#a9d9df",
  closed: "#ff9779",
  shortcut: "#80eadc",
  bypass: "#87b7f4",
  parcel: "#a3fff0",
  express: "#ffc775",
  relay: "#a3fff0",
};
const { wall, shortcut, bypass } = mirrorRoute;
const blocks = [
  [0, shortcut.left],
  [shortcut.right, bypass.left],
  [bypass.right, ARENA_SIZE],
];
const midpoint = ({ left, right }) => (left + right) / 2;

export function drawMirrorCanvas(
  ctx,
  delivery,
  worldX,
  worldY,
  scale,
  boss = false,
) {
  ctx.save();
  const z = worldY(wall.z);
  for (const [from, to] of blocks) {
    const x = worldX(from),
      width = scale * (to - from);
    ctx.fillStyle = "#182f41";
    ctx.fillRect(x, z - scale * 0.64, width, scale * 1.28);
    ctx.strokeStyle = colors.wall;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, z - scale * 0.64, width, scale * 1.28);
    ctx.beginPath();
    for (let px = x + 8; px < x + width; px += 14) {
      ctx.moveTo(px - 5, z + 5);
      ctx.lineTo(px + 4, z - 5);
    }
    ctx.stroke();
  }
  for (const [lane, name] of [
    [shortcut, delivery.gateOpen ? "shortcut" : "closed"],
    [bypass, "bypass"],
  ]) {
    const x = worldX(lane.left),
      width = (lane.right - lane.left) * scale;
    const color = colors[name];
    ctx.strokeStyle = color;
    ctx.fillStyle = `${color}24`;
    ctx.fillRect(x, z - scale * 0.7, width, scale * 1.4);
    ctx.lineWidth = 3;
    ctx.beginPath();
    if (name === "closed") {
      ctx.moveTo(x, z);
      ctx.lineTo(x + width, z);
      for (let dx = 15; dx < width - 8; dx += 21) {
        ctx.moveTo(x + dx - 4, z - 5);
        ctx.lineTo(x + dx + 4, z + 5);
        ctx.moveTo(x + dx - 4, z + 5);
        ctx.lineTo(x + dx + 4, z - 5);
      }
    } else {
      for (let dx = 15; dx < width - 8; dx += 24) {
        ctx.moveTo(x + dx - 5, z + 3);
        ctx.lineTo(x + dx, z - 3);
        ctx.lineTo(x + dx + 5, z + 3);
      }
    }
    ctx.stroke();
  }
  for (const marker of boss ? [] : delivery.markers()) {
    const x = worldX(marker.x),
      z = worldY(marker.z),
      radius = marker.radius * scale;
    const color = colors[marker.kind];
    ctx.strokeStyle = color;
    ctx.fillStyle = `${color}22`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(x, z, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    if (marker.kind === "express") {
      ctx.moveTo(x, z - 10);
      ctx.lineTo(x + 8, z);
      ctx.lineTo(x, z + 10);
      ctx.lineTo(x - 8, z);
      ctx.closePath();
    } else {
      ctx.rect(x - 7, z - 7, 14, 14);
    }
    ctx.fill();
  }
  ctx.restore();
}

export function makeMirrorMeshes(scene) {
  const root = new Group();
  scene.add(root);
  const unit = new BoxGeometry(1, 1, 1);
  const body = new MeshBasicMaterial({ color: "#1f4554" });
  const trim = new MeshBasicMaterial({ color: colors.trim, toneMapped: false });
  const closed = new MeshBasicMaterial({
    color: colors.closed,
    toneMapped: false,
  });
  const green = new MeshBasicMaterial({
    color: colors.shortcut,
    toneMapped: false,
  });
  const blue = new MeshBasicMaterial({
    color: colors.bypass,
    toneMapped: false,
  });
  function block(parent, mat, x, y, z, w, h, d) {
    const mesh = new Mesh(unit, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(w, h, d);
    parent.add(mesh);
    return mesh;
  }
  for (const [from, to] of blocks) {
    const width = to - from,
      x = (from + to) / 2;
    block(root, body, x, 0.48, wall.z, width, 0.96, 0.8);
    block(root, trim, x, 1.02, wall.z, width, 0.08, 0.36);
  }
  for (const [lane, material] of [
    [shortcut, green],
    [bypass, blue],
  ]) {
    const x = midpoint(lane);
    for (const p of [lane.left, lane.right]) {
      block(root, body, p, 0.94, wall.z, 0.46, 1.88, 0.58);
      block(root, material, p, 1.89, wall.z, 0.51, 0.14, 0.63);
    }
    block(root, material, x, 0.06, wall.z, lane.right - lane.left, 0.08, 0.22);
    for (const offset of [-1.5, 0, 1.5]) {
      for (const direction of [-1, 1]) {
        const strip = block(
          root,
          material,
          x + offset + direction * 0.17,
          0.06,
          wall.z + 0.75,
          0.12,
          0.08,
          0.48,
        );
        strip.rotation.y = direction * 0.7;
      }
    }
  }
  const shut = new Group();
  root.add(shut);
  block(
    shut,
    closed,
    midpoint(shortcut),
    1.1,
    wall.z,
    shortcut.right - shortcut.left,
    0.2,
    0.19,
  );
  for (let x = shortcut.left + 0.5; x < shortcut.right; x += 0.6)
    block(shut, closed, x, 0.49, wall.z, 0.1, 0.95, 0.11);
  const markerRings = new RingGeometry(0.87, 1, 35);
  const markerShapes = new OctahedronGeometry(0.46);
  const markers = new Map();
  for (const kind of ["parcel", "express", "relay"]) {
    const node = new Group();
    root.add(node);
    markers.set(kind, node);
    const material = new MeshBasicMaterial({
      color: colors[kind],
      toneMapped: false,
    });
    const ring = new Mesh(markerRings, material);
    ring.rotation.x = -Math.PI * 0.5;
    ring.position.y = 0.09;
    node.add(ring);
    const gem = new Mesh(markerShapes, material);
    gem.position.y = 0.63;
    node.add(gem);
  }
  return {
    draw(delivery, boss = false) {
      root.visible = !!delivery;
      if (!delivery) return;
      shut.visible = !delivery.gateOpen;
      for (const node of markers.values()) node.visible = false;
      for (const marker of boss ? [] : delivery.markers()) {
        const node = markers.get(marker.kind);
        node.visible = true;
        node.position.set(marker.x, 0, marker.z);
        node.children[0].scale.setScalar(marker.radius);
      }
    },
  };
}
