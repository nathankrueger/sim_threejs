// Vinyl graphics and raised lettering. Outlines come from decal-paths.js (traced
// from the owner's photos). Vinyl is real geometry draped over the contoured
// shell, so edges stay crisp at any distance; the NORTHERN Lite letters are
// extruded gloss-black mouldings, as on the camper.
import { noseCaps, noseGaps, noseLite } from './nose-letters.js';
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { onWall, labelPlane } from './util.js';
import { clipCell, surfacePoint, roofRise } from './contour.js';
import * as PATHS from './decal-paths.js';

const C = CAMPER;

// ---------------------------------------------------------------------------
// Even-odd polygon set → shapes with holes
// ---------------------------------------------------------------------------
const toPts = (flat, f = (x, y) => [x, y]) => { const o = []; for (let i = 0; i < flat.length; i += 2) { const [x, y] = f(flat[i], flat[i + 1]); o.push(new THREE.Vector2(x, y)); } return o; };
function inside(p, poly) {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) if ((poly[i].y > p.y) !== (poly[j].y > p.y) && p.x < ((poly[j].x - poly[i].x) * (p.y - poly[i].y)) / (poly[j].y - poly[i].y) + poly[i].x) c = !c;
  return c;
}
/** polys: flat coordinate lists; f maps (x, y) into the target plane. */
export function shapesFrom(polys, f) {
  const P = polys.map((q) => toPts(q, f));
  const depth = P.map((q, i) => P.reduce((n, o, j) => n + (i !== j && inside(q[0], o) ? 1 : 0), 0));
  const out = [];
  P.forEach((q, i) => { if (depth[i] % 2 === 0) out.push({ i, pts: THREE.ShapeUtils.isClockWise(q) ? q.slice().reverse() : q, holes: [] }); });
  P.forEach((q, i) => { if (depth[i] % 2) { const o = out.find((s) => depth[s.i] === depth[i] - 1 && inside(q[0], P[s.i])); o?.holes.push(THREE.ShapeUtils.isClockWise(q) ? q : q.slice().reverse()); } });
  return out;
}
const asShape = (s) => { const sh = new THREE.Shape(s.pts); s.holes.forEach((h) => sh.holes.push(new THREE.Path(h))); return sh; };

