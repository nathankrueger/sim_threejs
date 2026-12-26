// The concealed hinges of every cabinet door, a compact hinge for a face frame, measured in 3108 (pantry door open) with 3072 and 3091: a cup 35 mm wide sunk into the back of the
// door, round it a wing plate with a folded rim and two screws 45 mm apart; on the edge of the frame a plate with two screws 32 mm apart; between them a folded channel 14 mm wide.
// Lengths in these comments: d = from the door's hinge edge, u = along that edge, n = off the door's back, into the cabinet.
import * as THREE from 'three';
import { boxGeo, mergeAt, lmat } from './kit.js';

const CUP = 0.0225, R = 0.0150, SCREW = [0.0320, 0.0225], PIN = [0.0240, -0.0066];      // PIN: [d, n] of the pin across the cup that the arm turns on
const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg).rotateX(Math.PI / 2);      // its axis is n
const PAN = [[0.0041, 0], [0.0039, 0.0009], [0.0028, 0.0017], [0.0012, 0.0020], [0.0010, 0.0012], [0, 0.0012]];
/** polygon with rounded corners: [x, y, radius] … */
function rounded(pts) {
  const s = new THREE.Shape(), n = pts.length, toward = (a, b, r) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [a[0] + (b[0] - a[0]) / L * r, a[1] + (b[1] - a[1]) / L * r]; };
  pts.forEach((p, i) => { const a = toward(p, pts[(i + n - 1) % n], p[2]), b = toward(p, pts[(i + 1) % n], p[2]); if (i) s.lineTo(...a); else s.moveTo(...a); s.quadraticCurveTo(p[0], p[1], ...b); }); s.closePath(); return s;
}
/** a screw seen from its head (axis z), and the cross in it */
export const panHead = (k = 1, seg = 16) => lathe(PAN.map(([r, y]) => [r * k, y * k]), seg);
export const panCross = (k = 1) => mergeAt([[0.0042, 0.0009], [0.0009, 0.0042]].map(([a, b]) => [new THREE.BoxGeometry(a * k, b * k, 0.0004 * k), [0, 0, 0.0018 * k], [0, 0, 0.5]]));
/** flat strip with round ends, standing on z = 0 */
export const strip = (w, h, t) => new THREE.ExtrudeGeometry(rounded([[-w / 2, -h / 2, w * 0.42], [w / 2, -h / 2, w * 0.42], [w / 2, h / 2, w * 0.42], [-w / 2, h / 2, w * 0.42]]), { depth: t - 0.0003, bevelEnabled: true, bevelThickness: 0.0003, bevelSize: 0.0003, bevelOffset: -0.0003, bevelSegments: 1, curveSegments: 6 });
let _wing, _bowl;
/** wing plate, rim, screws: [d, u, n] as x, y, z */
const wing = () => (_wing ||= (() => {
  const half = [[0.0425, 0.0290, 0.0012], [0.0245, 0.0290, 0.0030], [0.0238, 0.0205, 0.0030], [0.0108, 0.0148, 0.0030], [0.0065, 0.0085, 0.0020]], s = rounded([...half, ...[...half].reverse().map(([d, u, r]) => [d, -u, r])]);
  s.holes.push(new THREE.Path().absarc(CUP, 0, R - 0.0006, 0, Math.PI * 2, true));
  const p = new THREE.ExtrudeGeometry(s, { depth: 0.0008, bevelEnabled: true, bevelThickness: 0.0002, bevelSize: 0.0002, bevelOffset: -0.0002, bevelSegments: 1, curveSegments: 14 }); p.translate(0, 0, 0.0002);
  const pan = lathe(PAN, 18), rim = lathe([[R + 0.0006, 0.0010], [R + 0.0004, 0.0018], [R - 0.0004, 0.0020], [R - 0.0010, 0.0014], [R - 0.0012, 0.0002]].reverse(), 32);
  return mergeAt([[p], [boxGeo(0.0011, 0.0572, 0.0042, { r: 0.0004, tile: 1 }), [0.0420, 0, 0.0021]], [rim, [CUP, 0, 0]], [new THREE.CylinderGeometry(0.0014, 0.0014, 2 * (R - 0.0012), 10), [PIN[0], 0, PIN[1]]], ...[-1, 1].map((k) => [pan, [SCREW[0], k * SCREW[1], 0.0011]])]);
})());
/** the cup, seen from inside, and the crosses in the screws */
const bowl = () => (_bowl ||= mergeAt([[lathe([[R - 0.0011, 0.0010], [R - 0.0012, -0.0090], [R - 0.0030, -0.0110], [0, -0.0112]], 32), [CUP, 0, 0]], ...[-1, 1].flatMap((k) => [[0.0042, 0.0009], [0.0009, 0.0042]].map(([a, b]) => [new THREE.BoxGeometry(a, b, 0.0004), [SCREW[0], k * SCREW[1], 0.0029], [0, 0, 0.5 + k]]))]));

