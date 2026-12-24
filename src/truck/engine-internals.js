// The inside of the engine, for Explode (user: "when i do explode i want to see the crank, the piston, the cams, etc"): the 6.7 L Power Stroke in its
// true parts, at its true place and size in the truck. It comes apart along its own axes like an exploded drawing, and turns while it is apart.
//
// Costs nothing until then: buildEngineInternals only makes a hidden group and its seven materials (they share the shader programs of the truck's plain and
// cast metals). The shapes are built when Explode is opened for the first time (build), and hidden again when it closes.
//
//   engine-internals-motion.js     how it moves, in numbers: crank, rods, cam, valves, gears
//   engine-internals-kit.js        tools: outlines with fillets, plates, turned parts, gears, springs
//   engine-internals-castings.js   what stands still: one mesh per material, each vertex knows where its part goes (exDir, core/explode.js)
//   engine-internals-moving.js     what turns or slides: crank, camshaft and gears on their axes; pistons, rods, valves … once each, drawn at many places
import * as THREE from 'three';
import { makeNoise } from '../core/noise.js';
import { TM } from './mats.js';
import { Bin, count, detail } from './engine-internals-kit.js';
import { castings, DROP, LIFT, OUT, TURBO, UP } from './engine-internals-castings.js';
import * as part from './engine-internals-moving.js';
import { E, CAMV, cylinders, slider, lifterLift, valves, lifterX, turns } from './engine-internals-motion.js';

/** middle of the crank in the truck: the fan stands at x 4.905, 0.16 m above the crank's axis */
export const ENGINE_AT = [4.45, 0.84, 0];
const RPM = 20, C = Math.SQRT1_2, MM = 0.001;

/** skin of a sand casting, as on the castings under the hood */
function grain() {
  const S = 128, n = makeNoise(11), c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), im = g.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const f = (u, v) => 128 + 70 * n(u * 0.45 + 9, v * 0.45 + 9) + 40 * n(u * 0.16 + 40, v * 0.16), a = x / S, b = y / S, k = (f(x, y) * (1 - a) + f(x - S, y) * a) * (1 - b) + (f(x, y - S) * (1 - a) + f(x - S, y - S) * a) * b, i = 4 * (y * S + x); im.data[i] = im.data[i + 1] = im.data[i + 2] = k; im.data[i + 3] = 255; }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

