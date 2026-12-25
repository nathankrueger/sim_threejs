// Dometic Midi Heki (lever version) skylight over the bed: domed acrylic lid hinged at the FRONT edge.
// A white bow handle inside the shaft, above the blinds, swings down and pushes the lid up to 3 detents
// (15/30/45°): oval bar, rounded corners, ends curling outward into the side linkages (3078, user sketch). Inside: white frame, pleated
// blackout blind (driver side) and pale pleated flyscreen (passenger side) that slide LEFT↔RIGHT (along Z) from
// opposite sides and clip together anywhere (e.g. half & half).
import * as THREE from 'three';
import { OPENINGS, ceilingYAt } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { frameGeometry, roundedRectShape, rbox, mergeGeometries } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { addStay } from '../../core/stays.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { cabinMats } from './fans.js';
import { addCut } from './util.js';
import { roofYAt, roofSlopeAt } from './shell.js';
import { lieOnRoof } from './roof-bed.js';
import { markDynamic } from './merge.js';


/** Accordion pleat panel spanning width (along local Z) w, height (along X) h. */
class ZPleat {
  constructor(maxW, h, n, material) {
    this.maxW = maxW; this.h = h; this.n = n; this.foldW = (maxW / n) * 1.05;
    this.geo = new THREE.BufferGeometry();
    const rows = 2 * n + 1;
    this.pos = new Float32Array(rows * 2 * 3);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    const idx = [];
    for (let r = 0; r < rows - 1; r++) { const a = r * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); }
    this.geo.setIndex(idx);
    this.mesh = new THREE.Mesh(this.geo, material);
    this.mesh.frustumCulled = false;
    this.set(0, 1);
  }
  /** width w extending from z=0 toward dir (±1). */
  set(w, dir) {
    const n = this.n, rows = 2 * n + 1;
    const span = Math.max(0.02, w) / (2 * n); // stowed stack ≈ 20 mm in the side channel
    const amp = Math.sqrt(Math.max(0, (this.foldW / 2) ** 2 - span ** 2));
    for (let r = 0; r < rows; r++) {
      const z = dir * r * span, y = -(r % 2) * amp;
      for (let c = 0; c < 2; c++) { const i = (r * 2 + c) * 3; this.pos[i] = (c - 0.5) * this.h; this.pos[i + 1] = y; this.pos[i + 2] = z; }
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.computeVertexNormals();
  }
}

