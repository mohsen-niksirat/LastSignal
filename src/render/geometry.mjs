import {
  BoxGeometry,
  BufferGeometry,
  ConeGeometry,
  CylinderGeometry,
  Group,
  IcosahedronGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  OctahedronGeometry,
  TorusGeometry,
  BufferAttribute,
  FloatType,
} from "../vendor/three.mjs";

function mergeGeometries(i, t = !1) {
  let e = i[0].index !== null,
    n = new Set(Object.keys(i[0].attributes)),
    s = new Set(Object.keys(i[0].morphAttributes)),
    r = {},
    a = {},
    o = i[0].morphTargetsRelative,
    l = new BufferGeometry();
  l.morphTargetsRelative = o;
  let c = 0;
  for (let h = 0; h < i.length; ++h) {
    let u = i[h],
      d = 0,
      g = 0;
    if (e !== (u.index !== null))
      return (
        console.error(
          "THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " +
            h +
            ". All geometries must have compatible attributes; make sure index attribute exists among all geometries, or in none of them.",
        ),
        null
      );
    for (let x in u.attributes) {
      if (!n.has(x))
        return (
          console.error(
            "THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " +
              h +
              '. All geometries must have compatible attributes; make sure "' +
              x +
              '" attribute exists among all geometries, or in none of them.',
          ),
          null
        );
      (r[x] === void 0 && (r[x] = []), r[x].push(u.attributes[x]), d++);
    }
    if (d !== n.size)
      return (
        console.error(
          "THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " +
            h +
            ". Make sure all geometries have the same number of attributes.",
        ),
        null
      );
    if (o !== u.morphTargetsRelative)
      return (
        console.error(
          "THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " +
            h +
            ". .morphTargetsRelative must be consistent throughout all geometries.",
        ),
        null
      );
    for (let x in u.morphAttributes) {
      if (!s.has(x))
        return (
          console.error(
            "THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " +
              h +
              ".  .morphAttributes must be consistent throughout all geometries.",
          ),
          null
        );
      if (u.morphAttributes[x].length !== i[0].morphAttributes[x].length)
        return (
          console.error(
            "THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " +
              h +
              '. All geometries must have the same number of morph targets for the "' +
              x +
              '" morph attribute.',
          ),
          null
        );
      (a[x] === void 0 && (a[x] = []), a[x].push(u.morphAttributes[x]), g++);
    }
    if (g !== s.size)
      return (
        console.error(
          "THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " +
            h +
            ". Make sure all geometries have the same number of morph attributes.",
        ),
        null
      );
    if (t) {
      let x;
      if (e) x = u.index.count;
      else if (u.attributes.position !== void 0)
        x = u.attributes.position.count;
      else
        return (
          console.error(
            "THREE.BufferGeometryUtils: .mergeGeometries() failed with geometry at index " +
              h +
              ". The geometry must have either an index or a position attribute",
          ),
          null
        );
      (l.addGroup(c, x, h), (c += x));
    }
  }
  if (e) {
    let h = 0,
      u = [];
    for (let d = 0; d < i.length; ++d) {
      let g = i[d].index;
      for (let x = 0; x < g.count; ++x) u.push(g.getX(x) + h);
      h += i[d].attributes.position.count;
    }
    l.setIndex(u);
  }
  for (let h in r) {
    let u = mergeAttributeBuffers(r[h]);
    if (!u)
      return (
        console.error(
          "THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the " +
            h +
            " attribute.",
        ),
        null
      );
    l.setAttribute(h, u);
  }
  for (let h in a) {
    let u = a[h][0].length;
    if (u !== 0) {
      ((l.morphAttributes = l.morphAttributes || {}),
        (l.morphAttributes[h] = []));
      for (let d = 0; d < u; ++d) {
        let g = [];
        for (let _ = 0; _ < a[h].length; ++_) g.push(a[h][_][d]);
        let x = mergeAttributeBuffers(g);
        if (!x)
          return (
            console.error(
              "THREE.BufferGeometryUtils: .mergeGeometries() failed while trying to merge the " +
                h +
                " morphAttribute.",
            ),
            null
          );
        l.morphAttributes[h].push(x);
      }
    }
  }
  return l;
}