export function buildEngineInternals(root, { lite = false } = {}) {
  const g = new THREE.Group(); g.name = 'engineInternals'; g.position.set(...ENGINE_AT); g.visible = false; root.add(g);
  const m = (name, color, roughness, metalness, o) => new THREE.MeshStandardMaterial({ name, color, roughness, metalness, ...o }), bump = { bumpMap: grain(), bumpScale: 0.5 };
  const M = {
    iron: m('engIron', 0x3b3c3e, 0.66, 0.55, bump), alu: m('engAlu', 0xb2b5b8, 0.62, 0.78, bump), mach: m('engMachined', 0xb0b3b7, 0.28, 1), bright: m('engBright', 0xc2c4c6, 0.44, 0.95),
    steel: m('engForged', 0x625f5c, 0.50, 0.85), black: m('engBlack', 0x17181a, 0.50, 0.42), hot: m('engStainless', 0x8d7a68, 0.48, 0.85),
  };
  // ground faces reflect like the reflectors of the truck's lamps, whose highlight of the sun is capped: no white flares off a journal. The same shader, so nothing new to compile
  { const p = TM.reflector(); M.mach.onBeforeCompile = p.onBeforeCompile; M.mach.customProgramCacheKey = p.customProgramCacheKey; }
  // hidden stand-ins, so that light zones, phone diet and shader preparation reach these materials like all others while the page loads
  // (with empty lists of positions and normals: a shape without normals would ask for a flat-shaded shader of its own)
  const none = new THREE.BufferGeometry(), stand = {}; for (const k of ['position', 'normal']) none.setAttribute(k, new THREE.BufferAttribute(new Float32Array(0), 3)); none.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(0), 2));
  for (const k of Object.keys(M)) { stand[k] = new THREE.Mesh(none, M[k]); stand[k].name = 'eng.' + k; g.add(stand[k]); }

  let run = null, angle = 0, speed = 0;
  const later = () => new Promise((r) => setTimeout(r));
  async function build(progress = () => {}) {
    const t0 = performance.now(); let busy = 0, t = t0; const pause = async (p) => { busy += performance.now() - t; progress(p); await later(); t = performance.now(); };
    const mats = Object.fromEntries(Object.keys(stand).map((k) => [k, stand[k].material])), T = { meshes: 0, tris: 0 }; for (const k of Object.keys(stand)) g.remove(stand[k]); count.parts = 0; detail(lite);
    const bins = (names, o) => Object.fromEntries(names.map((k) => [k, new Bin({ uv: mats[k].bumpMap ? 50 : 0, ...o })])), quiet = () => {};
    const mesh = (parent, name, geo, mat, cast) => { const q = new THREE.Mesh(geo, mat); q.name = 'eng.' + name; q.castShadow = cast; q.receiveShadow = true; q.raycast = quiet; parent.add(q); T.meshes++; T.tris += geo.index.count / 3; return q; };
    const hang = (parent, name, B, cast = false, wide = false) => { for (const [k, b] of Object.entries(B)) if (b.c) { const q = mesh(parent, name + '.' + k, b.geometry(), mats[k], cast); q.frustumCulled = !wide; } };
    // what stands still
    const S = bins(['iron', 'alu', 'mach', 'steel', 'black', 'hot'], { move: true }); castings(S); hang(g, 'static', S, true, true); await pause(0.55);
    // what turns: a node per axis
    const node = (y = 0, z = 0) => { const n = new THREE.Group(); n.position.set(0, y * MM, z * MM); g.add(n); return n; };
    const crank = node(), cam = node(E.camY), pump = node(2 * E.camY), oil = node(-E.gearR * (1 + E.teeth.oil / E.teeth.crank)), pulley = node(112, -222), rotor = node(TURBO.y); rotor.position.x = TURBO.x * MM;
    for (const n of [crank, cam, pump, oil, pulley, rotor]) n.userData.home = n.position.clone();
    const make = (n, name, f, names, o) => { const B = bins(names, o); f(B); hang(n, name, B, false, o?.move); };
    make(crank, 'crank', part.crank, ['steel', 'mach', 'black'], { move: true }); make(cam, 'cam', part.camshaft, ['steel', 'mach', 'black']); await pause(0.8);
    make(pump, 'pumpGear', part.pumpGear, ['mach']); make(oil, 'oilGear', part.oilGear, ['mach']); make(pulley, 'pulley', part.pulley, ['black']); make(rotor, 'rotor', (B) => part.rotor(B.mach, TURBO), ['mach']);
    // what comes in eights, sixteens, thirty-twos; `each`: separate pieces in one of them
    const many = (name, k, n, each, b) => { const geo = b.geometry(), q = new THREE.InstancedMesh(geo, mats[k], n); count.parts += each * n; q.name = 'eng.' + name; q.receiveShadow = true; q.frustumCulled = false; q.raycast = quiet; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); g.add(q); T.meshes++; T.tris += geo.index.count / 3 * n; return q; };
    const one = (f, ...a) => { const b = new Bin(); f(b, ...a); return b; }, dark = new Bin(), bright = new Bin(); part.piston(dark, bright);
    const I = { piston: many('piston', 'steel', 8, 1, dark), rings: many('rings', 'bright', 8, 4, bright), rod: many('rod', 'steel', 8, 5, one(part.rod)), intake: many('intakeValve', 'bright', 16, 2, one(part.valve, 16.9)), exhaust: many('exhaustValve', 'bright', 16, 2, one(part.valve, 15.2)), spring: many('spring', 'bright', 32, 1, one(part.coil)), lifter: many('lifter', 'steel', 16, 4, one(part.lifter)), push: many('pushrod', 'bright', 32, 1, one(part.pushrod)), rocker: valves.map((_, i) => many('rocker' + i, 'steel', 8, 1, one(part.rocker, i))) };
    run = { I, crank, cam, pump, oil, pulley, rotor }; pose(run, angle, 0);
    T.busy = busy + performance.now() - t; T.ms = performance.now() - t0; T.parts = count.parts; g.userData.built = T; console.info(`[engine] ${T.parts} parts, ${(T.tris / 1000).toFixed(0)}k triangles, ${T.meshes} draw calls, built in ${T.busy.toFixed(0)} ms`);
    return T;
  }

  /** every frame while Explode is open: k = how far it is apart (0…1) */
  function tick(dt, k) { if (!run) return; const q = Math.min(1, Math.max(0, (k - 0.04) / 0.4)); speed = q * q * (3 - 2 * q) * RPM / 60 * 2 * Math.PI; angle = (angle + speed * dt) % (4 * Math.PI); pose(run, angle, k); }
  g.userData.exCarry = { ...CARRY, build, tick };
  return { group: g, get angle() { return angle; }, pose: (a, k) => pose(run, a, k) };
}

