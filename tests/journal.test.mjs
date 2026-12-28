import { test } from "node:test";
import assert from "node:assert/strict";
import { districtJournal } from "../src/core/journal.mjs";
import { sanitizeSave } from "../src/core/profile.mjs";

test("locked districts and unearned archives never surface route or story details", () => {
  const profile = sanitizeSave({ unlocked: 1, cleared: 0, dossiers: 4 });
  assert.equal(districtJournal(profile, 3), null);
  assert.equal(districtJournal(profile, 1).available, true);
  assert.equal(districtJournal(profile, 1).clue, null);
  const hidden = districtJournal(profile, 2);
  assert.equal(hidden.available, false);
  for (const key of ["fieldNote", "clue", "radio", "contract"])
    assert.equal(hidden[key], null);
});

test("journal reads earned progress, contract follow and records without changing profile", () => {
  const profile = sanitizeSave({
    unlocked: 1,
    cleared: 1,
    dossiers: 1,
    campaign: {
      times: [88, 0, 0],
      nightTimes: [95, 0, 0],
      mastery: [3],
      dispatchMask: 1,
    },
  });
  const before = structuredClone(profile);
  const mirror = districtJournal(profile, 0);
  assert(mirror.available && mirror.cleared && mirror.reach && mirror.guard);
  assert.equal(mirror.normal, 88);
  assert.equal(mirror.night, 95);
  assert.equal(mirror.relief, 0);
  assert(mirror.clue.length > 0 && mirror.radio.detail.length > 0);
  assert(mirror.contract.completed && mirror.contract.follow.length > 0);
  assert.deepEqual(profile, before);
});
