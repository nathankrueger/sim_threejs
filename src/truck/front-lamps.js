// Headlamps of the 2023+ Super Duty Lariat, traced on 9575, 2772 and 6271 (how: front-face.js): the chrome ribbon of the grille's bars turns back twice and meets itself in a nose, a
// "3" on a gloss-black plate with three windows; a frosted light guide 27 mm further back round it, its inboard ends cut on a slant; a chrome surround that slopes back to the lamp's
// edge and wraps to the body side with the amber marker in it; one clear lens over the whole.
import * as THREE from 'three';
import { frontBow } from './dims.js';
import { TM } from './mats.js';
import { patch } from './loft.js';
import { resample } from './sculpt.js';
import { roundedBoxGeo } from './body-cab.js';
import { ss, M, fillet, dense, meshGeo, vtx, sweep, trimmed, tubGeo, band, X0, at, facet, yaw, onFace, adder } from './front-kit.js';

// ------------------------------------------------------------------ outlines (z ≥ 0)
// Each contour runs tip → top → outer corner → side → slanted lower part → bottom → tip in the same number of points, so any two of them pair up.
const CN = [26, 26, 14, 34, 22];
const contour = (parts) => parts.flatMap((P, i) => resample(P, CN[i] + 1).slice(0, i < parts.length - 1 ? -1 : undefined));
const turnC = (z, y, r, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI / 2 * (1 - i / n); return [z - r + Math.cos(a) * r, y - r + Math.sin(a) * r]; });
const W0 = contour([[[0.6125, 1.1970], [0.8350, 1.1970]], fillet([[0.8350, 1.1970], [0.8620, 1.1970], [0.8895, 1.1660], [0.8930, 1.1350], [0.8930, 1.1000]], [0, 0.020, 0.040, 0.040, 0], 7, false), [[0.8930, 1.1000], [0.8930, 0.9500]], fillet([[0.8930, 0.9500], [0.8930, 0.9250], [0.8885, 0.8760], [0.8620, 0.8115], [0.8350, 0.8112]], [0, 0.10, 0.06, 0.014, 0], 7, false), [[0.8350, 0.8112], [0.6060, 0.8095]]]);   // light guide, inner edge
const W1 = contour([[[0.6555, 1.2375], [0.8682, 1.2375]], turnC(0.9262, 1.2375, 0.058), [[0.9262, 1.1795], [0.9262, 0.9500]], fillet([[0.9262, 0.9500], [0.9262, 0.9250], [0.9185, 0.8680], [0.9010, 0.7855], [0.8700, 0.7846]], [0, 0.10, 0.12, 0.012, 0], 7, false), [[0.8700, 0.7846], [0.6280, 0.7790]]]);   // light guide, outer edge
const W2 = contour([[[0.6350, 1.2455], [0.8720, 1.2455]], turnC(0.9400, 1.2455, 0.068), [[0.9400, 1.1775], [0.9400, 0.9500]], fillet([[0.9400, 0.9500], [0.9400, 0.9250], [0.9320, 0.8680], [0.9095, 0.7710], [0.8750, 0.7702]], [0, 0.10, 0.12, 0.010, 0], 7, false), [[0.8750, 0.7702], [0.6235, 0.7675]]]);   // lamp's outer edge
const TIPS = [[[0.6125, 1.1970], [0.6555, 1.2375], [0.6045, 1.1930], [0.6350, 1.2455]], [[0.6280, 0.7790], [0.6060, 0.8095], [0.6235, 0.7675], [0.5985, 0.8135]]];   // slanted inboard ends: guide edge from/to, lamp edge from/to
/** Lamp's outer edge moved outward by d: along the top, round the corner and down the body side. The fender's sheet metal ends on it. */
export function lampOutline(d) {
  const k = CN.slice(0, 4).reduce((a, b) => a + b), P = resample(W2.slice(Math.round(CN[0] * 0.3), k - 6), 90);
  return P.map((p, i) => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], tz = b[0] - a[0], ty = b[1] - a[1], l = Math.hypot(tz, ty) || 1; return [p[0] - (ty / l) * d, p[1] + (tz / l) * d]; });
}

