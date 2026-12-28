export const clockDuty = {
  pads: [
    { x: 28.5, z: 24.5, radius: 2.3, kind: "chime", label: "ناقوس اول" },
    { x: 21.5, z: 16.5, radius: 2.3, kind: "chime", label: "ناقوس دوم" },
  ],
  hold: 1.35,
  period: 9,
  slowZone: { x: 24.5, z: 21.5, radius: 9.2, kind: "clockZone" },
  releaseTime: 3,
};
export const towerDuty = {
  receiver: {
    x: 24.5,
    z: 19.1,
    radius: 1.55,
    kind: "receiver",
    label: "گیرنده",
  },
  choices: [
    { x: 18.7, z: 14.2, radius: 1.7, kind: "quiet", label: "خاموشی" },
    { x: 30.3, z: 14.2, radius: 1.7, kind: "broadcast", label: "پخش صدا" },
  ],
  silence: { x: 24.5, z: 15.8, radius: 3.05, kind: "silence" },
  earliestBoss: 61,
};
