import { Incident as FixtureIncident } from "./core/incident.mjs";
// This module is appended only in the test build. Never package .test.html.
import { BossCycle as FixtureCycle } from "./core/boss.mjs";
window.renderTestCase = (index, mode, scenario, kit = "reach") => {
  save.loadout = kit;
  imageQuality = mode;
  rebuildView();
  showBriefing(index);
  startRun();
  run.spawnWait = 9999;
  run.fireWait = 9999;
  if (scenario === "boss") {
    const bounds = [
      [21.5, 29, 25.3, 31],
      [24.5, 26, 24.5, 22],
      [26.5, 27, 21.4, 21.7],
    ][index];
    const [px, pz, bx, bz] = bounds;
    run.player.x = px;
    run.player.z = pz;
    run.boss = run.spawn(4, true, { x: bx, z: bz });
    run.bossSpawned = true;
    run.bossCycle = new FixtureCycle(index);
    run.bossCycle.tick(run, 3.1);
    updateHud();
  } else if (scenario === "choices") {
    run.duty.received = true;
    run.player.x = 24.5;
    run.player.z = 18.0;
    updateHud();
  } else if (scenario === "upgrade") {
    run.level = 2;
    onRunEvent("level");
  } else if (scenario === "dispatch") {
    save.campaign.mastery[0] = 3;
    save.campaign.dispatchMask = 7;
    save.cleared = 3;
    save.unlocked = 2;
    showBriefing(index);
  } else if (scenario === "decor") {
    const [x, z] = [
      [24.5, 24.5],
      [24.5, 27.3],
      [27.6, 19.4],
    ][index];
    run.player.x = x;
    run.player.z = z;
  } else if (scenario === "scenery") {
    run.player.x = 24.5;
    run.player.z = 24.5;
  }
};
window.testDispatchField = () => {
  run.spawnWait = 9999;
  const p = run.duty.config.receiver;
  run.player.x = p.x;
  run.player.z = p.z;
};

window.decorBenchmark = (index, mode) => {
  window.renderTestCase(index, mode, "decor");
  stepGame(15);
  const canvas = graphics.querySelector("canvas");
  const gl = mode === "2d" ? null : canvas.getContext("webgl2");
  const ctx = mode === "2d" ? canvas.getContext("2d") : null;
  if (!gl && !ctx) throw new Error("No requested renderer");
  const pixel = new Uint8Array(4);
  const samples = [];
  const sync = () =>
    gl
      ? gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      : ctx.getImageData(0, 0, 1, 1);
  for (let group = 0; group < 5; group++) {
    performance.mark("frame-start");
    for (let frame = 0; frame < 8; frame++) {
      stepGame(1);
      sync();
    }
    performance.mark("frame-end");
    samples.push(
      performance.measure("frame-sample", "frame-start", "frame-end").duration /
        8,
    );
    performance.clearMeasures();
  }
  samples.sort((a, b) => a - b);
  return { drawCalls: view.stats(), medianMs: samples[2], samples };
};

