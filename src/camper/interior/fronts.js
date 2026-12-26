// Doors, lids, drawers and pulls of the camper's cabinets, with what is behind them: hinges, catches, gas struts, slides (3091, 3092, 3096, 3108, 3109).
// All of them are built in a run's frame (makeRun in kit.js): +x to the viewer's right, +y up, +z out of the cabinet's face.
import * as THREE from 'three';
import { mat } from '../../core/materials.js';
import { Actuator, ease } from '../../core/anim.js';
import { addFront } from '../../core/clash.js';
import { addStay } from '../../core/stays.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { boxGeo, mergeAt, lmat, wood } from './kit.js';
import { concealedHinges, punch, panHead, panCross, strip } from './hinge.js';

// ---------------------------------------------------------------------------
// Shaker door / drawer front geometry (merged: 4 frame pieces + recessed panel)
// Centered at origin, face toward +z, back at z = -t/2.
// ---------------------------------------------------------------------------
const PANEL_IN = 0.0095;
export function shakerGeo(w, h, t = 0.019, { rail = null, flat = false, mid = null, grain = w > h ? 'x' : 'y' } = {}) {   // not cached: every door gets its own boards
  const r = rail ?? Math.min(0.058, Math.min(w, h) * 0.2);
  let geo;
  if (flat || w < 0.12 || h < 0.09) {
    geo = boxGeo(w, h, t, { grain, r: 0.0025 });
  } else {
    const inset = PANEL_IN, back = 0.0045;      // the panel, 5 mm thick, sits deep in its frame (3122, 3068: 1 cm of the lower rail's upper edge shows) and lies a little back on the inside too (3070, 3083)
    const parts = [
      [boxGeo(r, h, t, { grain: 'y', r: 0.002 }), [-w / 2 + r / 2, 0, 0]],
      [boxGeo(r, h, t, { grain: 'y', r: 0.002 }), [w / 2 - r / 2, 0, 0]],
      [boxGeo(w - 2 * r, r, t, { grain: 'x', r: 0.002 }), [0, h / 2 - r / 2, 0]],
      [boxGeo(w - 2 * r, r, t, { grain: 'x', r: 0.002 }), [0, -h / 2 + r / 2, 0]],
      [boxGeo(w - 2 * r + 0.004, h - 2 * r + 0.004, t - inset - back, { grain: w > h ? 'x' : 'y' }), [0, 0, (back - inset) / 2]],   // wide lift-up doors: the figure lies down (3085, 3103, 2340)
      ...(mid == null ? [] : [[boxGeo(w - 2 * r, r, t - 0.0004, { grain: 'x', r: 0.002 }), [0, mid, 0]]]),   // mid rail (tall two-panel doors)
    ];
    geo = mergeAt(parts);
  }
  return geo;
}

