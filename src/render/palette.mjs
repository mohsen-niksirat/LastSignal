const districtGlow = ["#73ffcf", "#ffca85", "#d5a4ff"];

const groundBaseColors = ["#111d2c", "#2b2030", "#20162f"];

const groundTrimColors = ["#263b43", "#3b3036", "#33304c"];

const bulletColor = (i, rapid = false) =>
  rapid ? "#fff0a6" : i >= 4 ? "#ffc18d" : i >= 3 ? "#9cedff" : "#a0ffe0";

const Sd = ["#a7ffd1", "#92f3ff", "#c3abff", "#ffb4ec", "#b7faff", "#ffcd86"];

const renderRandom = (i) => () =>
  (i = (Math.imul(i, 1664525) + 1013904223) >>> 0) / 4294967296;

const parseHex = (hex) => {
  const value = parseInt(hex.slice(1), 16);
  return [(value >> 16) & 255, (value >> 8) & 255, value & 255];
};

const mixHex = (a, b, t) => {
  const [ar, ag, ab] = parseHex(a);
  const [br, bg, bb] = parseHex(b);
  const channel = (x, y) =>
    Math.round(x + (y - x) * t)
      .toString(16)
      .padStart(2, "0");
  return "#" + channel(ar, br) + channel(ag, bg) + channel(ab, bb);
};

export {
  districtGlow,
  groundBaseColors,
  groundTrimColors,
  bulletColor,
  Sd,
  renderRandom,
  mixHex,
};
