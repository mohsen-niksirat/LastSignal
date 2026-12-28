export const loadouts = {
  reach: {
    second: {
      requires: { pulse: 4, speed: 2 },
      name: "ضربانِ تندرو",
      description: "هنگام حرکت تند، فرستنده ۱۶٪ مکث کمتری بین شلیک‌ها دارد.",
    },
    name: "خطِ دور",
    icon: "➤",
    intent: "فاصله بگیر؛ پالس دوربرد راه فرار را باز می‌کند.",
    starter: { pulse: 2, drone: 0, nova: 0, speed: 0, armor: 0, magnet: 0 },
    gear: ["pulse", "speed", "armor", "magnet"],
    combo: {
      requires: { pulse: 3, magnet: 2 },
      name: "گیرندهٔ دوربرد",
      description:
        "پالسِ دور آسیب بیشتر می‌زند و نور تجربهٔ هدف را از دور می‌کشد.",
    },
  },
  guard: {
    second: {
      requires: { nova: 3, magnet: 2 },
      name: "گردابِ نشان‌ها",
      description:
        "پس از موج، تا لحظه‌ای نور تجربه از فاصلهٔ بیشتری جذب می‌شود.",
    },
    name: "محافظِ حلقه‌ای",
    icon: "⬡",
    intent: "نزدیک جمعیت بچرخ؛ پهپاد و موج، دورِ موتور را پاک می‌کنند.",
    starter: { pulse: 0, drone: 1, nova: 1, speed: 0, armor: 1, magnet: 0 },
    gear: ["drone", "nova", "speed", "armor", "magnet"],
    combo: {
      requires: { drone: 2, nova: 2 },
      name: "زرهِ پژواک",
      description:
        "هر موجی که به دشمن بخورد، ضربهٔ بعدی به بدنه را خنثی می‌کند.",
    },
  },
  relay: {
    second: {
      requires: { trap: 3, armor: 2 },
      name: "بازیافتِ القایی",
      description:
        "اصابت انفجارِ مین تا ۷ واحد بدنه را ترمیم می‌کند؛ هر ۴٫۵ ثانیه یک‌بار.",
    },
    name: "تله‌گذار",
    icon: "⌁",
    intent: "مسیرت را حلقه کن؛ مین پشت موتور می‌ماند و قوس دوردست را می‌زند.",
    starter: { coil: 1, trap: 1, speed: 0, armor: 0, magnet: 0 },
    gear: ["coil", "trap", "speed", "armor", "magnet"],
    firstPicks: [
      ["coil", "trap", "speed"],
      ["trap", "coil", "armor"],
    ],
    combo: {
      requires: { coil: 3, trap: 2 },
      name: "مدار زنجیره‌ای",
      description: "قوس به یک هدف اضافه می‌پرد و مین نزدیک را هم منفجر می‌کند.",
    },
  },
};
export const canUseLoadout = (id, cleared) =>
  isLoadout(id) && (id !== "relay" || cleared >= 1);
export const starterId = "reach";
export const isLoadout = (id) =>
  typeof id === "string" && Object.hasOwn(loadouts, id);
export const meetsRecipe = (recipe, ranks, next) =>
  Object.entries(recipe.requires).every(
    ([key, rank]) => (ranks[key] ?? 0) + Number(key === next) >= rank,
  );
export const comboReady = (id, ranks) => meetsRecipe(loadouts[id].combo, ranks);
