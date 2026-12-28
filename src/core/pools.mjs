import { clamp } from "./math.mjs";

const ObjectPool = class {
  constructor(t, e) {
    ((this.cap = t),
      (this.count = 0),
      (this.items = Array.from({ length: t }, (n, s) => ({
        ...e(s),
        alive: !1,
        poolSlot: s,
      }))),
      (this.active = new Int32Array(t)),
      (this.free = new Int32Array(t)));
    for (let n = 0; n < t; n++) this.free[n] = t - n - 1;
    this.freeCount = t;
  }
  take() {
    if (!this.freeCount) return null;
    let t = this.free[--this.freeCount],
      e = this.items[t];
    return (
      (this.active[this.count] = t),
      (e.activeSlot = this.count++),
      (e.alive = !0),
      e
    );
  }
  put(t) {
    if (!t || !t.alive || this.items[t.poolSlot] !== t) return !1;
    let e = t.poolSlot,
      n = t.activeSlot,
      s = this.active[--this.count];
    return (
      (this.active[n] = s),
      (this.items[s].activeSlot = n),
      (t.alive = !1),
      (t.activeSlot = -1),
      (this.free[this.freeCount++] = e),
      !0
    );
  }
  at(t) {
    return this.items[this.active[t]];
  }
  reset() {
    for (; this.count;) this.put(this.at(this.count - 1));
  }
};

const SpatialGrid = class {
  constructor(t, e, n, s) {
    ((this.step = n),
      (this.cols = Math.ceil(t / n)),
      (this.rows = Math.ceil(e / n)),
      (this.head = new Int32Array(this.cols * this.rows)),
      (this.next = new Int32Array(s)),
      this.head.fill(-1));
  }
  clear() {
    this.head.fill(-1);
  }
  col(t) {
    return clamp(Math.floor(t / this.step), 0, this.cols - 1);
  }
  row(t) {
    return clamp(Math.floor(t / this.step), 0, this.rows - 1);
  }
  add(t, e, n) {
    let s = this.row(n) * this.cols + this.col(e);
    ((this.next[t] = this.head[s]), (this.head[s] = t));
  }
  visit(t, e, n, s) {
    let r = this.col(t - n),
      a = this.col(t + n),
      o = this.row(e - n),
      l = this.row(e + n);
    for (let c = o; c <= l; c++)
      for (let h = r; h <= a; h++)
        for (let u = this.head[c * this.cols + h]; u !== -1; u = this.next[u])
          if (s(u) === !1) return;
  }
  nearest(t, e, n, s) {
    let r = s * s,
      a = null;
    return (
      this.visit(e, n, s, (o) => {
        let l = t.items[o];
        if (!l.alive) return;
        let c = e - l.x,
          h = n - (l.z ?? l.y),
          u = c * c + h * h;
        u <= r && ((r = u), (a = l));
      }),
      a
    );
  }
};

export { ObjectPool, SpatialGrid };
