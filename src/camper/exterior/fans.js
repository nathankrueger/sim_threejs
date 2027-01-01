// Roof fans: the main one over the aisle by the door (Airxcel MaxxFan with rain sensor and remote: smoked lid that a motor
// lifts, 3 speeds) and the vent over the wet bath (lid cranked open by hand). Shapes and places are read off the photos
// 3067, 3076, 3108 (MaxxFan from below), 3073–3075 (bath) and 5614 (roof); the parts themselves are made in fan-parts.js.
import * as THREE from 'three';
import { OPENINGS, ceilingYAt } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, frameGeometry, tube } from '../../core/geom.js';
import { Actuator, Smoother, ease, near } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { noiseLoop, toneLoop, playSfx } from '../../core/audio.js';
import { setLoad, has12V } from '../../core/systems.js';
import { addCut, labelPlane, sealant, roundQuad, ringLoft } from './util.js';
import { roofYAt, roofTiltAt } from './shell.js';
import { lieOnRoof } from './roof-bed.js';
import { ceilAt } from '../interior/bath/mold.js';
import { markDynamic } from './merge.js';
import { rrect, circleLike, skin, turn, join, splitUp, slab, insideMat, screenMat, lidMats, buildRotor, deckShape, wingKnob, openRing } from './fan-parts.js';

const DOWN = [0, -1, 0], TAU = Math.PI * 2;
/** as core/lightzones.js does for the windows: when the eye opens up for the dim room, the view outside keeps its brightness */
const HOLD = 1.35;

/** What hangs below the ceiling, bound to the cabin's light: where the sleeve and the throat pass the ceiling line, the outdoor light would sparkle through. */
let cabin = null;
export const cabinMats = () => (cabin ||= { white: insideMat('fanWhite', { color: 0xeceae4, roughness: 0.4 }), black: insideMat('fanBlack', { color: 0x161616, roughness: 0.5 }), foam: insideMat('fanFoam', { color: 0x0d0d0d, roughness: 0.95 }), steel: insideMat('fanSteel', { color: 0x9da0a3, metalness: 1, roughness: 0.35 }), slot: insideMat('fanSlot', { color: 0x0b0b0b, roughness: 0.7 }) });

/** Mesh added to `root`, positions local to the ceiling. */
const putter = (root) => (g, m, name, { cast = true, ro = 0 } = {}) => { const q = new THREE.Mesh(g, m); q.name = name; q.castShadow = cast; if (!cast) q.userData.noCast = true; q.receiveShadow = true; q.renderOrder = ro; root.add(q); return q; };
/** Screw head seen from below at [x, y, z] (y = the face it sits on): a low dome with a cross in it. */
const screw = (put, name, [x, y, z], r = 0.0042, m = cabinMats().steel) => {
  put(new THREE.SphereGeometry(r, 16, 5, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1, 0.42, 1).translate(x, y, z), m, name, { cast: false });
  put(join([0.5, 0.5 + Math.PI / 2].map((a) => new THREE.BoxGeometry(r * 1.15, 0.0004, r * 0.24).rotateY(a))).translate(x, y - r * 0.42, z), cabinMats().slot, name, { cast: false });
};

