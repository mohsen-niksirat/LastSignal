import assert from "node:assert/strict";
import { pilot } from "./pilot.mjs";
import { Run } from "../src/core/run.mjs";
import {
  makeSequence,
  launchSequenceLeg,
  sealSequenceLeg,
  sequenceLeg,
} from "../src/core/sequence.mjs";
const outcomes = [];
for (const kit of ["reach", "guard", "relay"]) {
  const state = makeSequence(kit);
  const run = new Run(() => {});
  do {
    assert(launchSequenceLeg(state, run, 0));
    const outcome = pilot(run.map, kit, run.seed, "sequence", {
      activeRun: run,
    });
    const plan = sequenceLeg(run.map);
    assert.equal(run.coins + run.gems, 0);
    assert(outcome.time <= plan.limit);
    assert(
      sealSequenceLeg(
        state,
        run,
        outcome.clear
          ? "clear"
          : run.elapsed >= plan.limit
            ? "timeout"
            : "failed",
      ),
    );
    outcomes.push({
      kit,
      district: run.map,
      clear: outcome.clear,
      seconds: outcome.time,
      hp: Math.ceil(outcome.hp),
      level: outcome.level,
    });
  } while (state.status === "between");
  assert.equal(state.status, "complete");
  console.log(kit, state.status, state.splits);
}
console.table(outcomes);
