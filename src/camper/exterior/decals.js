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

let carbon = null;
/** The rear stripe's film has a woven look: diagonal lines every 5 mm, only a little lighter than the black between them (5813). Texture coordinates are metres; from afar the lines average out in the smaller copies. */
export function carbonMat() {
  if (carbon) return carbon; const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), d = g.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const t = ((x + y) / N * 2) % 1, k = ((x - y + N) / N * 6) % 1, v = 150 + 66 * THREE.MathUtils.smoothstep(Math.sin(t * Math.PI * 2), -0.2, 0.9) * (0.75 + 0.25 * Math.sin(k * Math.PI * 2)); d.data.set([v, v, v * 1.02, 255], (y * N + x) * 4); }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / 0.0141, 1 / 0.0141); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  return (carbon = Object.assign(new THREE.MeshStandardMaterial({ color: 0x212326, map: t, roughness: 0.42, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { name: 'vinylCarbon' }));
}

/** Drape polygons (wall coordinates a, y) over a contoured wall. `uv`: gives every corner a place in a picture. */
function drape(wall, polys, material, { off = 0.0012, cell = 0.14, f, uv } = {}) {
  const pos = [], tex = [], flip = wall === 'left', [cx, cy] = Array.isArray(cell) ? cell : [cell, cell];
  const A = new THREE.Vector3();
  for (const s of shapesFrom(polys, f)) {
    const all = s.pts.concat(...s.holes);
    for (const tri of THREE.ShapeUtils.triangulateShape(s.pts, s.holes)) {
      const t = tri.map((i) => [all[i].x, all[i].y]);
      const x0 = Math.min(...t.map((p) => p[0])), x1 = Math.max(...t.map((p) => p[0])), y0 = Math.min(...t.map((p) => p[1])), y1 = Math.max(...t.map((p) => p[1]));
      for (let i = Math.floor(x0 / cx); i * cx < x1; i++) for (let j = Math.floor(y0 / cy); j * cy < y1; j++) {
        const q = clipCell(t, i * cx, (i + 1) * cx, j * cy, (j + 1) * cy);
        for (let k = 1; k < q.length - 1; k++) if (Math.abs((q[k][0] - q[0][0]) * (q[k + 1][1] - q[0][1]) - (q[k + 1][0] - q[0][0]) * (q[k][1] - q[0][1])) > 1e-9) for (const v of flip ? [q[0], q[k + 1], q[k]] : [q[0], q[k], q[k + 1]]) {
          A.copy(surfacePoint(wall, v[0], v[1], off)); pos.push(A.x, A.y, A.z); if (uv) tex.push(...uv(v[0], v[1]));
        }
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2)); g.computeVertexNormals();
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
    // carbon-look film: ribs 3.6 mm apart that rise to the right at 36 degrees (3129, 3128); the picture has them 5 mm apart at 45
    const weave = (a, y) => { const u = R ? a : -a, k = 4.985 / 3.6, c = Math.cos(9 * Math.PI / 180) * k, q = Math.sin(9 * Math.PI / 180) * k; return [u * c - y * q, u * q + y * c]; }, film = carbonMat();
    // the wall has a soft crease at x 0.48, where the seam begins to climb: the pieces end there, or the wall comes through the film
    group.add(drape(wall, PATHS.swoosh, film, { cell: [0.16, 0.14], uv: weave, f: (x, y) => [0.498 + (x - 0.414) * 0.9924 + (R ? 0 : 0.020), y - 0.008] }), drape(wall, PATHS.cabSwoosh, film, { uv: weave, f: (x, y) => [x + 0.045, y + 0.003] }), drape(wall, PATHS.goose, film, { cell: 0.5, uv: weave, f: (x, y) => [x + 0.015, y - 0.013] }));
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
  // one tall bilingual DANGER label on each side (3061, 5965): two red bars with a white triangle, small black text ranged left
  const danger = (g, W, H) => {
    g.fillStyle = '#8d8f90'; g.beginPath(); g.roundRect(0, 0, W, H, W * 0.07); g.fill(); g.fillStyle = '#ecebe8'; g.beginPath(); g.roundRect(1.5, 1.5, W - 3, H - 3, W * 0.066); g.fill();
    [[0.030, 'DANGER', ['All pilot lights, appliances, and their', 'igniters (see operating instructions)', 'shall be turned off before refueling of', 'motor fuel tanks and/or propane', 'containers.', 'Can cause ignition of flammable', 'vapors, which can lead to a fire or', 'explosion and result in death or', 'serious injury.']],
      [0.468, 'DANGER', ['Éteindre les veilleuses, les appareils', 'et leur dispositif d’allumage (voir les', 'instructions d’utilisation) avant le', 'remplissage des réservoirs de', 'carburant et (ou) des bouteilles de', 'propane.', 'L’avitaillement de carburant peut', 'causer l’inflammation spontanée de', 'vapeurs inflammables, ce qui peut', 'causer un incendie ou une explosion', 'et entraîner des blessures graves ou', 'la mort.']]].forEach(([y, head, body]) => {
      g.fillStyle = '#b02a22'; g.fillRect(W * 0.060, H * y, W * 0.880, H * 0.083); g.strokeStyle = '#4a1512'; g.lineWidth = 1.5; g.strokeRect(W * 0.060, H * y, W * 0.880, H * 0.083);
      g.fillStyle = '#f0efec'; g.textAlign = 'center'; g.font = `bold ${H * 0.069}px Arial, sans-serif`; g.fillText(head, W * 0.540, H * (y + 0.066), W * 0.500); g.beginPath(); g.moveTo(W * 0.170, H * (y + 0.068)); g.lineTo(W * 0.270, H * (y + 0.068)); g.lineTo(W * 0.220, H * (y + 0.012)); g.closePath(); g.fill(); g.fillStyle = '#b02a22'; g.font = `bold ${H * 0.044}px Arial, sans-serif`; g.fillText('!', W * 0.220, H * (y + 0.062));
      g.fillStyle = '#1b1b1c'; g.textAlign = 'left'; g.font = `600 ${H * 0.0325}px Arial, sans-serif`; body.forEach((t, i) => g.fillText(t, W * 0.062, H * (y + 0.119 + i * 0.0345), W * 0.88)); }); };
  wallDecal(group, 'left', 0.7125, 1.6466, 0.0810, 0.1240, danger, { pxPerM: 6500 }); wallDecal(group, 'right', 0.8050, 1.6510, 0.0800, 0.1220, danger, { pxPerM: 6500 });
  wallDecal(group, 'left', 1.2510, 1.5790, 0.0720, 0.0190, (g, W, H) => { g.fillStyle = '#9b9c9a'; g.fillRect(0, 0, W, H); g.fillStyle = '#efeeeb'; g.fillRect(2, 2, W - 4, H - 4); g.fillStyle = '#a3262a'; g.textAlign = 'center'; g.font = `bold ${H * 0.40}px "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif`; g.fillText('TIEDOWN USED FOR', W / 2, H * 0.44, W * 0.92); g.fillText('CHASSIS GROUND', W / 2, H * 0.86, W * 0.84); }, { pxPerM: 7000 });      // under the orange reflector (3061)
  { const d = group.children.at(-1).children[0]; d.rotation.x = 0.17; d.position.z = -0.0014; }      // the wall already begins to round off there
  wallDecal(group, 'rear', -0.750, 1.938, 0.1, 0.045, (g, W, H) => { g.fillStyle = '#fff'; g.fillRect(0, 0, W, H); g.fillStyle = '#e3a500'; g.fillRect(0, 0, W, H * 0.3); g.fillStyle = '#fff'; g.font = `bold ${H * 0.2}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('CAUTION', W / 2, H * 0.16, W * 0.9); g.fillStyle = '#222'; g.font = `${H * 0.085}px Arial`; ['CHECK HITCH', 'AND TIE-DOWNS', 'BEFORE TRAVEL'].forEach((t, i) => g.fillText(t, W / 2, H * (0.42 + i * 0.12), W * 0.92)); }, { pxPerM: 2400 });
  return {};
}