function buildFan(app, group, spec, { id, label, manualLid = false }) {
  const s = spec.size, x = spec.x, z = spec.z, yRoof = roofYAt(x, z), yC = ceilingYAt(x, z), H = yRoof - yC;   // H: roof skin above the ceiling
  addCut('fan.' + id, [x, (yRoof + yC) / 2, z], [s / 2, H / 2 + 0.10, s / 2], 0.005, 1);
  const root = new THREE.Group(); root.name = 'fan.' + id; root.position.set(x, yC, z); root.rotation.x = roofTiltAt(x, z); group.add(root);
  const put = putter(root), white = mat('plasticWhite'), black = mat('plasticBlack');
  const uni = { k: { value: 0.6 }, glow: { value: 0 } }, lit = [];             // light through the lid; lit = [material, share of it]
  const parts = (manualLid ? buildBathVent : buildMaxxFan)({ root, put, s, H, yMould: ceilAt(z) - yC, white, black, uni, lit });
  const { rotor, hinge, garn, pose, knob, dial, kBase, glowK } = parts;

  // ---- state
  let on = false, speed = 2, reverse = false, dir = 1;
  markDynamic(hinge, rotor.group);
  const eye = new THREE.Vector3(), rpm = new Smoother(0, 1.4), dur = manualLid ? 3.2 : 4.5;
  const lidAct = new Actuator({ duration: dur, ease: ease.inOut, apply: (t, raw) => { pose(t); if (knob) knob.rotation.y = knob.userData.a0 + raw * TAU * 6; } });
  const obj = rotor.group;
  const whoosh = noiseLoop({ type: 'pink', filters: [{ type: 'lowpass', frequency: 1400 }, { type: 'peaking', frequency: 420, Q: 0.8, gain: 5 }], gain: 0.5, object: obj, zone: 'camper', refDistance: 1 });
  const motor = toneLoop({ type: 'triangle', frequency: 90, gain: 0.04, filter: { type: 'lowpass', frequency: 600 }, object: obj, zone: 'camper' });
  const lidMotor = toneLoop({ type: 'sawtooth', frequency: 240, gain: 0.03, filter: { type: 'bandpass', frequency: 1100, Q: 2 }, object: obj, zone: 'any' });
  app.onUpdate((dt) => {
    const powered = has12V();
    rpm.target = on && powered && (manualLid || lidAct.raw > 0.6) ? [0, 0.45, 0.75, 1][speed] : 0;
    if (dial) dial.rotation.y = near(dial.rotation.y, on ? -speed * 0.7 : 0, dt * 12);
    const r = rpm.tick(dt);
    if (r < 0.03) dir = reverse ? -1 : 1; else if (dir !== (reverse ? -1 : 1)) dir += Math.sign((reverse ? -1 : 1) - dir) * Math.min(dt * 1.5, 2);
    obj.rotation.y += THREE.MathUtils.clamp(dir, -1, 1) * r * dt * 31;
    rotor.blur(THREE.MathUtils.smoothstep(r, 0.14, 0.42));                     // faster than the eye follows: the blades melt into a disc
    whoosh.setLevel(r * r * 1.1);
    motor.setLevel(r); motor.setFreq(60 + r * 90);
    lidMotor.setLevel(lidAct.moving && !manualLid ? 1 : 0, 0.05);
    setLoad('fan.' + id, on ? [0, 1.2, 2.4, 3.6][speed] : 0);
    // daylight through the smoked lid
    const pr = app.probes, k = Math.min(kBase, HOLD * kBase / Math.max(1, pr?.adapt ?? 1) * 1.6);
    uni.k.value = k; uni.glow.value = (pr?.outLum || (app.isNight ? 0.004 : 0.25)) * glowK * k / kBase;
    const f0 = uni.glow.value * (1 + 0.6 * lidAct.raw) * (root.worldToLocal(eye.copy(app.camera.position)).y < H ? 1 : 0.12);      // from the roof one looks into the dark side of it (5614)
    for (const [m, f] of lit) m.emissiveIntensity = f0 * f;
  });
  const api = {
    toggle: () => {
      if (!has12V()) { flash('No 12V power'); return; }
      on = !on; playSfx(manualLid ? 'switch' : 'beep', garn, { zone: 'camper' });
      if (manualLid) { if (on && lidAct.target < 0.5) flash('Bath fan running — crank the lid open for airflow'); return; }
      if (on) lidAct.open(); else setTimeout(() => { if (!on) lidAct.close(); }, 600);
    },
    setSpeed: (v) => { speed = Math.max(0, Math.min(3, v)); if (speed === 0) { on = false; if (!manualLid) lidAct.close(); } else if (!on) { on = true; if (!manualLid) lidAct.open(); } },
    setLid: (open) => lidAct.set(open ? 1 : 0),
    reverse: () => { reverse = !reverse; },
    state: () => (on ? `On · speed ${speed}${reverse ? ' · exhaust' : ' · intake'}` : 'Off') + (lidAct.target > 0.5 ? ' · lid open' : ''),
    isOn: () => on,
  };
  app.devices['fan.' + id] = api;
  const mine = [], own = new Set(); if (manualLid) knob.traverse((o) => own.add(o)); root.traverse((o) => { if (o.isMesh && !own.has(o)) mine.push(o); });
  registerInteractable([garn, ...mine.filter((o) => o !== garn)], {
    id: 'fan.' + id, label, group: 'Roof',
    action: api.toggle, state: api.state, verb: () => (on ? 'Turn off' : 'Turn on'),
    extra: manualLid
      ? [{ label: 'Speed', action: () => api.setSpeed((speed % 3) + 1) }]
      : [{ label: 'Speed 1', action: () => api.setSpeed(1) }, { label: '2', action: () => api.setSpeed(2) }, { label: '3', action: () => api.setSpeed(3) }, { label: 'Lid', action: () => lidAct.toggle() }, { label: 'In/Out', action: api.reverse }],
  });
  if (manualLid) registerInteractable(knob.children, {
    id: 'fan.' + id + '.lid', label: label + ' — lid crank', group: 'Roof',
    action: () => { playSfx('drawer', garn, { zone: 'camper', volume: 0.35 }); lidAct.toggle(); },
    state: () => (lidAct.moving ? 'Cranking…' : lidAct.target > 0.5 ? 'Lid open' : 'Lid closed'),
    verb: () => (lidAct.target > 0.5 ? 'Crank closed' : 'Crank open'),
  });
  return api;
}

/** Roof flange under its lap sealant, and the raised lip with the rubber seal the lid closes on (5614). */
function roofFlange(put, id, s, H, white, inner, { lip }) {
  bedded(put(frameGeometry(s + 0.13, s + 0.13, 0.062, 0.010, { r: 0.05, rIn: 0.01 }).rotateX(-Math.PI / 2).translate(0, 0.002, 0), white, 'fanFlange.' + id), H);
  put(skin([rrect(0.193, 0.193, 0.022, H), rrect(0.193, 0.193, 0.022, H + lip), rrect(0.1845, 0.1845, 0.0145, H + lip)], [0, 1, 0], { at: 1 }), white, 'fanLip.' + id);
  put(skin([rrect(0.1845, 0.1845, 0.0145, H + lip), rrect(0.1845, 0.1845, 0.0145, H - 0.004), rrect(0.1835, 0.1835, 0.0135, H - 0.004)], [0, 1, 0], { at: 1 }), inner, 'fanLip.' + id);        // its inside lies in the shade of the lid
}

/** Lid on its hinge at the front edge, rings from the rim up, plus the two passes for the light coming down through it. */
function lidOn(root, s, y, rings, glassMat, tint, uni, { crown = 0.010, light, wedge = null, half = s / 2 + 0.045 } = {}) {      // wedge: share of the height left at the hinge; half: half its width
  const hinge = new THREE.Group(); hinge.position.set(s / 2 + 0.03, y, 0); root.add(hinge);
  const hl = half, geo = ringLoft(rings.map(([i, h]) => roundQuad(-hl + i, hl - i, hl - i * 0.8, hl - i * 0.8, 0.045, 0.045, { arc: 6, side: 8, end: 8 }).map(([a, c]) => [a, (wedge === null || h < 0.012 ? h : 0.012 + (h - 0.012) * (1 - (1 - wedge) * THREE.MathUtils.clamp((a + hl - 0.07) / (2 * hl - 0.12), 0, 1))) - 0.009, c])), { crown, capSteps: 4, capY: wedge === null ? null : (a) => 0.003 + (rings[rings.length - 1][1] - 0.012) * (1 - (1 - wedge) * THREE.MathUtils.clamp((a + hl - 0.07) / (2 * hl - 0.12), 0, 1)) });
  const add = (g, m, name, ro) => { const q = new THREE.Mesh(g, m); q.name = name; q.position.set(-(s / 2 + 0.03), 0.013, 0); q.renderOrder = ro; hinge.add(q); return q; };
  glassMat.shadowSide = THREE.DoubleSide; const lid = add(geo, glassMat, 'fanLid', 2); lid.castShadow = true;      // an open shell: without this its top would let the sun through
  const L = lidMats(uni, tint, light); add(geo, L.filter, 'fanLidInside', 0.5); add(geo, L.glow, 'fanLidInside', 0.6);
  const rim = new THREE.Mesh(frameGeometry(2 * half - 0.004, 2 * half - 0.004, 0.012, 0.012, { r: 0.045, rIn: 0.036 }).rotateX(-Math.PI / 2), mat('plasticBlack')); rim.position.set(-(s / 2 + 0.03), -0.0006, 0); rim.name = 'fanLidRim'; hinge.add(rim);      // reaches 1.5 mm up into the lid: light through the gap was a row of dots
  return { hinge, lid, rim };
}