/** Round holes for the cups in the flat back (z = zb) of a door: the face they lie in is laid out anew round them, its wood stays where it was. Gives the places that got one. */
export function punch(mesh, at, zb) {
  let g = mesh.geometry; g = g.index ? g.toNonIndexed() : g; const A = g.attributes, P = A.position, left = [...at], done = [], drop = new Set(), add = [];
  const flat = []; for (let t = 0; t < P.count; t += 3) if ([0, 1, 2].every((k) => Math.abs(P.getZ(t + k) - zb) < 1e-5)) flat.push(t);
  while (left.length) {
    const [cx, cy] = left[0], hit = flat.filter((t) => !drop.has(t) && Math.min(P.getX(t), P.getX(t + 1), P.getX(t + 2)) < cx + R && Math.max(P.getX(t), P.getX(t + 1), P.getX(t + 2)) > cx - R && Math.min(P.getY(t), P.getY(t + 1), P.getY(t + 2)) < cy + R && Math.max(P.getY(t), P.getY(t + 1), P.getY(t + 2)) > cy - R);
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9, area = 0; for (const t of hit) { const q = [0, 1, 2].map((k) => [P.getX(t + k), P.getY(t + k)]); for (const [x, y] of q) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } area += Math.abs((q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1])) / 2; }
    const M = R + 0.0003, fits = ([x, y]) => x - M > x0 && x + M < x1 && y - M > y0 && y + M < y1;
    if (!hit.length || Math.abs(area - (x1 - x0) * (y1 - y0)) > 1e-7 || !fits(left[0])) { left.shift(); continue; }                       // over a joint of the frame: no hole there
    const here = left.filter(fits); for (const h of here) { left.splice(left.indexOf(h), 1); done.push(h); } hit.forEach((t) => drop.add(t));
    const box = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((v) => new THREE.Vector2(...v)), rings = here.map(([x, y]) => Array.from({ length: 32 }, (_, i) => new THREE.Vector2(x + R * Math.cos(i / 16 * Math.PI), y + R * Math.sin(i / 16 * Math.PI))).reverse()), all = [box, ...rings].flat();
    const t = hit[0], q = [0, 1, 2].map((k) => [P.getX(t + k), P.getY(t + k)]), D = (q[1][0] - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (q[1][1] - q[0][1]);
    for (const f of THREE.ShapeUtils.triangulateShape(box, rings)) { const v = f.map((i) => all[i]), cw = (v[1].x - v[0].x) * (v[2].y - v[0].y) - (v[2].x - v[0].x) * (v[1].y - v[0].y) < 0; for (const c of cw ? v : [v[0], v[2], v[1]]) { const a = ((c.x - q[0][0]) * (q[2][1] - q[0][1]) - (q[2][0] - q[0][0]) * (c.y - q[0][1])) / D, b = ((q[1][0] - q[0][0]) * (c.y - q[0][1]) - (c.x - q[0][0]) * (q[1][1] - q[0][1])) / D; add.push([t, a, b]); } }
  }
  if (!done.length) return done;
  const out = new THREE.BufferGeometry(), keep = []; for (let t = 0; t < P.count; t += 3) if (!drop.has(t)) keep.push(t, t + 1, t + 2);
  for (const [k, a] of Object.entries(A)) { const s = a.itemSize, src = a.array, to = new src.constructor((keep.length + add.length) * s); let o = 0; for (const i of keep) for (let c = 0; c < s; c++) to[o++] = src[i * s + c]; for (const [t, u, v] of add) for (let c = 0; c < s; c++) { const p = src[t * s + c]; to[o++] = p + (src[(t + 1) * s + c] - p) * u + (src[(t + 2) * s + c] - p) * v; } out.setAttribute(k, new THREE.BufferAttribute(to, s, a.normalized)); }
  mesh.geometry = out; return done;
}

