import { bakedDecor } from './decor-baked.mjs';

// Scenic data only. Never consumed by simulation, collision, or HUD pin projection.
export const decor = [
  [
    { mesh: 'antenna', x: 19.5, z: 27.25, y: 0.78, scale: [1.26, 1.68, 1.26], angle: 0.2, roof: [1.75, 1.2] },
    { mesh: 'antenna', x: 29.8, z: 17.7, y: 0.78, scale: [1.26, 1.44, 1.26], angle: -0.45, roof: [1.65, 1.15] },
  ],
  [
    { mesh: 'awning', x: 19.3, z: 23.5, y: 0.13, scale: [2.7, 1.18, 2.5], angle: -0.14 },
    { mesh: 'awning', x: 29.9, z: 29.0, y: 0.13, scale: [2.7, 1.18, 2.5], angle: 0.16 },
    { mesh: 'awning', x: 20.7, z: 29.1, y: 0.13, scale: [2.7, 1.18, 2.5], angle: -0.18 },
    { mesh: 'awning', x: 31.2, z: 32.1, y: 0.13, scale: [2.7, 1.18, 2.5], angle: 0.17 },
  ],
  [
    { mesh: 'dish', x: 29.1, z: 10.85, y: 0, scale: [2.7, 2.6, 2.7], angle: 2.35 },
  ],
];

export const decorPalette = {
  antenna: ['#799faa', '#486580'],
  awning: ['#c07760', '#57475a'],
  dish: ['#67647d', '#37354e', '#92919f', '#817a94', '#ba877e'],
};

const decoded = {};
export function getDecorMesh(name) {
  if (decoded[name]) return decoded[name];
  const bytes = Uint8Array.from(atob(bakedDecor[name]), (char) => char.charCodeAt(0));
  const data = new DataView(bytes.buffer);
  const count = data.getUint16(0, true);
  const positions = new Float32Array(count * 3);
  const swatches = new Uint8Array(count);
  let offset = 2;
  for (let i = 0; i < count; i++, offset += 7) {
    for (let j = 0; j < 3; j++) positions[i * 3 + j] = data.getInt16(offset + j * 2, true) / 4096;
    swatches[i] = data.getUint8(offset + 6);
  }
  const narrow = count <= 256, stride = narrow ? 1 : 2;
  const indices = new Uint16Array((bytes.length - offset) / stride);
  for (let i = 0; i < indices.length; i++, offset += stride) {
    indices[i] = narrow ? data.getUint8(offset) : data.getUint16(offset, true);
  }
  return decoded[name] = { positions, swatches, indices };
}
