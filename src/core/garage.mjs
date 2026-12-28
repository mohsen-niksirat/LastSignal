import { medals, skins, workshop } from "../data/garage.mjs";
import { boundedInt } from "./storage.mjs";

export const SAVE_VERSION = 5;
export const MAX_BALANCE = 999999;

export function restoreGarage(raw) {
  if (Number.isInteger(raw.version) && raw.version > SAVE_VERSION)
    throw new RangeError("future-save");
  const owned = [
    0,
    ...skins
      .filter(
        (item) =>
          item.id && Array.isArray(raw.skins) && raw.skins.includes(item.id),
      )
      .map((item) => item.id),
  ];
  return {
    version: SAVE_VERSION,
    skins: owned,
    equipped: owned.includes(raw.equipped) ? raw.equipped : 0,
    workshop: Object.fromEntries(
      workshop.map((item) => [
        item.id,
        boundedInt(raw.workshop?.[item.id], item.costs.length),
      ]),
    ),
    medals: medals
      .filter(
        (item) => Array.isArray(raw.medals) && raw.medals.includes(item.id),
      )
      .map((item) => item.id),
  };
}

// Shop and upgrade mutations are local economy operations only. Prices come from
// the built-in catalog, not the caller. This module never grants online ownership.
export function equipOrBuy(save, sku) {
  const item = skins.find((entry) => entry.sku === sku);
  if (!item) return false;
  if (!save.skins.includes(item.id)) {
    if (save[item.kind] < item.cost) return false;
    save[item.kind] -= item.cost;
    save.skins.push(item.id);
  }
  save.equipped = item.id;
  return true;
}

export function buyUpgrade(save, id) {
  const item = workshop.find((entry) => entry.id === id);
  if (!item) return false;
  const rank = save.workshop[id];
  const cost = item.costs[rank];
  if (cost === undefined || save.coins < cost) return false;
  save.coins -= cost;
  save.workshop[id] = rank + 1;
  return true;
}

export function awardMedals(save, run) {
  if (!run.complete) return [];
  const earned = [];
  for (const medal of medals) {
    if (save.medals.includes(medal.id) || !medal.achieved(run, save.campaign))
      continue;
    save.medals.push(medal.id);
    save.gems = Math.min(MAX_BALANCE, save.gems + medal.gems);
    earned.push(medal);
  }
  return earned;
}
