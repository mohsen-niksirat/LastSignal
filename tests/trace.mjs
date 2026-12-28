// Test path exercises physics, aim, drops, rank choices, spawn mix and the clock.
export function sampleRuns(Run, maps = [0, 1, 2]) {
  const round = (n) => Number(n.toFixed(4));
  return maps.map((map) => {
    const eventTotals = {};
    const run = new Run((name) => {
      eventTotals[name] = (eventTotals[name] || 0) + 1;
    });
    run.reset(map, 0, 25533 + map);
    let lastLevel = run.level;
    const samples = [];
    for (let frame = 1; frame <= 8400; frame++) {
      const theta = frame / 160;
      run.update(1 / 60, Math.cos(theta), Math.sin(theta));
      if (lastLevel !== run.level) {
        lastLevel = run.level;
        run.choose(run.options()[0]);
      }
      if (frame % 600 === 0 || run.defeated || run.complete) {
        const p = run.player;
        samples.push({
          frame,
          player: [round(p.x), round(p.z), p.hp],
          elapsed: round(run.elapsed),
          level: run.level,
          kills: run.kills,
          xp: run.xp,
          wave: run.wave,
          coins: run.coins,
          active: [run.enemies.count, run.bullets.count, run.drops.count],
          boss: run.boss ? round(run.boss.hp) : null,
          weapons: { ...run.weapons },
          events: { ...eventTotals },
        });
      }
      if (run.defeated || run.complete) break;
    }
    return samples;
  });
}
