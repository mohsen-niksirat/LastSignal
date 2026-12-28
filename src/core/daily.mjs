import { boundedInt } from "./storage.mjs";

const DAY_MS = 86400000;
const firstDay = Date.UTC(2000, 0, 1) / DAY_MS;
const lastDay = Date.UTC(2099, 11, 31) / DAY_MS;
const kits = ["reach", "guard", "relay"];
export const DAILY_LIMIT = 180;
export const DAILY_ARCHIVE = 7;
export const DAILY_RECORD_LIMIT = 21;
export const dailyGoals = [
  {
    id: "care",
    title: "بدنهٔ سالم",
    hint: "با حداکثر ۳ ضربه، مرحله را تمام کن.",
  },
  { id: "clear", title: "پاک‌سازی", hint: "در مسیر دست‌کم ۲۵ دشمن را دفع کن." },
  {
    id: "build",
    title: "ترکیب آماده",
    hint: "یکی از دو ترکیب این روش حمله را فعال کن.",
  },
];

export function localDay(date = new Date()) {
  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  return Number.isFinite(y) && y >= 2000 && y <= 2099
    ? Date.UTC(y, m, d) / DAY_MS
    : null;
}
export function dailyPlan(day) {
  if (!Number.isSafeInteger(day) || day < firstDay || day > lastDay)
    return null;
  const x = day - firstDay;
  const date = new Date(day * DAY_MS).toISOString().slice(0, 10);
  const map = x % 3;
  const kit = kits[(map + Math.floor(x / 3)) % kits.length];
  const goal = dailyGoals[(x + Math.floor(x / 9)) % dailyGoals.length];
  return {
    day,
    date,
    code: "LS-" + date.slice(2).replaceAll("-", ""),
    map,
    kit,
    goal,
    seed: (Math.imul(x + 1, 1664525) + 1013904223) >>> 0,
  };
}
export function dailyWeek(day = localDay()) {
  if (!dailyPlan(day)) return [];
  return Array.from({ length: DAILY_ARCHIVE }, (_, i) =>
    dailyPlan(day - i),
  ).filter(Boolean);
}
export function dailyGoalMet(run) {
  switch (run.daily?.goal.id) {
    case "care":
      return run.hitsTaken <= 3;
    case "clear":
      return run.kills >= 25;
    case "build":
      return Boolean(run.combo || run.second);
    default:
      return false;
  }
}
export function dailyScore(seconds, hits, goal) {
  return (
    Math.max(0, DAILY_LIMIT - seconds) * 5 +
    Math.max(0, 105 - hits * 7) +
    (goal ? 220 : 0)
  );
}
export function summarizeDaily(run) {
  if (!run.daily || !run.complete || run.defeated || run.elapsed > DAILY_LIMIT)
    return null;
  const seconds = Math.max(1, Math.ceil(run.elapsed));
  const hits = Math.min(99, run.hitsTaken);
  const goal = dailyGoalMet(run);
  return {
    day: run.daily.day,
    seconds,
    hits,
    goal,
    score: dailyScore(seconds, hits, goal),
  };
}
export function retainDailyRecord(records, current) {
  const previous = records.find((row) => row.day === current.day);
  if (
    previous &&
    (previous.score > current.score ||
      (previous.score === current.score && previous.seconds <= current.seconds))
  )
    return { records, improved: false };
  const next = [current, ...records.filter((row) => row.day !== current.day)]
    .sort((a, b) => b.day - a.day)
    .slice(0, DAILY_RECORD_LIMIT);
  return { records: next, improved: next.includes(current) };
}
export function restoreDailyRecords(raw) {
  if (!Array.isArray(raw)) return [];
  let records = [];
  for (const row of raw.slice(0, 60)) {
    if (!dailyPlan(row?.day)) continue;
    const seconds = boundedInt(row?.seconds, DAILY_LIMIT);
    if (!seconds) continue;
    const hits = boundedInt(row.hits, 99);
    const goal = row.goal === true;
    ({ records } = retainDailyRecord(records, {
      day: row.day,
      seconds,
      hits,
      goal,
      score: dailyScore(seconds, hits, goal),
    }));
  }
  return records;
}