/** Arched bar pull (oil-rubbed bronze), length along local x, protruding +z. */
const pullCache = new Map();
export function pullGeo(len) {
  // stepped rectangular feet, legs flaring out of them and sweeping into a flat, gently arched bar (3091, 3092, 3096, 3103)
  if (pullCache.has(len)) return pullCache.get(len);
  const h = len / 2, H = 0.0300, NS = 96, NR = 28, pts = [];
  // centre line: up from the foot, a wide sweep, then nearly flat with 2.5 mm of arch
  const sweep = 0.024, foot = 0.0030;
  for (let i = 0; i <= 14; i++) { const a = i / 14 * Math.PI / 2; pts.push(new THREE.Vector3(-h + sweep * (1 - Math.cos(a)) * 1.05, 0, foot + (H - 0.0025 - foot) * Math.sin(a))); }
  const x1 = pts.at(-1).x; for (let i = 1; i <= 10; i++) { const t = i / 10; pts.push(new THREE.Vector3(x1 * (1 - t), 0, H - 0.0025 + 0.0025 * Math.sin(t * Math.PI / 2))); }
  const path = new THREE.CatmullRomCurve3([...pts, ...pts.slice(0, -1).reverse().map((q) => new THREE.Vector3(-q.x, 0, q.z))], false, 'centripetal'); path.arcLengthDivisions = 600;
  const pos = [], idx = [], P = new THREE.Vector3(), T = new THREE.Vector3(), L = path.getLength(), sq = (v, e) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i <= NS; i++) {
    const w = i / NS, u = 0.5 - 0.5 * Math.cos(Math.PI * w) * (0.55 + 0.45 * Math.abs(Math.cos(Math.PI * w))); path.getPointAt(THREE.MathUtils.clamp(u, 0, 1), P); path.getTangentAt(THREE.MathUtils.clamp(u, 0, 1), T);
    const d = Math.min(u, 1 - u) * L, k = THREE.MathUtils.smootherstep(d, 0, 0.040), wide = THREE.MathUtils.lerp(0.0098, 0.0056, k), thick = THREE.MathUtils.lerp(0.0074, 0.0034, k);      // half sizes
    for (let r = 0; r <= NR; r++) { const a = r / NR * Math.PI * 2, q = sq(Math.cos(a), 0.62) * thick; pos.push(P.x - T.z * q, sq(Math.sin(a), 0.62) * wide, P.z + T.x * q); }
  }
  for (let i = 0; i < NS; i++) for (let r = 0; r < NR; r++) { const a = i * (NR + 1) + r, b = a + NR + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const bar = new THREE.BufferGeometry(); bar.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bar.setIndex(idx); bar.computeVertexNormals();
  { const N = bar.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i <= NS; i++) { const a = i * (NR + 1), b = a + NR; v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); } }
  bar.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2));
  const merged = mergeAt([[bar, [0, 0, 0]], ...[-1, 1].flatMap((s2) => [[boxGeo(0.0175, 0.0225, 0.0020, { r: 0.0007 }), [s2 * h, 0, 0.0010]], [boxGeo(0.0158, 0.0207, 0.0022, { r: 0.0008 }), [s2 * h, 0, 0.0027]]])]);
  pullCache.set(len, merged);
  return merged;
}
/** Every pull in the camper is the same one, 16 cm over all: 14.5 cm from the middle of one foot to the other (6178: 16.1, 16.2 and 17.1 cm; 3096). */
export const PULL = 0.145;
export function makePull(len = PULL, vertical = false) {
  const m = new THREE.Mesh(pullGeo(len), lmat('pull'));
  if (vertical) m.rotation.z = Math.PI / 2;
  m.castShadow = true;
  return m;
}

// ---------------------------------------------------------------------------
// Hardware behind the fronts (3091, 3092, 3109)
// ---------------------------------------------------------------------------
/** The two screw heads that hold a pull, on the back of its door. */
function pullScrews(pivot, x, y, len, vertical) {
  for (const [g, m] of [[panHead(1.05), 'hingeNickel'], [panCross(1.05), 'pull']]) pivot.add(new THREE.Mesh(mergeAt([-1, 1].map((s) => [g, [x + (vertical ? 0 : s * len / 2), y + (vertical ? s * len / 2 : 0), 0], [Math.PI, 0, 0.7 * s]])), lmat(m)));
}
/**
 * Roller catch: on the back of the door a slim strike with two screws and a prong, on the cabinet two small rollers that grip it (3108, 3071, 3091, 3109). x, y = its place on the
 * run's face, at = the same in the door's frame, wall = [dx, dy] from there to the edge of the opening it is screwed to (3109), upright = the strike's long side runs up and down.
 */
