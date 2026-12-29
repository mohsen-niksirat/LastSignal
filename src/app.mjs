import {
  dodgeLesson,
  dodgeLessonForShape,
  dodgeLessons,
} from "./core/dodge-practice.mjs";
import {
  DAILY_LIMIT,
  dailyPlan,
  dailyWeek,
  localDay,
  dailyGoalMet,
  summarizeDaily,
  retainDailyRecord,
} from "./core/daily.mjs";
import {
  makeSequence,
  launchSequenceLeg,
  sealSequenceLeg,
  sequenceLeg,
  SEQUENCE_LEGS,
  SEQUENCE_REPAIR,
} from "./core/sequence.mjs";
import { PATROL_CLOSE, recordPatrol } from "./core/patrol.mjs";
import {
  BACKUP_LIMIT,
  SAVE_KEY,
  defaultSave,
  packBackup,
  sanitizeSave,
  unpackBackup,
} from "./core/profile.mjs";
import { medals, skins, workshop } from "./data/garage.mjs";
import { awardMedals, buyUpgrade, equipOrBuy } from "./core/garage.mjs";
import { dispatches } from "./data/dispatch.mjs";
import { canRunNight, recordClear, reliefUnlocked } from "./core/campaign.mjs";
import { canUseLoadout, loadouts, meetsRecipe } from "./data/loadouts.mjs";
import { districtJournal } from "./core/journal.mjs";
import { wavePlans } from "./data/waves.mjs";
import {
  coachCopy,
  districtBriefs,
  radioScript,
  story,
} from "./data/story.mjs";

import { makeEngineAudio, makeMusic } from "./audio/sound.mjs";

import { clamp } from "./core/math.mjs";

import { boundedInt, ProfileStore } from "./core/storage.mjs";

import { evolutions, upgrades } from "./data/upgrades.mjs";

import { Run } from "./core/run.mjs";

import { makeWebGLView } from "./render/webgl.mjs";

import { makeCanvasView } from "./render/canvas2d.mjs";

var byId = (i) => document.getElementById(i),
  numberFormatter = new Intl.NumberFormat("fa-IR"),
  formatNumber = (i) => numberFormatter.format(i),
  graphics = byId("gfx"),
  hud = byId("hud"),
  dialog = byId("dialog"),
  sheet = byId("sheet"),
  arena = byId("arena"),
  muteButton = byId("mute"),
  saveBanner = byId("saveStatus");
const dailyDate = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});
var loadedSave = new ProfileStore(
    SAVE_KEY,
    sanitizeSave,
    structuredClone(defaultSave),
  ),
  save = loadedSave.value,
  saveStatus = loadedSave.state,
  screen = "menu",
  districtIndex = 0,
  banked = !0,
  runCount = 0,
  newBest = !1,
  newMedals = [],
  garageTab = "workshop",
  pendingBackup = null,
  backupNote = "",
  upgradeChoices = [],
  noticeText = "",
  noticeUntil = 0,
  noticePriority = 0,
  lastHudAt = 0,
  wallTime = 0,
  lastFrameAt = performance.now(),
  accumulator = 0,
  interruption = null,
  lastRenderAt = 0,
  imageQuality = save.quality,
  slowFrameScore = 0,
  finalWarningShown = !1,
  shortViewport = matchMedia("(max-height: 570px)"),
  input = { keys: new Set(), pointer: null },
  reduceMotion = matchMedia("(prefers-reduced-motion: reduce)"),
  isReducedMotion = () => reduceMotion.matches || save.steady,
  run = new Run(onRunEvent),
  view,
  coachUntil = 0,
  coachText = "",
  radioUntil = 0,
  radioLine = null;
function upgradeDetails(i, t) {
  let e = upgrades[i],
    n = evolutions[i]?.[t];
  return {
    name: n?.[0] ?? e?.name,
    description: n?.[1] ?? e?.notes[t - 1],
    evolved: !!n,
  };
}
var qualityLabels = {
  auto: "خودکار",
  low: "سبک",
  high: "بالا",
  "2d": "سازگار",
};
function updateQualityLabel() {
  let i = view.type.startsWith("2D");
  ((byId("rendererStatus").textContent = view.type),
    (byId("quality").textContent =
      "تصویر: " + qualityLabels[i ? "2d" : imageQuality]));
}
function fallBackToCanvas() {
  view.type.startsWith("2D") ||
    (view.dispose(),
    (view = makeCanvasView(graphics)),
    updateQualityLabel(),
    announce("نمایش به حالت سازگار رفت؛ مرحله ادامه دارد."));
}
function rebuildView() {
  (view?.dispose(),
    (view =
      imageQuality === "2d"
        ? makeCanvasView(graphics)
        : makeWebGLView(graphics, imageQuality, fallBackToCanvas)),
    updateQualityLabel());
}
function updateMotion() {
  run.motion = !isReducedMotion() && !save.readability;
  if (!run.motion) {
    run.particles.reset();
    run.juice.hitStop = 0;
  }
  run.readable = save.readability;
  document.documentElement.dataset.readable = String(save.readability);
}
function clearInput() {
  let i = input.pointer;
  if (
    ((input.pointer = null),
    input.keys.clear(),
    (byId("stick").hidden = !0),
    i && graphics.hasPointerCapture?.(i.id))
  )
    try {
      graphics.releasePointerCapture(i.id);
    } catch {}
}
var saveMessages = {
  blocked:
    "ذخیره در این مرورگر در دسترس نیست؛ پیشرفت تا وقتی همین صفحه باز است می\u200Cماند.",
  invalid:
    "ذخیرهٔ پیشین خوانده نشد و دست‌نخورده می‌ماند. پیشرفت این صفحه فقط تا بستن آن باقی است؛ از گاراژ می‌توانی پشتیبان بگیری یا آگاهانه یک پشتیبان دیگر را جایگزین کنی.",
  conflict:
    "ذخیره بیرون از این صفحه تغییر کرد. برای جلوگیری از از دست رفتن پیشرفت، این صفحه روی آن نمی‌نویسد. اگر پیشرفت این صفحه را می‌خواهی، قبل از بارگذاری دوباره از گاراژ پشتیبان بگیر.",
  future:
    "این ذخیره برای نسخهٔ جدیدتری است. دست‌نخورده می‌ماند و پیشرفت این جلسه ذخیره نمی‌شود.",
};
function renderSaveStatus() {
  let i = byId("sheetTitle");
  ((saveBanner.hidden = saveStatus === "ok" || !i),
    (saveBanner.textContent = saveMessages[saveStatus] ?? ""),
    i ? i.after(saveBanner) : arena.parentElement.append(saveBanner));
}
function updateSaveStatus(state) {
  const changed = saveStatus !== state;
  saveStatus = state;
  renderSaveStatus();
  if (screen === "play" && changed && state !== "ok")
    announce(
      "روی ذخیرهٔ مرورگر نوشته نشد. پیشرفت این دور هنوز در همین صفحه است.",
      4,
      2,
    );
}
function persist() {
  updateSaveStatus(loadedSave.save(save));
}
window.addEventListener("storage", (event) => {
  if (event.key !== SAVE_KEY && event.key !== null) return;
  let raw;
  try {
    if (event.storageArea !== localStorage) return;
    raw = localStorage.getItem(SAVE_KEY);
  } catch {
    return;
  }
  const state = loadedSave.observe(raw);
  if (state === saveStatus) return;
  updateSaveStatus(state);
  if (screen === "backup") {
    pendingBackup = null;
    backupNote = "";
    renderScreen();
  }
});
function showCoach(i, t) {
  if (run.rewardless) return false;
  let e = { firstMove: 1, firstPickup: 2, firstUpgrade: 4 }[i];
  return !save.coachOn || districtIndex !== 0 || save.seen & e
    ? !1
    : ((save.seen |= e),
      persist(),
      t &&
        ((coachText = coachCopy[i]),
        (coachUntil = performance.now() + t * 1e3),
        (document.getElementById("announcer").textContent = coachText)),
      !0);
}
var audioContext = null,
  music = makeMusic(() => audioContext),
  engineAudio = makeEngineAudio(() => audioContext),
  waveSignal = byId("waveSignal");
function resumeAudio() {
  if (!save.muted)
    try {
      ((audioContext ??= new (
        window.AudioContext || window.webkitAudioContext
      )()),
        audioContext.state === "suspended" &&
          audioContext.resume().catch(() => {}));
    } catch {}
}
function playSound(i, t) {
  !save.muted &&
    screen === "play" &&
    engineAudio.cue(i, {
      rank: run.weapons.pulse,
      aim: run.player.fireDir,
      pan: typeof t === "number" ? t : t?.pan,
      kind: t?.kind,
      boss: t?.boss,
      type: t?.type,
    });
}
function element(i, t, e) {
  let n = document.createElement(i);
  return (t && (n.className = t), e !== void 0 && (n.textContent = e), n);
}
function append(i, t, e, n = sheet) {
  let s = element(i, t, e);
  return (n.append(s), s);
}
function title(i, t = "h2") {
  let e = append(t, "", i);
  return ((e.id = "sheetTitle"), e);
}
function button(i, t, e = sheet, n = "", s = !1) {
  let r = append("button", n, i, e);
  return (
    (r.type = "button"),
    (r.disabled = s),
    s ||
      r.addEventListener("click", () => {
        (resumeAudio(), t());
      }),
    r
  );
}
function actionBar() {
  return append("div", "actions");
}
function addMotionButton(i) {
  let t = button(
    save.steady ? "جلوه: کم" : "جلوه: خودکار",
    () => {
      ((save.steady = !save.steady),
        updateMotion(),
        persist(),
        renderScreen(),
        byId("motionMode")?.focus({ preventScroll: !0 }));
    },
    i,
  );
  ((t.id = "motionMode"),
    t.setAttribute("aria-pressed", String(save.steady)),
    t.setAttribute("aria-label", "کاهش جلوه\u200Cهای بصری"));
}
function addReadabilityButton(parent) {
  const control = button(
    save.readability ? "خوانایی: بالا" : "خوانایی: عادی",
    () => {
      save.readability = !save.readability;
      updateMotion();
      persist();
      renderScreen();
      byId("readability").focus({ preventScroll: true });
    },
    parent,
  );
  control.id = "readability";
  control.setAttribute("aria-pressed", String(save.readability));
}
function addDrillPaceButton(parent) {
  const control = button(
    save.drillSlow ? "مهلت تمرین: بلندتر" : "مهلت تمرین: عادی",
    () => {
      save.drillSlow = !save.drillSlow;
      persist();
      renderScreen();
      byId("drillPace").focus({ preventScroll: true });
    },
    parent,
  );
  control.id = "drillPace";
  control.setAttribute("aria-pressed", String(save.drillSlow));
  control.setAttribute("aria-label", "مهلت هشدار در تمرین جاخالی");
}
function addMusicButton(parent) {
  const musicToggle = button(
    save.musicOn ? "موسیقی: روشن" : "موسیقی: خاموش",
    () => {
      save.musicOn = !save.musicOn;
      if (!save.musicOn) music.pause();
      persist();
      renderScreen();
      byId("musicMode").focus({ preventScroll: true });
    },
    parent,
  );
  musicToggle.id = "musicMode";
  musicToggle.setAttribute("aria-pressed", String(save.musicOn));
}
function wallet(i = sheet) {
  let t = append("div", "wallet", void 0, i);
  return (
    append("strong", "coins", "\u25C8 " + formatNumber(save.coins) + " سکه", t),
    append("strong", "gems", "\u25C6 " + formatNumber(save.gems) + " الماس", t),
    save.points && append("span", "", "رکورد " + formatNumber(save.points), t),
    t
  );
}
var runSeconds = () => clamp(Math.ceil(run.elapsed), 1, 35999),
  formatClock = (i) =>
    String(Math.floor(i / 60)).padStart(2, "0") +
    ":" +
    String(i % 60).padStart(2, "0");
