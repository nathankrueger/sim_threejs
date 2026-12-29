// What hangs on the front wall under the radio (4465; 2338, 2796, 3101, 3107, 6178): the black 120 V outlet of the rectangular kind with the GFCI's two buttons in its middle, the "Charging
// Station" with two USB sockets and a 12 V socket under rubber caps, and the little oak rack, which hangs 3.5 cm clear of the counter. Every place was read off 4465, 2796 and 3101 on the
// plane of the wall; they agree within 5 mm, and an American cover plate (70 x 114 mm) gave the scale.
import * as THREE from 'three';
import { mat } from '../../core/materials.js';
import { boxProjectUV, roundedRectShape } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { has12V, has120V } from '../../core/systems.js';
import { K, lmat, wood, boxGeo, mergeAt, slab } from './kit.js';

const V2 = (p) => p.map(([x, y]) => new THREE.Vector2(x, y));
const lathe = (pts, seg) => new THREE.LatheGeometry(V2(pts), seg).rotateX(Math.PI / 2);      // [radius, height off the wall]
/** plate of w x h whose back lies at z = 0 and whose face stands at d, its edge rounded over by b */
const pad = (w, h, d, r, b, seg = 3) => new THREE.ExtrudeGeometry(roundedRectShape(w, h, r), { depth: d - b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: seg, curveSegments: 5 });
/** the screw caps of the wooden parts on the kitchen's walls: brown-grey plastic domes, 14 mm across (4465, 2338, 3096) */
export const screwCap = () => lathe([[0.0070, 0], [0.0069, 0.0012], [0.0060, 0.0030], [0.0040, 0.0043], [0, 0.0049]], 20);
/** what is dark in a hole: a flat dark shape on the face, never drawn thinner than it is */
let GLOSS, DULL, hole; const holeMat = () => (hole ||= new THREE.MeshStandardMaterial({ name: 'socketHole', color: 0x050505, roughness: 0.9 }));

/** the wall's own frame: x = the world's z, y = its y, z out of the wall into the room */
export function buildRadioWall({ app, root }) {
  const wall = new THREE.Group(); wall.name = 'radioWall'; wall.userData.static = true; wall.position.x = K.bulkX - 0.001; wall.rotation.y = -Math.PI / 2; root.add(wall);
  outlet(app, wall, 0.8340, 2.4995);
  station(at(wall, 'usbStation', 0.9420, 2.5255), add);
  rack(at(wall, 'counterRack', 0, 0), add);
}
const add = (to, g, m, name) => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; to.add(o); return o; };
const at = (wall, name, x, y) => { const g = new THREE.Group(); g.name = name; g.userData.static = true; g.position.set(x, y, 0); wall.add(g); return g; };

// ---------------------------------------------------------------- 120 V outlet
/** 4465: glossy cover with a rounded rim, in it a dull face of 33 x 66.6 mm; both sockets have their round earth hole below, the left slot is the longer one; between them two wide buttons, the
 * upper one standing out a little further. Which of them is TEST cannot be read; like on the outlet outside it is the first one (inferred). The same outlet sits in the front bench's face (owner, 2026-12-29), where
 * 3095 shows its lamp: green while there is power. wall: a frame with z out of the wall; x, y: its middle there */
