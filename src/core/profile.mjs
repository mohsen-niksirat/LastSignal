import { restoreDailyRecords } from "./daily.mjs";
import { emptyPatrolRecord, restorePatrolRecord } from "./patrol.mjs";
import { emptyCampaign, restoreCampaign } from "./campaign.mjs";
import { restoreGarage, MAX_BALANCE } from "./garage.mjs";
import { boundedInt } from "./storage.mjs";
import { canUseLoadout, starterId } from "../data/loadouts.mjs";

export const SAVE_KEY = "last-signal-v1";
export const BACKUP_LIMIT = 65536;
export const defaultSave = {
  ...restoreGarage({}),
  coins: 0,
  gems: 0,
  unlocked: 0,
  cleared: 0,
  points: 0,
  bestTime: [0, 0, 0],
  campaign: emptyCampaign(),
  patrolRecord: emptyPatrolRecord(),
  dailyRecords: [],
  loadout: starterId,
  muted: !0,
  musicOn: true,
  quality: "auto",
  steady: !1,
  readability: false,
  drillSlow: false,
  drill: [],
  coachOn: !0,
  seen: 0,
  dossiers: 0,
};
export function sanitizeSave(i) {
  if (!i || typeof i != "object" || Array.isArray(i))
    throw new TypeError("save");
  let t = (r) => boundedInt(i[r], MAX_BALANCE),
    n = boundedInt(i.unlocked, 2),
    s = boundedInt(i.cleared, 3);
  return {
    ...restoreGarage(i),
    coins: t("coins"),
    gems: t("gems"),
    unlocked: n,
    cleared: s,
    points: t("points"),
    bestTime: [0, 1, 2].map((r) =>
      boundedInt(Array.isArray(i.bestTime) ? i.bestTime[r] : 0, 35999),
    ),
    campaign: restoreCampaign(i.campaign, i.mirrorBestTime),
    patrolRecord: restorePatrolRecord(i.patrolRecord),
    dailyRecords: restoreDailyRecords(i.dailyRecords),
    loadout: canUseLoadout(i.loadout, s) ? i.loadout : starterId,
    muted: i.muted !== !1,
    musicOn: i.musicOn !== false,
    quality: ["auto", "low", "high", "2d"].includes(i.quality)
      ? i.quality
      : "auto",
    steady: i.steady === !0,
    readability: i.readability === true,
    drillSlow: i.drillSlow === true,
    drill: Array.isArray(i.drill)
      ? [
          ...new Set(
            i.drill.filter((n) => Number.isInteger(n) && n >= 0 && n < 12),
          ),
        ].sort((a, b) => a - b)
      : [],
    coachOn: i.coachOn !== !1,
    seen: boundedInt(i.seen, 7),
    dossiers: boundedInt(i.dossiers, 7),
  };
}

export function packBackup(save) {
  return JSON.stringify(
    { game: "last-signal", profile: sanitizeSave(save) },
    null,
    2,
  );
}
export function unpackBackup(text) {
  if (text.length > BACKUP_LIMIT) throw new TypeError("backup-size");
  const data = JSON.parse(text);
  if (
    data?.game !== "last-signal" ||
    !data.profile ||
    !Number.isInteger(data.profile.version)
  )
    throw new TypeError("backup-format");
  return sanitizeSave(data.profile);
}
