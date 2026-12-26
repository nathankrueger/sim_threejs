// The oven's drop-down door (3101, 3103, 6178, 2338, 2817, 5576). In front a pane of black glass with a stainless strip along its foot and a silver bar handle: a brushed bar with a flat top and
// back and a rounded front, on chunky end pieces whose outer corner is rounded. Behind it a pan pressed from black enamelled steel: a raised frame that enters the oven's mouth, in it the inner glass
// with its black border, eight round holes along the foot, four screws, a slot for either hinge and seven slots in each side.
// Frame of the door: x from its middle, y from its foot, z like the range's.
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { roundedRectShape } from '../../../core/geom.js';
import { lmat, boxGeo, mergeAt } from '../kit.js';
import { outline, rect, rolled, Solid } from './outline.js';
import { DOOR, HINGE_X, MOUTH } from './range-dims.js';

/** handle for a door of width w. Origin: middle of the bar's back, +z away from the door. gap: bar's back to the door */
export function ovenHandle({ w, gap = 0.024 }) {
  const g = new THREE.Group(); g.name = 'ovenHandle';
  const brushed = mat('stainless').clone(); brushed.name = 'ovenHandleBar'; brushed.color.set(0xc4c6c9); brushed.roughness = 0.52; brushed.metalness = 0.80; const cap = brushed.clone(); cap.name = 'ovenHandleCap'; cap.map = cap.normalMap = cap.roughnessMap = null; cap.color.set(0xaeb1b5); cap.roughness = 0.52;
  const H = 0.0280, D = 0.0205, C = 0.0240, prof = (e) => { const s = new THREE.Shape(), h = H / 2 - e, d = D - e; s.moveTo(-e * 0, -h); s.lineTo(d * 0.46, -h); s.bezierCurveTo(d * 0.86, -h, d, -h * 0.42, d, h * 0.18); s.quadraticCurveTo(d, h, d * 0.66, h); s.lineTo(0, h); s.closePath(); return s; };   // (z, y)
  const bar = new THREE.ExtrudeGeometry(prof(0.0005), { depth: w - 2 * C + 0.004, bevelEnabled: false, curveSegments: 14 }); bar.rotateY(-Math.PI / 2); bar.scale(1, 1, 1); bar.translate(w / 2 - C + 0.002, 0, 0);
  { const p = bar.attributes.position, uv = bar.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / 0.30, (p.getY(i) + p.getZ(i)) / 0.30); }
  g.add(new THREE.Mesh(bar, brushed));
  const ends = [-1, 1].map((s) => { // end piece in plan (x, z): an arm from the door, rounded at the outer front corner
    const q = new THREE.Shape(), X = w / 2, r = 0.0075; q.moveTo(s * (X - C), -gap); q.lineTo(s * X, -gap); q.lineTo(s * X, D - r); q.quadraticCurveTo(s * X, D, s * (X - r), D); q.lineTo(s * (X - C), D); q.closePath();
    const e = new THREE.ExtrudeGeometry(q, { depth: H - 0.0032, bevelEnabled: true, bevelThickness: 0.0016, bevelSize: 0.0016, bevelOffset: -0.0016, bevelSegments: 4, curveSegments: 14 }); e.rotateX(Math.PI / 2); e.translate(0, H / 2 - 0.0016, 0); return [e, [0, 0, 0]]; });
  g.add(new THREE.Mesh(mergeAt(ends), cap));
  g.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); return g;
}

/**
 * The two hinges of the drop-down door (3101): out of a slot in a zinc plate at either lower corner of the range's mouth comes a forked arm, a lever is riveted between its cheeks and
 * goes down into a slot in the door's inner face. Shut, all of it is hidden. Frame of the range; foot: height of the door's lower edge, face: the mouth's front (z). Returns the group and
 * pose(angle): the arm ends in the door and always runs through its slot, what is too long of it stays in the range.
 */
