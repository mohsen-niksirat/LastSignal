import { skins } from "../data/garage.mjs";
import { makeFieldEffects } from "./field-effects.mjs";
import { makeDispatchMesh } from "./dispatch-mark.mjs";
import { makeSceneryMeshes } from "./scenery.mjs";
import { makeDistrictDutyMeshes } from "./district-duties.mjs";
import { makeBossOverlay } from "./boss-danger.mjs";
import { makeMirrorMeshes } from "./mirror-route.mjs";
import {
  ACESFilmicToneMapping,
  BoxGeometry,
  BufferGeometry,
  InstancedMesh,
  Vector3,
  Group,
  IcosahedronGeometry,
  Color,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  DoubleSide,
  CircleGeometry,
  Object3D,
  OctahedronGeometry,
  PerspectiveCamera,
  RingGeometry,
  TorusGeometry,
  WebGLRenderer,
  PlaneGeometry,
  DirectionalLight,
  FogExp2,
  SRGBColorSpace,
  Scene,
  Float32BufferAttribute,
  CanvasTexture,
  AdditiveBlending,
  DynamicDrawUsage,
  HemisphereLight,
} from "../vendor/three.mjs";

import { novaRadius } from "../data/upgrades.mjs";

import {
  _d,
  bikeModel,
  coatModel,
  enemyModel,
  makeDistrictSet,
  mergeGeometries,
} from "./geometry.mjs";

import { paintGround } from "./sprites.mjs";

import {
  districtGlow,
  groundBaseColors,
  groundTrimColors,
  bulletColor,
  Sd,
  renderRandom,
  mixHex,
} from "./palette.mjs";

import {
  KNOCK_TIME,
  SHAKE_TIME,
  MAX_DECALS,
  MAX_DEBRIS,
  MAX_CORPSES,
} from "../core/combat-juice.mjs";

import { makeCanvasView } from "./canvas2d.mjs";

const WORLD_SIZE = 49;

const litMaterial = (i) =>
  new MeshStandardMaterial({ color: i, roughness: 0.68, metalness: 0.17 });

const flatMaterial = (i, t = {}) => new MeshBasicMaterial({ color: i, ...t });

const Vr = new Color();

const ex = [0.63, 0.54, 0.49, 0.31, 0.53, 0.68, 0.64, 0.55];

const nx = [0.63, 1.02, 0.75, 0.7, 0.63, 1.02, 0.81, 0.92];

const ix = [0.38, 0.63, 0.24, 0.65, 0.21, 0.55, 0.47, 0.5];

const Hr = new RingGeometry(0.938, 1, 42);

const mi = new BoxGeometry(1, 1, 1);

const Md = new IcosahedronGeometry(0.6, 0);

const Wr = new OctahedronGeometry(0.36);

const sx = new TorusGeometry(0.24, 0.066, 4, 10).rotateX(-Math.PI / 2);

function repairCrossGeometry() {
  let i = mi.clone().scale(0.64, 0.13, 0.16),
    t = mi.clone().scale(0.16, 0.13, 0.64),
    e = mergeGeometries([i, t]);
  return (i.dispose(), t.dispose(), e);
}

function speedTrailGeometry() {
  let i = new BufferGeometry(),
    t = [],
    e = [],
    n = [
      [0, 0.18, 0.72],
      [0.65, 0.27, 0.5],
      [2.13, 0.53, 0.14],
      [3.25, 0.78, 0],
    ];
  function s(r, a, o) {
    (t.push(r, 0.034, a), e.push(1, 1, 1, o));
  }
  for (let r = 0; r < n.length - 1; r++) {
    let [a, o, l] = n[r],
      [c, h, u] = n[r + 1];
    (s(a, -o, 0),
      s(a, 0, l),
      s(c, -h, 0),
      s(a, 0, l),
      s(c, 0, u),
      s(c, -h, 0),
      s(a, 0, l),
      s(a, o, 0),
      s(c, 0, u),
      s(a, o, 0),
      s(c, h, 0),
      s(c, 0, u));
  }
  return (
    i.setAttribute("position", new Float32BufferAttribute(t, 3)),
    i.setAttribute("color", new Float32BufferAttribute(e, 4)),
    i
  );
}

function headingMarkGeometry() {
  let i = new BufferGeometry(),
    t = [
      0, 0, 0, 1, 0, 0, 0.18, 0.34, 0, 0, 0, 0, 0.18, -0.34, 0, 1, 0, 0, 0, 0,
      0, 0.18, 0.34, 0, -0.28, 0, 0, 0, 0, 0, -0.28, 0, 0, 0.18, -0.34, 0,
    ];
  return (i.setAttribute("position", new Float32BufferAttribute(t, 3)), i);
}

function addWorldMesh(i, t, e, n, s, r, a = 1, o = 1, l = 1) {
  let c = new Mesh(t, e);
  return (c.position.set(n, s, r), c.scale.set(a, o, l), i.add(c), c);
}

