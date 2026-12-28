import { skins } from "../data/garage.mjs";
import { paintNeighborhood } from "./neighborhood-art.mjs";
const enemyPalette = [
  "#fa7b85",
  "#ffc271",
  "#bba2ff",
  "#f291be",
  "#6bdbca",
  "#8bd7ff",
  "#ffbe6f",
  "#caa0ff",
];

function sprite(i) {
  let t = document.createElement("canvas");
  t.width = t.height = 96;
  let e = t.getContext("2d");
  return (
    e.setTransform(32, 0, 0, 32, 48, 48),
    i(
      (a, o, l, c, h) => {
        ((e.fillStyle = a), e.fillRect(o, l, c, h));
      },
      (a, ...o) => {
        ((e.fillStyle = a), e.beginPath(), e.moveTo(o[0], o[1]));
        for (let l = 2; l < o.length; l += 2) e.lineTo(o[l], o[l + 1]);
        (e.closePath(), e.fill());
      },
      (a, o, l, c, h) => {
        ((e.fillStyle = a),
          e.beginPath(),
          e.ellipse(o, l, c, h, 0, 0, Math.PI * 2),
          e.fill());
      },
    ),
    t
  );
}

const TILE_PX = 58;

const SPRITE_ANGLES = 24;

const SPRITE_TAU = 2 * Math.PI;

function makeHeadingAtlas(i) {
  let t = document.createElement("canvas");
  ((t.width = TILE_PX * SPRITE_ANGLES), (t.height = TILE_PX));
  let e = t.getContext("2d");
  for (let n = 0; n < SPRITE_ANGLES; n++)
    (e.save(),
      e.translate((n + 0.5) * TILE_PX, TILE_PX * 0.5),
      e.rotate((n * SPRITE_TAU) / SPRITE_ANGLES),
      e.drawImage(i, -TILE_PX * 0.5, -TILE_PX * 0.5, TILE_PX, TILE_PX),
      e.restore());
  return t;
}

function drawHeading(i, t, e, n, s, r) {
  let a =
      ((Math.round((r / SPRITE_TAU) * SPRITE_ANGLES) % SPRITE_ANGLES) +
        SPRITE_ANGLES) %
      SPRITE_ANGLES,
    o = s * 3;
  i.drawImage(
    t,
    a * TILE_PX,
    0,
    TILE_PX,
    TILE_PX,
    e - o * 0.5,
    n - o * 0.5,
    o,
    o,
  );
}

