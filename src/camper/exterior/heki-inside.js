// The skylight as one sees it from the bed (3078, 3085, 3121, 8408, 2796): cream frame under the ceiling, the shaft above it, the pleated blackout (from the driver's side) and the pale pleated flyscreen
// (from the passenger's) with their two end rails, which clip together anywhere, half and half for instance. The lid, the bow and the outside: heki.js.
// Measured in 3085, 8408 and 3121 on the plane 22 mm under the ceiling, where the three agree within 1.5 cm: frame x 1.895 to 2.440, z -0.404 to 0.358; opening x 1.988 to 2.361,
// z -0.349 to 0.297; perforated strip x 1.930 to 1.967, z -0.279 to 0.229; the plain inserts at both ends x 2.050 to 2.285; rails 33 and 30 mm wide, grips 94 x 18 mm.
import * as THREE from 'three';
import { rbox, mergeGeometries } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { insideMat, rrect, skin } from './fan-parts.js';

// Built 8 mm further to the passenger's side than measured, so that the opening stays within the cut in the roof. From here on in the skylight's own frame: x forward along the ceiling's fall from the middle of the cut-out (x 2.180), y up from 4 mm under the ceiling
const FRAME = { x: -0.0125, z: -0.0145, hx: 0.2725, hz: 0.381, r: 0.058 }, OPEN = { x: -0.0055, z: -0.0175, hx: 0.1865, hz: 0.323, r: 0.012 };
const RIM = [[0, 0.0100], [0.0035, -0.0080], [0.0095, -0.0150], [0.0180, -0.0195], [0.0265, -0.0215], [0.0340, -0.0222]];      // the frame's round edge: [in from outside, height], from within the ceiling's cloth
const FACE = -0.0222, STEP = -0.0200, LIP = -0.0165;      // its flat underside, 2 mm higher in a band round the opening, and the upper side of its lip, on which the blinds run
const RAIL = { b: 0.033, f: 0.030, h: 0.0080 }, TRAVEL = 2 * OPEN.hz - RAIL.b - RAIL.f;                                   // the two rails meet edge to edge
const rim = (a) => { let i = 1; while (i < RIM.length - 1 && a > RIM[i][0]) i++; const [p, q] = [RIM[i - 1], RIM[i]]; return p[1] + (q[1] - p[1]) * Math.min(1, (a - p[0]) / (q[0] - p[0])); };

/** frame and shaft in one skin: round edge, a groove, the flat underside, the band round the opening, its lip, and from there up to the glass */
function frameGeo(yGlass) {
  const ring = (o, d, y, r = Math.max(0.006, o.r + d)) => rrect(o.hx + d, o.hz + d, r, y, { cx: o.x, cz: o.z }), cut = { x: 0, z: 0, hx: 0.2408, hz: 0.3408, r: 0.024 };
  const rings = [...RIM.map(([a, y]) => ring(FRAME, -a, y)), ring(FRAME, -0.0358, FACE + 0.0009), ring(FRAME, -0.0376, FACE), ring(OPEN, 0.0195, FACE), ring(OPEN, 0.0180, STEP), ring(OPEN, 0.0015, STEP), ring(OPEN, 0, STEP + 0.0014), ring(OPEN, 0, LIP), ring(cut, 0, LIP), ring(cut, 0, yGlass)];
  return skin(rings, [0, -1, 0], { at: 3 });
}

/** perforated strip and the two plain inserts, laid on the frame. One tile of the picture is one hole: 1.5 mm wide, every 3.4 mm */
function ventMesh() {
  const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#ddd3c0'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#8f8a80'; g.beginPath(); g.arc(32, 32, 0.00075 / 0.0034 * 64, 0, 7); g.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  const lay = (x0, x1, z0, z1, nx, nz, holes) => { const q = new THREE.PlaneGeometry(x1 - x0, z1 - z0, nx, nz).rotateX(Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2), P = q.attributes.position, u = q.attributes.uv;
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), z = P.getZ(i), a = Math.min(FRAME.hx - Math.abs(x - FRAME.x), FRAME.hz - Math.abs(z - FRAME.z)); P.setY(i, Math.min(rim(a), a > 0.034 ? FACE : 0) - 0.0003); if (holes) u.setXY(i, (x - x0) / 0.0034, (z - z0) / 0.0034); else u.setXY(i, 0.02, 0.02); }
    q.computeVertexNormals(); return q; };
  const m = insideMat('hekiVent', { map: t, roughness: 0.5 }), q = new THREE.Mesh(mergeGeometries([lay(-0.2495, -0.2495 + 11 * 0.0034, -0.2705, -0.0169, 1, 8, true), lay(-0.2495, -0.2495 + 11 * 0.0034, -0.0161, 0.2375, 1, 8, true), ...[[-0.3870, -0.3560], [0.3270, 0.3580]].map(([a, b]) => lay(-0.130, 0.105, a, b, 1, 4, false))]), m);
  q.name = 'hekiVent'; q.receiveShadow = true; return q;
}