/** The whole engine leaves the truck: metres, and between which openings of the slider. The hood sets off first (index.js), then the engine is lifted
 *  straight up behind it and taken out over the front right corner. The spot is clear of all drifting parts, a third in from the right of the picture
 *  Explode opens with, and stays in it while the view begins to turn. Way and spot were worked out from a map of where every part is at sixteen openings:
 *  it never meets the hood, and from 0.3 on nothing at all. */
const CARRY = { x: [4.35, 0.24, 0.62], y: [3.80, 0.13, 0.52], z: [4.6, 0.28, 0.70] };
/** the same easing as in the shader of core/explode.js */
export const ease = (k, w) => { const q = Math.min(1, Math.max(0, (k - w * 0.4) / 0.6)); return q * q * (3 - 2 * q); };
const X = new Float64Array(3);
/** a proper frame in a bank: x up the bore, y to the valley, z along the crank; turned by `t` about z; u, v, x in mm; length sx along the bore */
function put(q, i, side, x, u, v, t = 0, sx = 1) {
  const a = q.instanceMatrix.array, o = i * 16, c = Math.cos(t), s = Math.sin(t), y0 = C, z0 = side * C, y1 = C, z1 = -side * C;      // bore axis (0, y0, z0), valley axis (0, y1, z1)
  X[0] = c * y0 + s * y1; X[1] = c * z0 + s * z1;
  a[o] = 0; a[o + 1] = X[0] * sx; a[o + 2] = X[1] * sx; a[o + 3] = 0; a[o + 4] = 0; a[o + 5] = c * y1 - s * y0; a[o + 6] = c * z1 - s * z0; a[o + 7] = 0; a[o + 8] = -side; a[o + 9] = a[o + 10] = a[o + 11] = 0;
  a[o + 12] = x * MM; a[o + 13] = (u + v) * C * MM; a[o + 14] = side * (u - v) * C * MM; a[o + 15] = 1;
}
/** Everything that moves, for crank angle a and opening k. Matrices only. */
export function pose({ I, crank, cam, pump, oil, pulley, rotor }, a, k) {
  const t = turns(a), drop = DROP * ease(k, 0.7), up = LIFT * ease(k, 0.78), at = (n, y) => { n.position.y = n.userData.home.y + y; };
  crank.rotation.x = t.crank; cam.rotation.x = t.cam; pump.rotation.x = t.pump; oil.rotation.x = t.oil; pulley.rotation.x = t.crank * 1.22; rotor.rotation.x = -a * 4;
  at(crank, drop); at(oil, drop); at(cam, up); at(pump, up); at(rotor, UP * ease(k, 0.6)); pulley.position.x = 0.44 * ease(k, 0.44);
  const O = {}; for (const n of ['piston', 'valve', 'rocker', 'push', 'lifter']) O[n] = OUT[n][0] * 1000 * ease(k, OUT[n][1]);
  let v = 0, l = 0, ni = 0, ne = 0; const face = E.deck + E.gasket + E.recess;
  cylinders.forEach((c, i) => {
    const s = slider(c, a), p = O.piston; put(I.piston, i, c.side, c.x, s.wrist + p, 0); put(I.rings, i, c.side, c.x, s.wrist + p, 0); put(I.rod, i, c.side, c.x, s.pu + p, s.pv, -s.lean);
    for (const intake of [true, false]) { const q = lifterLift(c, intake, a), x = c.x + (intake ? lifterX : -lifterX); put(I.lifter, l++, c.side, x, CAMV + E.base + E.roller + q + O.lifter, CAMV); }
    valves.forEach((w, j) => {
      const q = lifterLift(c, w.intake, a), d = q * E.ratio, x = c.x + w.x, arm = CAMV - w.pivot;
      if (w.intake) put(I.intake, ni++, c.side, x, face - d + O.valve, w.v); else put(I.exhaust, ne++, c.side, x, face - d + O.valve, w.v);
      put(I.spring, v, c.side, x, 341 + O.valve, w.v, 0, (part.SPRING - d) / part.SPRING); put(I.push, v, c.side, x, part.PUSH[0] + q + O.push, CAMV); put(I.rocker[j], i, c.side, x, part.PIVOT + O.rocker, w.pivot, -Math.asin(q / arm)); v++;
    });
  });
  for (const q of [I.piston, I.rings, I.rod, I.lifter, I.intake, I.exhaust, I.spring, I.push, ...I.rocker]) q.instanceMatrix.needsUpdate = true;
}
