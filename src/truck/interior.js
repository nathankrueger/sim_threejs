// Lariat interior: two-tone dash (black upper / tan lower) with SUPER DUTY
// trim bar, 12" cluster + 12" SYNC screen (live canvases, see screens.js),
// HUD, steering wheel/column/stalks, center stack (4 chrome knobs), console,
// seats (seats.js), door trims (attached to door groups), everything overhead (overhead.js).
import * as THREE from 'three';
import { pause } from '../core/pace.js';
import { D, ghZ, backX } from './dims.js';
import { TM } from './mats.js';
import { mat } from '../core/materials.js';
import { rbox } from '../core/geom.js';
import { shapeFrom, slab, shell, topT } from './body-cab.js';
import { fillet, frameAt, lerp, subdivide } from './sculpt.js';
import { buildDash, buildWheel, buildColumn } from './dash.js';
import { skin } from './dash-kit.js';
import { buildScreens } from './screens.js';
import { buildDoorPanel } from './doorpanel.js';
import { buildApertures } from './aperture.js';
import { buildConsole } from './bins.js';
import { buildSeats } from './seats.js';
import { buildOverhead, headY, print } from './overhead.js';

function patchQuad(f, nu, nv) {
  const pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/**
 * Bump map of the two all-weather liners, 0.56 × 0.52 m each: left half the passenger's, right half the driver's (canvas x = along the cab, y = from the door to the
 * tunnel). Ribs run across the footwell in groups that pinch together and fork toward the door (7874). The driver's has them only behind the pedals;
 * ahead of them lie the smooth foot rest and the block under the brake pedal, and near its rear edge the ring of the retaining knob (5490, 5491).
 */
function ribTex() {
  const N = 1024, c = document.createElement('canvas'); c.width = 2 * N; c.height = N; const g = c.getContext('2d'); g.fillStyle = '#404040'; g.fillRect(0, 0, 2 * N, N); g.lineCap = 'round'; g.lineJoin = 'round';
  const rib = (pts, w) => { for (const [k, col] of [[w + 8, '#242424'], [w, '#b8b8b8'], [w * 0.45, '#ffffff']]) { g.strokeStyle = col; g.lineWidth = k; g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.stroke(); } };
  for (let i = 0; i < 7; i++) { const x = 110 + i * 126, a = 960 - (i % 3) * 26, b = 190 + (i % 2) * 34; for (const s of [-1, 0, 1]) rib([[x + s * 30, a], [x + s * 30, b + 250], [x + s * 15 + 16, b + 205], [x + s * 15 + 16, b + 100], [x + s * 34, b + 48], [x + s * 34, b + (s ? 0 : 26)]], 16); rib([[x + 63, a - 10], [x + 63, b + 300]], 16); }
  const X = (x) => N + (x - 3.19) / 0.56 * N, Y = (z) => N - (z - 0.265) / 0.52 * N, line = (P, w) => rib(P.map(([x, z]) => [X(x), Y(z)]), w);
  for (let i = 0; i < 9; i++) { const x = 3.345 + i * 0.0285, z1 = 0.655 - (i % 3) * 0.012 + (i > 6 ? -0.03 : 0); line([[x, 0.335 + (i % 2) * 0.01], [x, z1 - 0.040], [x + 0.010, z1 - 0.012], [x + 0.010, z1 + 0.012]], 17); if (i % 2) line([[x, z1 - 0.040], [x - 0.012, z1 - 0.010], [x - 0.012, z1 + 0.020]], 15); if (i % 3 === 1) line([[x + 0.0095, 0.36], [x + 0.0095, z1 - 0.075]], 9); }      // forks like a Y toward the door
  { const q = [X(3.3000), Y(0.6500)], r = 0.030 / 0.56 * N; for (const [k, w, col] of [[r, 10, '#d8d8d8'], [r, 4, '#fff'], [r - 9, 8, '#202020'], [10, 14, '#c0c0c0']]) { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(q[0], q[1], k, k * 0.56 / 0.52, 0, 0, 7); g.stroke(); } }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
/** carpet: level under the seats, climbing onto the toe board ahead (7874: 0.85 beside the console at x 3.50, 0.90 at 3.72) */
const carpetY = (x, y0) => y0 + 0.010 + 0.075 * Math.max(0, (x - 3.46) / 0.24) ** 1.6;
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const std = (name, o) => { const m = new THREE.MeshStandardMaterial(o); m.name = name; return m; };

/** The cab's rear top corners are well rounded: trims there are drawn in to stay `d` behind the painted surface. */
function keepBehindSkin(root, names, d = 0.018) {
  const S = []; for (let x = 1.28; x <= 1.86; x += 0.0125) for (let t = 1.50, e = topT(x); t <= e; t += 0.0125) { const p = shell(x, t), n = frameAt(shell, x, Math.min(t, e - 0.004), 0.002)[2]; S.push([...p, n.x, n.y, n.z]); } const Q = new Float64Array(S.flat());
  const v = new THREE.Vector3(), inv = new THREE.Matrix4(); root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || !(names.includes(o.name) || names.includes(o.material?.name))) return;
    let P = o.geometry.attributes.position, near = false; for (let i = 0; i < P.count && !near; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); near = v.x < 1.82 && v.y > 1.45; } if (!near) return;
    if (P.count < 1200) { o.geometry = subdivide(o.geometry, 0.035); P = o.geometry.attributes.position; }
    inv.copy(o.matrixWorld).invert(); let moved = false;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (v.x > 1.84 || v.y < 1.50) continue; const sg = Math.sign(v.z) || 1;
      for (let k = 0; k < 2; k++) { let b = null, bd = 0.02, at = -1; const az = Math.abs(v.z), { x, y } = v; for (let i = 0; i < Q.length; i += 6) { const dx = Q[i] - x, dy = Q[i + 1] - y, dz = Q[i + 2] - az, e = dx * dx + dy * dy + dz * dz; if (e < bd) { bd = e; at = i; } } if (at < 0) break; b = S[at / 6]; const h = (v.x - b[0]) * b[3] + (v.y - b[1]) * b[4] + (az - b[2]) * b[5] + d; if (h <= 0) break; v.set(v.x - b[3] * h, v.y - b[4] * h, sg * (az - b[5] * h)); moved = true; }
      v.applyMatrix4(inv); P.setXYZ(i, v.x, v.y, v.z);
    }
    if (moved) { P.needsUpdate = true; const N = o.geometry.attributes.normal, was = N && N.count === P.count ? N.array.slice() : null; o.geometry.computeVertexNormals(); if (was) for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (v.x > 1.90) o.geometry.attributes.normal.setXYZ(i, was[i * 3], was[i * 3 + 1], was[i * 3 + 2]); } o.geometry.computeBoundingSphere(); }
  });
}