export function outlet(app, wall, x, y, { id = 'outlet.kitchen', label = 'Kitchen outlet (GFCI)', group = 'Kitchen' } = {}) {
  const g = at(wall, id.replace('.', '120'), x, y);
  const gloss = GLOSS ||= new THREE.MeshStandardMaterial({ name: 'outletGloss', color: 0x0c0c0d, roughness: 0.16 });      // plain, so that it goes into one draw with other plain parts
  const FACE = 0.0068, B = [0.0166, 0.0076];
  const plate = add(g, pad(0.070, 0.114, 0.0055, 0.0030, 0.0042, 4), gloss, 'outletPlate');
  const dull = DULL ||= new THREE.MeshStandardMaterial({ name: 'outletFace', color: 0x212426, roughness: 0.62 }), face = add(g, pad(0.0331, 0.0666, FACE, 0.0016, 0.0007, 2), dull, 'outletFace');
  const holes = [[new THREE.ShapeGeometry(roundedRectShape(0.0341, 0.0676, 0.0020), 3), [0, 0, 0.0059]]];      // the fine dark gap round the face
  const earth = new THREE.Shape(); earth.moveTo(-0.0029, -0.0027); earth.lineTo(0.0029, -0.0027); earth.lineTo(0.0029, 0); earth.absarc(0, 0, 0.0029, 0, Math.PI); earth.closePath();
  for (const [slots, hole] of [[0.0253, 0.0126], [-0.0170, -0.0291]]) holes.push([new THREE.PlaneGeometry(0.0026, 0.0088), [-0.0064, slots, FACE + 0.0004]], [new THREE.PlaneGeometry(0.0026, 0.0073), [0.0066, slots + 0.0004, FACE + 0.0004]], [new THREE.ShapeGeometry(earth, 6), [0, hole, FACE + 0.0004]]);
  holes.push([new THREE.PlaneGeometry(B[0] + 0.0012, 2 * B[1] + 0.0026), [0, -0.0004, FACE + 0.0004]], [new THREE.PlaneGeometry(0.0018, 0.0024), [0.0116, -0.0306, FACE + 0.0004]]);      // the buttons' well; the little window of its lamp
  add(g, mergeAt(holes), holeMat(), 'outletHoles').castShadow = false;
  add(g, mergeAt([0.0484, -0.0484].map((y) => [lathe([[0.0037, 0], [0.0033, 0.0010], [0.0018, 0.0016], [0, 0.0018]], 16), [0, y, 0.0054]])), gloss, 'outletScrews');
  const glow = new THREE.MeshStandardMaterial({ name: 'outletLamp', color: 0x021a06, emissive: 0x00ff18, emissiveIntensity: 0.03 }), lamp = add(g, new THREE.CircleGeometry(0.0010, 12).translate(0.0116, -0.0306, FACE + 0.0007), glow, 'outletLamp'); lamp.castShadow = false;
  // TEST cuts the power and RESET jumps out; pressed, it is on again
  const IN = 0.0009, OUT = 0.0024; let tripped = false; const live = () => has120V() && !tripped;
  const button = (y, name, rest) => { const o = add(g, pad(...B, 0.0030, 0.0008, 0.0006, 2).translate(0, 0, -0.0030), dull, name); o.position.set(0, y, FACE + rest); o.userData.noMerge = true; return o; };
  const test = button(0.0040, 'outletTest', 0.0014), reset = button(-0.0049, 'outletReset', IN);
  const push = () => { tripped = tripped ? !has120V() : live(); reset.position.z = FACE + (tripped ? OUT : IN); playSfx(tripped ? 'latch' : 'click', g, { zone: 'camper', volume: 0.4 }); };
  registerInteractable([test, reset, face, plate], { id, label, group, action: push, state: () => (tripped ? 'Tripped: no power' : live() ? '120 V on' : 'no 120 V'), verb: () => (tripped ? 'Press RESET' : 'Press TEST') });
  app.onUpdate(() => { const v = live() ? 0.03 : 0; if (glow.emissiveIntensity !== v) glow.emissiveIntensity = v; });
}

