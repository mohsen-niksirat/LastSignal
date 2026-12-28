import test from "node:test";
import assert from "node:assert/strict";
import { decor, decorPalette, getDecorMesh } from "../src/data/decor.mjs";
import { ARENA_SIZE } from "../src/data/districts.mjs";
import { towerDuty, clockDuty } from "../src/data/district-duties.mjs";
import { dispatches } from "../src/data/dispatch.mjs";
import { mirrorRoute } from "../src/data/mirror-route.mjs";

const triangles = { antenna: 492, awning: 40, dish: 274 };
test("offline decor data decodes to bounded, indexed meshes with valid palette entries", () => {
  for (const [name, count] of Object.entries(triangles)) {
    const mesh = getDecorMesh(name);
    assert.equal(mesh, getDecorMesh(name));
    const { positions, indices, swatches } = mesh;
    assert.equal(indices.length, count * 3);
    assert.equal(positions.length, swatches.length * 3);
    assert.ok(indices.every((i) => i < swatches.length));
    assert.ok(swatches.every((i) => i < decorPalette[name].length));
    assert.ok(positions.every(Number.isFinite));
    const heights = positions.filter((_, i) => i % 3 === 1);
    assert.equal(Math.min(...heights), 0);
    assert.equal(Math.max(...heights), 1);
  }
});

test("scenic placements stay clear of primary objective footprints and within the mobile geometry budget", () => {
  const goals = [
    [mirrorRoute.relay, mirrorRoute.parcel, mirrorRoute.express],
    clockDuty.pads,
    [towerDuty.receiver, towerDuty.silence, ...towerDuty.choices],
  ];
  for (const [i, set] of decor.entries()) {
    assert.equal(new Set(set.map((d) => d.mesh)).size, 1);
    assert.ok(set.reduce((sum, d) => sum + triangles[d.mesh], 0) <= 1000);
    for (const d of set) {
      assert.ok(d.x >= 0 && d.z >= 0 && d.x <= ARENA_SIZE && d.z <= ARENA_SIZE);
      assert.ok(
        [...goals[i], dispatches[i].mark].every(
          ({ x, z, radius }) => Math.hypot(d.x - x, d.z - z) >= radius + 1.1,
        ),
      );
    }
  }
});