export async function buildInterior(app, root, { cab }) {
  const g = new THREE.Group(); g.name = 'truckInterior'; root.add(g);
  // Interior authored around a 2.33 m H-point; shift to layout's H-point and lower the dash to the 56" cowl.
  const DX = D.hx - 2.33;
  const gs = new THREE.Group(); gs.position.set(DX, 0, 0); g.add(gs);       // steering, console, pedals
  const out = { controls: {} };
  const floorY = D.rideHeight.cabFloor;

  // ------------------------------------------------------------- floor
  const carpet = new THREE.MeshStandardMaterial({ color: 0x2b2a29, roughness: 1 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(D.windshield.bx - 0.05 - 1.47, 0.02, 1.62), carpet);
  floor.position.set((D.windshield.bx - 0.05 + 1.47) / 2, floorY, 0); floor.receiveShadow = true; g.add(floor);
  // driveline tunnel
  const tunnel = rbox(1.1, 0.16, 0.36, carpet, { r: 0.06 }); tunnel.position.set(2.55, floorY + 0.07, 0); gs.add(tunnel);
  // SUPER DUTY rubber liners: trays with a rolled lip that folds over the sill and climbs the toe board. The driver's has its own shape: foot rest, block under the brake pedal (5490, 5491, 7874)
  {
    const bump = ribTex(), lm = std('matLiner', { color: 0x2b2b2d, roughness: 0.62, bumpMap: bump, bumpScale: 3.2 }), bumpOf = (a, b, w, v) => ss(a - w, a + w, v) * ss(b + w, b - w, v);
    const XA = 3.190, XB = 3.725, zIn = (x) => lerp(0.288, 0.300, ss(3.45, 3.70, x)), zOut = (x) => 0.770 + 0.016 * ss(3.19, 3.25, x) - 0.032 * ss(3.52, 3.70, x);
    const lip = [0, 0.004, 0.011, 0.019, 0.028, 0.040], span = (a, b, mid) => [...lip.map((d) => a + d), ...mid.filter((q) => q > a + 0.046 && q < b - 0.046), ...lip.map((d) => b - d).reverse()], step = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => lerp(a, b, i / n));      // rows only where the shape bends
    const X0 = [...step(3.24, 3.44, 5), ...step(3.47, 3.67, 6)], X1 = [3.2715, 3.2730, 3.2860, 3.3000, 3.3140, 3.3270, 3.3285, 3.36, 3.40, 3.44, 3.47, 3.50, 3.5250, 3.5290, 3.5320, 3.5350, 3.5390, 3.555, 3.572, 3.582, 3.592, 3.602, 3.612, 3.63, 3.65, 3.6760], Z0 = step(0.34, 0.72, 6), Z1 = [0.330, 0.347, 0.365, 0.383, 0.40, 0.45, 0.50, 0.55, 0.592, 0.598, 0.606, 0.612, 0.6210, 0.6250, 0.6280, 0.6310, 0.6350, 0.65, 0.664, 0.677, 0.679, 0.70, 0.7300];
    const rim = (d) => 0.016 * (1 - ss(0.012, 0.036, d)) - 0.012 * (1 - Math.min(1, d / 0.010)) ** 2;      // rolled edge
    for (const s of [-1, 1]) {
      const drv = s < 0, H = (x, z) => {
        let h = carpetY(x, floorY) + 0.004; if (!drv) return h + 0.010 * ss(3.60, 3.70, x);
        const rest = bumpOf(3.532, 3.690, 0.007, x) * bumpOf(0.628 - 0.02 * ss(3.55, 3.69, x), 0.742, 0.007, z); h += rest * (0.012 + 0.016 * ss(3.52, 3.68, x));   // foot rest: a flat pad, slanting up
        return h + ss(3.572, 3.612, x + 0.4 * (z - 0.55)) * ss(0.612, 0.592, z) * ss(0.330, 0.40, z) * (0.020 + 0.028 * ss(3.60, 3.71, x)) + 0.0025 * bumpOf(0.0, 0.027, 0.0015, Math.hypot(x - 3.300, z - 0.650));
      };
      const za = zIn(3.35), zb = zOut(3.35), rows = span(XA, XB, drv ? X1 : X0).map((x) => span(za, zb, drv ? Z1 : Z0).map((q) => { const a = zIn(x), b = zOut(x), z = q < 0.45 ? q + (a - za) * ss(0.45, za, q) : q + (b - zb) * ss(0.70, zb, q), d = Math.min(x - XA, XB - x, z - a, b - z), fold = ss(0.020, 0.0, b - z) * ss(3.50, 3.42, x); return [x, H(x, z) + rim(d) + 0.004 * fold, s * (z + 0.010 * fold)]; }));
      const g2 = skin(rows, [0, 1, 0]), uv = g2.attributes.uv, p = g2.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, ((p.getX(i) - 3.19) / 0.56 + (drv ? 1 : 0)) / 2, (Math.abs(p.getZ(i)) - 0.265) / 0.52);
      const m = new THREE.Mesh(g2, lm); m.name = 'floorLiner'; m.castShadow = m.receiveShadow = true; m.position.x = -DX; gs.add(m);
      const lg = print('super', 0.2120, 0.0283, 12), lx = 3.413, lp = lg.geometry.attributes.position; for (let i = 0; i < lp.count; i++) lp.setZ(i, carpetY(lx + s * lp.getX(i), floorY) - carpetY(lx, floorY));      // it follows the floor where that begins to climb
      lg.name = 'linerLogo'; lg.rotation.set(-Math.PI / 2, 0, s > 0 ? 0 : Math.PI); lg.position.set(lx - DX, carpetY(lx, floorY) + 0.0056, s * 0.7010); gs.add(lg);      // 21 cm long, read from the door
    }
  }
  // toe board: the carpet climbs to the firewall
  { const xs = Array.from({ length: 11 }, (_, i) => 3.44 + i * 0.043), toe = new THREE.Mesh(skin(xs.map((x) => [-0.80, 0, 0.80].map((z) => [x, carpetY(x, floorY), z])), [-0.3, 1, 0]), carpet); toe.name = 'toeBoard'; toe.receiveShadow = true; toe.position.x = -DX; gs.add(toe); }

  // -------------------------------------------------------------- dash (dash.js)
  const screens = buildScreens(app);
  out.screens = screens;
  await pause(); buildDash(g, screens, out); await pause();

  // ------------------------------------------------- steering column & wheel
  const wheelPivot = new THREE.Group(); const WP = { x: 3.265 - DX, y: 1.4485, z: -0.440, tilt: 0.376 }; wheelPivot.position.set(WP.x, WP.y, WP.z);   // rim fitted to four photos
  wheelPivot.rotation.z = -WP.tilt; // tilt: top of wheel toward the dash
  gs.add(wheelPivot);
  const rimMat = mat('leatherTruckBlack');
  const wheel = buildWheel(rimMat); wheel.rotation.y = -Math.PI / 2; wheelPivot.add(wheel); // wheel plane faces -X (driver)
  out.steering = wheel; out.wheelPivot = wheelPivot;
  // column shroud, shifter and stalk hang off the same axis as the wheel (dash-wheel.js)
  buildColumn(gs, WP, out.controls, DX);
  // pedals: ribbed rubber faces (5490)
  const pedalMat = std('pedalRubber', { color: 0x1b1c1d, roughness: 0.75 });
  const pedal = (w, h, x, y, z, tilt, ribs, cut) => {                              // world place, `cut`: corners taken off; the arm runs up into the dark under the dash
    const p = new THREE.Group(), q = slab(shapeFrom(fillet([[-w / 2 + cut, -h / 2], [w / 2 - cut, -h / 2], [w / 2, -h / 2 + cut], [w / 2, h / 2 - cut], [w / 2 - cut, h / 2], [-w / 2 + cut, h / 2], [-w / 2, h / 2 - cut], [-w / 2, -h / 2 + cut]], 0.004, 3)), 0.013, 0.003, pedalMat, 2); p.position.set(x - DX, y, z); p.rotation.z = tilt; gs.add(p); q.rotation.y = -Math.PI / 2; q.position.x = -0.006; p.add(q);
    for (let i = 0; i < ribs; i++) { const f = ((i + 0.5) / ribs - 0.5) * 0.88, r = rbox(0.004, h * 0.90 - 1.6 * Math.max(0, Math.abs(f * w) - (w / 2 - cut)), (w * 0.5) / ribs, pedalMat, { r: 0.0012 }); r.position.set(-0.0070, 0, f * w); p.add(r); }
    const arm = rbox(0.012, 0.22, 0.014, TM.satinBlack(), { r: 0.004 }); arm.position.set(0.026, h * 0.2 + 0.09, 0); arm.rotation.z = -0.17; p.add(arm); return p;
  };
  pedal(0.124, 0.068, 3.612, 0.995, -0.520, -0.52, 11, 0.022);
  out.gasPedal = pedal(0.054, 0.120, 3.630, 1.021, -0.402, -0.52, 6, 0.010);

  // ------------------------------------------------------------ console (bins.js)
  out.consoleLid = buildConsole(gs, { floorY }).lid;

  // -------------------------------------------------------------- seats and belts (seats.js)
  await pause(); buildSeats(g, { floorY }); await pause();

  // ------------------------------------------- cab walls, headliner, pillars
  const headliner = mat('headliner');
  buildOverhead(g, cab, out);                                  // headliner, overhead console, sensor cover, mirror, visors (overhead.js)
  const backTrim = new THREE.Mesh(patchQuad((u, v) => { const y = floorY + (D.roofRailY - 0.012 - floorY) * v; return [backX(y) + 0.030, y, (1 - 2 * u) * Math.min(0.90, ghZ(y) - 0.045)]; }, 2, 14), new THREE.MeshStandardMaterial({ color: 0x2b2a29, roughness: 0.9, side: THREE.DoubleSide }));   // leans and narrows with the cab
  backTrim.name = 'cabBackTrim'; g.add(backTrim);
  // cut a window opening in the back trim visually (dark glass frame from inside)
  const rwIn = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.36), TM.glassTint()); rwIn.rotation.y = Math.PI / 2; rwIn.position.set(backX(1.72) + 0.036, 1.72, 0); rwIn.rotation.order = 'ZYX'; rwIn.rotation.z = -Math.atan(0.142); g.add(rwIn);
  backTrim.visible = true;
  const dome = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.01, 0.12), null); dome.position.set(2.3, headY(2.3, 0) - 0.004, 0); g.add(dome); out.lamps.dome = dome;
  const pillarTrim = new THREE.MeshStandardMaterial({ name: 'pillarTrim', color: 0x3b3b3d, roughness: 0.66, side: THREE.DoubleSide });
  // pillar trims with grab handles and tweeters, sills, seals and the rails over the doors: aperture.js

  // --------------------------------------------- door panels (doorpanel.js, in the door groups)
  for (const [key, d] of Object.entries(cab.doors)) {
    await pause(); buildDoorPanel(key, d);
  }
  await pause(); out.hoodRelease = buildApertures(g, cab, { pillarTrim, headliner }).hoodRelease; await pause();
  keepBehindSkin(g, ['headliner', 'cabBackTrim', 'pillarTrim', 'roofRailTrim']);

  // ---------------------------------------------------------------- HUD
  const hud = new THREE.Mesh(new THREE.PlaneGeometry(0.1258, 0.03145), screens.hudMat);
  hud.position.set(3.72, 1.637, -0.4415); hud.rotation.y = -Math.PI / 2; hud.renderOrder = 5;
  g.add(hud); out.hud = hud;

  out.update = (dt, t) => screens.update(dt, t);
  return out;
}