function mergeAttributeBuffers(i) {
  let t,
    e,
    n,
    s = -1,
    r = 0;
  for (let c = 0; c < i.length; ++c) {
    let h = i[c];
    if ((t === void 0 && (t = h.array.constructor), t !== h.array.constructor))
      return (
        console.error(
          "THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.array must be of consistent array types across matching attributes.",
        ),
        null
      );
    if ((e === void 0 && (e = h.itemSize), e !== h.itemSize))
      return (
        console.error(
          "THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.itemSize must be consistent across matching attributes.",
        ),
        null
      );
    if ((n === void 0 && (n = h.normalized), n !== h.normalized))
      return (
        console.error(
          "THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.normalized must be consistent across matching attributes.",
        ),
        null
      );
    let u = h.isInterleavedBufferAttribute ? FloatType : h.gpuType;
    if ((s === -1 && (s = u), s !== u))
      return (
        console.error(
          "THREE.BufferGeometryUtils: .mergeAttributes() failed. BufferAttribute.gpuType must be consistent across matching attributes.",
        ),
        null
      );
    r += h.count * e;
  }
  let a = new t(r),
    o = new BufferAttribute(a, e, n),
    l = 0;
  for (let c = 0; c < i.length; ++c) {
    let h = i[c];
    if (h.isInterleavedBufferAttribute) {
      let u = l / e;
      for (let d = 0, g = h.count; d < g; d++)
        for (let x = 0; x < e; x++) {
          let _ = h.getComponent(d, x);
          o.setComponent(d + u, x, _);
        }
    } else a.set(h.array, l);
    l += h.count * e;
  }
  return (s !== void 0 && (o.gpuType = s), o);
}

const q_ = new Float64Array(1);

const oS = new Int32Array(q_.buffer);

const rl = Math.PI;

const $e = new BoxGeometry(1, 1, 1);

const nl = new ConeGeometry(0.44, 0.91, 6);

const Y_ = new IcosahedronGeometry(0.67, 0);

const il = new OctahedronGeometry(0.69, 0);

const hd = new TorusGeometry(1, 0.095, 6, 25);

const Z_ = new TorusGeometry(0.92, 0.075, 5, 10, rl * 0.445);

const Hs = (i) =>
  new MeshStandardMaterial({ color: i, metalness: 0.27, roughness: 0.49 });

const Gr = (i) => new MeshBasicMaterial({ color: i, toneMapped: !1 });

function addModelPart(i, t, e, n, s, r, a, o, l) {
  let c = new Mesh(t, e);
  return (c.position.set(n, s, r), c.scale.set(a, o, l), i.add(c), c);
}

function batchPartsByMaterial(i, t = []) {
  let e = new Set(t),
    n = new Map();
  for (let s of [...i.children]) {
    if (!s.isMesh || e.has(s)) continue;
    s.updateMatrix();
    let r = s.geometry.index ? s.geometry.toNonIndexed() : s.geometry.clone();
    (r.applyMatrix4(s.matrix),
      n.has(s.material) || n.set(s.material, []),
      n.get(s.material).push(r),
      i.remove(s));
  }
  for (let [s, r] of n) {
    let a = mergeGeometries(r);
    (r.forEach((o) => o.dispose()), a && i.add(new Mesh(a, s)));
  }
}

