import { paintFieldEffects } from "./field-effects.mjs";
import { drawDispatchCanvas } from "./dispatch-mark.mjs";
import { paintScenery } from "./scenery.mjs";
import { drawDistrictCanvas } from "./district-duties.mjs";
import { paintBossDanger } from "./boss-danger.mjs";
import { drawMirrorCanvas } from "./mirror-route.mjs";
import { novaRadius } from "../data/upgrades.mjs";

import { drawHeading, makeSprites, paintGround } from "./sprites.mjs";

import {
  Sd,
  bulletColor,
  districtGlow,
  groundBaseColors,
  groundTrimColors,
  renderRandom,
  mixHex,
} from "./palette.mjs";

import { KNOCK_TIME, FLASH_TIME, SHAKE_TIME } from "../core/combat-juice.mjs";

function drawBikeLight(i, t, e, n, s) {
  (i.save(), i.translate(t, e), i.rotate(s));
  let r = i.createLinearGradient(0, 0, n * 2.6, 0);
  (r.addColorStop(0, "#70f5d957"),
    r.addColorStop(1, "#70f5d900"),
    (i.fillStyle = r),
    i.beginPath(),
    i.moveTo(0, -n * 0.1),
    i.lineTo(n * 2.7, -n * 0.66),
    i.lineTo(n * 2.7, n * 0.66),
    i.lineTo(0, n * 0.1),
    i.closePath(),
    i.fill(),
    i.restore());
}

