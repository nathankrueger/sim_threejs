// Doors, lids and drawers never go through each other (user, 2026-12-23).
//
// Alone, each opens as far as it likes. When one that is moving meets another that stands open:
//   · a door that is open wider than square gives way: it is pushed back, as far as square, which is how the pantry and the wardrobe door beside it
//     share the space between them, both about square;
//   · if that is not enough to let the first one open at least square, the other is pushed on to 70°;
//   · if it still does not fit, the one that is moving stops there. It counts as open, and the next click closes it;
//   · one that is closing pushes the other shut as far as it has to, so nothing ever jams.
// Shut doors are left out: they lie flush beside each other with only a few millimetres between them.
import * as THREE from 'three';
import { afterTick } from './anim.js';

const fronts = [], M = new THREE.Matrix4(), SKIN = 0.001;

/** act: its actuator · node: what moves · parts: meshes that count, already placed in `node` · angle: how far it turns (radians), null for a drawer · name: for messages */
export function addFront({ act, node, parts, angle = null, name = '' }) {
  const boxes = []; node.updateWorldMatrix(true, true); const inv = node.matrixWorld.clone().invert();
  for (const p of parts) p.traverse((o) => { if (!o.isMesh) return; o.geometry.boundingBox || o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)).expandByScalar(-SKIN); boxes.push({ c: b.getCenter(new THREE.Vector3()), h: b.getSize(new THREE.Vector3()).multiplyScalar(0.5) }); });
  const rawAt = (deg) => { const want = THREE.MathUtils.degToRad(deg); if (angle === null || angle <= want) return 1; let a = 0, b = 1; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (act.easeFn(m) * angle < want) a = m; else b = m; } return a; };
  const reach = Math.max(...boxes.map((b) => b.c.length() + b.h.length()));
  const f = { act, node, boxes, reach, name, turns: angle !== null, square: rawAt(88), least: rawAt(70), last: act.raw, at: new THREE.Vector3() }; fronts.push(f); return f;
}

// ---- do two of them overlap? Oriented boxes, separating axes
const place = (f) => { f.node.updateWorldMatrix(true, false); const m = f.node.matrixWorld, e = m.elements; f.at.setFromMatrixPosition(m); f.obb = f.boxes.map((b) => ({ c: b.c.clone().applyMatrix4(m), h: [b.h.x, b.h.y, b.h.z], u: [new THREE.Vector3(e[0], e[1], e[2]), new THREE.Vector3(e[4], e[5], e[6]), new THREE.Vector3(e[8], e[9], e[10])] })); };
const D = new THREE.Vector3(), X = new THREE.Vector3();
function apart(p, q, L) { if (L.lengthSq() < 1e-8) return false; let r = 0; for (let i = 0; i < 3; i++) r += p.h[i] * Math.abs(p.u[i].dot(L)) + q.h[i] * Math.abs(q.u[i].dot(L)); return Math.abs(D.dot(L)) > r; }
function meet(p, q) {
  D.subVectors(q.c, p.c); for (let i = 0; i < 3; i++) if (apart(p, q, p.u[i]) || apart(p, q, q.u[i])) return false;
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (apart(p, q, X.crossVectors(p.u[i], q.u[j]))) return false; return true;
}
export function overlap(a, b) { place(a); place(b); if (a.at.distanceTo(b.at) > a.reach + b.reach) return false; return a.obb.some((p) => b.obb.some((q) => meet(p, q))); }

const pose = (f, raw) => { f.act.raw = raw; f.act.apply(f.act.easeFn(raw), raw); };
const open = (f) => f.act.raw > 0.004;
export const allFronts = () => fronts;
/** Every pair that overlaps right now (for the test). */
export const clashes = () => { const L = fronts.filter(open), out = []; L.forEach((a, i) => L.slice(i + 1).forEach((b) => { if (overlap(a, b)) out.push([a.name, b.name]); })); return out; };

/** Push b out of a's way, no further than `floor`. */
function giveWay(a, b, floor) {
  const was = b.act.raw; for (let r = was - 0.008; r >= floor - 1e-6; r -= 0.008) { pose(b, r); if (!overlap(a, b)) { b.act.rest(r); return true; } }
  pose(b, was); return false;
}
let onStop = null; export const whenStopped = (f) => { onStop = f; };

afterTick.add(() => {
  const moving = fronts.filter((f) => f.act.moving || f.act.raw !== f.last); if (!moving.length) return;
  for (const a of moving) for (const b of fronts) {
    if (a === b || !open(a) || !open(b) || !overlap(a, b)) continue;
    const opening = a.act.raw > a.last, still = !b.act.moving;
    if (!opening) { const was = b.act.target, moved = b.act.moving; if (giveWay(a, b, 0)) { if (moved && was < b.act.raw) b.act.set(was); continue; } }      // closing: it pushes the other one shut as far as it has to
    if (b.turns && still && b.act.raw > b.square && giveWay(a, b, b.square)) continue;
    if (b.turns && still && a.act.raw < a.square && b.act.raw > b.least && giveWay(a, b, b.least)) continue;
    // no room: back to where it was a moment ago, and there it stays
    let r = a.act.raw; const step = opening ? -0.004 : 0.004; for (let i = 0; i < 60; i++) { r = Math.min(1, Math.max(0, r + step)); pose(a, r); if (!overlap(a, b)) break; }
    a.act.rest(r); onStop?.(a, b, opening);
  }
  for (const f of fronts) f.last = f.act.raw;
});