/** Light in a lit lamp pocket: a hot centre at the LED fading along the vertical flutes. */
let _pg = null;
function pocketGlow() {
  if (_pg) return _pg;
  const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 256, 96);
  const x0 = 157, r = g.createRadialGradient(x0, 50, 2, x0, 50, 135); for (const [t, v] of [[0, 255], [0.10, 215], [0.25, 130], [0.5, 66], [0.8, 26], [1, 8]]) r.addColorStop(t, `rgb(${v},${v},${v})`); g.fillStyle = r; g.fillRect(0, 0, 256, 96);
  for (let i = 0; i < 26; i++) { g.fillStyle = i % 2 ? 'rgba(0,0,0,0.30)' : 'rgba(255,255,255,0.07)'; g.fillRect(i * 10, 0, 6, 96); }
  const e = g.createLinearGradient(0, 0, 0, 96); e.addColorStop(0, 'rgba(0,0,0,0.75)'); e.addColorStop(0.18, 'rgba(0,0,0,0)'); e.addColorStop(0.85, 'rgba(0,0,0,0)'); e.addColorStop(1, 'rgba(0,0,0,0.75)'); g.fillStyle = e; g.fillRect(0, 0, 256, 96);
  _pg = new THREE.CanvasTexture(c); _pg.colorSpace = THREE.SRGBColorSpace; return _pg;
}

