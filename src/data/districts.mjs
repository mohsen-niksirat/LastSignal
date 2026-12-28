import { towerDuty } from "./district-duties.mjs";
import { mirrorRoute } from "./mirror-route.mjs";

const districtRules = {
  stages: [
    {
      seconds: mirrorRoute.earliestBoss,
      route: "mirror",
      bossHp: 180,
      rewardCoins: 20,
      rewardGems: 1,
    },
    {
      seconds: 54,
      route: "clock",
      bossHp: 285,
      rewardCoins: 36,
      rewardGems: 2,
    },
    {
      seconds: towerDuty.earliestBoss,
      route: "tower",
      bossHp: 335,
      rewardCoins: 58,
      rewardGems: 4,
    },
  ],
  earlyXp: 6,
};

const districts = districtRules.stages.map((i) => ({
  duration: i.seconds,
  route: i.route,
  boss: i.bossHp,
  reward: [i.rewardCoins, i.rewardGems],
}));

const ARENA_SIZE = 49;

export { ARENA_SIZE, districtRules, districts };
