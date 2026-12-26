// The inside of the Furrion oven, measured from 3101 (camera pose solved from the four corners of the opening, taken as 458 mm wide; the
// front rail of the rack then lies level to 2 mm). The opening is 416 mm wide (range-dims.js): everything is drawn at 458 and set to the width asked for. Three ledges pressed into each side wall, ONE chrome rack on the middle ones, and under it
// a black enamelled baffle over the burner with six slots along its front edge: there is no second rack. Millimetres: x from the centre line,
// y from the lip at the front, z ≤ 0 to the back. Heights were measured in an opening 232 mm high and stretch with h.
// Not visible in any photo, so inferred: the back wall, the holes and ledges further back, the second cross wire and the right-hand back stop.
import * as THREE from 'three';
import { mergeGeometries } from '../../../core/geomfast.js';
import { RoundedBoxGeometry } from '../../../core/geomfast.js';
import { fbm, heightToNormal, makeNoise, rng } from '../../../core/noise.js';
import { outline, rect, rolled, Solid } from './outline.js';

const LEDGES = [75, 127, 180], ON = 0, BEAD = { r: 9.5, out: 8, z0: -26, back: 40 };   // ledge heights; the rack lies on the lowest one, where the window shows the pizza from above
const RAIL = 2.2, WIRE = 1.6, FRONT = -36;                                             // radii of the frame and the rods; front rail behind the opening
const W0 = 458, H0 = 232;                                                              // the opening all numbers here belong to
const RODS = [18.75, 56.25, 93.75, 131.25, 168.75, 198];                               // ± from the middle: twelve rods, the outer gaps smaller
const TILE = 0.24, PIT = -14;                                                          // the floor drops 14 mm behind a flat border
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const circle = (x, z, r) => outline(rect(x - r, z - r, x + r, z + r, r), Math.PI / 10);

/** Little of the room gets into the oven and less under the baffle: a ramp that every vertex picks its own shade from (uv1.x), so that reflections are dimmed too. */
function shade() { const t = new THREE.DataTexture(Uint8Array.from({ length: 1024 }, (_, i) => (i % 4 === 3 ? 255 : i >> 2)), 256, 1); t.channel = 1; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; }
function dim(g, yB, deep, W = 1e9) {
  const P = g.attributes.position, a = new Float32Array(P.count * 2).fill(0.5);
  for (let i = 0; i < P.count; i++) { const z = P.getZ(i); a[i * 2] = P.getY(i) < yB - 1.8 ? 1 - 0.95 * smooth(-34, -125, z) : 1 - (1 - deep) * smooth(-20, -300, z); }
  for (let i = 0; i < P.count; i += 3) { const y = [0, 1, 2].map((j) => P.getY(i + j)), hi = Math.max(...y); if (hi < 1 && hi - Math.min(...y) > 0.01 && Math.abs(P.getX(i)) < W / 2 - 1) for (let j = 0; j < 3; j++) a[(i + j) * 2] = 0.4; }   // the brinks in the floor: seen edge-on they mirrored the room as a row of light dots
  g.setAttribute('uv1', new THREE.BufferAttribute(a, 2)); return g;
}

/** Very dark blue porcelain enamel (user): glossy, a little uneven, with fine pale flecks that melt into the black at arm's length. */
function enamel() {
  const n = 512, N = makeNoise(31), R = rng(8), c = document.createElement('canvas'), q = document.createElement('canvas'); c.width = c.height = q.width = q.height = n;
  const g = c.getContext('2d'), k = q.getContext('2d'), I = g.createImageData(n, n), J = k.createImageData(n, n), H = new Float32Array(n * n);
  for (let y = 0, i = 0; y < n; y++) for (let x = 0; x < n; x++, i++) {
    const u = x / n, v = y / n, a = fbm(N, u, v, { freqX: 5, freqY: 5, octaves: 4 }), b = N(u * 64, v * 64, 64, 64), o = i * 4;
    H[i] = b * 0.5 + a; const l = 21 + a * 7 + b * 1.5; I.data[o] = l * 0.72; I.data[o + 1] = l * 0.94; I.data[o + 2] = l * 1.52; I.data[o + 3] = 255;
    J.data[o] = 0; J.data[o + 1] = 255 * (0.30 + 0.16 * smooth(-0.1, 0.45, a) + 0.03 * b); J.data[o + 2] = 0; J.data[o + 3] = 255;
  }
  g.putImageData(I, 0, 0); k.putImageData(J, 0, 0);
  for (let i = 0; i < 900; i++) { const x = R() * n, y = R() * n, s = 0.4 + R() * R() * 1.0; g.fillStyle = `rgba(128,142,168,${0.08 + 0.22 * R() * R()})`; g.beginPath(); g.ellipse(x, y, s, s * (0.5 + R() * 0.5), R() * 3, 0, 7); g.fill(); }
  const e = document.createElement('canvas'); e.width = e.height = n; e.getContext('2d').putImageData(new ImageData(heightToNormal(H, n, n, 0.05), n, n), 0, 0);
  const T = (cv, srgb) => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };
  const ao = shade();
  return new THREE.MeshStandardMaterial({ name: 'ovenEnamel', map: T(c, true), roughnessMap: T(q), normalMap: T(e), roughness: 1, metalness: 0, aoMap: ao, emissiveMap: ao, emissive: 0x31456c, emissiveIntensity: 0 });      // it glows only for the oven's lamp: very dark blue, lit, stays so (user)
}