function makeDistrictSet(i) {
  let t = Array.from({ length: 3 }, () => new Group());
  t.forEach((U) => {
    ((U.visible = !1), i.add(U));
  });
  let e = Hs("#5197bc"),
    n = Gr("#bfeaff"),
    s = Gr("#58a5d6"),
    r = Hs("#202a40"),
    a = t[0],
    o = addModelPart(a, il, e, 0, 1.54, 0, 1.67, 2.2, 0.99);
  (addModelPart(a, $e, r, 0, 1.61, 0.6, 0.14, 1.66, 0.15),
    addModelPart(a, $e, n, 0, 1.92, 0.7, 0.48, 0.1, 0.12));
  let l = [-1, 1].map((U) => {
      let q = addModelPart(a, il, n, U * 1.08, 1.29, 0.04, 0.6, 1.02, 0.31);
      return ((q.rotation.z = U * 0.32), q);
    }),
    c = [];
  for (let U = 0; U < 3; U++) {
    let q = addModelPart(a, Z_, s, 0, 2.49, -0.06, 1, 0.85, 0.9);
    ((q.rotation.z = U * 1.58 + 0.25), c.push(q));
  }
  for (let U of [-1, 1]) {
    let q = addModelPart(a, $e, s, U * 0.84, 1.58, 0.24, 0.09, 1.45, 0.09);
    q.rotation.z = U * 0.48;
    let k = addModelPart(a, $e, r, U * 0.76, 0.35, 0.03, 0.42, 0.39, 0.94);
    k.rotation.y = U * 0.23;
    let j = addModelPart(a, il, e, U * 0.62, 2.72, -0.03, 0.37, 0.77, 0.33);
    j.rotation.z = U * 0.52;
  }
  let h = addModelPart(a, $e, n, 0, 2.06, 0.55, 0.1, 0.68, 0.09);
  h.rotation.z = 0.5;
  let u = t[1],
    d = Hs("#d7a858"),
    g = Hs("#584059"),
    x = Gr("#ffca76"),
    _ = Gr("#ff7569"),
    f = addModelPart(u, $e, g, 0, 0.72, 0, 2.39, 1.31, 1.13),
    m = addModelPart(u, hd, x, 0, 1.63, 0.53, 0.88, 0.88, 0.75),
    v = addModelPart(u, nl, d, 0, 2.6, -0.13, 0.53, 0.83, 0.58);
  v.rotation.z = 0.23;
  let A = new Group();
  (A.position.set(0, 1.63, 0.66),
    u.add(A),
    addModelPart(A, $e, _, 0, 0.34, 0, 0.085, 0.68, 0.09),
    addModelPart(A, $e, x, 0.27, 0, 0, 0.54, 0.106, 0.1));
  for (let U of [-1, 1])
    addModelPart(u, $e, d, U * 1.1, 0.42, 0.04, 0.36, 0.7, 1.35);
  let b = addModelPart(u, $e, d, 0, 1.46, 0.51, 1.82, 0.22, 0.87);
  b.rotation.x = -0.38;
  let w = addModelPart(u, $e, d, 0, 2.08, -0.22, 0.91, 0.21, 0.85);
  w.rotation.x = -0.42;
  for (let U of [-1, 1]) {
    addModelPart(u, $e, g, U * 0.99, 0.23, 0.04, 0.66, 0.43, 1.63);
    for (let q of [-0.6, 0, 0.6])
      addModelPart(u, $e, d, U * 1.21, 0.39, q, 0.28, 0.21, 0.21);
  }
  let M = addModelPart(u, $e, _, 0, 2.31, 0.32, 0.66, 0.085, 0.12);
  M.rotation.x = -0.3;
  let p = t[2],
    T = Hs("#9873df"),
    L = Gr("#adff80"),
    I = Hs("#493462"),
    O = addModelPart(p, Y_, T, 0, 1.68, 0, 1.49, 1.01, 1.33);
  (addModelPart(p, $e, L, 0, 1.67, 0.68, 0.47, 0.15, 0.18),
    addModelPart(p, nl, L, 0, 2.96, 0, 0.35, 0.73, 0.35));
  let D = addModelPart(p, nl, T, 0, 2.53, 0, 0.59, 0.73, 0.59);
  D.rotation.z = rl;
  let R = [];
  for (let U = 0; U < 3; U++) {
    let q = (U * rl * 2) / 3,
      k = Math.sin(q),
      j = Math.cos(q),
      lt = addModelPart(p, nl, I, k * 0.65, 0.71, j * 0.65, 0.5, 1.54, 0.76);
    (lt.rotation.set(k * 0.39, q, j * 0.46), (lt.rotation.z += rl), R.push(lt));
  }
  let F = [];
  for (let U of [0, 1, 2]) {
    let q = 0.83 + U * 0.35,
      k = addModelPart(p, $e, L, 0, q, 1.04, 0.27 - U * 0.05, 0.094, 0.07);
    F.push(k);
  }
  for (let U of [-1, 1]) {
    let q = addModelPart(p, $e, T, U * 0.47, 2.14, -0.06, 0.1, 1.06, 0.12);
    q.rotation.z = U * 0.4;
    let k = addModelPart(p, il, L, U * 0.81, 2.55, -0.07, 0.34, 0.31, 0.25);
    k.rotation.z = U * 0.5;
  }
  let z = addModelPart(p, hd, T, 0, 2.72, 0.04, 0.69, 0.69, 0.51);
  ((z.rotation.x = 1.1),
    batchPartsByMaterial(a, [o, ...l, ...c]),
    batchPartsByMaterial(u, [f, m]),
    batchPartsByMaterial(A),
    batchPartsByMaterial(p, [O, ...R, ...F]));
  function Y(U, q, k) {
    let j = k.bossCycle?.state === "warn",
      lt = k.anim,
      gt = k.motion;
    if ((t.forEach((K, ut) => (K.visible = !!(q && ut === U))), !q)) return;
    let Ut = t[U];
    if (
      (Ut.position.set(q.x, 0, q.z),
      (Ut.rotation.y =
        (U === 0 ? 0.32 : 0) +
        (gt ? Math.sin(lt * (U === 2 ? 1.8 : 0.8)) * 0.24 : 0)),
      U === 0)
    ) {
      let K = j
        ? Math.max(
            0,
            Math.min(1, 1 - k.bossCycle.remaining / k.bossCycle.plan.windup),
          )
        : 0;
      ((o.scale.x = 1.67 + K * 0.11),
        (l[0].position.x = -1.08 + K * 0.25),
        (l[1].position.x = 1.08 - K * 0.25),
        c.forEach((ut, vt) => {
          ut.rotation.z = vt * 1.58 + 0.25 + (gt ? lt * 0.34 : 0);
        }));
    }
    (U === 1 &&
      ((A.rotation.z = -(gt ? lt * (j ? 3.4 : 0.65) : 0.9)),
      m.scale.setScalar(j ? 1 : 0.88),
      (f.scale.y = j ? 0.94 : 1.31)),
      U === 2 &&
        ((O.scale.y = j ? 0.75 : 1.01),
        F.forEach((K, ut) => (K.visible = ut < 3 - (k.bossCycle?.strike ?? 0))),
        R.forEach((K, ut) => {
          ((K.scale.y = j ? 1.89 : 1.54), (K.position.y = j ? 0.61 : 0.71));
        })));
  }
  return { draw: Y };
}

