import { clamp } from "./math.mjs";

function readSave(i, t, e) {
  let n;
  try {
    n = localStorage.getItem(i);
  } catch {
    return { value: e, state: "blocked" };
  }
  if (n === null) return { value: e, state: "ok" };
  try {
    return { value: t(JSON.parse(n)), state: "ok" };
  } catch (error) {
    return {
      value: e,
      state: error?.message === "future-save" ? "future" : "invalid",
    };
  }
}

function writeSave(i, t) {
  try {
    return (localStorage.setItem(i, JSON.stringify(t)), !0);
  } catch {
    return !1;
  }
}

// Protect a live session from overwriting a changed save or silently replacing
// unreadable data. localStorage does not expose an atomic compare-and-swap;
// we compare immediately before each write and never merge two sessions.
class ProfileStore {
  constructor(key, sanitize, fallback, storage = () => localStorage) {
    this.key = key;
    this.sanitize = sanitize;
    this.storage = storage;
    this.state = "ok";
    this.raw = undefined;
    this.value = fallback;
    try {
      this.raw = storage().getItem(key);
    } catch {
      this.state = "blocked";
      return;
    }
    if (this.raw === null) return;
    try {
      this.value = sanitize(JSON.parse(this.raw));
    } catch (error) {
      this.state = error?.message === "future-save" ? "future" : "invalid";
    }
  }
  observe(raw) {
    if (this.state === "future" || this.state === "conflict") return this.state;
    if (raw !== this.raw && (this.raw !== undefined || raw !== null))
      this.state = "conflict";
    return this.state;
  }
  save(value, { replaceInvalid = false } = {}) {
    if (["future", "conflict"].includes(this.state)) return this.state;
    try {
      const storage = this.storage();
      const current = storage.getItem(this.key);
      if (this.observe(current) === "conflict") return this.state;
      if (this.raw === undefined) this.raw = current;
      if (this.state === "invalid" && !replaceInvalid) return this.state;
      const next = JSON.stringify(this.sanitize(value));
      storage.setItem(this.key, next);
      this.raw = next;
      this.state = "ok";
    } catch {
      // A failed explicit repair should not turn corrupt data writable.
      if (this.state !== "invalid") this.state = "blocked";
    }
    return this.state;
  }
}

function boundedInt(i, t, e = 0) {
  return Number.isSafeInteger(i) ? clamp(i, 0, t) : e;
}

export { ProfileStore, boundedInt, readSave, writeSave };