/** Side walls, roof and back in one skin, the ledges pressed out of it. */
function shell(W, H, D, ledges) {
  const RC = 24, RB = 16, side = [PIT - 2, 0, ...ledges.flatMap((y) => [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((t) => y + t * BEAD.r)), H - RC];
  const arc = [...Array(7).keys()].slice(1).map((i) => i / 7 * Math.PI / 2), S = [];   // cross-section from the lower left over the roof to the lower right: [x, y, outward x, y]
  for (const y of side) S.push([-W / 2, y, -1, 0]); for (const a of arc) S.push([-W / 2 + RC * (1 - Math.cos(a)) * 1, H - RC + RC * Math.sin(a), -Math.cos(a), Math.sin(a)]);
  S.push([-W / 2 + RC, H, 0, 1], [0, H, 0, 1]); for (let i = S.length - 2; i >= 0; i--) S.push([-S[i][0], S[i][1], -S[i][2], S[i][3]]);
  const zb = -D + BEAD.back, Z = [0, -10, ...[1, 0.75, 0.5, 0.25, 0, -0.6].map((t) => BEAD.z0 + t * BEAD.r), ...[0.6, 0, -0.25, -0.5, -0.75, -1].map((t) => zb + t * BEAD.r)].map((z) => [z, 0]);
  for (let i = 0; i <= 5; i++) { const a = i / 5 * Math.PI / 2; Z.push([-D + RB - RB * Math.sin(a), RB * (1 - Math.cos(a))]); }
  const P = [], I = [], m = S.length;
  for (const [z, o] of Z) for (const [x, y, nx, ny] of S) {
    let q = o; if (nx && !ny) for (const l of ledges) { const d = Math.hypot(y - l, Math.max(0, z - BEAD.z0, zb - z)) / BEAD.r; q += BEAD.out * (1 - smooth(0.3, 1, d)); }
    P.push(x - nx * q, y - ny * q, z);
  }
  for (let j = 0; j + 1 < Z.length; j++) for (let i = 0; i + 1 < m; i++) { const a = j * m + i, b = a + 1, c = a + m, d = c + 1; I.push(a, c, b, b, c, d); }
  const last = (Z.length - 1) * m, hub = P.length / 3; P.push(0, H / 2, -D); for (let i = 0; i < m; i++) I.push(last + i, hub, last + (i + 1) % m);   // the back, down to the floor
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}

/** Rows for Solid.wall: a soft S-shaped step from inset a, height ya to inset b, height yb. */
const step = (a, ya, b, yb, n = 7) => [...Array(n + 1).keys()].map((i) => { const t = i / n, s = 6 * t * (1 - t) * (yb - ya) / (b - a), l = Math.hypot(1, s); return [a + (b - a) * t, ya + (yb - ya) * t * t * (3 - 2 * t), Math.abs(s) / l, 1 / l]; });
const lip = (y, r = 1.2) => [[0, y - 5, 1, 0], [0, y - r, 1, 0], [r * 0.3, y - r * 0.3, 0.7, 0.7], [r, y, 0, 1]];

function floor(S, W, D) {
  const O = outline(rect(-W / 2, -D, W / 2, 0, 0)), pit = outline([[-W / 2 + 62, -D + 40, 14], [W / 2 - 62, -D + 40, 14], [W / 2 - 62, FRONT - 26, 30], [W / 2 - 88, FRONT - 3, 30], [-W / 2 + 88, FRONT - 3, 30], [-W / 2 + 62, FRONT - 26, 30]]);
  const edge = []; for (const s of [-1, 1]) for (const z of [-34, -76, -118]) edge.push(circle(s * (W / 2 - 29), z, 9)); const row = []; for (let i = -4; i <= 4; i++) row.push(circle(i * 37.7 * W / W0, -71, 9.2 * W / W0));
  const inner = pit.map(([x, z, a, b]) => [x - a * 6, z - b * 6, a, b]);
  S.face(O, [pit, ...edge], 0, 0); for (const h of edge) S.wall(h, lip(0).map(([o, ...r]) => [o - 1.2, ...r]), true); S.wall(pit, step(-6, PIT, 0, 0), true);
  S.face(inner, row, 0, PIT); for (const h of row) S.wall(h, lip(PIT).map(([o, ...r]) => [o - 1.2, ...r]), true);
}

/** The slotted plate over the burner: turned down 12 mm at the front, corners rounded. */
function baffle(S, y, W, D) {
  const k = W / W0, X = 216 * k, O = outline([[-X, -D + 24, 10], [X, -D + 24, 10], [X, FRONT, 24], [-X, FRONT, 24]]), H = [55, 109, 163].flatMap((x) => [-x * k, x * k]).map((x) => outline(rect(x - 17.5 * k, -63, x + 17.5 * k, -51, 5.8), Math.PI / 10));
  S.wall(O, rolled(y - 12, y, 2.6), false).face(O, H, 0, y - 1.6, -1); S.face(O.map(([x, z, a, b]) => [x - a * 2.6, z - b * 2.6, a, b]), H, 0, y); for (const h of H) S.wall(h, [[-1, y - 4, 1, 0], [-1, y - 1, 0.9, 0.44], [-0.4, y - 0.2, 0.44, 0.9], [0, y, 0, 1]], true);
}

/** Round rod along points [[x, y, z], …] with rounded corners. */
function rod(pts, r, bend = 5, seg = 26) {
  const V = pts.map((p) => new THREE.Vector3(...p)), C = new THREE.CurvePath(); let a = V[0];
  for (let i = 1; i < V.length; i++) { if (i === V.length - 1) { C.add(new THREE.LineCurve3(a, V[i])); break; } const p = V[i].clone().add(V[i - 1].clone().sub(V[i]).setLength(bend)), q = V[i].clone().add(V[i + 1].clone().sub(V[i]).setLength(bend)); C.add(new THREE.LineCurve3(a, p)); C.add(new THREE.QuadraticBezierCurve3(p, V[i], q)); a = q; }
  return new THREE.TubeGeometry(C, seg, r, 10);
}
function rack(W, D, y) {
  const G = [], x = W / 2 - 6.5, zb = -D + 36, O = outline(rect(-x, zb, x, FRONT, 14), Math.PI / 12), up = y + RAIL + WIRE - 0.5, P = [], N = [], I = [], k = 12;
  O.forEach(([px, pz, nx, nz]) => { for (let i = 0; i < k; i++) { const a = i / k * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); P.push(px + nx * c * RAIL, y + s * RAIL, pz + nz * c * RAIL); N.push(nx * c, s, nz * c); } });
  O.forEach((_, j) => { const n = (j + 1) % O.length; for (let i = 0; i < k; i++) { const a = j * k + i, b = j * k + (i + 1) % k, c = n * k + i, d = n * k + (i + 1) % k; I.push(a, b, c, b, d, c); } });
  const frame = new THREE.BufferGeometry(); frame.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); frame.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); frame.setIndex(I); G.push(frame);
  const L = FRONT + 1.5 - zb + 1.5; for (const q of RODS) for (const s of [-1, 1]) G.push(new THREE.CylinderGeometry(WIRE, WIRE, L, 12).rotateX(Math.PI / 2).translate(s * q * W / W0, up, (FRONT + zb) / 2));
  for (const z of [-145, -277]) G.push(new THREE.CylinderGeometry(RAIL * 0.9, RAIL * 0.9, 2 * x, 12).rotateZ(Math.PI / 2).translate(0, y, z));             // welded under the rods; its welds glint in 3101 at z = −145
  for (const s of [-1, 1]) G.push(rod([[193, 0], [193, 16], [126, 16], [126, 0]].map(([q, h]) => [s * q * W / W0, y + h, zb]), WIRE));                            // back stop, so nothing slides off
  return [mergeGeometries(G.map((g) => { g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; })), up + WIRE];
}