const Zt = new BoxGeometry();

const Wc = new OctahedronGeometry(0.66);

const Xc = new IcosahedronGeometry(0.65, 1);

const K_ = new IcosahedronGeometry(0.65, 0);

const gd = new CylinderGeometry(0.55, 0.55, 1, 12);

const Q_ = new ConeGeometry(0.7, 1, 5);

function geometryBuilder() {
  let i = [],
    t = new Object3D();
  function e(n, s, r, a, o, l, c, h, u = 0, d = 0, g = 0) {
    (t.position.set(r, a, o),
      t.scale.set(l, c, h),
      t.rotation.set(u, d, g),
      t.updateMatrix());
    let x = n.index ? n.toNonIndexed() : n.clone(),
      _ = new Color(s),
      f = new Float32Array(x.attributes.position.count * 3);
    x.applyMatrix4(t.matrix);
    for (let m = 0; m < f.length; m += 3)
      ((f[m] = _.r), (f[m + 1] = _.g), (f[m + 2] = _.b));
    (x.setAttribute("color", new BufferAttribute(f, 3)), i.push(x));
  }
  return {
    part: e,
    finish() {
      let n = mergeGeometries(i);
      return (i.forEach((s) => s.dispose()), n);
    },
  };
}

const j_ = [
  "#db4c59",
  "#ed9b45",
  "#9b7af5",
  "#db67ac",
  "#4bb5ac",
  "#5b9bc5",
  "#b67a37",
  "#8a66c1",
];

const _d = [
  "#ffafb1",
  "#ffe1a5",
  "#dcd2ff",
  "#ffb8e1",
  "#c5fff3",
  "#c5efff",
  "#ffd994",
  "#f0c9ff",
];

