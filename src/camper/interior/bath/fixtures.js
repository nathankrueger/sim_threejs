// Everything mounted on the molded bath unit (3073–3075): oval sink, two-knob faucet with the shower hose
// on it, hand shower in its wall holder, medicine cabinet and its contents, towel on a rod, curtain track,
// corner shelf, floor drain. Positions are triangulated from the photos.
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Actuator, ease } from '../../../core/anim.js';
import { registerInteractable } from '../../../core/interact.js';
import { lmat, makeRun, hingedDoor, hollowBox, faceFrame, meshBox, boxGeo, mergeAt } from '../kit.js';
import { M, ceilAt } from './mold.js';
import { tint, join, lathe, at, loft } from './parts.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const tubeAt = (pts, r, seg = 40, rad = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), seg, r, rad, false);
/** aim +y along d */
const aim = (g, d, p) => g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize())).translate(p.x, p.y, p.z);

export function buildFixtures(ctx) {
  const { root } = ctx, white = lmat('whitePlastic'), chrome = mat('chromeIndoor'), CT = M.counter;
  const add = (g, m, name, parent = root) => { const q = new THREE.Mesh(g, m); q.name = name; q.castShadow = q.receiveShadow = true; parent.add(q); return q; };

  // ---------------------------------------------------------------- oval sink: a thin rolled rim on the counter, deep smooth bowl
  const sg = lathe([[0.075, -0.1115], [0.2, -0.1105], [0.38, -0.106], [0.55, -0.096], [0.70, -0.078], [0.80, -0.055], [0.855, -0.030], [0.88, -0.010], [0.893, -0.001], [0.908, 0.0035], [0.935, 0.0058], [0.965, 0.0058], [0.988, 0.0036], [1.0, 0.0002], [1.0, -0.004]].reverse(), 72);
  sg.scale(M.sink.a, 1, M.sink.b); sg.translate(M.sink.x, CT, M.sink.z);
  add(sg, mat('porcelain'), 'bathSink').castShadow = false;
  add(join([at(lathe([[0, 0.0034], [0.0040, 0.0032], [0.0052, 0.0014], [0.0120, 0.0016], [0.0150, 0.0010], [0.0158, -0.0004]].reverse(), 28), M.sink.x, CT - 0.1108, M.sink.z)]), white, 'bathSinkStopper').castShadow = false;      // white, like the bowl: hardly to be seen (3075)
  { const g = new THREE.RingGeometry(0.985, 1.0, 72, 1).rotateX(-Math.PI / 2); g.scale(M.sink.a + 0.0014, 1, M.sink.b + 0.0014); g.translate(M.sink.x, CT + 0.0004, M.sink.z); add(g, lmat('edgeDark'), 'bathSinkSeal').castShadow = false; }      // the dark line of its sealing round the rim (3075)

  // ---------------------------------------------------------------- faucet: chrome bar with two clear acrylic knobs, flat spout over the bowl (3073, 3075)
  const F = V(-0.982, CT, -0.905), fau = new THREE.Group(); fau.name = 'bathFaucet'; fau.position.copy(F); root.add(fau);
  const body = [];
  { const ring = (y, a, b) => Array.from({ length: 40 }, (_, i) => { const t = i / 40 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return [Math.sign(c) * Math.abs(c) ** 0.8 * a, y, Math.sign(s) * Math.abs(s) ** 0.62 * b]; }); body.push(loft([ring(0, 0.027, 0.083), ring(0.004, 0.0275, 0.0835), ring(0.016, 0.0265, 0.082), ring(0.021, 0.0235, 0.079), ring(0.022, 0.016, 0.07)], { capEnd: true })); }
  for (const s of [-1, 1]) body.push(at(lathe([[0.0225, 0.018], [0.0225, 0.032], [0.0205, 0.036], [0.012, 0.037], [0, 0.037]], 28), 0, 0, s * 0.056));
  { // spout: rises off the bar, flat-topped, tapering out over the bowl
    const sec = (x, y, w, h) => Array.from({ length: 20 }, (_, i) => { const t = i / 20 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); return [x, y + Math.sign(s) * Math.abs(s) ** 0.6 * h, Math.sign(c) * Math.abs(c) ** 0.6 * w]; });
    body.push(loft([sec(0.018, 0.026, 0.020, 0.012), sec(0.006, 0.040, 0.021, 0.016), sec(-0.020, 0.056, 0.0205, 0.013), sec(-0.060, 0.0665, 0.0185, 0.0095), sec(-0.100, 0.0715, 0.0165, 0.0085), sec(-0.122, 0.0700, 0.0150, 0.0080), sec(-0.128, 0.0675, 0.0125, 0.0060)], { capStart: true, capEnd: true }));
    body.push(at(lathe([[0, 0.046], [0.0085, 0.046], [0.0095, 0.050], [0.0095, 0.066]], 20), -0.110, 0, 0));
    body.push(at(lathe([[0.0085, 0.05], [0.0095, 0.052], [0.0095, 0.082], [0.0072, 0.086], [0, 0.086]], 18), 0.018, 0, 0.012));      // hose outlet behind the spout
  }
  const fb = add(join(body), chrome, 'bathFaucetBody', fau);
  const knobG = (() => { const n = 48, prof = [[0.0125, 0], [0.0165, 0.004], [0.0205, 0.012], [0.0215, 0.022], [0.0205, 0.033], [0.0165, 0.040], [0.0110, 0.0425]]; return loft(prof.map(([r, y]) => Array.from({ length: n }, (_, i) => { const t = i / n * Math.PI * 2, f = 1 - 0.075 * (0.5 - 0.5 * Math.cos(t * 6)); return [Math.cos(t) * r * f, y, Math.sin(t) * r * f]; })), { capEnd: true }); })();
  const acrylic = new THREE.MeshPhysicalMaterial({ name: 'acrylicKnob', color: 0xf2f7f8, roughness: 0.06, transparent: true, opacity: 0.42, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  const knobs = [-1, 1].map((s) => { const k = new THREE.Group(); k.position.set(0, 0.037, s * 0.056); fau.add(k); const m = add(knobG, acrylic, 'bathFaucetKnob', k); m.castShadow = false; m.renderOrder = 1; add(lathe([[0.0065, 0], [0.0065, 0.031], [0.0104, 0.0365], [0.0104, 0.0405], [0, 0.0415]], 20), mat('satinNickel'), 'bathKnobStem', k).castShadow = false; return k; });
  const spoutTip = V(F.x - 0.110, CT + 0.045, F.z);

  // ---------------------------------------------------------------- hand shower on the front corner's chamfer, corrugated hose hanging in front of the vanity
  const clipP = V(-0.8860, 3.039, -1.0135), headP = V(-0.986, 3.201, -0.952);
  const hc = V(-0.910, 2.628, -1.036);
  { // the holder: a chrome fork on the chamfer, two tapered cheeks 4.6 cm deep with the hose's end between them in a short cone; further down a flat strip with two screws whose open band holds the hose (3073, 3074, 3075)
    const out = V(-1, 0, 1).normalize(), up = V(0, 1, 0), along = out.clone().cross(up), wall = (p) => p.clone().addScaledVector(out, -((M.xR - M.zB - M.chR) - (p.x - p.z)) / Math.SQRT2);      // the point of the chamfer right behind p
    const frame = (g, o) => g.applyMatrix4(new THREE.Matrix4().makeBasis(out, up, along).setPosition(o)), W = wall(clipP), CHEEK = 0.0042, GAP = 0.0146;      // x out of the wall, y up, z along it; clipP: the handle's axis between the cheeks
    const side = new THREE.Shape([[-0.002, 0.0205], [0.0420, 0.0235], [0.0455, 0.0210], [0.0460, 0.0165], [0.0385, -0.0070], [0.0300, -0.0215], [0.0240, -0.0245], [0.0130, -0.0240], [-0.002, -0.0150]].map((q) => new THREE.Vector2(...q)));
    const cheek = (z) => frame(new THREE.ExtrudeGeometry(side, { depth: CHEEK - 0.0016, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelOffset: -0.0008, bevelSegments: 2 }).translate(0, 0, z), W), H = wall(hc);
    const band = lathe([[0.0092, -0.0050], [0.0106, -0.0050], [0.0106, 0.0050], [0.0092, 0.0050], [0.0092, -0.0050]], 24), screw = new THREE.SphereGeometry(0.0030, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.5, 1).rotateZ(-Math.PI / 2);
    add(join([cheek(GAP + 0.0008), cheek(-GAP - CHEEK + 0.0008), frame(new THREE.BoxGeometry(0.0120, 0.0340, GAP * 2 + 0.002).translate(0.0045, 0.0020, 0), W), aim(lathe([[0.0118, -0.0200], [0.0140, 0.0060], [0.0126, 0.0066], [0.0108, -0.0200]].reverse(), 20), V(0.0065, 1, 0), clipP.clone().add(V(0.0008, -0.012, -0.0002))),
      frame(new THREE.BoxGeometry(0.0016, 0.0115, 0.0620).translate(0.0008, 0, 0), H), frame(new THREE.BoxGeometry(0.0140, 0.0096, 0.0030).translate(0.0070, 0, 0), H), at(band, hc.x, hc.y, hc.z), ...[-0.0235, 0.0235].map((z) => frame(screw.clone().translate(0.0016, 0, z), H))]), chrome, 'bathShowerClips'); }
  const neck = V(-0.925, 3.189, -0.989), hand = [V(-0.885, 3.015, -1.014), V(-0.887, 3.054, -1.013), V(-0.893, 3.109, -1.009), V(-0.905, 3.155, -1.002), neck, V(-0.961, 3.211, -0.966)];
  const n = V(-0.80, -0.38, 0.46).normalize(), headG = new THREE.Group(); headG.name = 'bathHandShower'; root.add(headG);
  const parts = []; { // tapered handle: thicker in the middle, slim collar at the clip
    const cv = new THREE.CatmullRomCurve3(hand, false, 'centripetal'), fr = cv.computeFrenetFrames(26, false), rr = (t) => (t < 0.07 ? 0.0105 : 0.0128 + 0.0030 * Math.sin(Math.min(1, (t - 0.07) / 0.93) * Math.PI) - 0.001 * t);
    parts.push(loft(Array.from({ length: 27 }, (_, i) => { const p = cv.getPoint(i / 26), r = rr(i / 26); return Array.from({ length: 18 }, (_, k) => { const a = k / 18 * Math.PI * 2, u = fr.normals[i], w = fr.binormals[i]; return [p.x + (u.x * Math.cos(a) + w.x * Math.sin(a)) * r, p.y + (u.y * Math.cos(a) + w.y * Math.sin(a)) * r, p.z + (u.z * Math.cos(a) + w.z * Math.sin(a)) * r]; }); }), { capStart: true, capEnd: true }));
    parts.push(aim(lathe([[0.0345, 0.002], [0.0355, -0.003], [0.0345, -0.011], [0.030, -0.021], [0.022, -0.029], [0.011, -0.034], [0, -0.0355]].reverse(), 40), n, headP)); }
  const showerBody = add(join(parts), chrome, 'bathShowerBody', headG);
  const dark = add(join([aim(lathe([[0.0348, 0.0], [0.0348, 0.0065], [0.0328, 0.0098], [0.0290, 0.0112], [0.0262, 0.0100], [0, 0.0100]], 40), n, headP), aim(new THREE.SphereGeometry(0.009, 14, 10).scale(1, 1.9, 0.8), V(-0.1, 1, 0.1), neck.clone().add(V(0.011, -0.022, 0.006)))]), new THREE.MeshStandardMaterial({ name: 'showerDark', color: 0x33383b, roughness: 0.42 }), 'bathShowerFace', headG);
  { const nz = [], u = V(0, 1, 0).cross(n).normalize(), w = n.clone().cross(u); for (const [r, k] of [[0.0085, 6], [0.0135, 11], [0.0185, 15], [0.0235, 19]]) for (let i = 0; i < k; i++) { const a = i / k * Math.PI * 2 + r * 90, p = headP.clone().addScaledVector(n, 0.0100).addScaledVector(u, Math.cos(a) * r).addScaledVector(w, Math.sin(a) * r); nz.push(aim(new THREE.CylinderGeometry(0.0010, 0.0019, 0.0040, 7), n, p)); } add(join(nz), new THREE.MeshStandardMaterial({ name: 'showerNozzles', color: 0x3fae86, roughness: 0.45 }), 'bathShowerNozzles', headG).castShadow = false; }
  { const hp = [V(-0.964, CT + 0.082, -0.893), V(-0.967, CT + 0.118, -0.880), V(-0.992, CT + 0.140, -0.836), V(-1.022, CT + 0.105, -0.765), V(-1.040, CT + 0.045, -0.698), V(-1.043, CT - 0.030, -0.648), V(-1.015, CT - 0.092, -0.640), V(-0.960, CT - 0.118, -0.638), V(-0.912, CT - 0.090, -0.644), V(-0.888, CT - 0.010, -0.664), V(-0.885, CT + 0.090, -0.790), V(-0.890, 2.479, -0.950), hc, V(-0.902, 2.809, -1.030), V(-0.888, 2.959, -1.018), V(-0.885, 3.019, -1.014)];
    const c = document.createElement('canvas'); c.width = 64; c.height = 8; const g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, '#2a2a2a'); gr.addColorStop(0.10, '#4c4c4c'); gr.addColorStop(0.17, '#cfcfcf'); gr.addColorStop(0.5, '#ffffff'); gr.addColorStop(0.83, '#cfcfcf'); gr.addColorStop(0.90, '#4c4c4c'); gr.addColorStop(1, '#2a2a2a'); g.fillStyle = gr; g.fillRect(0, 0, 64, 8);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const hm = chrome.clone(); hm.name = 'chromeHose'; hm.metalness = 0.45; hm.roughness = 0.34; hm.color.setHex(0xc9cbcc);      // satin rings: it shows its own light more than what is round it (3073)
    hm.map = t; hm.bumpMap = t; hm.bumpScale = 0.55; const geo = tubeAt(hp, 0.0059, 170, 10); t.repeat.set(Math.round(new THREE.CatmullRomCurve3(hp, false, 'centripetal').getLength() / 0.0043), 1); add(geo, hm, 'bathShowerHose'); }

  // ---------------------------------------------------------------- medicine cabinet: surface-mounted white box, frameless mirror door hinged left (3074, 3075)
  const mx = [-1.423, -1.013], my = [2.674, 3.234], zf = M.zB + 0.082, mc = makeRun(root, '+z', zf), ox = [mx[0] + 0.030, mx[1] - 0.034], oy = [my[0] + 0.024, my[1] - 0.032], H = oy[1] - oy[0];
  const lv = [oy[0], oy[0] + H * 0.155, oy[0] + H * 0.315, oy[0] + H * 0.625];
  hollowBox(mc, ox[0], ox[1], oy[0], oy[1], 0.079, { t: 0.005, mat: white });
  for (const y of lv.slice(1)) mc.add(meshBox(ox[1] - ox[0] + 0.002, 0.005, 0.0620, white, [(ox[0] + ox[1]) / 2, y - 0.0025, -0.0440]), meshBox(ox[1] - ox[0] + 0.002, 0.0115, 0.0030, white, [(ox[0] + ox[1]) / 2, y - 0.0057, -0.0122], { r: 0.0009 }));      // as deep as what stands on them, with a lip in front (3075)
  faceFrame(mc, mx[0], mx[1], my[0], my[1], [[ox[0], ox[1], oy[0], oy[1]]], { t: 0.004, material: white }).name = 'medicineFrame';
  for (const [a, b] of [[[mx[0], my[0]], [mx[0] + 0.004, my[1]]], [[mx[1] - 0.004, my[0]], [mx[1], my[1]]], [[mx[0] + 0.004, my[0]], [mx[1] - 0.004, my[0] + 0.004]], [[mx[0] + 0.004, my[1] - 0.004], [mx[1] - 0.004, my[1]]]]) mc.add(meshBox(b[0] - a[0], b[1] - a[1], 0.0765, white, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, -0.0425]));
  const mw = mx[1] - mx[0], mh = my[1] - my[0], door = hingedDoor({ run: mc, x0: mx[0], x1: mx[1], y0: my[0], y1: my[1], z: 0.0062, hinge: 'left', over: 0.030, t: 0.005, geo: boxGeo(mw, mh, 0.005, { r: 0.0022 }), material: mat('mirror'), maxAngle: 1.52, hinges: false, id: 'bath.medicineCabinet', label: 'Medicine cabinet', group: 'Bath', pull: false });
  door.pivot.add(meshBox(mw - 0.004, mh - 0.004, 0.0032, lmat('black'), [mw / 2, 0, -0.0017]), meshBox(mw - 0.012, mh - 0.012, 0.0012, white, [mw / 2, 0, -0.0040]), meshBox(0.017, 0.040, 0.0035, white, [mw - 0.026, -0.030, -0.0056], { r: 0.0015 }));
  { const st = new THREE.Mesh(new THREE.CircleGeometry(0.0150, 24).rotateY(Math.PI).scale(0.55, 1, 1), new THREE.MeshStandardMaterial({ name: 'cabinetSticker', color: 0x2b3f66, roughness: 0.4 })); st.position.set(0.0150, 0.036 - mh / 2, -0.0049); st.name = 'cabinetSticker'; door.pivot.add(st); }      // the maker's small blue oval beside the hinge (3075)
  // the door hangs on one white piano hinge over its whole height, small screws along it; four round caps cover the screws in the frame's corners; the catch on the right is a clip of clear plastic (3075)
  { const cy = my[0] + mh / 2, sc = new THREE.CylinderGeometry(0.0021, 0.0024, 0.0008, 10).rotateX(Math.PI / 2), cap = lathe([[0, 0.0016], [0.0044, 0.0014], [0.0056, 0.0007], [0.0058, 0]].reverse(), 18).rotateX(Math.PI / 2);
    mc.add(new THREE.Mesh(mergeAt([[boxGeo(0.0110, mh - 0.016, 0.0010), [mx[0] + 0.0075, cy, 0.0005]], [new THREE.CylinderGeometry(0.0026, 0.0026, mh - 0.016, 12), [mx[0] - 0.0004, cy, 0.0052]], [boxGeo(0.0024, mh - 0.016, 0.0058), [mx[0] + 0.0002, cy, 0.0021]], ...[[mx[0] + 0.0190, my[1] - 0.0150], [mx[1] - 0.0150, my[1] - 0.0150], [mx[1] - 0.0150, my[0] + 0.0125], [mx[0] + 0.0190, my[0] + 0.0125]].map(([x, y]) => [cap, [x, y, 0]])]), white));
    mc.add(new THREE.Mesh(mergeAt([0.06, 0.22, 0.39, 0.56, 0.73, 0.90].map((t) => [sc, [mx[0] + 0.0080, my[0] + mh * t, 0.0013]])), mat('satinNickel')));
    const clip = new THREE.Mesh(mergeAt([[boxGeo(0.0180, 0.0230, 0.0022, { r: 0.0008 }), [mx[1] + 0.0050, my[0] + mh * 0.47, 0.0010]], [boxGeo(0.0085, 0.0310, 0.0120, { r: 0.0030 }), [mx[1] + 0.0170, my[0] + mh * 0.47, 0.0055]]]), acrylic); clip.name = 'medicineClip'; clip.renderOrder = 1; mc.add(clip); }
  { const it = [], clear = [], yb = (i) => lv[i] + 0.0002, X = (f) => ox[0] + (ox[1] - ox[0]) * f, z = -0.040, B = (w, h, d, c, x, y, zz = z, rz = 0, r = 0.003) => it.push(tint(at(boxGeo(w, h, d, { r }), x, y + h / 2, zz, 0, 0, rz), c)), C = (pts, c, x, y, zz = z) => it.push(tint(at(lathe(pts, 22), x, y, zz), c));
    const lying = (pts, c, x, y, zz, rz) => it.push(tint(at(lathe(pts, 20), x, y, zz, 0, 0, rz), c));
    // top: red deodorant, blue box, aqua can with a gold cap, red toothpaste leaning, clear bottle of pink-and-white tablets
    B(0.037, 0.104, 0.020, 0xb3151d, X(0.075), yb(3), z, 0.03, 0.007); B(0.030, 0.030, 0.0006, 0xe8c9a2, X(0.075), yb(3) + 0.045, z + 0.0103);
    B(0.088, 0.033, 0.030, 0x1f3f9c, X(0.285), yb(3)); B(0.050, 0.012, 0.0006, 0xf1f1ee, X(0.30), yb(3) + 0.012, z + 0.0153);
    C([[0.0115, 0], [0.0125, 0.002], [0.0125, 0.078], [0.010, 0.082]], 0x62bfd8, X(0.455), yb(3)); C([[0.0112, 0.080], [0.0112, 0.094], [0.008, 0.103], [0, 0.105]], 0xb58a35, X(0.455), yb(3));
    lying([[0.004, 0], [0.012, 0.004], [0.0135, 0.02], [0.012, 0.115], [0.011, 0.118]], 0xc41d24, X(0.53), yb(3) + 0.0073, z, -0.93); lying([[0.0095, 0.118], [0.0095, 0.138], [0, 0.139]], 0xe7e3e6, X(0.53), yb(3) + 0.0073, z, -0.93);
    clear.push(at(lathe([[0, 0], [0.0165, 0.001], [0.018, 0.004], [0.018, 0.088], [0.014, 0.096]], 22), X(0.905), yb(3), z)); C([[0.0165, 0.092], [0.0165, 0.114], [0.013, 0.118], [0, 0.118]], 0x1d3fb0, X(0.905), yb(3)); for (let i = 0; i < 13; i++) it.push(tint(new THREE.SphereGeometry(0.0062, 8, 6).translate(X(0.905) + 0.0095 * Math.cos(i * 2.4), yb(3) + 0.0070 + i * 0.0040, z + 0.0095 * Math.sin(i * 2.4)), i % 3 ? 0xf0dcd6 : 0xe9a9a6));
    // second: white case, small bottle with a green cap, clear bottle behind, jar on its side, blue-and-white packet, white pill bottle
    B(0.080, 0.026, 0.036, 0xf1f1ed, X(0.135), yb(2), z, 0, 0.012); C([[0.0135, 0], [0.015, 0.002], [0.015, 0.040], [0.008, 0.047]], 0xf4f4f0, X(0.33), yb(2)); C([[0.0088, 0.046], [0.0088, 0.062], [0, 0.063]], 0x57ab3a, X(0.33), yb(2));
    clear.push(at(lathe([[0, 0], [0.013, 0.001], [0.013, 0.062], [0.007, 0.070], [0.007, 0.080], [0, 0.081]], 18), X(0.405), yb(2), z - 0.022));
    lying([[0, -0.030], [0.0135, -0.030], [0.0145, -0.027], [0.0145, 0.012], [0.0128, 0.013], [0.0128, 0.029], [0, 0.030]], 0xf3f3f0, X(0.50), yb(2) + 0.0148, z, 1.48); lying([[0.0147, -0.020], [0.0147, 0.004]], 0x3c4c86, X(0.50), yb(2) + 0.0148, z, 1.48);
    B(0.074, 0.034, 0.012, 0xdfe6e8, X(0.725), yb(2), z, 0, 0.004); B(0.034, 0.026, 0.0008, 0x2f8fd0, X(0.735), yb(2) + 0.005, z + 0.0064);
    C([[0.0155, 0], [0.017, 0.002], [0.017, 0.040], [0.013, 0.045]], 0xf6f6f3, X(0.92), yb(2)); C([[0.0145, 0.044], [0.0145, 0.057], [0, 0.058]], 0xf6f6f3, X(0.92), yb(2)); C([[0.0172, 0.010], [0.0172, 0.034]], 0x31528f, X(0.92), yb(2));
    // third: teal case, toothbrush, clear tube · bottom: white tube, cream tube with a yellow cap
    B(0.040, 0.020, 0.026, 0x2f9c8a, X(0.10), yb(1), z, 0.12, 0.008); lying([[0, -0.085], [0.0042, -0.084], [0.0052, -0.03], [0.0036, 0.03], [0.0032, 0.062]], 0x1f2f57, X(0.46), yb(1) + 0.0050, z + 0.012, 1.60); B(0.024, 0.010, 0.009, 0xdfeaf0, X(0.245), yb(1) + 0.0010, z + 0.012); B(0.045, 0.0055, 0.0055, 0xf0f0ee, X(0.46), yb(1) + 0.0055, z + 0.014);
    clear.push(at(boxGeo(0.12, 0.022, 0.024, { r: 0.008 }), X(0.72), yb(1) + 0.0110, z - 0.012));
    const tubeG = (c, cap, x0, x1, y, rz) => { const L = Math.abs(x1 - x0), s = Math.sign(x1 - x0), sec = (u, w, h) => Array.from({ length: 16 }, (_, i) => { const a = i / 16 * Math.PI * 2; return [u, Math.sin(a) * h, Math.cos(a) * w]; }), g = loft([sec(0, 0.017, 0.0165), sec(L * 0.3, 0.0185, 0.0150), sec(L * 0.7, 0.021, 0.0085), sec(L, 0.0225, 0.0014)], { capStart: true, capEnd: true }); if (s < 0) g.rotateY(Math.PI); it.push(tint(at(g, x0, y + 0.0168, z, 0, 0, rz), c)); it.push(tint(at(new THREE.CylinderGeometry(0.0168, 0.0168, 0.020, 20).rotateZ(Math.PI / 2), x0 - s * 0.010, y + 0.0168 - s * 0.010 * Math.sin(rz), z), cap)); };
    tubeG(0xecebe6, 0xd9d8d2, X(0.09), X(0.47), yb(0), -0.07); tubeG(0xe2cf9a, 0xe3c723, X(0.93), X(0.50), yb(0), 0.07);
    const gm = new THREE.MeshStandardMaterial({ name: 'bathGoods', vertexColors: true, roughness: 0.38 }), cm = new THREE.MeshPhysicalMaterial({ name: 'bathGoodsClear', color: 0xeef4f6, roughness: 0.1, transparent: true, opacity: 0.32, clearcoat: 0.6, depthWrite: false });
    add(join(it), gm, 'bathToiletries', mc); const q = add(join(clear), cm, 'bathToiletriesClear', mc); q.castShadow = false; }

  // ---------------------------------------------------------------- rear wall: white rod with a black towel, curtain track, corner shelf (3073, 3074)
  const xr = M.xL + 0.062, yr = 3.100;
  add(join([new THREE.CylinderGeometry(0.0095, 0.0095, 0.60, 18).rotateX(Math.PI / 2).translate(xr, yr, -0.700), ...[-0.988, -0.412].flatMap((z) => [new THREE.CylinderGeometry(0.017, 0.021, 0.010, 22).rotateZ(-Math.PI / 2).translate(M.xL + 0.005, yr, z), new THREE.CylinderGeometry(0.0085, 0.0085, 0.056, 14).rotateZ(Math.PI / 2).translate(M.xL + 0.036, yr, z), new THREE.SphereGeometry(0.0125, 14, 10).translate(xr, yr, z)])]), white, 'bathTowelRod');
  add(towelGeo(xr, yr), towelMat(), 'bathTowel');
  { // the curtain's rail: a slim white one right in the hollow between wall and ceiling, which it follows; its hooks are pushed together at the far end (3073, 3074)
    const L = 0.62, zc = -0.660, x = M.xL + 0.0190, y = (z) => ceilAt(z) - 0.0215, fall = Math.atan(M.fall), end = zc - L / 2 - 0.006;
    add(mergeAt([[boxGeo(0.0150, 0.0130, L / Math.cos(fall), { r: 0.0025, tile: 1 }), [x, y(zc), zc], [-fall, 0, Math.PI / 4]], [boxGeo(0.026, 0.022, 0.013, { r: 0.003, tile: 1 }), [x + 0.004, y(end) - 0.004, end]]]), white, 'bathCurtainTrack');
    const rg = [], hook = (i) => end + 0.022 + i * 0.0088; for (let i = 0; i < 9; i++) rg.push(new THREE.TorusGeometry(0.0085, 0.0011, 5, 14).rotateY(0.25).translate(x + 0.0070, y(hook(i)) - 0.0133, hook(i))); add(join(rg), mat('satinNickel'), 'bathCurtainGlides'); }
  { // toilet paper holder on the rear corner's chamfer (3073, 3074): a white plastic hood, screwed to the wall along its top edge, arches out over
    // the roll so the shower can't soak it; a lip along its foot. Click lifts the hood
    const s = new THREE.Group(); s.position.set(M.xL + M.chL / 2 - 0.0004, 2.574, M.zB + M.chL / 2 - 0.0004); s.rotation.y = Math.PI / 4; root.add(s);
    const w = 0.142, H = 0.176, D = 0.118, th = 0.0024, TY = 0.158, V2 = (z, y) => new THREE.Vector2(z, y);
    const arc = (o) => Array.from({ length: 27 }, (_, i) => { const t = i / 26 * Math.PI / 2; return V2(0.003 + (D - o) * Math.sin(t) ** 0.94, 0.004 + (TY - 0.004 - o) * Math.cos(t) ** 0.94); });
    const band = new THREE.Shape([V2(0.0002, H), V2(0.0002, TY - 0.012), ...arc(th).map((q) => (q.x < 0.004 ? V2(0.0002 + th, q.y - 0.002) : q)), ...arc(0).reverse(), V2(th + 0.0006, TY + 0.004), V2(th, H)]);
    const eb = (sh, d) => new THREE.ExtrudeGeometry(sh, { depth: d - 0.0012, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelOffset: -0.0006, bevelSegments: 2, curveSegments: 4 }).rotateY(-Math.PI / 2);
    const cheek = new THREE.Shape([V2(0.0002, TY - 0.004), V2(0.0002, 0.020), V2(0.012, 0.008), V2(D - 0.002, 0.004), ...arc(0.0012).reverse()]);
    const hood = new THREE.Group(); hood.name = 'tpHood'; hood.position.set(0, TY + 0.004, 0.002); s.add(hood);
    const hg = mergeAt([[eb(band, w), [w / 2 - 0.0006, -TY - 0.004, -0.002]], [eb(cheek, th), [-w / 2 + th - 0.0006, -TY - 0.004, -0.002]], [eb(cheek, th), [w / 2 - 0.0006, -TY - 0.004, -0.002]], [boxGeo(w + 0.0010, 0.0100, 0.0040, { r: 0.0012 }), [0, 0.0072 - TY, D - 0.0010]]]);      // with a lip along its lower edge
    const hm = white.clone(); hm.side = THREE.DoubleSide; const cover = add(hg, hm, 'bathPaperHood', hood);
    for (const k of [-1, 1]) { const sc = add(new THREE.SphereGeometry(0.0042, 16, 8).scale(1, 1, 0.45).translate(k * (w / 2 - 0.014), H - 0.0085, th + 0.0006), mat('stainlessDark'), 'bathPaperScrew', s); sc.userData.static = true; }
    // roll on its spindle between two bracket arms
    const ry = 0.060, rz = 0.057, R = 0.0465, L = 0.104;
    add(mergeAt([[boxGeo(w - 0.012, 0.060, 0.003, { r: 0.001 }), [0, ry + 0.02, 0.0018]], ...[-1, 1].map((k) => [boxGeo(0.003, 0.022, rz + 0.006, { r: 0.001 }), [k * (L / 2 + 0.007), ry, (rz + 0.006) / 2]]), [new THREE.CylinderGeometry(0.0085, 0.0085, L + 0.014, 20).rotateZ(Math.PI / 2), [0, ry, rz]]]), white, 'bathPaperBracket', s).userData.static = true;
    const paper = new THREE.MeshStandardMaterial({ name: 'toiletPaper', color: 0xf4f2ee, roughness: 1, side: THREE.DoubleSide });
    const ro = ry - 0.0118;      // it hangs with its tube on the spindle
    const roll = add(new THREE.LatheGeometry([V2(0.0205, -L / 2), V2(R - 0.002, -L / 2), V2(R, -L / 2 + 0.0015), V2(R, L / 2 - 0.0015), V2(R - 0.002, L / 2), V2(0.0205, L / 2)], 56).rotateZ(-Math.PI / 2).translate(0, ro, rz), paper, 'bathPaperRoll', s);
    add(new THREE.CylinderGeometry(0.0205, 0.0205, L, 32, 1, true).rotateZ(Math.PI / 2).translate(0, ro, rz), new THREE.MeshStandardMaterial({ name: 'cardboardTube', color: 0x9c8266, roughness: 1, side: THREE.DoubleSide }), 'bathPaperTube', s).userData.static = true;
    // the loose sheet: off the front of the roll. Its end stays behind the hood: 3073 and 3074 show none below it
    const NX = 6, NY = 8, len = 0.040, sg = new THREE.PlaneGeometry(L - 0.002, len, NX, NY), sp = sg.attributes.position;
    for (let i = 0; i < sp.count; i++) { const x = sp.getX(i), d = len / 2 - sp.getY(i), k = d / len; sp.setXYZ(i, x + 0.004 * k * k, ro - d + 0.004 + (k > 0.98 ? 0.0012 * Math.sin(x * 900) : 0), rz + R + 0.0008 - 0.010 * k * k + 0.0030 * k * Math.sin(x * 46 + k * 3)); } sg.computeVertexNormals();
    const sheet = add(sg, paper, 'bathPaperSheet', s);
    const lift = new Actuator({ duration: 0.6, ease: ease.inOut, apply: (t) => { hood.rotation.x = -t * 1.25; } });
    registerInteractable([cover, roll, sheet], { id: 'bath.paper', label: 'Toilet paper (under its splash hood)', group: 'Bath', action: () => lift.toggle(), state: () => (lift.target > 0.5 ? 'Hood lifted' : 'Covered'), verb: () => (lift.target > 0.5 ? 'Lower hood' : 'Lift hood') }); }

  // ---------------------------------------------------------------- shower drain: chrome ring, perforated strainer (3074, 3094)
  const D = V(-1.038, M.pan, -0.392);
  const drain = add(at(lathe([[0.029, 0.0010], [0.031, 0.0030], [0.037, 0.0042], [0.041, 0.0030], [0.0425, 0.0]].reverse(), 40), D.x, D.y + 0.0006, D.z), chrome, 'bathDrain');
  { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#6f8a96'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#0c1115'; for (const [r, k] of [[0, 1], [17, 6], [33, 12], [49, 17]]) for (let i = 0; i < k; i++) { const a = i / k * Math.PI * 2; g.beginPath(); g.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 6.2, 0, 7); g.fill(); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; add(new THREE.CircleGeometry(0.0300, 36).rotateX(-Math.PI / 2).translate(D.x, D.y + 0.0018, D.z), new THREE.MeshStandardMaterial({ name: 'drainStrainer', map: t, metalness: 0.4, roughness: 0.4 }), 'bathDrainStrainer').castShadow = false; }

  return { faucet: { group: fau, body: fb, knobs, tip: spoutTip }, shower: { targets: [showerBody, dark], face: headP.clone().addScaledVector(n, 0.013), dir: n }, drain };
}