function makeSprites() {
  let i = "#192238",
    t = "#fff4ce";
  return {
    mobs: enemyPalette
      .map((e, n) =>
        sprite((s, r, a) => {
          if (n === 4) {
            r(
              e,
              1.04,
              0,
              0.15,
              -0.47,
              -0.73,
              -0.95,
              -0.38,
              -0.36,
              -0.71,
              0,
              -0.38,
              0.36,
              -0.73,
              0.95,
              0.15,
              0.47,
            );
            s(i, -0.46, -0.17, 0.86, 0.34);
            s(t, 0.2, -0.06, 0.53, 0.12);
          }
          if (n === 5) {
            r(e, 1.02, 0, 0.06, -0.48, -0.82, 0, 0.06, 0.48);
            r(i, 0.66, 0, 0.03, -0.24, -0.48, 0, 0.03, 0.24);
            s(t, 0.44, -0.045, 0.38, 0.09);
            for (const y of [-1, 1])
              r(e, -0.09, y * 0.32, -0.93, y * 0.78, -0.53, y * 0.2);
          }
          if (n === 7) {
            r(
              e,
              0.93,
              -0.3,
              0.53,
              -0.89,
              -0.67,
              -0.55,
              -0.64,
              0.55,
              0.52,
              0.89,
              0.93,
              0.3,
              0.25,
              0,
            );
            s(i, -0.37, -0.2, 0.62, 0.4);
            s(t, 0.17, -0.11, 0.1, 0.22);
            for (const y of [-1, 1]) s(t, 0.26, y * 0.56 - 0.07, 0.34, 0.14);
          }
          if (n === 6) {
            for (const sign of [-1, 1]) {
              s(i, -0.83, sign * 0.66 - 0.15, 1.63, 0.3);
              s(e, -0.57, sign * 0.66 - 0.11, 1.13, 0.22);
            }
            r(
              e,
              0.83,
              0,
              0.44,
              -0.48,
              -0.47,
              -0.48,
              -0.87,
              0,
              -0.47,
              0.48,
              0.44,
              0.48,
            );
            r(i, 0.65, 0, 0, -0.34, -0.59, 0, 0, 0.34);
            r(t, 0.46, 0, 0, -0.19, -0.34, 0, 0, 0.19);
          }
          if (n === 0) {
            for (let o of [-1, 1])
              (r(
                i,
                0.72,
                o * 0.28,
                0.35,
                o * 0.87,
                -0.42,
                o * 0.88,
                -0.2,
                o * 0.56,
              ),
                s(e, 0.25, o * 0.67 - 0.09, 0.52, 0.18));
            (r(
              e,
              -0.73,
              0,
              -0.3,
              -0.56,
              0.57,
              -0.36,
              0.75,
              0,
              0.57,
              0.36,
              -0.3,
              0.56,
            ),
              s(i, 0.35, -0.28, 0.23, 0.56),
              s(t, 0.51, -0.19, 0.07, 0.38));
          }
          if (n === 1) {
            for (let o of [-1, 1])
              (s(i, -0.91, o * 0.68 - 0.21, 1.77, 0.42),
                s(e, -0.77, o * 0.68 - 0.14, 1.45, 0.28),
                s(t, 0.51, o * 0.68 - 0.12, 0.21, 0.24));
            (s("#584039", -0.68, -0.48, 1.24, 0.96),
              s(e, 0.19, -0.57, 0.55, 1.14),
              s(i, 0.48, -0.47, 0.12, 0.94),
              s(t, 0.53, -0.3, 0.09, 0.6));
          }
          if (
            (n === 2 &&
              (r(
                e,
                1.03,
                0,
                -0.6,
                -0.83,
                -0.46,
                -0.28,
                -0.79,
                -0.22,
                -0.46,
                0,
                -0.79,
                0.22,
                -0.46,
                0.28,
                -0.6,
                0.83,
              ),
              r("#eee1ff", 0.72, 0, -0.2, -0.15, -0.2, 0.15),
              s("#7355a1", -0.61, -0.13, 0.35, 0.26)),
            n === 3)
          ) {
            s(i, -0.73, -0.83, 0.33, 1.66);
            for (let o of [-1, 1])
              (a(e, 0.02, o * 0.52, 0.71, 0.39),
                s("#763b69", 0.29, o * 0.52 - 0.2, 0.28, 0.4),
                s(t, 0.49, o * 0.52 - 0.12, 0.1, 0.24),
                s("#ffbdd7", -0.45, o * 0.52 - 0.08, 0.39, 0.16));
          }
        }),
      )
      .map(makeHeadingAtlas),
    courier: skins.map(({ color: e }) =>
      sprite((n, s, r) => {
        (n(i, -1.29, -0.2, 0.59, 0.4),
          n(i, 0.69, -0.2, 0.6, 0.4),
          n("#6b7895", -1.17, -0.12, 0.24, 0.24),
          n("#6b7895", 0.88, -0.12, 0.25, 0.24),
          s(
            e,
            1.02,
            0,
            0.65,
            0.36,
            -0.59,
            0.32,
            -0.83,
            0.19,
            -0.83,
            -0.19,
            -0.59,
            -0.32,
            0.65,
            -0.36,
          ),
          n(i, 0.45, -0.48, 0.14, 0.96),
          n("#8dfff0", 0.88, -0.24, 0.23, 0.48),
          n("#ff7563", -0.97, -0.2, 0.11, 0.4),
          n("#a94653", -0.82, -0.48, 0.56, 0.96),
          n(t, -0.81, -0.35, 0.5, 0.7),
          s("#b74850", -0.77, -0.34, -0.64, -0.34, -0.31, 0.33, -0.44, 0.33),
          n(i, -0.8, -0.46, 0.21, 0.12),
          r(e, -0.11, 0.025, 0.31, 0.29),
          s("#ff9e68", 0.05, 0.16, -0.17, 0.51, -0.55, 0.49, -0.11, 0.07),
          r(t, 0.25, 0, 0.28, 0.26),
          n("#26334d", 0.37, -0.17, 0.16, 0.34),
          n("#6ff8e6", 0.48, -0.13, 0.055, 0.26));
      }),
    ),
  };
}

