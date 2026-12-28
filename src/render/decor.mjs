import { decor, decorPalette, getDecorMesh } from '../data/decor.mjs';
import { BufferAttribute, BufferGeometry, Color, InstancedMesh, MeshStandardMaterial, Object3D } from '../vendor/three.mjs';

// One static instanced batch per visible district, one shared palette material, no textures.
export function makeDecorMeshes() {
  const geometries = new Map();
  const material = new MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.96 });
  const transform = new Object3D();
  return (group, map) => {
    const byMesh = new Map();
    for (const item of decor[map]) {
      if (!byMesh.has(item.mesh)) byMesh.set(item.mesh, []);
      byMesh.get(item.mesh).push(item);
    }
    for (const [name, items] of byMesh) {
      if (!geometries.has(name)) {
        const { positions, indices, swatches } = getDecorMesh(name);
        const palette = decorPalette[name].map((hex) => new Color(hex));
        const rgb = new Float32Array(swatches.length * 3);
        swatches.forEach((swatch, i) => palette[swatch].toArray(rgb, i * 3));
        const geometry = new BufferGeometry();
        geometry.setAttribute('position', new BufferAttribute(positions, 3));
        geometry.setAttribute('color', new BufferAttribute(rgb, 3));
        geometry.setIndex(new BufferAttribute(indices, 1));
        geometries.set(name, geometry);
      }
      const batch = new InstancedMesh(geometries.get(name), material, items.length);
      for (const [i, { x, y, z, angle, scale }] of items.entries()) {
        transform.position.set(x, y, z);
        transform.rotation.y = angle;
        transform.scale.fromArray(scale);
        transform.updateMatrix();
        batch.setMatrixAt(i, transform.matrix);
      }
      batch.instanceMatrix.needsUpdate = true;
      group.add(batch);
    }
  };
}

// Rasterize a small angled sprite from the same geometry once per placement.
// Static sprites keep the Canvas2D fallback independent of WebGL, with one blit per prop.
const sprites = new WeakMap();
const pixelsPerUnit = 46;
function bakeSprite(item) {
  const { positions, swatches, indices } = getDecorMesh(item.mesh);
  const [sx, sy, sz] = item.scale;
  const sin = Math.sin(item.angle), cos = Math.cos(item.angle);
  const vertices = [];
  for (let i = 0; i < swatches.length; i++) {
    const x = positions[3 * i] * sx, y = positions[3 * i + 1] * sy;
    const z = positions[3 * i + 2] * sz;
    const u = x * cos + z * sin, w = z * cos - x * sin;
    vertices.push([u, w * 0.47 - (y + item.y) * 0.91, w * 0.91 + y * 0.47, y, w]);
  }
  const x0 = Math.floor(Math.min(...vertices.map((v) => v[0])) * pixelsPerUnit) - 2;
  const y0 = Math.floor(Math.min(...vertices.map((v) => v[1])) * pixelsPerUnit) - 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(Math.max(...vertices.map((v) => v[0])) * pixelsPerUnit) - x0 + 2;
  canvas.height = Math.ceil(Math.max(...vertices.map((v) => v[1])) * pixelsPerUnit) - y0 + 2;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(pixelsPerUnit, 0, 0, pixelsPerUnit, -x0, -y0);
  const colors = decorPalette[item.mesh].map((hex) => hex.slice(1).match(/../g).map((part) => parseInt(part, 16)));
  const triangles = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = vertices[indices[i]], b = vertices[indices[i + 1]], c = vertices[indices[i + 2]];
    const ex = b[0] - a[0], ey = b[3] - a[3], ez = b[4] - a[4];
    const fx = c[0] - a[0], fy = c[3] - a[3], fz = c[4] - a[4];
    const nx = ey * fz - ez * fy, ny = ez * fx - ex * fz, nz = ex * fy - ey * fx;
    if (ny * 0.47 + nz * 0.91 <= 0) continue;
    const strength = 0.69 + 0.37 * Math.max(0, (-nx * 0.27 + ny * 0.76 + nz * 0.59) / Math.hypot(nx, ny, nz));
    const color = `rgb(${colors[swatches[indices[i]]].map((value) => Math.round(value * strength)).join(',')})`;
    triangles.push({ a, b, c, color, depth: a[2] + b[2] + c[2] });
  }
  triangles.sort((a, b) => a.depth - b.depth);
  ctx.lineWidth = 0.48 / pixelsPerUnit;
  ctx.lineJoin = 'round';
  for (const { a, b, c, color } of triangles) {
    ctx.beginPath();
    ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c[0], c[1]);
    ctx.closePath();
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.fill(); ctx.stroke();
  }
  const sprite = { canvas, x0: x0 / pixelsPerUnit, y0: y0 / pixelsPerUnit };
  sprites.set(item, sprite);
  return sprite;
}

export function paintDecor(ctx, map, X, Y, scale, width, height) {
  for (const item of decor[map]) {
    const x = X(item.x), z = Y(item.z), pad = scale * 4;
    if (x < -pad || x > width + pad || z < -pad || z > height + pad) continue;
    if (item.roof) {
      const w = item.roof[0] * scale, d = item.roof[1] * scale;
      const top = z - (item.y * 0.91) * scale;
      ctx.fillStyle = '#101a27';
      ctx.fillRect(x - w * 0.5, top - d * 0.25, w, z - top + d * 0.34);
      ctx.fillStyle = '#29505a';
      ctx.fillRect(x - w * 0.5, top - d * 0.32, w, d * 0.64);
      ctx.fillStyle = '#3f6670';
      ctx.fillRect(x - w * 0.5, top - d * 0.32, w, 0.06 * scale);
    } else if (item.mesh === 'awning') {
      ctx.fillStyle = '#362f40';
      ctx.fillRect(x - scale * 1.44, z - scale * 0.34, scale * 2.88, scale * 0.68);
    }
    const { canvas, x0, y0 } = sprites.get(item) ?? bakeSprite(item);
    const ratio = scale / pixelsPerUnit;
    ctx.drawImage(canvas, x + x0 * scale, z + y0 * scale, canvas.width * ratio, canvas.height * ratio);
  }
}