function batchWorldMeshes(i) {
  let t = new Map();
  for (let e of i.children) {
    if (!e.isMesh) continue;
    e.updateMatrix();
    let n = e.geometry.index ? e.geometry.toNonIndexed() : e.geometry.clone();
    (n.applyMatrix4(e.matrix),
      t.has(e.material) || t.set(e.material, []),
      t.get(e.material).push(n));
  }
  i.clear();
  for (let [e, n] of t) {
    let s = mergeGeometries(n);
    (n.forEach((r) => r.dispose()), s && i.add(new Mesh(s, e)));
  }
}

function makeGroundTexture(i) {
  let t = document.createElement("canvas");
  t.width = t.height = 1024;
  let e = t.getContext("2d");
  ((e.fillStyle = groundBaseColors[i]),
    e.fillRect(0, 0, 1024, 1024),
    e.translate(256, 256),
    paintGround(e, i, 512));
  let n = new CanvasTexture(t);
  return ((n.colorSpace = SRGBColorSpace), (n.anisotropy = 2), n);
}

function makeWebGLView(i, t, e) {
  let n;
  try {
    n = new WebGLRenderer({
      antialias: t !== "low",
      powerPreference: "high-performance",
    });
  } catch {
    return makeCanvasView(i);
  }
  try {
    if (!n.getContext()) return makeCanvasView(i);
  } catch {
    return makeCanvasView(i);
  }
  i.replaceChildren(n.domElement);
  let s = (P) => {
    (P.preventDefault(), e());
  };
  n.domElement.addEventListener("webglcontextlost", s);
  let r = [i.clientWidth || 1, i.clientHeight || 1],
    a =
      typeof ResizeObserver == "function"
        ? new ResizeObserver((P) => {
            let tt = P[0]?.contentRect;
            tt &&
              (r = [
                Math.max(1, Math.round(tt.width)),
                Math.max(1, Math.round(tt.height)),
              ]);
          })
        : null;
  (a?.observe(i),
    (n.toneMapping = ACESFilmicToneMapping),
    (n.toneMappingExposure = 1.16),
    (n.outputColorSpace = SRGBColorSpace));
  let o = new Scene(),
    l = new Group(),
    c = new PerspectiveCamera(40, 1, 0.1, 130),
    h = new Object3D();
  (o.add(l),
    (o.fog = new FogExp2(groundBaseColors[0], 0.023)),
    o.add(new HemisphereLight("#c5f5ff", "#52406a", 2.15)));
  let u = new DirectionalLight("#ecfff0", 2.25);
  (u.position.set(-8, 19, 12), o.add(u));
  const mirrorMeshes = makeMirrorMeshes(o);
  const dutyMeshes = makeDistrictDutyMeshes(o);
  const scenery = makeSceneryMeshes(o);
  const drawDispatch = makeDispatchMesh(o);
  let d = makeDistrictSet(o),
    g = flatMaterial("#fff", { toneMapped: !1 }),
    x = addWorldMesh(
      o,
      new PlaneGeometry(WORLD_SIZE * 2, WORLD_SIZE * 2),
      g,
      24.5,
      -0.09,
      24.5,
    );
  x.rotation.x = -Math.PI / 2;
  let _ = new Group(),
    f = new Group();
  o.add(_, f);
  let m = litMaterial("#ee6155"),
    v = flatMaterial("#acfad1"),
    A = litMaterial("#fff");
  ((A.vertexColors = !0),
    addWorldMesh(_, bikeModel(), A, 0, 0, 0),
    addWorldMesh(_, coatModel(), m, 0, 0, 0),
    _.scale.setScalar(1.32));
  let b = litMaterial("#6980bf");
  (addWorldMesh(f, Md, b, 0, 0, 0, 0.8, 0.44, 0.78),
    addWorldMesh(f, mi, v, 0, 0, -0.37, 0.38, 0.14, 0.11),
    batchWorldMeshes(f));
  let w = new Group();
  f.add(w);
  let M = flatMaterial("#c7a4ff");
  for (let P of [-1, 1]) {
    let tt = addWorldMesh(w, Wr, M, P * 0.4, 0.01, 0, 0.53, 0.24, 1.22);
    tt.rotation.y = P * 0.55;
  }
  batchWorldMeshes(w);
  let p = addWorldMesh(
    o,
    Hr,
    flatMaterial("#c1a0ff", {
      transparent: !0,
      opacity: 0.47,
      depthWrite: !1,
      side: DoubleSide,
    }),
    0,
    0.054,
    0,
    2.2,
    2.2,
    2.2,
  );
  p.rotation.x = -Math.PI / 2;
  let T = addWorldMesh(
    o,
    Hr,
    flatMaterial("#9bffd1", {
      transparent: !0,
      opacity: 0.64,
      depthWrite: !1,
      depthTest: !1,
      side: DoubleSide,
    }),
    0,
    0.045,
    0,
  );
  ((T.rotation.x = -Math.PI / 2), (T.renderOrder = 7));
  let L = addWorldMesh(
    o,
    Wr,
    flatMaterial("#adffde", { depthTest: !1, depthWrite: !1 }),
    0,
    2.22,
    0,
    0.24,
    0.19,
    0.24,
  );
  L.renderOrder = 8;
  let I = new Group();
  o.add(I);
  let O = addWorldMesh(
    I,
    Hr,
    flatMaterial("#e5afff", { side: DoubleSide, depthTest: !1 }),
    0,
    0.08,
    0,
    1.25,
    1.25,
    1.25,
  );
  O.rotation.x = -Math.PI / 2;
  let D = addWorldMesh(
    I,
    Wr,
    flatMaterial("#e7a7ff"),
    0,
    0.63,
    0,
    1.23,
    1.53,
    1.23,
  );
  addWorldMesh(I, mi, flatMaterial("#685094"), 0, 0.22, 0, 0.53, 0.36, 0.53);
  let R = new Group();
  o.add(R);
  let F = flatMaterial("#a7ffb0");
  (addWorldMesh(R, mi, litMaterial("#2b5748"), 0, 0.26, 0, 0.81, 0.51, 0.79),
    addWorldMesh(R, mi, F, 0, 0.53, 0, 0.64, 0.067, 0.17),
    addWorldMesh(R, mi, F, 0, 0.54, 0, 0.17, 0.069, 0.64),
    batchWorldMeshes(R));
  const Y = new Vector3(),
    bossOverlay = makeBossOverlay(o),
    incidentOverlay = makeBossOverlay(o),
    drawFieldEffects = makeFieldEffects(o);
  let Ut = addWorldMesh(
    o,
    Hr,
    flatMaterial("#ffa9ef", {
      transparent: !0,
      opacity: 0.58,
      depthWrite: !1,
      side: DoubleSide,
    }),
    0,
    0.073,
    0,
  );
  Ut.rotation.x = -Math.PI / 2;
  let K = addWorldMesh(
      o,
      speedTrailGeometry(),
      flatMaterial("#72f1d3", {
        vertexColors: !0,
        side: DoubleSide,
        transparent: !0,
        opacity: 0.68,
        depthWrite: !1,
        blending: AdditiveBlending,
        toneMapped: !1,
      }),
      0,
      0,
      0,
    ),
    ut = addWorldMesh(
      o,
      headingMarkGeometry(),
      flatMaterial("#a0ffe0", {
        transparent: !0,
        opacity: 0.8,
        depthWrite: !1,
        toneMapped: !1,
        fog: !1,
      }),
      0,
      0,
      0,
    );
  ut.rotation.x = -Math.PI / 2;
  let vt = addWorldMesh(
    o,
    Hr,
    flatMaterial("#a7ffd1", {
      transparent: !0,
      depthWrite: !1,
      side: DoubleSide,
      toneMapped: !1,
      fog: !1,
    }),
    0,
    0.1,
    0,
  );
  vt.rotation.x = -Math.PI / 2;
  let Ct = addWorldMesh(
    o,
    new CircleGeometry(0.79, 14),
    flatMaterial("#050711", { transparent: !0, opacity: 0.48, depthWrite: !1 }),
    0,
    0.022,
    0,
    0.8,
    1.29,
    1,
  );
  Ct.rotation.x = -Math.PI / 2;
  function ft(P, tt, V, ot = !1) {
    let rt = new InstancedMesh(P, tt, V);
    if (
      ((rt.count = 0),
      (rt.frustumCulled = !1),
      rt.instanceMatrix.setUsage(DynamicDrawUsage),
      ot)
    )
      for (let J = 0; J < V; J++) rt.setColorAt(J, Vr.set("#fff"));
    return (o.add(rt), rt);
  }
  let zt = Array.from({ length: 8 }, (P, tt) => enemyModel(tt)),
    Te = Array.from({ length: 8 }, (P, tt) => enemyModel(tt, !0)),
    Dt = new MeshBasicMaterial({ vertexColors: !0, color: "#fff" }),
    jt = zt.map((P) => ft(P, A, 280, !0)),
    re = ft(mi, flatMaterial("#fff"), 280, !0),
    qt = ft(sx, flatMaterial("#ffc16d", { toneMapped: !1, fog: !1 }), 250),
    Ce = ft(Wr, flatMaterial("#87fff5", { toneMapped: !1, fog: !1 }), 250),
    _e = ft(
      repairCrossGeometry(),
      flatMaterial("#aeff87", { toneMapped: !1, fog: !1 }),
      90,
    ),
    ke = ft(Md, flatMaterial("#ffffff", { toneMapped: !1, fog: !1 }), 250, !0),
    ae = ft(
      Wr,
      flatMaterial("#fff", { toneMapped: !1, fog: !1 }),
      180 + MAX_DECALS + MAX_DEBRIS + MAX_CORPSES + 36,
      !0,
    );
  function Pe(P, tt, V, ot, rt, J, Z, ct, nt, C, W) {
    (h.position.set(V, ot, rt),
      h.rotation.set(J, Z, ct),
      h.scale.set(nt, C, W),
      h.updateMatrix(),
      P.setMatrixAt(tt, h.matrix));
  }
  let Ie = Array(zt.length).fill(0),
    qe = -1,
    Ge = t,
    Ye = "",
    B = null,
    Ze = 0,
    de = 0,
    fe = 0,
    ht = 24,
    ce = 24,
    It = [],
    Gt = "";
  function E(P) {
    ((qe = P),
      (Ze = 0),
      n.setClearColor(groundBaseColors[P]),
      o.fog.color.set(groundBaseColors[P]));
    for (let Q of l.children) Q.isInstancedMesh && Q.dispose();
    (l.clear(),
      It.forEach((Q) => Q.dispose()),
      (It = []),
      g.map && g.map.dispose(),
      (g.map = makeGroundTexture(P)),
      (g.needsUpdate = !0));
    let tt = litMaterial(["#234651", "#604852", "#353050"][P]),
      V = litMaterial(["#477884", "#8b6055", "#655286"][P]),
      ot = litMaterial("#335059"),
      rt = flatMaterial(districtGlow[P]),
      J = flatMaterial("#ffc593"),
      Z = litMaterial("#171f2c");
    ((It = [tt, V, ot, rt, J, Z]), (B = rt));
    let ct = renderRandom(300 + P * 787),
      nt = new Map(It.map((Q) => [Q, []])),
      C = (Q, ...st) => nt.get(Q).push(st);
    for (let Q = 0; Q < 4; Q++)
      for (let st = 0; st < 13; st++) {
        let at = -8 + st * 5.8,
          Rt = Q % 2 ? 56 : -6;
        if (Q === 0 && at >= 15 && at < 31) continue;
        let it = Q < 2 ? at : Rt,
          Pt = Q < 2 ? Rt : at,
          xt = 3 + ct() * 3,
          dt = 3 + ct() * 3,
          Nt = 2.4 + ct() * 7.5;
        (C(tt, it, Nt / 2, Pt, xt, Nt, dt),
          C(V, it, Nt, Pt, xt + 0.28, 0.25, dt + 0.25),
          st % 3 === 1 && C(Z, it, Nt + 0.44, Pt, xt * 0.42, 0.73, dt * 0.46));
        for (let te = 0; te < 3; te++) {
          let xe = Nt * 0.39 + te * 0.48;
          Q < 2
            ? C(
                te === 1 ? rt : J,
                it - xt * 0.25 + te * xt * 0.22,
                xe,
                Pt + (Q % 2 ? -1 : 1) * (dt * 0.5 + 0.04),
                xt * 0.2,
                0.2,
                0.07,
              )
            : C(
                te === 1 ? rt : J,
                it + (Q % 2 ? -1 : 1) * (xt * 0.5 + 0.04),
                xe,
                Pt - dt * 0.27 + te * dt * 0.21,
                0.06,
                0.2,
                dt * 0.23,
              );
        }
      }
    for (let Q = 0; Q < 4; Q++) {
      let st = Q % 2 ? 47 : 2,
        at = Q >= 2 ? 47 : 2;
      (C(ot, st, 0.15, at, 1.8, 0.3, 1.8),
        C(Z, st, 1.61, at, 0.16, 3.2, 0.16),
        C(rt, st, 3.22, at, 0.7, 0.14, 0.42));
    }
    for (let Q = 0; Q < 11; Q++) {
      let st = 2.7 + Q * 4.4;
      for (let at of [0.44, 48.54])
        (C(ot, st, 0, at, 3.36, 0.17, 0.46),
          C(ot, at, 0, st, 0.46, 0.17, 3.36),
          C(rt, st, 0.09, at, 0.48, 0.08, 0.09),
          C(rt, at, 0.09, st, 0.09, 0.08, 0.48));
    }
    let W = 22.6,
      et = -3.35;
    if (P === 0) {
      for (let Q of [-1, 1]) {
        let st = W + Q * 2.2;
        (C(Z, st, 0.44, et, 1.68, 0.88, 1.75),
          C(V, st, 2.78, et, 0.81, 4.82, 0.83, Q * 0.11),
          C(ot, st + Q * 0.7, 1.7, et + 0.18, 0.39, 2.92, 0.58, Q * 0.11),
          C(rt, st + Q * 0.02, 3.1, et + 0.46, 0.12, 3.52, 0.052, Q * 0.11));
      }
      (C(V, W, 4.95, et, 5.55, 0.45, 0.87),
        C(rt, W, 5.19, et + 0.19, 4.92, 0.09, 0.09));
    }
    if (
      (P === 1 &&
        (C(Z, W, 0.74, et, 5.55, 1.48, 2.52),
        C(tt, W, 2.75, et, 3.26, 4.34, 1.98),
        C(V, W, 4.96, et, 4, 0.46, 2.22),
        C(Z, W, 5.75, et + 0.02, 3.06, 1.6, 1.11),
        C(J, W, 5.75, et + 0.65, 1.62, 1.62, 0.17, Math.PI / 4),
        C(Z, W, 6.005, et + 0.79, 0.105, 0.62, 0.12, -0.28),
        C(Z, W + 0.34, 5.59, et + 0.79, 0.78, 0.11, 0.105, -0.45),
        C(V, W, 6.75, et, 2.32, 0.34, 1.4),
        C(rt, W, 6.99, et, 1.56, 0.15, 0.92)),
      P === 2)
    ) {
      (C(V, W, 0.43, et, 6.5, 0.86, 2.65),
        C(Z, W, 3.5, et, 0.71, 6.05, 0.78),
        C(V, W - 1.36, 2.98, et, 0.29, 5.5, 0.32, -0.43),
        C(V, W + 1.36, 2.98, et, 0.29, 5.5, 0.32, 0.43));
      for (let Q = 0; Q < 4; Q++)
        (C(V, W, 1.22 + Q * 1.19, et, 4.21 - Q * 0.66, 0.22, 0.4),
          C(rt, W, 1.36 + Q * 1.19, et + 0.23, 3.86 - Q * 0.67, 0.068, 0.095));
      (C(J, W, 6.37, et, 0.22, 1.2, 0.28), C(rt, W, 7.1, et, 0.34, 0.28, 0.34));
    }
    for (let [Q, st] of nt) {
      let at = new InstancedMesh(mi, Q, st.length);
      (st.forEach(([Rt, it, Pt, xt, dt, Nt, te = 0], xe) =>
        Pe(at, xe, Rt, it, Pt, 0, 0, te, xt, dt, Nt),
      ),
        (at.instanceMatrix.needsUpdate = !0),
        at.computeBoundingSphere(),
        l.add(at));
    }
    ((ht = 24.5), (ce = 24.5));
  }
  function y(P, tt, V = !1, ot = !1) {
    P.map !== qe && E(P.map);
    let [rt, J] = a ? r : [i.clientWidth || 1, i.clientHeight || 1],
      Z = rt < J,
      ct =
        Ge === "low"
          ? 0.82
          : Math.min(
              window.devicePixelRatio || 1,
              Ge === "high" ? 1.85 : Z ? 1.17 : 1.42,
            );
    (rt !== de || J !== fe || ct !== n.getPixelRatio()) &&
      ((de = rt),
      (fe = J),
      n.setPixelRatio(ct),
      n.setSize(rt, J, !1),
      (c.aspect = rt / J),
      (c.fov = Z ? 46 : 40),
      c.updateProjectionMatrix());
    let nt = P.player,
      C = P.enemies,
      W = P.bullets,
      et = P.drops,
      Q = P.particles,
      st = P.anim;
    Ze !== P.wave &&
      ((Ze = P.wave),
      B.color.set(districtGlow[qe]).multiplyScalar(0.72 + Ze * 0.12));
    let at = 1 - Math.exp(-Math.min(0.05, tt) * 9),
      Rt = V ? 20.25 : nt.x,
      it = V ? 4.4 : nt.z;
    ((ht += (Rt - ht) * at), (ce += (it - ce) * at));
    let Pt = V ? 20.7 : nt.x,
      xt = V ? 2.25 : nt.z;
    const juice = P.juice,
      shaking =
        !V &&
        P.motion &&
        !P.readable &&
        juice &&
        juice.shakeTime > 0 &&
        juice.shakePower > 0,
      shakeT = shaking ? juice.shakeTime / SHAKE_TIME : 0,
      shakeAmp = shaking ? juice.shakePower * shakeT * shakeT : 0,
      shakeX = shaking
        ? juice.shakeX * shakeAmp + Math.sin(st * 211) * 0.22 * shakeAmp
        : 0,
      shakeZ = shaking
        ? juice.shakeZ * shakeAmp + Math.cos(st * 173) * 0.22 * shakeAmp
        : 0;
    const kickX = V ? 0 : -nt.dx * (nt.recoilKick ?? 0) * 0.16,
      kickZ = V ? 0 : -nt.dz * (nt.recoilKick ?? 0) * 0.16;
    (V
      ? ot
        ? (c.position.set(ht - 3.7, Z ? 11 : 9.3, ce + 17),
          c.lookAt(ht + 1.1, Z ? 1.7 : 2.45, ce - 1.5))
        : (c.position.set(ht - 4, Z ? 8 : 7, ce + 10),
          c.lookAt(ht, Z ? 0.2 : 1.25, ce - 1.3))
      : (c.position.set(ht, Z ? 25 : 24, ce + (Z ? 16 : 14)),
        c.lookAt(ht, 0, ce - (!Z && J < 380 ? 3.7 : 0))),
      (c.position.x += shakeX),
      (c.position.z += shakeZ),
      (_.position.set(Pt + kickX, 0, xt + kickZ)),
      _.rotation.set(
        0,
        V
          ? 2.12 + (P.motion ? Math.sin(st * 0.6) * 0.18 : 0)
          : Math.atan2(-nt.dx, -nt.dz),
        -0.12 * nt.lean,
      ),
      (_.visible = !0),
      m.color.set(
        P.motion && nt.blink > 0.07
          ? "#ffc08c"
          : (skins[P.skin] ?? skins[0]).color,
      ),
      Ct.position.set(Pt + kickX, 0.024, xt + kickZ),
      (Ct.rotation.z = -_.rotation.y),
      (K.visible = !V),
      (K.rotation.y = Math.atan2(-nt.dz, nt.dx)),
      K.position.set(nt.x + nt.dx * 1.04, 0, nt.z + nt.dz * 1.04),
      (K.material.opacity = P.motion
        ? 0.59 + Math.min(0.21, Math.hypot(nt.vx, nt.vz) * 0.038)
        : 0.64),
      T.position.set(Pt + kickX, 0.05, xt + kickZ),
      L.position.set(Pt + kickX, 2.43, xt + kickZ),
      (L.visible = !V),
      (L.rotation.y = P.motion ? st * 1.3 : 0),
      T.scale.setScalar(
        V ? 1.44 : P.shield > 0 ? 1.68 : nt.circle >= 3 ? 1.42 : 1.05,
      ),
      T.material.color.set(
        P.shield > 0 ? "#d7ffff" : nt.circle >= 3 ? "#cf9cff" : "#9bffd1",
      ));
    let dt = st * (nt.circle >= 3 ? 4 : 2.3),
      Nt = nt.circle >= 3 ? 2.2 : 1.55;
    ((f.visible = nt.circle > 0),
      f.position.set(nt.x + Math.cos(dt) * Nt, 0.86, nt.z + Math.sin(dt) * Nt),
      (f.rotation.y = -dt),
      (w.visible = p.visible = nt.circle >= 3 && !V),
      b.color.set(nt.circle >= 3 ? "#9873cc" : "#6980bf"),
      p.visible && p.position.set(nt.x, 0.054, nt.z));
    let te = Ge === "low" ? "lite" : "normal";
    if (Ye !== te) {
      Ye = te;
      for (let kt = 0; kt < jt.length; kt++)
        ((jt[kt].geometry = Ye === "lite" ? Te[kt] : zt[kt]),
          (jt[kt].material = Ye === "lite" ? Dt : A));
    }
    let xe = null,
      as = 0;
    Ie.fill(0);
    for (let kt = 0; kt < C.count; kt++) {
      let Tt = C.at(kt);
      if (Tt.big) {
        xe = Tt;
        continue;
      }
      let Le =
          Tt.type === 6 ? 5 + Tt.variant : Tt.type > 4 ? Tt.type - 1 : Tt.type,
        Bn = Ie[Le]++,
        ni = jt[Le],
        wn = Tt.r * (Tt.child ? 1.59 : 1.7),
        vi = P.motion ? Math.sin(st * 4 + Tt.poolSlot) * 0.053 : 0,
        Kr = Tt.rushPhase === 2 ? 0.73 : 1,
        recoil =
          P.motion && !P.readable && Tt.knock > 0
            ? (Tt.knock / KNOCK_TIME) ** 1.6
            : 0,
        displayX = Tt.x + (Tt.impactX ?? 0) * recoil * 1.8,
        displayZ = Tt.z + (Tt.impactZ ?? 0) * recoil * 1.8;
      (Pe(
        ni,
        Bn,
        displayX,
        vi,
        displayZ,
        0,
        Tt.spin,
        0,
        wn,
        wn * Kr,
        wn * (Tt.rushPhase === 2 ? 1.22 : 1),
      ),
        ni.setColorAt(
          Bn,
          Vr.set(
            Tt.rushPhase === 1
              ? "#ffd59e"
              : P.motion && !P.readable && Tt.flash > 0
                ? "#ffffff"
                : "#ffffff",
          ),
        ));
      let Zs = ex[Le] * wn;
      (Pe(
        re,
        as,
        displayX + (Tt.type === 5 ? Math.sin(Tt.spin) : Tt.lookX) * Zs,
        wn * nx[Le] * Kr + vi,
        displayZ + (Tt.type === 5 ? Math.cos(Tt.spin) : Tt.lookZ) * Zs,
        0,
        Tt.spin,
        0,
        wn * ix[Le],
        wn * 0.085,
        wn * 0.1,
      ),
        re.setColorAt(as++, Vr.set(Tt.rushPhase === 1 ? "#ffe1a1" : _d[Le])));
    }
    d.draw(P.map, xe, P);
    mirrorMeshes.draw(V ? null : P.delivery, !!P.boss);
    dutyMeshes.draw(P, V);
    scenery.draw(P.readable ? -1 : P.map);
    g.color.set(P.readable ? "#737983" : "#ffffff");
    drawDispatch(P, V);
    for (let kt = 0; kt < jt.length; kt++) {
      let Tt = jt[kt];
      ((Tt.count = Ie[kt]),
        Tt.count &&
          (Tt.instanceColor.needsUpdate = Tt.instanceMatrix.needsUpdate = !0));
    }
    ((re.count = as),
      (re.instanceColor.needsUpdate = re.instanceMatrix.needsUpdate = !0));
    let os = 0,
      Jr = 0,
      ls = 0;
    for (let kt = 0; kt < et.count; kt++) {
      let Tt = et.at(kt),
        Le = P.motion ? st * 1.65 + kt : 0;
      Tt.kind === 2
        ? ls < 90 && Pe(_e, ls++, Tt.x, 0.22, Tt.z, 0, Le, 0, 1.03, 0.89, 1.03)
        : Tt.kind
          ? Pe(qt, os++, Tt.x, 0.24, Tt.z, 0, Le, 0, 1.05, 1.08, 1.05)
          : Pe(Ce, Jr++, Tt.x, 0.27, Tt.z, 0.21, Le, 0.14, 0.57, 1.04, 0.57);
    }
    ((qt.count = os),
      (Ce.count = Jr),
      (_e.count = ls),
      (qt.instanceMatrix.needsUpdate =
        Ce.instanceMatrix.needsUpdate =
        _e.instanceMatrix.needsUpdate =
          !0));
    let $r = P.weapons.pulse;
    const groundBase = groundBaseColors[P.map];
    let ki = 0;
    for (let kt = 0; kt < W.count; kt++) {
      let Tt = W.at(kt),
        Le = Tt.r * 3.2,
        Bn = Math.hypot(Tt.vx, Tt.vz) || 1,
        ni = Tt.rank >= 3 ? 1.27 : 0.73,
        dx = Tt.vx / Bn,
        dz = Tt.vz / Bn,
        trail = 0.95 + Math.min(1.55, Bn * 0.055);
      if (ki + 1 < 250) {
        Pe(
          ke,
          ki,
          Tt.x - dx * (ni * 0.22 + trail * 0.5),
          0.43,
          Tt.z - dz * (ni * 0.22 + trail * 0.5),
          0,
          Tt.dir,
          0,
          trail,
          Le * 0.13,
          Le * 0.2,
        );
        ke.setColorAt(
          ki++,
          Vr.set(mixHex(bulletColor(Tt.rank, Tt.rapid), groundBase, 0.42)),
        );
      }
      Pe(
        ke,
        ki,
        Tt.x - dx * ni * 0.22,
        0.43,
        Tt.z - dz * ni * 0.22,
        0,
        Tt.dir,
        0,
        ni,
        Le * 0.27,
        Le * 0.42,
      );
      ke.setColorAt(ki++, Vr.set(bulletColor(Tt.rank, Tt.rapid)));
    }
    if (
      ((ke.count = ki),
      (ke.instanceColor.needsUpdate = ke.instanceMatrix.needsUpdate = !0),
      (ut.visible = !V && nt.fireFx > 0 && P.motion),
      ut.visible)
    ) {
      let kt = nt.fireDir,
        Tt = nt.fireFx / 0.13;
      (ut.position.set(
        nt.x + Math.cos(kt) * 0.93,
        0.42,
        nt.z + Math.sin(kt) * 0.93,
      ),
        (ut.rotation.z = -kt),
        ut.scale.setScalar(0.63 + Tt * 0.75),
        (ut.material.opacity = 0.3 + Tt * 0.52),
        ut.material.color.set(bulletColor($r)));
    }
    if (((vt.visible = !V && nt.fitFx > 0 && !nt.fitSignature), vt.visible)) {
      let kt = nt.fitFx / 0.72;
      (vt.position.set(nt.x, 0.08, nt.z),
        vt.scale.setScalar(P.motion ? 1.21 + (1 - kt) * 1.84 : 1.65),
        (vt.material.opacity = P.motion ? 0.17 + 0.67 * kt : 0.62),
        vt.material.color.set(Sd[nt.fitKind]));
    }
    let On = Ge === "low" ? Math.min(62, Q.count) : Q.count;
    for (let kt = 0; kt < On; kt++) {
      let Tt = Q.at(kt),
        Le = 0.075 + Tt.l * 1.3;
      (Pe(
        ae,
        kt,
        Tt.x,
        Tt.y,
        Tt.z,
        0,
        Math.atan2(-Tt.vz, Tt.vx),
        0,
        Le * 1.53,
        Le * 0.45,
        Le * 0.57,
      ),
        ae.setColorAt(kt, Vr.set(Tt.color)));
    }
    let ai = On;
    if (juice && P.motion && !P.readable && !V) {
      const low = Ge === "low",
        decalLimit = low
          ? Math.min(64, juice.decals.count)
          : juice.decals.count;
      for (let di = 0; di < decalLimit && ai < 400; di++) {
        const d = juice.decals.at(di);
        if (d.kind === "ring") continue;
        const size = d.r * (d.kind === "splatter" ? 1.05 : 1);
        Pe(ae, ai, d.x, 0.014, d.z, 0, d.rot, 0, size, 0.012, size * d.stretch);
        ae.setColorAt(
          ai++,
          Vr.set(
            mixHex(
              d.color,
              groundBase,
              d.kind === "scorch" ? 0.25 : d.kind === "ring" ? 0.45 : 0.62,
            ),
          ),
        );
      }
      const debrisLimit = low
        ? Math.min(32, juice.debris.length)
        : juice.debris.length;
      for (let bi = 0; bi < debrisLimit && ai < 400; bi++) {
        const b = juice.debris[bi];
        Pe(
          ae,
          ai,
          b.x,
          0.16,
          b.z,
          b.rot * 0.7,
          b.rot,
          b.rot * 0.4,
          b.size,
          b.size * 0.55,
          b.size,
        );
        ae.setColorAt(ai++, Vr.set(mixHex(b.color, groundBase, 0.35)));
      }
      const corpseLimit = low
        ? Math.min(12, juice.corpses.length)
        : juice.corpses.length;
      for (let ci = 0; ci < corpseLimit && ai < 400; ci++) {
        const c = juice.corpses[ci];
        const fade = Math.min(1, c.life / 0.16);
        Pe(
          ae,
          ai,
          c.x,
          0.26,
          c.z,
          c.rot * 0.6,
          c.rot,
          c.rot * 0.35,
          c.r * 1.55 * fade,
          c.r * 0.8 * fade,
          c.r * 1.15 * fade,
        );
        ae.setColorAt(ai++, Vr.set(mixHex(c.color, groundBase, 0.5)));
      }
      let flashes = 0;
      const flashCap = low ? 16 : 32;
      for (let kt = 0; kt < C.count && flashes < flashCap && ai < 400; kt++) {
        const Tt = C.at(kt);
        if (!(Tt.flash > 0)) continue;
        const wn = Tt.r * (Tt.big ? 1.45 : 1.95);
        const recoil =
          Tt.knock > 0 ? (Tt.knock / KNOCK_TIME) ** 1.6 * 1.8 : 0;
        Pe(
          ae,
          ai,
          Tt.x + (Tt.impactX ?? 0) * recoil,
          Tt.big ? 0.95 : 0.55,
          Tt.z + (Tt.impactZ ?? 0) * recoil,
          0,
          st * 3,
          0,
          wn,
          wn * 0.85,
          wn,
        );
        ae.setColorAt(ai++, Vr.set("#ffffff"));
        flashes++;
      }
      if (nt.muzzleFlash > 0 && ai + 1 < 400) {
        const mf = nt.muzzleFlash,
          mx = nt.x + Math.cos(nt.fireDir) * 0.98,
          mz = nt.z + Math.sin(nt.fireDir) * 0.98,
          ms = 0.3 + mf * 0.42;
        Pe(
          ae,
          ai,
          mx,
          0.42,
          mz,
          0,
          nt.fireDir,
          0,
          ms * 1.35,
          ms * 0.42,
          ms * 0.6,
        );
        ae.setColorAt(ai++, Vr.set(bulletColor(P.weapons.pulse)));
        Pe(
          ae,
          ai,
          mx,
          0.42,
          mz,
          0,
          nt.fireDir + Math.PI / 2,
          0,
          ms * 1.0,
          ms * 0.34,
          ms * 0.46,
        );
        ae.setColorAt(ai++, Vr.set("#fff6d8"));
      }
      if (nt.castKick > 0 && ai + 1 < 400) {
        const ck = nt.castKick,
          cr = 0.55 + (1 - ck) * 1.15;
        Pe(ae, ai, nt.x, 0.09, nt.z, 0, st * 2, 0, cr, 0.03, cr);
        ae.setColorAt(ai++, Vr.set(mixHex("#b7faff", groundBase, 0.25)));
        Pe(ae, ai, nt.x, 0.09, nt.z, 0, -st * 2, 0, cr * 0.62, 0.03, cr * 0.62);
        ae.setColorAt(ai++, Vr.set("#ffffff"));
      }
    }
    ae.count = ai;
    ae.instanceMatrix.needsUpdate = ae.instanceColor.needsUpdate = true;
    R.visible = Boolean(P.repairBox && !P.repairBox.taken && !V);
    if (R.visible) R.position.set(P.repairBox.x, 0, P.repairBox.z);
    I.visible = Boolean(P.cache && !P.cache.found && !V);
    if (I.visible) {
      I.position.set(P.cache.x, 0, P.cache.z);
      D.rotation.y = P.motion ? st * 1.4 : 0;
    }
    drawFieldEffects(P, V);
    incidentOverlay.draw(
      V ? null : (P.incident?.warning() ?? P.patrol?.warning()),
      P.readable,
    );
    bossOverlay.draw(P.dodge ? P.practice : P.bossCycle, P.readable);
    ((Ut.visible = nt.nova > 0),
      Ut.visible &&
        (Ut.position.set(nt.x, 0.073, nt.z),
        Ut.scale.setScalar(
          P.motion
            ? Math.max(
                0.2,
                novaRadius(P.weapons.nova) *
                  Math.min(1, 0.33 + 3 * (1 - nt.nova / 0.4)),
              )
            : novaRadius(P.weapons.nova),
        ),
        (Ut.material.opacity = P.motion ? nt.nova * 1.8 : 0.62)),
      n.render(o, c));
  }
  return {
    draw: y,
    project(P, tt) {
      return (Y.set(P, 1, tt).project(c), [0.5 + Y.x * 0.5, 0.5 - Y.y * 0.5]);
    },
    quality(P) {
      Ge = P;
    },
    dispose() {
      (a?.disconnect(),
        n.domElement.removeEventListener("webglcontextlost", s));
      let P = new Set(),
        tt = new Set();
      o.traverse((V) => {
        (V.isInstancedMesh && V.dispose(),
          V.material && P.add(V.material),
          V.geometry && tt.add(V.geometry));
      });
      for (let V of [...Te, ...zt]) tt.add(V);
      (P.add(Dt),
        tt.forEach((V) => V.dispose()),
        P.forEach((V) => V.dispose()),
        g.map?.dispose(),
        n.dispose());
      try {
        n.forceContextLoss();
      } catch {}
    },
    type: "3D \xB7 Three.js",
    stats() {
      return n.info.render.calls;
    },
  };
}

export { makeWebGLView };
