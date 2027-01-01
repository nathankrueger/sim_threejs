// Underbody: frame, axles, springs, driveline, tank, spare (underbody.js), exhaust (exhaust.js),
// power running boards (animated), mud flaps (mudflaps.js), Torklift tie-downs with
// their FastGun turnbuckles reaching up to the camper (tiedowns.js).
import * as THREE from 'three';
import { D } from './dims.js';
import { TM } from './mats.js';
import { mergeGeometries } from '../core/geomfast.js';
import { buildExhaust } from './exhaust.js';
import { buildMudflaps } from './mudflaps.js';
import { buildUnderbody } from './underbody.js';
import { buildTiedowns } from './tiedowns.js';
import { fillet, relief, wrapOn } from './sculpt.js';

export function buildChassis(root, gear, app) {
  const out = {};
  const g = new THREE.Group(); g.name = 'chassis'; root.add(g);
  buildUnderbody(g, gear);                                     // housings, frame, gearbox, axles, springs, shocks, driveline, tanks, spare
  // ------------------------------------------------------- exhaust (exhaust.js)
  out.tailpipe = buildExhaust(g).tip;
  out.boards = buildBoards(g);                           // power running boards
  // --------------------------------------------------- mud flaps (mudflaps.js)
  buildMudflaps(g);

  out.tiedowns = buildTiedowns(g, app);                                      // Torklift tie-downs + FastGun turnbuckles
  return out;
}

/** Straight extrusion along x: every edge of the section [[z, y], …] is one flat facet, except between points marked smooth (third value 1). */
function extrudeX(sec, x0, x1) {
  const pos = [], nor = [], idx = [], nf = sec.slice(1).map((q, i) => { const p = sec[i], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(p[1] - q[1]) / l, (q[0] - p[0]) / l]; });
  for (let i = 0; i + 1 < sec.length; i++) { const at = (k) => { const f = nf[i], o = nf[k ? i + 1 : i - 1]; if (!sec[i + k][2] || !o) return f; const l = Math.hypot(f[0] + o[0], f[1] + o[1]); return [(f[0] + o[0]) / l, (f[1] + o[1]) / l]; }, b = pos.length / 3; for (const k of [0, 1]) { const n = at(k); for (const x of [x0, x1]) { pos.push(x, sec[i + k][1], sec[i + k][0]); nor.push(0, n[1], n[0]); } } idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.setIndex(idx); return g;
}

/**
 * Power running boards (0230, 7811, 6271, 9458 deployed; 5484, 9575, 6810 stowed): black tread with nine broad ribs, a mirror-bright strip along the
 * outer edge, a moulded cap at each end. Two wide arms swing on pins under the sill; a U-shaped bracket under the board takes their lower ends.
 * Stowed, the arms lie flat under the board and only the bright strip shows, tucked under the doors.
 */
