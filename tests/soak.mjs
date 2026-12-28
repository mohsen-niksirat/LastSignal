// Balance probe, not a claim about human difficulty. Same input policy and
// deterministic seeds on both releases. Keep complete rows for reproduction.
import { pilot } from "./pilot.mjs";
const modes = ["base", "night"];
const kits = ["reach", "guard", "relay"];
const grid = [];
const side = [];
const extra = [659, 1741, 4829, 8123, 20311, 32791];
for (const mode of modes)
  for (let map = 0; map < 3; map++)
    for (const kit of kits) {
      const seeds = [
        11512 + map * 3083,
        28936 + map,
        ...extra.map((n) => n + map * 7),
      ];
      for (const seed of seeds) grid.push(pilot(map, kit, seed, mode));
    }
for (let map = 0; map < 3; map++)
  for (const seed of [11512 + map * 3083, 28936 + map, 25261 + map])
    side.push(pilot(map, "reach", seed, "incident"));
const median = (a) =>
  a.length ? [...a].sort((a, b) => a - b)[Math.floor(a.length / 2)] : null;
const group = [];
for (const mode of modes)
  for (let map = 0; map < 3; map++)
    for (const kit of kits) {
      const rows = grid.filter(
        (x) => x.mode === mode && x.map === map && x.kit === kit,
      );
      const wins = rows.filter((x) => x.clear);
      group.push({
        mode,
        map,
        kit,
        win: wins.length,
        total: rows.length,
        seconds: median(wins.map((x) => x.time)),
        hp: median(wins.map((x) => x.hp)),
      });
    }
if (process.argv.includes("--json"))
  console.log(JSON.stringify({ group, grid, side }));
else {
  console.table(group);
  console.log(
    `${grid.filter((x) => x.clear).length}/${grid.length} cleared; ${side.filter((x) => x.clear && x.incident === "won").length}/${side.length} optional encounters+districts cleared`,
  );
}
