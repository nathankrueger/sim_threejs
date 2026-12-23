// Lariat interior: two-tone dash (black upper / tan lower) with SUPER DUTY
// trim bar, 12" cluster + 12" SYNC screen (live canvases, see screens.js),
// HUD, steering wheel/column/stalks, center stack (4 chrome knobs), console,
// seats (seats.js), door trims (attached to door groups), overhead console, visors.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { TessellateModifier } from 'three/addons/modifiers/TessellateModifier.js';
import { D, ghZ, backX, skinY } from './dims.js';
import { TM, fordOvalMat, decalMat } from './mats.js';
import { mat } from '../core/materials.js';
import { rbox, cylinderBetween, tube } from '../core/geom.js';
import { shapeFrom, roundedBoxGeo, roofY, WSC, shell, topT, cornerDrop } from './body-cab.js';
import { frameAt } from './sculpt.js';
import { buildDash, buildWheel, buildColumn } from './dash.js';
import { skin } from './dash-kit.js';
import { buildScreens } from './screens.js';
import { buildDoorPanel } from './doorpanel.js';
import { buildApertures } from './aperture.js';
import { buildConsole } from './bins.js';
import { buildSeats } from './seats.js';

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

/** The dash's outer ends lean in with the body: everything beyond 62 cm from the middle is drawn in to stay 7 cm inside the skin at its height. */
function fitToBody(group) {
  const v = new THREE.Vector3(), Z0 = 0.62, inv = new THREE.Matrix4(); group.updateMatrixWorld(true);
  group.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes.position) return; let P = o.geometry.attributes.position, far = 0; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); far = Math.max(far, Math.abs(v.z)); } if (far <= Z0) return;
    o.geometry = new TessellateModifier(0.045, 7).modify(o.geometry.clone()); P = o.geometry.attributes.position;   // short edges first: big flat panels have to bend with the fine parts on them
    inv.copy(o.matrixWorld).invert();
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); const a = Math.abs(v.z), k = Math.min(1, (skinY(v.y) - 0.070 - Z0) / (0.875 - Z0)); if (a > Z0 && k < 1) { v.z = Math.sign(v.z) * (Z0 + (a - Z0) * k); v.applyMatrix4(inv); P.setXYZ(i, v.x, v.y, v.z); } }
    P.needsUpdate = true; o.geometry.computeBoundingSphere();
  });
}

/** The cab's rear top corners are well rounded: trims there are drawn in to stay `d` behind the painted surface. */
function keepBehindSkin(root, names, d = 0.018) {
  const S = []; for (let x = 1.28; x <= 1.86; x += 0.0125) for (let t = 1.50, e = topT(x); t <= e; t += 0.0125) { const p = shell(x, t), n = frameAt(shell, x, Math.min(t, e - 0.004), 0.002)[2]; S.push([...p, n.x, n.y, n.z]); }
  const v = new THREE.Vector3(), inv = new THREE.Matrix4(); root.updateMatrixWorld(true);
  root.traverse((o) => {
    if (!o.isMesh || !(names.includes(o.name) || names.includes(o.material?.name))) return;
    let P = o.geometry.attributes.position, near = false; for (let i = 0; i < P.count && !near; i++) { v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); near = v.x < 1.82; } if (!near) return;
    if (P.count < 1200) { o.geometry = new TessellateModifier(0.035, 7).modify(o.geometry.clone()); P = o.geometry.attributes.position; }
    inv.copy(o.matrixWorld).invert(); let moved = false;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(o.matrixWorld); if (v.x > 1.84 || v.y < 1.50) continue; const sg = Math.sign(v.z) || 1;
      for (let k = 0; k < 2; k++) { let b = null, bd = 0.02; const az = Math.abs(v.z); for (const q of S) { const e = (q[0] - v.x) ** 2 + (q[1] - v.y) ** 2 + (q[2] - az) ** 2; if (e < bd) { bd = e; b = q; } } if (!b) break; const h = (v.x - b[0]) * b[3] + (v.y - b[1]) * b[4] + (az - b[2]) * b[5] + d; if (h <= 0) break; v.set(v.x - b[3] * h, v.y - b[4] * h, sg * (az - b[5] * h)); moved = true; }
      v.applyMatrix4(inv); P.setXYZ(i, v.x, v.y, v.z);
    }
    if (moved) { P.needsUpdate = true; o.geometry.computeVertexNormals(); o.geometry.computeBoundingSphere(); }
  });
}

