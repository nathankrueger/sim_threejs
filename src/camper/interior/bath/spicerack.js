// Pull-out spice rack behind the narrow door beside the bath (3072 + user: "the door swings open,
// then a metal rack with 3 levels pulls out"). Chrome wire baskets on two slotted steel uprights,
// riding a bottom glide. Spice jars and oils on top, mugs in the middle, glasses / grinder below.
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Actuator, ease } from '../../../core/anim.js';
import { registerInteractable } from '../../../core/interact.js';
import { playSfx } from '../../../core/audio.js';
import { lmat, meshBox, boxGeo, mergeAt } from '../kit.js';

/** colour a geometry with one flat vertex colour so mixed-colour goods merge into one mesh */
function tint(g, hex) { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; }
function join(list) {
  const pos = [], nor = [], uv = [], col = []; let hasC = false;
  for (const g0 of list) { const g = g0.index ? g0.toNonIndexed() : g0; pos.push(...g.attributes.position.array); nor.push(...g.attributes.normal.array); uv.push(...g.attributes.uv.array); if (g.attributes.color) { hasC = true; col.push(...g.attributes.color.array); } }
  const m = new THREE.BufferGeometry(); m.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); m.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); m.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (hasC) m.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return m;
}
const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
const at = (g, x, y, z, ry = 0, rx = 0, rz = 0) => { g.rotateY(ry); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); return g.translate(x, y, z); };

const NAMES = ['OREGANO', 'PAPRIKA', 'CUMIN', 'THYME', 'GARLIC', 'CHILI', 'BASIL', 'CURRY', 'OLIVE OIL', 'COOKING OIL', 'SALT', 'PEPPER'];
function labelAtlas() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 768; const g = c.getContext('2d');
  const paper = ['#efe6d2', '#f3f1ea', '#e9dfc4', '#f0ece0', '#ece8dc', '#f4e9cf', '#eef0e4', '#f3e7c8', '#dfe3c9', '#f6ecc4', '#f2f2ee', '#e8e4da'];
  NAMES.forEach((n, i) => { const x = (i % 2) * 256, y = Math.floor(i / 2) * 128; g.fillStyle = paper[i]; g.fillRect(x, y, 256, 128); g.fillStyle = ['#5d7a3a', '#a8432a', '#8a6a34', '#4f6b45', '#8c8468', '#9c2f22', '#3f6d3b', '#c08a22', '#4d5a26', '#b88a1e', '#46505a', '#2b2b2b'][i]; g.fillRect(x, y + 14, 256, 10); g.fillRect(x, y + 104, 256, 5); g.font = `bold ${n.length > 8 ? 27 : 34}px Georgia, serif`; g.textAlign = 'center'; g.fillText(n, x + 128, y + 76); });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/**
 * run: pantry run frame (+z = into the aisle); x0..x1 clear width, zf = front of the rack when shut,
 * depth, y: floor heights of the three baskets, yTop: top of the uprights, doorOpen: () => boolean.
 */