/** The gas burner: one tube from front to back along the middle, under the baffle, its front end at the igniter's holder. No photo shows it (or the oven alight): the
 * owner's words, 2026-12-24. Its small flames are drawn with the cooktop's (flames.js); what they throw on the floor is this faint patch, seen through the baffle's
 * slots and the gap round it. */
export const TUBE = { y: 22, r: 7, z0: -66, z1: -352 };
function floorGlow(W, D) {
  const n = 96, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), I = g.createImageData(n, n), h = TUBE.y - PIT / 2, at = (d, q) => q / Math.sqrt(q * q + d * d);
  for (let j = 0, o = 0; j < n; j++) for (let i = 0; i < n; i++, o += 4) { const x = ((i + 0.5) / n - 0.5) * W, z = -(j + 0.5) / n * D, d2 = h * h + x * x, e = 0.5 * h * h / d2 * (at(Math.sqrt(d2), TUBE.z0 - z) - at(Math.sqrt(d2), TUBE.z1 - z)); I.data[o] = I.data[o + 1] = I.data[o + 2] = 255 * Math.pow(e, 1 / 2.2); I.data[o + 3] = 255; }      // light of a line on a plane h below it
  g.putImageData(I, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ name: 'ovenFloorGlow', color: 0x000000, map: t, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false });
}

