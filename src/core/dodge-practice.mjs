import { createBossAttack, inDanger } from "./boss.mjs";
import { bossPlans } from "../data/bosses.mjs";

const start = Object.freeze({
  x: 28.5,
  z: 24.5,
  radius: 0.94,
  label: "شروع هشدار",
});
// The second strike of a series comes from the side of wherever the player
// stopped, so it cannot be beaten by standing on the first answer.
const pace = (run) => (run?.drillSlow ? 1.4 : 1);
const followSource = (player, strike = 1, distance = 6) =>
  strike % 2
    ? { x: player.x - distance, z: player.z }
    : { x: player.x, z: player.z - distance };
export const dodgeLessons = [
  {
    plan: { ...bossPlans[0], series: 1 },
    map: 0,
    name: "نوار",
    source: { x: 22.8, z: 24.5 },
    seconds: 1.8,
    hint: "از کنار نوار بیرون برو، نه از طول آن.",
  },
  {
    plan: { ...bossPlans[1], series: 1 },
    map: 1,
    name: "حلقه",
    source: { x: 23, z: 24.5 },
    seconds: 1.85,
    hint: "وسط حلقه یا بیرون آن امن است. از نوار روشن فاصله بگیر.",
  },
  {
    plan: { ...bossPlans[2], series: 1 },
    map: 2,
    name: "جاروب",
    source: { x: 22.3, z: 24.5 },
    seconds: 2.14,
    hint: "از لبهٔ گوهٔ روشن بیرون برو. اینجا فقط یک جاروب می‌بینی.",
  },
  {
    plan: { shape: "disc", radius: 4.25 },
    map: 1,
    name: "دایره",
    source: start,
    seconds: 1.72,
    hint: "در هر جهت از دایرهٔ روشن بیرون برو.",
  },
  {
    plan: { ...bossPlans[0], series: 2, between: 0.62, shortWindup: 1.15 },
    map: 0,
    name: "زنجیره",
    source: { x: 22.8, z: 24.5 },
    seconds: 1.8,
    hint: "دو ضربهٔ پشت سر هم؛ بعد از ضربهٔ اول دوباره جای تازه بگیر.",
  },
  {
    plan: { ...bossPlans[1], series: 2, between: 0.56, shortWindup: 1.25 },
    map: 1,
    name: "زنجیرهٔ حلقه",
    source: { x: 23, z: 24.5 },
    seconds: 1.85,
    hint: "دو ناقوس پشت سر هم؛ بعد از اولی به مرکز یا بیرونِ حلقهٔ تازه برو.",
  },
  {
    plan: {
      ...bossPlans[2],
      series: 3,
      between: 0.6,
      shortWindup: 2.2,
      follow: 5,
      alternate: true,
    },
    map: 2,
    name: "زنجیرهٔ جاروب",
    source: { x: 22.3, z: 24.5 },
    seconds: 2.14,
    hint: "سه جاروب از سمت‌های مختلف؛ هر بار از گوهٔ تازه بیرون برو.",
  },
].map(Object.freeze);
export const dodgeLessonForShape = (shape) =>
  dodgeLessons.findIndex(
    (lesson) => lesson.plan.shape === shape && (lesson.plan.series ?? 1) === 1,
  );
export const dodgeLesson = (i) =>
  Number.isSafeInteger(i) ? (dodgeLessons[i] ?? null) : null;

export class DodgePractice {
  constructor(lesson) {
    this.lesson = lesson;
    this.stage = "ready";
    this.state = "warn";
    this.danger = null;
    this.remaining = 0;
    this.strike = 0;
    this.results = [];
    this.safe = null;
  }
  get series() {
    return Math.max(1, this.lesson.plan.series ?? 1);
  }
  marker() {
    return this.stage === "ready" ? start : null;
  }
  get hint() {
    if (this.stage === "ready")
      return "به حلقهٔ شروع برس. بعد از هشدار، از ناحیهٔ روشن بیرون برو.";
    if (this.stage === "between")
      return "ضربهٔ دوم می‌آید؛ همین حالا جای تازه بگیر.";
    return this.lesson.hint;
  }
  begin(run) {
    this.strike = 1;
    this.stage = "warning";
    this.remaining = this.lesson.seconds * pace(run);
    this.danger = createBossAttack(this.lesson.source, start, this.lesson.plan);
    run.notify("dodgeWarn", this.danger.shape);
  }
  update(run, dt) {
    if (this.stage === "ready") {
      const { x, z } = run.player;
      if (Math.hypot(x - start.x, z - start.z) > start.radius) return;
      this.begin(run);
      return;
    }
    if (this.stage !== "warning" && this.stage !== "between") return;
    this.remaining = Math.max(0, this.remaining - dt);
    if (this.remaining > 0) return;
    if (this.stage === "between") {
      this.strike++;
      this.stage = "warning";
      this.danger = createBossAttack(
        followSource(
          run.player,
          this.lesson.plan.alternate ? this.strike : 1,
          this.lesson.plan.follow ?? 6,
        ),
        run.player,
        this.lesson.plan,
      );
      this.remaining = (this.lesson.plan.shortWindup ?? 1.15) * pace(run);
      run.notify("dodgeWarn", this.danger.shape);
      return;
    }
    const missed = inDanger(this.danger, run.player);
    this.results.push(!missed);
    this.danger = null;
    if (this.strike < this.series) {
      this.stage = "between";
      this.remaining = this.lesson.plan.between ?? 0.62;
      run.notify("dodgeStrike", { strike: this.strike, safe: !missed });
      return;
    }
    this.stage = "result";
    this.safe = this.results.every(Boolean);
    run.notify("dodgeResult", this.safe);
  }
}
