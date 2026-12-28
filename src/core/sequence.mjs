import { canUseLoadout, loadouts } from "../data/loadouts.mjs";

// A fixed trilogy with breaks only between legs. No save fields or currency.
const legs = [
  { bossAt: 23, bossHp: 148, limit: 75, seed: 17609 },
  { bossAt: 29, bossHp: 244, limit: 80, seed: 30271 },
  { bossAt: 33, bossHp: 315, limit: 90, seed: 49999 },
].map((leg, map) => Object.freeze({ ...leg, map }));
export const SEQUENCE_LEGS = legs.length;
export const SEQUENCE_REPAIR = 35;
export const sequenceLeg = (index) =>
  Number.isSafeInteger(index) ? (legs[index] ?? null) : null;

export function makeSequence(kit) {
  if (!canUseLoadout(kit, 3)) throw RangeError("Unknown sequence kit");
  return { kit, status: "ready", leg: 0, splits: [], carry: null };
}
export function launchSequenceLeg(session, run, skin) {
  if (session.status !== "ready" && session.status !== "between") return false;
  const leg = sequenceLeg(session.leg);
  run.reset(leg.map, skin, leg.seed, session.kit, false, {
    sequence: session.leg,
  });
  const carry = session.carry;
  if (carry) {
    const loadout = loadouts[session.kit];
    for (const gear of loadout.gear) run.weapons[gear] = carry.weapons[gear];
    run.level = carry.level;
    run.xp = carry.xp;
    run.xpNeed = carry.xpNeed;
    run.combo = carry.combo;
    run.second = carry.second;
    run.player.max = 100 + 14 * run.weapons.armor;
    run.player.hp = Math.min(run.player.max, carry.hp + SEQUENCE_REPAIR);
    run.player.circle = run.weapons.drone;
  }
  session.carry = null;
  session.status = "running";
  return true;
}
export function sealSequenceLeg(session, run, reason = "failed") {
  if (
    session.status !== "running" ||
    run.sequence?.map !== session.leg ||
    run.loadoutId !== session.kit
  )
    return false;
  if (reason !== "clear") {
    if (!run.defeated || !["timeout", "failed"].includes(reason)) return false;
    session.status = reason === "timeout" ? "timeout" : "failed";
    return true;
  }
  if (!run.complete || run.defeated || run.elapsed > run.sequence.limit)
    return false;
  session.splits.push({
    seconds: Math.max(1, Math.ceil(run.elapsed)),
    hits: run.hitsTaken,
    hp: Math.ceil(run.player.hp),
  });
  if (session.leg + 1 === SEQUENCE_LEGS) {
    session.status = "complete";
    return true;
  }
  session.carry = {
    hp: run.player.hp,
    level: run.level,
    xp: run.xp,
    xpNeed: run.xpNeed,
    combo: run.combo,
    second: run.second,
    weapons: { ...run.weapons },
  };
  session.leg++;
  session.status = "between";
  return true;
}
