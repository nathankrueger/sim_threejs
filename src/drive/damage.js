// What a crash does to the rig. Every blow (a trunk: felling.js; the ground, when it lies over: vehicle.js) has a place, a direction and a strength. Near it the metal is bent for good, folds and all; parts whose
// mounts cannot hold it tear off and are bodies of their own from then on (debris.js); doors fly open; glass goes to pieces; a front pushed in far enough lets the coolant out and the engine dies. In a hard
// crash or lying on its side the camper tears its turnbuckles and comes off the bed. Backspace makes everything whole.
// Nothing here is measured on the real rig: how much a mount holds is a guess, on the generous side of fun.
//   installDamage(app, D) → D.wreck     .bump(b) from felling.js, .scrape(...) from vehicle.js     .step(dt) every frame     .repair()     .names what is broken, for the panel
import * as THREE from 'three';
import { playSfx } from '../core/audio.js';
import { activate, flash, getInteractable } from '../core/interact.js';
import { CAMPER, TRUCK } from '../layout.js';
import { Loose } from './debris.js';
import { HULL } from './felling.js';
import { camperCage, truckCage } from './crush.js';
import { bend, setCages, updateBend } from '../core/bend.js';
import { lzExplode, pieces } from '../core/explode.js';
import { cutMaterial } from '../camper/exterior/util.js';
import { seamYAt } from '../camper/exterior/contour.js';
import { WEIGHT } from './spec.js';
import { Bits } from './world/bits.js';

const V = () => new THREE.Vector3(), M = () => new THREE.Matrix4(), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** name, how to find it, near: the blow (m/s, as from a stout trunk) that tears it off when it lands right there · far: the one that shakes it off anywhere · kg · first: what happens before that */
const PARTS = [
  ['headlamp', (t) => t('headlampR'), 4.5, 27, 7], ['headlamp', (t) => t('headlampL'), 4.5, 27, 7], ['grille', (t) => t('grille'), 7, 30, 9], ['front bumper', (t) => t('frontBumper'), 10.5, 26, 48], ['hood', (t, p) => p.front.hoodPivot, 15, 27, 26],
  ['mirror', (t, p) => p.cab.mirrors.fr.fold, 4, 20, 6], ['mirror', (t, p) => p.cab.mirrors.fl.fold, 4, 20, 6],
  ['door', (t, p) => p.cab.doors.fl.hinge, 11, 25, 42], ['door', (t, p) => p.cab.doors.fr.hinge, 11, 25, 42], ['rear door', (t, p) => p.cab.doors.rl.hinge, 12, 31, 36], ['rear door', (t, p) => p.cab.doors.rr.hinge, 12, 31, 36],
  ['running board', (t, p) => Object.values(p.chassis.boards)[0].board, 7, 24, 14], ['running board', (t, p) => Object.values(p.chassis.boards)[1].board, 7, 24, 14], ['rear bumper', (t) => t('rearBumper'), 9, 33, 45], ['tail lamp', (t) => t('tailLamp', 0), 5, 34, 3], ['tail lamp', (t) => t('tailLamp', 1), 5, 34, 3],
  ['front jack', (t, p, c) => c('jack.FL'), 5, 16, 34], ['front jack', (t, p, c) => c('jack.FR'), 5, 16, 34], ['rear jack', (t, p, c) => c('jack.RL'), 6, 23, 34], ['rear jack', (t, p, c) => c('jack.RR'), 6, 23, 34], ['side awning', (t, p, c) => c('awning.side'), 6, 22, 24], ['rear awning', (t, p, c) => c('awning.rear'), 6, 25, 16],
  ['air conditioner', (t, p, c) => c('ac'), 6, 21, 42], ['roof window', (t, p, c) => c('heki'), 5, 28, 11], ['roof fan', (t, p, c) => c('fan.main'), 4, 24, 5], ['roof fan', (t, p, c) => c('fan.bath'), 4, 24, 5], ['fridge vent', (t, p, c) => c('fridgeRoofVent'), 4, 22, 2], ['antenna', (t, p, c) => c('tvAntenna'), 3, 19, 2],
  ['solar panel', (t, p, c) => c('solarPanel', 0), 4.5, 21, 11], ['solar panel', (t, p, c) => c('solarPanel', 1), 4.5, 23, 11], ['solar panel', (t, p, c) => c('solarPanel', 2), 4.5, 24, 11], ['ladder', (t, p, c) => c('ladder'), 5, 26, 5], ['camper bumper', (t, p, c) => c('bumper'), 8, 30, 30], ['entry door', (t, p, c) => c('entryDoorPivot'), 9, 27, 22],
];
/** the camper's own outline where it can touch the ground or the truck, from its middle; and the bed it sits in */
const MID = [0.30, 2.05, 0], CAMP = [[-1.25, 1.02, 0.62], [1.28, 1.02, 0.62], [-2.05, 1.06, 1.12], [-1.4, 1.58, 1.22], [1.30, 1.62, 1.22], [1.45, 2.24, 1.20], [3.2, 2.30, 1.16], [3.40, 2.85, 1.05], [2.75, 3.42, 1.12], [0.4, 3.46, 1.18], [-2.08, 3.42, 1.18], [-2.08, 2.2, 1.22]].flatMap(([x, y, z]) => [1, -1].map((s) => [x - MID[0], y - MID[1], s * z - MID[2]]));
const BED = [[-1.2, 1.38, 0.64, 0.4, CAMPER.yB], [-1.25, 1.36, 1.02, 0.4, 1.43, 0.66], HULL.truck[1], HULL.truck[2]];

