// The back of the television and its cables, measured in 3086 (from behind), 3087 (from above), 3084 and 3090 (its edge). Lengths in metres in the set's own frame: x out of
// the screen with 0 on its front, y up from its middle, z to the right of someone who looks at the BACK.
import * as THREE from 'three';
import { boxGeo, mergeAt } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
/** flat faces, each given with the side it looks to */
export function faces(list) {
  const p = [], n = [], uv = [], a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const [out, pts, tx] of list) {
    const q = pts.map((c) => V(...c)), t = tx || pts.map(() => [0, 0]); a.set(0, 0, 0); for (let i = 1; i + 1 < q.length; i++) a.add(b.copy(q[i]).sub(q[0]).cross(q[i + 1].clone().sub(q[0]))); a.normalize();
    const turn = a.dot(V(...out)) < 0; if (turn) a.negate();
    for (let i = 1; i + 1 < q.length; i++) for (const k of turn ? [0, i + 1, i] : [0, i, i + 1]) { p.push(q[k].x, q[k].y, q[k].z); n.push(a.x, a.y, a.z); uv.push(...t[k]); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); return g;
}
const cyl = (r, h, n = 16, r2 = r) => new THREE.CylinderGeometry(r, r2, h, n);
const HP = Math.PI / 2, ALONG_Z = [HP, 0, 0], ALONG_X = [0, 0, HP];
/** a cable through fixed points */
const wire = (pts, r, seg = 24, n = 7) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V(...p)), false, 'centripetal'), seg, r, n);