function rollerCatch(run, pivot, { x, y, at, wall: [dx, dy], upright = true }) {
  const nick = lmat('hingeNickel'), B = (a, b, c) => (upright ? new THREE.BoxGeometry(a, b, c) : new THREE.BoxGeometry(b, a, c)), P = (a, b, c) => (upright ? [a, b, c] : [b, a, c]), scr = panHead(0.75, 12).rotateX(Math.PI), add = (a, b) => a.map((v, i) => v + b[i]);
  pivot.add(new THREE.Mesh(mergeAt([[strip(...(upright ? [0.0095, 0.0350] : [0.0350, 0.0095]), 0.0012).rotateX(Math.PI), at], ...[-1, 1].map((s) => [scr, add(at, P(0, s * 0.0130, -0.0011))]), [B(0.0070, 0.0034, 0.0100), add(at, P(0, 0, -0.0060))], [new THREE.CylinderGeometry(0.0030, 0.0030, 0.0070, 10).rotateZ(upright ? Math.PI / 2 : 0), add(at, P(0, 0, -0.0112))]]), nick));
  pivot.add(new THREE.Mesh(mergeAt([-1, 1].map((s) => [panCross(0.75), add(at, P(0, s * 0.0130, -0.0011)), [Math.PI, 0, s]])), lmat('pull')));
  const w = Math.abs(upright ? dx : dy), sg = Math.sign(upright ? dx : dy), roll = new THREE.CylinderGeometry(0.0036, 0.0036, 0.0090, 14).rotateZ(upright ? Math.PI / 2 : 0);      // a plate on the wood, two cheeks, a roller on either side of the prong
  const m = new THREE.Mesh(mergeAt([[B(0.0014, 0.0300, 0.0100), [x + (upright ? sg * (w - 0.0007) : 0), y + (upright ? 0 : sg * (w - 0.0007)), -0.0132]], ...[-1, 1].flatMap((s) => [[B(w + 0.0050, 0.0014, 0.0110), [x + (upright ? sg * (w - 0.0050) / 2 : s * 0.0105), y + (upright ? s * 0.0105 : sg * (w - 0.0050) / 2), -0.0140]], [roll, [x + (upright ? 0 : s * 0.0064), y + (upright ? s * 0.0064 : 0), -0.0113]]])]), nick); m.name = 'rollerCatch'; m.userData.static = true; m.receiveShadow = true; run.add(m);
}
/**
 * Gas strut of a lift-up door, bronze like the handles (user; 3091, 3109). Its foot sits on the cabinet's side, just behind the face frame and 17.5 cm below the
 * hinge; a black three-cornered lug on the back of the door carries its rod, 5 cm from the hinge. Tube and rod keep their lengths, the rod slides (tests/stays.test.mjs).
 * `wall` = the side's inner face, `side` = which way it lies (-1: the viewer's left).
 */
