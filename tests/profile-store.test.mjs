import { test } from "node:test";
import assert from "node:assert/strict";
import { ProfileStore } from "../src/core/storage.mjs";
import { sanitizeSave, defaultSave } from "../src/core/profile.mjs";

function fixture(initial, { readBlocked = false, writeBlocked = false } = {}) {
  let raw = initial;
  const store = {
    getItem() {
      if (readBlocked) throw Error("blocked");
      return raw;
    },
    setItem(_key, value) {
      if (writeBlocked) throw Error("blocked");
      raw = value;
    },
  };
  return {
    instance: () =>
      new ProfileStore(
        "profile",
        sanitizeSave,
        structuredClone(defaultSave),
        () => store,
      ),
    raw: () => raw,
    replace: (next) => {
      raw = next;
    },
    read: () => {
      readBlocked = false;
    },
    write: () => {
      writeBlocked = false;
    },
  };
}

test("a profile write keeps the exact version it read and refuses a later tab's changes", () => {
  const f = fixture('{"version":2,"coins":58,"skins":[0,2],"equipped":2}');
  const left = f.instance();
  const right = f.instance();
  assert.equal(left.value.equipped, 2);
  assert.equal(left.save({ ...left.value, coins: 80 }), "ok");
  const stored = f.raw();
  assert.equal(JSON.parse(stored).coins, 80);
  assert.equal(right.save({ ...right.value, coins: 74 }), "conflict");
  assert.equal(f.raw(), stored);
  assert.equal(right.save(right.value, { replaceInvalid: true }), "conflict");
  assert.equal(left.save({ ...left.value, coins: 85 }), "ok");
});

test("corrupt bytes remain recoverable and explicit repair is possible only while unchanged", () => {
  const f = fixture("{broken");
  const broken = f.instance();
  assert.equal(broken.state, "invalid");
  assert.equal(broken.save(broken.value), "invalid");
  assert.equal(f.raw(), "{broken");
  assert.equal(
    broken.save({ ...broken.value, coins: 25 }, { replaceInvalid: true }),
    "ok",
  );
  assert.equal(JSON.parse(f.raw()).coins, 25);
  const g = fixture("{broken");
  const stale = g.instance();
  g.replace('{"version":3,"coins":63}');
  assert.equal(stale.save(stale.value, { replaceInvalid: true }), "conflict");
  assert.equal(JSON.parse(g.raw()).coins, 63);
});

test("a future save stays unmodified, including when it appears after a page opens", () => {
  const future = '{"version":99,"coins":93}';
  const f = fixture(future);
  const protectedStore = f.instance();
  assert.equal(protectedStore.state, "future");
  assert.equal(
    protectedStore.save(protectedStore.value, { replaceInvalid: true }),
    "future",
  );
  assert.equal(f.raw(), future);
  const g = fixture(null);
  const old = g.instance();
  g.replace(future);
  assert.equal(old.save(old.value), "conflict");
  assert.equal(g.raw(), future);
});

test("a blocked startup retries only if storage comes back empty; failed writes can retry the same version", () => {
  for (const data of [null, '{"version":3,"coins":33}']) {
    const f = fixture(data, { readBlocked: true });
    const blocked = f.instance();
    assert.equal(blocked.state, "blocked");
    f.read();
    assert.equal(
      blocked.save(blocked.value),
      data === null ? "ok" : "conflict",
    );
    if (data !== null) assert.equal(f.raw(), data);
  }
  const f = fixture('{"version":3,"coins":12}', { writeBlocked: true });
  const later = f.instance();
  assert.equal(later.save({ ...later.value, coins: 42 }), "blocked");
  f.write();
  assert.equal(later.save({ ...later.value, coins: 42 }), "ok");
  assert.equal(JSON.parse(f.raw()).coins, 42);
});
