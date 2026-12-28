import {
  Group,
  Mesh,
  MeshBasicMaterial,
  DoubleSide,
  RingGeometry,
  BoxGeometry,
} from "../vendor/three.mjs";

const WARM = "#ffe3aa";
export function drawDispatchCanvas(ctx, run, X, Y, scale) {
  const mark = run.dispatch?.markFor(run);
  if (!mark) return;
  const x = X(mark.x),
    z = Y(mark.z),
    r = mark.radius * scale;
  ctx.save();
  ctx.lineWidth = 2.7;
  ctx.strokeStyle = WARM;
  ctx.fillStyle = "#b88c472e";
  ctx.setLineDash([3, 5]);
  ctx.beginPath();
  ctx.arc(x, z, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = WARM;
  ctx.beginPath();
  ctx.moveTo(x, z - 9);
  ctx.lineTo(x + 7, z);
  ctx.lineTo(x, z + 9);
  ctx.lineTo(x - 7, z);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
export function makeDispatchMesh(scene) {
  const group = new Group();
  scene.add(group);
  const gold = new MeshBasicMaterial({
    color: WARM,
    toneMapped: false,
    side: DoubleSide,
  });
  const ring = new Mesh(new RingGeometry(0.92, 1, 32), gold);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.09;
  const token = new Mesh(new BoxGeometry(0.45, 0.27, 0.45), gold);
  token.position.y = 0.39;
  token.rotation.y = Math.PI / 4;
  group.add(ring, token);
  return (run, menu) => {
    const marker = menu ? null : run.dispatch?.markFor(run);
    group.visible = !!marker;
    if (!marker) return;
    group.position.set(marker.x, 0, marker.z);
    ring.scale.setScalar(marker.radius);
  };
}
