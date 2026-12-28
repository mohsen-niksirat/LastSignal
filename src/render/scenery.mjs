import { decor } from '../data/decor.mjs';
import { makeDecorMeshes, paintDecor } from './decor.mjs';
import { streetSets } from "../data/scenery.mjs";
import {
  BoxGeometry,
  Group,
  InstancedMesh,
  Object3D,
  MeshBasicMaterial,
  MeshStandardMaterial,
} from "../vendor/three.mjs";

export function paintScenery(ctx, run, X, Y, scale, width, height) {
  const set = streetSets[run.map];
  ctx.save();
  for (const [x, z] of set.lamps) {
    const a = X(x),
      b = Y(z),
      radius = scale * 3;
    const glow = ctx.createRadialGradient(a, b, 0, a, b, radius);
    glow.addColorStop(0, set.glass + "51");
    glow.addColorStop(0.42, set.glass + "1c");
    glow.addColorStop(1, set.glass + "00");
    ctx.fillStyle = glow;
    ctx.fillRect(a - radius, b - radius, radius * 2, radius * 2);
    ctx.fillStyle = set.glass + "aa";
    ctx.fillRect(a - 2, b - 2, 4, 4);
  }
  for (const prop of set.props) {
    const x = X(prop.x),
      z = Y(prop.z),
      r = prop.r * scale;
    ctx.strokeStyle = set.glass + "86";
    ctx.fillStyle = set.grout + "c7";
    ctx.lineWidth = 1.5;
    if (prop.kind === "shop") {
      const w = r * 1.57,
        h = r * 0.58;
      ctx.fillRect(x - w * 0.5, z - h * 0.5, w, h);
      ctx.strokeRect(x - w * 0.5, z - h * 0.5, w, h);
      for (let i = -2; i <= 2; i++) {
        ctx.fillStyle = i % 2 ? set.sky : set.glass + "77";
        ctx.fillRect(
          x + i * w * 0.2 - w * 0.09,
          z - h * 0.74,
          w * 0.18,
          h * 0.25,
        );
      }
    } else {
      ctx.fillRect(x - r * 0.78, z - r * 0.24, r * 1.56, r * 0.48);
      ctx.strokeRect(x - r * 0.78, z - r * 0.24, r * 1.56, r * 0.48);
      ctx.fillStyle = set.glass + "88";
      ctx.beginPath();
      ctx.moveTo(x + r * 0.6, z);
      ctx.lineTo(x + r * 0.43, z - r * 0.12);
      ctx.lineTo(x + r * 0.43, z + r * 0.12);
      ctx.closePath();
      ctx.fill();
    }
    ctx.font = `bold ${Math.max(10, scale * 0.51)}px sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = set.glass + "df";
    ctx.fillText(prop.label, x, z, r * 1.0);
  }
  paintDecor(ctx, run.map, X, Y, scale, width, height);
  ctx.restore();
}

export function makeSceneryMeshes(scene) {
  const box = new BoxGeometry(1, 1, 1);
  const addDecor = makeDecorMeshes();
  const roots = streetSets.map((set, map) => {
    const group = new Group();
    scene.add(group);
    const body = new MeshStandardMaterial({ color: set.grout, roughness: 0.9 });
    const roof = new MeshStandardMaterial({ color: set.sky, roughness: 0.65 });
    const light = new MeshBasicMaterial({
      color: set.glass,
      toneMapped: false,
    });
    const strip = new MeshBasicMaterial({
      color: set.glass,
      transparent: true,
      opacity: 0.4,
      depthWrite: false,
      toneMapped: false,
    });
    const perMaterial = new Map();
    function block(mat, x, y, z, w, h, d) {
      const items = perMaterial.get(mat) ?? [];
      items.push([x, y, z, w, h, d]);
      perMaterial.set(mat, items);
    }
    for (const prop of set.props) {
      const { x, z, r } = prop;
      // Keep surface-only models on the drivable pavement. Tall silhouettes are
      // placed on the district's existing perimeter, not in the collision path.
      if (prop.kind === "shop") {
        block(body, x, 0.09, z, r * 1.57, 0.17, r * 0.58);
        for (let i = -2; i <= 2; i++)
          block(
            i % 2 ? roof : strip,
            x + i * r * 0.29,
            0.19,
            z - r * 0.31,
            r * 0.27,
            0.05,
            r * 0.15,
          );
        block(strip, x, 0.19, z + r * 0.18, r * 1.52, 0.03, 0.07);
      } else {
        block(roof, x, 0.09, z, r * 1.57, 0.17, r * 0.46);
        block(strip, x, 0.18, z, r * 1.5, 0.03, 0.08);
      }
    }
    for (const [i, [x, z]] of set.lamps.entries()) {
      block(light, x, 0.1, z, 0.14, 0.05, 0.14);
      const sx = i % 2 ? 1.06 : 48.0;
      block(body, sx, 1.0, z, 0.32, 2.0, 0.29);
      block(light, sx, 2.01, z, 0.44, 0.14, 0.34);
    }
    if (map === 0) {
      for (const x of [15, 33])
        for (let z = 18; z <= 33; z += 4) {
          block(body, x, 0.086, z, 2.0, 0.14, 1.17);
          block(roof, x, 0.15, z, 0.16, 0.038, 1.25);
          for (let offset of [-0.61, 0.32])
            block(strip, x + offset, 0.174, z, 0.31, 0.03, 0.93);
        }
    } else if (map === 1) {
      for (const { x, y, z } of decor[map])
        block(body, x, y * 0.5, z, 2.88, y, 1.16);
    } else {
      for (const [x, z] of [
        [18.6, 22],
        [31.4, 21],
        [17.4, 28],
        [30.7, 26],
      ]) {
        block(body, x, 0.07, z, 1.85, 0.13, 1.27);
        block(roof, x, 0.14, z, 1.7, 0.08, 0.9);
        for (let i = 0; i < 4; i++)
          block(strip, x - 0.6 + i * 0.4, 0.2, z, 0.1, 0.03, 0.76);
      }
    }
    for (const { x, y, z, roof: footprint } of decor[map]) {
      if (!footprint) continue;
      const [w, d] = footprint;
      block(body, x, y * 0.46, z, w * 0.93, y * 0.92, d * 0.91);
      block(roof, x, y * 0.96, z, w, y * 0.08, d);
    }
    addDecor(group, map);
    const perimeterX = map === 1 ? 43 : 4;
    const perimeterZ = map === 2 ? 1.5 : 46.5;
    for (let i = 0; i < 5; i++) {
      const x = perimeterX + (i - 2) * 1.8,
        h = 1.45 + (i % 3) * 0.55;
      block(body, x, h * 0.5, perimeterZ, 1.62, h, 0.8);
      block(roof, x, h, perimeterZ, 1.71, 0.14, 1);
      block(light, x, h * 0.59, perimeterZ + 0.47, 1.04, 0.09, 0.08);
    }
    const transform = new Object3D();
    for (const [material, items] of perMaterial) {
      const meshes = new InstancedMesh(box, material, items.length);
      for (const [i, [x, y, z, w, h, d]] of items.entries()) {
        transform.position.set(x, y, z);
        transform.scale.set(w, h, d);
        transform.updateMatrix();
        meshes.setMatrixAt(i, transform.matrix);
      }
      meshes.instanceMatrix.needsUpdate = true;
      group.add(meshes);
    }
    return group;
  });
  return {
    draw(map) {
      roots.forEach((g, i) => (g.visible = map === i));
    },
  };
}