// ---- the housing: a deck 41 mm behind the front; its right part cut away for the sockets, its lower right part for a second row of them; a slope with the vents along the top
const DECK = -0.041, RIM = -0.017, FLOOR = -0.0125, zL = -0.262, zE = 0.204, zF = 0.2605, yT = 0.120, yTT = 0.1645, yL = -0.0595, yB = 0.1016, yF = -0.1165, yR = -0.131, yS = -0.127, yBB = -0.1645, RIDGE = -0.031, zW = -0.0206, zW2 = -0.011;
export const BACK_DECK = DECK;
const shellGeo = (W, H) => { const L = [-1, 0, 0], e = 0.0012;
  return mergeAt([[boxGeo(0.0052, H - 0.0014, W - 0.0014, { r: 0.0018 }), [-0.0144, 0, 0]], [faces([
    [L, [[DECK, yL + e, zL + 0.004], [DECK, yL + e, zE - e], [DECK, yT, zE - e], [DECK, yT, zL + 0.004]]], [L, [[DECK, yS, zL + 0.004], [DECK, yS, zW], [DECK, yL + e, zW], [DECK, yL + e, zL + 0.004]]],                              // the deck, and its lower left part
    [[-1, 0, 1], [[DECK, yL, zE - e], [DECK + e, yL, zE], [DECK + e, yT, zE], [DECK, yT, zE - e]]], [[-1, -1, 0], [[DECK, yL + e, zW], [DECK + e, yL, zW], [DECK + e, yL, zE], [DECK, yL + e, zE - e]]],                                // worn, light edges along both rows of sockets
    [[-1, 0, -1], [[DECK, yS, zL + 0.004], [DECK + 0.004, yS, zL], [DECK + 0.004, yT, zL], [DECK, yT, zL + 0.004]]], [[0, 0, -1], [[DECK + 0.004, yS, zL], [RIM, yBB, zL], [RIM, yTT, zL], [DECK + 0.004, yT, zL]]],                    // left side
    [[-1, 1, 0], [[DECK, yT, zL + 0.004], [DECK, yT, zE], [RIM, yTT, zF], [RIM, yTT, zL]]], [[-1, 0, 1], [[DECK, yB, zE], [RIM, yB, zF], [RIM, yTT, zF], [DECK, yT, zE]]], [[-1, -1, 0], [[DECK, yS, zL + 0.004], [DECK, yS, zW], [RIM, yBB, zW], [RIM, yBB, zL]]],      // slopes: top, right of the deck above the bay, foot
    [[0, -1, 0], [[DECK + e, yL, zW], [DECK + e, yL, zE], [RIM, yL, zE], [RIM, yL, zW2]]], [[0, 0, 1], [[DECK, yF, zW], [DECK, yL, zW], [RIM, yL, zW2], [RIM, yF, zW2]]],                                                      // the ledge with the lower sockets, the wall left of it
    [L, [[RIM, yF, zW2], [RIM, yF, zF], [RIM, yL, zF], [RIM, yL, zW2]]], [[-1, 1, 0], [[RIM, yF, zW], [RIM, yF, zF], [RIDGE, yR, zF], [RIDGE, yR, zW]]], [[-1, -1, 0], [[RIDGE, yR, zW], [RIDGE, yR, zF], [RIM, yBB, zF], [RIM, yBB, zW]]],      // floor under it, and the ridge along the foot
    [[0, 0, 1], [[RIM, yF, zF], [RIDGE, yR, zF], [RIM, yBB, zF]]], [[0, 0, 1], [[DECK, yF, zW], [DECK, yS, zW], [RIM, yBB, zW], [RIM, yF, zW]]],
    [L, [[FLOOR, yL, zE - 0.005], [FLOOR, yL, zF], [FLOOR, yB, zF], [FLOOR, yB, zE - 0.005]]], [[0, -1, 0], [[DECK, yB, zE - 0.005], [DECK, yB, zE], [RIM, yB, zF], [FLOOR, yB, zF], [FLOOR, yB, zE - 0.005]]], [[0, 0, -1], [[RIM, yL, zF], [FLOOR, yL, zF], [FLOOR, yB, zF], [RIM, yB, zF]]],     // the bay at the side
    [[0, 0, 1], [[DECK + e, yL, zE], [DECK + 0.0040, yL, zE], [DECK + 0.0040, yB, zE], [DECK + e, yB, zE]]], [[1, 0, 0], [[DECK + 0.0040, yL, zE], [DECK + 0.0040, yL, zE - 0.005], [DECK + 0.0040, yB, zE - 0.005], [DECK + 0.0040, yB, zE]]],
    [[0, 1, 0], [[DECK + e, yL + 0.0075, zE - 0.005], [DECK + e, yL + 0.0075, zE], [FLOOR, yL + 0.0075, zE + 0.024], [FLOOR, yL + 0.0075, zE - 0.005]]], [[0, -1, 0], [[DECK + e, yL, zE], [FLOOR, yL, zE + 0.024], [FLOOR, yL, zE]]], [[-1, 0, 1], [[DECK + e, yL, zE], [FLOOR, yL, zE + 0.024], [FLOOR, yL + 0.0075, zE + 0.024], [DECK + e, yL + 0.0075, zE]]],      // web at the bay's foot
    // the raised block at the top left, its upper side full of holes (3087)
    [L, [[DECK + 0.0008, yT - 0.004, -0.250], [DECK + 0.0008, yT - 0.004, -0.0915], [DECK + 0.0008, 0.1545, -0.0915], [DECK + 0.0008, 0.1545, -0.250]]], [[-1, 1, 0], [[DECK + 0.0008, 0.1545, -0.250], [DECK + 0.0008, 0.1545, -0.0915], [DECK + 0.0023, 0.156, -0.0915], [DECK + 0.0023, 0.156, -0.250]]],
    [[0, 0, 1], [[DECK + 0.0008, yT - 0.004, -0.0915], [DECK + 0.0008, 0.1545, -0.0915], [DECK + 0.0023, 0.156, -0.0915], [-0.018, 0.156, -0.0915]]], [[0, 0, -1], [[DECK + 0.0008, yT - 0.004, -0.250], [DECK + 0.0008, 0.1545, -0.250], [DECK + 0.0023, 0.156, -0.250], [-0.018, 0.156, -0.250]]],
  ]), [0, 0, 0]]]); };