export function buildHeki(app, group) {
  const H = OPENINGS.roof.heki;
  const x = H.x, z = H.z;
  const sx = H.sizeX, sz = H.sizeZ; // 0.5 (x) × 0.7 (z) cut-out
  const yR = roofYAt(x), slope = roofSlopeAt(x);
  const ceilAt = ceilingYAt(x, 0);
  addCut('heki', [x, (yR + ceilAt) / 2 - 0.02, z], [sx / 2, (yR - ceilAt) / 2 + 0.14, sz / 2], 0.04, 1);
  const root = new THREE.Group(); root.name = 'heki';
  root.position.set(x, yR, z);
  root.rotation.z = slope;
  group.add(root);
  // exterior frame (raised curb)
  const curb = new THREE.Mesh(frameGeometry(sz + 0.18, sx + 0.18, 0.095, 0.06, { r: 0.07, rIn: 0.03 }), mat('plasticWhite'));
  curb.rotation.x = -Math.PI / 2; curb.rotation.z = Math.PI / 2; curb.position.y = 0.027; curb.castShadow = true; curb.name = 'hekiCurb'; root.add(curb); lieOnRoof(curb, { frame: root, full: 0.004, none: 0.05 });      // its top stays level across the ridge, its foot follows the roof down on both sides
  // lid: domed acrylic, hinged at the FRONT edge (+x, toward the cab); lifts at the rear (photos 8408, 3078)
  const hinge = new THREE.Group(); hinge.position.set(sx / 2 + 0.07, 0.065, 0); root.add(hinge);
  const lidShape = roundedRectShape(sx + 0.13, sz + 0.13, 0.07);
  const lidGeo = new THREE.ExtrudeGeometry(lidShape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 4, curveSegments: 12 });
  lidGeo.rotateX(-Math.PI / 2);
  // dome it
  { const p = lidGeo.attributes.position; for (let i = 0; i < p.count; i++) { const lx = p.getX(i) / ((sx + 0.13) / 2), lz = p.getZ(i) / ((sz + 0.13) / 2); p.setY(i, p.getY(i) + 0.035 * Math.max(0, 1 - lx * lx) * Math.max(0, 1 - lz * lz)); } lidGeo.computeVertexNormals(); }
  // clear, colourless acrylic, dome and inner sheet (user; 5614, 6251, 8408: sky and trees show in their own colours). A pane adds its mirror image and takes a little light: the blending
  // is 'picture behind x 0.96 + mirror image', not the usual mix, in which so clear a pane would mirror nothing. Through all three faces 88 % is left
  const lidMat = new THREE.MeshPhysicalMaterial({ name: 'hekiLid', color: 0x000000, roughness: 0.05, transparent: true, opacity: 0.04, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, specularIntensity: 0.6, clearcoat: 0.6, clearcoatRoughness: 0.04, depthWrite: false, side: THREE.DoubleSide });
  const lid = new THREE.Mesh(lidGeo, lidMat); lid.position.set(-(sx / 2 + 0.07), 0, 0); lid.renderOrder = 2;
  hinge.add(lid);
  // inner glazing: a flat acrylic sheet under the dome (lifts with it)
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(sx + 0.06, sz + 0.06), lidMat);
  pane.rotation.x = -Math.PI / 2; pane.position.set(-(sx / 2 + 0.07), -0.006, 0); pane.renderOrder = 2; pane.name = 'hekiInnerPane';
  hinge.add(pane);
  const lidFrame = new THREE.Mesh(frameGeometry(sz + 0.16, sx + 0.16, 0.035, 0.03, { r: 0.075, rIn: 0.045 }), mat('plasticWhite'));
  lidFrame.rotation.x = -Math.PI / 2; lidFrame.rotation.z = Math.PI / 2; lidFrame.position.set(-(sx / 2 + 0.07), 0.01, 0); hinge.add(lidFrame);
  // two flat stays carry the open lid (inferred: no photo shows the lid from the side). Each is pinned to the side of the lid's frame halfway back and slides with its foot
  // on the curb; it keeps its length (tests/stays.test.mjs)
  const SL = sx * 0.55 - 0.050, SZ = sz / 2 + 0.0826, stays = [], AX = new THREE.Vector3(0, 0, 1), along = new THREE.Vector3(), side = new THREE.Vector3(), turn = new THREE.Matrix4();
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.012, SL + 0.012), mat('plasticGrey')); root.add(st); stays.push({ st, s, a: new THREE.Vector3(0, 0.0630, s * SZ), b: new THREE.Vector3(), foot: new THREE.Vector3(), q: new THREE.Vector3(-sx * 0.55, 0.0060, s * SZ) }); }

  // interior frame on the (sloped) ceiling
  const inner = new THREE.Group();
  inner.position.y = ceilAt - yR - 0.004;
  root.add(inner);
  const HR = 0.036;                                                        // corner radius of the opening before its rounded lip (3078)
  const ifs = roundedRectShape(sx + 0.136, sz + 0.136, 0.058); ifs.holes.push(roundedRectShape(sx + 0.006, sz + 0.006, HR, { path: true }));
  const ifg = new THREE.ExtrudeGeometry(ifs, { depth: 0.022, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelOffset: 0, bevelSegments: 6, curveSegments: 12 });
  ifg.rotateX(Math.PI / 2); ifg.translate(0, -0.012, 0);                  // rounded lip toward the bed, back against the ceiling
  // frame and shaft belong to the cabin's light, whole: the ceiling's line runs across them (8408)
  const inWhite = cabinMats().white, iframe = new THREE.Mesh(ifg, inWhite); iframe.castShadow = iframe.receiveShadow = true;
  iframe.name = 'hekiInnerFrame'; inner.add(iframe);
  // perforated vent inserts: a long one in the rear member, a short one in each side (3078, 8408)
  // one tile holds one hole: 1.5 mm wide, every 3.4 mm, ten rows; the rows end half a step before the edge. A hairline joint in the middle of the long one
  const vents = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#dedcd5'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#85827c'; g.beginPath(); g.arc(32, 32, 0.00078 / 0.0034 * 64, 0, 7); g.fill();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    const strip = (len, w, vx, vz, turn) => { const q = new THREE.PlaneGeometry(len, w), uv = q.attributes.uv, nu = Math.round(len / 0.0034), nv = Math.round(w / 0.0034); for (let i = 0; i < 4; i++) uv.setXY(i, uv.getX(i) * nu, uv.getY(i) * nv); return q.rotateZ(turn).rotateX(Math.PI / 2).translate(vx, -0.0462, vz); };
    const m = new THREE.Mesh(mergeGeometries([strip(sz * 0.80, 0.034, -(sx / 2 + 0.036), 0, Math.PI / 2), strip(sx * 0.34, 0.030, 0, sz / 2 + 0.036, 0), strip(sx * 0.34, 0.030, 0, -(sz / 2 + 0.036), 0), (() => { const q = strip(0.034, 0.0007, -(sx / 2 + 0.036), 0, 0).translate(0, -0.0002, 0); for (let i = 0; i < 4; i++) q.attributes.uv.setXY(i, 0.5, 0.5); return q; })()]), new THREE.MeshStandardMaterial({ map: t, roughness: 0.5 })); m.receiveShadow = true; m.name = 'hekiVent'; inner.add(m); return [m];
  })();
  // light-shaft lining: closes the cut through the roof sandwich between the inner frame and the
  // outer curb (without it you looked sideways out through the roof edge and the dome seemed open)
  // one continuous wall with rounded corners, flush with the opening of the inner frame (3078). It stands in front of the curb up to the glass: the curb's own
  // inside is lit as outdoors and showed as a dark blue band (8408)
  {
    const y0 = inner.position.y - 0.013, y1 = 0.0565, P = roundedRectShape(sx - 0.0184, sz - 0.0184, HR - 0.012).getPoints(8), Q = P.filter((p, i) => p.distanceTo(P[(i + 1) % P.length]) > 1e-5);
    const pos = [], nor = [], idx = [], n = Q.length, c = HR - 0.012, hx = sx / 2 - 0.0092 - c, hz = sz / 2 - 0.0092 - c;
    for (const p of Q) { const dx = Math.sign(p.x) * Math.max(0, Math.abs(p.x) - hx), dz = Math.sign(p.y) * Math.max(0, Math.abs(p.y) - hz), l = Math.hypot(dx, dz) || 1; for (const y of [y0, y1]) { pos.push(p.x, y, p.y); nor.push(-dx / l, 0, -dz / l); } }
    const area = Q.reduce((s2, p, i) => { const q = Q[(i + 1) % n]; return s2 + p.x * q.y - q.x * p.y; }, 0);
    for (let i = 0; i < n; i++) { const a = i * 2, d = ((i + 1) % n) * 2; idx.push(...(area > 0 ? [a, d, a + 1, d, d + 1, a + 1] : [a, a + 1, d, d, a + 1, d + 1])); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(n * 4), 2)); g.setIndex(idx);
    iframe.geometry = mergeGeometries([ifg, g.toNonIndexed().translate(0, -inner.position.y, 0)]);      // one piece with the frame
  }
  // bow handle, pivoted on the lid's sides halfway back; it lies flat under the glass when the lid is shut
  const handle = new THREE.Group(); handle.name = 'hekiHandle';
  const PX = -0.015, ZF = sz / 2 - 0.034, xg = -(sx / 2 - 0.040) - PX;       // pivot x, foot z, grip x (from the pivot)
  handle.position.set(-(sx / 2 + 0.07) + PX, -0.030, 0); hinge.add(handle);
  const half = [[0.004, ZF + 0.012], [-0.012, ZF + 0.004], [-0.034, ZF - 0.010], [-0.075, ZF - 0.017], [xg * 0.62, ZF - 0.018], [xg + 0.052, ZF - 0.020], [xg + 0.016, ZF - 0.034], [xg + 0.001, ZF - 0.070], [xg + 0.002, ZF - 0.120], [xg + 0.011, ZF * 0.38], [xg + 0.016, 0]];
  const path = new THREE.CatmullRomCurve3([...half, ...half.slice(0, -1).reverse().map(([px2, pz]) => [px2, -pz])].map(([px2, pz]) => new THREE.Vector3(px2, 0, pz)), false, 'centripetal');
  const barG = (() => { // oval section swept along the bow, slimmer toward the feet, closed ends
    const NS = 150, NR = 18, pos = [], idx = [], P = new THREE.Vector3(), T = new THREE.Vector3();
    for (let i = 0; i <= NS; i++) {
      const u = i / NS; path.getPointAt(u, P); path.getTangentAt(u, T); const nx = -T.z, nz = T.x;
      const e = Math.min(u, 1 - u), cap = Math.min(1, e / 0.010), k = Math.sqrt(1 - (1 - cap) ** 2), wide = (0.0120 + 0.0045 * THREE.MathUtils.smoothstep(e, 0.02, 0.10)) * Math.max(k, 0.02), thick = (0.0068 + 0.0014 * THREE.MathUtils.smoothstep(e, 0.02, 0.10)) * Math.max(k, 0.02);
      for (let r = 0; r <= NR; r++) { const a2 = r / NR * Math.PI * 2, c = Math.cos(a2), s2 = Math.sin(a2), w2 = Math.sign(c) * Math.abs(c) ** 0.8 * wide; pos.push(P.x + nx * w2, Math.sign(s2) * Math.abs(s2) ** 0.8 * thick, P.z + nz * w2); }
    }
    for (let i = 0; i < NS; i++) for (let r = 0; r < NR; r++) { const a2 = i * (NR + 1) + r, b2 = a2 + NR + 1; idx.push(a2, a2 + 1, b2, a2 + 1, b2 + 1, b2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const N2 = g.attributes.normal; for (let i = 0; i <= NS; i++) { const a2 = i * (NR + 1), b2 = a2 + NR, v = new THREE.Vector3(N2.getX(a2) + N2.getX(b2), N2.getY(a2) + N2.getY(b2), N2.getZ(a2) + N2.getZ(b2)).normalize(); N2.setXYZ(a2, v.x, v.y, v.z); N2.setXYZ(b2, v.x, v.y, v.z); }
    return g;
  })();
  const grip = new THREE.Mesh(barG, inWhite); grip.castShadow = grip.receiveShadow = true; grip.name = 'hekiGrip'; handle.add(grip);
  // side linkages on the lid: slim plate with a dark slot and two screws, where the feet pivot
  const linkMeshes = [];
  for (const sd of [-1, 1]) {
    const pl = rbox(0.190, 0.024, 0.006, mat('plasticWhite'), { r: 0.0025 }); pl.position.set(-(sx / 2 + 0.07) + PX - 0.040, -0.026, sd * (sz / 2 - 0.012)); hinge.add(pl); linkMeshes.push(pl);
    for (const [dx, wx, hy] of [[-0.052, 0.034, 0.0055], [0.028, 0.022, 0.0050]]) { const sl = new THREE.Mesh(new THREE.BoxGeometry(wx, hy, 0.0008), mat('plasticBlack')); sl.position.set(dx, 0, -sd * 0.0033); pl.add(sl); }
    for (const dx of [-0.084, 0.080]) { const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0034, 0.0014, 12).rotateX(Math.PI / 2), mat('stainlessDark')); sc.position.set(dx, 0, -sd * 0.0034); pl.add(sc); }
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.018, 16).rotateX(Math.PI / 2), mat('plasticGrey')); pin.position.set(0, 0, sd * (ZF + 0.014)); handle.add(pin); linkMeshes.push(pin);
  }
  // blinds: looking forward, the blackout comes from the left (driver, -Z), its rail with the two printed labels; the flyscreen from the right (3078, 8408)
  const bh = sx - 0.02;
  const blackout = new ZPleat(sz - 0.01, bh, Math.round(sz / 0.022), new THREE.MeshStandardMaterial({ color: 0xe5ded0, roughness: 0.85, side: THREE.DoubleSide, flatShading: true }));
  blackout.mesh.position.set(0, -0.03, -sz / 2 + 0.005); inner.add(blackout.mesh);
  const fly = new ZPleat(sz - 0.01, bh, Math.round(sz / 0.022), new THREE.MeshStandardMaterial({ color: 0xd9d7d0, roughness: 0.9, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false }));
  fly.mesh.position.set(0, -0.036, sz / 2 - 0.005); inner.add(fly.mesh);
  const RW = 0.040;                                                        // end rails are wide and flat (3078)
  const railB = rbox(bh + 0.012, 0.010, RW, mat('plasticWhite'), { r: 0.003 }); inner.add(railB);
  { const c = document.createElement('canvas'); c.width = 512; c.height = 160; const g = c.getContext('2d'); g.fillStyle = '#8b8a86'; for (const lx of [6, 262]) for (let r = 0; r < 13; r++) g.fillRect(lx, 8 + r * 11.4, 232 * (r % 5 === 4 ? 0.55 : 0.9 + 0.1 * Math.sin(r * 7)), 5);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const lb = new THREE.Mesh(new THREE.PlaneGeometry(0.125, 0.026), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); lb.rotation.x = Math.PI / 2; lb.position.set(-bh * 0.30, -0.0054, 0); lb.userData.noPick = true; railB.add(lb); }
  const railF = rbox(bh + 0.012, 0.010, RW, mat('plasticWhite'), { r: 0.003 }); inner.add(railF);
  const dip = mat('plasticWhite').clone(); dip.name = 'railRecess'; dip.color.multiplyScalar(0.80);      // finger recesses in the rails' own plastic, a little shaded (8408)
  for (const rl of [railB, railF]) { const gr = rbox(0.085, 0.002, 0.010, dip, { r: 0.0009 }); gr.position.set(bh * 0.06, -0.0050, 0); gr.userData.noPick = true; rl.add(gr); }
  markDynamic(hinge, handle, blackout.mesh, fly.mesh, railB, railF, stays.map((q) => q.st));
  const st = { blind: 0, fly: 0 };
  const applyBlinds = () => {
    const W = sz - 0.012 - 2 * RW;   // the two rails meet edge to edge
    blackout.set(st.blind * W, 1);
    fly.set(st.fly * W, -1);
    blackout.mesh.visible = st.blind > 0.012; fly.mesh.visible = st.fly > 0.012;
    railB.position.set(0, -0.032, -sz / 2 + 0.006 + RW / 2 + st.blind * W);
    railF.position.set(0, -0.038, sz / 2 - 0.006 - RW / 2 - st.fly * W);
  };
  const blindAct = new Actuator({ duration: 1.4, ease: ease.inOut, apply: (t) => { st.blind = t * 0.995; applyBlinds(); } });
  const flyAct = new Actuator({ duration: 1.4, ease: ease.inOut, apply: (t) => { st.fly = t * 0.995; applyBlinds(); } });
  const setBlind = (t) => { blindAct.set(t); if (flyAct.target + t > 1) flyAct.set(1 - t); };
  const setFly = (t) => { flyAct.set(t); if (blindAct.target + t > 1) blindAct.set(1 - t); };
  applyBlinds(); blackout.mesh.castShadow = true;
  // closing the pleated blind darkens the bed, the insect screen takes little (user)
  (app.daylight ||= {}).heki = () => (1 - 0.95 * st.blind) * (1 - 0.2 * st.fly);
  const lidAct = new Actuator({
    duration: 1.6, ease: ease.linear,
    apply: (t) => {
      hinge.rotation.z = -THREE.MathUtils.degToRad(45) * ease.inOut(t);
      handle.rotation.z = Math.min(1, t * 4) * 0.45 + t * 0.55;   // the bow swings down first, then hangs from the rising lid
      for (const s of stays) {
        s.b.copy(s.q).applyAxisAngle(AX, hinge.rotation.z).add(hinge.position); const dy = s.b.y - s.a.y; s.a.x = s.b.x + Math.sqrt(SL * SL - dy * dy); s.foot.copy(s.a).y = 0.0570;
        along.subVectors(s.b, s.a).normalize(); s.st.position.copy(s.a).lerp(s.b, 0.5); s.st.quaternion.setFromRotationMatrix(turn.makeBasis(AX, side.crossVectors(along, AX), along));
        s.st.visible = t > 0.03;
      }
    },
  });