let vinyl = null, gloss = null;
export const vinylMat = () => (vinyl ||= Object.assign(new THREE.MeshStandardMaterial({ color: 0x131416, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { name: 'vinylBlack' }));
const glossMat = () => (gloss ||= Object.assign(new THREE.MeshStandardMaterial({ color: 0x0b0b0c, roughness: 0.16 }), { name: 'letterGloss' }));

/** Drape polygons (wall coordinates a, y) over a contoured wall. */
function drape(wall, polys, material, { off = 0.0012, cell = 0.14, f } = {}) {
  const pos = [], nor = [], flip = wall === 'left';
  const A = new THREE.Vector3();
  for (const s of shapesFrom(polys, f)) {
    const all = s.pts.concat(...s.holes);
    for (const tri of THREE.ShapeUtils.triangulateShape(s.pts, s.holes)) {
      const t = tri.map((i) => [all[i].x, all[i].y]);
      const x0 = Math.min(...t.map((p) => p[0])), x1 = Math.max(...t.map((p) => p[0])), y0 = Math.min(...t.map((p) => p[1])), y1 = Math.max(...t.map((p) => p[1]));
      for (let i = Math.floor(x0 / cell); i * cell < x1; i++) for (let j = Math.floor(y0 / cell); j * cell < y1; j++) {
        const q = clipCell(t, i * cell, (i + 1) * cell, j * cell, (j + 1) * cell);
        for (let k = 1; k < q.length - 1; k++) if (Math.abs((q[k][0] - q[0][0]) * (q[k + 1][1] - q[0][1]) - (q[k + 1][0] - q[0][0]) * (q[k][1] - q[0][1])) > 1e-9) for (const v of flip ? [q[0], q[k + 1], q[k]] : [q[0], q[k], q[k + 1]]) {
          A.copy(surfacePoint(wall, v[0], v[1], off)); pos.push(A.x, A.y, A.z);
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals();
  const m = new THREE.Mesh(g, material); m.receiveShadow = true; m.userData.noCast = true;
  return m;
}
/** Flat vinyl in a local plane (door slab, window glass). */
export function flatDecal(polys, material, f) {
  const m = new THREE.Mesh(new THREE.ShapeGeometry(shapesFrom(polys, f).map(asShape)), material);
  m.receiveShadow = true; m.userData.noCast = true; return m;
}
/** Raised moulded letters. */
function raised(polys, depth, f, bevel = 0.0012) {
  const g = new THREE.ExtrudeGeometry(shapesFrom(polys, f).map(asShape), { depth: depth - bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelOffset: -bevel * 0.7, bevelSegments: 2, curveSegments: 1 });
  const m = new THREE.Mesh(g, glossMat()); m.castShadow = m.receiveShadow = true;
  return m;
}
const map = (polys, f) => polys.map((q) => { const o = []; for (let i = 0; i < q.length; i += 2) o.push(...f(q[i], q[i + 1])); return o; });

const WORD = 'NORTHERN', ADV = [0, 0.101, 0.176, 0.271, 0.341, 0.433, 0.517, 0.609], LITE = 0.722;
/** Horizontal italic wordmark, 0.932 m long, baseline 0, centred on x. */
const sideWord = () => [...WORD].flatMap((ch, i) => map(PATHS.caps[ch], (x, y) => [ADV[i] + x * 0.0905 - 0.466, y * 0.0905])).concat(map(PATHS.lite, (x, y) => [LITE + x * 0.0905 - 0.466, y * 0.0905]));
/** The nose wordmark (nose-letters.js), h = cap height, centred, baseline 0. */
function noseWord(h) {
  const out = []; let u = 0;
  [...WORD].forEach((ch, i) => { out.push(...map(noseCaps[ch].p, (x, y) => [x + u, y])); u += noseCaps[ch].w + noseGaps[i]; });
  out.push(...map(noseLite, (x, y) => [x + u, y]));
  const xs = out.flatMap((q) => q.filter((_, i) => i % 2 === 0)), a = Math.min(...xs), b = Math.max(...xs);
  return map(out, (x, y) => [(x - (a + b) / 2) * h, y * h]);
}

/** Place a printed label plane on a wall (small stickers). */
function wallDecal(group, wall, a, y, w, h, draw, opts) {
  const host = onWall(wall, a, y, 0.002), d = labelPlane(w, h, draw, opts);
  host.add(d); group.add(host); return d;
}

export function buildDecals(app, group) {
  // ----- nose wordmark: 12 mm thick letters on the sloped face (photos 8450, 2772) -----
  const N = C.noseProfile;
  const p7 = new THREE.Vector3(N.tip.x, N.tip.y, 0), p8 = new THREE.Vector3(N.upperFront.x, N.upperFront.y, 0);
  const Y = p8.clone().sub(p7).normalize(), Z = new THREE.Vector3(Y.y, -Y.x, 0), X = new THREE.Vector3(0, 0, -1);
  const nose = new THREE.Group();
  nose.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
  // 1.77 m from the N to the e and set on a gentle arch, the middle 34 mm above the ends (8450, fitted to the seam and the three middle lamps; user);
  // 14.5 cm capitals, each standing square to the arch; 11 mm thick black gloss
  const cap = 0.145, wide = 1.77, rise = 0.034, flat = noseWord(cap); let x0 = 9, x1 = -9; for (const l of flat) for (let i = 0; i < l.length; i += 2) { x0 = Math.min(x0, l[i]); x1 = Math.max(x1, l[i]); }
  const bend = (l) => { const o = []; for (let i = 0; i < l.length; i += 2) { const x = ((l[i] - x0) / (x1 - x0) - 0.5) * wide, y = l[i + 1], q = 2 * x / wide, k = -4 * rise * q / wide; o.push(x - y * k, y + rise * (1 - q * q)); } return o; };
  const word = raised(flat.map(bend), 0.0115, undefined, 0.0018), wp = word.geometry.attributes.position; word.name = 'noseWordmark';
  nose.position.copy(p7).lerp(p8, 0.381).addScaledVector(Z, -0.001);
  for (let i = 0; i < wp.count; i++) wp.setZ(i, wp.getZ(i) + roofRise(nose.position.x + Y.x * wp.getY(i), wp.getX(i)) * Z.y);      // the face bulges up toward the middle
  word.geometry.computeVertexNormals();
  nose.add(word); group.add(nose);

  // ----- both sides: wordmark, Limited Edition badge, swooshes, goose -----
  for (const wall of ['right', 'left']) {
    const R = wall === 'right', w = onWall(wall, R ? -1.250 : -1.288, 2.702, -0.001); w.add(raised(sideWord(), 0.0055)); group.add(w);
    const b = onWall(wall, -1.276, 2.590, 0.0005);
    const oval = (rx, ry, z, m, d) => { const e = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.02, d, 56), m); e.rotation.x = Math.PI / 2; e.scale.set(rx, 1, ry); e.position.z = z; b.add(e); };
    oval(0.103, 0.0365, 0.0015, new THREE.MeshStandardMaterial({ color: 0x2a2b2d, roughness: 0.35, metalness: 0.4 }), 0.003);
    oval(0.0975, 0.032, 0.0036, new THREE.MeshStandardMaterial({ color: 0xb4b7ba, roughness: 0.42, metalness: 0.35 }), 0.004);
    const le = flatDecal(PATHS.limitedEdition, vinylMat(), (x, y) => [(x + 1.333) * 0.86, (y - 2.6295) * 0.72]); le.position.z = 0.0062; b.add(le);
    group.add(b);
    // the traced outlines were laid on the camper as it was drawn before; moved to where their tips really are (5546, 2824, 9458, 5683)
    group.add(drape(wall, PATHS.swoosh, vinylMat(), { f: (x, y) => [0.498 + (x - 0.414) * 0.9924 + (R ? 0 : 0.020), y - 0.008] }), drape(wall, PATHS.cabSwoosh, vinylMat(), { f: (x, y) => [x + 0.045, y + 0.003] }), drape(wall, PATHS.goose, vinylMat(), { cell: 0.5, f: (x, y) => [x + 0.015, y - 0.013] }));
  }

  // ----- rear wall: swoosh either side of the door, vertical letters, model text -----
  group.add(drape('rear', PATHS.rearSwoosh, vinylMat(), { cell: 0.05, f: (x, y) => [x, y + 0.045] }), drape('rear', PATHS.rearSwooshLeft, vinylMat(), { cell: 0.5, f: (x, y) => [x + 0.045, y + 0.010] }));
  const vw = onWall('rear', 0.76, 0, -0.001);
  const capAt = [0.732, 0.735, 0.737, 0.747, 0.734, 0.738, 0.737, 0.734].map((x, i) => [x, 3.045 - 0.090 * i]);
  vw.add(raised([...WORD].flatMap((ch, i) => map(PATHS.caps[ch], (x, y) => [capAt[i][0] + x * 0.0835 - 0.76, capAt[i][1] + y * 0.0835])).concat(map(PATHS.lite, (x, y) => [0.685 + x * 0.0850 - 0.76, 2.286 + y * 0.0850])), 0.0055));
  group.add(vw);
  group.add(drape('rear', PATHS.modelText, vinylMat(), { cell: 0.5, f: (x, y) => [x + 0.015, y + 0.085] }));
  wallDecal(group, 'rear', 0.777, 1.053, 0.15, 0.028, (g, W, H) => {
    g.fillStyle = '#161616'; g.textAlign = 'center'; g.font = `600 ${H * 0.3}px Arial, Helvetica, sans-serif`; g.fillText('rvcentermontana.com', W / 2, H * 0.34);
    g.font = `600 ${H * 0.42}px Arial, Helvetica, sans-serif`; g.fillText('BELGRADE, MT', W / 2, H * 0.88);
  }, { pxPerM: 2600 });
  // certification labels between ladder and door (photo 5813)
  const oval2 = onWall('rear', -0.323, 1.985, 0.001);
  { const m = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.002, 40), new THREE.MeshStandardMaterial({ color: 0x9a9da1, metalness: 0.7, roughness: 0.4 })); m.rotation.x = Math.PI / 2; m.scale.set(0.064, 1, 0.027); m.position.z = 0.001; oval2.add(m);
    const t = labelPlane(0.12, 0.05, (g, W, H) => { g.fillStyle = '#1b1c1e'; g.beginPath(); g.ellipse(W / 2, H / 2, W * 0.45, H * 0.4, 0, 0, 7); g.fill(); g.fillStyle = '#d9dbdd'; g.textAlign = 'center'; g.font = `700 ${H * 0.24}px Arial`; g.fillText('NORTHERN LITE', W / 2, H * 0.58); }, { pxPerM: 2400 }); t.position.z = 0.0024; oval2.add(t); }
  group.add(oval2);
  const dark = (a, y, w, h, lines) => wallDecal(group, 'rear', a, y, w, h, (g, W, H) => { g.fillStyle = '#17181a'; g.fillRect(0, 0, W, H); g.fillStyle = '#c9cbcd'; g.textAlign = 'center'; lines.forEach((t, i) => { g.font = `600 ${(H * 0.62) / lines.length}px Arial`; g.fillText(t, W / 2, H * (i + 0.78) / lines.length, W * 0.9); }); }, { pxPerM: 2200 });
  dark(-0.323, 1.942, 0.075, 0.026, ['KELOWNA BC']);
  dark(-0.517, 1.942, 0.095, 0.066, ['RVIA', 'NFPA 1192', 'ANSI A119.2', 'CSA Z240']);

  // ----- warning / info stickers -----
  const sticker = (wall, a, y, w, h, head, body, headColor = '#c8161d') =>
    wallDecal(group, wall, a, y, w, h, (g, W, H) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      g.fillStyle = headColor; g.fillRect(0, 0, W, H * 0.3);
      g.fillStyle = '#fff'; g.font = `bold ${H * 0.2}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(head, W / 2, H * 0.16, W * 0.9);
      g.fillStyle = '#222'; g.font = `${H * 0.085}px Arial`;
      body.forEach((t, i) => g.fillText(t, W / 2, H * (0.42 + i * 0.12), W * 0.92));
    }, { pxPerM: 2400 });
  const P = OPENINGS.compartments.propane;
  sticker('right', P.x[0] - 0.05, P.y[0] + 0.18, 0.045, 0.06, 'DANGER', ['LP GAS', 'CYLINDERS', 'SHUT OFF', 'WHEN', 'REFUELING']);
  sticker('right', P.x[0] - 0.05, P.y[0] + 0.1, 0.045, 0.06, 'DANGER', ['DO NOT', 'STORE', 'GASOLINE', 'IN THIS', 'COMPT.']);
  const WH = OPENINGS.compartments.waterHeater;
  // two red DANGER labels low beside the water heater (3061)
  sticker('left', WH.x[0] - 0.062, WH.y[0] + 0.110, 0.050, 0.052, 'DANGER', ['ALL PILOT LIGHTS,', 'APPLIANCES AND IGNITERS', 'MUST BE TURNED OFF', 'BEFORE REFUELING.']);
  sticker('left', WH.x[0] - 0.062, WH.y[0] + 0.052, 0.050, 0.052, 'DANGER', ['TOUTES LES VEILLEUSES', 'DOIVENT ÊTRE ÉTEINTES', 'AVANT DE FAIRE', 'LE PLEIN.']);
  sticker('rear', -0.750, 1.938, 0.1, 0.045, 'CAUTION', ['CHECK HITCH', 'AND TIE-DOWNS', 'BEFORE TRAVEL'], '#e3a500');
  return {};
}
