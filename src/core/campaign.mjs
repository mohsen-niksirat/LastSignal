import { boundedInt } from "./storage.mjs";

const maps = [0, 1, 2];
export const emptyCampaign = () => ({
  times: [0, 0, 0],
  nightTimes: [0, 0, 0],
  reliefTimes: [0, 0, 0],
  mastery: [0, 0, 0],
  endings: 0,
  lastEnding: null,
  expressClear: false,
  dispatchMask: 0,
});
export function restoreCampaign(raw, priorMirrorBest = 0) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    const progress = emptyCampaign();
    progress.times[0] = boundedInt(priorMirrorBest, 35999);
    return progress;
  }
  return {
    times: maps.map((i) => boundedInt(raw.times?.[i], 35999)),
    nightTimes: maps.map((i) => boundedInt(raw.nightTimes?.[i], 35999)),
    reliefTimes: maps.map((i) => boundedInt(raw.reliefTimes?.[i], 35999)),
    mastery: maps.map((i) => boundedInt(raw.mastery?.[i], 3)),
    endings: boundedInt(raw.endings, 3),
    lastEnding: ["quiet", "broadcast"].includes(raw.lastEnding)
      ? raw.lastEnding
      : null,
    expressClear: raw.expressClear === true,
    dispatchMask: boundedInt(raw.dispatchMask, 7),
  };
}
export const canRunNight = (campaign) => campaign.mastery.includes(3);
export const reliefUnlocked = (campaign) => campaign.dispatchMask === 7;
export const masteryBit = (loadout) =>
  loadout === "guard" ? 2 : loadout === "reach" ? 1 : 0;
export function recordClear(campaign, run, seconds) {
  const map = run.map;
  if (!maps.includes(map)) throw RangeError("Unknown district");
  campaign.mastery[map] |= masteryBit(run.loadoutId);
  const times = run.relief
    ? campaign.reliefTimes
    : run.night
      ? campaign.nightTimes
      : campaign.times;
  const record = !times[map] || seconds < times[map];
  if (record) times[map] = seconds;
  if (run.delivery?.express === "done") campaign.expressClear = true;
  if (run.dispatch?.state === "complete") campaign.dispatchMask |= 1 << map;
  const choice = run.duty?.choice;
  if (choice === "quiet" || choice === "broadcast") {
    campaign.endings |= choice === "broadcast" ? 2 : 1;
    campaign.lastEnding = choice;
  }
  return record;
}