const STRUT = { dn: 0.175, z: -0.0285, d: 0.050, off: 0.025, gap: 0.0105, tube: 0.070 };
function gasStrut(run, pivot, { id, side, wall, y1, poses }) {
  const { dn, z, d, off, gap, tube } = STRUT, xs = wall - side * gap, A = new THREE.Vector3(xs, y1 - dn, z), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3(), bronze = lmat('pull'), across = (r, l, n = 16) => new THREE.CylinderGeometry(r, r, l, n).rotateZ(Math.PI / 2);
  const reach = () => { const a = -pivot.rotation.x, s = Math.sin(a), c = Math.cos(a); B.set(xs, pivot.position.y - d * c - off * s, pivot.position.z + d * s - off * c); return dir.copy(B).sub(A).length(); };
  let long = 0; for (let i = 0; i <= 12; i++) { poses(i / 12); long = Math.max(long, reach()); } poses(0);
  const foot = new THREE.Mesh(mergeAt([[across(0.0032, gap + 0.004), [wall - side * (gap + 0.004) / 2, A.y, z]], [across(0.0078, 0.0016, 20), [wall - side * 0.0008, A.y, z]]]), bronze), head = new THREE.Mesh(mergeAt([[across(0.0040, 0.0024, 6), [xs - side * 0.0052, A.y, z]]]), lmat('hingeNickel')); foot.userData.static = head.userData.static = true; run.add(foot, head);
  // the lug hangs on the inner side of the rod, its flange with two screws over the rod's end
  const bx = xs - pivot.position.x, tri = new THREE.Shape([[-0.0185, 0], [0.0185, 0], [0.0185, -0.004], [0.0062, -off - 0.0030], [0.0030, -off - 0.0064], [-0.0030, -off - 0.0064], [-0.0062, -off - 0.0030], [-0.0185, -0.004]].map((q) => new THREE.Vector2(...q)).reverse());
  const lug = new THREE.ExtrudeGeometry(tri, { depth: 0.0018, bevelEnabled: false }).applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
  pivot.add(new THREE.Mesh(mergeAt([[lug, [bx - side * 0.0052 - 0.0009, -d, 0]], [boxGeo(0.0150, 0.0370, 0.0016, { r: 0.0005 }), [bx + side * 0.0014, -d, -0.0008]]]), lmat('black')));
  pivot.add(new THREE.Mesh(mergeAt([...[-1, 1].map((s) => [new THREE.CylinderGeometry(0.0030, 0.0036, 0.0016, 12).rotateX(-Math.PI / 2), [bx + side * 0.0020, -d + s * 0.0105, -0.0024]]), [across(0.0030, 0.0100, 12), [bx - side * 0.0020, -d, -off]]]), lmat('hingeNickel')));
  const g = new THREE.Group(), rod = new THREE.Mesh(mergeAt([[new THREE.CylinderGeometry(0.0027, 0.0027, long - tube + 0.012, 14, 1, true), [0, -(long - tube + 0.012) / 2, 0]], [new THREE.CylinderGeometry(0.0036, 0.0036, 0.010, 14), [0, -0.0085, 0]], [across(0.0046, 0.0050), [0, 0, 0]]]), bronze); g.name = 'gasStrut'; g.position.copy(A); run.add(g);
  g.add(new THREE.Mesh(mergeAt([[new THREE.CylinderGeometry(0.0052, 0.0052, tube - 0.016, 18), [0, 0.008 + (tube - 0.016) / 2, 0]], [new THREE.CylinderGeometry(0.0041, 0.0052, 0.0025, 18), [0, tube - 0.0068, 0]], [new THREE.CylinderGeometry(0.0041, 0.0041, 0.0056, 18), [0, tube - 0.0028, 0]], [new THREE.CylinderGeometry(0.0050, 0.0036, 0.005, 14), [0, 0.0055, 0]], [across(0.0046, 0.0050), [0, 0, 0]]]), bronze), rod);
  g.userData.noMerge = true; g.traverse((m) => { m.userData.noPick = true; });
  const stay = addStay({ name: id + (side < 0 ? ' left' : ' right'), space: run, a: A, b: B, foot: [wall, A.y, z], move: pivot, tip: [bx, -d, 0], tube: g.children[0], rod, radius: 0.0052, own: ['int.pull', 'int.black', 'int.hingeNickel'] });
  return (act) => { if (act) stay.act = act; const L = reach(); g.quaternion.setFromUnitVectors(up, dir.divideScalar(L)); rod.position.y = L; };
}
// ---------------------------------------------------------------------------
// Moving fronts. All are built in a run's local frame. Opening (local x range,
// y range) is the door's overlay extent; door back sits FRONT_GAP proud of the
// face (z=0) so a closed front never shares a plane with its frame.
// ---------------------------------------------------------------------------
export const FRONT_GAP = 0.002;
function attachActuator(o, pivot, applyFn, kind) {
  const isDrawer = kind === 'drawer';
  const act = new Actuator({
    duration: o.duration ?? (isDrawer ? 0.55 : 0.7), ease: o.ease ?? ease.inOutCubic,
    apply: applyFn,
    onStart: (target) => { if (target > 0) playSfx(isDrawer ? 'drawer' : 'click', pivot, { zone: 'camper', volume: 0.7 }); else if (isDrawer) playSfx('drawer', pivot, { zone: 'camper', volume: 0.5 }); },
    onArrive: (target) => { if (target === 0) playSfx('thunk', pivot, { zone: 'camper', volume: 0.55 }); o.onArrive?.(target); },
  });
  return act;
}

function registerFront(targets, o, act) {
  if (!o.id) return null;
  return registerInteractable(targets, {
    id: o.id, label: o.label || o.id, group: o.group || 'Misc',
    action: () => act.toggle(),
    state: () => (act.isOpen ? 'Open' : 'Closed'),
    verb: () => (act.isOpen ? 'Close' : 'Open'),
    ...(o.enabled ? { enabled: o.enabled } : {}),
  });
}

/**
 * Side-hinged door. o: { run, x0, x1, y0, y1, hinge:'left'|'right', id, label, group,
 * maxAngle, pull:{len, at:[px,py] (local to door, from hinge-side corner), vertical}, t, material, flat, over: how far it laps over the opening at the hinge }
 */