for (const s of stays) addStay({ name: `skylight ${s.s < 0 ? 'left' : 'right'}`, act: lidAct, from: 0.05, space: root, a: s.a, b: s.b, foot: s.foot, move: hinge, tip: [s.q.x, s.q.y, s.s * (sz / 2 + 0.0800)], tube: s.st, rod: s.st, radius: 0.0025, own: [] });
  const DET = [0, 1 / 3, 2 / 3, 1]; // 0°, 15°, 30°, 45°
  const detIdx = () => DET.reduce((b, v, i) => (Math.abs(v - lidAct.target) < Math.abs(DET[b] - lidAct.target) ? i : b), 0);
  const toDet = (i) => { lidAct.set(DET[i]); playSfx('click', inner, { zone: 'camper' }); setTimeout(() => playSfx('latch', inner, { zone: 'camper', volume: 0.5 }), 900); };
  registerInteractable([lid, lidFrame, pane, grip, curb, iframe, ...linkMeshes, ...vents], {
    id: 'heki', label: 'Heki skylight (over bed)', group: 'Bed',
    action: () => { const i = detIdx(); toDet(i >= 3 ? 0 : i + 1); },
    state: () => `${lidAct.moving ? 'Moving…' : ['Closed', 'Vent 15°', '30°', 'Open 45°'][detIdx()]} · ${blindLabel()}`,
    verb: () => (detIdx() >= 3 ? 'Pull bar down — close' : 'Push bar up — next detent'),
    extra: [
      { label: 'Close', action: () => toDet(0) }, { label: '15°', action: () => toDet(1) }, { label: '30°', action: () => toDet(2) }, { label: '45°', action: () => toDet(3) },
      { label: 'Blackout', action: () => setBlind(blindAct.target > 0.5 ? 0 : 1) },
      { label: 'Screen', action: () => setFly(flyAct.target > 0.5 ? 0 : 1) },
      { label: '½ + ½', action: () => { blindAct.set(0.5); flyAct.set(0.5); } },
    ],
  });
  const blindLabel = () => {
    const b = blindAct.target, f = flyAct.target;
    if (b > 0.95) return 'blackout closed'; if (f > 0.95) return 'flyscreen closed';
    if (b > 0.05 && f > 0.05) return `${Math.round(b * 100)}% blackout / ${Math.round(f * 100)}% screen`;
    if (b > 0.05) return `blackout ${Math.round(b * 100)}%`; if (f > 0.05) return `screen ${Math.round(f * 100)}%`;
    return 'blinds open';
  };
  registerInteractable([blackout.mesh, railB], {
    id: 'heki.blackout', label: 'Heki blackout blind', group: 'Bed',
    action: () => setBlind(blindAct.target > 0.5 ? 0 : 1), state: () => `${Math.round(blindAct.target * 100)}% closed`,
    verb: () => (blindAct.target > 0.5 ? 'Slide open' : 'Slide closed'), extra: [{ label: 'Half', action: () => setBlind(0.5) }],
  });
  registerInteractable([fly.mesh, railF], {
    id: 'heki.screen', label: 'Heki flyscreen', group: 'Bed',
    action: () => setFly(flyAct.target > 0.5 ? 0 : 1), state: () => `${Math.round(flyAct.target * 100)}% closed`,
    verb: () => (flyAct.target > 0.5 ? 'Slide open' : 'Slide closed'), extra: [{ label: 'Half', action: () => setFly(0.5) }],
  });
  return { lidAct, blindAct, flyAct };
}