// ---- everything printed, and the few white things: one picture. px of the picture ← place on the set
const PIC = [1024, 384], SHELL = '#121314';
const print = () => { const c = document.createElement('canvas'); [c.width, c.height] = PIC; const g = c.getContext('2d'); g.fillStyle = SHELL; g.fillRect(0, 0, ...PIC);
  // vents: slanting slots, 5 mm apart, in two rows
  g.strokeStyle = '#020202'; g.lineWidth = 7; g.lineCap = 'round'; for (let i = -1; i < 60; i++) for (const [a, b] of [[14, 68], [82, 136]]) { const x = i * 17 + 12, s = (y) => x + (150 - y) * 0.55; g.beginPath(); g.moveTo(s(a), a); g.lineTo(s(b), b); g.stroke(); }
  g.fillStyle = SHELL; g.fillRect(0, 150, 1024, 234); g.fillStyle = '#020202'; for (let r = 0; r < 3; r++) for (let i = 0; i < 36; i++) { g.beginPath(); g.ellipse(14 + i * 14 + (r % 2) * 7, 172 + r * 20, 4.6, 3.4, 0, 0, 7); g.fill(); }
  // the strip under the lower sockets: gloss black, a sign under each; the last three are joined by a line
  g.fillStyle = '#08090a'; g.fillRect(0, 226, 640, 50); g.fillStyle = g.strokeStyle = '#8f9296'; const at = (z) => (z - 0.0113) / 0.1875 * 640; g.lineWidth = 2.2; g.lineCap = 'butt'; g.font = '700 9px sans-serif'; g.textAlign = 'center';
  for (const z of [0.097, 0.1127]) g.fillRect(at(z) - 1, 230, 2, 42); for (const z of [0.0885, 0.1040]) { const x = at(z); g.fillRect(x - 7, 238, 14, 14); g.fillStyle = '#08090a'; g.fillRect(x - 3, 242, 6, 7); g.fillStyle = '#8f9296'; g.fillRect(x - 8, 258, 16, 4); }
  for (const z of [0.1180, 0.1320, 0.1470]) { const x = at(z); g.beginPath(); g.ellipse(x, 244, 5, 7, 0, 0, 7); g.stroke(); g.fillRect(x - 1, 251, 2, 13); } g.fillRect(at(0.1180), 263, at(0.1470) - at(0.1180), 2); g.fillStyle = '#08090a'; g.fillRect(at(0.1320) - 14, 258, 28, 12); g.fillStyle = '#8f9296'; g.fillRect(at(0.1320) - 10, 261, 20, 5);
  // beside the bay's sockets: a dot and a headphone, a double USB socket
  g.beginPath(); g.arc(24, 318, 4, 0, 7); g.fill(); g.lineWidth = 3; g.beginPath(); g.arc(50, 318, 11, 2.6, 6.8); g.stroke(); g.fillRect(36, 318, 6, 12); g.fillRect(58, 318, 6, 12); for (const x of [92, 110]) g.strokeRect(x, 298, 11, 40); g.fillRect(132, 296, 2.5, 44);
  // the white label on the edge (3090): bar codes in two rows; what it says cannot be read
  g.fillStyle = '#e4e4df'; g.fillRect(640, 226, 384, 92); g.fillStyle = '#1b1b1c'; let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647; for (const [y, h, x0, x1] of [[250, 18, 700, 860], [278, 20, 700, 960]]) for (let x = x0; x < x1;) { const w = 2 + Math.floor(rnd() * 5); g.fillRect(x, y, w, h); x += w + 2 + Math.floor(rnd() * 5); } g.fillStyle = '#8a8a88'; for (const [y, x1] of [[240, 850], [303, 930]]) for (let x = 700; x < x1; x += 7) g.fillRect(x, y, 5, 5);
  g.fillStyle = '#e8e8e4'; g.fillRect(960, 340, 64, 44);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const uvOf = (x, y) => [x / PIC[0], 1 - y / PIC[1]], WHITE = uvOf(992, 362);
/** a piece of the picture on four corners: lower left, lower right, upper right, upper left as one looks at it */
const patch = (out, pts, [x, y, w, h]) => faces([[out, pts, [uvOf(x, y + h), uvOf(x + w, y + h), uvOf(x + w, y), uvOf(x, y)]]]);
const allWhite = (g) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, ...WHITE); return g; };

