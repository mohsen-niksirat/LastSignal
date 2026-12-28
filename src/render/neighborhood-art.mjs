// Baked once per district into the shared 2D/WebGL ground texture.
// No external images, extra draw calls per frame, or hitboxes for floor art.
const TAU = Math.PI * 2;
const line = (ctx, color, width, ...points) => {
  ctx.beginPath();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.moveTo(...points[0]);
  for (const p of points.slice(1)) ctx.lineTo(...p);
  ctx.stroke();
};
const poly = (ctx, color, ...points) => {
  ctx.beginPath();
  ctx.fillStyle = color;
  ctx.moveTo(...points[0]);
  for (const p of points.slice(1)) ctx.lineTo(...p);
  ctx.closePath();
  ctx.fill();
};
const rect = (ctx, color, x, y, w, h) => {
  ctx.fillStyle = color;
  ctx.fillRect(x, y, w, h);
};
const circle = (ctx, color, r, x, z, w) => {
  ctx.strokeStyle = color;
  ctx.lineWidth = w;
  ctx.beginPath();
  ctx.arc(x, z, r, 0, TAU);
  ctx.stroke();
};

function mirror(ctx) {
  // Street glass catches light in long, narrow reflections. Shapes stay dimmer
  // than usable gates, enemy flashes and delivery markers.
  for (const x of [335, 689])
    for (let i = 0; i < 7; i++) {
      const y = 192 + i * 102,
        step = i % 2 ? 8 : 0;
      rect(ctx, "#0d1a27d5", x - 42 + step, y - 26, 76, 68);
      rect(ctx, "#3a687782", x - 44 + step, y - 29, 78, 8);
      for (const [col, color] of [
        [-28, "#7fc3cba1"],
        [-9, "#4c97a294"],
        [11, "#a0dbd17c"],
      ]) {
        rect(ctx, color, x + col + step, y - 17, 11, 32);
        poly(
          ctx,
          "#8ce4dd19",
          [x + col + step, y + 22],
          [x + col + step + 12, y + 22],
          [x + col + step + 21, y + 61],
          [x + col + step - 6, y + 61],
        );
      }
      line(
        ctx,
        "#a5e4d16e",
        2,
        [x - 37 + step, y + 18],
        [x + 30 + step, y + 18],
      );
    }
  for (const [x, z] of [
    [501, 434],
    [540, 495],
    [510, 535],
    [546, 582],
    [489, 662],
    [539, 709],
  ]) {
    poly(
      ctx,
      "#76c4c126",
      [x - 19, z],
      [x + 4, z - 6],
      [x + 41, z],
      [x + 10, z + 7],
    );
    line(ctx, "#7fc3c265", 2, [x + 5, z], [x + 21, z - 2]);
  }
  for (const [x, z] of [
    [408, 385],
    [621, 385],
    [407, 652],
    [620, 652],
  ]) {
    circle(ctx, "#67a4a936", 18, x, z, 3);
    line(ctx, "#77b7b894", 4, [x - 10, z], [x + 10, z]);
  }
}
function clock(ctx) {
  for (let col = 0; col < 18; col++)
    for (let row = 0; row < 19; row++) {
      const x = 179 + col * 37 + (row % 2) * 17,
        z = 154 + row * 36;
      if (Math.hypot(x - 514, z - 496) > 302) continue;
      rect(
        ctx,
        (col + row) % 4 === 1 ? "#c5854a2d" : "#210c1026",
        x,
        z,
        35,
        34,
      );
    }
  for (const radius of [207, 222, 260])
    circle(ctx, "#ecb47541", radius, 512, 491, radius === 222 ? 4 : 2);
  for (let tick = 0; tick < 60; tick++) {
    const a = (tick * TAU) / 60,
      outer = 260,
      inner = tick % 5 ? 254 : 240;
    line(
      ctx,
      tick % 5 ? "#dd9b5f43" : "#ffce857b",
      tick % 5 ? 2 : 4,
      [512 + Math.cos(a) * inner, 491 + Math.sin(a) * inner],
      [512 + Math.cos(a) * outer, 491 + Math.sin(a) * outer],
    );
  }
  for (const [x, z] of [
    [326, 501],
    [701, 505],
    [366, 664],
    [657, 666],
  ]) {
    rect(ctx, "#240e1ba8", x - 43, z - 26, 86, 53);
    for (let i = 0; i < 7; i++) {
      const left = x - 42 + i * 12;
      poly(
        ctx,
        i % 2 ? "#854746bb" : "#d09764b2",
        [left, z - 28],
        [left + 12, z - 28],
        [left + 15, z - 2],
        [left - 3, z - 2],
      );
    }
    rect(ctx, "#b6a0726c", x - 33, z + 5, 66, 6);
  }
  line(ctx, "#f5c88a36", 4, [512, 455], [512, 491], [568, 520]);
}
function tower(ctx) {
  // Wavy field contours describe a hill rather than another orthogonal street.
  for (let i = 0; i < 11; i++) {
    const z = 154 + i * 68;
    ctx.beginPath();
    ctx.moveTo(55, z);
    ctx.bezierCurveTo(274, z - 126, 356, z + 42, 498, z - 17);
    ctx.bezierCurveTo(629, z - 68, 810, z + 45, 980, z - 5);
    ctx.lineWidth = i % 3 ? 2 : 4;
    ctx.strokeStyle = i % 3 ? "#a096c03b" : "#8e81bf68";
    ctx.stroke();
  }
  for (const [x, z] of [
    [323, 403],
    [699, 421],
    [379, 680],
    [654, 655],
  ]) {
    poly(
      ctx,
      "#362854b3",
      [x - 47, z - 12],
      [x - 17, z - 48],
      [x + 21, z - 41],
      [x + 52, z - 8],
      [x + 34, z + 29],
      [x - 30, z + 27],
    );
    line(ctx, "#9e83cb96", 3, [x - 24, z + 17], [x + 26, z + 17]);
    for (let i = 0; i < 3; i++)
      circle(ctx, "#a588d653", 17 + i * 7, x, z - 11, 2);
    rect(ctx, "#d8b4ef92", x - 3, z - 14, 6, 6);
  }
  for (const dir of [-1, 1]) {
    line(
      ctx,
      "#aa84d064",
      4,
      [511 + dir * 50, 334],
      [511 + dir * 89, 392],
      [511 + dir * 89, 596],
      [511 + dir * 55, 635],
    );
    for (let z = 404; z < 594; z += 30)
      rect(ctx, "#a992ce9d", 508 + dir * 89, z, 6, 4);
  }
}
export function paintNeighborhood(ctx, map) {
  ctx.save();
  ctx.lineCap = "round";
  [mirror, clock, tower][map](ctx);
  ctx.restore();
}