export function hingedDoor(o) {
  const t = o.t ?? 0.019;
  const w = o.x1 - o.x0, h = o.y1 - o.y0;
  const pivot = new THREE.Group(); pivot.userData.mergeKids = true; pivot.userData.bakeOpen = true;
  const hingeX = o.hinge === 'left' ? o.x0 : o.x1;
  pivot.position.set(hingeX, (o.y0 + o.y1) / 2, o.z ?? FRONT_GAP);
  o.run.add(pivot);
  const door = new THREE.Mesh(o.geo || shakerGeo(w, h, t, { flat: o.flat, rail: o.rail, mid: o.mid }), o.material || wood());
  door.castShadow = true; door.receiveShadow = true;
  const sgn = o.hinge === 'left' ? 1 : -1;
  door.userData.front = { id: o.id, move: pivot, w, h, t };
  door.position.set(sgn * w / 2, 0, o.hingeOnFace ? -t / 2 : t / 2);        // hingeOnFace: inset door, hinge pins on its front corner
  pivot.add(door);
  const targets = [door];
  if (o.pull !== false) {
    const p = makePull(o.pull?.len ?? PULL, o.pull?.vertical ?? true);
    const px = o.pull?.x ?? (sgn * (w - 0.045));          // default: near free edge
    const py = o.pull?.y ?? 0;
    p.position.set(px, py, o.hingeOnFace ? 0 : t);
    pivot.add(p); targets.push(p);
  }
  const max = o.maxAngle ?? THREE.MathUtils.degToRad(105);
  const places = [-1, 1].map((q) => q * (h / 2 - Math.min(0.085, h * 0.22))), hinges = o.hingeOnFace || o.hinges === false ? null : concealedHinges(o.run, pivot, places, { side: sgn, x: hingeX, y: (o.y0 + o.y1) / 2, over: o.over }), behind = hinges?.back ?? pivot;
  if (hinges) punch(door, places.map((k) => [sgn * (0.0225 - w / 2), k]), -t / 2);
  if (o.pull !== false) pullScrews(behind, o.pull?.x ?? (sgn * (w - 0.045)), o.pull?.y ?? 0, o.pull?.len ?? PULL, o.pull?.vertical ?? true);
  if (o.catches && hinges) for (const s of [-1, 1]) { const ends = o.catches === 'ends', dx = sgn * (w - (ends ? 0.036 : 0.030)), dy = s * (h / 2 - (ends ? 0.030 : 0.060)); rollerCatch(o.run, behind, { x: hingeX + dx, y: (o.y0 + o.y1) / 2 + dy, at: [dx, dy, 0], wall: ends ? [0, s * 0.018] : [sgn * 0.019, 0], upright: !ends }); }      // 'side': on the cabinet's side; 'ends': under the top and on the floor, where two doors meet
  // concealed hinges carry the door sideways as it swings: open, it stands in front of its own cabinet, not beside the edge where a neighbour hangs
  const aside = hinges ? t + 0.004 : 0, zc = pivot.position.z;
  const act = attachActuator(o, pivot, (e) => { const a = e * max; pivot.rotation.y = -sgn * a; pivot.position.x = hingeX + sgn * aside * Math.sin(Math.min(a, Math.PI / 2)); pivot.position.z = zc + (aside ? 0.004 * Math.sin(Math.min(a, Math.PI / 2)) : 0); hinges?.pose(a); }, 'door');
  const entry = registerFront(targets, o, act); pivot.userData.entry = entry; addFront({ act, node: pivot, parts: targets, angle: max, name: o.label });
  return { pivot, door, act, entry, targets };
}