function enemyModel(i, t = !1) {
  let { part: e, finish: n } = geometryBuilder(),
    s = j_[i],
    r = "#222b43",
    a = [
      "#f17875",
      "#ffe1a1",
      "#cbb4ff",
      "#f593bd",
      "#9dfdeb",
      "#c3fbff",
      "#ffd88a",
      "#f4c4ff",
    ][i],
    o = "#111726";
  if (i === 0) {
    (e(Wc, s, 0, 0.6, 0.02, 1.1, 0.74, 1.19),
      e(Zt, r, 0, 0.57, 0.48, 0.52, 0.3, 0.28),
      t || e(Zt, a, 0, 1.01, -0.06, 0.24, 0.058, 0.51));
    for (let c of [-1, 1])
      (e(Zt, r, c * 0.48, 0.45, -0.03, 0.27, 0.23, 0.56, 0, c * 0.58),
        e(Zt, s, c * 0.65, 0.27, 0.22, 0.17, 0.17, 0.72, 0, -c * 0.37),
        t || e(Zt, a, c * 0.7, 0.2, 0.51, 0.18, 0.11, 0.21));
  } else if (i === 1) {
    for (let c of [-1, 1])
      (e(Zt, o, c * 0.54, 0.23, 0, 0.38, 0.38, 1.4),
        e(Zt, s, c * 0.59, 0.47, 0, 0.32, 0.18, 1.3),
        t || e(Zt, a, c * 0.59, 0.5, 0.5, 0.31, 0.19, 0.25));
    (e(Zt, r, 0, 0.54, 0, 0.82, 0.44, 1.03),
      e(Zt, s, 0, 0.91, 0.37, 1.1, 0.59, 0.26, -0.26),
      t ||
        (e(Zt, r, 0, 0.94, 0.53, 0.77, 0.24, 0.09),
        e(Zt, a, 0, 0.78, -0.25, 0.54, 0.11, 0.45)));
  } else if (i === 2) {
    (e(Q_, s, 0, 0.59, 0.11, 0.78, 1.65, 0.58, Math.PI / 2),
      t || e(Wc, a, 0, 0.78, 0.06, 0.37, 0.28, 0.63));
    for (let c of [-1, 1])
      (e(Zt, s, c * 0.43, 0.57, -0.24, 0.2, 0.17, 1.04, 0, c * -0.51),
        t ||
          (e(Zt, a, c * 0.63, 0.49, -0.46, 0.15, 0.14, 0.49, 0, c * -0.39),
          e(Zt, r, c * 0.22, 0.44, -0.54, 0.18, 0.16, 0.49)));
  } else if (i === 4) {
    e(Wc, s, 0, 0.52, 0.12, 0.61, 0.46, 1.23);
    e(Zt, a, 0, 0.79, 0.06, 0.16, 0.09, 0.88);
    for (const c of [-1, 1]) {
      e(Zt, s, c * 0.47, 0.34, -0.06, 0.22, 0.18, 0.94, 0, c * 0.56);
      e(Zt, r, c * 0.77, 0.31, -0.27, 0.39, 0.24, 0.42, 0, c * 0.55);
      if (!t) e(Zt, a, c * 0.81, 0.41, -0.31, 0.19, 0.08, 0.16);
    }
  } else if (i === 5) {
    e(Q_, s, 0, 0.75, 0.08, 1.1, 1.44, 0.83, Math.PI / 2);
    for (const c of [-1, 1]) {
      e(Zt, r, c * 0.54, 0.45, -0.13, 0.22, 0.27, 1.02, 0, c * 0.69);
      e(Zt, a, c * 0.63, 0.56, -0.18, 0.17, 0.08, 0.8, 0, c * 0.69);
    }
    e(Zt, a, 0, 0.85, 0.65, 0.32, 0.13, 0.11);
  } else if (i === 7) {
    e(Wc, s, 0, 0.63, 0.07, 1.32, 0.7, 1.17);
    for (const c of [-1, 1]) {
      e(Zt, r, c * 0.71, 0.48, 0.15, 0.45, 0.25, 1.11, 0, c * 0.64);
      e(Zt, s, c * 0.67, 0.62, 0.28, 0.35, 0.21, 0.82, 0, c * 0.64);
      e(Zt, a, c * 0.79, 0.66, 0.37, 0.29, 0.07, 0.55, 0, c * 0.64);
    }
    e(Zt, a, 0, 0.91, 0.28, 0.62, 0.08, 0.25);
  } else if (i === 6) {
    e(t ? K_ : Xc, s, 0, 0.72, 0, 0.97, 1.02, 0.98);
    e(Zt, r, 0, 0.81, 0.56, 0.65, 0.27, 0.17);
    e(Zt, a, 0, 1.46, 0, 0.21, 0.49, 0.23);
    for (const c of [-1, 1]) {
      e(Zt, r, c * 0.67, 0.51, 0, 0.33, 0.66, 1.37);
      e(Zt, s, c * 0.68, 0.94, 0, 0.34, 0.13, 1.29);
      e(Zt, a, c * 0.68, 0.92, 0.47, 0.27, 0.21, 0.22);
    }
  } else {
    e(Zt, r, 0, 0.32, -0.38, 1.26, 0.25, 0.39);
    for (let c of [-1, 1])
      (e(t ? K_ : Xc, s, c * 0.41, 0.61, 0.02, 0.64, 0.73, 0.98),
        e(Zt, a, c * 0.45, 0.88, -0.01, 0.19, 0.1, 0.7),
        e(Zt, r, c * 0.44, 0.55, 0.53, 0.33, 0.24, 0.18),
        t || e(Zt, s, c * 0.64, 0.42, -0.3, 0.28, 0.19, 0.77, 0, c * 0.29));
  }
  let l = n();
  if (t) {
    let c = l.attributes.color,
      h = l.attributes.normal;
    for (let u = 0; u < c.count; u++) {
      let d =
        0.67 +
        0.35 * Math.max(0, h.getY(u) * 0.8 + h.getX(u) * 0.5 - h.getZ(u) * 0.2);
      c.setXYZ(u, c.getX(u) * d, c.getY(u) * d, c.getZ(u) * d);
    }
  }
  return l;
}