window.v3Case = (scenario, mode, index = 1) => {
  renderTestCase(index, mode, "scenery", "relay");
  run.player.x = 24.5;
  run.player.z = 24.5;
  if (run.duty) {
    run.duty.index = 2;
    run.duty.finishedAt = 1;
  }
  run.arsenal.mineWait = 999;
  run.arsenal.coilWait = 999;
  run.elapsed = 37;
  if (scenario === "stress" || scenario === "arc") {
    const count = scenario === "stress" ? 52 : 6;
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count;
      const enemy = run.spawn([0, 1, 2, 3, 5, 6][i % 6], false, {
        x: 24.5 + Math.cos(a) * (count === 52 ? 3.5 + (i % 7) : 3.5),
        z: 24.5 + Math.sin(a) * (count === 52 ? 3.5 + (i % 7) : 3.5),
      });
      if (enemy.type === 6) enemy.variant = Math.floor(i / 6) % 3;
    }
    const p = run.player;
    for (let i = 0; i < 5; i++)
      run.arsenal.mines.push({
        x: p.x - 1.8,
        z: p.z - 3.2 + i * 1.05,
        age: 0.24,
      });
    run.arsenal.arcs.push(
      { x: 24.5, z: 24.5, toX: 26.3, toZ: 21.5, life: 0.17 },
      { x: 26.3, z: 21.5, toX: 28, toZ: 24.5, life: 0.17 },
      { x: 28, z: 24.5, toX: 26.2, toZ: 27.5, life: 0.17 },
    );
    if (count === 52) {
      for (let i = 0; i < 84; i++) {
        const a = i * 2.399963;
        run.drop(
          24.5 + Math.cos(a) * (4 + (i % 8)),
          24.5 + Math.sin(a) * (4 + (i % 8)),
          i % 15 === 0 ? 2 : i % 3 === 0 ? 1 : 0,
          1,
        );
      }
      for (let i = 0; i < 4; i++) run.blast(24.5 + i, 23, "#bdfefe", 14);
    }
  }
  view.draw(run, 1, false);
  updateHud();
  updateRoutePin();
};

window.v3FieldBenchmark = (mode) => {
  v3Case("stress", mode);
  const canvas = graphics.querySelector("canvas");
  const gl = mode === "2d" ? null : canvas.getContext("webgl2");
  const ctx = mode === "2d" ? canvas.getContext("2d") : null;
  const pixel = new Uint8Array(4);
  const sync = () =>
    gl
      ? gl.readPixels(
          gl.drawingBufferWidth / 2,
          gl.drawingBufferHeight / 2,
          1,
          1,
          gl.RGBA,
          gl.UNSIGNED_BYTE,
          pixel,
        )
      : ctx.getImageData(12, 12, 1, 1);
  const paint = (n) => {
    view.draw(run, n / 60, false);
    sync();
  };
  for (let i = 0; i < 12; i++) paint(i);
  const samples = [];
  for (let group = 0; group < 5; group++) {
    performance.mark("v3Start");
    for (let i = 0; i < 10; i++) paint(i + 10 * group);
    performance.mark("v3End");
    samples.push(
      performance.measure("v3Sample", "v3Start", "v3End").duration / 10,
    );
    performance.clearMeasures();
    performance.clearMarks();
  }
  samples.sort((a, b) => a - b);
  return {
    drawCalls: view.stats(),
    medianMs: samples[2],
    samples,
    enemies: run.enemies.count,
    drops: run.drops.count,
  };
};

window.stagePatrolExit = () => {
  run.elapsed = 95;
  run.wave = 4;
  run.waveAt = 71.25;
  run.spawnWait = 999;
  run.patrol.links = 3;
  run.patrol.tick(run, 0);
  const marker = run.patrol.marker();
  run.player.x = marker.x;
  run.player.z = marker.z;
  updateHud();
  updateRoutePin();
  view.draw(run, 1, false);
};

window.openTestPatrol = () => setScreen("patrol");