/** Top-hinged lift-up door (upper cabinets with gas struts). */
export function liftDoor(o) {
  const t = o.t ?? 0.019;
  const w = o.x1 - o.x0, h = o.y1 - o.y0;
  const pivot = new THREE.Group(); pivot.userData.mergeKids = true; pivot.userData.bakeOpen = true;
  pivot.position.set((o.x0 + o.x1) / 2, o.y1, o.z ?? FRONT_GAP);
  o.run.add(pivot);
  const door = new THREE.Mesh(shakerGeo(w, h, t, { flat: o.flat }), o.material || wood());
  door.castShadow = true; door.receiveShadow = true;
  // hingeOnFace: hinge line on the FRONT face (cabover lids: piano hinge on the top surface, the
  // body swings to the open side so it never digs into the rail behind it)
  door.userData.front = { id: o.id, move: pivot, w, h, t };
  door.position.set(0, -h / 2, o.hingeOnFace ? -t / 2 : t / 2);
  pivot.add(door);
  const targets = [door];
  if (o.pull !== false) {
    const p = makePull(o.pull?.len ?? PULL, false);
    p.position.set(o.pull?.x ?? 0, -h + (o.pull?.fromBottom ?? 0.035), o.hingeOnFace ? 0 : t);
    pivot.add(p); targets.push(p);
  }
  // open it stands straight out under the padded roof roll (3091): the concealed hinges drop it by its own thickness as it swings
  const max = o.maxAngle ?? THREE.MathUtils.degToRad(o.hingeOnFace ? 100 : 90), drop = o.drop ?? (o.hingeOnFace ? 0 : t + 0.005), zc = o.z ?? FRONT_GAP;
  const places = [-1, 1].map((q) => q * (w / 2 - Math.min(0.11, Math.max(w * 0.2, 0.076)))), hinges = o.hingeOnFace ? null : concealedHinges(o.run, pivot, places, { lift: true, x: (o.x0 + o.x1) / 2, y: o.y1, over: o.over }), behind = hinges?.back ?? pivot;
  if (hinges) punch(door, places.map((k) => [k, h / 2 - 0.0225]), -t / 2);
  if (o.pull !== false && !o.hingeOnFace) pullScrews(behind, o.pull?.x ?? 0, -h + (o.pull?.fromBottom ?? 0.035), o.pull?.len ?? PULL, false);
  if (o.catches) { const [e, d] = o.catches; rollerCatch(o.run, behind, { x: o.x1 - e, y: o.y0 + 0.050, at: [w / 2 - e, -h + 0.050, 0], wall: [d, 0] }); }      // one, low on the viewer's right (3091, 3109): so far from the door's end, and from there to the opening's edge
  const swing = (e) => { const a = e * max; pivot.rotation.x = -a; pivot.position.y = o.y1 - drop * Math.sin(a); pivot.position.z = zc + (o.hingeOnFace ? 0 : 0.004 * Math.sin(a)); return a; };
  // (lap: how far the door covers the frame at its left edge; the strut's foot sits on the cabinet's side there)
  // one strut on the viewer's left, as on the rig; the heavy microwave door has two (3091)
  const struts = o.strut === false ? [] : (o.strut ?? [-1]).map((s) => gasStrut(o.run, pivot, { id: o.id, side: s, wall: s < 0 ? o.x0 + (o.lap ?? 0.012) : o.x1 - 0.012, y1: o.y1, poses: swing }));
  const act = attachActuator(o, pivot, (e) => { const a = swing(e); hinges?.pose(a); for (const f of struts) f(); }, 'door'); for (const f of struts) f(act);
  const entry = registerFront(targets, o, act); pivot.userData.entry = entry; addFront({ act, node: pivot, parts: targets, angle: max, name: o.label });
  return { pivot, door, act, entry, targets };
}

