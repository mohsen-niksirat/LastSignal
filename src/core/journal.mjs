import { dispatches } from "../data/dispatch.mjs";
import { districtBriefs, radioScript, story } from "../data/story.mjs";

export function districtJournal(profile, index) {
  const stage = story.districts[index];
  if (!stage) return null;
  const cleared = index < profile.cleared;
  const available = cleared || index <= profile.unlocked;
  const fieldNote = available ? districtBriefs[index] : null;
  const clue = cleared ? stage.clue : null;
  const radio =
    available && profile.dossiers & (1 << index)
      ? {
          item: radioScript.districts[index].item,
          detail: radioScript.districts[index].detail,
        }
      : null;
  const contract = cleared
    ? {
        name: dispatches[index].name,
        condition: dispatches[index].condition,
        follow:
          profile.campaign.dispatchMask & (1 << index)
            ? dispatches[index].follow
            : null,
        completed: Boolean(profile.campaign.dispatchMask & (1 << index)),
      }
    : null;
  const mastery = profile.campaign.mastery[index];
  return {
    name: stage.name,
    cleared,
    available,
    fieldNote,
    clue,
    radio,
    contract,
    normal: cleared ? profile.campaign.times[index] : 0,
    night: cleared ? profile.campaign.nightTimes[index] : 0,
    relief: cleared ? profile.campaign.reliefTimes[index] : 0,
    reach: cleared && Boolean(mastery & 1),
    guard: cleared && Boolean(mastery & 2),
  };
}
