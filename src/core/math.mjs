const clamp = (i, t, e) => Math.max(t, Math.min(e, i));

const seededRandom = (i) => () =>
  (i = (Math.imul(i, 1664525) + 1013904223) >>> 0) / 4294967296;

const PI = Math.PI;

const TAU = PI * 2;

const hypot = Math.hypot;

export { TAU, clamp, hypot, seededRandom };