function bikeModel() {
  let { part: i, finish: t } = geometryBuilder(),
    e = "#141927",
    n = "#303e59",
    s = "#ffdda1",
    r = "#283554",
    a = "#5cf4e2",
    o = "#913944";
  for (let l of [-0.87, 0.77]) {
    i(gd, e, 0, 0.43, l, 0.76, 0.35, 0.76, 0, 0, Math.PI / 2);
    for (let c of [-1, 1])
      i(gd, s, c * 0.177, 0.43, l, 0.31, 0.035, 0.31, 0, 0, Math.PI / 2);
    i(Zt, n, 0, 0.73, l, 0.34, 0.14, 0.43);
  }
  (i(Zt, n, 0, 0.63, -0.02, 0.49, 0.28, 1.21),
    i(Zt, e, 0, 0.84, 0.15, 0.49, 0.14, 0.62),
    i(Zt, a, 0, 0.81, -0.94, 0.45, 0.11, 0.12),
    i(Zt, "#ff655e", 0, 0.71, 0.99, 0.41, 0.09, 0.09));
  for (let l of [-1, 1])
    (i(Zt, s, l * 0.2, 0.65, -0.68, 0.065, 0.61, 0.09, 0.19),
      i(Zt, n, l * 0.18, 1.12, -0.2, 0.16, 0.17, 0.57, 0.63, 0, l * 0.15),
      i(Zt, e, l * 0.18, 0.8, 0.12, 0.19, 0.19, 0.5),
      i(Zt, o, l * 0.32, 0.76, 0.58, 0.28, 0.36, 0.49),
      i(Zt, s, l * 0.33, 0.951, 0.59, 0.27, 0.025, 0.46));
  return (
    i(Xc, s, 0, 1.45, -0.3, 0.59, 0.64, 0.65),
    i(Zt, r, 0, 1.46, -0.55, 0.43, 0.15, 0.14),
    i(Zt, a, 0, 1.48, -0.628, 0.32, 0.063, 0.018),
    i(Zt, e, 0, 1.62, -0.24, 0.096, 0.06, 0.44),
    i(Zt, s, 0, 0.99, 0.49, 0.53, 0.52, 0.57),
    i(Zt, o, 0, 1.26, 0.48, 0.58, 0.093, 0.61),
    i(Zt, o, 0, 1, 0.793, 0.12, 0.41, 0.028, 0, 0, 0.48),
    i(Zt, n, 0.22, 1.4, 0.6, 0.036, 0.36, 0.037, 0, 0, -0.14),
    i(Zt, a, 0.24, 1.58, 0.6, 0.06, 0.07, 0.06),
    i(Zt, "#fa7d58", -0.12, 1.24, -0.04, 0.17, 0.14, 0.42, 0.37),
    i(Zt, "#ffa066", -0.27, 1.18, 0.21, 0.17, 0.055, 0.55, 0.15, -0.53),
    t()
  );
}

function coatModel() {
  let { part: i, finish: t } = geometryBuilder();
  return (
    i(Wc, "#ffffff", 0, 0.86, -0.53, 0.65, 0.38, 0.92),
    i(Xc, "#ffffff", 0, 1.14, -0.02, 0.58, 0.66, 0.58, 0.49),
    t()
  );
}

export {
  _d,
  bikeModel,
  coatModel,
  enemyModel,
  makeDistrictSet,
  mergeGeometries,
};