const viewCenter = (w, h) => (w > h && h < 380 ? 0.62 : 0.5);
function makeCanvasView(i) {
  let t = document.createElement("canvas"),
    e = t.getContext("2d"),
    n = makeSprites();
  i.replaceChildren(t);
  let s = 0,
    r = 0,
    rasterScale = 0,
    a = -1,
    o;
  function l(h) {
    let u = document.createElement("canvas");
    u.width = u.height = 960;
    let d = u.getContext("2d"),
      g = renderRandom(911 + h * 24),
      x = groundTrimColors[h],
      _ = districtGlow[h];
    ((d.fillStyle = groundBaseColors[h]),
      d.fillRect(0, 0, 960, 960),
      d.save(),
      d.translate(91, 91),
      paintGround(d, h, 778),
      d.restore());
    for (let f = 0; f < 4; f++)
      for (let m = 0; m < 13; m++) {
        let v = 116 + m * 59,
          A = f % 2 ? 910 : 54,
          b = f < 2 ? v : A,
          w = f < 2 ? A : v,
          M = 31 + g() * 24,
          p = 31 + g() * 19;
        ((d.fillStyle = "#12212d"),
          d.fillRect(b - M * 0.5 - 1, w - p * 0.5 + 5, M + 2, p + 4),
          (d.fillStyle = x),
          d.fillRect(b - M * 0.5, w - p * 0.5, M, p),
          (d.fillStyle = _ + "68"),
          d.fillRect(b - M * 0.28, w - p * 0.24, M * 0.43, 2),
          (d.fillStyle = "#fff0ce56"),
          d.fillRect(b - M * 0.23, w - p * 0.05, M * 0.32, 1.5));
      }
    if (
      (d.save(),
      d.translate(446, 119),
      (d.strokeStyle = _ + "a4"),
      (d.lineWidth = 4),
      d.beginPath(),
      h === 0)
    ) {
      (d.moveTo(-40, 48), d.lineTo(-27, 0), d.lineTo(27, 0), d.lineTo(40, 48));
      for (let f of [-14, 0, 14]) (d.moveTo(f, 38), d.lineTo(f, 51));
    }
    if (h === 1) {
      d.arc(0, 24, 31, 0, Math.PI * 2);
      for (let f = 0; f < 4; f++) {
        let m = (f * Math.PI) / 2;
        (d.moveTo(Math.cos(m) * 22, 24 + Math.sin(m) * 22),
          d.lineTo(Math.cos(m) * 27, 24 + Math.sin(m) * 27));
      }
      (d.moveTo(0, 9), d.lineTo(0, 24), d.lineTo(12, 30));
    }
    if (h === 2)
      for (let [f, m] of [
        [19, 15],
        [30, 35],
        [45, 56],
      ])
        (d.moveTo(-f, m + 13), d.lineTo(0, m - 3), d.lineTo(f, m + 13));
    (d.stroke(), d.restore(), (a = h), (o = u));
  }
  function c(h, u, d = !1) {
    let g = i.clientWidth || 1,
      x = i.clientHeight || 1;
    const dpr = Math.min(1.6, Math.max(1, window.devicePixelRatio || 1));
    if (g !== s || x !== r || dpr !== rasterScale) {
      s = g;
      r = x;
      rasterScale = dpr;
      t.width = Math.round(g * dpr);
      t.height = Math.round(x * dpr);
      e.setTransform(t.width / g, 0, 0, t.height / x, 0, 0);
    }
    if (a !== h.map) l(h.map);
    let _ = h.player,
      f = Math.min(g, x) * 0.053,
      m = d ? (g < x ? 22.2 : 30.2) : _.x,
      v = d ? (g < x ? 6.6 : 6.5) : _.z,
      A = districtGlow[h.map],
      juice = h.juice,
      shaking =
        !d &&
        h.motion &&
        !h.readable &&
        juice &&
        juice.shakeTime > 0 &&
        juice.shakePower > 0,
      shakeT = shaking ? juice.shakeTime / SHAKE_TIME : 0,
      shakeAmp = shaking ? juice.shakePower * shakeT * shakeT * f * 1.6 : 0,
      shakeX = shaking
        ? (juice.shakeX + Math.sin(h.anim * 211) * 0.22) * shakeAmp
        : 0,
      shakeY = shaking
        ? (juice.shakeZ + Math.cos(h.anim * 173) * 0.22) * shakeAmp
        : 0,
      recoil = d ? 0 : (_.recoilKick ?? 0),
      b = d ? 23.3 : _.x - _.dx * recoil * 0.16,
      w = d ? 3.2 : _.z - _.dz * recoil * 0.16,
      M = (D) => g / 2 + (D - m) * f + shakeX,
      p = (D) => (d ? 0.5 : viewCenter(g, x)) * x + (D - v) * f + shakeY;
    ((e.fillStyle = groundBaseColors[h.map]),
      e.fillRect(0, 0, g, x),
      e.drawImage(o, M(-5.73), p(-5.73), 60.46 * f, 60.46 * f));
    let T = e.createRadialGradient(
      g * 0.47,
      x * 0.45,
      g * 0.13,
      g * 0.47,
      x * 0.45,
      Math.max(g, x) * 0.59,
    );
    (T.addColorStop(0, "#00000000"),
      T.addColorStop(1, "#070e187a"),
      (e.fillStyle = T),
      e.fillRect(0, 0, g, x));
    if (h.readable) {
      e.fillStyle = "#050d18a1";
      e.fillRect(0, 0, g, x);
    } else paintScenery(e, h, M, p, f, g, x);
    if (h.delivery && !d) drawMirrorCanvas(e, h.delivery, M, p, f, !!h.boss);
    if (h.duty && !d) drawDistrictCanvas(e, h, M, p, f);
    if (!d) drawDispatchCanvas(e, h, M, p, f);
    function L(D, R, F, z, Y = !1) {
      (e.beginPath(),
        e.arc(M(D), p(R), Math.max(1, f * F), 0, Math.PI * 2),
        Y ? ((e.strokeStyle = z), e.stroke()) : ((e.fillStyle = z), e.fill()));
    }
    function I(D, R, F, z, Y, U = 0) {
      ((e.fillStyle = Y), e.beginPath());
      for (let q = 0; q < z; q++) {
        let k = (q * Math.PI * 2) / z + U,
          j = D + F * Math.cos(k),
          lt = R + F * Math.sin(k);
        q ? e.lineTo(j, lt) : e.moveTo(j, lt);
      }
      (e.closePath(), e.fill());
    }
    // Batch pickup paths by color. Keep simulation and pickup behavior unchanged.
    const visible = (px, py, margin) =>
      px >= -margin && px <= g + margin && py >= -margin && py <= x + margin;
    const pickupSize = Math.max(1, f * 0.21),
      coinSize = Math.max(1, f * 0.17);
    for (let kind = 0; kind < 3; kind++) {
      e.beginPath();
      for (let i = 0; i < h.drops.count; i++) {
        const drop = h.drops.at(i);
        if (drop.kind !== kind) continue;
        const px = M(drop.x),
          py = p(drop.z);
        if (!visible(px, py, 8)) continue;
        if (kind === 2) {
          e.rect(
            px - pickupSize * 0.39,
            py - pickupSize,
            pickupSize * 0.78,
            pickupSize * 2,
          );
          e.rect(
            px - pickupSize,
            py - pickupSize * 0.39,
            pickupSize * 2,
            pickupSize * 0.78,
          );
        } else if (kind === 1) {
          e.moveTo(px + coinSize, py);
          e.arc(px, py, coinSize, 0, Math.PI * 2);
        } else {
          e.moveTo(px, py + pickupSize);
          e.lineTo(px - pickupSize, py);
          e.lineTo(px, py - pickupSize);
          e.lineTo(px + pickupSize, py);
          e.closePath();
        }
      }
      if (kind === 1) {
        e.strokeStyle = "#ffd184";
        e.lineWidth = 2;
        e.stroke();
        e.lineWidth = 1;
      } else {
        e.fillStyle = kind === 2 ? "#9bff9f" : "#afffff";
        e.fill();
      }
    }
    if (!d) {
      paintFieldEffects(e, h, M, p, f);
      paintBossDanger(
        e,
        h.incident?.warning() ?? h.patrol?.warning(),
        M,
        p,
        h.readable,
      );
    }
    paintBossDanger(e, h.dodge ? h.practice : h.bossCycle, M, p, h.readable);
    if (!d && juice && h.motion && !h.readable) {
      const base = groundBaseColors[h.map];
      const decals = juice.decals;
      for (let i = 0; i < decals.count; i++) {
        const dc = decals.at(i);
        const px = M(dc.x),
          py = p(dc.z);
        if (!visible(px, py, 40)) continue;
        e.save();
        e.translate(px, py);
        e.rotate(dc.rot);
        e.globalAlpha = 0.55;
        if (dc.kind === "ring") {
          e.strokeStyle = mixHex(dc.color, base, 0.55);
          e.lineWidth = Math.max(1.5, dc.r * f * 0.085);
          e.beginPath();
          e.ellipse(
            0,
            0,
            dc.r * f * 0.9,
            dc.r * f * 0.9 * dc.stretch,
            0,
            0,
            Math.PI * 2,
          );
          e.stroke();
        } else {
          e.fillStyle = mixHex(
            dc.color,
            base,
            dc.kind === "scorch" ? 0.25 : 0.62,
          );
          e.beginPath();
          e.ellipse(
            0,
            0,
            dc.r * f * (dc.kind === "splatter" ? 1.05 : 1),
            dc.r * f * dc.stretch,
            0,
            0,
            Math.PI * 2,
          );
          e.fill();
        }
        e.restore();
      }
      e.globalAlpha = 1;
      for (let i = 0; i < juice.debris.length; i++) {
        const b2 = juice.debris[i];
        const px = M(b2.x),
          py = p(b2.z);
        if (!visible(px, py, 12)) continue;
        e.save();
        e.translate(px, py);
        e.rotate(b2.rot);
        e.fillStyle = mixHex(b2.color, base, 0.35);
        const s = Math.max(1.2, b2.size * f);
        e.fillRect(-s, -s * 0.5, s * 2, s);
        e.restore();
      }
      for (let i = 0; i < juice.corpses.length; i++) {
        const c2 = juice.corpses[i];
        const px = M(c2.x),
          py = p(c2.z);
        if (!visible(px, py, 30)) continue;
        const fade = Math.min(1, c2.life / 0.16);
        e.save();
        e.translate(px, py);
        e.rotate(c2.rot);
        e.globalAlpha = 0.85 * fade;
        e.fillStyle = mixHex(c2.color, base, 0.5);
        const s = c2.r * f * 1.35 * fade;
        e.beginPath();
        e.moveTo(0, -s);
        e.lineTo(s * 0.8, 0);
        e.lineTo(0, s);
        e.lineTo(-s * 0.8, 0);
        e.closePath();
        e.fill();
        e.restore();
      }
      e.globalAlpha = 1;
    }
    for (let D = 0; D < h.enemies.count; D++) {
      let R = h.enemies.at(D),
        recoil =
          h.motion && !h.readable && R.knock > 0
            ? (R.knock / KNOCK_TIME) ** 1.6
            : 0,
        F = M(R.x + (R.impactX ?? 0) * recoil * 1.8),
        z = p(R.z + (R.impactZ ?? 0) * recoil * 1.8),
        Y = R.r * f;
      if (!visible(F, z, Math.max(12, Y * 2.2))) continue;
      if (R.big) {
        (e.save(), e.translate(F, z), e.scale(Y, Y));
        let U = (k, j) => {
            ((e.fillStyle = k), e.beginPath(), e.moveTo(j[0], j[1]));
            for (let lt = 2; lt < j.length; lt += 2) e.lineTo(j[lt], j[lt + 1]);
            (e.closePath(), e.fill());
          },
          q = (k, j, lt, gt, Ut) => {
            ((e.fillStyle = k), e.fillRect(j, lt, gt, Ut));
          };
        if (h.map === 0) {
          U("#66a8d4", [0, -1.2, 0.56, -0.14, 0, 1.08, -0.56, -0.14]);
          for (let k of [-1, 1])
            U("#a6e8fd", [
              k * 0.44,
              -0.57,
              k * 1.13,
              -0.18,
              k * 0.74,
              0.61,
              k * 0.28,
              0.06,
            ]);
          (U("#d8f6ff", [0.02, -0.86, 0.31, -0.14, 0.02, 0.71, -0.27, -0.14]),
            q("#223a55", -0.34, -0.18, 0.68, 0.18),
            q("#aafcff", -0.21, -0.15, 0.42, 0.09));
        }
        if (h.map === 1) {
          for (let k of [-1, 1])
            (q("#171b2c", k * 0.83 - 0.21, -0.82, 0.42, 1.64),
              q("#d5a25c", k * 0.83 - 0.13, -0.68, 0.26, 1.34));
          (q("#47364e", -0.69, -0.65, 1.38, 1.35),
            (e.strokeStyle = "#ffce88"),
            (e.lineWidth = 0.13),
            e.beginPath(),
            e.arc(0, -0.04, 0.61, 0, Math.PI * 2),
            e.stroke(),
            q("#ffa976", -0.043, -0.52, 0.08, 0.5),
            q("#ffd08d", 0, -0.06, 0.37, 0.1));
        }
        if (h.map === 2) {
          (U(
            "#765ba8",
            [
              0, -1.06, 1.08, 0.71, 0.51, 0.67, 0, 0.45, -0.51, 0.67, -1.08,
              0.71,
            ],
          ),
            U("#cba5ff", [0, -0.71, 0.62, 0.27, 0, 0.55, -0.62, 0.27]),
            U("#86ffd5", [0, -0.93, 0.22, -0.33, -0.22, -0.33]));
          for (let k = 0; k < 3; k++)
            q(
              k < 3 - (h.bossCycle?.strike ?? 0) ? "#ceff91" : "#5a5d74",
              -0.32 + k * 0.25,
              0.11,
              0.13,
              0.16,
            );
        }
        e.restore();
        if (h.bossCycle?.open) {
          e.lineWidth = 3;
          L(R.x, R.z, R.r * 1.42, "#ffedaf", true);
          e.lineWidth = 1;
        }
      } else {
        let U = R.r * (R.child ? 1.34 : 1.47) * f;
        (R.rushPhase === 1 && L(R.x, R.z, (U / f) * 1.25, "#ffce956e"),
          drawHeading(
            e,
            n.mobs[
              R.type === 6 ? 5 + R.variant : R.type > 4 ? R.type - 1 : R.type
            ],
            F,
            z,
            U,
            R.type === 5
              ? Math.PI / 2 - R.spin
              : Math.atan2(
                  R.rushPhase === 2 ? R.rushDZ : R.lookZ,
                  R.rushPhase === 2 ? R.rushDX : R.lookX,
                ),
          ));
      }
      if (!d && h.motion && !h.readable && R.flash > 0) {
        const fr = Y * (R.big ? 1.25 : 1.55);
        e.save();
        e.globalAlpha = Math.min(1, R.flash / FLASH_TIME);
        e.translate(F, z);
        e.rotate(Math.PI / 4);
        e.fillStyle = "#ffffff";
        e.fillRect(-fr * 0.62, -fr * 0.62, fr * 1.24, fr * 1.24);
        e.restore();
      }
      if (!d && h.motion && R.hit > 0.02)
        L(
          R.x,
          R.z,
          R.r * (R.weak ? 1.63 : 1.17),
          R.weak ? "#fff3b8" : "#ffe9b5",
          true,
        );
    }
    if (h.repairBox && !h.repairBox.taken && !d) {
      let D = M(h.repairBox.x),
        R = p(h.repairBox.z);
      ((e.fillStyle = "#285444"),
        e.fillRect(D - f * 0.42, R - f * 0.42, f * 0.84, f * 0.84),
        (e.fillStyle = "#a7ffb0"),
        e.fillRect(D - f * 0.31, R - f * 0.09, f * 0.62, f * 0.18),
        e.fillRect(D - f * 0.09, R - f * 0.31, f * 0.18, f * 0.62));
    }
    h.cache &&
      !h.cache.found &&
      !d &&
      ((e.lineWidth = 2),
      L(h.cache.x, h.cache.z, 1.13, "#d2a2ff", !0),
      (e.lineWidth = 1),
      I(M(h.cache.x), p(h.cache.z), f * 0.59, 4, "#edbbff"));
    for (let D = 0; D < h.bullets.count; D++) {
      let R = h.bullets.at(D),
        F = Math.hypot(R.vx, R.vz) || 1,
        z = R.rank >= 3 ? 1.05 : 0.55;
      if (!visible(M(R.x), p(R.z), 2 * f)) continue;
      if (h.motion && !h.readable) {
        const trail = z + 0.9 + Math.min(1.4, F * 0.05);
        e.globalAlpha = 0.42;
        e.beginPath();
        e.moveTo(M(R.x - (R.vx / F) * trail), p(R.z - (R.vz / F) * trail));
        e.lineTo(M(R.x - (R.vx / F) * z), p(R.z - (R.vz / F) * z));
        e.strokeStyle = mixHex(
          bulletColor(R.rank, R.rapid),
          groundBaseColors[h.map],
          0.42,
        );
        e.lineWidth = R.rank >= 4 ? 2.4 : 1.6;
        e.stroke();
        e.globalAlpha = 1;
      }
      (e.beginPath(),
        e.moveTo(M(R.x - (R.vx / F) * z), p(R.z - (R.vz / F) * z)),
        e.lineTo(M(R.x), p(R.z)),
        (e.strokeStyle = bulletColor(R.rank, R.rapid)),
        (e.lineWidth = R.rank >= 4 ? 3 : 2),
        e.stroke(),
        (e.lineWidth = 1),
        L(R.x, R.z, R.r * 0.72, "#eaffeb"));
    }
    if (!d && h.motion) {
      let D = Math.min(75, h.particles.count);
      for (let R = 0; R < D; R++) {
        let F = h.particles.at(R),
          z = M(F.x),
          Y = p(F.z);
        if (!visible(z, Y, 9)) continue;
        ((e.strokeStyle = F.color),
          (e.globalAlpha = Math.min(1, F.l * 3.8)),
          e.beginPath(),
          e.moveTo(z, Y),
          e.lineTo(z - F.vx * 0.047 * f, Y - F.vz * 0.047 * f),
          (e.lineWidth = Math.max(1, F.l * 5)),
          e.stroke());
      }
      ((e.lineWidth = 1), (e.globalAlpha = 1));
    }
    if (!d && h.motion && _.fireFx > 0) {
      let D = _.fireDir,
        R = 0.8 + _.fireFx / 0.13;
      ((e.lineWidth = 3),
        e.beginPath(),
        e.moveTo(M(_.x + Math.cos(D) * 0.74), p(_.z + Math.sin(D) * 0.74)),
        e.lineTo(M(_.x + Math.cos(D) * R), p(_.z + Math.sin(D) * R)),
        (e.strokeStyle = bulletColor(h.weapons.pulse)),
        e.stroke(),
        (e.lineWidth = 1));
    }
    if (!d && h.motion && !h.readable && (_.muzzleFlash ?? 0) > 0) {
      const mf = _.muzzleFlash,
        mx = M(_.x + Math.cos(_.fireDir) * 0.95),
        my = p(_.z + Math.sin(_.fireDir) * 0.95),
        r = (0.22 + mf * 0.36) * f;
      e.save();
      e.translate(mx, my);
      e.rotate(_.fireDir);
      e.globalAlpha = 0.9;
      e.fillStyle = "#fff6d8";
      e.beginPath();
      e.moveTo(r * 1.7, 0);
      e.lineTo(0, -r * 0.55);
      e.lineTo(-r * 0.5, 0);
      e.lineTo(0, r * 0.55);
      e.closePath();
      e.fill();
      e.fillStyle = bulletColor(h.weapons.pulse);
      e.beginPath();
      e.moveTo(r * 1.2, 0);
      e.lineTo(0, -r * 0.9);
      e.lineTo(-r * 0.8, 0);
      e.lineTo(0, r * 0.9);
      e.closePath();
      e.fill();
      e.restore();
    }
    if (!d && h.motion && !h.readable && (_.castKick ?? 0) > 0) {
      const ck = _.castKick;
      e.save();
      e.globalAlpha = Math.min(1, ck) * 0.7;
      e.strokeStyle = "#b7faff";
      e.lineWidth = 2.5;
      e.beginPath();
      e.arc(M(_.x), p(_.z), (0.55 + (1 - ck) * 1.15) * f, 0, Math.PI * 2);
      e.stroke();
      e.restore();
    }
    if (!d && _.fitFx > 0 && !_.fitSignature) {
      let D = _.fitFx / 0.72;
      ((e.lineWidth = 2),
        (e.globalAlpha = h.motion ? 0.22 + D * 0.73 : 0.77),
        L(b, w, h.motion ? 1.21 + (1 - D) * 1.84 : 1.65, Sd[_.fitKind], !0),
        (e.globalAlpha = 1));
    }
    if (!d) {
      let D = f * 0.97,
        R = M(b) + _.dx * D,
        F = p(w) + _.dz * D;
      drawBikeLight(e, R, F, f, Math.atan2(_.dz, _.dx));
    }
    if (
      ((e.lineWidth = 2),
      L(b, w, 1.19, A, !0),
      (e.lineWidth = 1),
      e.save(),
      e.translate(M(b), p(w)),
      e.rotate(d ? 0.2 : Math.atan2(_.dz, _.dx)),
      e.drawImage(
        n.courier[h.skin] || n.courier[0],
        -f * 1.5,
        -f * 1.5,
        f * 3,
        f * 3,
      ),
      e.restore(),
      _.circle && !d)
    ) {
      let D = _.circle >= 3,
        R = h.anim * (D ? 4 : 2.3),
        F = D ? 2.2 : 1.55,
        z = _.x + Math.cos(R) * F,
        Y = _.z + Math.sin(R) * F;
      D
        ? (L(_.x, _.z, F, "#d8bdff80", !0),
          I(M(z), p(Y), f * 0.53, 4, "#d8bdff", R))
        : L(z, Y, 0.3, "#d8bdff");
    }
    if (h.shield > 0 && !d) {
      e.lineWidth = 2.7;
      L(_.x, _.z, 1.48, "#b2fce9", true);
      e.lineWidth = 1;
    }
    _.nova > 0 &&
      !d &&
      ((e.lineWidth = 2),
      L(
        _.x,
        _.z,
        novaRadius(h.weapons.nova) *
          (h.motion ? Math.min(1, 0.33 + 3 * (1 - _.nova / 0.4)) : 1),
        "#ffc4ef",
        !0,
      ),
      (e.lineWidth = 1));
  }
  return {
    draw: c,
    project(h, u, d) {
      let g = s || 1,
        x = r || 1,
        _ = Math.min(g, x) * 0.053;
      return [
        0.5 + ((h - d.player.x) * _) / g,
        viewCenter(g, x) + ((u - d.player.z) * _) / x,
      ];
    },
    quality() {},
    dispose() {},
    type: "2D \xB7 حالت سازگار",
    stats() {
      return 0;
    },
  };
}

export { makeCanvasView };