// ---------------------------------------------------------------- USB and 12 V
/** 4465 with both caps folded up, 3101, 3107 and 2796 with both shut: a dull plate of 106 x 43.5 mm on four bronze screws with a square drive, in it two round sockets 44 mm apart */
function station(g, add) {
  const X = 0.0222, T = 0.0034, blk = lmat('black');
  const plate = add(g, mergeAt([[pad(0.106, 0.0435, T, 0.0078, 0.0010, 2)], ...[-X, X].map((x) => [lathe([[0.0193, T - 0.001], [0.0191, T + 0.0012], [0.0180, T + 0.0022], [0.0166, T + 0.0020], [0.0158, T + 0.0004]], 40), [x, 0, 0]])]), blk, 'usbStation');
  { // everything printed, and what one sees in the sockets, in one picture: names, the USB insert, the 12 V socket's inside with its brass spring
    const c = document.createElement('canvas'), k = 9; c.width = 106 * k; c.height = 384; const q = c.getContext('2d'); q.translate(c.width / 2, c.height / 2); q.scale(k, k);      // 9 dots to the millimetre
     q.textAlign = 'center'; q.textBaseline = 'middle';
    const text = (t, x, y, h, font = '400', col = '#aeb4b9') => { q.font = `${font} ${h}px Arial, Helvetica, sans-serif`; q.fillStyle = col; q.fillText(t, x, -y); }, disc = (x, y, r, col) => { q.fillStyle = col; q.beginPath(); q.arc(x, -y, r, 0, 7); q.fill(); };
    text('Charging', 1.8, 17.2, 3.5); text('Station', 1.8, -17.2, 3.5);
    const u = -X * 1000, s = X * 1000; disc(u, 0, 15.8, '#0e0f10'); q.save(); q.translate(u, 0); text('5V', -5.6, 9.4, 3.9, 'italic 400'); text('1A', 2.8, 9.6, 3.9, 'italic 400'); text('5V', -5.0, -10.4, 3.9, 'italic 400'); text('2.1A', 4.6, -10.2, 3.9, 'italic 400');
    for (const y of [3.9, -4.3]) { q.fillStyle = '#17181a'; q.fillRect(-7.4, -y - 3.2, 14.6, 6.4); q.fillStyle = '#9a9c9d'; q.fillRect(-6.6, -y - 2.7, 13, 5.3); q.fillStyle = '#060606'; q.fillRect(-6.0, -y - 2.2, 11.8, 4.3); q.fillStyle = '#c9cbca'; q.fillRect(-5.6, -y - 2.0, 11, 1.7); q.fillStyle = '#3a2f22'; for (let i = 0; i < 4; i++) q.fillRect(-4.6 + i * 2.5, -y + 0.4, 1.5, 1.4); }
    disc(-10.6, -0.4, 1.9, '#1d2b40'); disc(-11.1, 0.1, 0.8, '#41566f'); q.restore();
    disc(s, 0, 15.8, '#0e0f10'); disc(s, 0, 10.6, '#090909'); const w = q.createLinearGradient(s - 10, 0, s + 10, 0); w.addColorStop(0, '#1a1c1c'); w.addColorStop(1, '#47504d'); disc(s, 0, 10.2, w); q.save(); q.beginPath(); q.arc(s, 0, 10.2, 0, 7); q.clip(); disc(s + 1.0, -0.4, 7.4, '#0b0b0b'); q.fillStyle = '#8d8a80'; q.fillRect(s - 8.6, -7.6, 5.4, 8.6); q.fillStyle = '#6b4a2b'; q.fillRect(s - 8.6, 1.0, 5.4, 1.4); disc(s - 5.6, 5.2, 1.7, '#8f5f3c'); disc(s - 5.8, 5.4, 0.7, '#d9a27a'); q.restore();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const W = 0.106, H = c.height / k / 1000, cut = (sh, x, y, z) => { const p = new THREE.ShapeGeometry(sh, 10), P = p.attributes.position, uv = p.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, (P.getX(i) + x) / W + 0.5, (P.getY(i) + y) / H + 0.5); return [p, [x, y, z]]; }, round = new THREE.Shape().absarc(0, 0, 0.0158, 0, Math.PI * 2);
    const m = new THREE.Mesh(mergeAt([cut(roundedRectShape(0.018, 0.0045, 0.001), 0.0018, 0.0172, T + 0.0005), cut(roundedRectShape(0.018, 0.0045, 0.001), 0.0018, -0.0172, T + 0.0005), cut(round, -X, 0, T + 0.0006), cut(round, X, 0, T + 0.0006)]), new THREE.MeshStandardMaterial({ name: 'usbStationPrint', map: t, roughness: 0.6 })); m.name = 'usbStationPrint'; m.receiveShadow = true; g.add(m); }
  add(g, lathe([[0.0131, T + 0.0005], [0.0129, T + 0.0014], [0.0120, T + 0.0022], [0.0108, T + 0.0018], [0.0104, T + 0.0005]], 36).translate(X, 0, 0), mat('chromeIndoor'), 'socketRim');
  add(g, mergeAt([-1, 1].flatMap((a) => [-1, 1].map((b) => [lathe([[0.0038, 0], [0.0034, 0.0014], [0.0021, 0.0023], [0, 0.0026]], 16), [a * 0.0436, b * 0.0124, T]]))), new THREE.MeshStandardMaterial({ name: 'bronzeScrew', color: 0x8d6d42, metalness: 0.9, roughness: 0.34 }), 'stationScrews');
  add(g, mergeAt([-1, 1].flatMap((a) => [-1, 1].map((b) => [new THREE.PlaneGeometry(0.0024, 0.0024), [a * 0.0436, b * 0.0124, T + 0.0027], [0, 0, 0.3 * a + 0.5 * b]]))), holeMat(), 'stationScrewDrives').castShadow = false;
  // rubber caps, 31 mm across, each on a strap at the upper left of its socket; folded up they lie against the wall over the plate and show their inner side: two tongues for the USB sockets, a
  // collar for the 12 V one (4465)
  for (const [i, x, id, label] of [[0, -X, 'station.usb', 'USB sockets'], [1, X, 'station.12v', '12 V socket']]) cap(g, add, blk, { usb: i === 0, x, z: T + 0.0024, id, label });
}
/** The line a cap turns on runs through its strap, past the middle of the socket at HINGE, and is square to the way from the shut cap's middle to the open one's (4465: 15 mm toward the passenger's wall, 23 up). */
const HINGE = [0.0076, 0.0116], TURN = Math.atan2(HINGE[1], HINGE[0]) - Math.PI / 2;
function cap(g, add, m, { usb, x, z, id, label }) {
  const far = Math.hypot(...HINGE), turn = new THREE.Group(), lid = new THREE.Group(); turn.position.set(x + HINGE[0], HINGE[1], z); turn.rotation.z = TURN; turn.userData.static = true; g.add(turn); turn.add(lid);      // in here x runs along the line, y away from the socket
  const R = 0.0155, strapX = -0.0128, parts = [[lathe([[R, 0], [R, 0.0020], [R - 0.0010, 0.0027], [0.0090, 0.0027], [0.0084, 0.0021], [0, 0.0021]], 36), [0, -far, 0]], [new THREE.CircleGeometry(R, 36).rotateX(Math.PI), [0, -far, 0]],
    [pad(0.0140, 0.0092, 0.0022, 0.0040, 0.0006, 2), [(R + 0.0020) * Math.cos(TURN), -far + (R + 0.0020) * Math.sin(TURN), 0.0002], [0, 0, TURN]], [pad(0.0070, 0.0120, 0.0018, 0.0030, 0.0005, 2), [strapX, -0.0040, 0.0002]]];      // the disc, the tab one pulls it by, the strap
  parts.push(...(usb ? [-0.0045, 0.0045].map((y) => [boxGeo(0.0100, 0.0036, 0.0060, { r: 0.0008, tile: 1 }), [0, -far + y, -0.0030]]) : [[lathe([[0.0074, 0], [0.0074, -0.0060], [0.0080, -0.0066], [0.0096, -0.0060], [0.0098, 0]], 32), [0, -far, 0]]]));
  const o = add(lid, mergeAt(parts), m, 'stationCap'); add(turn, new THREE.CylinderGeometry(0.0021, 0.0021, 0.0075, 12).rotateX(Math.PI / 2).translate(strapX, 0.0006, -0.0018), m, 'stationCapPost');
  const act = new Actuator({ duration: 0.45, ease: ease.inOutCubic, apply: (t) => { lid.rotation.x = -t * 2.95; }, onArrive: (v) => playSfx(v ? 'click' : 'latch', g, { zone: 'camper', volume: 0.2 }) });
  registerInteractable(o, { id, label: `${label} (cap)`, group: 'Kitchen', action: () => act.toggle(), state: () => (act.target > 0.5 ? `Open · ${has12V() ? 'on' : 'no 12 V'}` : 'Cap shut'), verb: () => (act.target > 0.5 ? 'Press the cap shut' : 'Fold the cap up') });
}

