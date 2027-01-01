// Outdoor shower on the driver's side: one rounded bead as frame, a lid like a low pyramid whose four slopes start right at its edge and meet in soft valleys, SHOWER raised in
// its middle, a finger groove from the upper edge down to the lock, a flap across the lower edge that covers the hinge (3060, 8489, 5683).
import * as THREE from 'three';
import { OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, lathe, tube, roundedRectShape } from '../../core/geom.js';
import { Actuator, ease, near } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { noiseLoop, playSfx } from '../../core/audio.js';
import { sys, requestWater, stopWater, waterTempF } from '../../core/systems.js';
import { labelPlane } from './util.js';
import { clipCell } from './contour.js';
import { buildHatch } from './hatch.js';
import { ringSweep, sealantRing, joined, lockSteel, pressedText } from './hatch-parts.js';
import { skinMat, skinOf, toned, satin, creaseV, bandV } from './hatch-skin.js';
import { markDynamic } from './merge.js';
import { turned } from './driver-fittings.js';
import { toCreasedNormals } from '../../core/geomfast.js';

const BEAD = 0.0160, EDGE = 0.0085, RISE = 0.0150;                      // width of the frame, height of the lid at its edge, and from there to its middle

/** The lid's face with the groove let into it; x to the right, y up, z out of the wall. */
function lidGeometry(W, h) {
  const iw = 0.0465, ih = 0.0275, k = 0.10, smin = (a, b) => { const t = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - t * t * k / 4; };      // the flat field in the middle; how softly the planes meet
  const f = (x, y) => EDGE + RISE * smin(smin((W / 2 - Math.abs(x)) / (W / 2 - iw), (h / 2 - Math.abs(y)) / (h / 2 - ih)), 1), nrm = (x, y) => { const e = 5e-4, a = (f(x - e, y) - f(x + e, y)) / (2 * e), b = (f(x, y - e) - f(x, y + e)) / (2 * e), l = Math.hypot(a, b, 1); return [a / l, b / l, 1 / l]; };
  const yl = h / 2 - 0.0560, g = []; for (const [x, y] of [[-0.0190, h / 2], [-0.0158, yl + 0.010]]) g.push([x, y]); for (let i = 0; i <= 12; i++) { const a = Math.PI + i / 12 * Math.PI; g.push([Math.cos(a) * 0.0152, yl + Math.sin(a) * 0.0152]); } g.push([0.0158, yl + 0.010], [0.0190, h / 2]);      // the groove's edge, from upper left round its foot to upper right
  const pos = [], nor = [], uv = [], tri = (P, N, v = 0.05) => P.forEach((p, i) => { pos.push(...p); nor.push(...(Array.isArray(N[0]) ? N[i] : N)); uv.push(0.5, Array.isArray(v) ? v[i] : v); });
  const rim = roundedRectShape(W, h, 0.030).getPoints(9).map((p) => [p.x, p.y]).filter((p, i, a) => i === 0 || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 1e-5); if (Math.hypot(rim[0][0] - rim.at(-1)[0], rim[0][1] - rim.at(-1)[1]) < 1e-5) rim.pop();
  // the outline runs counter-clockwise; along the upper edge it dips round the groove
  const up = rim.findIndex((p, i) => { const q = rim[(i + 1) % rim.length]; return Math.abs(p[1] - h / 2) < 1e-6 && Math.abs(q[1] - h / 2) < 1e-6 && p[0] > 0 && q[0] < 0; }), line = [...rim.slice(0, up + 1), ...[...g].reverse(), ...rim.slice(up + 1)].map((p) => new THREE.Vector2(...p)), cell = 0.0125;
  for (const t of THREE.ShapeUtils.triangulateShape(line, [])) { const T = t.map((i) => [line[i].x, line[i].y]), xs = T.map((p) => p[0]), ys = T.map((p) => p[1]);
    for (let i = Math.floor(Math.min(...xs) / cell); i * cell < Math.max(...xs); i++) for (let j = Math.floor(Math.min(...ys) / cell); j * cell < Math.max(...ys); j++) { const q = clipCell(T, i * cell, (i + 1) * cell, j * cell, (j + 1) * cell); for (let n = 1; n < q.length - 1; n++) { const P = [q[0], q[n], q[n + 1]]; if (Math.abs((P[1][0] - P[0][0]) * (P[2][1] - P[0][1]) - (P[2][0] - P[0][0]) * (P[1][1] - P[0][1])) > 1e-9) tri(P.map(([x, y]) => [x, y, f(x, y)]), P.map(([x, y]) => nrm(x, y))); } } }
  // walls and floor of the groove: the floor stays at the height of the lid's edge
  const fl = EDGE - 0.0006, inn = g.map(([x, y], i) => { const a = g[Math.max(0, i - 1)], b = g[Math.min(g.length - 1, i + 1)], tx = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tx, ty), d = 0.0026; return [x - ty / l * d, y + tx / l * d]; });
  for (let i = 0; i + 1 < g.length; i++) { const A = [...g[i], f(...g[i])], B = [...g[i + 1], f(...g[i + 1])], C = [...inn[i], fl], D = [...inn[i + 1], fl], n = (a, b) => { const x = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(x, y) || 1; return [x / l * 0.80, y / l * 0.80, 0.60]; }, na = n(g[i], inn[i]), nb = n(g[i + 1], inn[i + 1]); tri([A, B, C], [na, nb, na]); tri([B, D, C], [nb, nb, na]); }
  { const c = [0, yl + 0.004, fl]; for (let i = 0; i + 1 < inn.length; i++) tri([c, [...inn[i], fl], [...inn[i + 1], fl]], [0, 0, 1]); tri([c, [...inn.at(-1), fl], [...inn[0], fl]], [0, 0, 1]); }
  const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return { G, lock: yl, floor: fl };
}