function renderRecap(i) {
  let t = append("div", "recap");
  for (let [e, n, s] of [
    ["زمان در مسیر", formatClock(runSeconds()), "runTime"],
    ["دشمن\u200Cهای دفع\u200Cشده", formatNumber(run.kills), ""],
    ["سکهٔ این مرحله", formatNumber(run.coins), "coins"],
    ["الماس این مرحله", formatNumber(run.gems), "gems"],
  ]) {
    let r = append("div", "", void 0, t);
    append("small", "", e, r);
    let a = append("bdi", s, n, r);
    s === "runTime" && (a.dir = "ltr");
  }
  i && newBest && append("small", "newBest", "✓ بهترین زمان این محله", t);
  for (const medal of newMedals)
    append(
      "small",
      "newBest",
      "◆ «" + medal.name + "» · +" + formatNumber(medal.gems) + " الماس",
      t,
    );
}
function tag(i) {
  append("div", "tag", i);
}
function help(i) {
  append("p", "textSmall", i);
}
function announce(i, t = 3, priority = 1) {
  const now = performance.now();
  if (screen === "play" && noticeUntil > now && priority < noticePriority)
    return;
  ((noticeText = i),
    (noticePriority = priority),
    (noticeUntil = now + t * 1e3),
    (byId("announcer").textContent = i));
}
function setScreen(i) {
  if (i === "play") interruption = null;
  if (i === "pause") {
    // Backgrounded tabs can stop animation frames before the next audio tick.
    music.tick(false, districtIndex, false);
    engineAudio.tick(false, false, 0);
  }
  ((screen = i),
    (document.body.dataset.screen = screen),
    clearInput(),
    renderScreen(),
    i === "codex" && (sheet.scrollTop = 0),
    i === "play"
      ? graphics.focus({ preventScroll: !0 })
      : sheet.focus({ preventScroll: !0 }));
}
const practiceCopy = {
  move: [
    "۱ از ۳ · حرکت",
    "انگشتت را روی زمین بگذار و به سوی حلقه بکش؛ یا کلیدهای جهت را بزن.",
  ],
  fire: ["۲ از ۳ · حملهٔ خودکار", "نزدیک هدف بمان؛ موتور خودش شلیک می‌کند."],
  pickup: [
    "۳ از ۳ · تجربه و ارتقا",
    "نشان تجربه را بردار و یک ارتقا انتخاب کن.",
  ],
  complete: ["✓ تمرین تمام شد", ""],
};
let setupBack = "menu";
function openSetup(back) {
  setupBack = back;
  setScreen("setup");
}
function launchPractice() {
  districtIndex = 0;
  run.reset(0, save.equipped, 83211, "reach", false, { practice: true });
  banked = true;
  newMedals = [];
  updateMotion();
  noticeText = "";
  noticeUntil = coachUntil = radioUntil = 0;
  setScreen("play");
  byId("announcer").textContent = practiceCopy.move[1];
}
let dodgeIndex = 0;
function openDodge(index = dodgeIndex) {
  dodgeIndex = index;
  setScreen("dodge");
}
function startDodge() {
  const lesson = dodgeLesson(dodgeIndex);
  if (!lesson) return;
  districtIndex = lesson.map;
  run.reset(lesson.map, save.equipped, 94711, "reach", false, {
    dodge: dodgeIndex,
  });
  run.drillSlow = save.drillSlow === true;
  banked = true;
  newMedals = [];
  updateMotion();
  noticeText = "";
  noticeUntil = coachUntil = radioUntil = lastHudAt = 0;
  noticePriority = 0;
  setScreen("play");
  byId("announcer").textContent = run.practice.hint;
}
function leavePractice(goToMission = false) {
  if (goToMission || setupBack === "story") showBriefing(0);
  else {
    run.reset(0, save.equipped, 1510, save.loadout);
    updateMotion();
    setScreen("menu");
  }
}
let nightShift = false;
let reliefMode = false;
let dispatchMode = false;
let newDispatch = false;
function showBriefing(i) {
  nightShift = false;
  reliefMode = false;
  dispatchMode = false;
  ((districtIndex = i),
    (finalWarningShown = !1),
    run.reset(i, save.equipped, 1510 + i * 1377, save.loadout),
    updateMotion(),
    setScreen("story"));
}
function startRun(patrol = false) {
  if (patrol) districtIndex = 1;
  newDispatch = false;
  newMedals = [];
  ((banked = !1),
    (newBest = !1),
    (finalWarningShown = !1),
    runCount++,
    (radioUntil = 0),
    (radioLine = null),
    run.reset(
      districtIndex,
      save.equipped,
      (10737 + runCount * 775 + districtIndex * 3083) >>> 0,
      save.loadout,
      !patrol && nightShift,
      {
        patrol,
        dispatch: !patrol && dispatchMode && save.cleared > districtIndex,
        relief: !patrol && reliefMode && reliefUnlocked(save.campaign),
        workshop: save.workshop,
        incident:
          !patrol &&
          save.cleared > districtIndex &&
          !dispatchMode &&
          !reliefMode,
      },
    ),
    updateMotion(),
    (noticeText = ""),
    (noticeUntil = 0),
    (noticePriority = 0),
    (coachUntil = 0),
    setScreen("play"),
    showCoach("firstMove", 7.5));
}
let selectedDaily = null;
let dailyResult = null;
function openDaily(day = localDay()) {
  selectedDaily = dailyPlan(day)?.day ?? localDay();
  setScreen("daily");
}
function startDaily(plan) {
  if (!plan || save.cleared < 3) return;
  dailyResult = null;
  newMedals = [];
  newBest = false;
  banked = true;
  districtIndex = plan.map;
  run.reset(plan.map, save.equipped, plan.seed, plan.kit, false, {
    daily: plan.day,
  });
  updateMotion();
  noticeText = "";
  noticeUntil = coachUntil = radioUntil = lastHudAt = 0;
  noticePriority = 0;
  finalWarningShown = true;
  setScreen("play");
}
function finishDaily(won) {
  dailyResult = won ? summarizeDaily(run) : null;
  if (dailyResult) {
    const next = retainDailyRecord(save.dailyRecords, dailyResult);
    newBest = next.improved;
    if (newBest) {
      save.dailyRecords = next.records;
      persist();
    }
  }
  if (won && !save.muted) music.cue("clue");
  setScreen("dailyResult");
}
let sequenceSession = null;
let sequenceKit = "reach";
function openSequence(kit = save.loadout) {
  if (save.cleared < 3) return;
  sequenceSession = null;
  sequenceKit = kit;
  setScreen("sequence");
}
function startSequence() {
  if (save.cleared < 3) return;
  sequenceSession = makeSequence(sequenceKit);
  nextSequenceLeg();
}
function nextSequenceLeg() {
  if (
    !sequenceSession ||
    !launchSequenceLeg(sequenceSession, run, save.equipped)
  )
    return;
  districtIndex = run.map;
  banked = true;
  newBest = false;
  newMedals = [];
  updateMotion();
  noticeText = "";
  noticeUntil = coachUntil = radioUntil = lastHudAt = 0;
  noticePriority = 0;
  finalWarningShown = true;
  setScreen("play");
}
function finishSequence(reason) {
  if (!sequenceSession || !sealSequenceLeg(sequenceSession, run, reason))
    return;
  if (reason === "clear" && !save.muted) music.cue("clue");
  setScreen(
    sequenceSession.status === "between" ? "sequenceBetween" : "sequenceResult",
  );
}
function bestRunTime() {
  return (
    reliefMode
      ? save.campaign.reliefTimes
      : nightShift
        ? save.campaign.nightTimes
        : save.campaign.times
  )[districtIndex];
}
function bankRun(i) {
  if (run.practice || run.rewardless) return;
  if (!banked && run.patrol) {
    banked = true;
    run.coins = i ? Math.min(90, run.coins) : 0;
    save.coins = boundedInt(save.coins + run.coins, 999999);
    if (i) {
      newBest = recordPatrol(save, run);
      newMedals = awardMedals(save, run);
    }
    persist();
    return;
  }
  if (!banked) {
    if (
      ((banked = !0),
      (save.coins = boundedInt(save.coins + run.coins, 999999)),
      (save.gems = boundedInt(save.gems + run.gems, 999999)),
      (save.points = boundedInt(Math.max(save.points, run.points), 999999)),
      i)
    ) {
      ((save.cleared = Math.max(save.cleared, districtIndex + 1)),
        (save.unlocked = Math.min(
          2,
          Math.max(save.unlocked, districtIndex + 1),
        )));
      const prior = save.campaign.dispatchMask;
      newBest = recordClear(save.campaign, run, runSeconds());
      newDispatch = prior !== save.campaign.dispatchMask;
      newMedals = awardMedals(save, run);
    }
    persist();
  }
}
function onRunEvent(i, t) {
  if (
    run.sequence &&
    (i === "clear" || i === "failed" || i === "sequenceTimeout")
  ) {
    finishSequence(i === "sequenceTimeout" ? "timeout" : i);
    return;
  }
  if (run.daily && (i === "clear" || i === "failed" || i === "dailyTimeout")) {
    finishDaily(i === "clear");
    return;
  }

  if (run.dodge) {
    if (i === "dodgeWarn") {
      updateHud();
      announce(run.practice.lesson.hint, 2.05, 4);
      if (!save.muted) music.cue("warning", t);
    }
    if (i === "dodgeResult") {
      if (t === true && !save.drill.includes(dodgeIndex)) {
        save.drill = [...save.drill, dodgeIndex].sort((a, b) => a - b);
        persist();
      }
      setScreen("dodgeResult");
    }
    return;
  }
  if (run.practice) {
    if (i === "practiceFire" || i === "practicePickup") {
      updateHud();
      byId("announcer").textContent = practiceCopy[run.practice.stage][1];
      if (!save.muted) music.cue("pickup");
      return;
    }
    if (i === "level") {
      upgradeChoices = ["pulse", "speed", "armor"];
      setScreen("upgrade");
      return;
    }
    playSound(i, t);
    return;
  }

  if (i === "patrolStation")
    announce(
      "⌁ ایستگاه «" +
        formatNumber(t + 1) +
        "» روشن شد · با عبور از دایره وصلش کن.",
      3.5,
    );
  if (i === "patrolLinked") {
    announce("✓ ایستگاه وصل شد · «" + formatNumber(t) + "» از ۳", 2.6);
    if (!save.muted) music.cue("pickup");
  }
  if (i === "patrolOpen") {
    announce("راه خروج باز است · داخل دایرهٔ سبز مکث کن.", 3.6, 3);
    if (!save.muted) music.cue("clue");
  }
  if (
    i === "patrolClear" ||
    i === "patrolTimeout" ||
    (i === "failed" && run.patrol)
  ) {
    if (i === "patrolClear" && !save.muted) music.cue("clue");
    bankRun(i === "patrolClear");
    setScreen("patrolResult");
    return;
  }

  if (i === "incidentReady")
    announce(
      "◇ اخلالگر شناسایی شد · برای نبرد اختیاری به نشان نارنجی برو.",
      3.6,
    );
  if (i === "incidentActive")
    announce(t.name + " فعال شد · ۲۷ ثانیه برای دفع آن", 3.3);
  if (i === "incidentWarn") announce(t.cue, 2, 4);
  if (i === "patrolSurge") announce("جهشِ ولتاژ · از دایرهٔ قرمز خارج شو", 2, 4);
  if (i === "incidentWon")
    announce("✓ مزاحم دفع شد · ۱۲ سکه و ترمیم بدنه", 3.4, 4);
  if (i === "incidentClosed")
    announce("مزاحم فرار کرد · مسیر اصلی هنوز باز است", 3);

  if (i === "dispatchReady") announce(t.voice, 5);
  if (i === "dispatchLoaded")
    announce(
      t.glyph + " «" + t.name + "» · ثبت شد، مأموریت اصلی را ادامه بده.",
      3.4,
    );
  if (i === "dispatchComplete") announce("✓ " + t.follow, 4.5);
  if (i === "dispatchMissed") announce(t.missed, 4);

  if (i === "clockChime")
    announce(
      t === 2
        ? "دو ناقوس روشن شد. ساعت‌بان نزدیک است."
        : "ناقوس اول روشن شد. به نشان بعدی برو.",
      3,
    );
  if (i === "towerMessage")
    announce("نیلوفر: صدا را پخش کن یا برج را خاموش کن. خودت انتخاب کن.", 4);
  if (i === "towerChoice")
    announce(
      t === "broadcast"
        ? "پیام پخش شد. دو ردگیر به برج آمدند."
        : "فرستنده خاموش شد. پیش از نبرد، بدنه ترمیم می‌شود.",
      4,
    );
  if (i === "bossOpen") announce("فرصت حمله · محافظ باس افتاد", 2, 4);
  if (i === "bossWarn") {
    run.lastWarnShape = t?.shape ?? null;
    announce(t.name + " · " + t.hint, 2.35, 4);
  }
  if (i === "incidentWarn") run.lastWarnShape = t?.shape ?? null;
  if (i === "patrolSurge") run.lastWarnShape = "disc";
  if (i === "loadoutCombo" || i === "secondCombo")
    announce("✦ ترکیب فعال شد: " + t.name, 4, 3);
  if (i === "shieldBlock") announce("زره پژواک ضربه را گرفت", 1.2);
  if (i === "parcelReady")
    announce("بسته روی موتور است. به ایستگاه آن‌سوی گیت برو.", 3);
  if (i === "expressStarted")
    announce("سفارش فوری فعال شد! پیش از تمام شدن وقت، بسته را برسان.", 3);
  if (i === "expressMissed")
    announce("وقت سفارش فوری تمام شد؛ تحویل عادی هنوز باز است.", 3);
  if (i === "parcelDelivered") {
    announce(
      t
        ? run.rewardless
          ? "تحویل فوری: بدنه ترمیم شد"
          : "تحویل فوری: ۸ سکه و ترمیم بدنه"
        : "بسته رسید. حالا نوبت آینه‌بان است.",
      4,
    );
    if (!save.muted) music.cue("clue");
  }
  if (
    (!save.muted && i === "repairDrop"
      ? music.cue("pickup")
      : !save.muted &&
          (i === "bossWarn" || i === "incidentWarn" || i === "patrolSurge")
        ? music.cue(
            "warning",
            t?.shape ?? (i === "patrolSurge" ? "disc" : undefined),
          )
        : !save.muted && i === "clear"
          ? music.cue("clue")
          : playSound(i, t),
    i === "clear" && (bankRun(!0), setScreen("clear")),
    i === "failed" && (bankRun(!1), setScreen("failed")),
    i === "level" &&
      ((upgradeChoices = run.options()),
      showCoach("firstUpgrade", 0),
      setScreen("upgrade")),
    i === "xpNearby" && showCoach("firstPickup", 5.5),
    i === "repairDrop" && announce("بدنه با قطعهٔ سبز ترمیم شد.", 1.8),
    i === "repairCache" && announce("پشتیبان \xB7 قطعهٔ سبز را بردار.", 3.6),
    i === "wave")
  ) {
    announce(
      t?.repair
        ? "فرصت کوتاه · نشان سبز را بردار"
        : "موج " + formatNumber(run.wave) + " · " + t?.name,
    );
    let e = radioScript.districts[districtIndex].signal[run.wave - 2];
    !run.patrol &&
      !run.sequence &&
      e &&
      ((radioLine = e), (radioUntil = performance.now() + 8800));
  }
  if (
    (i === "cacheSpawn" &&
      announce("نشان بنفش پیدا شد \xB7 سرنخ اختیاری", 3.35),
    i === "cacheOpen" &&
      ((save.dossiers |= 1 << districtIndex),
      persist(),
      announce("ثبت شد: " + radioScript.districts[districtIndex].item, 3.7)),
    i === "boss" && (radioUntil = 0),
    i === "boss" &&
      announce("خطر \xB7 " + story.districts[districtIndex].boss, 4),
    i === "upgradeChosen")
  ) {
    let e = upgradeDetails(t, run.weapons[t]);
    announce((e.evolved ? "تغییر شکل \xB7 " : "نصب شد \xB7 ") + e.name);
  }
}
function renderPresets() {
  const presets = append("div", "loadoutPicker");
  presets.setAttribute("aria-label", "روش حمله");
  for (const [id, preset] of Object.entries(loadouts)) {
    const available = canUseLoadout(id, save.cleared);
    const entry = button(
      "",
      () => {
        save.loadout = id;
        persist();
        renderScreen();
        byId("preset-" + id).focus();
      },
      presets,
      "preset",
      !available,
    );
    entry.id = "preset-" + id;
    entry.setAttribute("aria-pressed", String(save.loadout === id));
    entry.setAttribute(
      "aria-label",
      preset.name +
        " · " +
        (available ? preset.intent : "پس از اولین فتح باز می‌شود"),
    );
    append(
      "strong",
      "",
      (available ? preset.icon : "◌") + "  " + preset.name,
      entry,
    );
    append(
      "small",
      "",
      available ? preset.intent : "پس از اولین فتح باز می‌شود.",
      entry,
    );
  }
  append("small", "loadoutNote", loadouts[save.loadout].intent);
}
let journalBack = "menu",
  journalTab = "districts",
  journalDistrict = 0,
  journalKit = "reach";