export function buildSpiceRack(ctx, { run, x0, x1, zf, depth, y, yFloor, yTop, doorOpen }) {
  const w = x1 - x0, cx = (x0 + x1) / 2, rack = new THREE.Group(); rack.name = 'spiceRack'; rack.position.set(cx, 0, zf); rack.userData.mergeKids = true; run.add(rack);
  const hw = w / 2, chrome = mat('chrome'), steel = mat('steelGalv'), add = (g, m, name) => { const q = new THREE.Mesh(g, m); q.name = name; q.castShadow = q.receiveShadow = true; rack.add(q); return q; };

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
  const yHook = y[2] + 0.19;
  const hk = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(-hw + 0.004, yHook, 0.004), V(-hw + 0.016, yHook - 0.004, 0.012), V(-hw + 0.025, yHook + 0.008, 0.016), V(-hw + 0.027, yHook + 0.034, 0.017)]), 16, 0.0024, 8); wires.push(hk);
  add(join(wires), chrome, 'spiceRackWire');
  // slotted steel uprights at the hinge side, front and back, tied by the glide carriage
  const up = []; for (const z of [-0.012, -depth + 0.012]) { up.push([boxGeo(0.0025, yTop - yFloor, 0.022), [-hw - 0.0045, (yTop + yFloor) / 2, z]], [boxGeo(0.011, yTop - yFloor, 0.002), [-hw - 0.0005, (yTop + yFloor) / 2, z + 0.011]], [boxGeo(0.011, yTop - yFloor, 0.002), [-hw - 0.0005, (yTop + yFloor) / 2, z - 0.011]]); }
  up.push([boxGeo(0.012, 0.018, depth), [0, yFloor + 0.016, -depth / 2]], [boxGeo(w + 0.006, 0.003, 0.03), [0, yFloor + 0.027, -0.03]], [boxGeo(w + 0.006, 0.003, 0.03), [0, yFloor + 0.027, -depth + 0.03]]);
  add(mergeAt(up), steel, 'spiceRackPosts');
  run.add(meshBox(0.02, 0.012, depth + 0.01, mat('stainlessDark'), [cx, yFloor + 0.0062, zf - depth / 2], { cast: false }));          // fixed glide on the cabinet floor

  // ---- contents
  const solidM = new THREE.MeshStandardMaterial({ name: 'rackGoods', vertexColors: true, roughness: 0.5 }), glazed = new THREE.MeshPhysicalMaterial({ name: 'rackGlazed', vertexColors: true, roughness: 0.22, clearcoat: 0.6, clearcoatRoughness: 0.15 });
  const glassM = new THREE.MeshPhysicalMaterial({ name: 'rackGlass', color: 0xf4fbfa, roughness: 0.04, transparent: true, opacity: 0.11, clearcoat: 1, depthWrite: false });
  const tumblerM = glassM.clone(); tumblerM.name = 'rackTumblers'; tumblerM.opacity = 0.3; tumblerM.side = THREE.DoubleSide;
  const labelM = new THREE.MeshStandardMaterial({ name: 'rackLabels', map: labelAtlas(), roughness: 0.75 });
  const solidG = [], glazeG = [], glassG = [], labelG = [], tumblerG = [];
  let sd = 11; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  const label = (i, r, h, x, yy, z, ry, arc = 2.3) => { const g = new THREE.CylinderGeometry(r, r, h, 20, 1, true, -arc / 2, arc), uv = g.attributes.uv, u0 = (i % 2) / 2, v0 = 1 - (Math.floor(i / 2) + 1) / 6; for (let k = 0; k < uv.count; k++) uv.setXY(k, u0 + uv.getX(k) / 2, v0 + uv.getY(k) / 6); labelG.push(at(g, x, yy, z, ry)); };
  const jar = (i, x, yb, z, r, h, fill, lid) => {
    const ry = (rnd() - 0.5) * 0.9, f = 0.62 + rnd() * 0.3, tx = (rnd() - 0.5) * 0.03;
    glassG.push(at(lathe([[0, 0], [r * 0.92, 0], [r, 0.003], [r, h * 0.80], [r * 0.82, h * 0.88], [r * 0.82, h * 0.9]]), x, yb, z, 0, tx));
    solidG.push(tint(at(lathe([[0, 0.002], [r * 0.9, 0.002], [r * 0.94, 0.005], [r * 0.94, h * 0.8 * f], [0, h * 0.8 * f + 0.002]]), x, yb, z, 0, tx), fill));
    glazeG.push(tint(at(lathe([[r * 0.9, h * 0.86], [r * 0.93, h * 0.865], [r * 0.93, h * 0.99], [r * 0.88, h], [0, h]]), x, yb, z, 0, tx), lid));
    label(i, r * 1.015, h * 0.44, x, yb + h * 0.4, z, ry);
  };
  const [y0, y1, y2] = y, e = 0.0025;
  // top: eight spice jars two abreast, the two oils standing behind them (3072: tall things at the back)
  const fills = [0x66752f, 0xa3300f, 0x9a6d2c, 0x4d6128, 0xd8c897, 0x86190c, 0x43632a, 0xc7820f, 0x2e2520, 0xb4995f], lids = [0x151516, 0x151516, 0x9b1f1a, 0x151516, 0xb9bcbe, 0x151516, 0xb9bcbe, 0x151516, 0x151516, 0x9b1f1a];
  for (let i = 0; i < 8; i++) jar(i, (i % 2 ? 1 : -1) * hw * 0.47 + (rnd() - 0.5) * 0.005, y2 + e, -0.034 - Math.floor(i / 2) * 0.0625 + (rnd() - 0.5) * 0.006, 0.0245 + rnd() * 0.003, i === 5 || i === 6 ? 0.132 : 0.092 + rnd() * 0.014, fills[i], lids[i]);
  // middle: mugs, the back pair stacked
  const mug = (x, yb, z, ry, c, r = 0.040, h = 0.086) => {
    glazeG.push(tint(at(lathe([[0, 0.002], [r * 0.72, 0], [r * 0.86, 0.004], [r, h * 0.35], [r, h - 0.002], [r - 0.002, h], [r - 0.004, h - 0.002], [r - 0.004, h * 0.35], [r * 0.7, 0.007], [0, 0.006]], 36), x, yb, z), c));
    const hd = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(r - 0.002, h * 0.80, 0), V(r + 0.021, h * 0.76, 0), V(r + 0.024, h * 0.45, 0), V(r - 0.001, h * 0.22, 0)]), 18, 0.0046, 8); glazeG.push(tint(at(hd, x, yb, z, ry), c));
  };
  mug(-0.012, y1 + e, -0.050, -1.9, 0x18181a); mug(0.006, y1 + e, -0.145, 1.35, 0x1b1b1d); mug(-0.008, y1 + e, -0.240, -1.4, 0xf1efe8); mug(0.004, y1 + e, -0.330, 1.7, 0xd9cfb8, 0.038); mug(0.002, y1 + e + 0.066, -0.329, 0.9, 0xe8e2d2, 0.0375, 0.08);
  // the oils: clear bottle of cooking oil, smaller dark olive-oil bottle
  const bottle = (x, z, r, h, glass, oil, cap, li, ry) => {
    const prof = [[0, 0], [r * 0.94, 0], [r, 0.004], [r, h * 0.62], [r * 0.9, h * 0.70], [r * 0.42, h * 0.82], [r * 0.36, h * 0.93]], b = y2 + e;
    if (glass) glassG.push(at(lathe(prof), x, b, z)); else glazeG.push(tint(at(lathe(prof), x, b, z), oil));
    if (glass) glazeG.push(tint(at(lathe([[0, 0.003], [r * 0.93, 0.003], [r * 0.95, 0.007], [r * 0.95, h * 0.60], [r * 0.86, h * 0.68], [r * 0.7, h * 0.725], [0, h * 0.727]]), x, b, z), oil));
    glazeG.push(tint(at(lathe([[r * 0.44, h * 0.915], [r * 0.46, h * 0.92], [r * 0.46, h * 0.995], [r * 0.4, h], [0, h]]), x, b, z), cap)); label(li, r * 1.012, h * 0.30, x, b + h * 0.33, z, ry, 2.6);
  };
  bottle(-0.027, -0.307, 0.035, 0.285, true, 0xd08c10, 0xe0b81e, 9, 0.25); bottle(0.037, -0.312, 0.025, 0.225, false, 0x232c12, 0x1a1a1a, 8, -0.35);
  // bottom: two tumblers in front, salt grinder and two more jars behind
  jar(11, -0.030, y0 + e, -0.215, 0.0255, 0.098, fills[8], lids[8]); jar(4, 0.026, y0 + e, -0.290, 0.026, 0.102, fills[9], lids[9]);
  { const x = 0.034, z = -0.205, b = y0 + e; glassG.push(at(lathe([[0, 0], [0.021, 0], [0.022, 0.003], [0.019, 0.078]]), x, b, z)); solidG.push(tint(at(lathe([[0, 0.002], [0.0195, 0.003], [0.0175, 0.055], [0, 0.057]]), x, b, z), 0xf2eee6)); glazeG.push(tint(at(lathe([[0.0205, 0.078], [0.0215, 0.08], [0.0215, 0.112], [0.017, 0.122], [0, 0.124]]), x, b, z), 0x202022)); label(10, 0.0218, 0.026, x, b + 0.03, z, 0.2, 2.4); }
  for (const [x, z] of [[-0.012, -0.052], [0.016, -0.130]]) tumblerG.push(at(lathe([[0, 0.002], [0.026, 0], [0.028, 0.004], [0.034, 0.118], [0.0318, 0.118], [0.026, 0.012], [0, 0.011]], 10), x, y0 + e, z));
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