/** Accordion pleats: `h` wide along x, folded along z. */
class Pleats {
  constructor(travel, h, n, material) {
    this.n = n; this.h = h; this.leg = travel / n * 0.525; const rows = 2 * n + 1, idx = [];
    this.pos = new Float32Array(rows * 2 * 3); this.geo = new THREE.BufferGeometry(); this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    for (let r = 0; r < rows - 1; r++) { const a = r * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    this.geo.setIndex(idx); this.mesh = new THREE.Mesh(this.geo, material); this.mesh.frustumCulled = false;
  }
  /** drawn out to width `w` from the side `z0` toward dir (1 or -1) */
  set(w, z0, dir) {
    const rows = 2 * this.n + 1, span = Math.max(0.004, w) / (2 * this.n), amp = Math.sqrt(Math.max(0, this.leg ** 2 - span ** 2));
    for (let r = 0; r < rows; r++) { const z = z0 + dir * r * span, y = -0.0072 - (r % 2) * Math.min(amp, 0.0085); for (let c = 0; c < 2; c++) this.pos.set([OPEN.x + (c - 0.5) * this.h, y, z], (r * 2 + c) * 3); }
    this.geo.attributes.position.needsUpdate = true; this.geo.computeVertexNormals();
  }
}

/** The end rails: a flat bar as long as the opening, a tongue that runs on the lip, and on its face a picture: two blocks of small print (blackout only) and the finger grip, a recess lit from below (3078, 8408, 2796) */
function rails() {
  const W = 512, H = 48, c = document.createElement('canvas'); c.width = W; c.height = 2 * H; const g = c.getContext('2d'), px = (m) => m / 0.372 * W; g.fillStyle = '#eae0cd'; g.fillRect(0, 0, W, 2 * H);
  g.fillStyle = '#8b8a86'; for (const x of [0.010, 0.056]) for (let r = 0; r < 9; r++) g.fillRect(px(x), 9 + r * 3.4, px(0.040) * (r % 5 === 4 ? 0.55 : 0.9 + 0.1 * Math.sin(r * 7)), 1.7);
  for (const y of [0, H]) { const x0 = px(0.186 - 0.047), w = px(0.094), y0 = y + 12, h = 24, s = g.createLinearGradient(0, y0, 0, y0 + h); s.addColorStop(0, '#b5ada0'); s.addColorStop(0.35, '#d9d2c4'); s.addColorStop(0.8, '#fbf6ec'); s.addColorStop(1, '#e6dfd1'); g.fillStyle = s; g.beginPath(); g.roundRect(x0, y0, w, h, 8); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = insideMat('hekiRail', { map: t, roughness: 0.5 }), L = 2 * OPEN.hx - 0.001;
  return [RAIL.b, RAIL.f].map((w, i) => {
    const bar = rbox(L, RAIL.h, w, m, { r: 0.0012 }).geometry, tongue = new THREE.BoxGeometry(L + 0.012, 0.0080, w + 0.004).translate(0, 0.0036, 0), parts = [bar, tongue].map((q) => (q.index ? q.toNonIndexed() : q)); for (const q of parts) { const u = q.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, 0.99, 0.02); }
    const face = new THREE.PlaneGeometry(L - 0.0024, w - 0.0024).rotateX(Math.PI / 2).translate(0, -RAIL.h / 2 - 0.0001, 0).toNonIndexed(), u = face.attributes.uv, P = face.attributes.position; for (let k = 0; k < u.count; k++) u.setXY(k, 0.5 + P.getX(k) / 0.372, 1 - (i + 0.5 + P.getZ(k) / w * (i ? -1 : 1)) / 2);
    const q = new THREE.Mesh(mergeGeometries([...parts, face]), m); q.name = 'hekiRail'; q.castShadow = q.receiveShadow = true; return q; });
}

/** root: the skylight's group on the roof; y: the ceiling's height in it; yGlass: how high the shaft reaches. */
export function buildHekiInside(app, root, { y, yGlass }) {
  const inner = new THREE.Group(); inner.position.y = y - 0.004; root.add(inner);
  // frame and shaft belong to the cabin's light, whole: the ceiling's line runs across them (8408)
  const frame = new THREE.Mesh(frameGeo(yGlass - inner.position.y), insideMat('hekiFrame', { color: 0xeae0cd, roughness: 0.45 })); frame.name = 'hekiInnerFrame'; frame.castShadow = frame.receiveShadow = true;
  const vent = ventMesh(), blackout = new Pleats(TRAVEL, 2 * OPEN.hx + 0.012, 30, insideMat('hekiBlackout', { color: 0xd0d1d3, roughness: 0.85, side: THREE.DoubleSide, flatShading: true }));      // a cool grey beside the cream frame (3085, 3121, 2796)
  const fly = new Pleats(TRAVEL, 2 * OPEN.hx + 0.012, 24, new THREE.MeshStandardMaterial({ color: 0xd9d7d0, roughness: 0.9, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false })), [railB, railF] = rails();
  inner.add(frame, vent, blackout.mesh, fly.mesh, railB, railF); blackout.mesh.castShadow = true;

  const st = { blind: 0, fly: 0 }, z0 = OPEN.z - OPEN.hz, z1 = OPEN.z + OPEN.hz;
  const apply = () => {
    blackout.set(st.blind * TRAVEL, z0, 1); fly.set(st.fly * TRAVEL, z1, -1); blackout.mesh.visible = st.blind > 0.012; fly.mesh.visible = st.fly > 0.012;
    for (const [r, z] of [[railB, z0 + RAIL.b / 2 + st.blind * TRAVEL], [railF, z1 - RAIL.f / 2 - st.fly * TRAVEL]]) r.position.set(OPEN.x, STEP + 0.0006 + RAIL.h / 2, z);
  };
  const act = (k) => new Actuator({ duration: 1.4, ease: ease.inOut, apply: (t) => { st[k] = t; apply(); } }), blindAct = act('blind'), flyAct = act('fly');
  const setBlind = (t) => { blindAct.set(t); if (flyAct.target + t > 1) flyAct.set(1 - t); }, setFly = (t) => { flyAct.set(t); if (blindAct.target + t > 1) blindAct.set(1 - t); };
  apply();
  // closing the pleated blind darkens the bed, the insect screen takes little (user)
  (app.daylight ||= {}).heki = () => (1 - 0.95 * st.blind) * (1 - 0.2 * st.fly);
  const sheet = (parts, id, label, a, set) => registerInteractable(parts, { id, label, group: 'Bed', action: () => set(a.target > 0.5 ? 0 : 1), state: () => `${Math.round(a.target * 100)}% closed`, verb: () => (a.target > 0.5 ? 'Slide open' : 'Slide closed'), extra: [{ label: 'Half', action: () => set(0.5) }] });
  sheet([blackout.mesh, railB], 'heki.blackout', 'Heki blackout blind', blindAct, setBlind); sheet([fly.mesh, railF], 'heki.screen', 'Heki flyscreen', flyAct, setFly);
  const label = () => {
    const b = blindAct.target, f = flyAct.target, p = (v) => `${Math.round(v * 100)}%`;
    if (b > 0.95) return 'blackout closed'; if (f > 0.95) return 'flyscreen closed';
    if (b > 0.05 && f > 0.05) return `${p(b)} blackout / ${p(f)} screen`;
    return b > 0.05 ? `blackout ${p(b)}` : f > 0.05 ? `screen ${p(f)}` : 'blinds open';
  };
  return { inner, fixed: [frame, vent], moving: [blackout.mesh, fly.mesh, railB, railF], blindAct, flyAct, setBlind, setFly, label };
}