const journalTabs = {
  current: "این دور",
  districts: "محله‌ها",
  builds: "روش حمله",
  archive: "بایگانی",
};
function openJournal(back) {
  journalBack = back;
  journalTab = back === "pause" ? "current" : "districts";
  journalDistrict = back === "menu" ? save.unlocked : districtIndex;
  journalKit = back === "pause" ? run.loadoutId : save.loadout;
  setScreen("codex");
}
function closeJournal() {
  setScreen(journalBack);
  byId(
    { menu: "codex", story: "briefingJournal", pause: "pauseJournal" }[
      journalBack
    ],
  )?.focus({ preventScroll: true });
}
function selectJournal(value, assign, id) {
  assign(value);
  renderScreen();
  sheet.scrollTop = 0;
  byId(id)?.focus({ preventScroll: true });
}
function journalChoice(parent, id, key, label, selected, assign) {
  const control = button(label, () => selectJournal(key, assign, id), parent);
  control.id = id;
  control.setAttribute("aria-pressed", String(selected === key));
}
function journalCard(heading, content) {
  const entry = append("section", "journalCard");
  append("h3", "", heading, entry);
  if (content) append("p", "", content, entry);
  return entry;
}
function journalTime(parent, label, seconds) {
  const line = append("div", "journalTime", label, parent);
  const number = append("bdi", "", formatClock(seconds), line);
  number.dir = "ltr";
}
function renderJournal() {
  const top = append("header", "journalTop");
  const header = append("div", "", void 0, top);
  append(
    "div",
    "tag",
    journalBack === "pause" ? "موتور در مکث" : "گزارش پیک",
    header,
  );
  const heading = append("h2", "", "دفتر آوا", header);
  heading.id = "sheetTitle";
  button(
    journalBack === "pause"
      ? "بازگشت به مکث"
      : journalBack === "story"
        ? "بازگشت به مأموریت"
        : "نقشهٔ شهر",
    closeJournal,
    top,
  ).id = "journalBack";
  const tabs = append("nav", "journalNav journalTabs");
  tabs.dataset.live = String(journalBack === "pause");
  tabs.setAttribute("aria-label", "بخش‌های دفتر آوا");
  for (const [key, label] of Object.entries(journalTabs)) {
    if (key === "current" && journalBack !== "pause") continue;
    journalChoice(
      tabs,
      "journal-tab-" + key,
      key,
      label,
      journalTab,
      (value) => {
        journalTab = value;
      },
    );
  }
  if (journalTab === "current") {
    updateRouteHud(true);
    const route = byId("routeHud");
    const main = run.boss
      ? "باس را شکست بده."
      : !route.hidden
        ? byId("routeGoal").textContent
        : "به حرکت ادامه بده و از موج جان سالم به در ببر.";
    const entry = journalCard("هدف همین دور", main);
    if (!route.hidden) {
      for (const id of ["routeGate", "dispatchGoal"]) {
        const line = byId(id);
        if (!line.hidden && line.textContent)
          append("p", "", line.textContent, entry);
      }
    }
    if (run.daily) {
      append("p", "", "امتیاز اضافه: " + run.daily.goal.hint, entry);
      journalTime(
        entry,
        "مهلت مسیر روز",
        Math.max(0, Math.ceil(DAILY_LIMIT - run.elapsed)),
      );
    }
    if (run.sequence)
      journalTime(
        entry,
        "مهلت ایستگاه",
        Math.max(0, Math.ceil(run.sequence.limit - run.elapsed)),
      );
    if (run.incident?.state === "active")
      append("p", "", "مزاحم فرکانس هنوز فعال است.", entry);
    if (!run.practice)
      append(
        "p",
        "journalCaption",
        "روش حملهٔ این دور: " + loadouts[run.loadoutId].name,
      );
    return;
  }
  if (journalTab === "builds") {
    const picks = append("div", "journalNav journalSubnav");
    picks.setAttribute("aria-label", "انتخاب روش حمله برای مطالعه");
    for (const [id, kit] of Object.entries(loadouts))
      journalChoice(
        picks,
        "journal-kit-" + id,
        id,
        kit.name,
        journalKit,
        (value) => {
          journalKit = value;
        },
      );
    const kit = loadouts[journalKit];
    if (
      !canUseLoadout(journalKit, save.cleared) &&
      !(journalBack === "pause" && run.loadoutId === journalKit)
    ) {
      journalCard(kit.name, "پس از اولین فتح باز می‌شود.");
      return;
    }
    journalCard(kit.name, kit.intent);
    for (const [index, recipe] of [kit.combo, kit.second].entries()) {
      const entry = journalCard(recipe.name, recipe.description);
      const live =
        journalBack === "pause" &&
        !run.practice &&
        run.loadoutId === journalKit;
      if (live && (index === 0 ? run.combo : run.second))
        append("strong", "journalState", "✓ در این دور فعال است", entry);
      const list = append("ul", "journalRanks", void 0, entry);
      for (const [part, target] of Object.entries(recipe.requires)) {
        const rank = run.weapons[part] ?? 0;
        append(
          "li",
          "",
          upgrades[part].name +
            " · سطح " +
            formatNumber(target) +
            (live ? " · اکنون " + formatNumber(rank) : ""),
          list,
        );
      }
    }
    return;
  }
  const picks = append("div", "journalNav journalSubnav");
  picks.setAttribute("aria-label", "محلهٔ دفتر آوا");
  for (const [index, stage] of story.districts.entries())
    journalChoice(
      picks,
      "journal-stage-" + index,
      index,
      stage.name,
      journalDistrict,
      (value) => {
        journalDistrict = value;
      },
    );
  const info = districtJournal(save, journalDistrict);
  if (journalTab === "archive") {
    journalCard(
      info.name,
      info.clue ?? "یادداشت داستانی پس از پایان این فصل باز می‌شود.",
    );
    if (info.contract?.follow)
      journalCard(info.contract.name, info.contract.follow);
    if (info.radio) journalCard(info.radio.item, info.radio.detail);
    else
      append("p", "journalCaption", "سرنخ اختیاری این محله هنوز ثبت نشده است.");
    append(
      "p",
      "journalCaption",
      "پایان‌های ثبت‌شده: " +
        formatNumber(
          +Boolean(save.campaign.endings & 1) +
            +Boolean(save.campaign.endings & 2),
        ) +
        " از ۲",
    );
    return;
  }
  const entry = journalCard(
    info.name,
    info.fieldNote ?? "این محله هنوز باز نشده است.",
  );
  if (!info.available) return;
  append(
    "strong",
    "journalState",
    info.cleared ? "✓ فتح شده" : "آمادهٔ مأموریت",
    entry,
  );
  if (info.normal) journalTime(entry, "بهترین زمان عادی", info.normal);
  if (info.night) journalTime(entry, "بهترین زمان شیفت شب", info.night);
  if (info.relief) journalTime(entry, "بهترین زمان پیک امداد", info.relief);
  if (info.cleared) {
    append(
      "p",
      "",
      "اگر بدون قرارداد و پیک امداد برگردی، نشان نارنجی مسیرِ نبرد اختیاری با مزاحم فرکانس را باز می‌کند.",
      entry,
    );
    const mastery = journalCard(
      "نشان شیفت شب",
      "یک محله را با هر دو روش زیر تمام کن تا شیفت شب باز شود.",
    );
    append(
      "p",
      "",
      (info.reach ? "✓ " : "◌ ") +
        loadouts.reach.name +
        " · " +
        (info.guard ? "✓ " : "◌ ") +
        loadouts.guard.name,
      mastery,
    );
  }
  if (info.contract) {
    const contract = journalCard(info.contract.name, info.contract.condition);
    append(
      "strong",
      "journalState",
      info.contract.completed
        ? "✓ قرارداد ثبت شده است"
        : "اختیاری · از صفحهٔ ورود محله فعال کن",
      contract,
    );
  }
  if (journalBack === "menu")
    button(
      "نمایش مأموریت",
      () => showBriefing(journalDistrict),
      actionBar(),
      "primary",
    ).id = "journalBriefing";
}

