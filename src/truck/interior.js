// Lariat interior: two-tone dash (black upper / tan lower) with SUPER DUTY
// trim bar, 12" cluster + 12" SYNC screen (live canvases, see screens.js),
// HUD, steering wheel/column/stalks, center stack (4 chrome knobs), console,
// seats, door trims (attached to door groups), overhead console, visors.
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { D, beltAt, ghZ } from './dims.js';
import { TM, dashSuperDutyMat, fordOvalMat, decalMat } from './mats.js';
import { mat } from '../core/materials.js';
import { rbox, roundedRectShape, cylinderBetween, tube } from '../core/geom.js';
import { slab, shapeFrom, roundedBoxGeo, roofY } from './body-cab.js';
import { buildDash, buildWheel } from './dash.js';
import { buildScreens } from './screens.js';

function patchQuad(f, nu, nv) {
  const pos = [], idx = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) pos.push(...f(i / nu, j / nv));
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i; idx.push(a, a + 1, a + nu + 1, a + 1, a + nu + 2, a + nu + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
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
  const floor = new THREE.Mesh(new THREE.BoxGeometry(D.windshield.bx - 0.05 - 1.47, 0.02, 1.9), carpet);
  floor.position.set((D.windshield.bx - 0.05 + 1.47) / 2, floorY, 0); floor.receiveShadow = true; g.add(floor);
  // driveline tunnel
  const tunnel = rbox(1.1, 0.16, 0.36, carpet, { r: 0.06 }); tunnel.position.set(2.55, floorY + 0.07, 0); gs.add(tunnel);
  // SUPER DUTY rubber floor liners (front) with ribbing
  for (const s of [-1, 1]) {
    const liner = rbox(0.7, 0.02, 0.6, TM.texBlack(), { r: 0.01 }); liner.position.set(2.82, floorY + 0.015, s * 0.5); gs.add(liner);
    for (let i = 0; i < 9; i++) { const rib = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.008, 0.012), TM.texBlack()); rib.position.set(2.8, floorY + 0.028, s * 0.5 - 0.22 + i * 0.055); gs.add(rib); }
    const sd = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.04), decalMat('mat_sd', 512, 64, (c, w, h) => { c.font = 'italic 900 44px Arial'; c.fillStyle = 'rgba(70,70,70,0.95)'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('SUPER DUTY', w / 2, h / 2); }));
    sd.rotation.x = -Math.PI / 2; sd.rotation.z = Math.PI / 2; sd.position.set(2.56, floorY + 0.027, s * 0.5); gs.add(sd);
  }
  // firewall / toe board
  const toe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 1.85), carpet); toe.position.set(3.18, floorY + 0.22, 0); toe.rotation.z = 0.6; gs.add(toe);

  // -------------------------------------------------------------- dash (dash.js)
  const screens = buildScreens(app);
  out.screens = screens;
  buildDash(g, screens, out);

  // ------------------------------------------------- steering column & wheel
  const colBase = [2.95, 1.27, -0.42], colTop = [2.75, 1.41, -0.42];
  const column = cylinderBetween(colBase, colTop, 0.05, black); gs.add(column);
  const shroud = rbox(0.20, 0.105, 0.125, black, { r: 0.04 }); shroud.position.set(2.80, 1.345, -0.42); shroud.rotation.z = -0.52; gs.add(shroud);
  const wheelPivot = new THREE.Group(); wheelPivot.position.set(2.70, 1.44, -0.42);
  wheelPivot.rotation.z = -0.48; // tilt: top of wheel toward the dash
  gs.add(wheelPivot);
  const rimMat = mat('leatherTruckBlack');
  const wheel = buildWheel(rimMat); wheel.rotation.y = -Math.PI / 2; wheelPivot.add(wheel); // wheel plane faces -X (driver)
  wheel.userData.oval.material = fordOvalMat();
  out.steering = wheel; out.wheelPivot = wheelPivot;
  // column shifter stalk (right side of column) — photos 5806, 7875
  const shifter = new THREE.Group(); shifter.position.set(2.79, 1.375, -0.352); gs.add(shifter);
  const sStalk = cylinderBetween([0, 0, 0], [-0.02, 0.15, 0.06], 0.011, black); shifter.add(sStalk);
  const sKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.05, 20), black); sKnob.position.set(-0.024, 0.18, 0.072); sKnob.rotation.x = 0.35; shifter.add(sKnob);
  const sTip = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0185, 0.006, 20), TM.chrome()); sTip.position.set(-0.026, 0.205, 0.08); sTip.rotation.x = 0.35; shifter.add(sTip);
  out.controls.shifter = shifter;
  // turn-signal / high-beam stalk (left of column)
  const tstalk = new THREE.Group(); tstalk.position.set(2.79, 1.375, -0.48); gs.add(tstalk);
  tstalk.add(cylinderBetween([0, 0, 0], [-0.03, 0.0, -0.13], 0.009, black));
  const ttip = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.04, 16), black); ttip.rotation.x = Math.PI / 2; ttip.position.set(-0.03, 0, -0.14); tstalk.add(ttip);
  out.controls.turnStalk = tstalk;
  // pedals
  const pedalMat = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.7 });
  const brake = rbox(0.03, 0.08, 0.11, pedalMat, { r: 0.008 }); brake.position.set(2.98, floorY + 0.2, -0.36); brake.rotation.z = 0.5; gs.add(brake);
  const gas = rbox(0.02, 0.14, 0.05, pedalMat, { r: 0.006 }); gas.position.set(3.02, floorY + 0.15, -0.24); gas.rotation.z = 0.45; gs.add(gas);
  out.gasPedal = gas;
  const rest = rbox(0.02, 0.12, 0.07, pedalMat, { r: 0.006 }); rest.position.set(3.05, floorY + 0.12, -0.6); rest.rotation.z = 0.55; gs.add(rest);

  // ------------------------------------------------------------ console
  const consoleG = new THREE.Group(); gs.add(consoleG);
  const cBody = rbox(0.50, 0.38, 0.34, tan, { r: 0.03 }); cBody.position.set(2.16, floorY + 0.31, 0); consoleG.add(cBody);
  const TY = floorY + 0.375;                                   // tray height: below the HVAC knobs
  const cFront = rbox(0.50, 0.20, 0.325, tan, { r: 0.02 }); cFront.position.set(2.62, TY - 0.235, 0); consoleG.add(cFront);
  for (const z of [-0.157, 0.157]) { const sd = rbox(0.50, 0.15, 0.012, tan, { r: 0.005 }); sd.position.set(2.62, TY - 0.09, z); consoleG.add(sd); }
  const satinC = std('consoleSatin', { color: 0x2a2b2e, roughness: 0.44, metalness: 0.05 }), wellM = std('consoleWell', { color: 0x141415, roughness: 0.85, side: THREE.DoubleSide });
  // top plate with real openings: phone tray up front, two cupholders, small bin
  const flatG = new THREE.Group(); flatG.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 1, 0))); flatG.position.set(0, TY, 0); consoleG.add(flatG);
  const top = roundedRectShape(0.48, 0.345, 0.02, { cx: 2.63 });
  const wells = [[2.775, 0, 0.15, 0.25, 0.014, 0.05], [2.625, 0.075, 0.105, 0.10, 0.012, 0.09]];
  for (const [x, z, w, h, r] of wells) top.holes.push(roundedRectShape(w, h, r, { cx: x, cy: -z, path: true }));
  for (const z of [-0.055, 0.055]) { const h = new THREE.Path(); h.absarc(2.485, -z, 0.0415, 0, Math.PI * 2); top.holes.push(h); }
  const plate = slab(top, 0.03, 0.005, satinC, 3); plate.name = 'consoleTop'; flatG.add(plate);
  for (const [x, z, w, h, r, d] of wells) { const wg = new THREE.ExtrudeGeometry(roundedRectShape(w + 0.004, h + 0.004, r, { cx: x, cy: -z }), { depth: d, bevelEnabled: false }); const wm = new THREE.Mesh(wg, wellM); wm.position.z = -d - 0.006; wm.name = 'consoleWell'; const ix = wg.getIndex(); void ix; wg.setDrawRange(0, Infinity); trimLid(wg, d); flatG.add(wm); }
  function trimLid(geo, d) { const p = geo.attributes.position, keep = []; for (let i = 0; i < p.count; i += 3) if (!(p.getZ(i) > d - 1e-4 && p.getZ(i + 1) > d - 1e-4 && p.getZ(i + 2) > d - 1e-4)) for (let k = 0; k < 3; k++) keep.push(p.getX(i + k), p.getY(i + k), p.getZ(i + k)); geo.dispose(); geo.setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)); geo.deleteAttribute('uv'); geo.deleteAttribute('normal'); geo.clearGroups(); geo.computeVertexNormals(); }
  for (const z of [-0.055, 0.055]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.036, 0.075, 40, 1, true), wellM); c.position.set(2.485, TY - 0.042, z); c.name = 'cupholder'; consoleG.add(c); const bt = new THREE.Mesh(new THREE.CircleGeometry(0.037, 32), wellM); bt.rotation.x = -Math.PI / 2; bt.position.set(2.485, TY - 0.078, z); consoleG.add(bt); for (let k = 0; k < 3; k++) { const f = rbox(0.004, 0.03, 0.014, TM.rubber(), { r: 0.0015 }); const q = (k / 3) * Math.PI * 2; f.position.set(2.485 + Math.cos(q) * 0.0385, TY - 0.028, z + Math.sin(q) * 0.0385); f.rotation.y = -q; consoleG.add(f); } }
  const chargePad = rbox(0.12, 0.006, 0.19, TM.rubber(), { r: 0.003 }); chargePad.position.set(2.775, TY - 0.05, 0); consoleG.add(chargePad);
  for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.0016, 0.003), TM.rubber()); r.position.set(2.775, TY - 0.0465, -0.06 + i * 0.02); consoleG.add(r); }
  // bright side rails along the console (photo 5806)
  for (const dz of [-0.168, 0.168]) { const st = rbox(0.49, 0.016, 0.012, trimMetal, { r: 0.004 }); st.position.set(2.63, TY + 0.004, dz); consoleG.add(st); const sc = rbox(0.49, 0.004, 0.0035, TM.chrome(), { r: 0.0015 }); sc.position.set(2.63, TY + 0.0125, dz); consoleG.add(sc); }
  // armrest lid (black leather top, hinged at rear)
  const lidHinge = new THREE.Group(); lidHinge.position.set(1.93, floorY + 0.51, 0); consoleG.add(lidHinge);
  const lidMesh = rbox(0.46, 0.075, 0.32, mat('leatherTruckBlack'), { r: 0.035 }); lidMesh.position.set(0.23, 0.04, 0); lidHinge.add(lidMesh);
  const lidTan = rbox(0.46, 0.035, 0.33, tan, { r: 0.012 }); lidTan.position.set(0.23, -0.005, 0); lidHinge.add(lidTan);
  const bin2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.25, 0.28), new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.9, side: THREE.BackSide }));
  bin2.position.set(2.16, floorY + 0.39, 0); consoleG.add(bin2);
  out.consoleLid = lidHinge;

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
    const cush = rbox(0.52, 0.12, 0.54, blk, { r: 0.05 }); cush.position.set(0.02, D.seats.driver.y - 0.07, 0); cush.rotation.z = 0.08; s.add(cush);
    const insert = rbox(0.44, 0.04, 0.32, perf, { r: 0.018 }); insert.position.set(0.03, D.seats.driver.y - 0.01, 0); insert.rotation.z = 0.08; s.add(insert);
    for (const dz of [-0.2, 0.2]) { const bol = rbox(0.46, 0.06, 0.1, tanL, { r: 0.03 }); bol.position.set(0.02, D.seats.driver.y - 0.005, dz); bol.rotation.z = 0.08; s.add(bol); }
    // back (reclined ~18°)
    const back = new THREE.Group(); back.position.set(-0.24, D.seats.driver.y - 0.04, 0); back.rotation.z = 0.32; s.add(back);
    const bk = rbox(0.12, 0.62, 0.54, blk, { r: 0.05 }); bk.position.set(-0.01, 0.32, 0); back.add(bk);
    const bkIns = rbox(0.04, 0.48, 0.32, perf, { r: 0.018 }); bkIns.position.set(0.06, 0.3, 0); back.add(bkIns);
    for (const dz of [-0.205, 0.205]) { const bol = rbox(0.07, 0.5, 0.09, tanL, { r: 0.03 }); bol.position.set(0.05, 0.3, dz); back.add(bol); }
    const head = rbox(0.12, 0.2, 0.28, tanL, { r: 0.05 }); head.position.set(0.0, 0.76, 0); back.add(head);
    const headBlk = rbox(0.1, 0.18, 0.3, blk, { r: 0.04 }); headBlk.position.set(-0.03, 0.76, 0); back.add(headBlk);
    for (const dz of [-0.07, 0.07]) back.add(cylinderBetween([-0.01, 0.62, dz], [-0.01, 0.68, dz], 0.006, TM.chrome()));
    return s;
  };
  seat(-0.42, 2.3); seat(0.42, 2.3);
  // rear bench (60/40) tan w/ black
  for (const [zc, w] of [[-0.3, 0.92], [0.52, 0.66]]) {
    const c = rbox(0.48, 0.13, w - 0.02, blk, { r: 0.05 }); c.position.set(1.73, 1.1, zc); c.rotation.z = 0.06; gr.add(c);
    const ci = rbox(0.4, 0.04, w - 0.16, perf, { r: 0.015 }); ci.position.set(1.75, 1.17, zc); ci.rotation.z = 0.06; gr.add(ci);
    const b = rbox(0.12, 0.6, w - 0.02, blk, { r: 0.05 }); b.position.set(1.55, 1.46, zc); b.rotation.z = 0.2; gr.add(b);
    const bi = rbox(0.04, 0.48, w - 0.16, perf, { r: 0.015 }); bi.position.set(1.62, 1.46, zc); bi.rotation.z = 0.2; gr.add(bi);
  }
  const benchBase = rbox(0.46, 0.25, 1.75, TM.texBlack(), { r: 0.02 }); benchBase.position.set(1.72, floorY + 0.14, 0); gr.add(benchBase);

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
  // moulded A-pillar grab handles: ends sunk into the trim (photos 1524, 5488)
  for (const s of [-1, 1]) {
    const pp = (u, off) => { const [x, y, z] = cab.wsPoint(s > 0 ? 1 : 0, u, 0), zz = Math.abs(z); return [x - 0.066 - off * 0.45, y - 0.036 - off * 0.35, s * (zz + 0.012 - off * 0.8)]; };
    const h = tube([pp(0.10, -0.012), pp(0.125, 0.012), pp(0.16, 0.034), pp(0.24, 0.040), pp(0.32, 0.034), pp(0.355, 0.012), pp(0.38, -0.012)], 0.0125, black, { segments: 48 }); h.name = 'grabHandle'; g.add(h);
  }

  // ------------------------------------- interior pillar + roof-rail trims
  const pillarTrim = new THREE.MeshStandardMaterial({ name: 'pillarTrim', color: 0x2c2b2a, roughness: 0.92, side: THREE.DoubleSide });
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

  // --------------------------------------------- door trims (in door groups)
  for (const [key, d] of Object.entries(cab.doors)) {
    const t = new THREE.Group(); t.position.z = -0.056; d.inner.add(t); // right-side convention: inward = -z (6 mm off the skin's inner face)
    const L = -d.len;
    const hX = d.x1, topPts = [];                               // trim top follows the (S-dipped) belt line
    for (let i = 0; i <= 24; i++) { const x = L + 0.02 + ((-0.06 - L - 0.02) * i) / 24; topPts.push([x, beltAt(hX + x) - 0.016]); }
    const panelShape = shapeFrom([[-0.02, D.doorBotY + 0.05], [L + 0.02, D.doorBotY + 0.05], ...topPts, [-0.02, beltAt(hX - 0.02) - 0.12]]);
    const base = slab(panelShape, 0.03, 0.01, black, 2); base.scale.z = -1; t.add(base); // body extends inward
    // tan insert + armrest
    const ins = slab(shapeFrom([[-0.08, 0.98], [L + 0.07, 0.98], [L + 0.07, 1.26], [-0.08, 1.26]]), 0.01, 0.004, tan, 2);
    ins.scale.z = -1; ins.position.z = -0.012; t.add(ins);
    const arm = rbox(Math.abs(L) * 0.55, 0.05, 0.1, tan, { r: 0.02 }); arm.position.set(L * 0.42, 1.12, -0.08); t.add(arm);
    const pull = rbox(0.18, 0.03, 0.04, black, { r: 0.012 }); pull.position.set(L * 0.35, 1.2, -0.1); t.add(pull);
    // B&O speaker grille (lower front)
    const spk = new THREE.Mesh(new THREE.CircleGeometry(0.085, 32), new THREE.MeshStandardMaterial({ color: 0x777a7d, metalness: 0.7, roughness: 0.45 }));
    spk.scale.set(1.15, 0.85, 1); spk.position.set(d.front ? -0.2 : L + 0.2, 0.86, -0.004); spk.rotation.y = Math.PI; t.add(spk);
    // chrome inner handle
    const ih = rbox(0.09, 0.025, 0.012, TM.chrome(), { r: 0.008 }); ih.position.set(d.front ? -0.18 : -0.12, 1.33, -0.012); t.add(ih);
    // window switch pod on armrest
    const pod = rbox(0.12, 0.02, 0.07, black, { r: 0.008 }); pod.position.set(d.front ? -0.25 : -0.15, 1.15, -0.09); t.add(pod);
    const sw = rbox(0.025, 0.012, 0.02, gloss, { r: 0.004 }); sw.position.set(d.front ? -0.25 : -0.15, 1.165, -0.09); t.add(sw);
    d.windowSwitch = pod; d.trim = t;
    // window/top trim strip
    t.add(tube(topPts.map(([x, y]) => [x, y + 0.004, -0.03]), 0.012, black, { segments: 48 }));   // sill trim along the belt
  }

  // ---------------------------------------------------------------- HUD
  const hud = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.07), screens.hudMat);
  hud.position.set(3.72, 1.62, -0.42); hud.rotation.y = -Math.PI / 2; hud.renderOrder = 5;
  g.add(hud); out.hud = hud;

  out.update = (dt, t) => screens.update(dt, t);
  return out;
}