const std = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
export function exteriorShower(app, group) {
  const white = mat('hatchPlastic'), cool = skinOf(0xecedf1), LEN = 0.238, add = (to, g, m, name) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; if (name) o.name = name; to.add(o); return o; };
  const S = OPENINGS.compartments.shower, w0 = S.x[1] - S.x[0], h0 = S.y[1] - S.y[0];
  const H = buildHatch(app, group, S, { id: 'shower', label: 'Outdoor shower hatch', hinge: 'bottom', depth: 0.062, r: 0.032, cutDepth: 0.066, openAngle: 2.2, lining: 0xe9e8e2,      // shallow: the bath wall is right behind it
    own: { cut: [w0 + 0.002, h0 + 0.002, 0.033], pivot: [0, -h0 / 2 - BEAD * 0.52, 0.0045], build: ({ root, door, back }) => {
      add(root, satin(ringSweep(w0, h0, 0.032, [[-0.0032, EDGE - 0.0036, bandV(0)], [0, EDGE - 0.0036, bandV(0)], [0, EDGE - 0.0036, creaseV(1)], [0, 0.0060, creaseV(1)], [0.0006, 0.0092, creaseV(0.4)], [0.0030, 0.0112, creaseV(0)], [0.0030, 0.0112], [0.0065, 0.0122], [0.0100, 0.0112], [0.0135, 0.0078], [BEAD, 0.0020], [BEAD, -0.001]], 9, 0.8)), skinMat(), 'showerFrame');      // as satin as the lid (3060); a ledge behind the slit round the lid: without it the dark box looked through, in dashes
      root.add(sealantRing(w0 + 2 * BEAD, h0 + 2 * BEAD, 0.032 + BEAD, { seed: 9, band: 0.0050, high: 0.0021 }));
      const W = w0 - 0.0030, h = h0 - 0.0030, L = lidGeometry(W, h), lid = add(door, satin(joined([L.G, ringSweep(W, h, 0.030, [[0, EDGE, creaseV(0.3)], [0.0002, EDGE - 0.0012, creaseV(1)], [0.0002, -0.010, creaseV(1)]], 9)])), cool, 'showerLid');
      const fp = [[0.0035, EDGE + 0.0002]]; for (let i = 0; i <= 10; i++) { const a = Math.PI * (0.42 + i / 10 * 0.78); fp.push([-BEAD * 0.52 + Math.cos(a) * 0.0094, 0.0045 + Math.sin(a) * 0.0094]); } fp.push([0.0035, -0.0030]);      // from the lid's edge over the bead and round the pin
      const flap = add(door, satin(toned(toCreasedNormals(new THREE.ExtrudeGeometry(new THREE.Shape(fp.map(([a, b]) => new THREE.Vector2(a, b))), { depth: LEN - 0.002, bevelEnabled: true, bevelThickness: 0.001, bevelSize: 0.0006, bevelOffset: -0.0006, bevelSegments: 1 }).applyMatrix4(new THREE.Matrix4().set(0, 0, 1, -LEN / 2 + 0.001, 1, 0, 0, -h0 / 2, 0, 1, 0, 0, 0, 0, 0, 1)), 0.6))), cool, 'showerFlap');
      const lock = add(door, joined([[[0.0122, -0.0010], [0.0122, 0.0036], [0.0112, 0.0050], [0.0090, 0.0054], [0.0084, 0.0040], [0, 0.0040]]].map((p) => new THREE.LatheGeometry(p.map((q) => new THREE.Vector2(...q)), 26).rotateX(Math.PI / 2).translate(0, L.lock, L.floor))), lockSteel()), slot = add(door, new THREE.BoxGeometry(0.0016, 0.0092, 0.0006).translate(0, L.lock, L.floor + 0.0042), mat('plasticBlack'));
      const txt = pressedText('SHOWER', 0.0815, 0.0130); txt.position.set(0, -0.0010, EDGE + RISE + 0.0003); door.add(txt);
      const bk = add(back, new THREE.ShapeGeometry(roundedRectShape(W, h, 0.030), 8).rotateY(Math.PI).translate(0, 0, -0.0080), std(0xe4e4e2, 0.5)); add(back, new THREE.BoxGeometry(0.012, 0.034, 0.003).translate(0.004, L.lock - 0.006, -0.0132), mat('stainless')); add(back, new THREE.CylinderGeometry(0.006, 0.006, 0.0056, 6).rotateX(Math.PI / 2).translate(0, L.lock, -0.0106), mat('stainless'));
      return [lid, flap, lock, slot, bk];
    } } });
  // inside (reference picture from the user, 2026-12-23; on theirs the head is tucked in above the faucet): white box, faucet bar with two
  // clear faceted knobs, H and C, a metal elbow for the hose, a white hand shower lying across the top, its hose looped round the faucet
  const T = H.tub, taps = [], st = { on: false, hot: 0.5, flow: 0 }, FY = -0.036, FZ = -0.050;
  const bar = rbox(0.156, 0.044, 0.022, white, { r: 0.007, seg: 4 }); bar.position.set(0, FY, FZ); T.add(bar);
  const clearM = new THREE.MeshPhysicalMaterial({ name: 'showerKnobClear', color: 0xf3f8f9, roughness: 0.05, transparent: true, opacity: 0.38, clearcoat: 1, side: THREE.DoubleSide, depthWrite: false });
  for (const [x, c, t] of [[-0.050, '#b3261e', 'H'], [0.050, '#2059a8', 'C']]) {
    const k = markDynamic(new THREE.Group()); k.position.set(x, FY, FZ + 0.011); T.add(k);
    const R = [[0.0165, 0], [0.0205, 0.003], [0.0230, 0.010], [0.0225, 0.019], [0.0190, 0.0245]], n = 72, pos = [], idx = []; for (const [r, z] of R) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, q = r * (1 - 0.085 * Math.abs(Math.sin(a * 5))); pos.push(Math.cos(a) * q, Math.sin(a) * q, z); }
    for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); } const c0 = pos.length / 3; pos.push(0, 0, 0.0240); for (let i = 0; i < n; i++) idx.push((R.length - 1) * n + i, (R.length - 1) * n + (i + 1) % n, c0);
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); geo.setIndex(idx); geo.computeVertexNormals(); const m = new THREE.Mesh(geo, clearM); m.renderOrder = 1; k.add(m);
    k.add(turned([[0.0070, 0], [0.0070, 0.018], [0.0095, 0.019], [0.0095, 0.0225], [0, 0.0230]], white, 26));
    const d = labelPlane(0.0165, 0.0165, (g, W, Hh) => { g.fillStyle = '#f6f6f2'; g.beginPath(); g.arc(W / 2, Hh / 2, W / 2, 0, 7); g.fill(); g.strokeStyle = c; g.lineWidth = W * 0.10; g.beginPath(); g.arc(W / 2, Hh / 2, W * 0.40, 0, 7); g.stroke(); g.fillStyle = c; g.font = `800 ${Hh * 0.52}px "Helvetica Neue", Arial, sans-serif`; g.textAlign = 'center'; g.fillText(t, W / 2, Hh * 0.69); }, { pxPerM: 9000 }); d.position.z = 0.0252; k.add(d); taps.push(k);
  }
  const steel = mat('stainless'), elbow = tube([[0.010, FY + 0.018, FZ + 0.002], [0.010, FY + 0.036, FZ + 0.003], [0.006, FY + 0.0425, FZ + 0.004], [-0.006, FY + 0.044, FZ + 0.005], [-0.016, FY + 0.044, FZ + 0.005]], 0.0056, steel); T.add(elbow);
  for (const [x, r, l] of [[-0.018, 0.0088, 0.012], [-0.029, 0.0074, 0.010]]) { const n = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, x < -0.02 ? 24 : 6).rotateZ(Math.PI / 2), steel); n.position.set(x, FY + 0.044, FZ + 0.005); T.add(n); }
  // hand shower, built upright: ribbed grip, bent neck, round head looking along +z
  const wand = markDynamic(new THREE.Group()); T.add(wand);
  { const grip = lathe([[0, -0.078], [0.0085, -0.078], [0.0095, -0.074], [0.0095, -0.064], [0.0118, -0.058], [0.0126, -0.030], [0.0118, 0.010], [0.0104, 0.040], [0.0108, 0.052], [0, 0.054]], white, { segments: 30 }); wand.add(grip);
    for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.0121, 0.0009, 6, 28).rotateX(Math.PI / 2), white); r.position.y = -0.046 + i * 0.0085; wand.add(r); }
    const head = turned([[0.0100, -0.0135], [0.0190, -0.0110], [0.0255, -0.0040], [0.0268, 0.0030], [0.0255, 0.0070], [0.0225, 0.0084], [0, 0.0092]], white, 44); head.position.set(0, 0.066, 0.003); wand.add(head);
    const c = turned([[0.0100, -0.0135], [0, -0.0140]], white, 30); c.rotation.x = -Math.PI / 2; c.position.copy(head.position); wand.add(c);
    const jets = []; for (const [r, n] of [[0, 1], [0.0055, 6], [0.0110, 12], [0.0165, 18]]) for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; jets.push([Math.cos(a) * r, Math.sin(a) * r]); } const im = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.0009, 0.0011, 0.0016, 8).rotateX(Math.PI / 2), mat('plasticGrey'), jets.length), mm = new THREE.Matrix4(); jets.forEach(([x, y], i) => im.setMatrixAt(i, mm.makeTranslation(x, 0.066 + y, 0.0124 - (x * x + y * y) * 1.2))); wand.add(im); }
  const rest = new THREE.Vector3(-0.030, 0.066, -0.040), held = new THREE.Vector3(0.060, 0.060, 0.190), tail = new THREE.Vector3(), hoseM = white;
  const hosePath = (t) => { tail.set(0, -0.076, 0).applyEuler(wand.rotation).add(wand.position); const v = (x, y, z) => new THREE.Vector3(x, y, z), k = 1 - t; return new THREE.CatmullRomCurve3([v(-0.032, FY + 0.044, FZ + 0.005), v(-0.085, 0.014 * k - 0.01 * t, -0.046), v(-0.134, -0.014, -0.040 + 0.02 * t), v(-0.128, -0.082 - 0.035 * t, -0.034 + 0.085 * t), v(-0.040, -0.094 - 0.062 * t, -0.022 + 0.112 * t), v(0.060, -0.094 - 0.072 * t, -0.022 + 0.132 * t), v(0.132, -0.066 * k - 0.05 * t, -0.030 + 0.17 * t), v(0.128 * k + tail.x * t, 0.020 * k + (tail.y - 0.050) * t, -0.034 * k + tail.z * t), tail.clone().add(v(0.030 * k, -0.004 * k - 0.020 * t, 0)), tail.clone()], false, 'centripetal'); };
  const hose = markDynamic(new THREE.Mesh(new THREE.BufferGeometry(), hoseM)); hose.frustumCulled = false; hose.castShadow = true; T.add(hose);
  const N = 110, drops = new THREE.InstancedMesh(new THREE.BoxGeometry(0.0022, 0.030, 0.0022), new THREE.MeshPhysicalMaterial({ name: 'showerDrops', color: 0xe8f4fb, roughness: 0.02, transparent: true, opacity: 0.5, depthWrite: false }), N); drops.frustumCulled = false; drops.userData.noPick = drops.userData.qaIgnore = true; markDynamic(drops); drops.visible = false; app.camper.add(drops);
  const P = Array.from({ length: N }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), live: false })), m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), none = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  const pose = (t) => { wand.position.copy(rest).lerp(held, t); wand.position.z += 0.05 * Math.sin(Math.min(1, t * 1.4) * Math.PI) * (1 - t); wand.rotation.set(0.75 * t, 0, Math.PI / 2 * (1 - t)); hose.geometry.dispose(); hose.geometry = new THREE.TubeGeometry(hosePath(t), 90, 0.0058, 10); };
  const reach = new Actuator({ duration: 0.8, ease: ease.inOut, apply: pose }); pose(0);
  const hiss = noiseLoop({ type: 'pink', filters: [{ type: 'bandpass', frequency: 2600, Q: 0.5 }], gain: 0.4, object: wand, zone: 'outside', refDistance: 0.9 });
  app.onUpdate((dt) => {
    if (st.on && H.act.target < 0.5) { st.on = false; stopWater('ext.shower'); reach.close(); }
    const got = st.on ? requestWater('ext.shower', 1.6, { hotFrac: st.hot, drain: 'ground' }) : 0; st.flow = near(st.flow, got, dt * 6); hiss.setLevel(st.flow);
    taps[0].rotation.z = near(taps[0].rotation.z, st.on ? -st.hot * 2.4 : 0, dt * 9); taps[1].rotation.z = near(taps[1].rotation.z, st.on ? -(1 - st.hot) * 2.4 : 0, dt * 9);
    drops.visible = st.flow > 0.02 || P.some((d) => d.live); if (!drops.visible) return;
    wand.updateWorldMatrix(true, false); a.set(0, 0.066, 0.014); wand.localToWorld(a); app.camper.worldToLocal(a); b.set(0, 0.066, 0.5); wand.localToWorld(b); app.camper.worldToLocal(b); b.sub(a).normalize();
    for (let i = 0; i < N; i++) { const d = P[i]; if (!d.live && Math.random() < st.flow * 0.5) { d.live = true; d.p.copy(a); d.v.copy(b).multiplyScalar(1.7 + Math.random() * 0.5).add(new THREE.Vector3((Math.random() - 0.5) * 0.45, (Math.random() - 0.5) * 0.35, (Math.random() - 0.5) * 0.45)); } if (d.live) { d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y < 0.01) d.live = false; m4.compose(d.p, q4.setFromUnitVectors(up, none.copy(d.v).normalize()), one); } else m4.makeScale(0, 0, 0); drops.setMatrixAt(i, m4); }
    drops.instanceMatrix.needsUpdate = true;
  });
  registerInteractable([...taps.flatMap((k) => k.children), ...wand.children, hose], {
    id: 'water.extShower', label: 'Outdoor shower', group: 'Water',
    action: () => { if (H.act.target < 0.5) { flash('Open the shower hatch first'); return; } st.on = !st.on; playSfx('click', H.root, { zone: 'outside' }); if (st.on) { reach.open(); if (!requestWater('ext.shower', 1.6, { hotFrac: st.hot, drain: 'ground' })) flash(sys.fresh <= 0.05 ? 'Fresh tank is empty' : 'No water pressure — turn on the water pump'); } else { stopWater('ext.shower'); reach.close(); } },
    state: () => (!st.on ? 'Off' : st.flow < 0.05 ? 'On — no water' : `Running ${Math.round(waterTempF(st.hot))}°F`), verb: () => (st.on ? 'Turn off' : 'Turn on'),
    enabled: () => (H.act.target > 0.5 ? true : 'Open the shower hatch first'),
    extra: [{ label: 'Hot', action: () => { st.hot = 0.9; } }, { label: 'Warm', action: () => { st.hot = 0.5; } }, { label: 'Cold', action: () => { st.hot = 0; } }],
  });
  return H;
}