function renderCityMenu() {
  const hero = append("header", "cityHero");
  hero.append(byId("cityTitleArt").content.cloneNode(true));
  const storyBlock = append("div", "cityStory", void 0, hero);
  append("div", "tag", "پروندهٔ خاموشی · نسخهٔ ۳٫۱۹", storyBlock);
  const heading = append("h1", "", "سیگنال آخر", storyBlock);
  heading.id = "sheetTitle";
  append("p", "cityPitch", story.pitch, storyBlock);
  const panel = append("div", "cityControl");
  const routeHeader = append("div", "cityLabel", void 0, panel);
  append("h2", "", "نقشهٔ شهر", routeHeader);
  append(
    "span",
    "",
    formatNumber(save.cleared) + " از ۳ محله فتح شد",
    routeHeader,
  );
  const list = append("nav", "routes cityRoutes", void 0, panel);
  list.setAttribute("aria-label", "محله‌های داستان");
  const completed = save.cleared >= 3;
  const next = completed ? 2 : save.unlocked;
  for (const [index, stage] of story.districts.entries()) {
    const won = index < save.cleared;
    const ready = won || index <= save.unlocked;
    const card = button(
      "",
      () => showBriefing(index),
      list,
      "route cityStop",
      !ready,
    );
    card.dataset.stage = String(index);
    card.dataset.state = won ? "clear" : ready ? "ready" : "locked";
    if (ready && !won && index === next)
      card.setAttribute("aria-current", "step");
    append("span", "cityStopGlyph", ["◇", "◷", "⌁"][index], card).setAttribute(
      "aria-hidden",
      "true",
    );
    append("strong", "", stage.name, card);
    append(
      "small",
      "",
      won ? "✓ فتح شده" : ready ? "آمادهٔ مأموریت" : "◌ بسته",
      card,
    );
  }
  const entry = append("div", "cityEntry", void 0, panel);
  button(
    completed
      ? "بازپخش تپهٔ فرستنده"
      : next > 0
        ? "ورود به " + story.districts[next].name
        : coachCopy.launcher,
    () => showBriefing(next),
    entry,
    "primary",
  ).id = "start";
  if (!completed)
    button("تمرین و تنظیمات", () => openSetup("menu"), entry).id = "openSetup";
  if (completed) {
    const challenges = append("div", "cityChallenges", void 0, panel);
    append("h3", "", "بعد از داستان", challenges);
    const choices = append("div", "cityChallengeButtons", void 0, challenges);
    button("گشت خاموشی", () => setScreen("patrol"), choices).id = "patrol";
    button("مسیر روز", () => openDaily(), choices).id = "daily";
    button("رلهٔ شهر", () => openSequence(), choices).id = "sequence";
  }
  const utilities = append("nav", "cityUtilities", void 0, panel);
  utilities.setAttribute("aria-label", "دفتر و تنظیمات بازی");
  button("گاراژ", () => setScreen("store"), utilities).id = "garage";
  button("دفتر آوا", () => openJournal("menu"), utilities).id = "codex";
  button("نشان‌ها", () => setScreen("medals"), utilities).id = "medals";
  if (completed)
    button("تمرین و تنظیمات", () => openSetup("menu"), utilities).id =
      "openSetup";
  wallet(panel);
}

function renderSequenceIntro() {
  tag("بعد از داستان · سه ایستگاه پشت سر هم");
  title("رلهٔ شهر");
  append(
    "p",
    "",
    "بسته را در کوچه‌آینه برسان، ناقوس‌های میدان را روشن کن و از تپهٔ فرستنده عبور کن. در هر ایستگاه باس را پیش از پایان مهلت شکست بده.",
  );
  const plan = append("ol", "sequenceList");
  for (let index = 0; index < SEQUENCE_LEGS; index++) {
    journalTime(
      append("li", "", void 0, plan),
      story.districts[index].name,
      sequenceLeg(index).limit,
    );
  }
  append(
    "p",
    "textSmall",
    "همان روش حمله و همهٔ ارتقاهای این دور را با خودت می‌بری. بین ایستگاه‌ها ۳۵ واحد بدنه ترمیم می‌شود. دور در مرورگر ذخیره نمی‌شود و سکه یا جایزهٔ داستانی ندارد.",
  );
  const kits = append("div", "journalNav journalSubnav");
  kits.setAttribute("aria-label", "روش حمله برای این رله");
  for (const [id, kit] of Object.entries(loadouts)) {
    journalChoice(
      kits,
      "sequence-kit-" + id,
      id,
      kit.name,
      sequenceKit,
      (value) => {
        sequenceKit = value;
      },
    );
  }
  const actions = actionBar();
  button("شروع از کوچه‌آینه", startSequence, actions, "primary").id =
    "sequenceStart";
  button("نقشهٔ شهر", () => setScreen("menu"), actions).id = "sequenceBack";
}
function renderSequenceOutcome() {
  const state = sequenceSession;
  if (!state) return;
  const between = state.status === "between";
  const complete = state.status === "complete";
  tag("رلهٔ شهر · " + loadouts[state.kit].name);
  title(
    between
      ? "ایستگاه بعدی آماده است"
      : complete
        ? "✓ رلهٔ شهر تمام شد"
        : "رله ناتمام ماند",
  );
  if (between) {
    const repair = Math.min(SEQUENCE_REPAIR, run.player.max - state.carry.hp);
    append(
      "p",
      "",
      "توقف در مسیر · " +
        story.districts[state.leg].name +
        " بعدی است. " +
        (repair > 0
          ? "در ورود «" +
            formatNumber(Math.floor(repair)) +
            "» واحد بدنه ترمیم می‌شود."
          : "بدنه پر است."),
    );
  } else if (!complete) {
    append(
      "p",
      "",
      state.status === "timeout"
        ? "مهلت ایستگاه تمام شد. برای تکرار، از کوچه‌آینه شروع کن."
        : "موتور از حرکت ایستاد. برای تکرار، از کوچه‌آینه شروع کن.",
    );
  }
  const plan = append("ol", "sequenceList");
  for (const [index, row] of state.splits.entries()) {
    journalTime(
      append("li", "", void 0, plan),
      "✓ " + story.districts[index].name,
      row.seconds,
    );
  }
  if (complete)
    journalTime(
      plan,
      "مجموع زمان سه ایستگاه",
      state.splits.reduce((sum, row) => sum + row.seconds, 0),
    );
  const actions = actionBar();
  if (between)
    button("ورود به ایستگاه بعدی", nextSequenceLeg, actions, "primary").id =
      "sequenceNext";
  else
    button("رلهٔ تازه", () => openSequence(state.kit), actions, "primary").id =
      "sequenceRetry";
  button(
    between ? "رها کردن رله" : "نقشهٔ شهر",
    () => {
      sequenceSession = null;
      setScreen("menu");
    },
    actions,
  ).id = "sequenceBack";
}
function appendPracticePrompt(shape) {
  const drill = dodgeLessonForShape(shape);
  const row = append("p", "practicePrompt", "این هشدار را بی‌خطر تمرین کن: ");
  const action = button(
    "تمرین همین هشدار",
    () => openDodge(drill),
    row,
    "inline",
  );
  action.id = "practiceShape";
  return row;
}
function renderDodge() {
  const lesson = dodgeLesson(dodgeIndex);
  if (screen === "dodgeResult") {
    tag("تمرین جاخالی · " + lesson.name);
    const strikes = run.practice.results.length;
    const clean = run.practice.results.filter(Boolean).length;
    title(
      run.practice.safe
        ? strikes > 1
          ? "✓ هر " + formatNumber(strikes) + " ضربه را جا خالی دادی"
          : "✓ بیرون از خطر"
        : strikes > 1
          ? formatNumber(clean) +
            " از " +
            formatNumber(strikes) +
            " ضربه جا خالی شد"
          : "هنوز در ناحیهٔ خطر بودی",
    );
    append(
      "p",
      "",
      run.practice.safe
        ? strikes > 1
          ? "هر ضربه را جدا دیدی و هر بار جای تازه گرفتی. زنجیره در نبرد شب هم همین‌طور می‌آید."
          : "وقتی ضربه فرود آمد، در جای امن بودی. می‌توانی مدل بعدی را امتحان کنی."
        : lesson.hint + " این تمرین به بدنه آسیب نمی‌زند.",
    );
    const actions = actionBar();
    if (run.practice.safe && dodgeIndex + 1 < dodgeLessons.length)
      button(
        "هشدار بعدی",
        () => openDodge(dodgeIndex + 1),
        actions,
        "primary",
      ).id = "dodgeNext";
    button(
      "تکرار همین هشدار",
      startDodge,
      actions,
      run.practice.safe ? "" : "primary",
    ).id = "dodgeAgain";
    button("انتخاب هشدار", () => openDodge(), actions).id = "dodgeChoose";
    return;
  }
  tag("تمرین اختیاری · بدون آسیب یا جایزه");
  title("تمرین جاخالی");
  append(
    "p",
    "",
    "یک شکل را انتخاب کن. حرکت کن تا به حلقهٔ شروع برسی. بعد از هشدار، قبل از پایان مهلت از ناحیهٔ روشن بیرون برو. می‌توانی بی‌خطر تکرار کنی.",
  );
  const picks = append("div", "journalNav dodgePicks");
  picks.setAttribute("aria-label", "نوع هشدار برای تمرین");
  for (const [index, entry] of dodgeLessons.entries())
    journalChoice(
      picks,
      "dodge-pick-" + index,
      index,
      (save.drill.includes(index) ? "✓ " : "") + entry.name,
      dodgeIndex,
      (value) => {
        dodgeIndex = value;
      },
    );
  help(lesson.hint);
  const actions = actionBar();
  button("شروع تمرین", startDodge, actions, "primary").id = "dodgeStart";
  button("تمرین و تنظیمات", () => setScreen("setup"), actions).id = "dodgeBack";
}