/** the still parts of the back, by material: { shell, dark, metal, bolt, print } and `stick` (hangs by itself, its lead ends in its top) */
export function tvBackGeo(W, H) {
  const dark = [], metal = [], bolt = [], print = [], at = (l, g, p = [0, 0, 0], r = [0, 0, 0]) => l.push([g, p, r]);
  // screws of the housing with their dark recesses, a covered hole, a fine seam round the lower left field
  for (const [y, z] of [[0.0665, 0.1950], [-0.0158, 0.1947], [-0.0530, 0.1750], [-0.0530, 0.0392]]) { at(dark, new THREE.RingGeometry(0.0030, 0.0040, 16).rotateY(-HP), [DECK - 0.0002, y, z]); at(dark, cyl(0.0026, 0.0008, 12), [DECK - 0.0002, y, z], ALONG_X); at(bolt, boxGeo(0.0004, 0.0028, 0.0005), [DECK - 0.0006, y, z], [0.5, 0, 0]); at(bolt, boxGeo(0.0004, 0.0028, 0.0005), [DECK - 0.0006, y, z], [0.5 + HP, 0, 0]); }
  at(dark, new THREE.RingGeometry(0.0090, 0.0097, 28).rotateY(-HP), [DECK - 0.0002, 0.1085, 0.1710]); at(dark, boxGeo(0.0004, 0.100, 0.0008), [DECK, -0.072, -0.1065]); at(dark, boxGeo(0.0004, 0.0008, 0.146), [DECK, -0.1218, -0.1795]); at(dark, boxGeo(0.0004, 0.0012, 0.0012), [DECK, -0.1216, -0.1068]);
  at(dark, cyl(0.0034, 0.0006, 14), [-0.0225, -0.1470, zL - 0.0002], ALONG_Z); at(bolt, cyl(0.0020, 0.0008, 12), [-0.0225, -0.1470, zL - 0.0003], ALONG_Z);                                                        // the one on the left edge (3090, 3084)
  for (const [z, y0, y1] of [[0.2133, -0.050, 0.0985], [0.2275, -0.050, 0.0985]]) at(dark, boxGeo(0.0004, y1 - y0, 0.0006), [FLOOR, (y0 + y1) / 2, z]);                             // two fine lines down its floor
  // the bay at the side: a bare metal plate with the headphone's hole, two USB sockets, three HDMI sockets
  const zP = 0.1995; at(metal, boxGeo(0.0245, 0.1520, 0.0010), [-0.0250, 0.0250, zP - 0.0005]); at(metal, boxGeo(0.0010, 0.1500, 0.0030), [-0.0135, 0.0250, zP + 0.0015]); at(dark, cyl(0.0036, 0.0006, 18), [-0.0222, 0.0730, zP + 0.0002], ALONG_Z);
  at(dark, boxGeo(0.0146, 0.0156, 0.0006), [-0.0275, 0.0298, zP + 0.0001]); for (const x of [-0.0310, -0.0242]) { at(metal, boxGeo(0.0058, 0.0008, 0.0022), [x, 0.0368, zP + 0.0008]); at(metal, boxGeo(0.0058, 0.0008, 0.0022), [x, 0.0228, zP + 0.0008]); at(metal, boxGeo(0.0018, 0.0120, 0.0016), [x + (x < -0.027 ? 0.0021 : -0.0021), 0.0298, zP + 0.0008]); }
  for (const y of [0.0095, -0.0115, -0.0345]) at(metal, boxGeo(0.0070, 0.0172, 0.0024), [-0.0255, y, zP + 0.0010]);
  // their plugs: a ribbed one, a smooth one, and the short lead of the stick
  at(dark, boxGeo(0.0112, 0.0188, 0.0250), [-0.0262, 0.0095, 0.2142]); for (const z of [0.2085, 0.2115, 0.2145, 0.2175]) at(dark, boxGeo(0.0118, 0.0120, 0.0012), [-0.0264, 0.0095, z]); at(metal, boxGeo(0.0116, 0.0150, 0.0014), [-0.0262, 0.0095, 0.2262]);
  at(dark, boxGeo(0.0110, 0.0178, 0.0240), [-0.0262, -0.0115, 0.2137]); at(dark, boxGeo(0.0114, 0.0168, 0.0226), [-0.0262, -0.0345, 0.2130]);
  for (const [y, z, n, r] of [[0.0095, 0.2285, 4, 0.0046], [-0.0115, 0.2275, 4, 0.0045], [-0.0345, 0.2255, 3, 0.0036]]) { for (let i = 0; i < n; i++) at(dark, cyl(r, 0.0019, 10), [-0.0262, y, z + i * 0.0030], ALONG_Z); at(dark, cyl(r * 0.7, n * 0.0030, 8), [-0.0262, y, z + (n - 1) * 0.0015], ALONG_Z); }      // ribs, and what they sit on: without it they hung in the air, and with them the stick on its cable
  for (const y of [0.0095, -0.0115, -0.0345]) at(dark, boxGeo(0.0046, 0.0136, 0.0120), [-0.0262, y, 0.1975]);      // the plugs' tongues, in their sockets,
  at(dark, boxGeo(FLOOR + 0.0372 + 0.0010, 0.1500, 0.0010), [(FLOOR + 0.0010 - 0.0372) / 2, 0.0250, zP - 0.0016]);      // and the black board behind the bright plate, which holds those (tests/touch.test.mjs)
  // lower row: the 12 V plug, three round sockets, the aerial's screwed plug
  at(dark, cyl(0.0046, 0.0170, 14), [-0.0300, yL - 0.0085, 0.0145]); for (let i = 0; i < 3; i++) at(dark, cyl(0.0042, 0.0016, 14), [-0.0300, yL - 0.0190 - i * 0.0026, 0.0147]);
  for (const z of [0.1184, 0.1308, 0.1440]) { at(metal, cyl(0.0040, 0.0085, 18), [-0.0300, yL - 0.0042, z]); at(dark, cyl(0.0027, 0.0090, 14), [-0.0300, yL - 0.0042, z]); at(metal, boxGeo(0.0100, 0.0012, 0.0100), [-0.0300, yL - 0.0004, z]); }
  at(bolt, cyl(0.0050, 0.0080, 20), [-0.0300, yL - 0.0040, 0.1815]); at(bolt, cyl(0.0065, 0.0070, 6), [-0.0300, yL - 0.0105, 0.1815]); at(bolt, cyl(0.0056, 0.0165, 20), [-0.0300, yL - 0.0222, 0.1812]); at(bolt, cyl(0.0058, 0.0014, 20), [-0.0300, yL - 0.0262, 0.1812]);
  // foot: the round hollow for the stand (the hole stays empty; a nylon clamp for the cables is screwed into it), and a small step under the lower edge
  { const lean = 0.41, y = -0.1420, z = 0.0060; at(dark, cyl(0.0265, 0.0010, 32), [-0.0268, y, z], [0, 0, HP - lean]); at(dark, new THREE.TorusGeometry(0.0268, 0.0011, 4, 24).rotateY(HP), [-0.0270, y, z], [0, 0, -lean]); at(bolt, cyl(0.0040, 0.0022, 14), [-0.0385, -0.1395, 0.0060], ALONG_X); at(dark, cyl(0.0050, 0.0110, 14), [-0.0320, -0.1395, 0.0060], ALONG_X); }
  at(dark, boxGeo(0.0100, 0.0050, 0.0470), [-0.0120, -H / 2 - 0.0016, 0.1080]); at(dark, boxGeo(0.0080, 0.0030, 0.0180), [-0.0120, -H / 2 - 0.0050, 0.1000]);
  // the cables that stay on the set: aerial, 12 V, and the stick's stout HDMI cable (over the edge, down behind the stick), all to the clamp
  at(dark, wire([[-0.0262, 0.0095, 0.2370], [-0.0268, 0.0088, 0.2500], [-0.0300, 0.0010, 0.2760], [-0.0330, -0.0200, 0.2920], [-0.0345, -0.0500, 0.2965], [-0.0345, -0.0850, 0.2860], [-0.0335, -0.1130, 0.2600], [-0.0345, -0.1290, 0.2250], [-0.0370, -0.1370, 0.1700], [-0.0385, -0.1420, 0.1050], [-0.0420, -0.1480, 0.0480], [-0.0490, -0.1555, 0.0070], CLAMP_IN[0]], 0.0036, 46, 6));
  at(dark, wire([[-0.0300, -0.0880, 0.1812], [-0.0305, -0.1020, 0.1790], [-0.0335, -0.1200, 0.1620], [-0.0380, -0.1370, 0.1260], [-0.0410, -0.1510, 0.0800], [-0.0425, -0.1570, 0.0320], CLAMP_IN[1]], 0.0034, 28, 6));
  for (const o of [-0.0011, 0.0011]) at(dark, wire([[-0.0300, -0.0850, 0.0147 + o], [-0.0290, -0.1000, 0.0200 + o], [-0.0290, -0.1160, 0.0420 + o], [-0.0330, -0.1250, 0.0640 + o], [-0.0390, -0.1380, 0.0700 + o], [-0.0430, -0.1480, 0.0470], [-0.0470, -0.1530, 0.0150 + o], [CLAMP_IN[2][0] + o, CLAMP_IN[2][1], CLAMP_IN[2][2]]], 0.0012, 26, 5));
  at(dark, wire([[-0.0262, -0.0345, 0.2320], [-0.0266, -0.0352, 0.2420], [-0.0300, -0.0440, 0.2520], [-0.0400, -0.0660, 0.2640], [-0.0510, -0.0840, 0.2790], [-0.0569, -0.0940, 0.2847]], 0.0019, 16, 5));
  // prints and white parts
  const Lx = [-1, 0, 0], up = [-1, 0.53, 0], k = 0.00035, c = (y) => DECK + (y - yT) * (RIM - DECK) / (yTT - yT) - k;
  print.push([patch(up, [[c(0.1215), 0.1215, -0.0885], [c(0.1215), 0.1215, 0.2030], [c(0.1625), 0.1625, 0.2030], [c(0.1625), 0.1625, -0.0885]], [0, 0, 1024, 150]), [0, 0, 0]]);
  print.push([patch([0, 1, 0], [[DECK + 0.0030, 0.156 + k, -0.249], [DECK + 0.0030, 0.156 + k, -0.093], [-0.0205, 0.156 + k, -0.093], [-0.0205, 0.156 + k, -0.249]], [0, 156, 512, 68]), [0, 0, 0]]);
  print.push([patch(Lx, [[RIM - k, -0.0886, 0.0113], [RIM - k, -0.0886, 0.1988], [RIM - k, -0.0743, 0.1988], [RIM - k, -0.0743, 0.0113]], [0, 226, 640, 50]), [0, 0, 0]]);
  for (const [y, z, w, h, r] of [[0.0750, 0.2201, 0.0085, 0.0054, [12, 300, 60, 38]], [0.0313, 0.2195, 0.0080, 0.0077, [86, 292, 54, 52]]]) print.push([patch(Lx, [[FLOOR - k, y - h / 2, z - w / 2], [FLOOR - k, y - h / 2, z + w / 2], [FLOOR - k, y + h / 2, z + w / 2], [FLOOR - k, y + h / 2, z - w / 2]], r), [0, 0, 0]]);
  print.push([patch([0, 0, -1], [[-0.0186, 0.0365, zL - k], [-0.0186, -0.0085, zL - k], [-0.0293, -0.0085, zL - k], [-0.0293, 0.0365, zL - k]], [640, 226, 384, 92]), [0, 0, 0]]);
  { const s = new THREE.Shape().absarc(0, 0, 0.0104, 0, Math.PI * 2); s.holes.push(new THREE.Path().absarc(0, 0, 0.0086, 0, Math.PI * 2, true)); const ring = new THREE.ExtrudeGeometry(s, { depth: 0.0090, bevelEnabled: false, curveSegments: 14 }).translate(0, 0, -0.0045); print.push([allWhite(ring), CLAMP, [0, 0.15, 0]]); for (const x of [-0.0012, 0.0012]) print.push([allWhite(boxGeo(0.0016, 0.0130, 0.0088)), [-0.0400 + x, -0.1400, 0.0055]]); }
  return { shell: shellGeo(W, H), dark: mergeAt(dark), metal: mergeAt(metal), bolt: mergeAt(bolt), print: mergeAt(print) };
}
export const printMat = () => new THREE.MeshStandardMaterial({ name: 'tvPrint', map: print(), roughness: 0.72 });

