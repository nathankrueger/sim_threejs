// The entry door's latch. Outside (5813, 5911, measured in both): ONE chrome housing, 90 × 117 mm, bowed top and bottom,
// with a black finger pocket, a vertical pull paddle carrying a key cylinder, and a second key cylinder at the
// lower right. No separate deadbolt. Inside (3125–3127): a galvanised plate with a pressed step, a chrome
// pull paddle over the strike slot, and the red lock lever.
import * as THREE from 'three';
import { TM } from '../../truck/mats.js';
import { mat } from '../../core/materials.js';
import { roundedRectShape } from '../../core/geom.js';

/** Rounded rectangle whose top and bottom edges bow outward by `bow`. */
function bowed(w, h, r, bow) {
  const s = new THREE.Shape(), X = w / 2, Y = h / 2 - bow;
  s.moveTo(-X, -Y + r); s.lineTo(-X, Y - r); s.quadraticCurveTo(-X, Y, -X + r, Y + bow * 0.35);
  s.quadraticCurveTo(0, Y + bow * 1.65, X - r, Y + bow * 0.35); s.quadraticCurveTo(X, Y, X, Y - r);
  s.lineTo(X, -Y + r); s.quadraticCurveTo(X, -Y, X - r, -Y - bow * 0.35);
  s.quadraticCurveTo(0, -Y - bow * 1.65, -X + r, -Y - bow * 0.35); s.quadraticCurveTo(-X, -Y, -X, -Y + r);
  return s;
}
const ext = (shape, depth, b = 0, seg = 3) => new THREE.ExtrudeGeometry(shape, b ? { depth: depth - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: seg, curveSegments: 12 } : { depth, bevelEnabled: false, curveSegments: 12 }).translate(0, 0, b);

function keyCylinder(r, chrome, dark) {
  const g = new THREE.Group();                          // turns with the key
  const plug = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.0022], [r * 0.72, 0.0022], [r * 0.78, 0.0012], [r * 0.84, 0.0012], [r * 0.9, 0.0030], [r, 0.0022], [r, -0.004]].map(([a, b]) => new THREE.Vector2(a, b)).reverse(), 32), chrome);
  plug.rotation.x = Math.PI / 2; g.add(plug);
  const slot = new THREE.Mesh(new THREE.BoxGeometry(0.0018, r * 1.05, 0.0008), dark); slot.position.z = 0.0024; g.add(slot);
  return { g, meshes: [plug, slot] };
}

/** Outside housing; local origin = housing centre on the door skin, +Z outward, +X toward the hinges. */
export function outerLatch() {
  const g = new THREE.Group(); g.name = 'entryLatch';
  const chrome = TM.chrome(), dark = mat('plasticBlack'), D = 0.019;          // neutral brightwork: plain chrome turned brassy among the trees
  const shell = bowed(0.0900, 0.117, 0.013, 0.0055);
  shell.holes.push(roundedRectShape(0.0600, 0.0870, 0.0045, { path: true, cx: -0.0022, cy: -0.0015 }));
  const body = new THREE.Mesh(ext(shell, D, 0.0055, 5), chrome); body.castShadow = body.receiveShadow = true; g.add(body);
  const floor = new THREE.Mesh(ext(roundedRectShape(0.0640, 0.0910, 0.005, { cx: -0.0022, cy: -0.0015 }), 0.0035), dark); g.add(floor);      // black: the hollow shows dark beside the paddle on both sides (5911)
  // gasket line between the housing and the door skin
  const gasket = new THREE.Mesh(ext(bowed(0.0921, 0.119, 0.0135, 0.0055), 0.0012), dark); g.add(gasket);
  // paddle: hinged along its left edge, pulled from the pocket on its right
  const paddle = new THREE.Group(); paddle.position.set(-0.0285, 0.0004, 0.0105); g.add(paddle);
  const pad = new THREE.Mesh(ext(roundedRectShape(0.0315, 0.0780, 0.0030, { cx: 0.0205, cy: -0.0010 }), 0.0070, 0.0014), chrome); pad.castShadow = true; paddle.add(pad);
  const lip = new THREE.Mesh(ext(roundedRectShape(0.0440, 0.0032, 0.0012, { cx: 0.0184, cy: -0.0415 }), 0.0085, 0.0008), chrome); paddle.add(lip);
  const k1 = keyCylinder(0.0092, chrome, dark); k1.g.position.set(0.0160, 0.0265, 0.0072); paddle.add(k1.g);
  // second cylinder stands in the pocket's lower right corner
  const boss = new THREE.Mesh(new THREE.CylinderGeometry(0.0112, 0.0118, 0.0150, 32).rotateX(Math.PI / 2), chrome); boss.position.set(0.0194, -0.0316, 0.0085); g.add(boss);
  const k2 = keyCylinder(0.0098, chrome, dark); k2.g.position.set(0.0194, -0.0316, 0.0162); g.add(k2.g);
  return { g, paddle, plugs: [k1.g, k2.g], pullMeshes: [body, floor, gasket, pad, lip], keyMeshes: [boss, ...k1.meshes, ...k2.meshes] };
}

