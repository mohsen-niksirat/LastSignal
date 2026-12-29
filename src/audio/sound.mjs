import { score, warningSounds } from "../data/music.mjs";

const midiHz = (i) => 440 * Math.pow(2, (i - 69) / 12);

const silentGain = 1e-4;

function makeMusic(i) {
  let mix = -1;
  let pressure = "route";
  let cueCount = 0;
  let lastCue = "";
  let lastWarning = "";
  let warningAt = -1;
  let warningBus = null;
  let nextFeedbackAt = -1;
  let t = null,
    e = null,
    n = !1,
    s = -1,
    r = 0,
    a = 0,
    o = -1,
    l = 0;
  function c(_, f, m, v, A, b, w) {
    if (!f) return;
    let M = _.createOscillator(),
      p = _.createGain();
    ((M.type = b),
      M.frequency.setValueAtTime(midiHz(f), m),
      p.gain.setValueAtTime(silentGain, m),
      p.gain.exponentialRampToValueAtTime(A, m + 0.029),
      p.gain.exponentialRampToValueAtTime(silentGain, m + v),
      M.connect(p),
      p.connect(w),
      (M.onended = () => {
        (M.disconnect(), p.disconnect());
      }),
      M.start(m),
      M.stop(m + v + 0.015));
  }
  function percussion(context, spec, at, bus) {
    const [from, to, length, volume, wave] = spec;
    const tone = context.createOscillator();
    const gain = context.createGain();
    tone.type = wave;
    tone.frequency.setValueAtTime(from, at);
    tone.frequency.exponentialRampToValueAtTime(to, at + length);
    gain.gain.setValueAtTime(silentGain, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + 0.008);
    gain.gain.exponentialRampToValueAtTime(silentGain, at + length);
    tone.connect(gain);
    gain.connect(bus);
    tone.onended = () => {
      tone.disconnect();
      gain.disconnect();
    };
    tone.start(at);
    tone.stop(at + length + 0.014);
  }
  function h(_) {
    return (
      t ||
        ((t = _.createGain()),
        (t.gain.value = silentGain),
        t.connect(_.destination)),
      t
    );
  }
  function u() {
    let _ = i();
    if (!_ || !t) return;
    let f = _.currentTime;
    (t.gain.cancelScheduledValues(f),
      t.gain.setTargetAtTime(silentGain, f, 0.055),
      (a = 0),
      (mix = -1),
      (o = -1));
  }
  function warningOutput(context) {
    if (warningBus) return warningBus;
    warningBus = context.createGain();
    warningBus.gain.value = n ? 0.84 : silentGain;
    warningBus.connect(context.destination);
    return warningBus;
  }
  function availableAt() {
    const context = i();
    return Boolean(context && context.currentTime < warningAt + 0.42);
  }
  function changeCueVolume(context, bus, value, tau) {
    bus.gain.cancelScheduledValues(context.currentTime);
    bus.gain.setTargetAtTime(value, context.currentTime, tau);
  }
  function d(_, f, m = _, mode = "route") {
    pressure = mode;
    let v = i();
    if (v && n !== m) {
      n = m;
      changeCueVolume(v, g(v), n ? 0.75 : silentGain, 0.02);
      if (warningBus)
        changeCueVolume(v, warningBus, n ? 0.84 : silentGain, 0.017);
    }
    if (!_ || !v || v.state !== "running") {
      a && u();
      return;
    }
    let A = v.currentTime,
      b = h(v);
    const mixTarget = mode === "danger" || availableAt() ? 0.29 : 0.72;
    if (mix !== mixTarget) {
      mix = mixTarget;
      b.gain.cancelScheduledValues(A);
      b.gain.setTargetAtTime(mix, A, 0.1);
    }
    if (
      (f !== s && ((s = f), (r = 0), (a = 0)),
      a ||
        (b.gain.cancelScheduledValues(A),
        b.gain.setTargetAtTime(mixTarget, A, 0.1),
        (a = A + 0.048),
        (l = A - 0.1)),
      A - l < 0.052)
    )
      return;
    ((l = A), a < A - 0.28 && (a = A + 0.04));
    let w = score.stages[s],
      M = 30 / w.bpm,
      p = A + 0.11;
    for (; a < p;) {
      let T = r % 8,
        L = w.melody[T];
      if (T % 4 === w.accent)
        c(
          v,
          w.bass[(T / 2) | 0] + 24,
          a + 0.028,
          M * 0.64,
          0.014,
          w.accentVoice,
          b,
        );
      const beat = r % 16;
      const organic =
        w.percussion[beat] ??
        (mode === "pressure" && beat % 4 === 3
          ? [132, 48, 0.083, 0.027, "triangle"]
          : null);
      if (organic) percussion(v, organic, a, b);
      (c(v, L, a, M * 0.78, 0.027, w.melodyVoice, b),
        T % 2 === 0 &&
          c(v, w.bass[(T / 2) | 0], a, M * 1.85, 0.023, "triangle", b),
        (o = T),
        r++,
        (a += M));
    }
  }
  function g(_) {
    return (
      e ||
        ((e = _.createGain()),
        (e.gain.value = n ? 0.75 : silentGain),
        e.connect(_.destination)),
      e
    );
  }
  function x(_, dangerShape) {
    let f = i(),
      m = score.cues[_];
    if (f?.state !== "running" || !m) return;
    if (_ === "warning") {
      const now = f.currentTime;
      if (now < warningAt + 0.24) return;
      const variant = Object.hasOwn(warningSounds, dangerShape)
        ? dangerShape
        : "generic";
      warningAt = now;
      lastWarning = variant;
      lastCue = _;
      cueCount++;
      n = true;
      const bus = warningOutput(f);
      changeCueVolume(f, bus, 0.84, 0.008);
      for (const [delay, pitch, duration] of warningSounds[variant])
        c(f, pitch, now + delay, duration, 0.083, "triangle", bus);
      return;
    }
    if (f.currentTime < nextFeedbackAt || availableAt()) return;
    nextFeedbackAt = f.currentTime + 0.115;

    cueCount++;
    lastCue = _;
    const bus = g(f);
    if (!n) {
      n = true;
      bus.gain.setTargetAtTime(0.75, f.currentTime, 0.01);
    }
    m.forEach((v, A) =>
      c(f, v, f.currentTime + A * 0.083, 0.19, 0.046, "sine", bus),
    );
  }
  return {
    tick: d,
    pause: u,
    cue: x,
    warningActive: availableAt,
    info() {
      return {
        created: !!t,
        beat: o,
        running: !!a,
        stage: s,
        texture: score.stages[s]?.texture,
        pressure,
        cueCount,
        lastCue,
        lastWarning,
        warningActive: availableAt(),
        mix,
      };
    },
  };
}