/** Bottom-hinged tip-out / drop-down front. */
export function tipDoor(o) {
  const t = o.t ?? 0.019;
  const w = o.x1 - o.x0, h = o.y1 - o.y0;
  const pivot = new THREE.Group(); pivot.userData.mergeKids = true;
  pivot.position.set((o.x0 + o.x1) / 2, o.y0, o.z ?? FRONT_GAP);
  o.run.add(pivot);
  const door = new THREE.Mesh(o.geo || shakerGeo(w, h, t, { flat: o.flat }), o.material || wood());
  door.castShadow = true; door.receiveShadow = true;
  door.userData.front = { id: o.id, move: pivot, w, h, t };
  door.position.set(0, h / 2, t / 2);
  pivot.add(door);
  const targets = [door];
  if (o.pull !== false) {
    const p = makePull(o.pull?.len ?? PULL, false);
    p.position.set(0, o.pull?.centered ? h / 2 : h - 0.035, o.pull?.centered && !o.flat ? t - PANEL_IN : t);      // in the middle it stands on the recessed panel
    pivot.add(p); targets.push(p);
  }
  if (o.catches) for (const s of [-1, 1]) rollerCatch(o.run, pivot, { x: (o.x0 + o.x1) / 2 + s * (w / 2 - 0.030), y: o.y1 - 0.034, at: [s * (w / 2 - 0.030), h - 0.034, 0], wall: [s * (0.030 - o.over), 0] });
  const max = o.maxAngle ?? THREE.MathUtils.degToRad(30);
  // the same nickel hinges as on the other doors, along the lower edge: a lift-up door's, turned upside down. Their plates sit on the edge of the face frame
  let hinges = null; if (o.over) { const T = new THREE.Group(), K2 = new THREE.Group(); T.rotation.z = K2.rotation.z = Math.PI; T.userData.static = true; o.run.add(T); pivot.add(K2);
    const places = [-1, 1].map((q) => q * (w / 2 - Math.min(0.11, Math.max(w * 0.2, 0.076))));
    hinges = concealedHinges(T, { add: (m) => K2.add(m), position: { get y() { return -pivot.position.y; }, get z() { return pivot.position.z; } } }, places, { lift: true, x: -(o.x0 + o.x1) / 2, y: -o.y0, over: o.over }); punch(door, places.map((k) => [-k, -h / 2 + 0.0225]), -t / 2); }
  const act = attachActuator(o, pivot, (e) => { pivot.rotation.x = e * max; if (max < 1) pivot.position.y = o.y0 + (t + 0.002) * Math.sin(e * max); hinges?.pose(e * max); o.onPose?.(e); }, 'door');      // a tray that only tilts lifts its lower edge, clear of the doors below
  const entry = registerFront(targets, o, act); pivot.userData.entry = entry; addFront({ act, node: pivot, parts: targets, angle: max, name: o.label });
  return { pivot, door, act, entry, targets };
}

/**
 * Drawer: front + Baltic-birch box on full-extension glides.
 * o: { run, x0, x1, y0, y1, depth, travel, id, label, group, contents(boxGroup, w, h, d) }
 */