function renderScreen() {
  let i = screen === "play";
  document.body.dataset.practice = String(Boolean(run.practice));
  document.body.dataset.daily = String(run.rewardless);
  if (
    ((byId("pause").disabled = !["play", "pause"].includes(screen)),
    (byId("pause").textContent = screen === "pause" ? "\u25B7" : "\u2161"),
    byId("pause").setAttribute(
      "aria-label",
      screen === "pause" ? "ادامهٔ بازی" : "مکث",
    ),
    (muteButton.textContent = save.muted ? "صدا: خاموش" : "صدا: روشن"),
    muteButton.setAttribute("aria-pressed", String(!save.muted)),
    muteButton.setAttribute(
      "aria-label",
      save.muted ? "روشن\u200Cکردن صدا" : "خاموش\u200Cکردن صدا",
    ),
    (hud.hidden = !["play", "upgrade", "pause"].includes(screen)),
    (dialog.hidden = i),
    (dialog.dataset.screen = screen),
    (sheet.className = "sheet " + screen),
    sheet.replaceChildren(),
    i)
  ) {
    (renderSaveStatus(), updateHud());
    return;
  }
  if (screen === "menu") {
    renderCityMenu();
  } else if (screen === "setup") {
    tag("بدون تایمر، آسیب یا سکه");
    title("تمرین و تنظیمات");
    append(
      "p",
      "",
      "موتور را بران، شلیکِ خودکار را ببین و اولین ارتقا را امتحان کن. تمرین روی پیشرفت داستان اثری ندارد.",
    );
    const preferences = append("div", "actions setupPrefs");
    addReadabilityButton(preferences);
    addMotionButton(preferences);
    addMusicButton(preferences);
    addDrillPaceButton(preferences);
    const actions = actionBar();
    button("شروع تمرین", launchPractice, actions, "primary").id =
      "startPractice";
    button("تمرین جاخالی", () => openDodge(), actions).id = "openDodge";
    button("بازگشت", () => setScreen(setupBack), actions).id = "setupBack";
  } else if (screen === "dodge" || screen === "dodgeResult") {
    renderDodge();
  } else if (screen === "practiceResult") {
    tag("✓ هر سه گام کامل شد");
    title("آمادهٔ مأموریت");
    append(
      "p",
      "",
      "می‌توانی یک‌انگشتی حرکت کنی، در برد هدف بمانی و نشان تجربه بگیری. در داستان، اول بسته را بردار و بعد به ایستگاه آن‌سوی گیت برسان.",
    );
    const actions = actionBar();
    button(
      "رفتن به کوچه‌آینه",
      () => leavePractice(true),
      actions,
      "primary",
    ).id = "practiceMission";
    button("تمرین دوباره", launchPractice, actions).id = "practiceAgain";
    button("تمرین جاخالی", () => openDodge(), actions).id = "practiceDodge";
    button("بازگشت", () => leavePractice(false), actions).id = "practiceBack";
  } else if (screen === "daily") {
    tag("چالش محلی · بعد از پایان داستان");
    title("مسیر روز");
    const days = dailyWeek();
    const chosen = days.find((plan) => plan.day === selectedDaily) ?? days[0];
    if (chosen) {
      const dates = append("div", "dailyDates");
      dates.setAttribute("aria-label", "انتخاب روز");
      days.forEach((plan, index) => {
        const label =
          index === 0 ? "امروز" : dailyDate.format(plan.day * 86400000);
        const control = button(
          label,
          () => {
            selectedDaily = plan.day;
            renderScreen();
            byId("daily-" + plan.date)?.focus({ preventScroll: true });
          },
          dates,
          "dailyDay",
        );
        control.id = "daily-" + plan.date;
        control.setAttribute("aria-pressed", String(chosen.day === plan.day));
      });
      const card = append("div", "dailyCard");
      const heading = append("div", "dailyHeading", undefined, card);
      append("strong", "", story.districts[chosen.map].name, heading);
      append("bdi", "dailyCode", chosen.code, heading).dir = "ltr";
      append("span", "", "روش حمله: " + loadouts[chosen.kit].name, card);
      append("span", "", "امتیاز اضافه · " + chosen.goal.title, card);
      append("span", "", chosen.goal.hint, card);
      const best = save.dailyRecords.find(
        (record) => record.day === chosen.day,
      );
      if (best)
        append(
          "strong",
          "",
          "بهترین: " + formatNumber(best.score) + " امتیاز",
          card,
        );
      append(
        "p",
        "textSmall",
        "سه دقیقه برای پایان مسیر داری. زمان کمتر، ضربهٔ کمتر و هدف اضافه امتیاز می‌دهند. هرقدر بخواهی می‌توانی دوباره امتحان کنی. سکه، کارگاه و جدول آنلاین ندارد.",
      );
      const actions = actionBar();
      button(
        "شروع همین مسیر",
        () => startDaily(chosen),
        actions,
        "primary",
      ).id = "enterDaily";
      button("نقشهٔ شهر", () => setScreen("menu"), actions).id = "dailyBack";
    } else {
      help(
        "تاریخ این دستگاه در محدودهٔ بازی نیست. داستان و گشت همچنان در دسترس‌اند.",
      );
      button("نقشهٔ شهر", () => setScreen("menu"), actionBar()).id = "dailyBack";
    }
  } else if (screen === "dailyResult") {
    const plan = run.daily;
    tag("مسیر روز · " + story.districts[plan.map].name);
    title(dailyResult ? "✓ مسیر ثبت شد" : "مسیر ناتمام ماند");
    if (dailyResult) {
      const card = append("div", "dailyCard");
      append(
        "strong",
        "",
        formatNumber(dailyResult.score) +
          " امتیاز" +
          (newBest ? " · بهترین این روز" : ""),
        card,
      );
      append(
        "span",
        "",
        "زمان: " +
          formatNumber(dailyResult.seconds) +
          " ثانیه · ضربه: " +
          formatNumber(dailyResult.hits),
        card,
      );
      append(
        "span",
        "",
        (dailyResult.goal ? "✓ " : "◇ ") +
          plan.goal.title +
          (dailyResult.goal ? " انجام شد" : " انجام نشد"),
        card,
      );
    } else {
      help(
        run.elapsed >= DAILY_LIMIT
          ? "وقت سه‌دقیقه‌ای تمام شد؛ امتیازی ثبت نشد."
          : "بدنه از کار افتاد؛ امتیازی ثبت نشد.",
      );
    }
    const actions = actionBar();
    button("تکرار همین مسیر", () => startDaily(plan), actions, "primary").id =
      "retryDaily";
    button("انتخاب روز", () => openDaily(plan.day), actions).id =
      "dailyArchive";
    button("نقشهٔ شهر", () => setScreen("menu"), actions).id = "dailyBack";
  } else if (screen === "sequence") {
    renderSequenceIntro();
  } else if (["sequenceBetween", "sequenceResult"].includes(screen)) {
    renderSequenceOutcome();
  } else if (screen === "patrol") {
    tag("چالش پس از داستان · میدان ساعت");
    title("گشت خاموشی");
    append(
      "p",
      "",
      "تا باز شدن خروج زنده بمان. در مسیر می‌توانی سه ایستگاه را برای امتیاز و ترمیم وصل کنی. بعد از ۹۵ ثانیه روی خروج سبز مکث کن یا برای امتیاز بیشتر بمان. از ۱:۴۸ زمین جهشِ ولتاژ دارد. اگر تا ۲:۲۵ بیرون نروی، دور ثبت نمی‌شود.",
    );
    help(
      "فقط خروج موفق سکه و امتیاز می‌دهد. ارتقاهای دائمی کارگاه در گشت خاموش‌اند.",
    );
    const record = save.patrolRecord;
    if (record.score)
      append(
        "p",
        "nightTeaser",
        "بهترین گشت: " +
          formatNumber(record.score) +
          " امتیاز · " +
          formatNumber(record.stations) +
          " ایستگاه",
      );
    renderPresets();
    const actions = actionBar();
    button("شروع گشت", () => startRun(true), actions, "primary").id =
      "enterPatrol";
    button("نقشهٔ شهر", () => setScreen("menu"), actions);
  } else if (screen === "patrolResult") {
    const p = run.patrol;
    tag("گشت خاموشی");
    title(p.extracted ? "آوا از محاصره گذشت" : "بازگشت به ایستگاه نرسید");
    append(
      "p",
      "",
      p.extracted
        ? (newBest ? "✓ رکورد گشت: " : "امتیاز گشت: ") +
            formatNumber(p.score) +
            " · " +
            formatNumber(p.links) +
            " ایستگاه از ۳"
        : "برای ثبت گشت باید پیش از پایان زمان روی خروج سبز مکث کنی.",
    );
    renderRecap(false);
    const actions = actionBar();
    button("گشت دوباره", () => setScreen("patrol"), actions, "primary");
    button("نقشهٔ شهر", () => setScreen("menu"), actions);
  } else if (screen === "story") {
    let t = story.districts[districtIndex];
    if (
      (tag("فصل " + formatNumber(districtIndex + 1) + "  /  ۳"),
      title(t.name),
      bestRunTime())
    ) {
      let n = append("div", "routeBest", "بهترین زمان: "),
        s = append("bdi", "", formatClock(bestRunTime()), n);
      s.dir = "ltr";
    }
    (append("p", "", t.entry),
      append(
        "p",
        "textSmall districtMood",
        radioScript.districts[districtIndex].mood,
      ),
      help(districtBriefs[districtIndex]));
    renderPresets();
    const hasModes =
      canRunNight(save.campaign) || reliefUnlocked(save.campaign);
    const modes = hasModes ? append("div", "modePicker") : null;
    if (canRunNight(save.campaign)) {
      const toggle = button(
        nightShift ? "شیفت شب: روشن" : "شیفت شب: خاموش",
        () => {
          nightShift = !nightShift;
          if (nightShift) reliefMode = false;
          renderScreen();
          byId("nightShift").focus();
        },
        modes,
        "nightShift",
      );
      toggle.id = "nightShift";
      toggle.setAttribute("aria-pressed", String(nightShift));
      toggle.title = "دشمن‌های سخت‌تر و موج‌های سریع‌تر";
    }
    if (reliefUnlocked(save.campaign)) {
      const relief = button(
        reliefMode ? "پیک امداد: روشن" : "پیک امداد: خاموش",
        () => {
          reliefMode = !reliefMode;
          if (reliefMode) nightShift = false;
          renderScreen();
          byId("reliefMode").focus();
        },
        modes,
        "nightShift",
      );
      relief.id = "reliefMode";
      relief.setAttribute("aria-pressed", String(reliefMode));
      relief.title = "ترمیم اول موج، برد جذب کمتر";
    }
    if (hasModes)
      append(
        "small",
        "nightText",
        reliefMode
          ? "ترمیم اول موج؛ برد جذب کمتر. رکورد جدا."
          : nightShift
            ? "دشمن‌های سخت‌تر؛ موج‌های سریع‌تر. رکورد جدا."
            : "اختیاری · رکورد هر حالت جداست.",
      );
    let e = actionBar();
    ((button("ورود به محله", startRun, e, "primary").id = "enterStage"),
      button("بازگشت", () => setScreen("menu"), e));
    if (districtIndex === 0 && save.cleared === 0)
      button("اول تمرین کنم", () => openSetup("story"), e).id =
        "briefingPractice";
    button("دفتر آوا", () => openJournal("story"), e).id = "briefingJournal";
    if (districtIndex < save.cleared) {
      const job = button(
        dispatchMode ? "✓ قرارداد فعال" : "قرارداد محله",
        () => setScreen("dispatch"),
        e,
        "dispatchLink",
      );
      job.id = "openDispatch";
    }
  } else if (screen === "dispatch") {
    const job = dispatches[districtIndex];
    tag(job.glyph + " · قرارداد اختیاری پس از فتح محله");
    title(job.name);
    append("p", "dispatchQuote", job.voice);
    help(job.condition);
    if (save.campaign.dispatchMask & (1 << districtIndex))
      append("p", "nightTeaser", "✓ این قرارداد را قبلاً کامل کرده‌ای.");
    help(
      reliefUnlocked(save.campaign)
        ? "پیک امداد: اول هر موج ۱۵ واحد ترمیم، در عوض برد جذب نشان‌ها ۲۵٪ کمتر است. رکورد جداگانه دارد."
        : "هر سه قرارداد را کامل کن تا حالت پیک امداد باز شود.",
    );
    const actions = actionBar();
    button(
      dispatchMode ? "غیرفعال کن" : "قرارداد را بگیر",
      () => {
        dispatchMode = !dispatchMode;
        setScreen("story");
      },
      actions,
      "primary",
    ).id = "toggleDispatch";
    button("بازگشت", () => setScreen("story"), actions);
  } else if (screen === "upgrade") {
    (tag("موتور آمادهٔ ارتقاست"),
      title("سیگنال به سطح " + formatNumber(run.level) + " رسید"),
      append(
        "p",
        "",
        run.practice
          ? "با انتخاب یکی از سه گزینه، تمرین تمام می‌شود."
          : run.level === 2 && save.coachOn
            ? coachCopy.firstUpgrade
            : "یکی را انتخاب کن و به مسیر برگرد.",
      ));
    const kit = loadouts[run.loadoutId];
    const recipes = [
      [kit.combo, run.combo],
      [kit.second, run.second],
    ];
    const recipeList = append("div", "recipeList");
    recipeList.hidden = Boolean(run.practice);
    recipeList.setAttribute("aria-label", "ترکیب‌های این روش حمله");
    for (const [recipe, active] of recipes) {
      const requirements = Object.entries(recipe.requires)
        .map(([id, rank]) => upgrades[id].name + " " + formatNumber(rank))
        .join(" + ");
      const row = append("p", "comboHint", void 0, recipeList);
      row.dataset.active = String(active);
      append("strong", "", (active ? "✓ " : "◇ ") + recipe.name, row);
      append("span", "", active ? recipe.description : requirements, row);
    }
    let t = append("div", "choices");
    upgradeChoices.forEach((e, n) => {
      let s = run.weapons[e] || 0,
        r = upgrades[e],
        a = upgradeDetails(e, s + 1),
        o = button(
          "",
          () => {
            if (!run.choose(e)) return;
            if (run.practice) {
              run.practice.upgraded();
              setScreen("practiceResult");
              if (!save.muted) music.cue("install");
              return;
            }
            setScreen("play");
            if (!save.muted)
              music.cue(
                run.player.fitSignature || a.evolved ? "evolution" : "install",
              );
          },
          t,
          "choice",
        );
      ((o.dataset.gear = e),
        (o.dataset.pick = String(n + 1)),
        append("span", "symbol", r?.symbol || "+", o));
      const willFinish = recipes.find(
        ([recipe, active]) => !active && meetsRecipe(recipe, run.weapons, e),
      );
      let l = append("span", "", void 0, o);
      (append(
        "strong",
        "",
        r ? a.name + " \xB7 سطح " + formatNumber(s + 1) : "ترمیم اضطراری",
        l,
      ),
        (a.evolved || willFinish) &&
          (o.classList.add("evolution"),
          append(
            "span",
            "evoFlag",
            willFinish ? "✦ " + willFinish[0].name : "تغییر شکل",
            l,
          )),
        append(
          "small",
          "",
          r ? a.description : "بخشی از بدنه همین حالا ترمیم می\u200Cشود.",
          l,
        ));
    });
    if (run.rerolls > 0) {
      const reroll = button(
        "تعویض گزینه‌ها · " + formatNumber(run.rerolls),
        () => {
          const next = run.reroll(upgradeChoices);
          if (!next) return;
          upgradeChoices = next;
          renderScreen();
          (byId("rerollGear") ?? sheet.querySelector("[data-gear]")).focus();
        },
        actionBar(),
        "",
        !run.canReroll(upgradeChoices),
      );
      reroll.id = "rerollGear";
    }
  } else if (screen === "pause") {
    (tag(
      run.practice
        ? "تمرین"
        : run.daily
          ? "مسیر روز"
          : run.sequence
            ? "رلهٔ شهر"
            : story.districts[districtIndex].name,
    ),
      title("موتور در مکث"),
      append(
        "p",
        "",
        interruption === "turn"
          ? "صفحه چرخید و موتور مکث کرد. وقتی آماده‌ای ادامه بده."
          : interruption === "background"
            ? "با بیرون رفتن از بازی، موتور و زمان در مکث ماندند."
            : "زمان، موج‌ها و موتور متوقف شده‌اند.",
      ));
    let t = append("div", "loadout");
    for (let [n, s] of Object.entries(run.weapons))
      if (s) {
        let r = evolutions[n] ?? {},
          a = Object.keys(r)
            .map(Number)
            .filter((o) => o <= s)
            .at(-1);
        append(
          "span",
          a ? "evolution" : "",
          (a ? r[a][0] : upgrades[n].name) + " \xB7 " + formatNumber(s),
          t,
        );
      }
    for (const [recipe, active] of [
      [loadouts[run.loadoutId].combo, run.combo],
      [loadouts[run.loadoutId].second, run.second],
    ]) {
      if (active) append("span", "evolution", "✦ " + recipe.name, t);
    }
    let e = actionBar();
    ((button("ادامهٔ مرحله", () => setScreen("play"), e, "primary").id =
      "resume"),
      button(
        run.dodge
          ? "بازگشت به تمرین جاخالی"
          : run.daily
            ? "بازگشت به مسیر روز"
            : run.sequence
              ? "خروج از رله"
              : "بازگشت به نقشه",
        () => {
          if (run.dodge) openDodge();
          else if (run.practice) leavePractice();
          else if (run.daily) openDaily(run.daily.day);
          else if (run.sequence) openSequence(sequenceSession?.kit);
          else (bankRun(!1), setScreen("menu"));
        },
        e,
      ),
      button(
        save.coachOn ? "خاموش\u200Cکردن راهنما" : "روشن\u200Cکردن راهنما",
        () => {
          ((save.coachOn = !save.coachOn),
            save.coachOn ? (save.seen = 0) : (coachUntil = 0),
            persist(),
            renderScreen());
        },
        e,
      ),
      (button("دفتر آوا", () => openJournal("pause"), e).id = "pauseJournal"),
      addMotionButton(e),
      addReadabilityButton(e),
      addMusicButton(e));
  } else if (screen === "failed") {
    (tag("ارتباط قطع شد"),
      title("آوا از حرکت ایستاد"),
      append(
        "p",
        "",
        saveStatus !== "ok"
          ? "سکه\u200Cهای این مرحله تا وقتی صفحه باز است در گاراژ می\u200Cمانند."
          : "سکه\u200Cهایی که جمع کردی در گاراژ می\u200Cمانند. برای رویارویی بعدی، خط حرکتت را باز نگه دار.",
      ),
      renderRecap(!1),
      dodgeLessonForShape(run.lastWarnShape) >= 0 &&
        appendPracticePrompt(run.lastWarnShape));
    let t = actionBar();
    ((button(
      "تلاش دوباره",
      () => showBriefing(districtIndex),
      t,
      "primary",
    ).id = "retry"),
      button("نقشهٔ شهر", () => setScreen("menu"), t));
  } else if (screen === "clear") {
    (tag("پروندهٔ " + formatNumber(districtIndex + 1) + " ثبت شد"),
      title("ردی از نیلوفر"),
      append("p", "", story.districts[districtIndex].clue),
      renderRecap(!0));
    append(
      "p",
      "nightTeaser",
      "✓ ثبت شد با «" +
        loadouts[run.loadoutId].name +
        "»" +
        (run.night ? " · شیفت شب" : ""),
    );
    if (run.dispatch?.state === "complete") {
      append("p", "dispatchQuote", run.dispatch.data.follow);
      if (newDispatch && reliefUnlocked(save.campaign))
        append(
          "p",
          "nightTeaser",
          "✓ حالت «پیک امداد» باز شد؛ در صفحهٔ ورود هر محله پیدایش می‌کنی.",
        );
    } else if (run.dispatch) help("قرارداد کامل نشد. پیشرفت مسیر اصلی ثبت شد.");
    if (districtIndex === 0)
      append(
        "p",
        "nightTeaser",
        "⌁ تله‌گذار در صفحهٔ ورود محله‌ها در دسترس است.",
      );
    if (run.delivery?.express === "done")
      append("p", "nightTeaser", "✓ سفارش فوری و نبرد را در یک دور تمام کردی.");
    let t = actionBar();
    ((button(
      districtIndex === 2 ? "پایان داستان" : "فصل بعد",
      () =>
        districtIndex === 2
          ? setScreen("ending")
          : showBriefing(districtIndex + 1),
      t,
      "primary",
    ).id = "nextChapter"),
      button("نقشهٔ شهر", () => setScreen("menu"), t));
  } else if (screen === "ending") {
    (tag("پیام دریافت شد"),
      title("آخرین سیگنال"),
      append(
        "p",
        "",
        save.campaign.lastEnding === "broadcast"
          ? "آوا صدای نیلوفر را یک‌بار برای همهٔ شهر پخش کرد. پشت پنجره‌ها چراغ روشن شد. آوا پس از پیام، فرستنده را خاموش کرد تا شهر دوباره در خواب نماند."
          : save.campaign.lastEnding === "quiet"
            ? "آوا صدا را پخش نکرد. فرستنده را خاموش کرد و نوارِ نیلوفر را برای خودش نگه داشت. با قطع حلقه، نخستین چراغ‌های شهر روشن شدند."
            : story.ending,
      ));
    let t = append("div", "tape");
    (story.closing.forEach((r, a) => {
      let o = append("div", "tapeRow", void 0, t);
      (append("span", "tapeIdx", formatNumber(a + 1), o),
        append("span", "", r, o));
    }),
      append("p", "lastCall", "\xAB" + story.lastCall + "\xBB"));
    let e = append("div", "recap"),
      n = save.campaign.times.every(Boolean)
        ? save.campaign.times.reduce((r, a) => r + a, 0)
        : 0,
      s = [0, 1, 2].filter((r) => save.dossiers & (1 << r)).length;
    for (let [r, a, o] of [
      ["محله\u200Cهای آزادشده", formatNumber(save.cleared) + " از ۳", ""],
      ["بهترین زمان کل مسیر", n ? formatClock(n) : "\u2014", "routeTotal"],
      [
        "پرونده\u200Cهای ثبت\u200Cشده",
        s ? formatNumber(s) + " از ۳" : "هیچ\u200Cکدام",
        "",
      ],
    ]) {
      let l = append("div", "", void 0, e);
      append("small", "", r, l);
      let c = append("bdi", o, a, l);
      o === "routeTotal" && (c.dir = "ltr");
    }
    (wallet(),
      button(
        "بازگشت به نقشه",
        () => setScreen("menu"),
        actionBar(),
        "primary",
      ));
  } else if (screen === "codex") {
    renderJournal();
  } else if (screen === "backup") {
    tag("فقط روی همین دستگاه");
    title("نسخهٔ پشتیبان");
    help(
      "اگر بازی را از فایل دیگری باز می‌کنی، برای انتقال پیشرفت اول یک پشتیبان بگیر. این فایل به جایی فرستاده نمی‌شود.",
    );
    if (backupNote) {
      const status = append("p", "nightTeaser", backupNote);
      status.setAttribute("role", "status");
    }
    if (pendingBackup) {
      const { coins, gems, cleared } = pendingBackup;
      append(
        "p",
        "textSmall",
        "فایل: " +
          formatNumber(cleared) +
          " محله · " +
          formatNumber(coins) +
          " سکه · " +
          formatNumber(gems) +
          " الماس",
      );
      help("با بازیابی، پیشرفت فعلی این مرورگر جایگزین می‌شود.");
      button(
        "جایگزین کردن ذخیره",
        () => {
          const written = loadedSave.save(pendingBackup, {
            replaceInvalid: true,
          });
          updateSaveStatus(written);
          if (written !== "ok") {
            backupNote =
              "ذخیرهٔ فعلی دست‌نخورده ماند. نوشتن روی این مرورگر انجام نشد.";
          } else {
            save = pendingBackup;
            districtIndex = 0;
            run.skin = save.equipped;
            imageQuality = save.quality;
            rebuildView();
            updateMotion();
            backupNote = "پیشرفت از فایل برگشت.";
          }
          pendingBackup = null;
          renderScreen();
          sheet.focus();
        },
        actionBar(),
        "primary",
      ).id = "restoreProfile";
    } else {
      const actions = actionBar();
      button(
        "دریافت پشتیبان",
        () => {
          const url = URL.createObjectURL(
            new Blob([packBackup(save)], { type: "application/json" }),
          );
          const link = document.createElement("a");
          link.href = url;
          link.download = "Last-Signal-Backup.json";
          document.body.append(link);
          link.click();
          link.remove();
          setTimeout(() => URL.revokeObjectURL(url), 30000);
        },
        actions,
        "primary",
        saveStatus === "future",
      ).id = "downloadProfile";
      const file = append("input", "", undefined, sheet);
      file.type = "file";
      file.id = "backupFile";
      file.accept = ".json,application/json";
      file.hidden = true;
      let fileSelection = 0;
      file.addEventListener("change", async () => {
        const selection = ++fileSelection;
        const selected = file.files?.[0];
        if (!selected) return;
        try {
          if (selected.size > BACKUP_LIMIT) throw new TypeError("backup-size");
          const profile = unpackBackup(await selected.text());
          if (
            selection !== fileSelection ||
            !file.isConnected ||
            screen !== "backup"
          )
            return;
          pendingBackup = profile;
          backupNote =
            "فایل خوانده شد. تا دکمهٔ جایگزینی را نزنی چیزی تغییر نمی‌کند.";
        } catch (error) {
          if (
            selection !== fileSelection ||
            !file.isConnected ||
            screen !== "backup"
          )
            return;
          pendingBackup = null;
          backupNote =
            error?.message === "future-save"
              ? "این فایل برای نسخهٔ جدیدتری است."
              : "این فایلِ پشتیبان سیگنال آخر نیست یا خوانده نشد.";
        }
        renderScreen();
        sheet.focus();
      });
      button(
        "انتخاب فایل پشتیبان",
        () => file.click(),
        actions,
        "",
        ["future", "conflict"].includes(saveStatus),
      ).id = "pickProfile";
    }
    button(
      "بازگشت",
      () => {
        pendingBackup = null;
        backupNote = "";
        setScreen("store");
      },
      actionBar(),
    );
  } else if (screen === "medals") {
    tag("دفتر رکوردها");
    title("نشان‌های آوا");
    append(
      "p",
      "textSmall",
      "هر نشان فقط یک‌بار الماس می‌دهد. نشان‌ها در پایان دورِ موفق ثبت می‌شوند.",
    );
    const list = append("div", "medalList");
    for (const medal of medals) {
      const earned = save.medals.includes(medal.id);
      const row = append(
        "div",
        "medalCard" + (earned ? " earned" : ""),
        undefined,
        list,
      );
      append("span", "medalGlyph", earned ? "✓" : "◇", row);
      const content = append("div", "", undefined, row);
      append("strong", "", medal.name, content);
      append("small", "", medal.note, content);
      append("bdi", "gems", "◆ " + formatNumber(medal.gems), row);
    }
    button("بازگشت", () => setScreen("menu"), actionBar(), "primary");
  } else if (screen === "store") {
    tag("کارگاه و لباس");
    title("گاراژ آوا");
    wallet();
    const tabs = append("div", "garageTabs");
    for (const [id, label] of [
      ["workshop", "کارگاه"],
      ["cosmetics", "لباس‌ها"],
    ]) {
      const tab = button(
        label,
        () => {
          garageTab = id;
          renderScreen();
          byId("garage-" + id).focus();
        },
        tabs,
        garageTab === id ? "selected" : "",
      );
      tab.id = "garage-" + id;
      tab.setAttribute("aria-pressed", String(garageTab === id));
    }
    const entries = append("div", "choices");
    if (garageTab === "workshop") {
      for (const item of workshop) {
        const rank = save.workshop[item.id];
        const cost = item.costs[rank];
        const entry = button(
          "",
          () => {
            if (!buyUpgrade(save, item.id)) return;
            persist();
            renderScreen();
            const current = byId("workshop-" + item.id);
            (current.disabled ? byId("garage-workshop") : current).focus();
          },
          entries,
          "choice garageChoice",
          cost === undefined || save.coins < cost,
        );
        entry.id = "workshop-" + item.id;
        append(
          "span",
          "symbol",
          ["⬡", "⌖", "↻"][workshop.indexOf(item)],
          entry,
        );
        const content = append("span", "", undefined, entry);
        append(
          "strong",
          "",
          item.name + " · " + formatNumber(rank) + " / ۲",
          content,
        );
        append("small", "", item.effect, content);
        append(
          "bdi",
          "coins",
          cost === undefined ? "کامل" : formatNumber(cost) + " سکه",
          entry,
        );
      }
      help("ارتقاها در شیفت شب و پیک امداد غیرفعال‌اند.");
    } else {
      for (const item of skins) {
        const owned = save.skins.includes(item.id);
        const active = save.equipped === item.id;
        const entry = button(
          "",
          () => {
            if (!equipOrBuy(save, item.sku)) return;
            run.skin = save.equipped;
            persist();
            renderScreen();
            byId("garage-cosmetics").focus();
          },
          entries,
          "choice garageChoice",
          active || (!owned && save[item.kind] < item.cost),
        );
        entry.dataset.skin = String(item.id);
        if (active) {
          entry.classList.add("isActive");
          entry.setAttribute("aria-current", "true");
        }
        const swatch = append("span", "symbol swatch", "◆", entry);
        swatch.style.setProperty("--coat", item.color);
        swatch.setAttribute("aria-hidden", "true");
        const content = append("span", "", undefined, entry);
        append("strong", "", item.name, content);
        append("small", "", item.note, content);
        append(
          "bdi",
          item.kind,
          active
            ? "فعال"
            : owned
              ? "بپوش"
              : formatNumber(item.cost) +
                (item.kind === "coins" ? " سکه" : " الماس"),
          entry,
        );
      }
      help(
        "لباس‌ها فقط ظاهر را عوض می‌کنند. سکه و الماس فقط با بازی به دست می‌آیند؛ خرید پولی فعال نیست.",
      );
    }
    const actions = actionBar();
    button("بازگشت", () => setScreen("menu"), actions, "primary").id =
      "garageBack";
    button("پشتیبان‌گیری", () => setScreen("backup"), actions).id =
      "openBackup";
  }
  renderSaveStatus();
}
var LEFT = ["ArrowLeft", "KeyA"],
  RIGHT = ["ArrowRight", "KeyD"],
  UP = ["ArrowUp", "KeyW"],
  DOWN = ["ArrowDown", "KeyS"],
  MOVEMENT_KEYS = new Set([...LEFT, ...RIGHT, ...UP, ...DOWN]);