/** Terry towel folded over the rod: longer front layer with soft vertical folds, a shorter layer behind it. Its hem lies nearer to the wall: there the open lid of the toilet leans against it (3074). */
function towelGeo(xr, yr) {
  const z0 = -0.465, z1 = -0.945, NU = 44, path = [], back = 0.44, front = 0.80;
  for (let i = 0; i <= 14; i++) path.push([-1, back * (1 - i / 14)]); for (let i = 1; i < 10; i++) path.push([0, i / 10]); for (let i = 0; i <= 34; i++) path.push([1, front * i / 34]);
  const pos = [], uv = [], idx = [];
  path.forEach(([side, s]) => { for (let u = 0; u <= NU; u++) {
    const f = u / NU, sag = side ? Math.min(1, s / 0.5) : 0, w = 1 + 0.02 * sag, z = z0 + (z1 - z0) * (0.5 + (f - 0.5) * w) - (side > 0 ? 0.035 * s : 0) - 0.006 * Math.sin(f * 9) * sag, fold = 0.0075 * sag * (Math.sin(f * 15.5 + 0.6) + 0.55 * Math.sin(f * 27 + 2 + s * 2)), r = side ? 0.0101 + 0.0064 * (1 - Math.max(0, 1 - s / 0.10) ** 2) : 0.0101;      // it lies on the rod and only falls away from it further down
    let x, y; if (side < 0) { x = xr - r + fold * 0.4; y = yr - s; } else if (!side) { const a = Math.PI * (1 - s); x = xr + Math.cos(a) * r; y = yr + Math.sin(a) * r; } else { x = xr + r + 0.004 * sag + fold + 0.010 * sag * Math.sin(f * Math.PI) - 0.030 * THREE.MathUtils.smoothstep(s, 0.52, front); y = yr - s - 0.022 * f * sag + 0.004 * Math.sin(f * 11) * sag; }
    pos.push(x, y, z); uv.push(f, side > 0 ? 1 - s / front : 1.0 + (side < 0 ? s : 0) * 0.02); } });
  for (let j = 0; j < path.length - 1; j++) for (let u = 0; u < NU; u++) { const a = j * (NU + 1) + u, b = a + NU + 1; idx.push(a, a + 1, b, b, a + 1, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Black towel with a big faded white-and-red ornament (a made-up pattern, no lettering). */
function towelMat() {
  const W = 512, H = 896, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = '#17171b'; g.fillRect(0, 0, W, H);
  let sd = 5; const rnd = () => { sd = (sd * 16807) % 2147483647; return sd / 2147483647; };
  g.fillStyle = '#6d1017'; for (let i = 0; i < 46; i++) { g.globalAlpha = 0.55 + rnd() * 0.4; g.beginPath(); g.ellipse(120 + rnd() * 270, 70 + rnd() * 105, 14 + rnd() * 34, 8 + rnd() * 22, rnd() * 3, 0, 7); g.fill(); } g.globalAlpha = 1;
  const cream = '#c9c5ba'; g.fillStyle = g.strokeStyle = cream; g.lineCap = 'round'; g.lineJoin = 'round';
  // heavy pointed strokes tied into a meander, like a woodcut border
  const bar = (x0, x1, y, h) => { g.beginPath(); g.moveTo(x0, y); g.lineTo(x0 + 24, y - h); g.lineTo(x0 + 52, y - h * 0.62); g.lineTo(x1 - 52, y - h * 0.62); g.lineTo(x1 - 22, y - h); g.lineTo(x1, y); g.lineTo(x1 - 24, y + h); g.lineTo(x1 - 54, y + h * 0.62); g.lineTo(x0 + 54, y + h * 0.62); g.lineTo(x0 + 26, y + h); g.closePath(); g.fill(); };
  const Y = [128, 206, 284, 372, 450, 528, 622], X0 = [92, 70, 84, 96, 62, 88, 58], X1 = [372, 384, 366, 380, 372, 386, 360];
  Y.forEach((y, i) => bar(X0[i], X1[i], y, 33 - i * 0.8)); [[0, 1], [1, 0], [3, 1], [4, 0], [5, 1]].forEach(([i, r]) => { const x = r ? X1[i] - 74 : X0[i] + 42; g.beginPath(); g.moveTo(x, Y[i]); g.quadraticCurveTo(x + (r ? 26 : -22), (Y[i] + Y[i + 1]) / 2, x, Y[i + 1]); g.lineTo(x + 34, Y[i + 1]); g.quadraticCurveTo(x + (r ? 58 : 14), (Y[i] + Y[i + 1]) / 2, x + 34, Y[i]); g.closePath(); g.fill(); });
  g.beginPath(); g.moveTo(52, 742); g.bezierCurveTo(150, 700, 250, 792, 366, 716); g.bezierCurveTo(424, 676, 424, 612, 376, 598); g.bezierCurveTo(446, 604, 458, 700, 392, 748); g.bezierCurveTo(270, 826, 160, 740, 52, 742); g.closePath(); g.fill();
  // fine vine down one side
  g.lineWidth = 5; for (let i = 0; i < 9; i++) { const y = 150 + i * 48, s = i % 2 ? 1 : -1; g.beginPath(); g.arc(436, y, 17, s > 0 ? -1.4 : 1.7, s > 0 ? 2.6 : 5.9); g.stroke(); g.beginPath(); g.arc(436 + s * 9, y + 22, 7, 0, 5); g.stroke(); }
  // scratches through the print
  g.strokeStyle = '#17171b'; g.lineWidth = 2; for (let i = 0; i < 60; i++) { const x = 70 + rnd() * 300, y = 120 + rnd() * 640; g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 20, y - 16 * rnd(), x + 34, y + 20 * rnd(), x + 60 * rnd() + 20, y + (rnd() - 0.5) * 30); g.stroke(); }
  g.fillStyle = '#26262b'; g.fillRect(0, H - 34, W, 4); g.fillRect(0, H - 16, W, 3);
  const im = g.getImageData(0, 0, W, H); for (let i = 0; i < im.data.length; i += 4) { const k = (rnd() - 0.5) * 15; im.data[i] += k; im.data[i + 1] += k; im.data[i + 2] += k; } g.putImageData(im, 0, 0);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return new THREE.MeshStandardMaterial({ name: 'bathTowel', map: t, roughness: 1, side: THREE.DoubleSide });
}