function buildBoards(g) {
  const [X0, X1] = D.boardX, CAP = 0.065, blk = TM.texBlack(), fb = TM.frameBlack(), AX = [1.930, 3.480], AZ = 0.840, AY = 0.510, LEN = 0.165, OFF = 0.160, UP = 0.057;      // pins: height and distance from the middle; arm length; the board's middle and top above the arm's lower pin
  const W = 0.085, H = 0.044, N = 9, PIT = 0.015, z0 = -0.0745, d = 0.0018, cx = (X0 + X1) / 2;
  const mesh = (geo, m, n, p) => { const o = new THREE.Mesh(geo, m); o.name = n; o.castShadow = o.receiveShadow = true; p.add(o); return o; };
  // section seen from behind the truck, right side: up the inner edge, over the ribs, down behind the bright strip
  const sec = [[-W + 0.012, -H], [-W, -H + 0.008], [-W, -d - 0.004], [-W + 0.004, -d]]; for (let i = 0; i < N; i++) { const z = z0 + i * PIT; sec.push([z, -d], [z + 0.0012, 0], [z + 0.0098, 0], [z + 0.0110, -d]); } sec.push([W - 0.016, -d], [W - 0.010, -0.0006], [W - 0.004, -0.0014], [W - 0.0010, -0.0036], [W - 0.0010, -0.0052], [W - 0.006, -0.0060], [W - 0.007, -0.0360], [W - 0.003, -0.0368], [W - 0.003, -0.0410], [W - 0.009, -H], [-W + 0.012, -H]);      // the tread's black lip stands over the strip (0230, 5484)
  const up = (z, x) => [x, -d, z], ends = [];
  for (const e of [-1, 1]) {
    const xs = cx + e * ((X1 - X0) / 2 - CAP), xe = cx + e * (X1 - X0) / 2, L = [[-W - 0.001, xs], [-W - 0.001, xe], [W - 0.038, xe], [W + 0.0005, xs + e * 0.016], [W + 0.0005, xs]], q = fillet(L, [0, 0.018, 0.034, 0.030, 0], 7);      // the outer corner is cut off in a soft slant (6271, 0230)
    ends.push(wrapOn(relief(q, [], () => 0.0004, { cell: 0.02, k: 2, roll: 0.009, skirt: -H - 0.001 + d, step: 0.010 }), up)); { const sh = new THREE.ShapeGeometry(new THREE.Shape(q.map(([z, x]) => new THREE.Vector2(x, z)))); sh.rotateX(Math.PI / 2); sh.translate(0, -H - 0.0008, 0); ends.push(sh); }
    // the ribs run on over the cap and sink into it
    const pos = [], idx = []; for (let i = 0; i < N; i++) { const z = z0 + i * PIT, reach = 0.050 - 0.020 * Math.max(0, (i - 5) / 3) ** 2, b = pos.length / 3, R = [[z, -d], [z + 0.0012, 0], [z + 0.0098, 0], [z + 0.0110, -d]]; for (const [zz, y] of R) pos.push(xs, y, zz); for (const [zz] of R) pos.push(xs + e * reach, -d + 0.0002, zz); for (let k = 0; k < 3; k++) { const a = b + k; if (e > 0) idx.push(a, a + 1, a + 4, a + 1, a + 5, a + 4); else idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); } }
    const r = new THREE.BufferGeometry(); r.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); r.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); r.setIndex(idx); const f = r.toNonIndexed(); f.computeVertexNormals(); f.setIndex(Array.from({ length: f.attributes.position.count }, (_, i) => i)); ends.push(f);
  }
  const strip = [[W - 0.0065, -0.0058], [W - 0.0040, -0.0062, 1], [W - 0.0022, -0.0082, 1], [W - 0.0016, -0.0110, 1], [W - 0.0012, -0.0200, 1], [W - 0.0016, -0.0330, 1], [W - 0.0030, -0.0358, 1], [W - 0.0070, -0.0364]];     // upright, its top edge rounded: that edge catches the sky (5484)
  // bracket: a plate under the board with two cheeks for the pin (local frame: board's top edge at y = 0)
  const zb = -OFF, yb = -UP, br = []; const bx = (w, h, dd, x, y, z) => br.push(new THREE.BoxGeometry(w, h, dd).translate(x, y, z)), cyl = (r, l, x, y, z, seg = 14) => br.push(new THREE.CylinderGeometry(r, r, l, seg).rotateZ(Math.PI / 2).translate(x, y, z));
  for (const x of AX) { bx(0.118, 0.006, 0.150, x, -H - 0.0032, -0.055); bx(0.106, 0.006, 0.034, x, -H - 0.016, -0.140); bx(0.106, 0.014, 0.005, x, -H - 0.009, -0.126); for (const e of [-1, 1]) { bx(0.006, 0.034, 0.080, x + e * 0.054, -H - 0.010, -0.130); cyl(0.0085, 0.008, x + e * 0.060, yb, zb, 6); cyl(0.0065, 0.007, x + e * 0.060, yb + 0.010, zb + 0.046, 6); } }
  const arm = mergeGeometries([new THREE.BoxGeometry(0.088, LEN - 0.012, 0.010).translate(0, -LEN / 2, 0.003), ...[-1, 1].map((e) => new THREE.BoxGeometry(0.006, LEN - 0.010, 0.018).translate(e * 0.043, -LEN / 2, -0.002)), new THREE.CylinderGeometry(0.0105, 0.0105, 0.099, 16).rotateZ(Math.PI / 2), new THREE.CylinderGeometry(0.0095, 0.0095, 0.096, 16).rotateZ(Math.PI / 2).translate(0, -LEN, 0)]);
  const boards = {}, tread = mergeGeometries([extrudeX(sec, X0 + CAP, X1 - CAP), ...ends]), bright = extrudeX(strip, X0 + CAP - 0.002, X1 - CAP + 0.002), brack = mergeGeometries(br);
  for (const s of [1, -1]) {
    const pivot = new THREE.Group(), board = new THREE.Group(), side = new THREE.Group(), fix = new THREE.Group(); g.add(pivot); pivot.add(board, fix); board.add(side); if (s < 0) side.scale.z = fix.scale.z = -1;
    mesh(tread, blk, 'boardTread', side); mesh(bright, TM.chrome(), 'boardStrip', side); mesh(brack, fb, 'boardBracket', side);
    const links = AX.map((x) => { const link = mesh(arm, fb, 'boardArm', pivot); link.position.set(x, AY, s * AZ); return { link, x }; });
    // under the sill: cheeks that hold the arms' upper pins, the mounting plates with their big bolt, the motor ahead of the front arm (7811)
    const b = (w, h, dd, x, y, z, m = fb, n = 'boardMount') => mesh(new THREE.BoxGeometry(w, h, dd).translate(x, y, z), m, n, fix), bolt = (r, l, x, y, z, m) => mesh(new THREE.CylinderGeometry(r, r, l, 18).rotateX(Math.PI / 2).translate(x, y, z), m, 'boardMountBolt', fix);
    const hexBolt = (x, y) => { bolt(0.0175, 0.004, x, y, 0.647, TM.exhaust()); const h = mesh(new THREE.CylinderGeometry(0.0135, 0.0135, 0.012, 6).rotateX(Math.PI / 2).translate(x, y, 0.655), TM.exhaust(), 'boardMountBolt', fix); return h; };
    // Beside the front arm a pressed plate, its lower edge in steps, with a raised field that ends round (measured in 7811)
    const pressed = (P, d, z, n) => mesh(new THREE.ExtrudeGeometry(new THREE.Shape(P.map(([x, y]) => new THREE.Vector2(x, y))), { depth: d, bevelEnabled: false }).translate(0, 0, z), fb, n, fix);
    pressed([[3.358, 0.584], [3.358, 0.456], [3.387, 0.456], [3.394, 0.432], [3.432, 0.4215], [3.500, 0.4215], [3.500, 0.584]], 0.010, 0.635, 'boardMountPlate');
    pressed([[3.356, 0.495], [3.356, 0.459], ...Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (i / 8 - 0.5); return [3.408 + 0.018 * Math.cos(a), 0.477 + 0.018 * Math.sin(a)]; })], 0.004, 0.645, 'boardMountPlate');
    if (s > 0) {      // passenger's side, the only one a photo shows (7811): a long black beam just below the sill, its front end turned up, and a hanger of flat steel under it. How far in it lies, and the strut to the rail, are inferred
      pressed([[2.100, 0.555], [2.100, 0.470], [2.925, 0.470], [2.925, 0.467], [3.270, 0.467], [3.300, 0.478], [3.322, 0.496], [3.335, 0.525], [3.335, 0.555]], 0.060, 0.598, 'sillBeam');
      for (const x of [3.206, 3.288]) b(0.006, 0.042, 0.055, x, 0.452, 0.632, fb, 'sillHanger'); b(0.088, 0.006, 0.055, 3.247, 0.434, 0.632, fb, 'sillHanger'); b(0.088, 0.008, 0.095, 3.247, 0.516, 0.555, fb, 'sillHanger');
    }
    // All of it hangs on the frame rail: a plate from the rail's side out to the mounting plate, and from that, beside each arm, a bar to its upper pin (the bars are inferred, hidden behind the sill in 7811)
    for (const x of AX) { for (const e of [-1, 1]) b(0.006, 0.024, 0.052, x + e * 0.052, AY + 0.001, AZ + 0.002); }
    for (const [pin, d, w, e] of [[AX[1], -0.066, 0.112, -1], [AX[0], 0.140, 0.120, 1]]) {
      const x = pin + d, front = e < 0; b(w, 0.012, 0.236, x, 0.578, 0.627); hexBolt(front ? 3.450 : x + 0.028, front ? 0.466 : 0.505); if (!front) b(w, 0.108, 0.010, x, 0.530, 0.640);
      b(0.008, 0.022, 0.234, pin + e * 0.071, AY + 0.001, 0.751); b(0.012, 0.022, 0.010, pin + e * 0.076, AY + 0.001, 0.640); b(0.026, 0.012, 0.012, pin + e * 0.062, AY - 0.002, AZ);
    }
    b(0.130, 0.046, 0.070, AX[1] + 0.150, 0.512, 0.665); b(0.100, 0.012, 0.192, AX[1] + 0.150, 0.541, 0.604); bolt(0.024, 0.060, AX[1] + 0.105, 0.500, 0.690, fb); b(0.052, 0.030, 0.050, AX[1] + 0.235, 0.520, 0.670);
    boards[s > 0 ? 'right' : 'left'] = {
      board, links, side: s,
      pose(t) {                                          // t: 0 stowed under the sill … 1 down and out; the arms swing through 75 degrees, the board stays level
        const a = Math.PI + t * 75 / 180 * Math.PI, zp = AZ + LEN * Math.cos(a), yp = AY + LEN * Math.sin(a);
        board.position.set(0, yp + UP, s * (zp + OFF)); for (const { link } of links) link.rotation.x = s * (Math.PI * 1.5 - a);
      },
    };
    boards[s > 0 ? 'right' : 'left'].pose(0);
  }
  return boards;
}