export function installDamage(app, D) {
  const v = D.vehicle, truck = app.truck, camper = app.camper, tp = app.parts.truck.parts, m1 = M(), m2 = M(), m3 = M(), p1 = V(), box = new THREE.Box3(); let kit = null, late = [], steam = 0, bits = null;
  const find = (root) => (name, k = 0) => { const L = []; root.traverse((o) => { if (o.name === name) L.push(o); }); return L[k]; };
  const W = D.wreck = { bent: bend.on /* [0]: 1 while the chip bends (tests switch it off and compare) */, loose: [], names: [], camper: null, on: true, load: new Float64Array(6), get any() { return !!(W.loose.length || W.names.length || W.camper || cages.truck.any || cages.camper.any); } };
  /** what can be seen of it (an awning's legs that are folded away and hidden made it four metres tall) */
  const measure = (node) => { const see = (o) => { if (!o.visible && o !== node) return; if (o.isMesh && o.geometry?.attributes?.position?.count && !o.userData.twin && !(o.material?.transparent && o.material.opacity < 0.05)) { if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); box.union(new THREE.Box3().copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)); } for (const c of o.children) see(c); }; see(node); };
  const parts = () => (kit ||= PARTS.map(([name, get, near, far, kg]) => { let node = null; try { node = get(find(truck), tp, find(camper)); } catch { /* not on this rig */ } if (!node) { console.warn('[damage] not found:', name); return null; } let f = node; while (f && f !== truck && f !== camper) f = f.parent; box.makeEmpty(); node.updateWorldMatrix(true, true); measure(node); m1.copy(f.matrixWorld).invert(); const c = box.getCenter(V()).applyMatrix4(m1), h = box.getSize(V()).multiplyScalar(0.5); return { name, node, near, far, kg, frame: f, c, h, loose: null }; }).filter(Boolean));

  // ------------------------------------------------------------------ bent metal: a cage of points through each body (crush.js), the shaders carry every part along (core/bend.js)
  const cages = { truck: truckCage(), camper: camperCage() }; setCages(cages.truck, cages.camper); let noted = false;
  /** all is whole and shut: where every part belongs is noted once */
  W.ready = () => { if (noted) return; noted = true; app.root.updateMatrixWorld(true); app.batch?.homes(truck, camper); prepare(); };
  const gone = [0, 0, 0], moved = (set, x, y, z) => cages[set].at(x, y, z, gone);

  // ------------------------------------------------------------------ torn off
  const velocity = (p, out) => { const a = p[0] - v.c[0], b = p[1] - v.c[1], c = p[2] - v.c[2]; out[0] = v.v[0] + v.w[1] * c - v.w[2] * b; out[1] = v.v[1] + v.w[2] * a - v.w[0] * c; out[2] = v.v[2] + v.w[0] * b - v.w[1] * a; return out; };
  const rnd = (k) => (Math.random() - 0.5) * k;
  const tear = (q, speed, from, kick, hang = false) => {
    if (q.loose) { if (!hang && q.loose.pin) { q.loose.pin = null; q.loose.asleep = false; } return; } const S = q.frame.matrixWorld, set = q.frame === camper ? 'camper' : 'truck', mid = q.c.clone().add(p1.set(...moved(set, q.c.x, q.c.y, q.c.z))), at = p1.copy(mid).applyMatrix4(S).applyMatrix4(D.anchor).toArray(), vel = velocity(at, [0, 0, 0]), l = V().copy(mid).sub(p1.set(...from)), h = [q.h.x, q.h.y, q.h.z], far = [0, 1, 2].map((i) => (i === 1 ? (q.low ? -0.96 : 0.8) : q.low ? 0 : Math.sign(mid.getComponent(i) - from[i] || 1) * 0.85) * h[i]); if (l.lengthSq() < 1e-4) l.set(0, 1, 0); l.normalize().transformDirection(S).transformDirection(D.anchor); const k = kick * (0.10 + 0.16 * Math.random()), before = W.before || vel;
    if (hang) { q.hook = [mid.x + far[0], mid.y + far[1], mid.z + far[2]]; q.was = null; }
    const body = new Loose({ mass: q.kg, half: h, at, q: v.q, pin: hang ? { at: far, hold: q.low ? 1e9 : q.kg * 9.81 * 11 } : null, v: hang ? vel : [0, 1, 2].map((i) => vel[i] * 0.6 + before[i] * 0.4 + l.getComponent(i) * k * 0.6 + (i === 1 ? 0.4 + kick * 0.05 : rnd(kick * 0.06))), w: hang ? [...v.w] : [rnd(kick * 0.35), rnd(kick * 0.3), rnd(kick * 0.35)] });
    q.node.updateWorldMatrix(true, false); q.loose = body; q.home = [q.node.position.clone(), q.node.quaternion.clone(), q.node.scale.clone()]; q.start = M().multiplyMatrices(D.anchor, q.node.matrixWorld); q.c0 = [...at]; q.q0 = new THREE.Quaternion(...v.q).invert(); W.loose.push(q); if (!W.names.includes(q.name)) W.names.push(q.name); app._pressed = true;
  };
  const qa = new THREE.Quaternion(), s1 = V();
  /** where a torn part is now, in its parent's axes */
  const lay = (q, back) => { const b = q.loose; m1.makeTranslation(-q.c0[0], -q.c0[1], -q.c0[2]); m2.makeRotationFromQuaternion(qa.set(...b.q).multiply(q.q0)); m2.setPosition(b.c[0], b.c[1], b.c[2]); m1.premultiply(m2).multiply(q.start).premultiply(back); q.node.parent.updateWorldMatrix(true, false); m3.copy(q.node.parent.matrixWorld).invert().multiply(m1).decompose(q.node.position, q.node.quaternion, s1); };
  const open = (id) => { const e = getInteractable(id); if (e && String(e.state?.() || '').toLowerCase().startsWith('closed')) try { activate(id); } catch { /* it stays shut */ } };
  const spray = (at, set, n, kind, speed) => { bits ||= new Bits(D.world); const f = set === 'camper' ? camper : truck, w = V().set(...at).applyMatrix4(f.matrixWorld).applyMatrix4(D.anchor).toArray(), u = velocity(w, [0, 0, 0]); for (let i = 0; i < n; i++) bits.add(w[0] + rnd(0.5), w[1] + rnd(0.35), w[2] + rnd(0.7), u[0] * 0.55 + rnd(speed * 0.7), Math.abs(rnd(speed * 0.8)) + 0.6, u[2] * 0.55 + rnd(speed * 0.7), kind); };
  const breakGlass = (node, at, set, n) => { if (!node || node.userData.broken) return; node.userData.broken = true; node.visible = false; W.glass.push(node); spray(at, set, n, 'glass', 5); if (!(W.rang > app.time)) { W.rang = app.time + 0.25; playSfx('glass', truck, { zone: 'any', volume: 1 }); } if (!W.names.includes('glass')) W.names.push('glass'); }; W.glass = [];

  /** a blow. at: rig's axes · dir: which way it pushes · s: strength in m/s against something that does not give way · deep: metres pushed in */
  const blow = ({ at, dir, s, deep = 0, set = 'truck' }) => {
    if (s < 1.5 || !D.on) return; if (app.batch) app.batch.bent = true; const F = set === 'camper' ? camper : truck;
    const near = (q) => { if (q.frame !== F) return 3; const d = [0, 1, 2].map((i) => Math.max(0, Math.abs(at[i] - q.c.getComponent(i)) - q.h.getComponent(i))); return Math.hypot(...d); };
    for (const q of parts()) { const k = s * Math.exp(-near(q) / 0.55); if (q.loose) { if (q.loose.pin && k > q.near * 0.9) tear(q, s, at, s); continue; } const hold = q.near * 1.25; if (k > hold * 1.75) late.push([app.time + 0.06 + Math.random() * 0.10, () => tear(q, s, at, s)]); else if (k > hold) late.push([app.time + 0.05 + Math.random() * 0.08, () => tear(q, s, at, s, true)]);
      else if (s > q.far * (1.0 + 0.2 * Math.random())) { const free = s > q.far * 1.45; late.push([app.time + 0.08 + Math.random() * 0.3, () => tear(q, s, at, s * 0.6, !free)]); } }
    const nose = set === 'truck' && at[0] > 4.6 && dir[0] < -0.5; if (nose && s > 8.5) open('truck.hood'); if (s > 13) for (const k of ['fl', 'fr', 'rl', 'rr']) if (Math.random() < s / 30) open('truck.door.' + k); if (s > 14) { open('door.entry'); for (const k of ['propane', 'battery', 'generator', 'plumbing']) if (Math.random() < s / 34) open('hatch.' + k); }
    const cab = tp.cab, panes = Object.values(cab.doors); if (set === 'truck' && (s > 13 || (at[1] > 1.35 && at[0] > 2 && s > 4))) breakGlass(W.shield ||= (() => { let g = null; truck.traverse((o) => { if (!g && o.isMesh && /glassFront/.test(o.name)) g = o; }); return g; })(), [3.55, 1.75, 0], 'truck', 110); if (set === 'truck') panes.forEach((d, i) => { if (!d.glass || d.glass.userData.broken) return; const z = i % 2 ? 0.8 : -0.8, x = i < 2 ? 3.1 : 2.1, k = s * Math.exp(-Math.hypot(at[0] - x, Math.max(0, 1.4 - at[1]), at[2] - z) / 0.7); if (k > 5 || s > 22) breakGlass(d.glass, [x, 1.65, z], 'truck', 60); });
    if (s > 4) spray(at, set, Math.round(Math.min(70, s * 3.2)), nose ? 'lamp' : set === 'camper' ? 'white' : 'paint', s * 0.5);
    if (nose && s > 10 && deep > 0.22 && !steam) { steam = 26; late.push([app.time + 0.5 + Math.random(), () => { const t = app.devices.truck; if (t.isRunning?.()) { t.stop(); flash('The radiator is gone and the engine has died. Backspace puts it back on the road, whole again.', 9); } }]); if (!W.names.includes('radiator')) W.names.push('radiator'); }
    if (!W.camper && v.camper.tied && (s > 19 || (set === 'camper' && s > 6.5 && v.R[4] < 0.45))) late.push([app.time + 0.04, () => throwCamper(s)]);
  };
  /** the turnbuckles tear: the camper is a body of its own */
  const throwCamper = (s) => {
    if (W.camper || !v.camper.tied) return; for (const g of D.tie.guns) { // they are torn off above and hang from the truck's arms
      box.makeEmpty(); g.gun.updateWorldMatrix(true, true); measure(g.gun); m1.copy(truck.matrixWorld).invert(); const c = box.getCenter(V()).applyMatrix4(m1), q = { name: 'turnbuckles', node: g.gun, near: 1e9, far: 1e9, kg: 4, frame: truck, c, h: box.getSize(V()).multiplyScalar(0.5), low: true, loose: null }; tear(q, s, [c.x, c.y + 1, c.z], 2, true); q.loose.w = [rnd(6), 0, rnd(6) + (c.z > 0 ? 2 : -2)]; } const at = v.toWorld(...MID), vel = velocity(at, [0, 0, 0]), b = W.before || vel; v.untie(); v.camper.on = false; v.camper.thrown = true; W.camper = new Loose({ mass: WEIGHT.camper, half: [2.3, 1.2, 1.2], at, q: v.q, v: [0, 1, 2].map((i) => vel[i] * 0.5 + b[i] * 0.5 + (i === 1 ? Math.min(2.2, s * 0.07) : 0)), w: [...v.w], points: CAMP, grip: 0.5 }); app.camperOff = true; W.names.push('camper off the truck'); playSfx('crash', truck, { zone: 'any', volume: 1.4 }); flash('The turnbuckles have torn: the camper is off.', 6);
  };

  // ------------------------------------------------------------------ the camper bursts: it is two mouldings bonded at a seam. The upper one comes off with all that is on it, and what stood inside lies about
  const TOP = [0.45, 2.85, 0], LOW = CAMP.filter((p) => p[1] + MID[1] < 2.25).concat([[-2.0, 2.15, 1.18], [1.25, 2.15, 1.18]].flatMap(([x, y, z]) => [1, -1].map((s) => [x - MID[0], y - MID[1], s * z]))), HIGH = [[-2.05, 2.30, 1.2], [1.4, 2.26, 1.2], [3.2, 2.32, 1.15], [3.38, 2.85, 1.0], [2.7, 3.40, 1.1], [0.4, 3.45, 1.15], [-2.05, 3.41, 1.15]].flatMap(([x, y, z]) => [1, -1].map((s) => [x - TOP[0], y - TOP[1], s * z]));
  const LOOSE = /^(kitchencabinets|range|fridge|dinette|frontBay|duvet|pillow|pillowBack|bath|tv|hood|tableLift|sink|bathTowel|extinguisher|fiberglassBath|carpetMat|carpetRunner)$/; let plan = null, halves = null, busy = false, foam = null;
  /** beforehand, a little at a time: which half does everything belong to? */
  const prepare = async () => {
    if (plan || busy) return; busy = true; const list = [], inv = camper.matrixWorld.clone().invert(), B = new THREE.Box3(), rest = () => new Promise((r) => setTimeout(r, 12)); for (const name of ['camperExterior', 'camperInterior']) for (const o of [...(camper.children.find((c) => c.name === name)?.children || [])]) {
      if (o.isLight || /lamp|light|glow|sun|Beam/i.test(o.name) && !o.children.length) continue; B.makeEmpty(); o.traverse((q) => { if (q.isMesh && q.geometry?.attributes?.position) { if (!q.geometry.boundingBox) q.geometry.computeBoundingBox(); B.union(new THREE.Box3().copy(q.geometry.boundingBox).applyMatrix4(q.matrixWorld)); } }); if (B.isEmpty()) continue; B.applyMatrix4(inv); const c = B.getCenter(V()), h = B.getSize(V()).multiplyScalar(0.5), seam = seamYAt(c.x), tris = (o.geometry?.index?.count ?? o.geometry?.attributes?.position?.count ?? 0) / 3;
      const e = { o, c, h, up: c.y > seam, inside: name === 'camperInterior', wide: B.min.y < seam - 0.15 && B.max.y > seam + 0.15 && h.x > 0.6 }, g = o.geometry, P = g?.attributes?.position; if (o.isMesh && e.wide && tris && P.array?.length) {
        m1.multiplyMatrices(inv, o.matrixWorld); const q = pieces(g), lo = new Float32Array(q.count).fill(1e9), hi = new Float32Array(q.count).fill(-1e9), X = new Float32Array(q.count), n = P.count, v3 = V(); for (let i = 0; i < n; i++) { v3.fromBufferAttribute(P, i).applyMatrix4(m1); const k = q.id[i]; if (v3.y < lo[k]) lo[k] = v3.y; if (v3.y > hi[k]) hi[k] = v3.y; X[k] = v3.x; }
        let through = false; for (let k = 0; k < q.count && !through; k++) through = lo[k] < seamYAt(X[k]) - 0.25 && hi[k] > seamYAt(X[k]) + 0.25;
        if (through) { if (o._part && !o._part.off) app.batch.free(o._part); e.cut = cleave(o, m1, q); await rest(); } else { const take = new Uint8Array(n); let some = false; for (let i = 0; i < n; i++) { const k = q.id[i]; if ((lo[k] + hi[k]) / 2 > seamYAt(X[k])) { take[i] = 1; some = true; } } if (some) e.take = take; } }
      list.push(e); await rest(); }
    foam = cutMaterial(new THREE.MeshStandardMaterial({ name: 'shellInside', color: 0xc9bfa2, roughness: 0.95, side: THREE.BackSide }), true); foam.userData.alone = true; plan = list; W.prepared = true; app.lightSweep?.();
  };
  /**
   * One skin becomes two along the seam: every triangle that crosses it is divided there. The two mouldings are screwed together through a plywood lip along the lower one's top (the maker's brochure, p. 14), so they part
   * in a clean line; q: its connected pieces, the ones that do not reach far across stay whole. → { low, high: lists of corners, attributes, edges: the cut, in the camper's axes }
   */
  const cleave = (o, toBody, q) => {
    const g = o.geometry, I = g.index, n = I ? I.count : g.attributes.position.count, P = g.attributes.position, N = P.count, D = new Float32Array(N), names = Object.keys(g.attributes).filter((k) => k !== 'exDir'), src = names.map((k) => { const at = g.attributes[k], c = at.itemSize, out = new Float32Array(N * c); if (at.array.length === out.length && at.array instanceof Float32Array) out.set(at.array); else for (let i = 0; i < N; i++) for (let j = 0; j < c; j++) out[i * c + j] = at.getComponent(i, j); return { c, out, more: [] }; }), v3 = V(), body = (i) => v3.fromBufferAttribute(P, i).applyMatrix4(toBody);
    for (let i = 0; i < N; i++) { body(i); D[i] = v3.y - seamYAt(v3.x); if (Math.abs(D[i]) < 1e-5) D[i] = 1e-5; } const low = [], high = [], edges = [], made = new Map(); let next = N; const iy = names.indexOf('position');
    const mid = (a, b) => { const key = a < b ? a * N + b : b * N + a; let m = made.get(key); if (m !== undefined) return m; const t = D[a] / (D[a] - D[b]); for (const s of src) for (let j = 0; j < s.c; j++) s.more.push(s.out[a * s.c + j] * (1 - t) + s.out[b * s.c + j] * t); made.set(key, m = next++); return m; };
    for (let t = 0; t < n; t += 3) { const T = [0, 1, 2].map((k) => (I ? I.getX(t + k) : t + k)), up = T.map((i) => D[i] > 0), k = up[0] + up[1] + up[2]; if (k === 0) { low.push(...T); continue; } if (k === 3) { high.push(...T); continue; }
      const alone = up.findIndex((u) => u === (k === 1)), a = T[alone], b = T[(alone + 1) % 3], c = T[(alone + 2) % 3], p = mid(a, b), r = mid(a, c), one = k === 1 ? high : low, two = k === 1 ? low : high; one.push(a, p, r); two.push(p, b, c, p, c, r); edges.push(k === 1 ? [p, r] : [r, p]); }
    const attributes = Object.fromEntries(names.map((k, i) => { const s = src[i], A = new Float32Array(next * s.c); A.set(s.out); A.set(s.more, N * s.c); return [k, new THREE.BufferAttribute(A, s.c)]; })), at = src[iy], pt = (i) => { const j = i - N; return V().set(at.more[j * 3], at.more[j * 3 + 1], at.more[j * 3 + 2]).applyMatrix4(toBody); };
    void q; return { low, high, attributes, edges: /camperShell/.test(o.name) ? edges.map(([a, b]) => [pt(a), pt(b)]) : [] };
  };
  /** the plywood lip along the lower half's top; how wide and thick it is: guess */
  const lip = (edges) => {
    const pos = [], W = 0.042, T = 0.018, put = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d); for (const [p, q] of edges) { const d = q.clone().sub(p).setY(0); if (d.lengthSq() < 1e-8) continue; d.normalize(); const n = V().set(-d.z, 0, d.x), m = p.clone().add(q).multiplyScalar(0.5); if (n.x * (m.x - 0.6) + n.z * m.z > 0) n.negate(); const y = 0.004, P = [p.x, p.y + y, p.z], Q = [q.x, q.y + y, q.z], p1i = [p.x + n.x * W, p.y + y, p.z + n.z * W], q1i = [q.x + n.x * W, q.y + y, q.z + n.z * W], dn = (a) => [a[0], a[1] - T, a[2]]; put(P, Q, q1i, p1i); put(p1i, q1i, dn(q1i), dn(p1i)); put(dn(p1i), dn(q1i), dn(Q), dn(P)); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); const o = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: 'plywoodLip', color: 0xa98352, roughness: 0.85, side: THREE.DoubleSide })); o.name = 'plywoodLip'; o.castShadow = o.receiveShadow = true; o.raycast = () => {}; return o;
  };
  const top = new THREE.Group(); top.name = 'upperHalf';
  W.burst = () => {
    if (!W.camper || halves || !plan?.length) return; halves = { rows: [], swaps: [], moved: [], top: null }; const C = W.camper, R = C.R, at = [0, 1, 2].map((i) => C.c[i] + R[i * 3] * (TOP[0] - MID[0]) + R[i * 3 + 1] * (TOP[1] - MID[1]) + R[i * 3 + 2] * (TOP[2] - MID[2])), up = [R[1], R[4], R[7]]; camper.add(top); top.position.set(0, 0, 0); top.quaternion.identity(); top.updateMatrixWorld(true);
    halves.top = new Loose({ mass: 520, half: [2.6, 0.6, 1.2], at, q: C.q, v: [0, 1, 2].map((i) => C.v[i] + up[i] * (2.0 + Math.random() * 1.6)), w: [C.w[0] + rnd(1.6), C.w[1] + rnd(1.2), C.w[2] + rnd(1.6)], points: HIGH, grip: 0.5 }); C.points = LOW; C.mass = 1150; C.I = C.I.map((x) => x * 0.55); C.asleep = false; C.calm = 0;
    for (const e of plan) { const { o } = e; if (!o.parent || o.parent === top) continue; if (e.inside && !e.wide && LOOSE.test(o.name.replace(/^merged\//, '')) && halves.moved.length < 400 && W.loose.length < 60) { const kg = Math.min(60, 4 + e.h.x * e.h.y * e.h.z * 8 * 90), q = { name: 'furniture', node: o, near: 1e9, far: 1e9, kg, frame: camper, c: e.c, h: e.h, loose: null }; tear(q, 6, [e.c.x, 1.4, 0], 5); continue; }
      if (e.cut) { part2(o, e.cut); continue; }
      if (e.take) { const part = o._part && !o._part.off ? o._part : null; if (part) { const rows = app.batch.fragment(part, e.take, 1); if (rows) { halves.rows.push([rows[0], o]); const s = o.geometry.boundingSphere; if (s) { halves.swaps.push(() => { s.radius = was; }); const was = s.radius; s.radius = 40; } continue; } } else { const g = o.geometry, I = g.index, n = I ? I.count : g.attributes.position.count, low = [], high = []; for (let t = 0; t < n; t += 3) { const T = [0, 1, 2].map((k) => (I ? I.getX(t + k) : t + k)); (e.take[T[0]] ? high : low).push(...T); } part2(o, { low, high, attributes: g.attributes, edges: [] }); continue; } }
      if (e.up) { halves.moved.push([o, o.parent]); top.add(o); } }
    for (const q of W.loose) if (q.frame === camper && q.loose.pin) { q.loose.pin = null; } spray([0.5, 2.3, 1.2], 'camper', 60, 'white', 6); spray([0.5, 2.3, -1.2], 'camper', 60, 'white', 6); W.names.push('camper burst'); playSfx('crash', camper, { zone: 'any', volume: 1.6 }); playSfx('crack', camper, { zone: 'any', volume: 1.3 }); lzExplode.value = 1; app.lightSweep?.(); app._pressed = true;      // walls no longer keep the light out (zones.js)
  };
  /** what `cleave` made of a skin takes its place: the lower part here, the upper one with the upper half */
  const part2 = (o, C) => {
    const g = o.geometry, was = o.material, make = (L) => { const q = new THREE.BufferGeometry(); for (const k in C.attributes) q.setAttribute(k, C.attributes[k]); q.setIndex(new THREE.BufferAttribute(new Uint32Array(L), 1)); q.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, 2.2, 0), 6); q.boundingBox = g.boundingBox; return q; }; if (o.name === 'shellLining') o.material = foam;
    // the upper one has the window openings and the bends of its own place, not of where the lower half lies now
    const own = { cutRigInv: { value: M() }, exBendCamp: { value: M() } }, mine = (m) => { const q = m.clone(), before = m.onBeforeCompile; q.userData = { ...m.userData }; q.onBeforeCompile = (sh, r) => { before.call(m, sh, r);      // (as it is now: lightzones.js adds its lines to both)
      if (sh.uniforms.cutRigInv) sh.uniforms.cutRigInv = own.cutRigInv; sh.uniforms.exBendCamp = own.exBendCamp; }; const key = m.customProgramCacheKey(); q.customProgramCacheKey = () => key; return q; };
    const u = new THREE.Mesh(make(C.high), mine(o.material)); u.name = o.name + 'Upper'; u.castShadow = o.castShadow; u.receiveShadow = o.receiveShadow; u.renderOrder = o.renderOrder; u.position.copy(o.position); u.quaternion.copy(o.quaternion); u.scale.copy(o.scale); u.raycast = () => {}; if (o.customDepthMaterial) u.customDepthMaterial = mine(o.customDepthMaterial); top.add(u); o.geometry = make(C.low); if (C.edges.length) { const w = lip(C.edges); camper.add(w); halves.swaps.push(() => { camper.remove(w); w.geometry.dispose(); w.material.dispose(); }); } halves.own ||= []; halves.own.push(own); halves.swaps.push(() => { o.geometry.dispose(); o.geometry = g; o.material = was; top.remove(u); u.geometry.dispose(); u.material.dispose(); });
  };
  /** the lower half as something the upper one lies on and slides off (as Loose.step asks a vehicle) */
  const low = { R: null, c: null, v: null, w: null, p: null, nudge: false }, LOWER = [[-2.12, 1.36, 1.23, 1.56, 2.21], [1.34, 3.42, 1.21, 2.20, 2.33], [-1.3, 1.36, 0.63, 0.98, 1.58], [-2.12, -1.3, 1.16, 1.0, 1.58]];
  /** where the upper half is now */
  const placeTop = (back) => { const b = halves.top; m2.makeRotationFromQuaternion(qa.set(...b.q)); m2.setPosition(b.c[0], b.c[1], b.c[2]); m2.multiply(m1.makeTranslation(-TOP[0], -TOP[1], -TOP[2])).premultiply(back); m1.copy(camper.matrixWorld).invert().multiply(m2).decompose(top.position, top.quaternion, s1); top.updateMatrixWorld(true); m1.copy(top.matrixWorld).invert(); for (const o of halves.own || []) { o.cutRigInv.value.copy(m1); o.exBendCamp.value.copy(m1); } for (const [r, o] of halves.rows) app.batch.placeRow(r, m3.multiplyMatrices(top.matrixWorld, m1.copy(camper.matrixWorld).invert().multiply(o.matrixWorld))); };
  const mendHalves = () => { if (!halves) return; for (const [o, p] of halves.moved) p.add(o); lzExplode.value = 0; for (const f of halves.swaps) f(); app.batch?.mend(); camper.remove(top); halves = null; };
  W.throw = throwCamper;
  W.placeCamper = (back) => { const b = W.camper; if (!b) return false; m2.makeRotationFromQuaternion(qa.set(...b.q)); m2.setPosition(b.c[0], b.c[1], b.c[2]); m2.multiply(m1.makeTranslation(-MID[0], -MID[1], -MID[2])).premultiply(back).decompose(camper.position, camper.quaternion, s1); return true; };

  // ------------------------------------------------------------------ what strikes it
  const inRig = (p, f) => { m1.copy(f.matrixWorld).invert().multiply(m2.copy(D.anchor).invert()); return p1.set(...p).applyMatrix4(m1).toArray(); };
  W.bump = (b) => {
    const t = b.tree, stout = Math.sqrt(Math.min(1.5, t.cap / 4.2e5)); if (b.down) { if (!b.slow && t.hit > 3 && t.press) blow({ at: [5.3, 0.85, t.press.Z], dir: [-1, 0, 0], s: t.hit * stout * 1.05, deep: t.deep || 0 }); return; }
    if (b.log) { // a log that falls on it or is run into: it leaves its print
      const s = b.speed * Math.sqrt(t.mass / 500) * 0.8, set = b.at[1] > 2.2 || (b.at[0] < 1.4 && b.at[1] > 1.45) ? 'camper' : 'truck'; if (set === 'camper' && !v.camper.tied) return; if (s > 1.6) { if (app.batch) app.batch.bent = true; const d = [0, 0, 0], q = t.q; d[0] = 2 * (q[0] * q[1] - q[3] * q[2]); d[1] = 1 - 2 * (q[0] * q[0] + q[2] * q[2]); d[2] = 2 * (q[1] * q[2] + q[3] * q[0]); const f = set === 'camper' ? camper : truck, A = inRig([0, 1, 2].map((i) => t.c[i] - d[i] * t.mid), f), B = inRig([0, 1, 2].map((i) => t.c[i] + d[i] * (t.L - t.mid)), f), k = Math.min(0.16, 0.014 * s); for (const P of [A, B]) for (let i = 0; i < 3; i++) P[i] += b.dir[i] * k; cages[set].log(...A, ...B, t.r * 0.7, b.dir); }
      blow({ at: b.at, dir: b.dir, s, set }); return; }
    W.before = [...v.v]; if (b.new || b.deep > 0.12) blow({ at: b.at, dir: b.dir, s: b.speed * stout * (b.new ? 0.8 : 0.9), deep: b.deep, set: b.set });      // (most of it when the trunk gives way or the truck stands: how hard it was is known only then)
  };
  /** a corner of the rig on the ground (vehicle.js): place in the rig's axes, how fast, how deep, the ground's direction in them */
  W.scrape = (p, vn, deep, dir) => {
    const set = p[1] > 2.1 || (p[0] < 1.35 && p[1] > 1.55 && Math.abs(p[2]) > 1.1) ? 'camper' : 'truck'; if (set === 'camper' && !v.camper.tied) return; if (deep > 0.03 && (vn > 2.2 || v.R[4] < 0.6)) { if (app.batch) app.batch.bent = true; cages[set].plane(p[0] + dir[0] * deep, p[1] + dir[1] * deep, p[2] + dir[2] * deep, ...dir, 0.6, v.R[4] > 0.6 ? 0.7 : 2.6); }
    if (vn < 2.2 || W.quiet > app.time) return; W.quiet = app.time + 0.10; W.before = [...v.v]; blow({ at: [...p], dir, s: vn * 1.5, deep, set }); if (!(D.hush > app.time)) { D.hush = app.time + 0.15; playSfx('crash', truck, { zone: 'any', volume: Math.min(1.6, vn * 0.2) }); }
  };

  W.step = (dt, back) => {
    if (!D.on) return; W.load.fill(0);
    for (const t of D.wood.near) { const q = t.press; if (!q || q.done === q.deep) continue; q.done = q.deep; if (app.batch) app.batch.bent = true; for (const k of v.camper.tied ? ['truck', 'camper'] : ['truck']) cages[k].trunk(q.X, q.Z, t.r, q.dir, k === 'camper' ? 0 : -9, t.H); }
    app.wrecked = !!W.camper || W.glass.length > 0 || W.loose.some((q) => /door|hood|window|fan|air/.test(q.name));      // one can look in where one could not before: detailcull.js leaves nothing out then
    let bent = false; for (const c of [cages.truck, cages.camper]) if (c.settle(6)) bent = true; if (bent) app._shadowDirty = true;
    for (let i = 0; i < late.length; i++) if (app.time >= late[i][0]) { const [, f] = late.splice(i--, 1)[0]; f(); }
    const g = (x, z, o) => D.world.ground(x, z, o); let stir = false; if (W.camper) { const b = W.camper, near = Math.hypot(b.c[0] - v.c[0], b.c[2] - v.c[2]) < 7; b.step(dt, g, near ? { v, list: BED, load: W.load } : null); if (b.hit > 1.8) { const w = b.worst, R = b.R, n = [0, 1, 2].map((i) => R[i] * w.n[0] + R[3 + i] * w.n[1] + R[6 + i] * w.n[2]), k = Math.min(0.30, 0.035 * b.hit); cages.camper.plane(w.p[0] + MID[0] + n[0] * k, w.p[1] + MID[1] + n[1] * k, w.p[2] + MID[2] + n[2] * k, ...n, 0.6, 1.6); if (b.hit > 3.2 && !(W.rest > app.time)) { W.rest = app.time + 0.2; blow({ at: [0, 1, 2].map((i) => w.p[i] + MID[i]), dir: n, s: b.hit * 1.9, set: 'camper' }); } playSfx('crash', camper, { zone: 'any', volume: Math.min(1.5, b.hit * 0.2) }); } W.placeCamper(back); camper.updateMatrixWorld(); stir = !b.asleep; if (b.hit > 4.2 && b.age > 0.3) W.due = true; if (W.due && !halves && plan) W.burst(); if (halves) { const T = halves.top, R = b.R; low.R = R; low.c = b.c; low.v = b.v; low.w = b.w; low.p = [0, 1, 2].map((i) => b.c[i] - R[i * 3] * MID[0] - R[i * 3 + 1] * MID[1] - R[i * 3 + 2] * MID[2]); T.age = 1; T.step(dt, g, { v: low, list: LOWER }); if (T.hit > 1.8) playSfx('crash', top, { zone: 'any', volume: Math.min(1.3, T.hit * 0.18) }); placeTop(back); if (!T.asleep) stir = true; } }
    for (const q of W.loose) { const b = q.loose, was = b.asleep, near = Math.hypot(b.c[0] - v.c[0], b.c[2] - v.c[2]) < 7; if (b.pin) { const H = p1.set(...q.hook).applyMatrix4(q.frame.matrixWorld).applyMatrix4(D.anchor).toArray(); b.pull = q.was && dt > 0 ? H.map((x, i) => (x - q.was[i]) / dt) : velocity(H, [0, 0, 0]); b.hook = q.was = H; } b.step(dt, g, near && !b.pin ? { v, list: HULL.truck } : null); if (b.snapped) { b.snapped = false; playSfx('clank', q.node, { zone: 'any', volume: 0.8 }); } lay(q, back); if (!was) stir = true; if (b.hit > 1.6 && !(W.clank > app.time)) { W.clank = app.time + 0.07; playSfx('clank', q.node, { zone: 'any', volume: Math.min(1, b.hit * 0.12 * Math.min(1.5, b.mass / 15)) }); } } if (stir) app._shadowDirty = true;
    if (steam > 0 && D.trail) { steam -= dt; if (Math.random() < dt * 16 * Math.min(1, steam / 8)) { const p = v.toWorld(4.7 + rnd(0.6), 1.35, rnd(0.8)); D.trail.puff(p[0], p[1], p[2], v.v[0] * 0.5 + rnd(0.6), 1.5 + Math.random(), v.v[2] * 0.5 + rnd(0.6), 0.16, 0.16, 2.2 + Math.random() * 1.6, true); } } bits?.step(dt); updateBend(app, !!W.camper); return stir || !!W.camper;
  };
  /** everything whole again */
  W.repair = () => { mendHalves(); app.wrecked = false; if (app.batch) app.batch.bent = false;
    for (const q of W.loose) { q.node.position.copy(q.home[0]); q.node.quaternion.copy(q.home[1]); q.node.scale.copy(q.home[2]); q.loose = null; } W.loose.length = 0; cages.truck.reset(); cages.camper.reset(); updateBend(app, false); for (const t of D.wood.near) t.press = null; late.length = 0; for (const n of W.glass) { n.visible = true; n.userData.broken = false; } W.glass.length = 0; steam = 0; bits?.clear(); W.names.length = 0;
    if (W.camper) { W.camper = null; W.due = false; v.camper.tied = v.camper.on = true; v.camper.thrown = false; v.fit(); app.camperOff = false; } app._shadowDirty = true; app._pressed = true; D.stow?.();
  };
  return W;
}
