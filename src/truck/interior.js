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
import { fillet, frameAt, subdivide } from './sculpt.js';
import { buildDash, buildWheel, buildColumn } from './dash.js';
import { buildScreens } from './screens.js';
import { buildDoorPanel } from './doorpanel.js';
import { buildApertures } from './aperture.js';
import { buildConsole } from './bins.js';
import { buildFootwells } from './footwell.js';
import { buildSeats } from './seats.js';
import { buildOverhead, headY, print } from './overhead.js';

function patchQuad(f, nu, nv) {
  const pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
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
  const carpet = new THREE.MeshStandardMaterial({ color: 0x2a2b2d, roughness: 1 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(D.windshield.bx - 0.05 - 1.47, 0.02, 1.62), carpet);
  floor.position.set((D.windshield.bx - 0.05 + 1.47) / 2, floorY, 0); floor.receiveShadow = true; g.add(floor);
  // carpet, liners and covers of the front footwells (footwell.js)
  buildFootwells(g, { floorY, carpet, print });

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
  const pedal = (w, h, x, y, z, tilt, ribs, cut, lip = 0) => {                              // world place, `cut`: corners taken off; `lip`: smooth band along the upper edge; the arm runs up into the dark under the dash
    const p = new THREE.Group(), q = slab(shapeFrom(fillet([[-w / 2 + cut, -h / 2], [w / 2 - cut, -h / 2], [w / 2, -h / 2 + cut], [w / 2, h / 2 - cut], [w / 2 - cut, h / 2], [-w / 2 + cut, h / 2], [-w / 2, h / 2 - cut], [-w / 2, -h / 2 + cut]], 0.004, 3)), 0.013, 0.003, pedalMat, 2); p.position.set(x - DX, y, z); p.rotation.z = tilt; gs.add(p); q.rotation.y = -Math.PI / 2; q.position.x = -0.006; p.add(q);
    for (let i = 0; i < ribs; i++) { const f = ((i + 0.5) / ribs - 0.5) * 0.88, k = 1.6 * Math.max(0, Math.abs(f * w) - (w / 2 - cut)), r = rbox(0.004, h * 0.90 - k - Math.max(0, lip - k / 2), (w * 0.5) / ribs, pedalMat, { r: 0.0012 }); r.position.set(-0.0070, -Math.max(0, lip - k / 2) / 2, f * w); p.add(r); }
    const arm = rbox(0.012, 0.22, 0.014, TM.satinBlack(), { r: 0.004 }); arm.position.set(0.026, h * 0.2 + 0.09, 0); arm.rotation.z = -0.17; p.add(arm); return p;
  };
  pedal(0.108, 0.058, 3.604, 1.005, -0.5255, -0.40, 14, 0.019, 0.017);      // wider than high, its upper quarter smooth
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