window.stageIncident = (mode, map = 1) => {
  v3Case("incident", mode, map);
  run.incident = new FixtureIncident(map);
  run.elapsed = 20;
  run.incident.tick(run, 0);
  run.player.x = run.incident.x;
  run.player.z = run.incident.z;
  run.incident.tick(run, 0);
  const enemy = run.incident.enemy;
  enemy.x = run.player.x + 2.6;
  enemy.z = run.player.z - 2.9;
  run.incident.tick(run, 2.51);
  stepGame(15);
  updateHud();
  updateRoutePin();
  return { shape: run.incident.danger.shape, variant: enemy.variant };
};
window.stageRecipe = (mode) => {
  renderTestCase(0, mode, "scenery", "reach");
  run.weapons.pulse = 4;
  run.weapons.speed = 1;
  run.level = 5;
  upgradeChoices = ["speed", "armor", "magnet"];
  setScreen("upgrade");
  stepGame(3);
};
window.stagePatrolSurge = () => {
  run.elapsed = 108;
  run.patrol.tick(run, 0);
  stepGame(8);
};
window.audioTestState = () => ({
  context: audioContext?.state,
  music: music.info(),
  field: engineAudio.info(),
});
window.triggerTestCoil = () => onRunEvent("coilArc");
window.triggerTestWarning = () => onRunEvent("patrolSurge");
window.openSetupFixture = () => openSetup("menu");
window.motionFixture = () => run.motion;
window.dailyFixture = () => ({
  day: run.daily?.day,
  map: run.map,
  kit: run.loadoutId,
  seed: run.seed,
  elapsed: run.elapsed,
});
window.finishDailyFixture = (won = true, elapsed = 74.5) => {
  if (!run.daily) throw Error("No daily route selected");
  run.elapsed = elapsed;
  if (won) {
    run.hitsTaken = 1;
    run.kills = 34;
    run.combo = true;
    run.boss = run.spawn(4, true, { x: run.player.x + 3, z: run.player.z });
    run.damage(run.boss, 10000);
  } else stepGame(2);
};
window.openDailyFixture = () => openDaily();
window.sequenceFixture = () => ({
  stage: run.sequence?.map,
  kit: run.loadoutId,
  level: run.level,
  hp: run.player.hp,
  max: run.player.max,
  weapons: { ...run.weapons },
  xp: run.xp,
  seed: run.seed,
  elapsed: run.elapsed,
});
window.finishSequenceFixture = (reason = "clear") => {
  if (!run.sequence) throw Error("No sequence selected");
  if (reason === "failed") {
    run.player.hp = 1;
    run.player.grace = 0;
    run.hurt(100);
  } else if (reason === "timeout") {
    run.elapsed = run.sequence.limit - 0.008;
    stepGame(3);
  } else {
    run.elapsed = 37.2;
    if (run.sequence.map === 0) {
      run.choose("armor");
      run.level = 4;
      run.xp = 8;
      run.xpNeed = 19;
      run.player.hp = 64;
    }
    run.boss = run.spawn(4, true, { x: run.player.x + 3, z: run.player.z });
    run.damage(run.boss, 10000);
  }
};