function keyboardVector() {
  let i = 0,
    t = 0;
  for (let n of input.keys)
    (LEFT.includes(n) && i--,
      RIGHT.includes(n) && i++,
      UP.includes(n) && t--,
      DOWN.includes(n) && t++);
  let e = Math.hypot(i, t);
  return e ? [i / e, t / e] : [0, 0];
}
function movementVector() {
  let i = input.pointer;
  if (!i) return keyboardVector();
  let t = i.x - i.sx,
    e = i.z - i.sz,
    n = Math.hypot(t, e),
    s = clamp((n - 3) / 27, 0, 1);
  return n < 3 ? [0, 0] : [t * n ** -1 * s, e * n ** -1 * s];
}
function drawStick(i) {
  let t = arena.getBoundingClientRect(),
    e = i.x - i.sx,
    n = i.z - i.sz,
    s = Math.hypot(e, n),
    r = s > 24 ? 24 / s : 1,
    a = byId("stick");
  ((a.hidden = !1),
    (a.style.left = i.sx - t.left + "px"),
    (a.style.top = i.sz - t.top + "px"),
    (a.firstElementChild.style.transform = `translate(${e * r}px,${n * r}px)`));
}
graphics.addEventListener("contextmenu", (event) => {
  if (screen === "play") event.preventDefault();
});
graphics.addEventListener("pointerdown", (i) => {
  if (!(screen !== "play" || input.pointer || i.button !== 0)) {
    i.preventDefault();
    try {
      graphics.setPointerCapture?.(i.pointerId);
    } catch {}
    ((input.pointer = {
      id: i.pointerId,
      sx: i.clientX,
      sz: i.clientY,
      x: i.clientX,
      z: i.clientY,
    }),
      drawStick(input.pointer),
      resumeAudio());
  }
});
graphics.addEventListener("pointermove", (i) => {
  input.pointer?.id === i.pointerId &&
    ((input.pointer.x = i.clientX),
    (input.pointer.z = i.clientY),
    drawStick(input.pointer));
});
function releasePointer(i) {
  input.pointer?.id === i.pointerId &&
    ((input.pointer = null), (byId("stick").hidden = !0));
}
for (let i of ["pointerup", "pointercancel", "lostpointercapture"])
  graphics.addEventListener(i, releasePointer);
