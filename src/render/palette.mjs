const districtGlow = ["#73ffcf", "#ffca85", "#d5a4ff"];

const groundBaseColors = ["#111d2c", "#2b2030", "#20162f"];

const groundTrimColors = ["#263b43", "#3b3036", "#33304c"];

const bulletColor = (i, rapid = false) =>
  rapid ? "#fff0a6" : i >= 4 ? "#ffc18d" : i >= 3 ? "#9cedff" : "#a0ffe0";

const Sd = ["#a7ffd1", "#92f3ff", "#c3abff", "#ffb4ec", "#b7faff", "#ffcd86"];

const renderRandom = (i) => () =>
  (i = (Math.imul(i, 1664525) + 1013904223) >>> 0) / 4294967296;

export {
  districtGlow,
  groundBaseColors,
  groundTrimColors,
  bulletColor,
  Sd,
  renderRandom,
};
