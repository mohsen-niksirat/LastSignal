import {
  BufferGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  Float32BufferAttribute,
  DoubleSide,
} from "../vendor/three.mjs";

const circle = (x, z, r, n = 48) =>
  Array.from({ length: n }, (_, i) => [
    x + r * Math.cos((i * 2 * Math.PI) / n),
    z + r * Math.sin((i * 2 * Math.PI) / n),
  ]);
export function dangerOutline(f) {
  if (f.shape === "disc") return [circle(f.x, f.z, f.radius)];
  if (f.shape === "annulus")
    return [circle(f.x, f.z, f.radius), circle(f.x, f.z, f.inner).reverse()];
  if (f.shape === "lane") {
    const tipX = f.x + f.dx * f.length,
      tipZ = f.z + f.dz * f.length;
    const left = (f.dz * f.width) / 2,
      upper = (-f.dx * f.width) / 2;
    return [
      [
        [f.x + left, f.z + upper],
        [tipX + left, tipZ + upper],
        [tipX - left, tipZ - upper],
        [f.x - left, f.z - upper],
      ],
    ];
  }
  const dir = Math.atan2(f.dz, f.dx);
  const outer = Array.from({ length: 32 }, (_, i) => {
    const a = dir - f.halfAngle + (i * f.halfAngle * 2) / 31;
    return [f.x + f.radius * Math.cos(a), f.z + f.radius * Math.sin(a)];
  });
  return [[[f.x, f.z], ...outer]];
}
const color = (cycle) => (cycle.state === "impact" ? "#ffddd1" : "#ff8b75");
export function paintBossDanger(ctx, cycle, worldX, worldY, readable = false) {
  if (!cycle?.danger) return;
  const outlines = dangerOutline(cycle.danger);
  ctx.save();
  ctx.lineWidth = cycle.state === "impact" ? 4 : 2.5;
  ctx.strokeStyle = color(cycle);
  ctx.fillStyle = cycle.state === "impact" ? "#ff6f5c69" : "#e9604f36";
  if (cycle.state === "warn") ctx.setLineDash(readable ? [11, 5] : [8, 4]);
  if (readable) {
    ctx.strokeStyle = "#080e14";
    ctx.lineWidth = 7;
  }
  ctx.beginPath();
  for (const polygon of outlines) {
    for (const [i, [x, z]] of polygon.entries())
      i ? ctx.lineTo(worldX(x), worldY(z)) : ctx.moveTo(worldX(x), worldY(z));
    ctx.closePath();
  }
  ctx.fill("evenodd");
  ctx.stroke();
  if (readable) {
    ctx.strokeStyle = "#ffeec0";
    ctx.lineWidth = 3.2;
    ctx.stroke();
  }
  ctx.restore();
}

export function makeBossOverlay(scene) {
  const group = new Group();
  scene.add(group);
  const fill = new MeshBasicMaterial({
    color: "#fe7059",
    side: DoubleSide,
    depthWrite: false,
    transparent: true,
    opacity: 0.3,
    toneMapped: false,
  });
  const trim = new MeshBasicMaterial({
    color: "#ffb09b",
    side: DoubleSide,
    depthWrite: false,
    transparent: true,
    opacity: 0.93,
    toneMapped: false,
  });
  const area = new Mesh(new BufferGeometry(), fill),
    border = new Mesh(new BufferGeometry(), trim);
  area.frustumCulled = border.frustumCulled = false;
  area.renderOrder = 3;
  border.renderOrder = 4;
  group.add(area, border);
  let last = null;
  let lastReadable = false;
  function vertexData(shapes, readable) {
    const surface = [],
      edge = [];
    const [outer, inner] = shapes;
    const triangle = (to, a, b, c, height) =>
      to.push(a[0], height, a[1], b[0], height, b[1], c[0], height, c[1]);
    if (inner) {
      const sameOrder = inner.slice().reverse();
      for (let i = 0; i < outer.length; i++) {
        const j = (i + 1) % outer.length;
        triangle(surface, outer[i], outer[j], sameOrder[j], 0.06);
        triangle(surface, outer[i], sameOrder[j], sameOrder[i], 0.06);
      }
    } else
      for (let i = 1; i < outer.length - 1; i++)
        triangle(surface, outer[0], outer[i], outer[i + 1], 0.06);
    for (const shape of shapes)
      for (const [i, a] of shape.entries()) {
        const b = shape[(i + 1) % shape.length],
          len = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const width = readable ? 0.145 : 0.08;
        const dx = ((b[1] - a[1]) / len) * width,
          dz = ((a[0] - b[0]) / len) * width;
        const ap = [a[0] + dx, a[1] + dz],
          am = [a[0] - dx, a[1] - dz],
          bp = [b[0] + dx, b[1] + dz],
          bm = [b[0] - dx, b[1] - dz];
        triangle(edge, ap, bp, bm, 0.075);
        triangle(edge, ap, bm, am, 0.075);
      }
    area.geometry.dispose();
    border.geometry.dispose();
    area.geometry = new BufferGeometry().setAttribute(
      "position",
      new Float32BufferAttribute(surface, 3),
    );
    border.geometry = new BufferGeometry().setAttribute(
      "position",
      new Float32BufferAttribute(edge, 3),
    );
  }
  return {
    draw(cycle, readable = false) {
      const active = cycle?.danger;
      group.visible = !!active;
      if (!active) return;
      if (last !== active || lastReadable !== readable) {
        last = active;
        lastReadable = readable;
        vertexData(dangerOutline(active), readable);
      }
      fill.opacity = cycle.state === "impact" ? 0.6 : 0.29;
      trim.opacity = readable ? 1 : 0.93;
      trim.color.set(readable ? "#ffeec0" : color(cycle));
    },
  };
}