const stereoPanner = (i, t, e) => Math.min(e, Math.max(t, i));

function makeEngineAudio(i) {
  let t = null,
    e = null,
    n = null,
    s = !0,
    foreground = false,
    r = !1,
    a = -1,
    o = -1,
    l = 0,
    c = "",
    h = 0,
    u = 0,
    d = 0,
    g = 0,
    jr = 0x51f15e,
    lastWhiz = -1,
    lastWall = -1,
    lastFinisher = -1;
  const jitter = () =>
    (jr = (Math.imul(jr, 1664525) + 1013904223) >>> 0) / 4294967296;
  function x(b) {
    if (t === b && e) return;
    ((t = b), (e = b.createGain()), (e.gain.value = 1e-4));
    let w = b.createDynamicsCompressor();
    ((w.threshold.value = -18),
      (w.knee.value = 9),
      (w.ratio.value = 5),
      e.connect(w),
      w.connect(b.destination));
  }
  function _(b) {
    if (n) return;
    let w = b.createOscillator(),
      M = b.createBiquadFilter(),
      p = b.createGain();
    ((w.type = "triangle"),
      (w.frequency.value = 57),
      (M.type = "lowpass"),
      (M.frequency.value = 172),
      (p.gain.value = 1e-4),
      w.connect(M),
      M.connect(p),
      p.connect(e),
      w.start(),
      (n = { osc: w, cut: M, gain: p }));
  }
  function f(b, w, M, p = 0.041) {
    (w.cancelScheduledValues(b.currentTime),
      w.setTargetAtTime(M, b.currentTime, p));
  }
  function m(
    b,
    {
      h: w,
      end: M = w,
      at: p = b.currentTime,
      length: T = 0.13,
      vol: L = 0.036,
      kind: I = "sine",
      pan: O = 0,
      detune: J = 0.1,
    },
    D = !1,
  ) {
    if (D ? h >= 2 : u >= 4) return !1;
    let R = b.createOscillator(),
      F = b.createGain(),
      z =
        typeof b.createStereoPanner == "function"
          ? b.createStereoPanner()
          : null;
    const pitch = 1 + (jitter() * 2 - 1) * J;
    return (
      (R.type = I),
      R.frequency.setValueAtTime(Math.max(20, w * pitch), p),
      R.frequency.exponentialRampToValueAtTime(Math.max(20, M * pitch), p + T),
      F.gain.setValueAtTime(1e-4, p),
      F.gain.exponentialRampToValueAtTime(L, p + Math.min(0.028, T * 0.16)),
      F.gain.exponentialRampToValueAtTime(1e-4, p + T),
      R.connect(F),
      z
        ? ((z.pan.value = stereoPanner(O, -0.67, 0.67)),
          F.connect(z),
          z.connect(e))
        : F.connect(e),
      D ? h++ : u++,
      (R.onended = () => {
        (R.disconnect(), F.disconnect(), z?.disconnect(), D ? h-- : u--);
      }),
      R.start(p),
      R.stop(p + T + 0.012),
      !0
    );
  }
  function v(b, w, M, urgent = false) {
    let p = i();
    if (!p || p.state !== "running" || (!b && !e)) return;
    if (
      (x(p),
      (b === s || foreground !== urgent) &&
        ((s = !b),
        (foreground = urgent),
        f(
          p,
          e.gain,
          b ? (urgent ? 0.34 : 0.76) : 1e-4,
          urgent ? 0.027 : 0.068,
        )),
      (r = w && b),
      !r || s)
    ) {
      n && l && (f(p, n.gain.gain, 1e-4, 0.049), (l = 0));
      return;
    }
    if ((_(p), p.currentTime - a < 0.065)) return;
    ((a = p.currentTime), (l = stereoPanner(M / 6.6, 0, 1)));
    let T = l;
    (f(p, n.osc.frequency, 57 + 35 * T, 0.088),
      f(p, n.cut.frequency, 158 + 121 * T, 0.104),
      f(p, n.gain.gain, T > 0.06 ? 0.006 + T * 0.019 : 1e-4, 0.09));
  }
  function A(b, w = {}) {
    let M = i();
    if (!M || M.state !== "running" || (x(M), s)) return;
    let p = M.currentTime;
    if (b === "fire") {
      let I = w.rank || 1,
        O = Math.cos(w.aim || 0) * 0.55;
      if (p - o < 0.125) return;
      ((o = p),
        m(
          M,
          {
            h: I >= 3 ? 700 : 510,
            end: I >= 3 ? 280 : 192,
            length: 0.098,
            vol: 0.041,
            kind: I >= 3 ? "sine" : "triangle",
            pan: O,
          },
          !0,
        ) && g++,
        I >= 4 &&
          m(
            M,
            {
              h: 863,
              end: 318,
              at: p + 0.042,
              length: 0.082,
              vol: 0.034,
              kind: "sine",
              pan: O * 0.72,
            },
            !0,
          ) &&
          g++);
      if (p - lastWhiz >= 0.07) {
        lastWhiz = p;
        m(M, {
          h: 980,
          end: 420,
          at: p + 0.012,
          length: 0.085,
          vol: 0.013,
          kind: "triangle",
          pan: O,
          detune: 0.14,
        });
      }
      return;
    }
    if (b === "enemyImpact") {
      const type = w.kind;
      const isOpen = type === "open";
      const isSteel = type === "steel";
      const pan = w.pan || 0;
      const started = m(M, {
        h: isOpen ? 570 : isSteel ? 392 : 236,
        end: isOpen ? 187 : isSteel ? 101 : 83,
        length: isOpen ? 0.107 : 0.056,
        vol: isOpen ? 0.046 : isSteel ? 0.03 : 0.021,
        kind: isOpen || isSteel ? "triangle" : "sine",
        pan,
        detune: 0.12,
      });
      m(M, {
        h: isOpen ? 150 : isSteel ? 128 : 118,
        end: isOpen ? 70 : 62,
        length: 0.085,
        vol: isOpen ? 0.03 : 0.024,
        kind: "sine",
        pan,
        detune: 0.1,
      });
      m(M, {
        h: isSteel ? 520 : 430,
        end: isSteel ? 180 : 130,
        length: 0.042,
        vol: isSteel ? 0.018 : 0.014,
        kind: "triangle",
        pan,
        detune: 0.15,
      });
      if (started) {
        c = b;
        d++;
      }
      return;
    }
    if (b === "wallHit") {
      if (p - lastWall < 0.055) return;
      lastWall = p;
      const pan = w.pan || 0;
      m(M, {
        h: 1250,
        end: 420,
        length: 0.036,
        vol: 0.022,
        kind: "triangle",
        pan,
        detune: 0.15,
      });
      m(M, {
        h: 240,
        end: 110,
        length: 0.05,
        vol: 0.016,
        kind: "sine",
        pan,
        detune: 0.12,
      });
      c = b;
      d++;
      return;
    }
    if (b === "shieldBlock") {
      if (p - lastWall < 0.08) return;
      lastWall = p;
      m(M, {
        h: 880,
        end: 820,
        length: 0.22,
        vol: 0.03,
        kind: "triangle",
        detune: 0.08,
      });
      m(M, {
        h: 1320,
        end: 1280,
        at: p + 0.01,
        length: 0.16,
        vol: 0.018,
        kind: "sine",
        detune: 0.08,
      });
      c = b;
      d++;
      return;
    }
    if (b === "finisher") {
      const boss = Boolean(w.boss);
      if (!boss && p - lastFinisher < 0.05) return;
      lastFinisher = p;
      const pan = w.pan || 0;
      m(M, {
        h: boss ? 96 : 122,
        end: boss ? 30 : 40,
        length: boss ? 0.42 : 0.26,
        vol: boss ? 0.085 : 0.062,
        kind: "sine",
        pan,
        detune: 0.08,
      });
      m(M, {
        h: boss ? 210 : 250,
        end: boss ? 58 : 72,
        at: p + 0.008,
        length: boss ? 0.24 : 0.15,
        vol: boss ? 0.05 : 0.036,
        kind: "triangle",
        pan,
        detune: 0.1,
      });
      m(M, {
        h: 540,
        end: 150,
        at: p + 0.004,
        length: 0.05,
        vol: 0.02,
        kind: "square",
        pan,
        detune: 0.14,
      });
      c = b;
      d++;
      return;
    }
    let T = {
      xpTick: [{ h: 720, end: 980, length: 0.068, vol: 0.019 }],
      coinTick: [
        { h: 960, end: 1170, length: 0.084, vol: 0.023, kind: "triangle" },
      ],
      mineRestore: [{ h: 350, end: 550, length: 0.11, vol: 0.035 }],
      patrolSurgeHit: [
        { h: 172, end: 46, length: 0.2, vol: 0.052, kind: "triangle" },
      ],
      wave: [{ h: 418, end: 611, length: 0.25, vol: 0.044 }],
      boss: [
        { h: 163, end: 121, length: 0.29, vol: 0.048, kind: "triangle" },
        { h: 114, end: 101, length: 0.24, vol: 0.031, at: p + 0.13 },
      ],
      coilArc: [
        { h: 615, end: 493, length: 0.092, vol: 0.031, kind: "triangle" },
      ],
      mineBlast: [
        { h: 221, end: 68, length: 0.16, vol: 0.047, kind: "triangle" },
      ],
      incidentStrike: [
        { h: 162, end: 58, length: 0.19, vol: 0.047, kind: "triangle" },
      ],
      bossStrike: [
        { h: 190, end: 55, length: 0.2, vol: 0.057, kind: "triangle" },
      ],
      bossOpen: [{ h: 393, end: 523, length: 0.13, vol: 0.044 }],
      loadoutCombo: [{ h: 524, end: 784, length: 0.24, vol: 0.047 }],
      hurt: [{ h: 144, end: 96, length: 0.13, vol: 0.053, kind: "triangle" }],
      drone: [
        {
          h: 372,
          end: 733,
          length: 0.083,
          vol: 0.031,
          kind: "sine",
          pan: w.pan || 0,
        },
      ],
      nova: [
        { h: 214, end: 117, length: 0.25, vol: 0.043, kind: "triangle" },
        { h: 379, end: 196, length: 0.2, vol: 0.028, at: p + 0.021 },
      ],
      upgradeChosen: [
        { h: 389, end: 523, length: 0.15, vol: 0.039 },
        { h: 546, end: 659, length: 0.16, vol: 0.036, at: p + 0.095 },
      ],
    };
    if (!T[b]) return;
    let L = !1;
    for (let I of T[b]) L = m(M, I) || L;
    L && ((c = b), d++);
  }
  return {
    tick: v,
    cue: A,
    info: () => ({
      motion: l,
      active: r,
      muted: s,
      ducked: foreground,
      engine: !!n,
      lastCue: c,
      shots: g,
      shotVoices: h,
      cues: d,
    }),
  };
}

export { makeEngineAudio, makeMusic };