// ---- the streaming stick: 99 x 30 x 14 mm, turned 22 degrees, hanging from its lead beside the lower corner (3086, 3085, 3088). Origin: where the lead goes in
export const STICK = { at: [-0.0569, -0.0940, 0.2847], turn: 0.38, len: 0.0970 };
export function stickGeo() {
  const L = STICK.len, dark = [[boxGeo(0.0140, L, 0.0300, { r: 0.0016 }), [0, -L / 2, 0]]], metal = [[boxGeo(0.0022, 0.0075, 0.0008), [0.0002, -0.0480, 0.0150]]];      // its USB socket stays empty
  // the arrow pressed into its face: a long bow with a hook at its upper end
  const bow = wire([[0, -0.0330, -0.0035], [0, -0.0400, 0.0010], [0, -0.0490, 0.0030], [0, -0.0580, 0.0022], [0, -0.0670, -0.0020]], 0.0007, 14, 4), hook = wire([[0, -0.0350, -0.0045], [0, -0.0328, -0.0035], [0, -0.0333, 0.0002]], 0.0006, 6, 4);
  return { dark: mergeAt(dark), mark: mergeAt([[bow, [-0.0068, 0, 0]], [hook, [-0.0068, 0, 0]]]), metal: mergeAt(metal) };
}