function paintGround(i, t, e) {
  let n = [
      ["#243846", "#122735", "#416778", "#65bfc4"],
      ["#47343d", "#282230", "#885c55", "#f1ac73"],
      ["#30304c", "#1d1e39", "#655480", "#ab8afa"],
    ],
    [s, r, a, o] = n[t],
    l = e / 1024;
  (i.save(), i.scale(l, l));
  let c = 7781 + t * 917,
    h = () => (c = (Math.imul(c, 1664525) + 1013904223) >>> 0) / 4294967296,
    u = (_, f) => {
      ((i.fillStyle = _), i.beginPath(), i.moveTo(...f[0]));
      for (let m = 1; m < f.length; m++) i.lineTo(...f[m]);
      (i.closePath(), i.fill());
    },
    d = (_, f, m, v, A, b) => {
      ((i.strokeStyle = _),
        (i.lineWidth = f),
        i.beginPath(),
        i.moveTo(m, v),
        i.lineTo(A, b),
        i.stroke());
    },
    g = (_, f, m, v, A) => {
      ((i.fillStyle = A),
        i.beginPath(),
        i.ellipse(_, f, m, v, 0, 0, Math.PI * 2),
        i.fill());
    };
  function x(_, f, m) {
    let v = i.createRadialGradient(_, f, 0, _, f, m);
    (v.addColorStop(0, o + "48"),
      v.addColorStop(0.43, o + "20"),
      v.addColorStop(1, o + "00"),
      (i.fillStyle = v),
      i.fillRect(_ - m, f - m, m * 2, m * 2));
  }
  ((i.fillStyle = s),
    i.fillRect(0, 0, 1024, 1024),
    (i.fillStyle = r),
    i.fillRect(0, 376, 1024, 272),
    i.fillRect(382, 0, 260, 1024));
  for (let _ = 0; _ < 5300; _++) {
    let f = h() * 1024,
      m = h() * 1024;
    ((i.fillStyle = _ % 3 === 0 ? "#a6c3d416" : "#04132425"),
      i.fillRect(f, m, 1 + h() * 4, 1 + h() * 2));
  }
  for (let _ of [384, 640]) (d(a, 4, _, 0, _, 1024), d(a, 4, 0, _, 1024, _));
  for (let _ = 6; _ < 1020; _ += 47)
    (_ > 330 && _ < 700) ||
      (d(o + "60", 3, _, 515, _ + 22, 515),
      d(o + "60", 3, 515, _, 515, _ + 22));
  if (t !== 2)
    for (let _ = 0; _ < 9; _++) {
      let f = 400 + _ * 26,
        m = 400 + _ * 26;
      ((i.fillStyle = o + "63"),
        t === 0
          ? (i.fillRect(f, 371, 13, 32),
            i.fillRect(f, 620, 13, 32),
            i.fillRect(376, m, 32, 13),
            i.fillRect(617, m, 32, 13))
          : _ % 2 === 0 &&
            (i.fillRect(f, 373, 9, 21), i.fillRect(f, 633, 9, 21)));
    }
  for (let _ of [356, 661])
    for (let f of [356, 661])
      (x(_, f, 61), g(_, f, 6, 6, o + "ae"), g(_, f, 2.4, 2.4, "#f1ffdc"));
  for (let _ = 0; _ < 16; _++) {
    let f = 52 + h() * 928,
      m = 52 + h() * 928;
    Math.abs(f - 512) < 103 ||
      Math.abs(m - 512) < 103 ||
      (g(f, m, 19 + h() * 18, 4 + h() * 8, "#06142772"),
      d(o + "68", 1.2, f - 14, m + 2, f + 13, m + 2));
  }
  if (t === 0) {
    for (let _ of [152, 830])
      for (let f of [179, 841]) {
        (x(_, f, 112),
          u(a + "55", [
            [_ - 83, f - 59],
            [_ + 81, f - 59],
            [_ + 81, f + 62],
            [_ - 83, f + 62],
          ]));
        for (let m = 0; m < 3; m++) {
          let v = _ + m * 37 - 47;
          d(o + "79", 3, v, f - 37, v, f + 38);
        }
        d(o + "aa", 3, _ - 56, f + 40, _ + 56, f + 40);
      }
    for (let _ of [196, 840])
      u(o + "98", [
        [512, _ - 24],
        [541, _ + 15],
        [524, _ + 15],
        [524, _ + 32],
        [500, _ + 32],
        [500, _ + 15],
        [483, _ + 15],
      ]);
  }
  if (t === 1) {
    for (let _ of [451, 567])
      (d("#a8734670", 8, _, 0, _, 1024), d("#e8ba7a66", 2, _, 0, _, 1024));
    for (let _ = 28; _ < 1e3; _ += 33)
      (_ > 365 && _ < 659) || d(a, 5, 443, _, 574, _);
    for (let _ of [196, 840])
      for (let f of [196, 840]) {
        (x(_, f, 89),
          (i.strokeStyle = o + "77"),
          (i.lineWidth = 3),
          i.beginPath(),
          i.arc(_, f, 46, 0, 6.283),
          i.stroke());
        for (let m = 0; m < 12; m++) {
          let v = (m * Math.PI) / 6,
            A = Math.cos(v),
            b = Math.sin(v);
          d(
            o + "a0",
            m % 3 === 0 ? 4 : 2,
            _ + A * 38,
            f + b * 38,
            _ + A * 51,
            f + b * 51,
          );
        }
        (d(o + "9a", 4, _, f, _, f - 26), d(o + "9a", 4, _, f, _ + 17, f + 11));
      }
  }
  if (t === 2) {
    for (let _ of [118, 896]) {
      (d("#0b1427", 15, _, 0, _, 1024),
        d(o + "70", 3, _ - 5, 0, _ - 5, 1024),
        d("#6dcad074", 3, _ + 5, 0, _ + 5, 1024));
      for (let f = 27; f < 1e3; f += 55)
        (d(a, 5, _ - 12, f, _ + 12, f), f % 3 === 0 && x(_, f, 40));
    }
    for (let _ of [-1, 1]) {
      let f = 512 + _ * 75;
      for (let m = 0; m < 5; m++) {
        let v = 355 + m * 74;
        (d("#a18bda54", 6, f + _ * 89, v - 31, f + _ * 39, v),
          d("#7f70b83e", 4, f + _ * 39, v, f + _ * 1, v),
          g(f, v, 5, 5, "#d1b6f67e"));
      }
    }
    for (let _ of [237, 786])
      for (let f of [224, 812]) {
        x(_, f, 110);
        for (let m = 0; m < 3; m++) {
          let v = m * 24 - 29;
          (d(o + "9a", 5, _ - 36, f + v + 14, _, f + v),
            d(o + "9a", 5, _, f + v, _ + 36, f + v + 14));
        }
      }
  }
  paintNeighborhood(i, t);
  ((i.strokeStyle = o + "92"),
    (i.lineWidth = 5),
    i.strokeRect(4, 4, 1016, 1016),
    i.restore());
}

export { drawHeading, makeSprites, paintGround };