/** Bars and ribbon end on the same slant (CUT), at ZL from the middle. */
export const CUT = 0.44, ZL = 0.5895;
/** Both headlamps into group g; what lights up goes into out.lamps. */
export function buildHeadlamps(g, out) {
  const add = adder(g), chrome = TM.chromeDS(), gloss = TM.gloss();
  const flat = [[-0.0152, -0.050], [-0.0124, -0.0022], [-0.0106, 0], [0.0106, 0], [0.0124, -0.0022], [0.0152, -0.050]];
  const mixP = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  for (const s of [1, -1]) {
    const mir = (pts) => pts.map(([z, y]) => [s * z, y]);
    const L = new THREE.Group(); L.name = s > 0 ? 'headlampR' : 'headlampL'; g.add(L);
    // the ribbon: carries the top bar on, two U-turns, nose, and back into the bottom bar
    const rib = fillet([[ZL + 0.0012, 1.1655], [0.8455, 1.1655], [0.8615, 1.1465], [0.8615, 1.0860], [0.8290, 1.0455], [0.6240, 1.0455], [0.6125, 1.0340], [0.6125, 0.9695], [0.6240, 0.9580], [0.8470, 0.9580], [0.8635, 0.9390], [0.8635, 0.8400], [ZL + 0.0052, 0.8400]], [0, 0.014, 0.020, 0.020, 0.014, 0.008, 0.008, 0.008, 0.008, 0.014, 0.020, 0.030, 0], 8, false);
    const rp = dense(rib, 0.009);
    add(ribbonGeo(mir(rp), flat, X0, s, (z, y) => (y > 0.95 && y < 1.055 ? 1 + 0.42 * ss(0.640, 0.622, z) : 1), CUT), chrome, 'lampRibbon', L, true);
    // gloss-black plate the ribbon stands on, with the three windows cut out
    const win = { up: [[0.647, 1.147], [0.8315, 1.147], [0.8315, 1.0985], [0.8085, 1.0680], [0.647, 1.0680]], lo: [[0.643, 0.9395], [0.8345, 0.9395], [0.8345, 0.8880], [0.8205, 0.8600], [0.643, 0.8600]], slot: [[0.667, 1.0215], [0.8740, 1.0215], [0.8740, 0.9850], [0.667, 0.9850], [0.655, 0.9950], [0.655, 1.0115]] };
    const holes = { up: fillet(mir(win.up), 0.004, 3), lo: fillet(mir(win.lo), [0.004, 0.004, 0.012, 0.012, 0.004], 4), slot: fillet(mir(win.slot), 0.004, 3) };
    const plate = [[0.5985, 1.1935], [0.618, 1.1985], ...fillet([[0.63, 1.2005], [0.8635, 1.2005], [0.8925, 1.1680], [0.8960, 1.1000], [0.8960, 0.9500], [0.8920, 0.8770], [0.8640, 0.8080], [0.62, 0.8065]], [0, 0.022, 0.05, 0, 0.05, 0.06, 0.012, 0], 5, false).slice(1, -1), [0.590, 0.8065], [0.590, 0.8570], [0.632, 0.8640], [0.632, 0.9320], [0.610, 0.9390], [0.580, 0.9610], [0.580, 1.0340], [0.610, 1.0620], [0.632, 1.0740], [0.632, 1.1370], [0.590, 1.1430]];
    add(onFace(mir(plate), [holes.up, holes.lo, holes.slot], -0.036, { cell: 0.016, k: 2, roll: 0.0022, skirt: -0.010, holeSkirt: -0.004, step: 0.012 }), gloss, 'lampPlate', L);
    for (const [k, d] of [['up', -0.108], ['lo', -0.108], ['slot', -0.060]]) add(tubGeo(holes[k], X0, () => -0.037, d, 0.0004), gloss, 'lampWindow_' + k, L);

    // reflectors behind the windows: a clean faceted bowl per beam with its LED under a small shade, and a finely fluted strip in the slot
    const bowl = (z0, z1, y0, y1, yc) => patch((u, v) => {
      const n = 11, f = u * n, i = Math.min(n - 1, Math.floor(f)), zf = (q) => { const a = q / n < 0.40 ? -0.55 - 0.40 * (0.40 - q / n) / 0.40 : (q / n - 0.62) / 0.40; return -0.034 * (1 - a * a); };     // flat facets side by side, each one curved up and down
      const b = (y0 + (y1 - y0) * v - yc) / ((y1 - y0) / 2), h = zf(i) + (zf(i + 1) - zf(i)) * (f - i);
      return at(-0.050 + h * (1 - 0.62 * b * b) , y0 + (y1 - y0) * v, s * (z0 + (z1 - z0) * u));
    }, 44, 16, { flip: s > 0 });
    const fluted = (z0, z1, y0, y1, h, n, amp, dir) => facet(patch((u, v) => { const t = dir ? v : u; return at(h - amp * Math.abs((t * n) % 1 - 0.5) * 2, y0 + (y1 - y0) * v, s * (z0 + (z1 - z0) * u)); }, dir ? 8 : n * 2, dir ? n * 2 : 4, { flip: s > 0 }));
    for (const [yc, y0, y1, zo, arr, garr, nm] of [[1.1075, 1.062, 1.153, 0.838, out.lamps.low, out.lamps.glowLow, 'lowBeam'], [0.8998, 0.853, 0.946, 0.841, out.lamps.high, out.lamps.glowHigh, 'highBeam']]) {
      add(bowl(0.6900, zo, y0, y1, yc), M.reflector(), nm + 'Reflector', L);                                        // upright facets inboard, the bowl outboard
      add(patch((u, v) => at(-0.052 - 0.052 * u, y0 + (y1 - y0) * v, s * 0.6900), 1, 1), M.recess(), nm + 'Wall', L);
      add(patch((u, v) => at(-0.098, y0 + (y1 - y0) * v, s * (0.636 + 0.056 * u)), 4, 1, { flip: s > 0 }), M.recess(), nm + 'Back', L);       // clear, deep and dark beside the reflector
      const zc = 0.777, shade = add(roundedBoxGeo(0.034, 0.0028, 0.022, 0.0012), gloss, nm + 'Shade', L); shade.position.set(...at(-0.074, yc + 0.0085, s * zc)); shade.rotation.y = yaw(s * zc);
      const e = add(new THREE.BoxGeometry(0.010, 0.0046, 0.016), null, nm + 'LED', L); e.position.set(...at(-0.0645, yc + 0.0046, s * zc)); e.rotation.y = yaw(s * zc); arr.push(e);
      // lit, the whole pocket shines: light spread over the reflector, added on top of it (2772)
      const gl = add(patch((u, v) => at(-0.0395, yc - 0.0390 + 0.078 * v, s * (0.650 + 0.180 * u)), 8, 1, { flip: s > 0 }), new THREE.MeshBasicMaterial({ name: 'lampGlow', map: pocketGlow(), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }), nm + 'Glow', L);
      gl.visible = false; gl.receiveShadow = false; gl.renderOrder = 1; gl.userData.noMerge = gl.userData.noPick = true; gl.material.userData.unique = true; garr.push(gl);
    }
    add(fluted(0.6500, 0.8800, 0.980, 1.0265, -0.0480, 64, 0.0016, false), M.reflector(), 'centerFlute', L);

    // frosted LED light guide, and the chrome surround from its outer edge back to the lamp's edge
    out.lamps.drl.push(add(band(mir(W0), mir(W1), [[0, -0.060], [0, -0.0330], [0.16, -0.0282], [0.50, -0.0268], [0.84, -0.0282], [0.985, -0.0330], [0.985, -0.060]], X0), M.honey(), 'drlGuide', L));
    for (const [f0, f1] of [[0.012, 0.100], [0.905, 0.985]]) add(band(mir(W0), mir(W1), [[f0, -0.0322], [f0 + 0.012, -0.0284], [f1 - 0.012, f1 > 0.5 ? -0.0286 : -0.0272], [f1, f1 > 0.5 ? -0.0322 : -0.0276]], X0), M.guideEdge(), 'drlGuideEdge', L);      // the clear plastic is darker along its borders, lit or not
    const back = (z) => -0.046 - 0.026 * ss(0.64, 0.86, z);                                                       // the edge falls away toward the corner
    add(surround(mir(W1), mir(W2), back, X0), chrome, 'lampSurround', L, true);
    for (const [a, b, c, d] of TIPS) add(surround(mir(resample([a, b], 9)), mir(resample([c, d], 9)), back, X0), chrome, 'lampSurroundTip', L);
    { const n = W0.length, in3 = W0.map((p, i) => { const a = W0[Math.max(0, i - 1)], b = W0[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] + ((b[1] - a[1]) / l) * 0.0032, p[1] - ((b[0] - a[0]) / l) * 0.0032]; }); in3[0] = [0.6035, 1.1925]; in3[n - 1] = [0.5980, 0.8135];
      add(band(mir(in3), mir(W0), [[0, -0.060], [0, -0.0300], [0.45, -0.0280], [1.20, -0.0306]], X0), chrome, 'lampGuideTrim', L); }   // thin bright line along the guide's inner edge
    // amber marker set into the surround on the body side, pointed at both ends (6271)
    const zAt = (P, y) => { for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; if (a[0] > 0.90 && (a[1] - y) * (b[1] - y) <= 0 && a[1] !== b[1]) return a[0] + (b[0] - a[0]) * (a[1] - y) / (a[1] - b[1]); } return P[Math.floor(P.length / 2)][0]; };
    const ambAt = (u, v, lift, grow = 0) => {
      const y = 0.9010 - grow + (0.2070 + 2 * grow) * v, e = Math.min(1, Math.min(v, 1 - v) / 0.065), f0 = 0.30 - grow * 9, f1 = 0.70 + grow * 9, f = f1 + (f0 - f1) * (1 - u) * (0.10 + 0.90 * e), z0 = zAt(W1, y), z1 = zAt(W2, y), z = z0 + (z1 - z0) * f, h = -0.0265 + (back(z) + 0.0265) * f;
      return [X0 + h - frontBow(z) + lift * 0.45, y, s * (z + lift)];
    }, amb = (lift, grow) => patch((u, v) => ambAt(u, v, lift, grow), 8, 44, { flip: s > 0 }); amb.at = ambAt;
    add(amb(0.0010, 0.0038), M.honey(), 'sideMarkerFrame', L);
    // lens in three parts (6271): fine prisms above and below, upright ribs over the lamp in the middle, which is the bright spot when it is lit
    const prisms = (v0, v1, nu, nv, up) => { const P = amb.at, pos = [], q3 = (...p) => pos.push(...p.flat()); for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const u0 = i / nu, u1 = (i + 1) / nu, a0 = v0 + (v1 - v0) * j / nv, a1 = v0 + (v1 - v0) * (j + 1) / nv, A = P(u0, a0, 0.0022), B = P(u1, a0, 0.0022), C = P(u1, a1, 0.0022), D = P(u0, a1, 0.0022); if (up) { const E = P((u0 + u1) / 2, a0, 0.0032), F = P((u0 + u1) / 2, a1, 0.0032); q3(A, E, F, A, F, D, E, B, C, E, C, F); } else { const T = P((u0 + u1) / 2, (a0 + a1) / 2, 0.0031); q3(A, B, T, B, C, T, C, D, T, D, A, T); } } if (s > 0) for (let i = 0; i < pos.length; i += 9) for (let k = 0; k < 3; k++) [pos[i + 3 + k], pos[i + 6 + k]] = [pos[i + 6 + k], pos[i + 3 + k]]; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g; };
    out.lamps.turnF.push(add(prisms(0, 0.420, 6, 22), null, 'sideMarkerAmber', L), add(prisms(0.580, 1, 6, 22), null, 'sideMarkerAmber', L)); out.lamps.turnSpot.push(add(prisms(0.420, 0.580, 12, 1, true), null, 'sideMarkerAmber', L));
    // black gasket in the gap round the lamp
    { const P = lampOutline(0.0016); add(sweep(mir(P), [[-0.012 * s, -0.0885], [0.0045 * s, -0.0885]].sort((a, b) => a[0] - b[0]), X0, { capEnds: false }), M.recess(), 'lampGasket', L); }

    // duct beside the grille: satin grey frame, dark box, hex mesh on its slanted outboard wall, notched round the ribbon's nose
    const bzOut = fillet(mir([[0.531, 1.1395], [0.6395, 1.1410], [0.6395, 1.0700], [0.6140, 1.0600], [0.5870, 1.0330], [0.5870, 0.9630], [0.6130, 0.9400], [0.6395, 0.9350], [0.6395, 0.8660], [0.529, 0.8600], [0.506, 0.8820], [0.506, 1.1130]]), 0.005, 3);
    const bzIn = fillet(mir([[0.539, 1.1255], [0.6250, 1.1270], [0.6250, 1.0815], [0.6050, 1.0735], [0.5720, 1.0400], [0.5720, 0.9560], [0.6040, 0.9270], [0.6250, 0.9220], [0.6250, 0.8800], [0.540, 0.8750], [0.520, 0.8930], [0.520, 1.1085]]), 0.004, 3);
    add(onFace(bzOut, [bzIn], -0.010, { cell: 0.012, k: 2, roll: 0.0028, skirt: -0.005, holeSkirt: -0.005, step: 0.012 }), M.bezel(), 'lampInnerBezel', L);
    add(tubGeo(bzOut, X0, () => -0.0125, -0.060, 0.0, true), M.honey(), 'bezelRim', L);
    add(tubGeo(bzIn, X0, () => -0.012, -0.085, 0.0), M.recess(), 'bezelDuct', L);
    const wall = (z) => -0.018 - 0.060 * (0.625 - z) / 0.070;
    add(patch((u, v) => at(wall(0.555 + 0.070 * u) - 0.003, 0.876 + 0.250 * v, s * (0.555 + 0.070 * u)), 4, 1, { flip: s > 0 }), M.recess(), 'bezelDuctWall', L);
    { const verts = [], tris = [], cz = 0.0168, cy = 0.0170;
      for (let r = 0; r < 15; r++) for (let c = 0; c < 4; c++) {
        const z = 0.5655 + c * cz, y = 0.8875 + r * cy * 0.98 + (c % 2) * cy * 0.49; if (y > 1.1160 || z + 0.0095 > 0.6245 + 0.004) continue;
        const R1 = 0.0098, R2 = 0.0083, base = verts.length;
        for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; for (const R of [R2, R1]) { const zz = z + Math.cos(a) * R; verts.push(vtx(X0, wall(zz) + 0.0005, y + Math.sin(a) * R, s * zz, 1, 0, -s * 0.8)); } }
        for (let k = 0; k < 6; k++) { const a = base + k * 2, b = base + ((k + 1) % 6) * 2; tris.push([a, b, a + 1], [b, b + 1, a + 1]); }
      }
      add(meshGeo(verts, tris), M.bezel(), 'bezelHexMesh', L); }

    // one clear lens over the whole lamp: just off the ribbon, down onto the light guide, round the surround
    const lz = [[ZL + 0.0185, 1.1945], [ZL + 0.0060, 1.1770], [ZL + 0.0014, 1.1525], [0.6400, 1.1510], [0.6400, 1.0700], [0.6155, 1.0600], [0.5965, 1.0410], [0.5965, 0.9630], [0.6155, 0.9430], [0.6400, 0.9340], [0.6400, 0.8560], [ZL + 0.0110, 0.8515], [ZL + 0.0040, 0.8260], [0.6020, 0.8120]];
    const edge = W1.map((p, i) => mixP(p, W2[i], 0.90)).reverse(), lens = [...lz, ...edge], dEdge = (z, y) => { let m = 1e9; for (let i = 1; i < W2.length; i++) { const [az, ay] = W2[i - 1], dz = W2[i][0] - az, dy = W2[i][1] - ay, t = Math.max(0, Math.min(1, ((z - az) * dz + (y - ay) * dy) / (dz * dz + dy * dy || 1))), ez = z - az - dz * t, ey = y - ay - dy * t; if (ez * ez + ey * ey <= m * m * 1.000001) m = Math.min(m, Math.hypot(ez, ey)); } return m; };
    const lensH = (zz, y) => { const z = Math.abs(zz), q = dEdge(z, y), w = 0.0105, lo = -0.0225; return q < w ? lo + (back(z) + 0.0105 - lo) * (1 - q / w) ** 1.25 : lo + 0.0262 * ss(0.046, 0.066, q); };
    const lg = trimmed(mir(lens), [], X0, lensH, { cell: 0.006 }), lm = add(lg, M.lens(), 'lampLens', L); lm.renderOrder = 2; lm.userData.noPick = true;
  }
}