// ---- cables that move with the arm
export const CLAMP = [-0.0470, -0.1535, -0.0070];                         // where the bundle leaves the set
const CLAMP_IN = [[-0.0506, -0.1572, -0.0120], [-0.0434, -0.1575, -0.0120], [-0.0478, -0.1514, -0.0120]];
export const HDMI2 = { from: [-0.0262, -0.0115, 0.2370], dir: [0, 0, 1] };

/** A cable of a fixed length, as a row of points. It has a drawn shape for every position of the arm; between two of them the points go over from one shape to the other, those next to the set in
 *  the set's own frame, and are then put right: no stretching, and out of whatever `keep(p, i)` pushes them out of. The same position always gives the same picture. */
export class Cable {
  constructor(n, len) { this.n = n; this.len = len; this.seg = len / (n - 1); this.p = Array.from({ length: n }, () => new THREE.Vector3()); this.a = new THREE.Vector3(); this.b = new THREE.Vector3(); }
  /** the shape through these places; `slack`: [number of the place, direction] that move out until the length is right */
  shape(pts, slack = []) {
    const at = (s) => { const q = pts.map((v) => v.clone()); for (const [i, d] of slack) q[i].addScaledVector(d, s); const c = new THREE.CatmullRomCurve3(q, false, 'centripetal'); c.arcLengthDivisions = 240; return c; };
    let s = 0; if (slack.length) { const d = at(0).getLength() < this.len ? 0.004 : -0.004, far = (x) => (at(x).getLength() - this.len) * d > 0; let k = 0; while (k < 40 && !far(s + d)) { s += d; k++; } if (k === 40) s = 0; else for (let e = d / 2, i = 0; i < 6; i++, e /= 2) if (!far(s + e)) s += e; }      // step by step from where it was drawn
    return at(s).getSpacedPoints(this.n - 1);
  }
  /** from shape f to shape g ({ w: points in the camper, l: the same in the set's frame }); `out` turns the set's frame into the camper's as it stands now */
  blend(f, g, t, out, keep, other = null) {
    const { p, n, a, b } = this; for (let i = 0; i < n; i++) { p[i].copy(f.w[i]).lerp(g.w[i], t); const k = Math.max(0, 1 - i / (n * 0.30)); if (k) { out(b, a.copy(f.l[i]).lerp(g.l[i], t).toArray()); p[i].lerp(b, k * k * (3 - 2 * k)); } }
    if (t <= 0 || t >= 1) return;
    const seg = this.seg, pull = (i) => { a.copy(p[i + 1]).sub(p[i]); const l = a.length() || 1e-9, u = i < 3 ? 0 : 1, v = i + 1 > n - 4 ? 0 : 1, w = u + v; if (!w) return; a.multiplyScalar((l - seg) / l / w); if (u) p[i].add(a); if (v) p[i + 1].sub(a); };
    for (let k = 0; k < 16; k++) { if (k < 12) { for (let i = 0; i < n - 1; i++) pull(i); for (let i = n - 2; i >= 0; i--) pull(i); } for (let j = 0; j < 3; j++) for (let i = 3; i < n - 3; i++) p[i].addScaledVector(b.copy(p[i - 1]).add(p[i + 1]).multiplyScalar(0.5).sub(p[i]), 0.6); for (let i = 3; i < n - 3; i++) keep(p[i], i); }
    if (other) for (let i = 4; i < n - 4; i++) for (const o of other.p) if (Math.abs(o.x - p[i].x) < 0.013 && Math.abs(o.z - p[i].z) < 0.013 && o.y > p[i].y - 0.013 && o.y < p[i].y + 0.013) p[i].y = o.y + 0.013;      // over the bundle, not through it
  }
}
/** skin of one or more strands along a rope; strands: [[radius, sideways, up], …]. `pose(rope)` moves the corners, nothing is made anew */
export function ropeSkin(n, strands, round, per = 0, { twist = 0, ties = [] } = {}) {      // ties: points of the rope where a cable tie holds the strands
  const g = new THREE.BufferGeometry(), S = strands.length, R = round + 1, N0 = S * n * R, N = N0 + ties.length * 4 * R, P = new Float32Array(N * 3), M = new Float32Array(N * 3), U = new Float32Array(N * 2), ix = [];
  for (let s = 0; s < S; s++) for (let i = 0; i < n; i++) for (let k = 0; k < R; k++) { const o = (s * n + i) * R + k; U[o * 2] = i; U[o * 2 + 1] = k / round; if (i < n - 1 && k < round) ix.push(o, o + R, o + 1, o + 1, o + R, o + R + 1); }
  for (let b = 0; b < ties.length; b++) for (const e of [0, 1, 2]) for (let k = 0; k < round; k++) { const o = N0 + (b * 4 + e) * R + k; ix.push(o, o + R, o + 1, o + 1, o + R, o + R + 1); }
  for (const [k, a] of [['position', P], ['normal', M]]) g.setAttribute(k, new THREE.BufferAttribute(a, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('uv', new THREE.BufferAttribute(U, 2)); g.setIndex(ix);
  const t = new THREE.Vector3(), side = new THREE.Vector3(), up = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const pose = (rope) => {
    if (per) for (let i = 0; i < U.length / 2; i++) U[i * 2] = (Math.floor(i / R) % n) * rope.seg / per;
    side.set(0, 0, 0); for (let i = 0; i < n; i++) {
      t.copy(rope.p[Math.min(n - 1, i + 1)]).sub(rope.p[Math.max(0, i - 1)]).normalize(); d.crossVectors(t, Y); if (d.lengthSq() < 0.02 && side.lengthSq()) d.copy(side).addScaledVector(t, -side.dot(t)); d.normalize(); if (side.dot(d) < 0) d.negate(); side.copy(d); up.crossVectors(side, t);
      for (let s = 0; s < S; s++) { const [r, a0, b0] = strands[s], w0 = twist * i, a = a0 * Math.cos(w0) - b0 * Math.sin(w0), b = a0 * Math.sin(w0) + b0 * Math.cos(w0); c.copy(rope.p[i]).addScaledVector(side, a).addScaledVector(up, b); for (let k = 0; k < R; k++) { const w = k / round * Math.PI * 2, o = ((s * n + i) * R + k) * 3; d.copy(side).multiplyScalar(Math.cos(w)).addScaledVector(up, Math.sin(w)); M[o] = d.x; M[o + 1] = d.y; M[o + 2] = d.z; P[o] = c.x + d.x * r; P[o + 1] = c.y + d.y * r; P[o + 2] = c.z + d.z * r; } }
      const b = ties.indexOf(i); if (b >= 0) for (const [e, l, r] of [[0, -0.0018, 0.0070], [1, -0.0016, 0.0094], [2, 0.0016, 0.0094], [3, 0.0018, 0.0070]]) for (let k = 0; k < R; k++) { const w = k / round * Math.PI * 2, o = (N0 + (b * 4 + e) * R + k) * 3; d.copy(side).multiplyScalar(Math.cos(w)).addScaledVector(up, Math.sin(w)); M[o] = d.x; M[o + 1] = d.y; M[o + 2] = d.z; c.copy(rope.p[i]).addScaledVector(t, l).addScaledVector(d, r); P[o] = c.x; P[o + 1] = c.y; P[o + 2] = c.z; }
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; g.computeBoundingBox(); g.computeBoundingSphere();
  };
  return { g, pose };
}
/** pale and dark threads crossing at a slant, 2.5 mm apart: a weave from close by, one even silvery grey from a step away (3086) */
export function braidMat() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#2b2c2f'; g.fillRect(0, 0, 64, 256); g.lineCap = 'round';
  for (let k = 0; k < 8; k++) for (let i = -1; i < 3; i++) { const x = i * 32 + (k % 2) * 16, y = k * 32, s = k % 2 ? 1 : -1; for (const [o, col] of [[-7, '#767673'], [0, '#a9a8a2'], [7, '#898884']]) { g.strokeStyle = col; g.lineWidth = 5; g.beginPath(); g.moveTo(x + 9 + o - s * 5, y + 5); g.lineTo(x + 9 + o + s * 5, y + 27); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4; return new THREE.MeshStandardMaterial({ name: 'tvBraid', map: t, roughness: 0.6 });
}