window.openSequenceFixture = () => {
  setScreen("menu");
  stepGame(4);
};
window.sequenceCoachFixture = () => {
  const prior = { coachOn: save.coachOn, seen: save.seen };
  save.coachOn = true;
  save.seen = 0;
  onRunEvent("xpNearby");
  const flag = save.seen;
  Object.assign(save, prior);
  return flag;
};
window.steeringFixture = () => ({
  x: run.player.x,
  z: run.player.z,
  vx: run.player.vx,
  vz: run.player.vz,
  seconds: run.elapsed,
  keys: input.keys.size,
  pointer: Boolean(input.pointer),
  frozen: interruption,
});
window.beginSteeringFixture = () => {
  showBriefing(1);
  startRun();
};
window.audioOfflineFixture = async ({
  shape,
  musicOn = false,
  danger = false,
  busy = false,
  muteAt = null,
} = {}) => {
  const rate = 24000;
  const context = new OfflineAudioContext(2, rate * 2, rate);
  let time = 0;
  const facade = {
    destination: context.destination,
    get currentTime() {
      return time;
    },
    state: "running",
  };
  for (const name of [
    "createOscillator",
    "createGain",
    "createStereoPanner",
    "createDynamicsCompressor",
    "createBiquadFilter",
  ])
    facade[name] = (...args) => context[name](...args);
  const guidance = makeMusic(() => facade);
  const field = makeEngineAudio(() => facade);
  const working = () => muteAt === null || time < muteAt;
  for (let tick = 0; tick <= 37; tick++) {
    time = tick * 0.05;
    if (tick === 8 && shape !== undefined) guidance.cue("warning", shape);
    const loud = danger || guidance.warningActive();
    guidance.tick(
      musicOn && working(),
      2,
      working(),
      loud ? "danger" : "pressure",
    );
    field.tick(working(), busy, 5.5, loud);
    if (busy && tick % 4 === 0 && working()) {
      field.cue("fire", { rank: 5 });
      field.cue("nova");
      field.cue("bossStrike");
      field.cue("enemyImpact", { kind: "steel" });
    }
  }
  const buffer = await context.startRendering();
  const left = buffer.getChannelData(0),
    right = buffer.getChannelData(1);
  const windowStats = (start, end) => {
    const from = Math.round(start * rate),
      to = Math.round(end * rate);
    let square = 0,
      peak = 0,
      nearZero = 0;
    for (let j = from; j < to; j++) {
      const x = left[j],
        y = right[j];
      if (!Number.isFinite(x) || !Number.isFinite(y))
        throw Error("Nonfinite audio sample");
      peak = Math.max(peak, Math.abs(x), Math.abs(y));
      square += (x * x + y * y) / 2;
      if (Math.abs(x) + Math.abs(y) < 0.002) nearZero++;
    }
    return {
      peak,
      rms: Math.sqrt(square / (to - from)),
      quiet: nearZero / (to - from),
    };
  };
  return {
    peak: windowStats(0, 2).peak,
    initial: windowStats(0.05, 0.35),
    attack: windowStats(0.4, 0.78),
    after: windowStats(0.85, 1.15),
    bands: Array.from({ length: 8 }, (_, i) =>
      Math.round(windowStats(0.4 + i * 0.045, 0.445 + i * 0.045).rms * 100000),
    ),
    lastWarning: guidance.info().lastWarning,
  };
};
window.failWithWarning = (shape = "annulus") => {
  renderTestCase(1, "2d");
  onRunEvent("bossWarn", {
    shape,
    name: "آزمون هشدار",
    hint: "از ناحیهٔ خطر بیرون برو.",
  });
  run.hurt(999);
};
window.failPlain = () => {
  renderTestCase(1, "2d");
  run.hurt(999);
};
window.warningFixture = (shape) =>
  onRunEvent("bossWarn", {
    shape,
    name: "آزمون هشدار",
    hint: "از خطر دور شو.",
  });
window.juiceCase = (mode = "low", map = 0) => {
  renderTestCase(map, mode, "scenery", "reach");
  run.spawnWait = 9999;
  run.fireWait = 9999;
  run.elapsed = 20;
  const p = run.player;
  p.x = 24.5;
  p.z = 24.5;
  p.dx = 1;
  p.dz = 0;
  const live = [
    run.spawn(0, false, { x: 27.2, z: 23.4 }),
    run.spawn(1, false, { x: 27.6, z: 25.8 }),
    run.spawn(2, false, { x: 22.4, z: 26.2 }),
    run.spawn(5, false, { x: 21.8, z: 22.6 }),
  ];
  for (const [type, x, z, sx, sz] of [
    [0, 29.5, 21.6, 26, 22.8],
    [3, 19.2, 21.2, 21.5, 22.4],
    [1, 30.2, 27.4, 27.5, 26.2],
  ]) {
    const t = run.spawn(type, false, { x, z });
    t.hp = 1;
    run.damage(t, 80, sx, sz);
  }
  run.fire({ x: 28, z: 24.5 });
  run.fireWait = 0.4;
  for (const enemy of live) run.damage(enemy, 8, p.x, p.z);
  run.weapons.nova = 2;
  run.novaWait = 0;
  run.arsenal.mines.push({ x: 27.8, z: 26.8, age: 1 });
  run.arsenal.pop(run, run.arsenal.mines[0], 2);
  run.juice.wallHit(run, 48.8, 22.5, 16, 0, "#a0ffe0");
  run.juice.kick(1, 0.2, 0.3);
  stepGame(2);
  view.draw(run, 1 / 60, false);
  updateHud();
  updateRoutePin();
  return {
    decals: run.juice.decals.count,
    debris: run.juice.debris.length,
    corpses: run.juice.corpses.length,
    bullets: run.bullets.count,
    hitStop: run.juice.hitStop,
    shake: run.juice.shakePower,
  };
};