let zinc = null;
/** Hot-dip zinc: bright, with the crystals showing as small flat patches that lean a little this way and that (3123, 3126). One tile = 6 cm. */
function zincMat() {
  if (zinc) return zinc; const N = 256, M = 52, d = new Uint8Array(N * N * 4), c = new Uint8Array(N * N * 4); let q = 11; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, P = Array.from({ length: M * M }, (_, i) => ({ x: ((i % M) + rnd()) / M * N, y: (Math.floor(i / M) + rnd()) / M * N, a: (rnd() - 0.5) * 0.16, b: (rnd() - 0.5) * 0.16, l: 232 + rnd() * 20 }));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const gx = Math.floor(i / N * M), gy = Math.floor(j / N * M); let best = 1e9, B = null; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const p = P[((gy + v + M) % M) * M + (gx + u + M) % M], dx = Math.abs(p.x - i), dy = Math.abs(p.y - j), e = Math.min(dx, N - dx) ** 2 + Math.min(dy, N - dy) ** 2; if (e < best) { best = e; B = p; } } const k = (j * N + i) * 4, l = 1 / Math.hypot(B.a, B.b, 1); d.set([127.5 + 127.5 * B.a * l, 127.5 + 127.5 * B.b * l, 127.5 + 127.5 * l, 255], k); c.set([B.l, B.l, B.l * 0.985, 255], k); }
  const tex = (D, srgb) => { const t = new THREE.DataTexture(D, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t; };
  return (zinc = new THREE.MeshStandardMaterial({ name: 'zincPlate', color: 0xf4f4f0, map: tex(c, true), normalMap: tex(d), metalness: 0.70, roughness: 0.28 }));
}

/** Inside plate; local origin = plate centre on the door's inner face, +Z into the camper, +X toward the hinges' far side (the latch edge). */
export function innerLatch() {
  const g = new THREE.Group(); g.name = 'entryLatchInside';
  const chrome = mat('chrome'), dark = mat('plasticBlack'), steel = mat('stainlessDark');
  // one pressed sheet with rounded corners: the flange toward the middle of the door stands a step higher and reaches a little lower, a soft S-bend between them
  const W = 0.1240, R = 0.0130, top = 0.0560, foot = (x) => -0.0540 - 0.0030 * (1 - THREE.MathUtils.smoothstep(x, -0.034, -0.018)), hgt = (x) => 0.0024 + 0.0072 * (1 - THREE.MathUtils.smoothstep(x, -0.0350, -0.0230)), xs = [];
  for (let k = 0; k <= 7; k++) xs.push(-W / 2 + R * (1 - Math.cos(k / 7 * Math.PI / 2))); for (let k = 0; k <= 10; k++) xs.push(-0.0360 + 0.0140 * k / 10); xs.push(0.010); for (let k = 7; k >= 0; k--) xs.push(W / 2 - R * (1 - Math.cos(k / 7 * Math.PI / 2)));
  const pos = [], uv = [], idx = [], cut = (x) => { const e = Math.max(0, Math.abs(x) - (W / 2 - R)); return R - Math.sqrt(Math.max(0, R * R - e * e)); };
  xs.forEach((x, k) => { const z = hgt(x), a = foot(x) + cut(x), b = top - cut(x); for (const [y, zz] of [[a, 0], [a, z - 0.0008], [a + 0.0009, z], [b - 0.0009, z], [b, z - 0.0008], [b, 0]]) { pos.push(x, y, zz); uv.push(x / 0.06, y / 0.06); } if (k) for (let m = 0; m < 5; m++) { const p = (k - 1) * 6 + m, q = k * 6 + m; idx.push(p, q, p + 1, q, q + 1, p + 1); } });
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.setIndex(idx); geo.computeVertexNormals();
  const base = new THREE.Mesh(geo, zincMat()); base.castShadow = base.receiveShadow = true; g.add(base);
  const screw = (x, y, z = 0.0024) => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.4), mat('trimAluminum')); s.position.set(x, y, z); g.add(s);
    for (const a of [0.4, 0.4 + Math.PI / 2]) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.0040, 0.0007, 0.0005), dark); c.position.set(x, y, z + 0.0014); c.rotation.z = a; g.add(c); } };
  screw(-0.0095, 0.0390); screw(0.0475, 0.0390); screw(-0.0130, -0.0110); screw(0.0420, -0.0390); screw(-0.0490, 0.0450, 0.0096); screw(-0.0490, -0.0460, 0.0096);
  // strike slot at the latch edge, a pale printed label standing in it (the lock's code: not copied)
  const slot = new THREE.Mesh(new THREE.PlaneGeometry(0.0150, 0.0520), dark); slot.position.set(0.0455, 0.0005, 0.0027); g.add(slot);
  const tag = new THREE.Mesh(new THREE.PlaneGeometry(0.0072, 0.0310), new THREE.MeshStandardMaterial({ color: 0xe9e4c8, roughness: 0.7 })); tag.position.set(0.0470, 0.0005, 0.0030); g.add(tag);
  for (let k = 0; k < 6; k++) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.0030, 0.0018), dark); p.position.set(0.0470, 0.0110 - k * 0.0042, 0.0033); g.add(p); }
  // paddle hinged at the slot side; its free edge faces the middle of the door
  const paddle = new THREE.Group(); paddle.position.set(0.0390, -0.0035, 0.0060); g.add(paddle);
  const pad = new THREE.Mesh(ext(roundedRectShape(0.0300, 0.0620, 0.0028, { cx: -0.0150 }), 0.0050, 0.0012), steel); pad.castShadow = true; paddle.add(pad); { const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0026, 0.0540, 10), steel); pin.position.z = -0.0012; paddle.add(pin); }      // the pin it turns on
  const dot = new THREE.Mesh(new THREE.TorusGeometry(0.0040, 0.0006, 6, 24), chrome); dot.position.set(-0.0175, -0.0005, 0.0050); paddle.add(dot);
  // red lever, pointing down and away from the latch edge when unlocked
  const lock = new THREE.Group(); lock.position.set(-0.0070, -0.0330, 0.0030); g.add(lock);
  const red = new THREE.MeshStandardMaterial({ color: 0xd3161c, roughness: 0.38 });
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.0070, 0.0076, 0.0080, 24).rotateX(Math.PI / 2), red); hub.position.z = 0.0040; lock.add(hub);
  const s = new THREE.Shape(); s.moveTo(-0.0046, 0); s.lineTo(-0.0060, -0.0270); s.quadraticCurveTo(0, -0.0340, 0.0060, -0.0270); s.lineTo(0.0046, 0); s.closePath();
  const lever = new THREE.Mesh(ext(s, 0.0062, 0.0012), red); lever.position.z = 0.0030; lever.castShadow = true; lock.add(lever);
  return { g, paddle, lock, plateMeshes: [base], pullMeshes: [pad, dot, slot, tag], lockMeshes: [hub, lever] };
}