export function ovenHinges({ foot, face }) {
  const g = new THREE.Group(); g.name = 'ovenHinges'; const zinc = mat('steelGalv'), A = [foot + 0.0190, face], B = [0.0200, DOOR.back], x3 = (f) => [-1, 1].flatMap((s) => f(s * HINGE_X)), L = 0.052, V = (p) => new THREE.Vector2(...p);
  const flat = (pts, t) => new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(V)), { depth: t, bevelEnabled: false }).rotateY(Math.PI / 2).translate(-t / 2, 0, 0);      // side view: (forward, up)
  const cheek = flat([[-0.0170, -0.0050], [-0.0120, -0.0030], [-0.0120, 0.0035], [-0.0160, 0.0060], [-L, 0.0060], [-L, -0.0080], [-0.0300, -0.0080]].map(([a, b]) => [-a, b]), 0.0013), lever = flat([[0.0040, -0.0090], [0.0060, -0.0020], [-0.0060, 0.0100], [-0.0100, 0.0125], [-0.0145, 0.0125], [-0.0185, 0.0095], [-0.0195, 0.0050], [-0.0180, -0.0010], [-0.0060, -0.0090]].map(([a, b]) => [-a, b]), 0.0026);
  const arm = new THREE.Mesh(mergeAt(x3((x) => [[cheek, [x - 0.0032, 0, 0]], [cheek, [x + 0.0032, 0, 0]], [boxGeo(0.0077, 0.0013, 0.0320, { tile: 1 }), [x, 0.0054, -0.0360]], [lever, [x, 0, 0]], [new THREE.CylinderGeometry(0.0026, 0.0026, 0.0100, 12).rotateZ(Math.PI / 2), [x, 0.0004, -0.0160]]])), zinc);
  const plate = new THREE.Mesh(mergeAt(x3((x) => [[boxGeo(0.0170, 0.0360, 0.0012, { tile: 1 }), [x, A[0] - 0.0060, face + 0.0004]]])), zinc), slot = new THREE.Mesh(mergeAt(x3((x) => [[boxGeo(0.0098, 0.0230, 0.0004, { tile: 1 }), [x, A[0] - 0.0100, face + 0.0011]], [boxGeo(0.0050, 0.0050, 0.0004, { tile: 1 }), [x, A[0] + 0.0070, face + 0.0011]]])), lmat('black'));
  for (const m of [arm, plate, slot]) { m.receiveShadow = true; m.userData.noPick = true; g.add(m); } arm.userData.noMerge = true; arm.name = 'ovenHingeArms';
  return { g, pose: (a) => { const c = Math.cos(a), s = Math.sin(a), y = foot + B[0] * c - B[1] * s, z = B[0] * s + B[1] * c; arm.position.set(0, y, z); arm.rotation.x = Math.atan2(A[0] - y, z - A[1]); } };
}

/** strip along the foot of the door, 45 mm high (measured on 3103), wrapped round its lower edge (3101). w: door width, z: door's front face. The sheet's own thickness is
 * shaded like its face: 1 mm of rounded, mirror-bright edge was narrower than a pixel and drew a dashed line above and below (user) */
export function footStrip({ w, z }) {
  const m = mat('stainless').clone(); m.name = 'ovenFootStrip'; m.roughness = 0.40;
  const g = boxGeo(w, 0.0480, 0.0060, { tile: 0.4 }), N = g.attributes.normal; for (let i = 0; i < N.count; i++) if (N.getZ(i) < 0.5) N.setXYZ(i, N.getX(i) * 0.15, N.getY(i) * 0.15, 0.989);      // a hair off the front's own direction: the brushed grain needs that much to lie on these faces, without it they turn to noise
  const o = new THREE.Mesh(g, m); o.position.set(0, 0.0236, z - 0.0011); o.castShadow = o.receiveShadow = true; o.name = 'ovenFootStrip'; return o;
}

/** the porcelain of door and front: a warm, wet-looking black (3101, 5576). Very dark blue (owner) is the inside: oven-inside.js */
let porcelain; export const ovenBlack = () => (porcelain ||= new THREE.MeshPhysicalMaterial({ name: 'ovenPorcelain', color: 0x0d0c0b, roughness: 0.20, clearcoat: 1, clearcoatRoughness: 0.10 }));

/** the pan's raised frame, the inner glass and the clear part in its middle: [half width, foot, top]. The outer pane is clear in the same place */
const FRAME = [0.2120, 0.0320, 0.2380], GLASS = [0.1920, 0.0440, 0.2060], CLEAR = [0.1800, 0.0560, 0.1950], area = ([x, y0, y1], r) => rect(-x, y0, x, y1, r);
const CLEAR_W = 2 * CLEAR[0], CLEAR_H = CLEAR[2] - CLEAR[1], CLEAR_Y = (CLEAR[1] + CLEAR[2]) / 2;

