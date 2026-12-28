// World coordinates: x grows to the right and z grows downward on the map.
export const mirrorRoute = {
  wall: { z: 14, halfDepth: 0.39 },
  shortcut: { left: 14.8, right: 21.5 },
  bypass: { left: 33.5, right: 40.5 },
  gateCycle: { period: 12, openFor: 7 },
  parcel: { x: 22, z: 22, radius: 1.28 },
  express: {
    x: 17.1,
    z: 18.3,
    radius: 1.12,
    timeLimit: 13,
    coins: 8,
    repair: 26,
  },
  relay: { x: 24.5, z: 7, radius: 1.55 },
  earliestBoss: 36,
};
