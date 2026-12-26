// Pull-out spice rack behind the narrow door beside the bath (3072 + user: "the door swings open,
// then a metal rack with 3 levels pulls out"). Chrome wire baskets on two slotted steel uprights,
// tied by a rail at the top, riding a glide below and in a guide above. Spice jars, tins and the cooking oil on top, mugs in the middle, glasses below (3072; user).
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Actuator, ease } from '../../../core/anim.js';
import { registerInteractable } from '../../../core/interact.js';
import { playSfx } from '../../../core/audio.js';
import { meshBox, boxGeo, mergeAt } from '../kit.js';
import { tint, join, lathe, at } from './parts.js';

/** Four labels of 256 x 128, one under the other: two cream ones of the squat jars, the blue one, the oil's. What cannot be read in 3072 stays lines. */
const LABELS = 4;
function labelAtlas() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128 * LABELS; const g = c.getContext('2d'), row = (i, paper) => { g.fillStyle = paper; g.fillRect(0, i * 128, 256, 128); return i * 128; }, lines = (y, x0, x1, n, step, col) => { g.fillStyle = col; for (let k = 0; k < n; k++) g.fillRect(x0, y + k * step, (x1 - x0) * (k % 3 === 2 ? 0.6 : 0.95), 3); };
  let y = row(0, '#e9e0bd'); g.fillStyle = '#26241f'; for (let i = 0; i < 22; i++) g.fillRect(22 + i * 2.6, y + 34, i % 3 ? 1.2 : 2, 46); lines(y + 30, 104, 236, 7, 10, '#5a5444'); y = row(1, '#e2dfcf'); g.fillStyle = '#b9bcb6'; g.beginPath(); g.ellipse(120, y + 60, 62, 40, 0.2, 0, 7); g.fill(); lines(y + 104, 60, 200, 2, 9, '#6b675a');
  y = row(2, '#1f56b0'); g.fillStyle = '#e8eef6'; for (let i = 0; i < 6; i++) { g.save(); g.translate(48, y + 34); g.rotate(i * Math.PI / 3); g.fillRect(-2.5, 5, 5, 14); g.restore(); } lines(y + 22, 88, 226, 3, 11, '#e8eef6'); lines(y + 64, 30, 226, 5, 11, '#9fb9de');
  y = row(3, '#f6ecc4'); g.fillStyle = '#b88a1e'; g.fillRect(0, y + 14, 256, 10); g.fillRect(0, y + 104, 256, 5); g.font = 'bold 27px Georgia, serif'; g.textAlign = 'center'; g.fillText('COOKING OIL', 128, y + 72);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/**
 * run: pantry run frame (+z = into the aisle); x0..x1 clear width, zf = front of the rack when shut,
 * depth, y: floor heights of the three baskets, yTop: top of the rack, yLid: underside of the cabinet's top, doorOpen: () => boolean.
 */
