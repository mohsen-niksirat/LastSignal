const enemies = {
  archetypes: [
    { hp: 24, speed: 2.65, radius: 0.46, name: "ردگیر" },
    { hp: 48, speed: 1.54, radius: 0.63, name: "سنگین" },
    { hp: 15, speed: 3.67, radius: 0.46, name: "جهنده" },
    { hp: 70, speed: 2.1, radius: 0.62, name: "تکثیرشونده" },
    { hp: 110, speed: 1.8, radius: 1.15, name: "باس" },
    { hp: 29, speed: 3.34, radius: 0.48, name: "دورزن" },
    { hp: 90, speed: 2.48, radius: 0.81, name: "مزاحمِ فرکانس" },
  ],
  burst: { prep: 0.8, active: 0.45, speed: 1.9, rest: 3.4 },
  split: { maxNearby: 22, extra: 2, childHp: 12 },
};

const enemyHitColors = [
  "#ff777a",
  "#ffc681",
  "#c3a8ff",
  "#ff9cd2",
  "#ffc387",
  "#9cf3e4",
  "#ffbc65",
];

export { enemies, enemyHitColors };
