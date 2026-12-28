const score = {
  stages: [
    {
      bpm: 76,
      texture: "broken-relay",
      melodyVoice: "sine",
      percussion: {
        0: [108, 45, 0.12, 0.03, "sine"],
        5: [820, 270, 0.037, 0.017, "triangle"],
        8: [118, 48, 0.1, 0.025, "sine"],
        14: [740, 300, 0.042, 0.015, "triangle"],
      },
      accent: 2,
      accentVoice: "sine",
      melody: [59, 0, 0, 62, 0, 64, 0, 0],
      bass: [40, 40, 45, 40],
    },
    {
      bpm: 88,
      texture: "clockwork",
      melodyVoice: "triangle",
      percussion: {
        0: [152, 66, 0.11, 0.031, "sine"],
        2: [1150, 550, 0.032, 0.016, "triangle"],
        4: [960, 448, 0.035, 0.018, "triangle"],
        6: [1180, 560, 0.031, 0.016, "triangle"],
        8: [150, 68, 0.1, 0.03, "sine"],
        10: [1120, 540, 0.033, 0.015, "triangle"],
        12: [920, 440, 0.03, 0.018, "triangle"],
        14: [1180, 560, 0.033, 0.016, "triangle"],
      },
      accent: 0,
      accentVoice: "triangle",
      melody: [64, 68, 0, 71, 0, 68, 65, 0],
      bass: [40, 43, 45, 43],
    },
    {
      bpm: 100,
      texture: "tower-resonance",
      melodyVoice: "sine",
      percussion: {
        0: [86, 38, 0.17, 0.042, "triangle"],
        3: [162, 58, 0.079, 0.023, "sine"],
        6: [125, 54, 0.12, 0.03, "triangle"],
        8: [86, 38, 0.15, 0.042, "triangle"],
        11: [183, 63, 0.075, 0.024, "sine"],
        14: [138, 52, 0.12, 0.026, "triangle"],
      },
      accent: 3,
      accentVoice: "triangle",
      melody: [68, 69, 0, 71, 72, 0, 74, 71],
      bass: [45, 45, 43, 40],
    },
  ],
  cues: {
    pickup: [64, 68, 71],
    warning: [71, 65, 59],
    clue: [65, 68, 71, 76],
    install: [62, 69],
    evolution: [62, 69, 74, 78],
  },
};

// Original warning contours. Each has its own pulse rhythm and pitch direction.
const warningSounds = Object.freeze({
  lane: [
    [0, 66, 0.137],
    [0.145, 78, 0.128],
  ],
  annulus: [
    [0, 71, 0.085],
    [0.1, 66, 0.085],
    [0.22, 62, 0.16],
  ],
  sector: [
    [0, 64, 0.162],
    [0.095, 67, 0.172],
    [0.185, 73, 0.172],
  ],
  disc: [
    [0, 69, 0.068],
    [0.09, 69, 0.068],
    [0.18, 81, 0.13],
  ],
  generic: [
    [0, 71, 0.105],
    [0.116, 65, 0.115],
    [0.24, 59, 0.14],
  ],
});
export { score, warningSounds };