export function buildSpiceRack(ctx, { run, x0, x1, zf, depth, y, yFloor, yTop, yLid, doorOpen }) {
  const w = x1 - x0, cx = (x0 + x1) / 2, rack = new THREE.Group(); rack.name = 'spiceRack'; rack.position.set(cx, 0, zf); rack.userData.mergeKids = true; run.add(rack);
  const hw = w / 2, chrome = mat('chrome'), steel = new THREE.MeshStandardMaterial({ name: 'rackPost', color: 0xa6aaac, metalness: 0.25, roughness: 0.46 }),      // satin, lighter than the wall behind them (3072)
    add = (g, m, name) => { const q = new THREE.Mesh(g, m); q.name = name; q.castShadow = q.receiveShadow = true; rack.add(q); return q; };

  // ---- wire baskets: rails 2 cm and 6 cm above each floor, wire floor, short posts
  const R = 0.0021, wires = [], rod = (a, b, r = R) => { const d = new THREE.Vector3().subVectors(b, a), L = d.length(), g = new THREE.CylinderGeometry(r, r, L, 8, 1, true); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); wires.push(g); };
  const V = (a, b, c) => new THREE.Vector3(a, b, c);
  for (const yb of y) {
    for (const h of [0, 0.02, 0.06]) { const Y = yb + h, r = h === 0.06 ? 0.0027 : R; rod(V(-hw, Y, 0), V(hw, Y, 0), r); rod(V(-hw, Y, -depth), V(hw, Y, -depth), r); rod(V(-hw, Y, 0), V(-hw, Y, -depth), r); rod(V(hw, Y, 0), V(hw, Y, -depth), r); }
    for (const px of [-hw, hw]) for (let i = 0; i <= 4; i++) rod(V(px, yb, -depth * i / 4), V(px, yb + 0.06, -depth * i / 4));
    for (const pz of [0, -depth]) for (const f of [1 / 3, 2 / 3]) rod(V(-hw + w * f, yb, pz), V(-hw + w * f, yb + 0.06, pz));
    for (let i = 1; i < 6; i++) rod(V(-hw + (w * i) / 6, yb, 0), V(-hw + (w * i) / 6, yb, -depth), 0.0015);
    for (let i = 1; i < 10; i++) rod(V(-hw, yb - 0.002, -(depth * i) / 10), V(hw, yb - 0.002, -(depth * i) / 10), 0.0015);
  }
  // J hook on the front upright, a hand above the top basket (3072)
  const yHook = y[2] + 0.19, yCut = yHook + 0.036; for (const [z, k] of [[0, 1], [-depth + 0.006, 0]]) wires.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-hw + (k ? 0.0035 : -0.0038), yHook, z + 0.0012 * k), V(-hw + 0.016, yHook - 0.004, z + 0.012 * k), V(-hw + 0.025, yHook + 0.008, z + 0.016 * k), V(-hw + 0.027, yHook + 0.034, z + 0.017 * k)]), 16, 0.0024, 8));      // the rear one lies flat behind the bottles
  add(join(wires), chrome, 'spiceRackWire');
  // steel uprights at the hinge side, front and back: a channel up to the hook, out of which a narrower one runs on to the top (3072: its cut end shows beside the hook, 13 cm over the
  // spices). The top itself is outside the picture: there a rail joins the two posts and runs in a guide under the cabinet's top (the owner's red line in 651, and how such frames are made)
  const up = [], channel = (z, ya, yb, d, t) => up.push([boxGeo(0.0025, yb - ya, d), [-hw - 0.0045 + t, (ya + yb) / 2, z]], [boxGeo(0.011 - 2 * t, yb - ya, 0.002), [-hw - 0.0005, (ya + yb) / 2, z + d / 2]], [boxGeo(0.011 - 2 * t, yb - ya, 0.002), [-hw - 0.0005, (ya + yb) / 2, z - d / 2]]);
  for (const z of [-0.012, -depth + 0.012]) { channel(z, yFloor, yCut, 0.022, 0); channel(z, yCut - 0.03, yTop, 0.0165, 0.0022); }
  up.push([boxGeo(0.0095, 0.022, depth - 0.0075), [-hw - 0.0005, yTop - 0.011, -depth / 2]]);
  up.push([boxGeo(0.012, 0.018, depth), [0, yFloor + 0.016, -depth / 2]], [boxGeo(w + 0.006, 0.003, 0.03), [0, yFloor + 0.027, -0.03]], [boxGeo(w + 0.006, 0.003, 0.03), [0, yFloor + 0.027, -depth + 0.03]]);
  add(mergeAt(up), steel, 'spiceRackPosts');
  run.add(meshBox(0.02, 0.012, depth + 0.01, mat('stainlessDark'), [cx, yFloor + 0.0062, zf - depth / 2], { cast: false }));          // fixed glide on the cabinet floor
  run.add(meshBox(0.024, yLid - yTop - 0.0015, depth + 0.01, mat('stainlessDark'), [cx - hw - 0.0005, (yLid + yTop + 0.0015) / 2, zf - depth / 2], { cast: false })); run.children.at(-1).name = 'spiceRackGuide';

  // ---- contents
  const solidM = new THREE.MeshStandardMaterial({ name: 'rackGoods', vertexColors: true, roughness: 0.5 }), glazed = new THREE.MeshPhysicalMaterial({ name: 'rackGlazed', vertexColors: true, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.15 });
  const glassM = new THREE.MeshPhysicalMaterial({ name: 'rackGlass', color: 0xf4fbfa, roughness: 0.04, transparent: true, opacity: 0.075, clearcoat: 1, depthWrite: false });
  const tumblerM = glassM.clone(); tumblerM.name = 'rackTumblers'; tumblerM.opacity = 0.42; tumblerM.side = THREE.DoubleSide;
  const labelM = new THREE.MeshStandardMaterial({ name: 'rackLabels', map: labelAtlas(), roughness: 0.75 });
  const solidG = [], glazeG = [], glassG = [], labelG = [], tumblerG = [], tinG = [];
  let sd = 11; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const label = (i, r, h, x, yy, z, ry, arc = 2.3) => { const g = new THREE.CylinderGeometry(r, r, h, 20, 1, true, -arc / 2, arc), uv = g.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setY(k, 1 - (i + 1 - uv.getY(k)) / LABELS); labelG.push(at(g, x, yy, z, ry)); };
  /** a jar: glass, what is in it up to `full` of its height, a lid as wide as `cap` of it, a label (or none) */
  const jar = (i, x, yb, z, r, h, fill, { lid = 0x17181a, cap = 0.93, full = 0.8, lidH = 0.14 } = {}) => {
    const ry = (rnd() - 0.5) * 0.7, top = h * (1 - lidH);
    glassG.push(at(lathe([[0, 0], [r * 0.92, 0], [r, 0.003], [r, top - r * 0.25], [r * 0.84, top - r * 0.06], [r * 0.84, top]]), x, yb, z));
    solidG.push(tint(at(lathe([[0, 0.0008], [r * 0.9, 0.0008], [r * 0.94, 0.005], [r * 0.94, top * full], [0, top * full + 0.002]]), x, yb, z), fill));
    glazeG.push(tint(at(lathe([[r * 0.84, top - 0.002], [r * cap, top - 0.0025], [r * cap, h - 0.0015], [r * cap - 0.0015, h], [0, h]]), x, yb, z), lid));
    if (i != null) label(i, r * 1.015, (top - r * 0.25) * 0.80, x, yb + (top - r * 0.25) * 0.50, z, ry);
  };
  const [y0, y1, y2] = y, e = 0.0016, L = -hw * 0.47, Rt = hw * 0.47;
  // top: three rows of squat jars with wide black lids, most with a price tag; behind them a slim jar of mustard and one with a blue label, two steel tins, the oil and a blue packet (3072; the oil: user)
  [[0xb9b06a, 0xc9c5a4], [0x8f7a45, 0xa8a48c], [0x6d5a3a, 0x94805a]].forEach((pair, k) => pair.forEach((fill, j) => { const x = (j ? Rt : L) + (rnd() - 0.5) * 0.004, z = -0.0325 - k * 0.0595, h = 0.062; jar(k ? null : j, x, y2 + e, z, 0.0290, h, fill, { cap: 1.0, lidH: 0.22 }); if (k + j < 3) solidG.push(tint(at(new THREE.BoxGeometry(0.0150, 0.0004, 0.0095), x + 0.006 * (j ? -1 : 1), y2 + e + h + 0.0002, z + 0.004, (rnd() - 0.5) * 0.9), 0xf2eff0)); }));
  jar(1, L, y2 + e, -0.2065, 0.0245, 0.098, 0xb58422, { cap: 0.96 }); jar(2, Rt, y2 + e, -0.2085, 0.0265, 0.108, 0x6e2a12, { cap: 0.98, lidH: 0.20, full: 0.92 });
  for (const [x, z] of [[L + 0.004, -0.2575], [Rt - 0.002, -0.2620]]) tinG.push(at(lathe([[0, 0], [0.0232, 0], [0.0240, 0.0010], [0.0240, 0.1000], [0.0250, 0.1010], [0.0250, 0.1200], [0.0238, 0.1215], [0, 0.1218]]), x, y2 + e, z));
  solidG.push(tint(at(boxGeo(0.056, 0.130, 0.022, { r: 0.006, tile: 1 }), Rt, y2 + e + 0.065, -0.3230, 0, -0.04), 0x27648f), tint(at(boxGeo(0.040, 0.030, 0.0010, { tile: 1 }), Rt, y2 + e + 0.095, -0.3115, 0, -0.04), 0xe9eef2));
  // middle: four mugs in a row (3072)
  const mug = (x, yb, z, ry, c, r = 0.040, h = 0.086) => {
    glazeG.push(tint(at(lathe([[0, 0.002], [r * 0.72, 0], [r * 0.86, 0.004], [r, h * 0.35], [r, h - 0.002], [r - 0.002, h], [r - 0.004, h - 0.002], [r - 0.004, h * 0.35], [r * 0.7, 0.007], [0, 0.006]], 36), x, yb, z), c));
    const hd = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(r - 0.002, h * 0.80, 0), V(r + 0.021, h * 0.76, 0), V(r + 0.024, h * 0.45, 0), V(r - 0.001, h * 0.22, 0)]), 18, 0.0046, 8); glazeG.push(tint(at(hd, x, yb, z, ry), c));
  };
  // handles turned to the corners between the mugs: straight ahead they reached into the next mug (user). All of them, and what stands on top, between the basket's end wires: the last mug stood 16 mm through the rear ones
  mug(-0.012, y1 + e, -0.046, 0.785, 0x18181a); mug(0.006, y1 + e, -0.133, -2.356, 0x1b1b1d); mug(-0.008, y1 + e, -0.220, 0.785, 0xf1efe8); mug(0.004, y1 + e, -0.308, -2.356, 0xd9cfb8, 0.038);
  { const [x, z, r, h] = [L - 0.002, -0.3160, 0.0325, 0.262], b = y2 + e;      // the clear bottle of cooking oil at the very back, full to the cap: over an empty clear neck the cap seemed to float
    glassG.push(at(lathe([[0, 0], [r * 0.94, 0], [r, 0.004], [r, h * 0.62], [r * 0.9, h * 0.70], [r * 0.42, h * 0.82], [r * 0.36, h * 0.93]]), x, b, z)); glazeG.push(tint(at(lathe([[0, 0.0008], [r * 0.93, 0.0008], [r * 0.95, 0.007], [r * 0.95, h * 0.61], [r * 0.85, h * 0.695], [r * 0.38, h * 0.815], [r * 0.32, h * 0.915], [0, h * 0.916]]), x, b, z), 0xd08c10));
    glazeG.push(tint(at(lathe([[r * 0.44, h * 0.915], [r * 0.46, h * 0.92], [r * 0.46, h * 0.995], [r * 0.4, h], [0, h]]), x, b, z), 0xe0b81e)); label(3, r * 1.03, h * 0.30, x, b + h * 0.33, z, 0.25, 2.6); }
  // bottom: tumblers of cut glass: thin clear walls in flat facets, thick bright rims and feet (3072)
  for (const [x, z] of [[-0.012, -0.052], [0.012, -0.136], [-0.008, -0.220]]) {
    const flat = at(lathe([[0.0270, 0.012], [0.0290, 0.050], [0.0340, 0.112]], 12), x, y0 + e, z).toNonIndexed(); flat.computeVertexNormals(); glassG.push(flat);
    tumblerG.push(at(lathe([[0, 0.0020], [0.0250, 0], [0.0272, 0.0030], [0.0274, 0.0125], [0.0200, 0.0110], [0, 0.0100]], 12), x, y0 + e, z), at(lathe([[0.0326, 0.1120], [0.0342, 0.1115], [0.0346, 0.1150], [0.0336, 0.1170], [0.0326, 0.1150], [0.0326, 0.1120]], 24), x, y0 + e, z), at(lathe([[0.0284, 0.0490], [0.0296, 0.0500], [0.0286, 0.0515]], 12), x, y0 + e, z)); }
  add(join(tinG), mat('stainlessDark'), 'rackTins');
  add(join(solidG), solidM, 'rackSpices'); add(join(glazeG), glazed, 'rackMugsLids'); add(join(labelG), labelM, 'rackLabels');
  for (const [g, m, n] of [[glassG, glassM, 'rackGlass'], [tumblerG, tumblerM, 'rackTumblers']]) { const q = add(join(g), m, n); q.castShadow = false; q.renderOrder = 1; }

  // ---- glide out, straight into the aisle; needs the door open first
  const travel = depth * 0.94;
  const act = new Actuator({ duration: 0.9, ease: ease.inOutCubic, apply: (t) => { rack.position.z = zf + t * travel; }, onStart: () => playSfx('drawer', rack, { zone: 'camper', volume: 0.6 }), onArrive: (t) => playSfx(t ? 'click' : 'thunk', rack, { zone: 'camper', volume: 0.45 }) });
  const entry = registerInteractable(rack.children.slice(), {
    id: 'bath.spiceRack', label: 'Spice rack (pull-out)', group: 'Kitchen',
    action: () => act.toggle(), state: () => (act.target > 0.5 ? 'Out' : 'In'), verb: () => (act.target > 0.5 ? 'Push in' : 'Pull out'),
    enabled: () => (doorOpen() ? true : 'Open the spice cabinet door first'),
  });
  rack.userData.entry = entry;
  return { act, rack };
}