// ---------------------------------------------------------------- the oak rack
/** Two end boards with a rounded upper front corner, between them a back board on two capped screws, a floor and a front of three pieces: a rail on top, the board, and the floor's edge, the board set
 * back behind the other two (2338, 6178, 3107). Its underside hangs 3.5 cm over the counter (6178, 2796, 2338) */
function rack(g, add) {
  const X = [0.8785, 1.1780], Y = [2.3700, 2.4650], D = 0.0930, T = 0.0120, oak = wood(), a = X[0] + T, b = X[1] - T, front = 0.0860;
  const side = new THREE.Shape(), r = 0.0240; side.moveTo(0, Y[0]); side.lineTo(D, Y[0]); side.lineTo(D, Y[1] - r); side.quadraticCurveTo(D, Y[1], D - r, Y[1]); side.lineTo(0, Y[1]); side.closePath();      // (off the wall, up)
  const e = 0.0012, end = new THREE.ExtrudeGeometry(side, { depth: T - 2 * e, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelOffset: -e, bevelSegments: 2, curveSegments: 8 }).rotateY(-Math.PI / 2).translate(T - e, 0, 0);
  boxProjectUV(end, 0.6, { grainAxis: 'y' });
  const board = (g0, u, v) => { const q = g0.clone(), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) + u, uv.getY(i) + v); return q; };      // from the flame-figured part of the picture (kit.js, cutBoard)
  add(g, mergeAt([[board(end, 0.40, (1.2 - 0.80) / 0.6), [X[0], 0, 0]], [board(end, 0.90, (1.2 - 1.12) / 0.6), [X[1] - T, 0, 0]]]), oak, 'rackEnds');
  const rail = (y0, y1, z0, z1, name) => { slab(g, [a - 0.001, y0, z0], [b + 0.001, y1, z1], oak, { r: 0.0012 }).name = name; };
  rail(Y[0] + 0.0010, 2.4630, 0, T, 'rackBack'); rail(2.3725, 2.3870, T - 0.0010, front, 'rackFloor'); rail(2.3860, 2.4185, front - 0.0035 - T, front - 0.0035, 'rackFront'); rail(2.4175, 2.4340, front - 0.0230, front, 'rackRail');
  add(g, mergeAt([0.9320, 1.1390].map((x) => [screwCap(), [x, 2.4445, T]])), lmat('edgeDark'), 'rackCaps');
}