/** Ribbon swept along path [[z, y], …]: like sweep(), with a width factor per point and both ends cut on the bars' slant. */
function ribbonGeo(path, section, X0, s, width, cut) {
  const n = path.length, dirs = path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], z = b[0] - a[0], y = b[1] - a[1], l = Math.hypot(z, y) || 1; return [z / l, y / l]; });
  const verts = [], tris = [], K = section.length, rows = []; for (let j = 0; j < K - 1; j++) rows.push([j, 0], [j, 1]);
  path.forEach(([z, y], i) => {
    const [tz, ty] = dirs[i], w = width(Math.abs(z), y);
    // corners: widen so both edges keep their distance
    const a = i > 0 ? dirs[i - 1] : dirs[i], b = i < n - 1 ? dirs[i + 1] : dirs[i], c = Math.max(0.94, Math.sqrt(Math.max(0.3, (1 + a[0] * b[0] + a[1] * b[1]) / 2)));
    const end = i === 0 ? (y > 1 ? 1 : -1) : i === n - 1 ? (path[i][1] > 1 ? 1 : -1) : 0;
    for (const [j, e] of rows) {
      const q = section[j + e], u = section[j], v = section[j + 1], dx = v[0] - u[0], dh = v[1] - u[1], l = Math.hypot(dx, dh) || 1, N = [-dh / l, dx / l], off = q[0] * w / c;
      const Z = z - ty * off, Y = y + tz * off, sh = end ? s * end * cut * (Y - y) : 0;
      verts.push(vtx(X0, q[1], Y, Z + sh, N[1], N[0] * tz, -N[0] * ty));
    }
  });
  const R = rows.length; for (let i = 0; i < n - 1; i++) for (let j = 0; j < R; j += 2) { const a = i * R + j, b = a + R; tris.push([a, b, a + 1], [b, b + 1, a + 1]); }
  return meshGeo(verts, tris);
}
/** Chrome round the light guide: a rounded inner bead, then a facet falling back to the lamp's edge at depth back(z). */
function surround(C0, C1, back, X0) {
  const F = [[-0.10, 0.075, 1], [0.04, 0, 1], [0.22, 0.05, 1], [0.55, 0.42, 1], [0.86, 0.80, 1], [0.96, 0.93, 1], [1, 1, 1], [1, 1, 2]], pos = [], idx = [], n = C0.length, K = F.length;
  C0.forEach((a, i) => { const b = C1[i], hb = back(Math.abs(b[0])); for (const [f, g, w] of F) { const z = a[0] + (b[0] - a[0]) * f, y = a[1] + (b[1] - a[1]) * f, h = w === 2 ? hb - 0.016 : -0.0285 + (hb + 0.0285) * g; pos.push(X0 + h - frontBow(z), y, z); } });
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < K - 1; j++) { const a = i * K + j, b = a + K; idx.push(a, b, a + 1, b, b + 1, a + 1); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
  // outward = forward or away from the lamp's middle
  { const p = geo.attributes.position, m = geo.attributes.normal; let d = 0; for (let i = 0; i < p.count; i++) d += m.getX(i); if (d < 0) { const I = geo.index.array; for (let i = 0; i < I.length; i += 3) { const t = I[i + 1]; I[i + 1] = I[i + 2]; I[i + 2] = t; } geo.computeVertexNormals(); } }
  return geo;
}