/** outer pane with its clear window; `window` is the clear part, a dark tinted sheet: the lit oven shows through it, the dark one looks black */
export function doorPane() {
  const T = 0.0052, e = 0.0012, s = roundedRectShape(DOOR.w, DOOR.h, 0.004); s.holes.push(roundedRectShape(CLEAR_W, CLEAR_H, 0.010, { path: true, cx: 0, cy: CLEAR_Y - DOOR.h / 2 }));
  const g = new THREE.ExtrudeGeometry(s, { depth: T - 2 * e, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 2, curveSegments: 8 }).translate(0, DOOR.h / 2, DOOR.front - T + e);
  // seen along the door's side, its rounded edges mirrored the bright room in a line thinner than a pixel, drawn as dashes: they are shaded like the side they belong to
  const N = g.attributes.normal, P = g.attributes.position, mid = DOOR.front - T / 2;
  for (let i = 0; i < N.count; i++) { const x = N.getX(i), y = N.getY(i), z = P.getZ(i) < mid ? 0 : N.getZ(i), side = Math.hypot(x, y); if (side < 0.05) continue; const l = Math.hypot(side, z), up = Math.abs(y) > Math.abs(x); N.setXYZ(i, up ? 0 : Math.sign(x) * side / l, up ? Math.sign(y) * side / l : 0, z / l); }
  const black = mat('glassBlack').clone(); black.name = 'ovenGlass'; black.envMapIntensity = 0.45;      // from above it stays black, it does not mirror the carpet (2817)
  const pane = new THREE.Mesh(g, black); pane.name = 'ovenDoorPane'; pane.castShadow = pane.receiveShadow = true;
  const window = new THREE.Mesh(new THREE.PlaneGeometry(CLEAR_W + 0.008, CLEAR_H + 0.008).translate(0, CLEAR_Y, DOOR.front - 0.0006), new THREE.MeshPhysicalMaterial({ name: 'ovenWindow', color: 0x040405, roughness: 0.05, transparent: true, opacity: 0.44, clearcoat: 1, depthWrite: false })); window.name = 'ovenWindow';
  return { pane, window };
}