export function buildInterior(app, root, { cab }) {
  const g = new THREE.Group(); g.name = 'truckInterior'; root.add(g);
  // Interior authored around a 2.33 m H-point; shift to layout's H-point and lower the dash to the 56" cowl.
  const DX = D.hx - 2.33, TX = D.windshield.tx;
  const gs = new THREE.Group(); gs.position.set(DX, 0, 0); g.add(gs);       // steering, console, pedals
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

  // -------------------------------------------------------------- seats and belts (seats.js)
  buildSeats(g, { floorY });

  // ------------------------------------------- cab walls, headliner, pillars
  const headliner = new THREE.MeshStandardMaterial({ color: 0x262524, roughness: 0.95, side: THREE.DoubleSide });
  // moulded shell following the roof 3 cm below the sheet metal, ending in a slim header at the glass
  const zc = (v) => (v - 0.5) * 2 * (D.roofRailHalfW - 0.015), hlY = (x, z) => roofY(x, z) - 0.03;
  const xf = (z) => TX + 0.04 * Math.max(0, 1 - (z / D.windshield.tw) ** 2);
  const hl = new THREE.Mesh(patchQuad((u, v) => { const z = zc(v), x = 1.514 + u * (xf(z) - 0.092 - 1.514); return [x, hlY(x, z), z]; }, 40, 36), headliner); hl.name = 'headliner'; hl.receiveShadow = true; g.add(hl);
  const headerTrim = new THREE.Mesh(patchQuad((u, v) => { const z = zc(v) * 0.92, x0 = xf(z) - 0.10, x1 = xf(z) - 0.004, y0 = hlY(x0, z) - 0.0025, y1 = D.windshield.ty - 0.016 - WSC * (z / D.windshield.tw) ** 2 - cornerDrop(x1, z / D.windshield.tw), x = x0 + (x1 - x0) * u; return [x, y0 + (y1 - y0) * u - 0.006 * Math.sin(u * Math.PI), z]; }, 8, 36), std('headerTrim', { color: 0x252526, roughness: 0.9, side: THREE.DoubleSide })); headerTrim.name = 'headerTrim'; g.add(headerTrim);
  const backTrim = new THREE.Mesh(patchQuad((u, v) => { const y = floorY + (D.roofRailY - 0.012 - floorY) * v; return [backX(y) + 0.030, y, (1 - 2 * u) * Math.min(0.90, ghZ(y) - 0.045)]; }, 2, 14), new THREE.MeshStandardMaterial({ color: 0x1c1b1a, roughness: 0.9, side: THREE.DoubleSide }));   // leans and narrows with the cab
  backTrim.name = 'cabBackTrim'; g.add(backTrim);
  // cut a window opening in the back trim visually (dark glass frame from inside)
  const rwIn = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.36), TM.glassTint()); rwIn.rotation.y = Math.PI / 2; rwIn.position.set(backX(1.72) + 0.036, 1.72, 0); rwIn.rotation.order = 'ZYX'; rwIn.rotation.z = -Math.atan(0.142); g.add(rwIn);
  backTrim.visible = true;
  // dome light + overhead console with map lights
  const ohc = rbox(0.24, 0.04, 0.3, black, { r: 0.015 }); const oy = hlY(2.94, 0) - 0.012; ohc.position.set(2.94, oy, 0); g.add(ohc);
  const mapL = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.03, 0.07), null); mapL.position.set(2.94, oy - 0.0225, -0.08); mapL.rotation.z = Math.PI / 2; g.add(mapL);
  const mapR = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.03, 0.07), null); mapR.position.set(2.94, oy - 0.0225, 0.08); mapR.rotation.z = Math.PI / 2; g.add(mapR);
  const dome = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.01, 0.12), null); dome.position.set(2.3, hlY(2.3, 0) - 0.007, 0); g.add(dome);
  out.lamps = { mapL, mapR, dome };
  // rear-view mirror
  const rvm = new THREE.Group(); rvm.position.set(TX + 0.005, 1.912, 0); g.add(rvm);
  rvm.add(cylinderBetween([0.030, 0.074, 0], [0, 0.0, 0], 0.008, black));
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
  // A-pillar trims with their grab handles and tweeters, and the rails over the doors: aperture.js
  for (const s of [1, -1]) {
    // B- and C-pillar inner trims
    const pcy = (D.roofRailY + D.beltY) / 2 + 0.02;            // pillar trims lean IN with the greenhouse, behind the glass
    const bp = rbox(0.1, D.roofRailY - D.beltY, 0.05, pillarTrim, { r: 0.02 }); bp.position.set(D.bPillarX, pcy, s * (ghZ(pcy) - 0.052)); bp.rotation.x = -s * D.tumble; g.add(bp);
    const cpil = rbox(0.12, D.roofRailY - D.beltY, 0.06, pillarTrim, { r: 0.02 }); cpil.position.set(backX(pcy) + 0.098, pcy, s * (ghZ(pcy) - 0.06)); cpil.rotation.set(-s * D.tumble, 0, -Math.atan(0.142)); g.add(cpil);
  }
// (header trim is part of the headliner shell above)

  // --------------------------------------------- door panels (doorpanel.js, in the door groups)
  for (const [key, d] of Object.entries(cab.doors)) {
    buildDoorPanel(key, d);
  }
  buildApertures(g, cab, { pillarTrim, headliner });
  { const d = g.getObjectByName('dash'); if (d) fitToBody(d); }
  keepBehindSkin(g, ['headliner', 'cabBackTrim', 'pillarTrim', 'roofRailTrim']);

  // ---------------------------------------------------------------- HUD
  const hud = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.07), screens.hudMat);
  hud.position.set(3.72, 1.62, -0.42); hud.rotation.y = -Math.PI / 2; hud.renderOrder = 5;
  g.add(hud); out.hud = hud;

  out.update = (dt, t) => screens.update(dt, t);
  return out;
}
