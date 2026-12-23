// Lariat interior: two-tone dash (black upper / tan lower) with SUPER DUTY
// trim bar, 12" cluster + 12" SYNC screen (live canvases, see screens.js),
// HUD, steering wheel/column/stalks, center stack (4 chrome knobs), console,
// seats, door trims (attached to door groups), overhead console, visors.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { D, ghZ } from './dims.js';
import { TM, fordOvalMat, decalMat } from './mats.js';
import { mat } from '../core/materials.js';
import { rbox, cylinderBetween, tube } from '../core/geom.js';
import { shapeFrom, roundedBoxGeo, roofY } from './body-cab.js';
import { buildDash, buildWheel, buildColumn } from './dash.js';
import { DM, skin, label, labelMesh } from './dash-kit.js';
import { buildScreens } from './screens.js';
import { buildDoorPanel } from './doorpanel.js';
import { buildApertures } from './aperture.js';
import { buildConsole } from './bins.js';

function patchQuad(f, nu, nv) {
  const pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** bump map of the all-weather liner: ribs across the footwell, in groups that pinch together and kink near the door side (7874) */
function ribTex() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#404040'; g.fillRect(0, 0, 1024, 1024); g.lineCap = 'round'; g.lineJoin = 'round';
  const rib = (pts, w) => { for (const [k, col] of [[w + 8, '#242424'], [w, '#b8b8b8'], [w * 0.45, '#ffffff']]) { g.strokeStyle = col; g.lineWidth = k; g.beginPath(); g.moveTo(...pts[0]); for (const p of pts.slice(1)) g.lineTo(...p); g.stroke(); } };
  // canvas x = along the cab, y flipped = from the tunnel to the door
  for (let i = 0; i < 8; i++) { const x = 70 + i * 126, a = 990 - (i % 3) * 26, b = 150 + (i % 2) * 34; for (const s of [-1, 0, 1]) rib([[x + s * 30, a], [x + s * 30, b + 250], [x + s * 15 + 16, b + 205], [x + s * 15 + 16, b + 100], [x + s * 34, b + 48], [x + s * 34, b + (s ? 0 : 26)]], 11); rib([[x + 63, a - 10], [x + 63, b + 300]], 11); }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Extrude an XY profile (x forward, y up) across Z from z0 to z1 with rounded ends. */
function zExtrude(profile, z0, z1, material, { bevel = 0.012 } = {}) {
  const sh = shapeFrom(profile);
  let g = new THREE.ExtrudeGeometry(sh, { depth: Math.max(1e-3, z1 - z0 - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.8, bevelSegments: 3, curveSegments: 10 });
  g.translate(0, 0, z0 + bevel);
  g.deleteAttribute('normal');
  const uvs = g.attributes.uv; g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-5);
  g.computeVertexNormals();
  // simple planar UVs for leather/grain textures
  const p = g.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { uv[i * 2] = p.getZ(i) * 2.5; uv[i * 2 + 1] = (p.getX(i) + p.getY(i)) * 2.5; }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const m = new THREE.Mesh(g, material); m.castShadow = m.receiveShadow = true;
  return m;
}

const std = (name, o) => { const m = new THREE.MeshStandardMaterial(o); m.name = name; return m; };

export function buildInterior(app, root, { cab }) {
  const g = new THREE.Group(); g.name = 'truckInterior'; root.add(g);
  // Interior authored around a 2.33 m H-point; shift to layout's H-point and lower the dash to the 56" cowl.
  const DX = D.hx - 2.33, TX = D.windshield.tx;
  const gs = new THREE.Group(); gs.position.set(DX, 0, 0); g.add(gs);       // seats, steering, console, pedals
  const gr = new THREE.Group(); gr.position.set(D.seats.rearBench.x - 1.75, 0, 0); g.add(gr); // rear bench
  const black = mat('dashBlack');
  const tan = mat('dashTan');
  const trimMetal = mat('dashTrimMetal');
  const gloss = TM.gloss();
  const out = { controls: {} };
  const floorY = D.rideHeight.cabFloor;

  // ------------------------------------------------------------- floor
  const carpet = new THREE.MeshStandardMaterial({ color: 0x1c1b1a, roughness: 1 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(D.windshield.bx - 0.05 - 1.47, 0.02, 1.62), carpet);
  floor.position.set((D.windshield.bx - 0.05 + 1.47) / 2, floorY, 0); floor.receiveShadow = true; g.add(floor);
  // driveline tunnel
  const tunnel = rbox(1.1, 0.16, 0.36, carpet, { r: 0.06 }); tunnel.position.set(2.55, floorY + 0.07, 0); gs.add(tunnel);
  // SUPER DUTY rubber liners (7874): deep tray with a rolled lip, ribs running across in kinked groups, logo along the door side
  {
    const bump = ribTex(), lm = std('matLiner', { color: 0x17181a, roughness: 0.66, bumpMap: bump, bumpScale: 2.2 }), sdLogo = decalMat('mat_sd', 1024, 120, (c, w, h) => { c.font = 'italic 900 84px "Arial Black", Arial, sans-serif'; c.letterSpacing = '8px'; c.fillStyle = 'rgba(138,141,146,0.95)'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SUPER DUTY', w / 2, h / 2 + 4); }, { rough: 0.7 });
    const x0 = 2.455, x1 = 3.085, zA = 0.205, zB = 0.785, y = floorY + 0.014, prof = (x) => 0.150 * ss(2.955, x1 + 0.05, x) ** 1.5;   // rises onto the toe board
    const X = [[0, 0.030], [0.004, 0.034], [0.010, 0.032], [0.018, 0.012], [0.028, 0.002], [0.045, 0]], U = [...X, ...[0.12, 0.24, 0.36, 0.45, 0.49, 0.53, 0.56].map((d) => [d, 0]), [0.590, 0.002], [0.606, 0.010], [0.622, 0.016], [0.630, 0.014]], V = [...X, [0.15, 0], [0.29, 0], [0.43, 0], ...[...X].reverse().map(([d, h]) => [zB - zA - d, h])];
    for (const s of [-1, 1]) {
      const rows = U.map(([dx, hx]) => V.map(([dz, hz]) => { const k = Math.max(hx, hz); return [x0 + dx, y + prof(x0 + dx) + k, s * (zA + dz)]; }));
      const g2 = skin(rows, [0, 1, 0]), uv = g2.attributes.uv, p = g2.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (p.getX(i) - x0 - 0.03) / (x1 - x0 - 0.06), (Math.abs(p.getZ(i)) - zA - 0.03) / (zB - zA - 0.06));
      const m = new THREE.Mesh(g2, lm); m.name = 'floorLiner'; m.castShadow = m.receiveShadow = true; gs.add(m);
      const lg = new THREE.Mesh(new THREE.PlaneGeometry(0.300, 0.035), sdLogo); lg.name = 'linerLogo'; lg.rotation.set(-Math.PI / 2, 0, s > 0 ? 0 : Math.PI); lg.position.set(2.700, y + 0.0014, s * (zB - 0.062)); gs.add(lg);
    }
  }
  // firewall / toe board
  const toe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 1.72), carpet); toe.position.set(3.18, floorY + 0.22, 0); toe.rotation.z = 0.6; gs.add(toe);

  // -------------------------------------------------------------- dash (dash.js)
  const screens = buildScreens(app);
  out.screens = screens;
  buildDash(g, screens, out);

  // ------------------------------------------------- steering column & wheel
  const wheelPivot = new THREE.Group(); wheelPivot.position.set(2.70, 1.44, -0.42);
  wheelPivot.rotation.z = -0.48; // tilt: top of wheel toward the dash
  gs.add(wheelPivot);
  const rimMat = mat('leatherTruckBlack');
  const wheel = buildWheel(rimMat); wheel.rotation.y = -Math.PI / 2; wheelPivot.add(wheel); // wheel plane faces -X (driver)
  wheel.userData.oval.material = fordOvalMat();
  out.steering = wheel; out.wheelPivot = wheelPivot;
  // column shroud, shifter and stalk hang off the same axis as the wheel (dash-wheel.js)
  buildColumn(gs, { x: 2.70, y: 1.44, z: -0.42, tilt: 0.48 }, out.controls);
  // pedals: ribbed rubber faces (5490)
  const pedalMat = std('pedalRubber', { color: 0x1b1c1d, roughness: 0.75 });
  const pedal = (w, h, x, y, z, tilt, ribs, vertical) => {
    const p = new THREE.Group(); p.position.set(x, floorY + y, z); p.rotation.z = tilt; gs.add(p); p.add(rbox(0.016, h, w, pedalMat, { r: 0.006 }));
    for (let i = 0; i < ribs; i++) { const f = ((i + 0.5) / ribs - 0.5) * 0.88, r = vertical ? rbox(0.004, h * 0.86, (w * 0.5) / ribs, pedalMat, { r: 0.0012 }) : rbox(0.004, (h * 0.5) / ribs, w * 0.88, pedalMat, { r: 0.0012 }); r.position.set(-0.0085, vertical ? 0 : f * h, vertical ? f * w : 0); p.add(r); }
    const arm = rbox(0.012, 0.22, 0.014, TM.satinBlack(), { r: 0.004 }); arm.position.set(0.030, h * 0.3 + 0.09, 0); arm.rotation.z = -0.30; p.add(arm); return p;
  };
  pedal(0.142, 0.068, 2.975, 0.205, -0.385, 0.50, 9, true);
  out.gasPedal = pedal(0.056, 0.150, 3.010, 0.165, -0.245, 0.45, 5, true);
  pedal(0.080, 0.170, 3.050, 0.130, -0.655, 0.55, 7, false);

  // ------------------------------------------------------------ console (bins.js)
  out.consoleLid = buildConsole(gs, { floorY }).lid;

  // -------------------------------------------------------------- seats
  // seat perforations at a realistic ~7 mm pitch
  const perf = mat('leatherTanPerforated').clone(); perf.name = 'truckPerforated';
  for (const k of ['map', 'normalMap', 'bumpMap', 'roughnessMap', 'aoMap']) if (perf[k]) { perf[k] = perf[k].clone(); perf[k].repeat.multiplyScalar(3.6); perf[k].needsUpdate = true; }
  const tanL = mat('leatherTan'), blk = mat('leatherTruckBlack');
  const seat = (zc, x) => {
    const s = new THREE.Group(); s.position.set(x, 0, zc); gs.add(s);
    // base/tracks
    const base = rbox(0.44, 0.2, 0.44, TM.texBlack(), { r: 0.03 }); base.position.set(0, floorY + 0.12, 0); s.add(base);
    // cushion: black bolsters + perforated tan insert
    const cush = rbox(0.52, 0.12, 0.515, blk, { r: 0.05 }); cush.position.set(0.02, D.seats.driver.y - 0.07, 0); cush.rotation.z = 0.08; s.add(cush);
    const insert = rbox(0.44, 0.04, 0.32, perf, { r: 0.018 }); insert.position.set(0.03, D.seats.driver.y - 0.01, 0); insert.rotation.z = 0.08; s.add(insert);
    for (const dz of [-0.2, 0.2]) { const bol = rbox(0.46, 0.06, 0.1, tanL, { r: 0.03 }); bol.position.set(0.02, D.seats.driver.y - 0.005, dz); bol.rotation.z = 0.08; s.add(bol); }
    // back (reclined ~18°)
    const back = new THREE.Group(); back.position.set(-0.24, D.seats.driver.y - 0.04, 0); back.rotation.z = 0.32; s.add(back);
    const bk = rbox(0.12, 0.62, 0.515, blk, { r: 0.05 }); bk.position.set(-0.01, 0.32, 0); back.add(bk);
    const bkIns = rbox(0.04, 0.48, 0.32, perf, { r: 0.018 }); bkIns.position.set(0.06, 0.3, 0); back.add(bkIns);
    for (const dz of [-0.205, 0.205]) { const bol = rbox(0.07, 0.5, 0.09, tanL, { r: 0.03 }); bol.position.set(0.05, 0.3, dz); back.add(bol); }
    const head = rbox(0.12, 0.2, 0.28, tanL, { r: 0.05 }); head.position.set(0.0, 0.76, 0); back.add(head);
    const headBlk = rbox(0.1, 0.18, 0.3, blk, { r: 0.04 }); headBlk.position.set(-0.03, 0.76, 0); back.add(headBlk);
    for (const dz of [-0.07, 0.07]) back.add(cylinderBetween([-0.01, 0.62, dz], [-0.01, 0.68, dz], 0.006, TM.chrome()));
    return s;
  };
  seat(-0.42, 2.3); seat(0.42, 2.3);
  // rear bench (60/40) tan w/ black
  for (const [zc, w] of [[-0.32, 0.92], [0.465, 0.63]]) {
    const c = rbox(0.48, 0.13, w - 0.02, blk, { r: 0.05 }); c.position.set(1.73, 1.1, zc); c.rotation.z = 0.06; gr.add(c);
    const ci = rbox(0.4, 0.04, w - 0.16, perf, { r: 0.015 }); ci.position.set(1.75, 1.17, zc); ci.rotation.z = 0.06; gr.add(ci);
    const b = rbox(0.12, 0.6, w - 0.02, blk, { r: 0.05 }); b.position.set(1.55, 1.46, zc); b.rotation.z = 0.2; gr.add(b);
    const bi = rbox(0.04, 0.48, w - 0.16, perf, { r: 0.015 }); bi.position.set(1.62, 1.46, zc); bi.rotation.z = 0.2; gr.add(bi);
  }
  const benchBase = rbox(0.46, 0.25, 1.56, TM.texBlack(), { r: 0.02 }); benchBase.position.set(1.72, floorY + 0.14, 0); gr.add(benchBase);

  // ------------------------------------------- cab walls, headliner, pillars
  const headliner = new THREE.MeshStandardMaterial({ color: 0x262524, roughness: 0.95, side: THREE.DoubleSide });
  // moulded shell following the roof 3 cm below the sheet metal, ending in a slim header at the glass
  const zc = (v) => (v - 0.5) * 2 * 0.862, hlY = (x, z) => roofY(x, z) - 0.03;
  const xf = (z) => TX + 0.04 * Math.max(0, 1 - (z / D.windshield.tw) ** 2);
  const hl = new THREE.Mesh(patchQuad((u, v) => { const z = zc(v), x = 1.475 + u * (xf(z) - 0.10 - 1.475); return [x, hlY(x, z), z]; }, 40, 36), headliner); hl.name = 'headliner'; hl.receiveShadow = true; g.add(hl);
  const headerTrim = new THREE.Mesh(patchQuad((u, v) => { const z = zc(v) * 0.92, x0 = xf(z) - 0.10, x1 = xf(z) - 0.004, y0 = hlY(x0, z), y1 = D.windshield.ty - 0.016, x = x0 + (x1 - x0) * u; return [x, y0 + (y1 - y0) * u - 0.006 * Math.sin(u * Math.PI), z]; }, 8, 36), std('headerTrim', { color: 0x252526, roughness: 0.9, side: THREE.DoubleSide })); headerTrim.name = 'headerTrim'; g.add(headerTrim);
  const backTrim = new THREE.Mesh(new THREE.PlaneGeometry(1.9, D.roofRailY - floorY), new THREE.MeshStandardMaterial({ color: 0x1c1b1a, roughness: 0.9 }));
  backTrim.rotation.y = Math.PI / 2; backTrim.position.set(D.cabBackX + 0.045, (D.roofRailY + floorY) / 2, 0); g.add(backTrim);
  // cut a window opening in the back trim visually (dark glass frame from inside)
  const rwIn = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.36), TM.glassTint()); rwIn.rotation.y = Math.PI / 2; rwIn.position.set(D.cabBackX + 0.05, 1.72, 0); g.add(rwIn);
  backTrim.visible = true;
  // dome light + overhead console with map lights
  const ohc = rbox(0.24, 0.04, 0.3, black, { r: 0.015 }); const oy = hlY(2.94, 0) - 0.012; ohc.position.set(2.94, oy, 0); g.add(ohc);
  const mapL = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.03, 0.07), null); mapL.position.set(2.94, oy - 0.0225, -0.08); mapL.rotation.z = Math.PI / 2; g.add(mapL);
  const mapR = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.03, 0.07), null); mapR.position.set(2.94, oy - 0.0225, 0.08); mapR.rotation.z = Math.PI / 2; g.add(mapR);
  const dome = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.01, 0.12), null); dome.position.set(2.3, hlY(2.3, 0) - 0.007, 0); g.add(dome);
  out.lamps = { mapL, mapR, dome };
  // rear-view mirror
  const rvm = new THREE.Group(); rvm.position.set(TX + 0.005, 1.912, 0); g.add(rvm);
  rvm.add(cylinderBetween([0.04, 0.1, 0], [0, 0.0, 0], 0.008, black));
  const rvmHead = new THREE.Mesh(roundedBoxGeo(0.05, 0.075, 0.27, 0.025), black); rvmHead.position.set(-0.01, -0.02, 0); rvm.add(rvmHead);
  const rvmGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.248, 0.062), new THREE.MeshStandardMaterial({ name: 'mirror', color: 0xcfd6dc, metalness: 1, roughness: 0.02 }));
  rvmGlass.material.userData.unique = true; rvmGlass.name = 'rearViewGlass'; rvmGlass.userData.noMerge = true; rvm.rotation.y = -0.34;   // aimed at the driver
  rvmGlass.rotation.y = -Math.PI / 2; rvmGlass.position.set(-0.0445, -0.02, 0); rvm.add(rvmGlass);
  // sun visors (hinged at header)
  out.visors = [];
  for (const s of [-1, 1]) {
    const vh = new THREE.Group(); vh.position.set(TX - 0.075, hlY(TX - 0.075, 0.42) - 0.006, s * 0.42);  g.add(vh);
    const v = rbox(0.18, 0.025, 0.4, new THREE.MeshStandardMaterial({ color: 0x2a2928, roughness: 0.95 }), { r: 0.012 }); v.position.set(-0.09, -0.012, 0); vh.add(v);
    out.visors.push(vh);
  }
  const pillarTrim = new THREE.MeshStandardMaterial({ name: 'pillarTrim', color: 0x2f2f30, roughness: 0.72, side: THREE.DoubleSide });
  // moulded A-pillar grab handles: thick loops growing out of the trim at both ends (5490, 7874), round tweeter below (1527, 0111)
  for (const s of [-1, 1]) {
    // middle of the pillar trim (same surface as below) + a stand-off toward the cabin
    const pp = (u, off) => { const [x, y, z] = cab.wsPoint(s > 0 ? 1 : 0, u, 0), zz = Math.abs(z), zo = (D.cabHalfW - 0.06) - (D.cabHalfW - 0.06 - (D.roofRailHalfW - 0.03)) * u, v = 0.20; return [x - 0.020 - 0.085 * v - 0.020 * Math.sin(v * Math.PI) - off * 0.74, y - 0.010 - 0.030 * Math.sin(v * Math.PI) - off * 0.34, s * (zz - 0.020 + (zo - zz + 0.020) * v - off * 0.58)]; };
    const H = [[0.195, -0.030, 0.026], [0.198, -0.006, 0.0255], [0.222, 0.026, 0.0205], [0.275, 0.045, 0.0162], [0.360, 0.050, 0.0150], [0.445, 0.045, 0.0162], [0.498, 0.026, 0.0205], [0.522, -0.006, 0.0255], [0.525, -0.030, 0.026]].map(([u, o, r]) => [...pp(u, o), r]);
    const c = new THREE.CatmullRomCurve3(H.map((q) => new THREE.Vector3(q[0], q[1], q[2])), false, 'centripetal'), N = 40, S = 16, rows = [], mid = [], P = new THREE.Vector3(), T = new THREE.Vector3(), O = new THREE.Vector3(-0.74, -0.34, -0.58 * s).normalize();
    for (let i = 0; i <= N; i++) { const t = i / N; c.getPoint(t, P); c.getTangent(t, T); const k = t * (H.length - 1), j = Math.min(H.length - 2, Math.floor(k)), r = H[j][3] + (H[j + 1][3] - H[j][3]) * (k - j), A = O.clone().addScaledVector(T, -O.dot(T)).normalize(), B = new THREE.Vector3().crossVectors(T, A); mid.push(P.clone()); rows.push(Array.from({ length: S + 1 }, (_, q) => { const a = (q / S) * Math.PI * 2, u = Math.cos(a) * r * 0.80, v = Math.sin(a) * r * 1.12; return [P.x + A.x * u + B.x * v, P.y + A.y * u + B.y * v, P.z + A.z * u + B.z * v]; })); }
    const h = new THREE.Mesh(skin(rows, (p) => { let m = mid[0], d = 1e9; for (const q of mid) { const e = (q.x - p[0]) ** 2 + (q.y - p[1]) ** 2 + (q.z - p[2]) ** 2; if (e < d) { d = e; m = q; } } return [p[0] - m.x, p[1] - m.y, p[2] - m.z]; }), pillarTrim); h.name = 'grabHandle'; h.castShadow = h.receiveShadow = true; g.add(h);
    const q = pp(0.095, 0.004), tw = new THREE.Group(); tw.position.set(...q); tw.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(-0.72, -0.05, -0.69 * s).normalize()); g.add(tw);
    const dome = new THREE.Mesh(skin(Array.from({ length: 33 }, (_, i) => { const a = (i / 32) * Math.PI * 2; return [[0.0330, -0.014], [0.0330, 0], [0.0310, 0.0022], [0.0290, 0.0016]].map(([r, z]) => [Math.cos(a) * r, Math.sin(a) * r, z]); }), [0, 0, 1]), DM.satin()); dome.name = 'tweeterRing'; tw.add(dome);
    const gr = labelMesh(label('tweeter' + s, 220, 220, (k, W, Hh) => { k.beginPath(); k.arc(W / 2, Hh / 2, W / 2 - 2, 0, 7); k.clip(); k.fillStyle = '#0a0a0b'; k.fillRect(0, 0, W, Hh); k.fillStyle = '#3a3b3e'; for (let y = 2; y < Hh; y += 9) for (let x = (y % 18) / 2; x < W; x += 9) k.fillRect(x, y, 4.5, 4.5); }), 0.0595, 0.0595); gr.position.z = 0.0016; gr.name = 'tweeterGrille'; tw.add(gr);
  }

  // ------------------------------------- interior pillar + roof-rail trims
  const wsI = cab.wsPoint;
  for (const s of [1, -1]) {
    const geo = patchQuad((u, v) => {
      const [xw, yw, zw0] = wsI(s > 0 ? 1 : 0, u, 0.0);
      const zOut = (D.cabHalfW - 0.06) - (D.cabHalfW - 0.06 - (D.roofRailHalfW - 0.03)) * u;
      const z = Math.abs(zw0) - 0.02 + (zOut - Math.abs(zw0) + 0.02) * v;
      return [xw - 0.02 - 0.085 * v - 0.02 * Math.sin(v * Math.PI), yw - 0.01 - 0.03 * Math.sin(v * Math.PI), s * z];
    }, 16, 6);
    g.add(new THREE.Mesh(geo, pillarTrim));
    // B-pillar inner trim + roof side rail
    const pcy = (D.roofRailY + D.beltY) / 2 + 0.02;            // pillar trims lean IN with the greenhouse, behind the glass
    const bp = rbox(0.1, D.roofRailY - D.beltY, 0.05, pillarTrim, { r: 0.02 }); bp.position.set(D.bPillarX, pcy, s * (ghZ(pcy) - 0.052)); bp.rotation.x = -s * D.tumble; g.add(bp);
    const rail = rbox(TX - 1.476, 0.06, 0.08, pillarTrim, { r: 0.025 }); rail.position.set((TX + 1.476) / 2, D.roofRailY - 0.035, s * 0.828); g.add(rail);
    const cpil = rbox(0.12, D.roofRailY - D.beltY, 0.06, pillarTrim, { r: 0.02 }); cpil.position.set(D.cabBackX + 0.1, pcy, s * (ghZ(pcy) - 0.06)); cpil.rotation.x = -s * D.tumble; g.add(cpil);
  }
// (header trim is part of the headliner shell above)

  // --------------------------------------------- door panels (doorpanel.js, in the door groups)
  for (const [key, d] of Object.entries(cab.doors)) {
    if (d.front) {                                               // sail outline: up the A-pillar edge of the window frame
      const Yp = D.beltY, ct = Math.cos(D.tumble), A = (Y) => Math.min(-0.012, cab.XA(Y) - d.x1 - 0.010);
      d.sailPts = [[-0.150, 1.306], [-0.012, 1.306], [-0.012, 1.560], [A(1.638), 1.638], [-0.150, 1.585]].map(([x, Y]) => [x, (Y - Yp) / ct]);
    }
    buildDoorPanel(key, d);
  }
  buildApertures(g);

  // ---------------------------------------------------------------- HUD
  const hud = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.07), screens.hudMat);
  hud.position.set(3.72, 1.62, -0.42); hud.rotation.y = -Math.PI / 2; hud.renderOrder = 5;
  g.add(hud); out.hud = hud;

  out.update = (dt, t) => screens.update(dt, t);
  return out;
}