/** the door behind its pane (3101, 5576), in two groups: `shut` shows through the window at any time, `open` only while the door is not shut; `pan` = the pressed sheet, to take hold of */
export function doorInside() {
  const shut = new THREE.Group(), open = new THREE.Group(); shut.name = 'ovenDoorWindow'; open.name = 'ovenDoorInside'; const add = (geo, m, name, to = open) => { const o = new THREE.Mesh(geo, m); o.name = name; o.receiveShadow = true; to.add(o); return o; };
  const BASE = -DOOR.back, RISE = 0.0120, TOP = BASE + RISE, R = RISE / 2, back = -(DOOR.front - 0.0052), W = DOOR.w - 0.008, inset = (O, d) => O.map(([x, y, a, b]) => [x - a * d, y - b * d, a, b]), turn = (S) => S.geometry().rotateX(-Math.PI / 2);      // built lying down: x, height over the pane, y
  const arc = (f, n = 4) => Array.from({ length: n + 1 }, (_, i) => f(i / n * Math.PI / 2)), S = new Solid();
  const edge = outline(rect(-W / 2, 0.003, W / 2, DOOR.h - 0.003, 0.010)), frame = outline(area(FRAME, 0.022)), glass = outline(area(GLASS, 0.008)), holes = Array.from({ length: 8 }, (_, i) => [(i - 3.5) * 0.0420, 0.0170]), round = ([x, y], r) => outline(rect(x - r, y - r, x + r, y + r, r), Math.PI / 9);
  S.wall(edge, rolled(back, BASE, R, 0, 4), false).face(edge, [frame, ...holes.map((c) => round(c, 0.0085 - R))], R, BASE);
  S.wall(frame, [...arc((a) => [-R + R * Math.sin(a), BASE + R * (1 - Math.cos(a)), Math.sin(a), Math.cos(a)]), ...arc((a) => [R * (1 - Math.cos(a)), BASE + R + R * Math.sin(a), Math.cos(a), Math.sin(a)]).slice(1)], false);
  S.face(inset(frame, R), [glass], 0, TOP).wall(glass, [[0, TOP - 0.0022, 1, 0], [0, TOP, 1, 0]], true); for (const c of holes) S.wall(round(c, 0.0085), [[0, BASE - 0.0050, 1, 0], [0, BASE, 1, 0]], true);
  const pan = add(turn(S), ovenBlack(), 'ovenDoorPan'); pan.castShadow = true;
  // black: the glass's printed border, the dark sides of the space between the two panes, the ground of the round holes, the slots
  const D = new Solid(), clear = outline(area(CLEAR, 0.006)); D.face(glass, [clear], 0, TOP - 0.0020).wall(clear, [[0, back, 1, 0], [0, TOP - 0.0020, 1, 0]], true); add(turn(D), mat('glassBlack'), 'ovenDoorGlassBorder', shut).castShadow = true;      // like the pane in front of it, so that both share a draw
  const slots = holes.map(([x, y]) => [new THREE.CircleGeometry(0.0090, 18).rotateY(Math.PI), [x, y, -BASE + 0.0045]]); for (const s of [-1, 1]) { slots.push([boxGeo(0.0100, 0.0480, 0.0004, { tile: 1 }), [s * HINGE_X, 0.0340, DOOR.back - 0.0001]]); for (let i = 0; i < 7; i++) slots.push([boxGeo(0.0004, 0.0046, 0.0150, { r: 0.0001, tile: 1 }), [s * W / 2, DOOR.h - 0.0220 - i * 0.0092, -0.0045]]); }
  add(mergeAt(slots), lmat('black'), 'ovenDoorSlots');
  add(new THREE.PlaneGeometry(CLEAR_W, CLEAR_H).rotateY(Math.PI).translate(0, CLEAR_Y, -TOP + 0.0022), new THREE.MeshPhysicalMaterial({ name: 'ovenWindowInside', color: 0x0a1420, roughness: 0.06, clearcoat: 1, transparent: true, opacity: 0.34, depthWrite: false, side: THREE.DoubleSide }), 'ovenInnerGlass', shut);
  // four screws, each in a small dimple of its own, and the steel channel in either slot that the hinge's arm lies in
  const screw = new THREE.LatheGeometry([[0.0074, 0], [0.0070, 0.0009], [0.0050, 0.0009], [0.0045, 0.0022], [0.0028, 0.0031], [0, 0.0033]].map((q) => new THREE.Vector2(...q)), 20).rotateX(-Math.PI / 2), steel = [];
  for (const s of [-1, 1]) { for (const y of [0.1230, 0.2390]) steel.push([screw, [s * 0.2410, y, DOOR.back]]); }
  add(mergeAt(steel), lmat('pull'), 'ovenDoorScrews'); add(mergeAt([-1, 1].map((s) => [boxGeo(0.0056, 0.0420, 0.0006, { tile: 1 }), [s * HINGE_X, 0.0340, DOOR.back - 0.0004]])), mat('steelGalv'), 'ovenDoorChannels');
  add(mergeAt(steel.flatMap(([, [x, y]]) => [0, Math.PI / 2].map((a) => [new THREE.PlaneGeometry(0.0042, 0.0010).rotateY(Math.PI), [x, y, DOOR.back - 0.0034], [0, 0, a + 0.5]]))), lmat('black'), 'ovenDoorScrewCrosses');
  // While the door is shut neither the pan nor the front behind it is drawn. From the side one looked past the pane right into the oven, at the pizza (from the bed and from the entry): a plain black skirt in the pan's
  // outline, from the pane to the front, stands for both
  const skirt = add(turn(new Solid().wall(edge, [[0, back, 1, 0], [0, -MOUTH.z - 0.0003, 1, 0]], false)), ovenBlack(), 'ovenDoorSkirt', new THREE.Group()); skirt.userData.noMerge = true; skirt.castShadow = true;
  const sign = hotSign(); shut.add(sign); return { shut, open, pan, sign, skirt };
}
/** white sign low in the window, on the outer pane: a triangle with rising heat over three short lines. It reads right from outside; with the door open one sees it from behind (3101): then it is mirrored across its own plane (oven.js), which costs one draw where a two-sided picture takes two */
function hotSign() {
  const c = document.createElement('canvas'); c.width = 192; c.height = 256; const q = c.getContext('2d'); q.strokeStyle = q.fillStyle = '#d9dcde'; q.lineJoin = 'round'; q.lineWidth = 11; q.beginPath(); q.moveTo(96, 14); q.lineTo(182, 150); q.lineTo(10, 150); q.closePath(); q.stroke();
  q.lineWidth = 8; for (const x of [70, 96, 122]) { q.beginPath(); q.moveTo(x, 132); q.bezierCurveTo(x - 16, 112, x + 16, 100, x, 78); q.stroke(); } q.textAlign = 'center'; q.textBaseline = 'middle'; for (const [t, y, px] of [['CAUTION', 178, 38], ['HOT SURFACE', 210, 25], ['SAFETY GLASS', 238, 25]]) { q.font = `700 ${px}px Arial, Helvetica, sans-serif`; q.fillText(t, 96, y, 178); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.0220, 0.0293), new THREE.MeshStandardMaterial({ name: 'ovenHotSign', map: t, transparent: true, roughness: 0.6, depthWrite: false })); m.position.set(-0.0740, 0.1300, DOOR.front - 0.0012); m.name = 'ovenHotSign'; m.userData.noPick = m.userData.noMerge = true; return m;
}