// section of the arm, a channel: [along u, off its flat face (negative: the folded sides)], and the way each piece of its outline looks
const SEC = (() => { const w = 0.0070, h = 0.0050, t = 0.0011, o = [[-w, -h], [-w, -0.0018], [-w + 0.0005, -0.0006], [-w + 0.0018, 0], [w - 0.0018, 0], [w - 0.0005, -0.0006], [w, -0.0018], [w, -h], [w - t, -h], [w - t, -0.0022], [w - 0.0022, -t], [-w + 0.0022, -t], [-w + t, -0.0022], [-w + t, -h]];
  return o.map((a, i) => { const b = o[(i + 1) % o.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, b, n: [-(b[1] - a[1]) / L, (b[0] - a[0]) / L] }; }); })(), BEND = 6, STEPS = 3 + 2 * BEND;

/**
 * Hinges at the places `at` along the hinge edge. run: what the frame stands in, pivot: what the door hangs in, (x, y, z): the hinge edge of the shut door in run's frame, side: which way
 * the door lies from it, lift: hinged along its top. over: how far the door laps over its opening, where the wood begins that the frame's plate is screwed to.
 * Gives { pose(angle), back }: `back` holds what only an open door shows.
 */
export function concealedHinges(run, pivot, at, { lift = false, side = 1, x, y, over = 0.0130 }) {
  const nick = lmat('hingeNickel'), IN = Math.max(0.0165, over + 0.0035), OUT = IN + 0.0030, back = new THREE.Group(); back.name = 'doorBack'; back.userData.mergeKids = back.userData.holds = true; back.visible = false;      // holds: hidden while the door is shut, but it is what carries it (scripts/touch)
 
  const onDoor = (k) => (lift ? new THREE.Matrix4().set(0, -1, 0, k, -1, 0, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1) : side > 0 ? new THREE.Matrix4().set(1, 0, 0, 0, 0, -1, 0, k, 0, 0, -1, 0, 0, 0, 0, 1) : new THREE.Matrix4().set(-1, 0, 0, 0, 0, 1, 0, k, 0, 0, -1, 0, 0, 0, 0, 1));
  for (const [g, m, n] of [[wing(), nick, 'hingeWing'], [bowl(), lmat('pull'), 'hingeCup']]) { const o = new THREE.Mesh(mergeAt(at.map((k) => [g.clone().applyMatrix4(onDoor(k))])), m); o.name = n; o.receiveShadow = true; back.add(o); } pivot.add(back);
  // on the frame's edge: the plate with its folded front rim and two screws, and the block the arm is held by. p = from the hinge edge into the opening, q = out of the cabinet
  const onFrame = (k) => (lift ? new THREE.Matrix4().set(0, 1, 0, x + k, -1, 0, 0, y, 0, 0, 1, 0, 0, 0, 0, 1) : new THREE.Matrix4().set(side, 0, 0, x, 0, side, 0, y + k, 0, 0, 1, 0, 0, 0, 0, 1)), pan = lathe(PAN, 14).rotateY(Math.PI / 2);
  const fixed = mergeAt([[boxGeo(0.0014, 0.0450, 0.0150, { r: 0.0004, tile: 1 }), [over + 0.0007, 0, -0.0098]], [boxGeo(0.0034, 0.0450, 0.0011, { r: 0.0004, tile: 1 }), [over + 0.0017, 0, -0.0029]], [boxGeo(IN - over, 0.0112, 0.0130, { r: 0.0006, tile: 1 }), [(IN + over) / 2 + 0.0008, 0, -0.0125]], ...[-1, 1].map((s) => [pan, [over + 0.0013, s * 0.0160, -0.0105]])]);
  const still = mergeAt(at.map((k) => [fixed.clone().applyMatrix4(onFrame(k))])), S = still.attributes.position.count, V = S + at.length * (STEPS - 1) * SEC.length * 6, g = new THREE.BufferGeometry(), pos = new Float32Array(V * 3), nor = new Float32Array(V * 3); pos.set(still.attributes.position.array); nor.set(still.attributes.normal.array);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(V * 2), 2));
  const arm = new THREE.Mesh(g, nick); arm.name = 'hingeArms'; arm.userData.noMerge = arm.userData.noBatch = arm.userData.qaIgnore = arm.userData.noBoundsCheck = arm.userData.noPick = arm.userData.holds = true; arm.visible = false; arm.receiveShadow = true; run.add(arm);
  const way = Array.from({ length: STEPS }, () => ({ p: 0, q: 0, a: 1, b: 0, w: 1 })), mix = (a, b, t) => a + (b - a) * t;
  let laid = false; const pose = (ang) => {
    const on = ang > 0.02; arm.visible = back.visible = on; if (!on && laid) return; laid = true;
    const s = Math.sin(ang), c = Math.cos(ang), k = Math.max(0, Math.min(1, ang > Math.PI / 2 ? 1 : s)), p0 = lift ? y - pivot.position.y : side * (pivot.position.x - x), q0 = pivot.position.z, door = (d, n) => [p0 + d * c + n * s, q0 + d * s - n * c];
    // out of the block, a first bend in front of the frame's edge, over the door's edge, a second bend down into the cup
    const A = [OUT, -0.0188], C = [OUT + 0.0010 + 0.0085 * k, -0.0120 + 0.0085 * k], E = door(mix(0.0200, 0.0105, k), 0.0080), B = door(PIN[0], PIN[1] + 0.0006), len = (u, v) => Math.hypot(v[0] - u[0], v[1] - u[1]);
    let i = 0; const put = (p, q, a, b) => { const l = Math.hypot(a, b) || 1, o = way[i++]; o.p = p; o.q = q; o.a = a / l; o.b = b / l; };
    put(...A, C[0] - A[0], C[1] - A[1]);
    for (const [u, m, v] of [[A, C, E], [C, E, B]]) { const l1 = len(u, m), l2 = len(m, v), r = Math.min(0.0070, l1 * 0.48, l2 * 0.48), a = [m[0] + (u[0] - m[0]) / l1 * r, m[1] + (u[1] - m[1]) / l1 * r], b = [m[0] + (v[0] - m[0]) / l2 * r, m[1] + (v[1] - m[1]) / l2 * r];
      for (let j = 0; j < BEND; j++) { const t = j / (BEND - 1), h = 1 - t; put(h * h * a[0] + 2 * h * t * m[0] + t * t * b[0], h * h * a[1] + 2 * h * t * m[1] + t * t * b[1], 2 * (h * (m[0] - a[0]) + t * (b[0] - m[0])), 2 * (h * (m[1] - a[1]) + t * (b[1] - m[1]))); } }
    put(...B, B[0] - E[0], B[1] - E[1]); way.forEach((o, j) => { o.w = j === 0 ? 1.16 : j <= BEND ? 1 : mix(1, 0.84, (j - BEND) / (STEPS - 1 - BEND)); }); way.length = STEPS;
    let o = S * 3; const flip = !lift && side < 0, at3 = (h, w, e, P) => { const [u, f] = P, p = w.p + w.b * f, q = w.q - w.a * f; if (lift) { pos[o] = x + h + u * w.w; pos[o + 1] = y - p; pos[o + 2] = q; } else { pos[o] = x + side * p; pos[o + 1] = y + h + u * w.w; pos[o + 2] = q; } const np = w.b * e.n[1], nq = -w.a * e.n[1]; if (lift) { nor[o] = e.n[0]; nor[o + 1] = -np; nor[o + 2] = nq; } else { nor[o] = side * np; nor[o + 1] = e.n[0]; nor[o + 2] = nq; } o += 3; };
    for (const h of at) for (let j = 0; j + 1 < STEPS; j++) { const u = way[j], v = way[j + 1]; for (const e of SEC) { const T = [[u, e.a], [v, e.b], [u, e.b], [u, e.a], [v, e.a], [v, e.b]]; for (let t = 0; t < 6; t += 3) for (const m of flip ? [0, 2, 1] : [0, 1, 2]) at3(h, T[t + m][0], e, T[t + m][1]); } }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; g.computeBoundingSphere(); g.computeBoundingBox();
  };
  return { pose, back };
}