export function ovenInside({ w = 0.458, h = 0.30, d = 0.42 } = {}) {
  const root = new THREE.Group(); root.name = 'ovenInside'; const W = w * 1000, H = h * 1000, D = d * 1000, k = H / H0, ledges = LEDGES.map((y) => y * k), mm = (g) => g.scale(0.001, 0.001, 0.001);
  const add = (g, m, name, cast = true) => { const o = new THREE.Mesh(mm(g), m); o.name = name; o.castShadow = cast; o.receiveShadow = true; root.add(o); return o; };
  const S = new Solid(), wall = enamel(), yB = 54 * k; S.add(shell(W, H, D, ledges)); floor(S, W, D); baffle(S, yB, W, D); const g = S.geometry(), P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, t = 1 / (TILE * 1000);
  for (let i = 0; i < P.count; i += 3) { const a = [0, 1, 2].map((c) => Math.abs(N.array[i * 3 + c] + N.array[i * 3 + 3 + c] + N.array[i * 3 + 6 + c])), m = a.indexOf(Math.max(...a)); for (let j = i; j < i + 3; j++) U.setXY(j, (m === 0 ? P.getZ(j) : P.getX(j)) * t, (m === 1 ? -P.getZ(j) : P.getY(j)) * t); }   // enamel at true scale on every side
  add(dim(g, yB, 0.25, W), wall, 'ovenEnamel');
  add(new THREE.PlaneGeometry(W - 4, D - 4).rotateX(-Math.PI / 2).translate(0, PIT - 5.2, -D / 2), new THREE.MeshBasicMaterial({ name: 'ovenBelow', color: 0x010101 }), 'ovenBelow', false);   // the dark under the holes
  const zinc = [new RoundedBoxGeometry(30, 14, 10, 2, 0.8).translate(7, yB - 19, -49)]; for (const x of [-14, 4]) zinc.push(new THREE.CylinderGeometry(5, 5.6, 1, 20).translate(x, yB + 0.5, -61), new THREE.SphereGeometry(3.6, 16, 6, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(x, yB + 1, -61));
  zinc.push(new THREE.CylinderGeometry(TUBE.r, TUBE.r, TUBE.z0 - TUBE.z1, 14).rotateX(Math.PI / 2).translate(0, TUBE.y, (TUBE.z0 + TUBE.z1) / 2));
  // what holds what (inferred): the gas pipe comes in through the back wall and carries the burner, a stub at its front the holder, and the two screws hang the baffle on a tab of that
  zinc.push(new THREE.CylinderGeometry(4.5, 4.5, D + TUBE.z1 + 4, 10).rotateX(Math.PI / 2).translate(0, TUBE.y, (TUBE.z1 - D) / 2), new THREE.CylinderGeometry(3.5, 3.5, 16, 8).rotateX(Math.PI / 2).translate(0, TUBE.y, TUBE.z0 + 7), new THREE.BoxGeometry(10, 14, 1.6).translate(0, 25, -51.5), new THREE.BoxGeometry(24, 1.2, 24).translate(-4, yB - 12.6, -58));
  for (const x of [-14, 4]) zinc.push(new THREE.CylinderGeometry(2, 2, 12.5, 8).translate(x, yB - 6.4, -61));
  const blue = add(new THREE.PlaneGeometry(W - 4, D - 4).rotateX(-Math.PI / 2).translate(0, 0.6, -D / 2), floorGlow(W, D), 'ovenFloorGlow', false); blue.visible = false; blue.receiveShadow = false; blue.userData.noPick = blue.userData.noCast = true;
  add(mergeGeometries(zinc.map((q) => { q.deleteAttribute('uv'); return q.index ? q.toNonIndexed() : q; })), new THREE.MeshStandardMaterial({ name: 'ovenZinc', color: 0xa39d90, metalness: 0.85, roughness: 0.42 }), 'ovenBracket');   // the two screws and the holder of the igniter under them, and the burner
  const [wires, top] = rack(W, D, ledges[ON] + 7.1), chrome = add(dim(wires, -99, 0.45), new THREE.MeshStandardMaterial({ name: 'ovenChrome', color: 0xcdc8be, metalness: 1, roughness: 0.24, aoMap: wall.aoMap }), 'ovenRack');   // plated wire, a little yellowed by heat
  Object.assign(root.userData, { rackY: top / 1000, wall, rack: chrome, blue }); return root;
}