graphics.addEventListener("pointerleave", (i) => {
  graphics.hasPointerCapture?.(i.pointerId) || releasePointer(i);
});
function togglePause() {
  screen === "play"
    ? setScreen("pause")
    : screen === "pause" && setScreen("play");
}
window.addEventListener("keydown", (i) => {
  if (!(i.ctrlKey || i.altKey || i.metaKey)) {
    if ((i.code === "Escape" || i.code === "KeyP") && !i.repeat) {
      if (screen === "codex" && i.code === "Escape") closeJournal();
      else togglePause();
      return;
    }
    if (screen === "upgrade" && !i.repeat && /^Digit[1-3]$/.test(i.code)) {
      sheet.querySelector('[data-pick="' + i.code.at(-1) + '"]')?.click();
      return;
    }
    screen === "play" &&
      MOVEMENT_KEYS.has(i.code) &&
      (i.preventDefault(), i.repeat || input.keys.add(i.code));
  }
});
window.addEventListener("keyup", (i) => input.keys.delete(i.code));
function parkInterruptedRun(reason) {
  if (screen !== "play") return;
  interruption = reason;
  run.player.vx = 0;
  run.player.vz = 0;
  run.player.lean = 0;
  run.player.pace = 0;
  accumulator = 0;
  setScreen("pause");
}
window.addEventListener("blur", () => parkInterruptedRun("background"));
window.addEventListener("pagehide", () => parkInterruptedRun("background"));
document.addEventListener("visibilitychange", () => {
  if (document.hidden) parkInterruptedRun("background");
});
const orientation = matchMedia("(orientation: portrait)");
if (globalThis.screen.orientation?.addEventListener) {
  globalThis.screen.orientation.addEventListener("change", () =>
    parkInterruptedRun("turn"),
  );
} else {
  orientation.addEventListener?.("change", () => parkInterruptedRun("turn"));
}
byId("skipCoach").addEventListener("click", () => {
  ((save.coachOn = !1),
    (coachUntil = 0),
    persist(),
    graphics.focus({ preventScroll: !0 }));
});
byId("pause").addEventListener("click", togglePause);
muteButton.addEventListener("click", () => {
  ((save.muted = !save.muted), resumeAudio(), persist(), renderScreen());
});
byId("quality").addEventListener("click", () => {
  let i = ["auto", "low", "high", "2d"];
  ((imageQuality = i[(i.indexOf(imageQuality) + 1) % i.length]),
    (save.quality = imageQuality),
    persist(),
    rebuildView());
});
function text(i, t) {
  let e = byId(i);
  e.textContent !== t && (e.textContent = t);
}
function updateRouteHud(forJournal = false) {
  const route = run.delivery;
  const duty = run.duty;
  const bar = byId("routeHud");
  bar.hidden =
    (!route && !duty && !run.patrol && !run.practice) ||
    (!!run.boss && run.incident?.state !== "active") ||
    (!forJournal && !["play", "pause", "upgrade"].includes(screen));
  if (bar.hidden) return;
  if (run.practice) {
    byId("dispatchGoal").hidden = true;
    bar.dataset.express = "false";
    const [step, hint] = run.dodge
      ? [
          run.practice.stage === "ready"
            ? "به حلقهٔ شروع برس"
            : "از ناحیهٔ خطر بیرون برو",
          run.practice.hint,
        ]
      : practiceCopy[run.practice.stage];
    text("routeGoal", step);
    text("routeGate", hint);
    return;
  }
  const contract = run.dispatch;
  const contractGoal = byId("dispatchGoal");
  if (run.patrol) {
    const p = run.patrol;
    contractGoal.hidden = true;
    bar.dataset.express = "false";
    text(
      "routeGoal",
      p.extraction
        ? "روی خروج سبز مکث کن"
        : (p.marker()?.label ?? "زنده بمان تا خروج باز شود"),
    );
    text(
      "routeGate",
      "ایستگاه: " +
        formatNumber(p.links) +
        " / ۳" +
        (p.hold > 0
          ? " · خروج " + formatNumber(Math.floor(p.hold * 100)) + "٪"
          : ""),
    );
    return;
  }
  if (run.boss && run.incident?.state === "active") {
    contractGoal.hidden = true;
    bar.dataset.express = "false";
    text("routeGoal", "باس و مزاحم فعال‌اند");
    text("routeGate", "");
    return;
  }
  contractGoal.hidden = !contract?.started;
  if (!contractGoal.hidden) {
    const { id, name } = contract.data;
    const hint =
      contract.state === "complete"
        ? "✓ قرارداد کامل: " + name
        : contract.state === "missed"
          ? "قرارداد انجام نشد · مسیر اصلی ادامه دارد"
          : id === "clinic"
            ? contract.state === "loaded"
              ? (contract.usedBlue ? "✓ گذر آبی · " : "از گذر آبی برو · ") +
                "ضربه: " +
                formatNumber(run.hitsTaken - contract.loadHits) +
                " از ۳"
              : "قرارداد · به درمانگاه برو"
            : id === "witness"
              ? contract.state === "loaded"
                ? "✓ صدا ضبط شد · ناقوس دوم"
                : "قرارداد · کنار نگهبان مکث کن" +
                  (contract.progress
                    ? " · " +
                      formatNumber(
                        Math.floor(
                          (contract.progress / contract.data.hold) * 100,
                        ),
                      ) +
                      "٪"
                    : "")
              : contract.state === "loaded"
                ? "صدای دوم آمادهٔ پخش است · انتخاب با توست"
                : "قرارداد · به آنتن پشتیبان برو";
    text("dispatchGoal", hint);
  }
  const now = run.elapsed;
  if (duty) {
    const clock = run.map === 1;
    text(
      "routeGoal",
      clock
        ? duty.done
          ? "✓ هر دو ناقوس روشن شد"
          : "روشن کردن ناقوس · " + formatNumber(duty.index) + " از ۲"
        : duty.done
          ? duty.choice === "quiet"
            ? "✓ برج خاموش شد"
            : "✓ پیام پخش شد"
          : duty.received
            ? "روی یکی از دو نشان برو"
            : "پیام را از گیرنده بگیر",
    );
    text(
      "routeGate",
      clock
        ? duty.progress
          ? "همین‌جا بمان · " +
            formatNumber(Math.floor((duty.progress / duty.config.hold) * 100)) +
            "٪"
          : duty.ringActive(now)
            ? "حلقهٔ کند فعال"
            : "حلقه خاموش"
        : duty.silent
          ? "سکوت · سلاح‌ها خاموش"
          : "سلاح‌ها فعال",
    );
    bar.dataset.express = String(
      duty.silent || (clock && duty.ringActive(now)),
    );
    return;
  }
  const seconds = (t) => formatNumber(Math.max(0, Math.ceil(t)));
  const goal =
    route.step === "parcel"
      ? "۱ / ۲ · برداشتن بسته"
      : route.step === "relay"
        ? route.express === "active"
          ? "فوری · " + seconds(route.deadline - now) + " ثانیه تا تحویل"
          : "۲ / ۲ · تحویل در ایستگاه"
        : "✓ بسته رسید · آمادهٔ نبرد";
  const gate = route.gateHeld
    ? "میان‌بر در حال بسته‌شدن"
    : route.gateOpen
      ? "میان‌بر باز · " + seconds(route.gateIn) + " ثانیه"
      : "میان‌بر بسته · راه آبی باز";
  text("routeGoal", goal);
  text("routeGate", gate);
  bar.dataset.express = String(route.express === "active");
}
function updateRoutePin() {
  const pin = byId("routePin");
  const dispatch = screen === "play" ? run.dispatch?.markFor(run) : null;
  placeRoutePin(byId("dispatchPin"), dispatch);
  const incident = screen === "play" ? run.incident?.marker() : null;
  placeRoutePin(byId("incidentPin"), incident);
  const target =
    screen === "play" && !run.boss
      ? (run.practice?.marker() ??
        run.patrol?.marker() ??
        run.dispatch?.deliveryGuide(run) ??
        run.delivery?.nextMarker(run.player) ??
        run.duty?.target())
      : null;
  const pair =
    screen === "play" &&
    !run.boss &&
    run.map === 2 &&
    run.duty?.received &&
    !run.duty.done
      ? run.duty.markers()
      : [];
  placeRoutePin(byId("routePinAlt"), pair[1]);
  placeRoutePin(pin, target ?? pair[0]);
}
function placeRoutePin(pin, target) {
  if (!target) {
    pin.hidden = true;
    return;
  }
  const label =
    {
      parcel: "بسته",
      relay: "ایستگاه",
      shortcut: "میان‌بر",
      bypass: "راه آبی",
    }[target.kind] ?? target.label;
  const [x, z] = view.project(target.x, target.z, run);
  if (!Number.isFinite(x) || !Number.isFinite(z)) {
    pin.hidden = true;
    return;
  }
  const w = arena.clientWidth,
    h = arena.clientHeight;
  const compact = h < 380 && w > h;
  const hud = byId("routeHud");
  const minTop = run.rewardless
    ? byId("hud").offsetHeight + 22
    : compact
      ? hud.offsetTop + hud.offsetHeight + 14
      : hud.offsetHeight + (h < 440 ? 77 : 88);
  const rawTop = z * h - 28;
  const fork =
    compact &&
    rawTop < minTop &&
    run.map === 2 &&
    run.duty.received &&
    !run.duty.done;
  const spread =
    pin.id === "dispatchPin" ? 0.5 : pin.id === "routePinAlt" ? 0.7 : 0.3;
  const left = clamp(fork ? spread * w : x * w, 49, w - 49);
  const top = clamp(rawTop, minTop, h - (compact ? 35 : 67));
  const edge = left !== x * w || Math.abs(top - (z * h - 28)) > 1;
  pin.hidden = false;
  pin.dataset.edge = String(edge);
  pin.style.left = left + "px";
  pin.style.top = top + "px";
  pin.style.setProperty(
    "--pin-arrow",
    Math.atan2((z - 0.5) * h, (x - 0.5) * w) + "rad",
  );
  if (pin.lastChild.textContent !== label) pin.lastChild.textContent = label;
}
function updateHud() {
  updateRouteHud();
  const dailyHud = byId("dailyHud");
  dailyHud.hidden =
    !run.rewardless || !["play", "pause", "upgrade"].includes(screen);
  if (!dailyHud.hidden && run.sequence) {
    text(
      "dailyHudGoal",
      "⌁ رلهٔ شهر · ایستگاه " + formatNumber(run.sequence.map + 1) + " از ۳",
    );
    text(
      "dailyHudClock",
      formatClock(Math.max(0, Math.ceil(run.sequence.limit - run.elapsed))),
    );
  } else if (!dailyHud.hidden) {
    const goalId = run.daily.goal.id;
    const progress =
      goalId === "care"
        ? formatNumber(run.hitsTaken) + " ضربه از ۳"
        : goalId === "clear"
          ? formatNumber(Math.min(25, run.kills)) + " از ۲۵"
          : dailyGoalMet(run)
            ? "✓ فعال شد"
            : "هنوز فعال نیست";
    text("dailyHudGoal", "◇ " + run.daily.goal.title + " · " + progress);
    text(
      "dailyHudClock",
      formatClock(Math.max(0, Math.ceil(DAILY_LIMIT - run.elapsed))),
    );
  }
  const incident = run.incident;
  const signal = byId("incidentHud");
  signal.hidden = incident?.state !== "active";
  if (!signal.hidden)
    text(
      "incidentHud",
      "◇ مزاحم: " +
        formatNumber(Math.ceil(Math.max(0, incident.expires - run.elapsed))) +
        " ثانیه",
    );
  let i = run.player,
    t = run.boss,
    e = clamp(
      Math.ceil(
        (run.patrol?.extraction ? PATROL_CLOSE : run.info.duration) -
          run.elapsed,
      ),
      0,
      999,
    ),
    n = t
      ? Math.ceil((t.hp / t.max) * 100) + "%"
      : e === 0 &&
          ((run.delivery?.step && run.delivery.step !== "delivered") ||
            (run.duty && !run.duty.done))
        ? "هدف"
        : formatClock(e);
  (text(
    "clock",
    run.dodge &&
      run.practice.stage !== "ready" &&
      run.practice.stage !== "result"
      ? run.practice.remaining.toFixed(1)
      : run.practice
        ? "∞"
        : n,
  ),
    byId("clock").classList.toggle(
      "final",
      (run.dodge && run.practice.stage !== "ready") ||
        (!run.practice && districtIndex === 2 && !t && e <= 15),
    ),
    text(
      "wave",
      run.practice
        ? "تمرین"
        : t
          ? run.bossCycle?.open
            ? "فرصت حمله"
            : run.bossCycle?.danger
              ? "جا خالی بده"
              : "باس"
          : "موج " + formatNumber(run.wave),
    ),
    text(
      "health",
      (run.shield > 0 ? "⬡ محافظ · " : "بدنه: ") +
        formatNumber(Math.ceil(i.hp)) +
        " / " +
        formatNumber(i.max),
    ),
    text(
      "district",
      run.dodge
        ? "تمرین جاخالی"
        : run.practice
          ? "تمرینِ موتور"
          : run.patrol
            ? "گشت خاموشی"
            : story.districts[districtIndex].name,
    ),
    text("levelLabel", "سطح " + formatNumber(run.level)),
    text("kills", "\u2723 " + formatNumber(run.kills)),
    text("runCoins", "\u25C8 " + formatNumber(run.coins)),
    text(
      "cacheText",
      run.cache ? (run.cache.found ? "\u2713 سرنخ" : "\u2301 سرنخ") : "",
    ),
    (byId("healthFill").style.transform = `scaleX(${i.hp / i.max})`),
    (byId("xpFill").style.transform =
      `scaleX(${clamp(run.xp / run.xpNeed, 0, 1)})`));
}
function updateBossArrow() {
  let i = byId("bossEdge"),
    t = screen === "play" ? run.boss : null;
  if (!t) {
    i.hidden = !0;
    return;
  }
  let e = arena.clientWidth,
    n = arena.clientHeight,
    [s, r] = view.project(t.x, t.z, run);
  if (
    !Number.isFinite(s) ||
    !Number.isFinite(r) ||
    (s > 0.038 && s < 0.962 && r > 0.03 && r < 0.97)
  ) {
    i.hidden = !0;
    return;
  }
  let a = (s - 0.5) * e,
    o = (r - 0.5) * n,
    l = Math.max(1, e / 2 - 43),
    c = Math.max(
      1,
      n / 2 - (o < 0 ? (n > 470 ? 103 : 97) : byId("radio").hidden ? 63 : 118),
    ),
    h = Math.min(a ? l / Math.abs(a) : 1 / 0, o ? c / Math.abs(o) : 1 / 0);
  if (!Number.isFinite(h)) {
    i.hidden = !0;
    return;
  }
  ((i.hidden = !1),
    (i.style.left = e / 2 + a * h + "px"),
    (i.style.top = n / 2 + o * h + "px"),
    i.style.setProperty("--arrow", Math.atan2(o, a) + "rad"),
    i.classList.toggle("risk", Boolean(run.bossCycle?.danger)));
}
function frame(i) {
  let t =
    !save.muted &&
    !document.hidden &&
    [
      "play",
      "clear",
      "ending",
      "practiceResult",
      "dailyResult",
      "sequenceBetween",
      "sequenceResult",
    ].includes(screen);
  const pressure =
    run.bossCycle?.danger ||
    (run.dodge && run.practice?.danger) ||
    run.incident?.danger ||
    run.patrol?.surge
      ? "danger"
      : run.boss || run.incident?.state === "active" || run.patrol?.extraction
        ? "pressure"
        : "route";
  (music.tick(
    t && save.musicOn && screen === "play" && !run.practice,
    districtIndex,
    t,
    pressure,
  ),
    engineAudio.tick(
      t,
      screen === "play",
      Math.hypot(run.player.vx, run.player.vz),
      pressure === "danger" || music.warningActive(),
    ));
  let e = clamp((i - lastFrameAt) / 1e3, 0, 0.07);
  ((lastFrameAt = i), (wallTime += e));
  let n = 0;
  if (screen === "play") {
    let l = run.info.duration - run.elapsed;
    (!finalWarningShown &&
      districtIndex === 2 &&
      run.duty?.done &&
      !run.boss &&
      l <= 15 &&
      l > 0 &&
      ((finalWarningShown = !0),
      announce("پایان مسیر \xB7 پژواک بیدار شد", 3.4),
      playSound("boss")),
      (accumulator += e));
    if (run.juice.hitStop > 0 && run.motion && !run.readable) {
      accumulator -= e * 0.84;
      run.juice.hitStop = Math.max(0, run.juice.hitStop - e);
    }
    let [c, h] = movementVector();
    for (; accumulator >= 1 / 60 && n++ < 4 && screen === "play";)
      (run.update(1 / 60, c, h), (accumulator -= 1 / 60));
    (n >= 4 && (accumulator = Math.min(accumulator, 1 / 60)),
      i - lastHudAt > 120 && ((lastHudAt = i), updateHud()));
    let u = e > 0.029;
    ((slowFrameScore = clamp(slowFrameScore + (u ? 1 : -0.22), 0, 80)),
      slowFrameScore > 75 &&
        save.quality === "auto" &&
        imageQuality === "auto" &&
        ((imageQuality = "low"),
        view.type.startsWith("2D") ||
          (view.quality("low"),
          updateQualityLabel(),
          announce("کیفیت تصویر برای حرکت روان\u200Cتر کم شد."))));
  } else
    ((accumulator = 0),
      (screen === "clear" || screen === "failed") &&
        (run.juice.tick(run, e), (run.anim += e)),
      (screen === "menu" || screen === "story" || screen === "store") &&
        (run.anim += run.motion ? e * 0.83 : 0));
  let s = run.elapsed - run.waveAt;
  ((waveSignal.hidden =
    screen !== "play" ||
    s >= 2.15 ||
    run.wave < 2 ||
    !!run.boss ||
    !!run.incident?.danger ||
    !!run.patrol?.surge),
    waveSignal.hidden ||
      (text(
        "waveSignalText",
        "موج " +
          formatNumber(run.wave) +
          " · " +
          wavePlans[districtIndex][run.wave - 1].name,
      ),
      waveSignal.style.setProperty(
        "--wave-glow",
        run.motion ? String(Math.min(1, (2.15 - s) * 1.75)) : "1",
      )));
  let r = byId("coach");
  ((r.hidden = screen !== "play" || !save.coachOn || i >= coachUntil),
    r.hidden || text("coachText", coachText));
  let a = byId("radio");
  ((a.hidden =
    screen !== "play" ||
    !radioLine ||
    i >= radioUntil ||
    Boolean(
      run.bossCycle?.danger || run.incident?.danger || run.patrol?.surge,
    ) ||
    (shortViewport.matches && noticeText && noticeUntil >= i)),
    a.hidden ||
      (text("radioName", radioLine.who + " \xB7 رادیوی موتور"),
      text("radioBody", radioLine.text)));
  const rim = byId("impactRim");
  rim.hidden = screen !== "play" || run.feedback.until <= run.elapsed;
  if (!rim.hidden) rim.dataset.kind = run.feedback.kind;
  let o = byId("notch");
  ((o.hidden = screen !== "play" || !noticeText || noticeUntil < i),
    !o.hidden && o.textContent !== noticeText && (o.textContent = noticeText),
    (screen === "play" || i - lastRenderAt > 28) &&
      ((lastRenderAt = i),
      view.draw(
        run,
        e,
        [
          "menu",
          "story",
          "store",
          "codex",
          "medals",
          "backup",
          "patrol",
          "setup",
          "daily",
          "dodge",
          "sequence",
        ].includes(screen),
        screen === "story",
      )),
    updateBossArrow(),
    updateRoutePin(),
    requestAnimationFrame(frame));
}
reduceMotion.addEventListener
  ? reduceMotion.addEventListener("change", updateMotion)
  : reduceMotion.addListener?.(updateMotion);
updateMotion();
rebuildView();
renderSaveStatus();
setScreen("menu");
requestAnimationFrame(frame);