/** Screen-door lever latch in its quarter-round housing on the lower rail (3123, 3124). Faces +Z (into the camper). */
const LW = 0.104, LH = 0.070;                              // right edge against the stile, bottom on the rail
/** outline of the latch's surround, i metres inside its edge (below zero: outside). The slider's cut-out is drawn with the same curve, so the two fit. */
const latchOutline = (i = 0) => { const s = new THREE.Shape(); s.moveTo(-LW + i, i); s.lineTo(-i, i); s.lineTo(-i, LH - i); s.lineTo(-0.040, LH - i); s.bezierCurveTo(-0.072, LH - i, -LW + i + 0.004, LH * 0.62, -LW + i, i); return s; };
/** the curved edge as points [away from the stile, up], e metres outside the surround, from the stile down to the rail */
export const latchCurve = (e, n = 28) => { const h = LH + e, w = LW + e, P = [[0, h], [0.040, h]], b = [[0.040, h], [0.072, h], [w - 0.004, LH * 0.62], [w, -e]]; for (let k = 1; k <= n; k++) { const t = k / n, u = 1 - t, c = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t]; P.push([0, 1].map((a) => b.reduce((q, v, m) => q + v[a] * c[m], 0))); } return P; };
export function screenLatch(m) {
  const g = new THREE.Group(); g.name = 'screenLatch';
  const outline = latchOutline;
  { const lip = new THREE.Mesh(new THREE.ExtrudeGeometry(latchOutline(-0.007), { depth: 0.0014, bevelEnabled: false, curveSegments: 16 }), m); lip.position.z = -0.0115; lip.userData.noPick = true; g.add(lip); }      // a lip behind the slider's edge: no daylight along the curve
  // the housing reaches back past the slider's groove
  const back = new THREE.Mesh(ext(outline(0), 0.0210, 0.0020), m); back.position.z = -0.0110; back.castShadow = true; g.add(back);
  const rim = outline(0.0015); rim.holes.push(new THREE.Path(outline(0.0075).getPoints(12))); const rimM = new THREE.Mesh(ext(rim, 0.0045), m); rimM.position.z = 0.0098; g.add(rimM);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.0135, 0.0150, 0.0100, 28).rotateX(Math.PI / 2), m); hub.position.set(-0.0230, 0.0350, 0.0145); g.add(hub);
  const lever = new THREE.Group(); lever.position.set(-0.0230, 0.0350, 0.0170); g.add(lever);
  const s = new THREE.Shape(); s.moveTo(0.009, -0.008); s.absarc(0, 0, 0.0120, -0.8, Math.PI * 0.62, false); s.bezierCurveTo(-0.024, 0.0090, -0.040, -0.0020, -0.0640, -0.0190); s.bezierCurveTo(-0.0660, -0.0250, -0.0620, -0.0270, -0.0560, -0.0250); s.bezierCurveTo(-0.034, -0.0140, -0.020, -0.0100, 0.009, -0.008);
  const lv = new THREE.Mesh(ext(s, 0.0090, 0.0022), m); lv.castShadow = true; lever.add(lv);
  return { g, lever, meshes: [back, rimM, hub, lv] };
}
