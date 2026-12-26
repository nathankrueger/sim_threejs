// Vinyl graphics and raised lettering. Outlines come from decal-paths.js (traced
// from the owner's photos). Vinyl is real geometry draped over the contoured
// shell, so edges stay crisp at any distance; the NORTHERN Lite letters are
// extruded gloss-black mouldings, as on the camper.
import { noseCaps, noseGaps, noseLite } from './nose-letters.js';
import * as THREE from 'three';
import { CAMPER } from '../../layout.js';
import { onWall, labelPlane } from './util.js';
import { clipCell, surfacePoint, roofRise, stepAt, stepFrom } from './contour.js';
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

// where the rear wall's skin has its corners across the two steps (zFix in contour.js), counted from the leaning step (stepAt there): cut there, a decal lies on it exactly
const REAR_COLS = [-9, -0.68, -0.665, -0.660, -0.655, -0.64, -0.625, -0.620, -0.615, -0.56, 0.605, 0.610, 0.615, 0.627, 0.64, 0.645, 0.650, 0.655, 0.665, 0.68, 0.695, 0.72, 0.8, 9];
/** Drape polygons (wall coordinates a, y) over a contoured wall. `uv`: gives every corner a place in a picture. */
function drape(wall, polys, material, { off = 0.0012, cell = 0.14, f, uv } = {}) {
  const pos = [], tex = [], flip = wall === 'left', cols = wall === 'rear' && REAR_COLS, [cx, cy] = Array.isArray(cell) ? cell : [cell, cell];
  const A = new THREE.Vector3();
  const up = cols ? stepFrom : (a) => a, back = cols ? stepAt : (a) => a;      // from the wall to the upright columns and back
  for (const s of shapesFrom(polys, f)) {
    const all = s.pts.concat(...s.holes);
    for (const tri of THREE.ShapeUtils.triangulateShape(s.pts, s.holes)) {
      const t = tri.map((i) => [up(all[i].x, all[i].y), all[i].y]);
      const x0 = Math.min(...t.map((p) => p[0])), x1 = Math.max(...t.map((p) => p[0])), y0 = Math.min(...t.map((p) => p[1])), y1 = Math.max(...t.map((p) => p[1]));
      const cells = cols ? cols.slice(1).map((b, i) => [cols[i], b, -9, 9]).filter(([a, b]) => a < x1 && b > x0) : []; if (!cols) for (let i = Math.floor(x0 / cx); i * cx < x1; i++) for (let j = Math.floor(y0 / cy); j * cy < y1; j++) cells.push([i * cx, (i + 1) * cx, j * cy, (j + 1) * cy]);
      for (const c of cells) {
        const q = clipCell(t, ...c);
        for (let k = 1; k < q.length - 1; k++) if (Math.abs((q[k][0] - q[0][0]) * (q[k + 1][1] - q[0][1]) - (q[k + 1][0] - q[0][0]) * (q[k][1] - q[0][1])) > 1e-9) for (const v of flip ? [q[0], q[k + 1], q[k]] : [q[0], q[k], q[k + 1]]) {
          const a = back(v[0], v[1]); A.copy(surfacePoint(wall, a, v[1], off)); pos.push(A.x, A.y, A.z); if (uv) tex.push(...uv(a, v[1]));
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

/** KELOWNA BC: the tracing of 5813 lost the thin strokes of these small letters. Drawn after the close photo 3059 (wide slanted slab serifs), each letter where the tracing has it. */
function kelowna(g, traced, at, U, Y, k) {
  const T = 0.195, t = 0.10, bar = (a, b, y, h = 0.088) => g.fillRect(a, y, b - a, h), line = (x0, y0, x1, y1, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }, stem = (x) => g.fillRect(x, 0, T, 1);
  const L = {
    K: [0.6008, () => { stem(0.12); bar(0, 0.42, 0); bar(0, 0.42, 0.912); line(0.29, 0.38, 0.84, 0.96, 0.085); line(0.47, 0.58, 0.88, 0.03, T); bar(0.66, 1.04, 0); bar(0.66, 1.00, 0.93); }],
    E: [0.6310, () => { stem(0.10); bar(0, 0.95, 0); bar(0, 0.92, 0.93); bar(0.85, 0.95, 0, 0.32); bar(0.84, 0.92, 0.70, 0.3); bar(0.27, 0.64, 0.47); bar(0.57, 0.64, 0.35, 0.31); }],
    L: [0.6588, () => { stem(0.10); bar(0, 0.42, 0.912); bar(0, 0.82, 0); bar(0.72, 0.82, 0, 0.36); }],
    O: [0.6844, () => { g.beginPath(); g.ellipse(0.45, 0.5, 0.46, 0.52, 0, 0, 7); g.ellipse(0.45, 0.5, 0.29, 0.44, 0, 0, 7); g.fill('evenodd'); }],
    W: [0.7139, () => { bar(0, 0.38, 0.93); bar(0.50, 0.88, 0.93); bar(1.06, 1.40, 0.93); line(0.17, 0.97, 0.42, 0, T); line(0.42, 0.02, 0.68, 0.97, t); line(0.68, 0.97, 0.93, 0, T); line(0.94, 0.02, 1.23, 0.97, t); }],
    N: [0.7503, () => { line(0.20, 0, 0.20, 1, t); line(0.17, 0.98, 0.84, 0.02, T); line(0.87, 0, 0.87, 1, t); bar(0, 0.40, 0); bar(0, 0.24, 0.93); bar(0.68, 1.06, 0.93); }],
    A: [0.7793, () => { line(0.14, 0.03, 0.47, 0.98, t); line(0.46, 1, 0.80, 0.03, T); bar(0.25, 0.68, 0.28); bar(0, 0.31, 0); bar(0.60, 0.98, 0); }],
    B: [0.8240, () => { bar(0, 0.12, 0); bar(0, 0.12, 0.93); g.beginPath(); g.moveTo(0.10, 1); g.lineTo(0.55, 1); g.bezierCurveTo(0.88, 1, 0.88, 0.53, 0.58, 0.52); g.bezierCurveTo(0.98, 0.50, 0.98, 0, 0.58, 0); g.lineTo(0.10, 0); g.closePath(); g.moveTo(0.27, 0.93); g.lineTo(0.50, 0.93); g.bezierCurveTo(0.68, 0.93, 0.68, 0.56, 0.50, 0.56); g.lineTo(0.27, 0.56); g.closePath(); g.moveTo(0.27, 0.49); g.lineTo(0.54, 0.49); g.bezierCurveTo(0.76, 0.49, 0.76, 0.07, 0.54, 0.07); g.lineTo(0.27, 0.07); g.closePath(); g.fill('evenodd'); }],
    C: [0.8522, () => { g.beginPath(); g.ellipse(0.45, 0.5, 0.46, 0.52, 0, 0.72, Math.PI * 2 - 0.72); g.ellipse(0.49, 0.5, 0.31, 0.44, 0, Math.PI * 2 - 0.80, 0.80, true); g.fill(); bar(0.74, 0.83, 0.64, 0.36); }] };
  const all = traced.flatMap((q) => { const o = []; for (let i = 0; i < q.length; i += 2) o.push([q[i], q[i + 1]]); return o; });
  for (const [x0, draw] of Object.values(L)) { const own = all.filter(([x]) => x > x0 - 0.001 && x < x0 + 0.020), base = Math.min(...own.map(([, y]) => y)), [a, y] = at(x0, base); g.save(); g.transform(k * 0.0228, 0, 0.30 * k * 0.0176, -k * 0.0176, U(a), Y(y)); draw(); g.restore(); }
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
    // badge, 30.4 x 10.1 cm (2824, 1370, 9458; both sides alike): dark edge, a thin bright ring, a face of brushed grey that darkens toward the ring, black script with a pale outline
    const b = onWall(wall, -1.262, 2.592, 0.0005);
    { const e = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.01, 0.0040, 56), new THREE.MeshStandardMaterial({ color: 0x6d6f72, roughness: 0.42, metalness: 0.35 })); e.rotation.x = Math.PI / 2; e.scale.set(0.1508, 1, 0.0493); e.position.z = 0.0010; b.add(e); }
    const face = labelPlane(0.3040, 0.1010, (g, W, H) => {      // edge and ring are in the picture too: as geometry they were black dashes from a few metres
      const k = W / 0.3040, el = (rx, ry) => { g.beginPath(); g.ellipse(W / 2, H / 2, rx * k, ry * k, 0, 0, 7); }, q = g.createRadialGradient(0, 0, 0, 0, 0, 0.5); for (const [t, c] of [[0, '#a0a2a5'], [0.52, '#97999c'], [0.80, '#737578'], [1, '#434548']]) q.addColorStop(t, c);
      el(0.1518, 0.0503); g.fillStyle = '#2c2d2f'; g.fill(); el(0.1498, 0.0483); g.fillStyle = '#b6b9bc'; g.fill(); g.save(); el(0.1478, 0.0463); g.clip(); g.translate(W / 2, H * 0.52); g.scale(0.2956 * k, 0.0926 * k); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore();
      const pen = (col, wide) => { g.strokeStyle = col; g.lineCap = g.lineJoin = 'round'; for (const [w, ...q] of PATHS.limitedEdition) { const n = q.length / 2, P = (i) => { i = Math.max(0, Math.min(n - 1, i)); return [W / 2 + q[i * 2] * k, H / 2 - q[i * 2 + 1] * k]; };
        g.lineWidth = (w + wide) * k; g.beginPath(); g.moveTo(...P(0)); for (let i = 0; i + 1 < n; i++) { const [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)]; g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, ...c); } g.stroke(); } };
      pen('rgba(200,203,206,0.18)', 0.0024); pen('#121315', 0.0008); }, { pxPerM: 2400, pad: 0.014 });
    face.position.z = 0.0032; b.add(face);
    group.add(b);
    // the traced outlines were laid on the camper as it was drawn before; moved to where their tips really are (5546, 2824, 9458, 5683)
    // carbon-look film: ribs 3.6 mm apart that rise to the right at 36 degrees (3129, 3128); the picture has them 5 mm apart at 45
    const weave = (a, y) => { const u = R ? a : -a, k = 4.985 / 3.6, c = Math.cos(9 * Math.PI / 180) * k, q = Math.sin(9 * Math.PI / 180) * k; return [u * c - y * q, u * q + y * c]; }, film = carbonMat();
    // round x 0.48, where the seam begins to climb, the wall bends: pieces of 8 cm, or it comes through the film
    group.add(drape(wall, PATHS.swoosh, film, { cell: [0.08, 0.14], uv: weave, f: (x, y) => [0.498 + (x - 0.414) * 0.9924 + (R ? 0 : 0.020), y - 0.008] }), drape(wall, PATHS.cabSwoosh, film, { uv: weave, f: (x, y) => [x + 0.045, y + 0.003] }), drape(wall, PATHS.goose, film, { cell: 0.5, uv: weave, f: (x, y) => [x + 0.015, y - 0.013] }));
  }

  // ----- rear wall: swoosh either side of the door, vertical letters, model text -----
  group.add(drape('rear', [...PATHS.rearSwoosh, ...PATHS.rearSwooshLeft], carbonMat(), { uv: (a, y) => [a, y] }));
  const vw = onWall('rear', 0.76, 0, -0.001);
  const capAt = [0.732, 0.735, 0.737, 0.747, 0.734, 0.738, 0.737, 0.734].map((x, i) => [x, 3.045 - 0.090 * i]);
  vw.add(raised([...WORD].flatMap((ch, i) => map(PATHS.caps[ch], (x, y) => [capAt[i][0] + x * 0.0835 - 0.76, capAt[i][1] + y * 0.0835])).concat(map(PATHS.lite, (x, y) => [0.685 + x * 0.0850 - 0.76, 2.286 + y * 0.0850])), 0.0055));
  group.add(vw);
  // model name, maker's town and the dealer's mark: printed from the traced outlines as one picture, laid over the step in the wall. As shapes of their own the thin strokes of KELOWNA BC broke into pieces
  { const [a0, a1, y0, y1] = [0.525, 0.930, 1.045, 1.310], at = (x, y) => [0.9185 + (x - 0.9168) * 0.935, 1.2965 + (y - 1.2182) * 0.90];
    const lab = labelPlane(a1 - a0, y1 - y0, (g, W, H) => { const U = (a) => (a - a0) / (a1 - a0) * W, Y = (y) => (y1 - y) / (y1 - y0) * H, ink = '#121315', k = W / (a1 - a0); g.fillStyle = g.strokeStyle = ink; g.lineJoin = 'round';
      const path = (Q) => { g.beginPath(); for (const q of Q) { for (let i = 0; i < q.length; i += 2) { const [a, y] = at(q[i], q[i + 1]); i ? g.lineTo(U(a), Y(y)) : g.moveTo(U(a), Y(y)); } g.closePath(); } g.fill('evenodd'); };
      const town = (q) => q[1] > 1.074 && q[1] < 1.108; path(PATHS.modelText.filter((q) => !town(q))); g.lineWidth = 0.00065 * k; g.stroke(); kelowna(g, PATHS.modelText.filter(town), at, U, Y, k);
      g.textAlign = 'left'; g.textBaseline = 'alphabetic'; const print = (t, a, b, y, h, w) => { g.font = `${w} ${h * k}px Arial, Helvetica, sans-serif`; const f = (b - a) * k / g.measureText(t).width; g.save(); g.translate(U(a), Y(y)); g.scale(f, 1); g.fillText(t, 0, 0); g.lineWidth = 0.0006 * k; g.strokeText(t, 0, 0); g.restore(); };
      print('rvcentermontana.com', 0.7330, 0.8420, 1.0745, 0.0105, 600); print('BELGRADE, MT', 0.7170, 0.8135, 1.0568, 0.0148, 700); }, { pxPerM: 2600, pad: 0.014 }), [pa, pb] = lab.userData.uvPad;
    const m = drape('rear', [[a0, y0, a1, y0, a1, y1, a0, y1]], lab.material, { uv: (a, y) => [pa + (1 - 2 * pa) * (a - a0) / (a1 - a0), pb + (1 - 2 * pb) * (y - y0) / (y1 - y0)] }); lab.geometry.dispose(); group.add(m); }
  // certification labels between ladder and door (5813, 5911, 8330). Nothing on them can be read in a photo but where their lines and fields are, so that is what is drawn
  const lines = (g, W, H, L) => { for (const [x0, x1, y, h, c = 0.45] of L) { g.fillStyle = `rgba(214,215,214,${c})`; g.fillRect(x0 * W, (y - h / 2) * H, (x1 - x0) * W, h * H); } };
  const words = (g, W, H, L, col) => { g.fillStyle = col; for (const [x0, x1, y, h] of L) for (let x = x0, i = 0; x < x1 - 0.01; i++) { const w = Math.min(x1 - x, 0.05 + 0.055 * ((i * 7 + 3) % 5) / 4); g.fillRect(x * W, (y - h / 2) * H, w * W, h * H); x += w + 0.013; } };
  { const o = onWall('rear', -0.3235, 1.9885, 0.0005), el = (rx, ry, z, d, m) => { const e = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.015, d, 44), m); e.rotation.x = Math.PI / 2; e.scale.set(rx, 1, ry); e.position.z = z; o.add(e); };      // the maker's oval badge: black edge, bright ring, dark field with raised letters
    el(0.0645, 0.0245, 0.001, 0.002, new THREE.MeshStandardMaterial({ color: 0x0d0d0e, roughness: 0.5 })); el(0.0620, 0.0222, 0.0022, 0.0018, new THREE.MeshStandardMaterial({ color: 0xc9cbca, metalness: 0.75, roughness: 0.3 })); el(0.0565, 0.0182, 0.0028, 0.0018, new THREE.MeshStandardMaterial({ color: 0x8d8e88, metalness: 0.5, roughness: 0.42 }));
    const t = labelPlane(0.112, 0.036, (g, W, H) => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#23241f'; g.font = `700 ${H * 0.34}px Georgia, serif`; g.fillText('N o r t h e r n  L i t e', W / 2, H * 0.50, W * 0.90); for (const [x, y] of [[0.29, 0.21], [0.39, 0.15], [0.5, 0.13], [0.61, 0.15], [0.71, 0.21]]) { g.beginPath(); g.arc(W * x, H * y, H * 0.055, 0, 7); g.fill(); } g.globalAlpha = 0.5; g.fillRect(W * 0.24, H * 0.77, W * 0.52, H * 0.045); g.fillRect(W * 0.32, H * 0.88, W * 0.36, H * 0.04); }, { pxPerM: 3000 }); t.position.z = 0.0040; o.add(t); group.add(o); }
  wallDecal(group, 'rear', -0.3230, 1.9475, 0.0765, 0.0268, (g, W, H) => { g.fillStyle = '#0f0f11'; g.fillRect(0, 0, W, H); lines(g, W, H, [[0.23, 0.58, 0.28, 0.10, 0.5], [0.63, 0.74, 0.35, 0.30, 0.16]]); words(g, W, H, [[0.05, 0.92, 0.78, 0.13]], 'rgba(200,201,200,0.42)'); g.fillStyle = '#c9cac8'; for (const x of [0.055, 0.945]) { g.beginPath(); g.arc(W * x, H * 0.44, H * 0.09, 0, 7); g.fill(); } }, { pxPerM: 2600 });
  wallDecal(group, 'rear', -0.5150, 1.9470, 0.0985, 0.0680, (g, W, H) => { g.fillStyle = '#e9e9e6'; g.fillRect(0, 0, W, H); g.fillStyle = '#121214'; g.fillRect(W * 0.012, H * 0.018, W * 0.976, H * 0.964);
    words(g, W, H, [[0.30, 0.68, 0.09, 0.05], [0.34, 0.66, 0.17, 0.035]], 'rgba(208,209,208,0.5)'); lines(g, W, H, [[0.03, 0.43, 0.262, 0.085, 0.95], [0.03, 0.39, 0.505, 0.075, 0.95], [0.03, 0.39, 0.602, 0.075, 0.95], [0.46, 0.60, 0.705, 0.085, 0.95], [0.03, 0.48, 0.920, 0.075, 0.95]]);
    words(g, W, H, [[0.05, 0.89, 0.385, 0.055], [0.42, 0.97, 0.525, 0.04], [0.42, 0.97, 0.625, 0.04], [0.05, 0.42, 0.715, 0.035], [0.63, 0.89, 0.735, 0.04], [0.05, 0.42, 0.835, 0.03], [0.51, 0.95, 0.905, 0.055]], 'rgba(205,206,206,0.5)'); }, { pxPerM: 2600 });
  { const seal = wallDecal(group, 'rear', -0.5355, 1.8740, 0.0510, 0.0680, (g, W, H) => { const el = (k, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(W / 2, H / 2, W * k, H * k * 0.985, 0, 0, 7); g.fill(); }; el(0.498, '#7f8083'); el(0.462, '#e2e2df'); el(0.420, '#111113');
      words(g, W, H, [[0.24, 0.76, 0.21, 0.05], [0.20, 0.80, 0.30, 0.05], [0.16, 0.84, 0.43, 0.10]], 'rgba(200,201,201,0.42)'); words(g, W, H, [[0.21, 0.79, 0.59, 0.075]], 'rgba(232,232,230,0.85)'); words(g, W, H, [[0.38, 0.62, 0.655, 0.035], [0.35, 0.65, 0.745, 0.05], [0.37, 0.67, 0.815, 0.045]], 'rgba(200,201,201,0.42)'); }, { pxPerM: 2600 }); seal.name = 'rearSeal'; }
  wallDecal(group, 'rear', -0.7430, 1.9360, 0.0970, 0.0500, (g, W, H) => { g.fillStyle = '#f0f0ed'; g.fillRect(0, 0, W, H); g.fillStyle = '#d9b73a'; g.fillRect(0, 0, W, H * 0.20); words(g, W, H, [[0.32, 0.72, 0.10, 0.10]], '#3b2c10'); words(g, W, H, [[0.03, 0.90, 0.27, 0.05], [0.03, 0.89, 0.40, 0.05], [0.03, 0.79, 0.49, 0.05], [0.03, 0.34, 0.58, 0.045], [0.03, 0.90, 0.67, 0.05], [0.03, 0.86, 0.76, 0.05], [0.03, 0.58, 0.85, 0.045]], '#4a4a4d'); }, { pxPerM: 2600 });      // a warning under a yellow heading, and a smaller white label below it
  wallDecal(group, 'rear', -0.7415, 1.8880, 0.0500, 0.0320, (g, W, H) => { g.fillStyle = '#f0f0ed'; g.fillRect(0, 0, W, H); words(g, W, H, [[0.06, 0.82, 0.17, 0.10], [0.02, 0.86, 0.36, 0.10], [0.10, 0.82, 0.54, 0.10], [0.14, 0.76, 0.84, 0.10]], '#3d3e40'); }, { pxPerM: 2600 });

  // ----- warning / info stickers -----
  // one tall bilingual DANGER label on each side (3061, 5965): two red bars with a white triangle, small black text ranged left
  const danger = (g, W, H) => {
    g.fillStyle = '#8d8f90'; g.beginPath(); g.roundRect(0, 0, W, H, W * 0.07); g.fill(); g.fillStyle = '#ecebe8'; g.beginPath(); g.roundRect(1.5, 1.5, W - 3, H - 3, W * 0.066); g.fill();
    [[0.030, 'DANGER', ['All pilot lights, appliances, and their', 'igniters (see operating instructions)', 'shall be turned off before refueling of', 'motor fuel tanks and/or propane', 'containers.', 'Can cause ignition of flammable', 'vapors, which can lead to a fire or', 'explosion and result in death or', 'serious injury.']],
      [0.468, 'DANGER', ['Éteindre les veilleuses, les appareils', 'et leur dispositif d’allumage (voir les', 'instructions d’utilisation) avant le', 'remplissage des réservoirs de', 'carburant et (ou) des bouteilles de', 'propane.', 'L’avitaillement de carburant peut', 'causer l’inflammation spontanée de', 'vapeurs inflammables, ce qui peut', 'causer un incendie ou une explosion', 'et entraîner des blessures graves ou', 'la mort.']]].forEach(([y, head, body]) => {
      g.fillStyle = '#b02a22'; g.fillRect(W * 0.060, H * y, W * 0.880, H * 0.083); g.strokeStyle = '#4a1512'; g.lineWidth = 1.5; g.strokeRect(W * 0.060, H * y, W * 0.880, H * 0.083);
      g.fillStyle = '#f0efec'; g.textAlign = 'center'; g.font = `bold ${H * 0.069}px Arial, sans-serif`; g.fillText(head, W * 0.540, H * (y + 0.066), W * 0.500); g.beginPath(); g.moveTo(W * 0.170, H * (y + 0.068)); g.lineTo(W * 0.270, H * (y + 0.068)); g.lineTo(W * 0.220, H * (y + 0.012)); g.closePath(); g.fill(); g.fillStyle = '#b02a22'; g.font = `bold ${H * 0.044}px Arial, sans-serif`; g.fillText('!', W * 0.220, H * (y + 0.062));
      g.fillStyle = '#1b1b1c'; g.textAlign = 'left'; g.font = `600 ${H * 0.0325}px Arial, sans-serif`; body.forEach((t, i) => g.fillText(t, W * 0.062, H * (y + 0.119 + i * 0.0345), W * 0.88)); }); };
  wallDecal(group, 'left', 0.7125, 1.6466, 0.0810, 0.1240, danger, { pxPerM: 5000 }); wallDecal(group, 'right', 0.8050, 1.6510, 0.0800, 0.1220, danger, { pxPerM: 5000 });
  wallDecal(group, 'left', 1.2330, 1.5880, 0.0700, 0.0186, (g, W, H) => { g.fillStyle = '#9b9c9a'; g.fillRect(0, 0, W, H); g.fillStyle = '#efeeeb'; g.fillRect(2, 2, W - 4, H - 4); g.fillStyle = '#a3262a'; g.textAlign = 'center'; g.font = `bold ${H * 0.40}px "Arial Narrow", "Liberation Sans Narrow", Arial, sans-serif`; g.fillText('TIEDOWN USED FOR', W / 2, H * 0.44, W * 0.92); g.fillText('CHASSIS GROUND', W / 2, H * 0.86, W * 0.84); }, { pxPerM: 7000 });      // under the orange reflector (3061)
  { const d = group.children.at(-1).children[0]; d.rotation.x = 0.03; d.position.z = -0.0002; }      // the wall already begins to round off there
  return {};
}