export function drawer(o) {
  const t = o.t ?? 0.019;
  const w = o.x1 - o.x0, h = o.y1 - o.y0;
  const depth = o.depth ?? 0.42;
  const slide = new THREE.Group(); slide.userData.mergeKids = true;
  const z0 = o.z ?? FRONT_GAP;
  slide.position.set((o.x0 + o.x1) / 2, (o.y0 + o.y1) / 2, z0);
  o.run.add(slide);
  const front = new THREE.Mesh(shakerGeo(w, h, t, { flat: o.flat ?? true, grain: 'x' }), o.material || wood());
  front.userData.front = { id: o.id, move: slide, w, h, t };
  front.position.z = t / 2;
  front.castShadow = true; front.receiveShadow = true;
  slide.add(front);
  // birch box (inset from the front overlay)
  const [b0, b1] = o.boxX ?? [o.x0 + 0.025, o.x1 - 0.025], bw = b1 - b0, bh = o.boxY ? o.boxY[1] - o.boxY[0] : Math.max(0.05, h - 0.05), bt = 0.012, bcx = (b0 + b1) / 2 - (o.x0 + o.x1) / 2, bcy = o.boxY ? (o.boxY[0] + o.boxY[1]) / 2 - (o.y0 + o.y1) / 2 : -0.012;   // boxX, boxY: where the box runs
  const bp = [
    [boxGeo(bw, bh, bt, { tile: 0.5 }), [0, 0, -bt / 2]],
    [boxGeo(bw, bh, bt, { tile: 0.5 }), [0, 0, -depth + bt / 2]],
    [boxGeo(bt, bh, depth, { tile: 0.5, grain: 'z' }), [-bw / 2 + bt / 2, 0, -depth / 2]],
    [boxGeo(bt, bh, depth, { tile: 0.5, grain: 'z' }), [bw / 2 - bt / 2, 0, -depth / 2]],
    [boxGeo(bw, 0.008, depth, { tile: 0.5, grain: 'z' }), [0, -bh / 2 + 0.004, -depth / 2]],
  ];
  const boxMesh = new THREE.Mesh(mergeAt(bp), lmat('birch'));
  boxMesh.position.set(0, bcy, 0.003);              // box front panel tucked 3 mm into the drawer front
  boxMesh.receiveShadow = true;
  // the sawn upper edges with their sheets (2818): front and back board from side to side, the two sides between them
  const edge = (len, x, z, turn) => { const g = new THREE.PlaneGeometry(len, bt), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * len / 0.25 + (x * 7.3 + z * 3.1) % 1); g.rotateX(-Math.PI / 2); if (turn) g.rotateY(Math.PI / 2); return [g, [x, bh / 2 + 0.00015, z]]; };
  const edges = new THREE.Mesh(mergeAt([edge(bw, 0, -bt / 2), edge(bw, 0, -depth + bt / 2), edge(depth - 2 * bt, -bw / 2 + bt / 2, -depth / 2, 1), edge(depth - 2 * bt, bw / 2 - bt / 2, -depth / 2, 1)]), lmat('birchPly')); edges.position.copy(boxMesh.position); edges.receiveShadow = true;
  // `room`: how much box fits behind the face while shut. The low drawers have the basement wall right behind them,
  // so their full-depth box (3108) grows out of the cabinet as it slides instead of poking through that wall.
  const boxG = new THREE.Group(); boxG.name = 'drawerBox'; boxG.userData.mergeKids = true; boxG.position.x = bcx; if (o.room) boxG.userData.dynamic = true;
  const grow = (out) => { if (o.room) boxG.scale.z = Math.min(1, (o.room + out) / depth); };
  slide.add(boxG); boxG.add(boxMesh, edges);
  // slim zinc slides along the lower edge of the box: an angle on the drawer, a middle piece with a stop at its end that comes half the way out (3108), and the rail on the
  // cabinet's side, 13 mm from the box, that carries both (hidden in the photo)
  const zinc = mat('steelGalv'), SL = depth * 0.95, sy = bcy - bh / 2, part = (g, x, y, z) => [g, [x, y, z]], metal = (w2, h2, d2) => new THREE.BoxGeometry(w2, h2, d2);
  boxG.add(new THREE.Mesh(mergeAt([-1, 1].flatMap((s) => [part(metal(0.0015, 0.0130, SL), s * (bw / 2 + 0.0010), sy + 0.0062, -SL / 2), part(metal(0.0110, 0.0012, SL), s * (bw / 2 - 0.0038), sy - 0.0008, -SL / 2)])), zinc));
  const middle = new THREE.Mesh(mergeAt([-1, 1].flatMap((s) => [part(metal(0.0042, 0.0150, SL), s * (bw / 2 + 0.0046), sy + 0.0068, -SL / 2), part(metal(0.0060, 0.0195, 0.0070), s * (bw / 2 + 0.0052), sy + 0.0078, -0.0040)])), zinc); middle.name = 'drawerSlide'; middle.position.set((b0 + b1) / 2, (o.y0 + o.y1) / 2, 0); middle.visible = false; middle.receiveShadow = true; middle.userData.noMerge = middle.userData.noPick = true; o.run.add(middle);
  { const RL = SL - 0.021, m = new THREE.Mesh(mergeAt([-1, 1].flatMap((sd) => [part(metal(0.0012, 0.0150, RL), sd * (bw / 2 + 0.0124), sy + 0.0063, -0.0205 - RL / 2), part(metal(0.0108, 0.0012, RL), sd * (bw / 2 + 0.0076), sy - 0.0018, -0.0205 - RL / 2)])), zinc); m.name = 'drawerRail'; m.position.copy(middle.position); m.userData.static = true; m.receiveShadow = true; o.run.add(m); }
  if (o.contents) { const cg = new THREE.Group(); cg.userData.mergeKids = true; cg.position.set(bcx, -bh / 2 - 0.008, -depth / 2); slide.add(cg); o.contents(cg, bw - 0.03, bh, depth - 0.03); }
  const targets = [front];
  if (o.pull !== false) {
    const p = makePull(o.pull?.len ?? PULL, false);
    p.position.set(o.pull?.x ?? 0, o.pull?.y ?? 0, t);
    slide.add(p); targets.push(p);
  }
  const travel = o.travel ?? depth * 0.92;
  const act = attachActuator(o, slide, (e) => { slide.position.z = z0 + e * travel; middle.position.z = z0 - 0.002 + e * travel / 2; middle.visible = e > 0.002; grow(e * travel); }, 'drawer');
  const entry = registerFront(targets, o, act); slide.userData.entry = entry; addFront({ act, node: slide, parts: targets, name: o.label });
  return { slide, front, act, entry, targets };
}