// =====================================================================================
// MaxxFan. Photo coordinates: 3067 straightened so that the control plate is 1000 px square, centred on (700, 700); up in
// the picture is forward, left is the passenger side.
const PX = 0.345 / 1000, at = (X, Y) => [-(Y - 700) * PX, -(X - 700) * PX];
/** Printed film on the face of the control plate, drawn in those photo coordinates. */
function film(put, [X0, Y0, X1, Y1], y, draw) {
  const w = (X1 - X0) * PX, h = (Y1 - Y0) * PX, d = 6500, q = labelPlane(w, h, (g, W) => { const k = W / (X1 - X0); g.scale(k, k); g.translate(-X0, -Y0); g.lineJoin = 'round'; g.lineCap = 'butt'; draw(g); }, { pxPerM: d });
  q.geometry.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)));
  const [x, z] = at((X0 + X1) / 2, (Y0 + Y1) / 2); q.geometry.translate(x, y, z); return put(q.geometry, q.material, 'fanPrint', { cast: false });
}
const INK = '#17181c', poly = (g, p, close) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(a, b) : g.moveTo(a, b))); if (close) g.closePath(); };
const word = (g, t, X, Y, px, rot = 0, font = 'bold') => { g.save(); g.translate(X, Y); g.rotate(rot); g.font = `${font} ${px}px Arial, Helvetica, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, 0); g.restore(); };

function buildMaxxFan({ root, put, s, H, white, black, uni, lit }) {
  const { white: W, black: B, foam } = cabinMats();
  const inWhite = insideMat('fanFrameInside', { color: 0xd8d4ca, roughness: 0.5, emissive: 0xffe08c, emissiveIntensity: 0 }); lit.push([inWhite, 0.62]);
  // ---- garnish ring: flat square trim with a rolled edge, its sleeve going up through the roof
  const garn = put(skin([rrect(0.2085, 0.2085, 0.037, 0.0015), rrect(0.2085, 0.2085, 0.037, -0.0032), rrect(0.2078, 0.2078, 0.0363, -0.0051), rrect(0.2060, 0.2060, 0.0345, -0.0064), rrect(0.2035, 0.2035, 0.032, -0.0069), rrect(0.1795, 0.1795, 0.0095, -0.0070), rrect(0.1778, 0.1778, 0.0078, -0.0064), rrect(0.1770, 0.1770, 0.007, -0.0050), rrect(0.1770, 0.1770, 0.007, 0.050)], DOWN, { at: 4, crease: 0.75 }), W, 'fanGarnish.main');
  { const o = rrect(0.1773, 0.1773, 0.007, 0.0052); put(skin([o, circleLike(o, 0.1600, 0.0052)], DOWN), foam, 'fanFoam', { cast: false }); }     // dark gap round the plate
  for (const [X, Y] of [[118, 248], [1270, 235], [140, 1133], [1268, 1130]]) { const [a, c] = at(X, Y); screw(put, 'fanScrew', [a, -0.0069, c]); }
  // ---- control plate, standing 5 mm proud and a hair crooked in the ring
  const yP = -0.0125, plate = [[0.1725, 0.008, 0.006], [0.1725, 0.008, -0.0098], [0.1720, 0.0075, -0.0113], [0.1709, 0.0064, -0.0122], [0.1694, 0.005, yP]].map(([h, r, y]) => rrect(h, h, r, y, { cx: -0.0012 }));
  put(skin([...plate, circleLike(plate[4], 0.1600, yP), circleLike(plate[4], 0.1586, yP + 0.0012), circleLike(plate[4], 0.1586, 0.006)], DOWN, { at: 4, crease: 0.75 }).rotateY(0.006), W, 'fanPlate');
  // ---- round screen: moulded hoop with the cloth in it, held by four fingers
  put(turn([[0.1700, -0.0118], [0.1702, -0.0195], [0.1692, -0.0238], [0.1668, -0.0268], [0.1632, -0.0285], [0.1596, -0.0288], [0.1560, -0.0281], [0.1529, -0.0264], [0.1507, -0.0238], [0.1498, -0.0205], [0.1497, -0.0118]], { seg: 96, out: -1, crease: 3 }), W, 'fanScreenHoop');
  const cloth = put(new THREE.CircleGeometry(0.1499, 64).rotateX(Math.PI / 2), screenMat(), 'fanScreen', { cast: false, ro: 7 }); cloth.position.y = -0.0212; cloth.rotation.y = 0.035;
  for (let i = 0; i < 4; i++) { const a = 0.42 + i * Math.PI / 2, g = join([rbox(0.0165, 0.0050, 0.0136, white, { r: 0.0023, seg: 3 }).geometry.translate(0.1668, -0.0303, 0), new THREE.CylinderGeometry(0.0060, 0.0066, 0.0180, 18).translate(0.1728, -0.0206, 0)]); put(g.rotateY(Math.PI / 2 + a), W, 'fanFinger'); }
  // ---- printed films: knob corner, keypad, rain sensor
  film(put, [200, 205, 480, 500], yP - 0.00012, (g) => {
    poly(g, [[470, 291], [400, 222], [216, 218], [210, 393], [217, 412], [290, 492], [420, 420]], true); g.fillStyle = '#d3d5de'; g.fill();
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(700, 700, 468, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over';      // it ends under the screen hoop
    poly(g, [[470, 291], [400, 222], [220, 218], [216, 221], [210, 393], [217, 412], [290, 492]]); g.strokeStyle = INK; g.lineWidth = 4.2; g.stroke();
    const arrow = (X, Y) => { g.save(); g.translate(X, Y); poly(g, [[-13, -13], [14, -4], [8, 1], [12, 10], [5, 7], [1, 13], [-13, -13]], true); g.strokeStyle = '#33343c'; g.lineWidth = 1.7; g.stroke(); g.restore(); };
    arrow(386, 243); arrow(253, 381); g.fillStyle = '#3a3b44'; word(g, 'Open', 393, 271, 15, Math.PI); word(g, 'Close', 257, 412, 15, Math.PI);
    g.save(); g.translate(226, 306); g.rotate(-Math.PI / 2); g.fillStyle = '#26272e'; g.font = 'italic 900 21px "Arial Black", Arial, sans-serif'; g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillText('MAX', -72, 1); g.fillText('FAN', 13, 1);
    g.lineWidth = 5; g.strokeStyle = '#26272e'; poly(g, [[-22, -8], [8, 9]]); g.stroke(); g.lineWidth = 3.4; g.beginPath(); g.moveTo(-26, 11); g.quadraticCurveTo(-2, -4, 14, -11); g.quadraticCurveTo(40, -14, 66, -9); g.stroke(); g.restore();
  });
  film(put, [208, 965, 450, 1212], yP - 0.00012, (g) => {
    poly(g, [[250, 975], [218, 1010], [218, 1186], [229, 1199], [408, 1197], [436, 1166]]); g.strokeStyle = INK; g.lineWidth = 3.4; g.stroke();
    g.fillStyle = INK; poly(g, [[254, 1032], [275, 1061], [234, 1061]], true); g.fill(); poly(g, [[256, 1115], [276, 1083], [236, 1083]], true); g.fill();
    g.fillStyle = '#e4e4e4'; g.fillRect(246, 1050.5, 17, 3.4); g.fillRect(252.8, 1043.5, 3.4, 14); g.fillRect(247, 1090, 18, 3.4);
    g.strokeStyle = INK; g.lineWidth = 2.6; poly(g, [[279, 1046], [296, 1046], [296, 1058]]); g.stroke(); poly(g, [[279, 1098], [296, 1098], [296, 1086]]); g.stroke();
    g.fillStyle = '#3f4049'; word(g, 'SPEED', 303, 1067, 11.5); word(g, 'TEMP', 303, 1079, 11.5);
    g.lineWidth = 3.4; g.beginPath(); g.arc(333, 1095, 14.5, 0.2, 4.0); g.stroke(); g.beginPath(); g.arc(335, 1097, 5.6, 0, TAU); g.fillStyle = INK; g.fill(); poly(g, [[333, 1095], [345, 1106]]); g.lineWidth = 3; g.stroke();
    g.fillStyle = '#3f4049'; word(g, 'OPEN/CLOSE', 343, 1121, 9);
    g.strokeStyle = INK; g.lineWidth = 3.2; for (const X of [255, 387]) { g.beginPath(); g.arc(X, 1161, 17.5, X > 300 ? -1.15 : 0, X > 300 ? Math.PI * 2 - 1.95 : TAU); g.stroke(); }
    g.lineWidth = 3.6; poly(g, [[387, 1141], [387, 1159]]); g.stroke(); g.fillStyle = '#4b4c55'; word(g, 'AUTO', 255, 1161.5, 11.5);
    g.lineWidth = 4.2; for (const o of [0, Math.PI]) { g.beginPath(); g.arc(321, 1161, 15, o + 0.35, o + 2.55); g.stroke(); g.save(); g.translate(321 + Math.cos(o + 2.75) * 15, 1161 + Math.sin(o + 2.75) * 15); g.rotate(o + 2.75 + Math.PI / 2); poly(g, [[9, 0], [-4, -8], [-4, 8]], true); g.fillStyle = INK; g.fill(); g.restore(); }
    g.fillStyle = '#3f4049'; g.beginPath(); g.arc(285, 1162, 3.4, 0, TAU); g.fill(); word(g, 'AUTO', 255, 1188, 10.5); word(g, 'IN/OUT', 321, 1188, 10.5); word(g, 'ON/OFF', 387, 1188, 10.5);
  });
  film(put, [1060, 222, 1186, 340], yP - 0.00012, (g) => {
    g.translate(1117, 288); g.rotate(Math.PI / 4); g.strokeStyle = g.fillStyle = '#3558a0'; g.lineWidth = 2.6;      // open umbrella, its point toward the corner
    g.beginPath(); g.moveTo(-43, 5); g.bezierCurveTo(-40, -46, 40, -46, 43, 5); for (let i = 0; i < 5; i++) g.quadraticCurveTo(43 - (i + 0.5) * 17.2, -8, 43 - (i + 1) * 17.2, 5); g.stroke();
    g.lineWidth = 4.4; g.beginPath(); g.moveTo(0, 3); g.lineTo(0, 45); g.quadraticCurveTo(0, 53, 7, 53); g.quadraticCurveTo(13, 53, 12, 46); g.stroke();
    word(g, 'RAIN', 0, -8, 13); g.globalAlpha = 0.8; word(g, 'AUTO', -19, -21, 8.5, -0.55); word(g, 'SENSOR', 20, -20, 8, 0.6); g.globalAlpha = 0.6;
    for (const [a, b] of [[-34, -39], [-13, -50], [13, -50], [36, -38]]) { g.beginPath(); g.ellipse(a, b, 1.9, 4, 0.25, 0, TAU); g.fill(); }
  });
  { const [a, c] = at(290, 1130); put(new THREE.SphereGeometry(0.0036, 18, 8, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1, 0.75, 1).translate(a, yP, c), mat('plasticBlackGloss'), 'fanRemoteEye', { cast: false }); }
  { const [a, c] = at(1088, 1106); put(turn([[0.0046, yP - 0.0002], [0.0036, yP - 0.0010], [0.0020, yP - 0.0011], [0.0016, yP - 0.0003]], { seg: 24, out: 1, crease: 3 }).translate(a, 0, c), W, 'fanPinhole', { cast: false }); put(new THREE.CircleGeometry(0.0018, 16).rotateX(Math.PI / 2).translate(a, yP - 0.0003, c), cabinMats().slot, 'fanPinhole', { cast: false }); }
  // ---- three-wing knob on its white stem; the lift motor turns the same gear, so it turns along
  const [kx, kz] = at(317, 271), knob = markDynamic(new THREE.Group()); knob.position.set(kx, yP, kz); knob.userData.a0 = 0.12; root.add(knob);
  const kp = putter(knob); kp(turn([[0.0135, 0], [0.0135, -0.0016], [0.0112, -0.0024], [0.0108, -0.0240], [0.0096, -0.0252]], { seg: 36, out: -1 }), W, 'fanKnobStem');
  kp(wingKnob({ n: 3, R: 0.0305, tip: 0.0066, waist: 0.0070, h: 0.0175 }).translate(0, -0.0222, 0), B, 'fanKnob'); kp(turn([[0.0135, -0.0385], [0.0128, -0.0412], [0.0100, -0.0420], [0.0045, -0.0420], [0.0040, -0.0405], [0.0004, -0.0405]], { seg: 32, out: -1 }), B, 'fanKnob');

  // ---- vent frame: throat, deck with three arms, motor ring
  const yD = H + 0.014, mouth = 0.163, deckT = 0.004, yU = yD - deckT, ringR = 0.0475, arms = [0, TAU / 3, -TAU / 3];
  put(turn([[0.1592, 0.0045], [0.1592, 0.034], [0.1605, 0.040], [0.1625, 0.062], [mouth + 0.0008, yU]], { seg: 80, out: -1, crease: 1.2 }), inWhite, 'fanThroat', { cast: false });
  const deck = deckShape({ half: 0.1835, r: 0.016, mouth, ring: ringR, arm: 0.024, angles: arms }); deck.holes.push(new THREE.Path().absarc(0, 0, 0.0385, 0, TAU, true));
  const [top, under] = splitUp(slab(deck, deckT, 0.0012).translate(0, yD, 0), 0.9); put(top, white, 'fanDeck'); put(under, inWhite, 'fanDeckUnder');
  put(join(arms.map((a) => rbox(mouth - ringR + 0.006, 0.0120, 0.0195, white, { r: 0.0035, seg: 2 }).geometry.translate((mouth + ringR) / 2, yU - 0.0058, 0).rotateY(-a))), inWhite, 'fanArms');
  put(turn([[ringR, yU], [ringR, 0.068], [ringR - 0.001, 0.066], [0.0450, 0.066], [0.0445, 0.067], [0.0440, yU]], { seg: 56, out: -1 }), inWhite, 'fanMotorRing');
  const can = insideMat('fanMotor', { color: 0x6d665c, metalness: 0.35, roughness: 0.5, emissive: 0xd8bd86, emissiveIntensity: 0 }); lit.push([can, 0.17]); const steel = insideMat('fanMotorScrews', { color: 0xb9b6ae, metalness: 1, roughness: 0.3 });
  put(turn([[0.0004, H + 0.004], [0.033, H + 0.004], [0.0362, H + 0.001], [0.0365, H - 0.003], [0.0365, 0.044], [0.0345, 0.0405], [0.0180, 0.0400], [0.0172, 0.0360], [0.0110, 0.0355]], { seg: 48, out: -1 }), can, 'fanMotor');
  put(join([0.6, 2.5, 3.9, 5.6].map((a, i) => new THREE.SphereGeometry(i % 2 ? 0.0022 : 0.0030, 12, 5, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1, 0.5, 1).translate(Math.cos(a) * 0.0255, 0.0402, Math.sin(a) * 0.0255))), steel, 'fanMotor', { cast: false });
  // ---- rotor: clear smoked wheel, ten blades, the black rubber cap on the shaft
  const amber = { emissive: 0xffdf8c, emissiveIntensity: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide };
  const body = insideMat('fanBlade', { ...amber, color: 0x6e6238, roughness: 0.22, opacity: 0.32 }), edge = insideMat('fanBladeLight', { ...amber, color: 0xe9dfb4, roughness: 0.3, opacity: 0.62 }), dark = insideMat('fanBladeDark', { ...amber, color: 0x39321f, roughness: 0.4, opacity: 0.66 });
  const blurMat = insideMat('fanBlur', { ...amber, color: 0x83764c, roughness: 0.6, opacity: 0.24 });
  const rotor = buildRotor({ R: 0.1465, hub: 0.050, y: 0.024, ring: [0.002, 0.033], bowl: [0.008, 0.042], body, edge, dark, blurMat }); root.add(rotor.group); rotor.group.rotation.y = 0.21;
  lit.push([body, 0.13], [edge, 1.0], [dark, 0.02], [rotor.mats.wheel, 0.14], [rotor.mats.lines, 0.02], [blurMat, 0.25]);
  putter(rotor.group)(turn([[0.0120, 0.036], [0.0122, 0.0060], [0.0108, 0.002], [0.0098, -0.003], [0.0088, -0.0085], [0.0072, -0.0106], [0.0004, -0.0110]], { seg: 28, out: -1, crease: 0.9 }), insideMat('fanShaftCap', { color: 0x131211, roughness: 0.55 }), 'fanShaftCap', { cast: false });

  // ---- roof side (5614)
  roofFlange(put, 'main', s, H, white, inWhite, { lip: 0.0290 }); roofSeal(root, s, H, 2, 0.070, 0.050, { r: 0.022, wave: 0.009 });
  put(skin([[0.1880, 0.0285], [0.1915, 0.0300], [0.1918, 0.0325], [0.1895, 0.0342], [0.1862, 0.0342], [0.1842, 0.0325], [0.1845, 0.0300], [0.1880, 0.0285]].map(([h, y]) => rrect(h, h, 0.022 + h - 0.192, H + y)), [0, 1, 0], { at: 3, crease: 3 }), mat('rubberBlack'), 'fanGasket');
  for (const [a, c] of [[-0.115, -1], [0.10, -1], [-0.115, 1], [0.10, 1]]) put(join([rbox(0.019, 0.012, 0.010, white, { r: 0.002 }).geometry.translate(a, H + 0.0125, c * 0.238), rbox(0.010, 0.016, 0.004, white, { r: 0.0015 }).geometry.translate(a, H + 0.0175, c * 0.2435)]), white, 'fanClip');
  { // motor lead along the rear passenger-side arm, two zip ties, white cover over its end
    const dirA = [Math.cos(TAU / 3), Math.sin(TAU / 3)], on3 = (r, o, y) => [dirA[0] * r - dirA[1] * o, yD + y, dirA[1] * r + dirA[0] * o], wire = foam;
    for (const o of [-0.0022, 0.0022]) put(tube([on3(0.028, o * 0.5, -0.006), on3(0.040, o * 2.2, 0.0035), on3(0.062, o * 1.3, 0.0022), on3(0.105, o, 0.0024), on3(0.150, o, 0.0022), on3(0.168, o, 0.0024)], 0.0015, wire, { segments: 28, radial: 7 }).geometry, wire, 'fanWire');
    for (const r of [0.078, 0.128]) put(rbox(0.0034, 0.0066, 0.026, wire, { r: 0.0012 }).geometry.rotateY(-TAU / 3).translate(...on3(r, 0, 0.0015)), wire, 'fanZipTie');
    const e = on3(0.182, 0, 0.0045); put(rbox(0.028, 0.010, 0.021, white, { r: 0.004, seg: 3 }).geometry.rotateY(-TAU / 3).translate(...e), white, 'fanWireCover');
    for (const o of [-0.018, 0.018]) { const p = on3(0.178, o, 0.0006); put(new THREE.SphereGeometry(0.0034, 14, 5, 0, TAU, 0, Math.PI / 2).scale(1, 0.45, 1).translate(p[0], yD, p[2]), cabinMats().steel, 'fanScrew'); }
  }
  const sticker = (w, h, a, c, rot, draw) => { const q = labelPlane(w, h, draw, { pxPerM: 7000 }); put(q.geometry.rotateX(-Math.PI / 2).rotateY(rot).translate(a, yD + 0.0002, c), q.material, 'fanSticker', { cast: false }); };
  sticker(0.030, 0.038, -0.150, 0.147, -Math.PI / 2, (g, W, Hh) => { // rain sensor: bare comb of tinned tracks on a green-gold board
    g.fillStyle = '#6d6a3a'; g.fillRect(0, 0, W, Hh); g.strokeStyle = '#eceee8'; g.lineWidth = W * 0.075;
    for (const [o, t] of [[0.18, 0.14], [0.34, 0.27]]) { g.beginPath(); g.moveTo(W * o, Hh * 0.92); g.lineTo(W * o, Hh * (t + 0.16)); g.quadraticCurveTo(W * o, Hh * t, W * 0.5, Hh * t); g.quadraticCurveTo(W * (1 - o), Hh * t, W * (1 - o), Hh * (t + 0.16)); g.lineTo(W * (1 - o), Hh * 0.80); g.stroke(); }
    g.beginPath(); g.moveTo(W * 0.5, Hh * 0.45); g.lineTo(W * 0.5, Hh * 0.9); g.stroke();
  });
  const lines = (g, X, Y, w, n, h) => { for (let i = 0; i < n; i++) { let q = X; const e = X + w * (i === n - 1 ? 0.55 : 0.88 + 0.12 * Math.sin(i * 5.1)); while (q < e) { const l = h * (1 + 2.2 * Math.abs(Math.sin(q * 3.7 + i * 9.1))); g.fillRect(q, Y + i * h * 1.9, Math.min(l, e - q), h); q += l + h * 0.8; } } };
  sticker(0.050, 0.030, -0.150, -0.138, -Math.PI / 2, (g, W, Hh) => { g.fillStyle = '#2c2f3a'; g.font = `bold ${Hh * 0.17}px Arial`; g.textBaseline = 'top'; g.fillText('MAXXFAN', W * 0.36, Hh * 0.06); lines(g, W * 0.36, Hh * 0.32, W * 0.60, 5, Hh * 0.06); g.strokeStyle = '#2c2f3a'; g.lineWidth = W * 0.022; g.beginPath(); g.arc(W * 0.17, Hh * 0.45, W * 0.115, 0, TAU); g.stroke(); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${Hh * 0.22}px Arial`; g.fillText('SA', W * 0.175, Hh * 0.47); });
  sticker(0.050, 0.022, -0.110, -0.157, -Math.PI / 2 + 0.5, (g, W, Hh) => { g.fillStyle = 'rgba(255,255,255,0.55)'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#2c2f3a'; lines(g, W * 0.05, Hh * 0.08, W * 0.9, 6, Hh * 0.075); });

  // ---- lid: smoked, stepped skirt, hinged at the front edge
  const glass = new THREE.MeshPhysicalMaterial({ name: 'smokedFanLid', color: 0x14120d, roughness: 0.07, transparent: true, opacity: 0.95, clearcoat: 1, clearcoatRoughness: 0.04, depthWrite: false });
  const L = lidOn(root, s, H + 0.044, [[0, 0], [0, 0.0115], [0.0012, 0.0138], [0.0070, 0.0148], [0.0092, 0.0162], [0.0108, 0.0255], [0.0122, 0.0282], [0.0180, 0.0294], [0.0205, 0.0312], [0.0330, 0.0450], [0.0420, 0.0515], [0.0540, 0.0550]], glass, [0.97, 0.855, 0.40], uni, { light: { rear: 2.5, steps: 1 }, half: 0.2040 });      // it covers the raised lip with a centimetre to spare (5614: 40 cm wide)
  // brackets moulded under the lid: a web that spreads outward toward its lower edge, with three gussets; the lifter arm works in it (3067)
  const olive = insideMat('fanLidBracket', { color: 0x575028, roughness: 0.35, transparent: true, opacity: 0.80, side: THREE.DoubleSide, emissive: 0xe6d060, emissiveIntensity: 0 }); lit.push([olive, 0.42]);
  { const g = [], gus = new THREE.Shape(); gus.moveTo(0, 0.001); gus.lineTo(0.033, 0.001); gus.lineTo(0.029, -0.005); gus.lineTo(-0.0150, -0.0355); gus.closePath();
    for (const c of [-1, 1]) {
      const web = join([new THREE.BoxGeometry(0.086, 0.0498, 0.0024).translate(-0.004, -0.0141, 0), new THREE.CylinderGeometry(0.0052, 0.0052, 0.0034, 18).rotateX(Math.PI / 2).translate(-0.024, -0.020, 0)]).rotateX(-0.42);
      const h = join([web, ...[0.035, -0.006, -0.044].map((a) => new THREE.ExtrudeGeometry(gus, { depth: 0.0022, bevelEnabled: false }).rotateY(Math.PI / 2).translate(a, 0, 0))]); if (c > 0) g.push(h.translate(0, 0, 0.114)); else g.push(join([h]).rotateY(Math.PI).translate(-0.004, 0, -0.114));
    }
    const m = new THREE.Mesh(join(g), olive); m.name = 'fanLidBracket'; m.position.set(-(s / 2 + 0.03) - 0.038, 0.054, 0); m.renderOrder = 1; L.hinge.add(m); }
  hingeBlocks(put, 0.2025, H + 0.0270, 0.13);
  // lifter arms: two black bars on one cross shaft; lying flat under the closed lid, standing under the open one
  const lift = markDynamic(new THREE.Group()), pvx = 0.140, reach = 0.196, d0 = s / 2 + 0.03 - pvx, rail = insideMat('fanLifter', { color: 0x141414, roughness: 0.5 }); lift.position.set(pvx, H + 0.0235, 0); root.add(lift);
  { const g = [new THREE.CylinderGeometry(0.0038, 0.0038, 0.262, 14).rotateX(Math.PI / 2)]; for (const c of [-1, 1]) g.push(rbox(reach, 0.0095, 0.0042, rail, { r: 0.0015 }).geometry.translate(-reach / 2, 0, c * 0.1215), new THREE.CylinderGeometry(0.0062, 0.0062, 0.0075, 14).rotateX(Math.PI / 2).translate(-reach, 0, c * 0.1200)); putter(lift)(join(g), rail, 'fanLifter'); }
  const pose = (t) => { const f = t * 0.77;      // 44 degrees: from the lid's rear edge in 5614
    L.hinge.rotation.z = -f; lift.rotation.z = -(f + Math.asin(Math.min(0.95, d0 * Math.sin(f) / reach))) * 0.97 - t * 0.01; };
  return { rotor, hinge: L.hinge, garn, pose, knob, dial: null, kBase: 0.016, glowK: 0.72 };
}
/** what the lid turns on: two small black blocks between the raised lip and the front of its rim, out of sight under the lid's edge (inferred) */
const hingeBlocks = (put, x, y, z) => put(join([-z, z].map((c) => new THREE.BoxGeometry(0.020, 0.036, 0.030).translate(x, y, c))), mat('plasticBlack'), 'fanHinge');
/** a part whose y = 0 is the roof's skin, H above the ceiling: put there and bent to the roof */
const bedded = (q, H) => { q.position.y = H; return lieOnRoof(q); };
/** Lap sealant over the flange and down onto the roof; beside the lid's frame a narrow strip of the flange stays white (5614). */
const roofSeal = (root, s, H, seed, grow, band, { z = 0, r = 0.04, wave = 0.007 } = {}) => { const q = openRing(sealant(s + grow, s + grow + z, r, band, { seed, screws: 16, h: 0.0075, wave: wave / band, corner: 0.35 })); root.add(q); bedded(q, H); };

// =====================================================================================
// Bath vent (3073–3075): white trim, the white plate 15 mm up inside it with a big round mouth and a shallow raised band,
// black wing knob for the lid toward the door, black speed knob in the far rear corner.
function buildBathVent({ root, put, s, H, yMould, white, black, uni, lit }) {
  const { white: W, black: B, foam } = cabinMats();
  const yc = yMould, yp = yc + 0.0095, cx = 0.0075;                // underside of the moulded bath ceiling (bath/mold.js), face of the plate, mouth a little forward of the middle
  const garn = put(skin([[0.2125, 0.0135, 0.001], [0.2125, 0.0135, -0.0030], [0.2117, 0.0127, -0.0046], [0.2098, 0.0108, -0.0055], [0.2075, 0.0085, -0.0057], [0.1800, 0.0060, -0.0057], [0.1782, 0.0054, -0.0050], [0.1774, 0.0050, -0.0036], [0.1774, 0.0050, 0.0300]].map(([h, r, y]) => rrect(h, h, r, yc + y)), DOWN, { at: 4, crease: 0.75 }), W, 'fanGarnish.bath');
  for (const [a, c] of [[-0.198, 0.190], [-0.190, -0.200], [0.198, -0.201], [0.199, 0.190]]) screw(put, 'fanScrew.bath', [a, yc - 0.0056, c], 0.0054);
  const pl = [[0.1745, 0.006, 0.014], [0.1745, 0.006, 0.0016], [0.1738, 0.0055, 0.0004], [0.1724, 0.005, 0]].map(([h, r, y]) => rrect(h, h, r, yp + y, { arc: 6, side: 24 }));
  const band = [[0.1632, 0], [0.1622, -0.0005], [0.1606, -0.0013], [0.1590, -0.0015], [0.1508, -0.0015], [0.1484, -0.0010], [0.1467, 0.0006], [0.1460, 0.0030], [0.1460, 0.0140]].map(([r, y]) => circleLike(pl[3], r, yp + y, cx));
  put(skin([...pl, ...band], DOWN, { at: 3, crease: 0.75 }), W, 'fanPanel.bath');
  put(skin([rrect(0.1777, 0.1777, 0.005, yp + 0.012), rrect(0.1650, 0.1650, 0.005, yp + 0.012)], DOWN), foam, 'fanFoam.bath', { cast: false });
  for (const [a, c] of [[-0.137, 0.116], [0.095, 0.1655], [0.166, 0.116], [-0.147, -0.109], [0.161, -0.115]]) screw(put, 'fanScrew.bath', [a, yp, c], 0.0027);
  put(new THREE.SphereGeometry(0.0072, 22, 6, 0, TAU, Math.PI / 2, Math.PI / 2).scale(1, 0.28, 1).translate(-0.084, yp, -0.150), W, 'fanPlug.bath', { cast: false });
  const cloth = put(new THREE.CircleGeometry(0.1455, 96).rotateX(Math.PI / 2), screenMat({ pitch: 0.0016, wire: 0.00022, color: 0x0c0d0e }), 'fanScreen.bath', { cast: false, ro: 7 }); cloth.position.set(cx, yp + 0.0085, 0); cloth.rotation.y = -0.05;
  // throat, arms and motor behind the wheel: dark, hardly lit
  const throat = insideMat('fanBathThroat', { color: 0x2c2f33, roughness: 0.55, side: THREE.DoubleSide }), can = insideMat('fanBathMotor', { color: 0x1b1a19, metalness: 0.35, roughness: 0.55 });
  // it ends inside the square curb on the roof, with a plate from its round edge to the curb's top: wider than the curb's hole it let four white edges, lit like the roof, look into the mouth (owner, 808)
  const TOP = H + 0.0318, hole = rrect(s / 2 - 0.018, s / 2 - 0.018, 0.005, TOP, { arc: 6, side: 24 });
  put(turn([[0.1478, yp + 0.012], [0.1478, yp + 0.058], [0.1486, TOP]], { seg: 72, out: -1 }).translate(cx, 0, 0), throat, 'fanThroat.bath', { cast: false });
  put(skin([hole, circleLike(hole, 0.1486, TOP, cx)], DOWN), throat, 'fanThroat.bath', { cast: false });
  put(join([0.35, 0.35 + TAU / 3, 0.35 - TAU / 3].map((a) => rbox(0.123, 0.010, 0.020, throat, { r: 0.003 }).geometry.translate(0.0955, yp + 0.0660, 0).rotateY(-a)).concat(turn([[0.0004, yp + 0.074], [0.0360, yp + 0.074], [0.0370, yp + 0.071], [0.0370, yp + 0.054], [0.0350, yp + 0.0515], [0.0150, yp + 0.0510], [0.0140, yp + 0.0205], [0.0004, yp + 0.0200]], { seg: 40, out: -1 }))).translate(cx, 0, 0), can, 'fanMotor.bath');
  const smoke = { transparent: true, depthWrite: false, side: THREE.DoubleSide }, body = insideMat('fanBathBlade', { ...smoke, color: 0x65686c, roughness: 0.32, opacity: 0.62 }), edge = insideMat('fanBathBladeLight', { ...smoke, color: 0x9da1a5, roughness: 0.35, opacity: 0.55 }), dark = insideMat('fanBathBladeDark', { ...smoke, color: 0x1c1d1f, roughness: 0.4, opacity: 0.55 }), blurMat = insideMat('fanBathBlur', { ...smoke, color: 0x585b5f, roughness: 0.7, opacity: 0.42 });
  const rotor = buildRotor({ R: 0.1405, hub: 0.0465, y: yp + 0.031, ring: [yp + 0.014, yp + 0.043], bowl: [yp + 0.020, yp + 0.048], body, edge, dark, blurMat }); rotor.group.position.x = cx; root.add(rotor.group);
  // speed knob
  const dial = markDynamic(new THREE.Group()); dial.position.set(-0.124, yp, -0.142); root.add(dial);
  { const d = putter(dial); d(turn([[0.0172, 0], [0.0172, -0.0020], [0.0160, -0.0030], [0.0122, -0.0032], [0.0116, -0.0200], [0.0106, -0.0212], [0.0004, -0.0213]], { seg: 32, out: -1 }), B, 'fanDial.bath'); d(rbox(0.0036, 0.0170, 0.0060, black, { r: 0.0010 }).geometry.translate(0, -0.0125, 0.0122), B, 'fanDial.bath'); }
  // lid knob: a bar with two tapered wings on a stem, steel screw through the middle
  const knob = markDynamic(new THREE.Group()); knob.position.set(0.118, yp, 0.1545); knob.userData.a0 = -0.58; root.add(knob);
  { const k = putter(knob); k(turn([[0.0120, 0], [0.0112, -0.0010], [0.0100, -0.0180]], { seg: 28, out: -1 }), B, 'fanCrank.bath'); k(wingKnob({ bar: 0.0142, R: 0.0385, tip: 0.0080, h: 0.0130, cham: 0.0045 }).translate(0, -0.0170, 0), B, 'fanCrank.bath'); screw(k, 'fanCrank.bath', [0, -0.0300, 0], 0.0052); }
  // roof side: black lid 35 cm square on a white curb; all of it lies on the shoulder, its sealant ends at the foot of the roof's step (5614)
  // a low curb under a wedge of a lid, 7 cm high toward the rear and thin at its hinge in front; round it a straight bed of sealant that ends at the roof's step (5614, 5683, 8489)
  put(frameGeometry(s - 0.018, s - 0.018, 0.012, 0.031, { r: 0.012, rIn: 0.004 }).rotateX(-Math.PI / 2).translate(0, H + 0.0155, 0), white, 'fanCurb.bath');
  bedded(put(frameGeometry(s + 0.036, s + 0.020, 0.028, 0.008, { r: 0.012, rIn: 0.004 }).rotateX(-Math.PI / 2).translate(0, 0.001, 0), white, 'fanFlange.bath'), H); roofSeal(root, s, H, 6, 0.012, 0.027, { z: -0.018, r: 0.012, wave: 0.004 });
  const L = lidOn(root, s, H + 0.039, [[0, 0], [0, 0.012], [0.0025, 0.0175], [0.0060, 0.0215], [0.0570, 0.0655], [0.0640, 0.0700], [0.0760, 0.0722]], new THREE.MeshStandardMaterial({ name: 'bathFanLid', color: 0x111214, roughness: 0.16 }), [0.50, 0.55, 0.66], uni, { crown: 0.0015, wedge: 0.20 }); L.hinge.scale.set(0.86, 1, 0.86); L.hinge.position.x *= 0.86; hingeBlocks(put, 0.1760, H + 0.0230, 0.10);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.2, 0.012), mat('plasticGrey')); markDynamic(arm); arm.name = 'fanLidArm.bath'; root.add(arm);
  // The sun's shadow is asked for 2.5 cm in front of a surface. For the wheel's thin ring that is a place inside the curb's wall already, and with the lid shut a sliver of it shone white at the mouth's edge
  // (owner, 2026-12-31): the wheel gets sun only through an open lid
  const wheel = [body, edge, dark, blurMat, rotor.mats.wheel, rotor.mats.lines]; for (const m of wheel) m.userData.noSun = true;
  const pose = (t) => {
    for (const m of wheel) if (m.userData.sunOff) m.userData.sunOff.value = t > 0.12 ? 0 : 1;
    L.hinge.rotation.z = -t * 0.95;
    // the arm: from the curb's edge up to the inside of the lid
    const back = new THREE.Vector3(-0.180, 0.0480, 0).applyAxisAngle(new THREE.Vector3(0, 0, 1), L.hinge.rotation.z).add(L.hinge.position), base = new THREE.Vector3(-0.060, H + 0.0290, 0.165), d = back.clone().sub(base).setZ(0);
    arm.position.set((base.x + back.x) / 2, (base.y + back.y) / 2, base.z); arm.scale.y = Math.max(0.05, d.length() / 0.2); arm.rotation.z = -Math.atan2(d.x, d.y); arm.visible = t > 0.02;
  };
  return { rotor, hinge: L.hinge, garn, pose, knob, dial, kBase: 0.020, glowK: 0.05 };
}

export function buildFans(app, group) {
  const R = OPENINGS.roof;
  return {
    main: buildFan(app, group, R.mainFan, { id: 'main', label: 'MaxxFan (main roof fan, rain sensor)' }),
    bath: buildFan(app, group, R.bathFan, { id: 'bath', label: 'Bathroom roof fan', manualLid: true }),
  };
}
