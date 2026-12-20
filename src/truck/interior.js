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
import { slab, shapeFrom, roundedBoxGeo } from './body-cab.js';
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

export function buildInterior(app, root, { cab }) {
  const g = new THREE.Group(); g.name = 'truckInterior'; root.add(g);
  // Interior authored around a 2.33 m H-point; shift to layout's H-point and lower the dash to the 56" cowl.
  const DX = D.hx - 2.33, TX = D.windshield.tx;
  const DXD = DX + 0.05;                                    // dash sits a little further forward than the seats
  const WSX = D.windshield.bx - DXD, WSY = D.windshield.by + 0.01;   // windshield base in dash-local coords
  const gd = new THREE.Group(); gd.position.set(DXD, -0.01, 0); g.add(gd);   // dash, cluster, stack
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

  // -------------------------------------------------------------- dash
  // Upper dash (black) profile: windshield base → top → front lip → down to trim bar
  const upperProf = [[WSX, WSY], [3.15, 1.548], [2.98, 1.565], [2.91, 1.562], [2.875, 1.545], [2.862, 1.51], [2.86, 1.43], [2.875, 1.405], [3.02, 1.405], [WSX, WSY - 0.06]];
  gd.add(zExtrude(upperProf, -0.93, -0.66, black, { bevel: 0.02 }));
  gd.add(zExtrude(upperProf, -0.18, 0.93, black, { bevel: 0.02 }));
  // cluster pocket: dash face recessed behind the 12" cluster
  const pocketProf = [[WSX, WSY], [3.15, 1.548], [3.01, 1.56], [3.0, 1.44], [2.88, 1.432], [2.862, 1.42], [2.875, 1.405], [3.02, 1.405], [WSX, WSY - 0.06]];
  gd.add(zExtrude(pocketProf, -0.66, -0.18, black, { bevel: 0.008 }));   // abuts (no overlap) to avoid coplanar tops
  // SUPER DUTY trim bar across the passenger half (metallic) — photo 7875
  const bar = zExtrude([[2.855, 1.405], [2.865, 1.39], [2.9, 1.385], [2.9, 1.408]], 0.2, 0.9, trimMetal, { bevel: 0.004 });
  gd.add(bar);
  const sdl = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.022), dashSuperDutyMat());
  sdl.rotation.y = -Math.PI / 2; sdl.position.set(2.853, 1.397, 0.55); gd.add(sdl);
  // passenger upper storage bin lid (dark metallic look, photo 7875)
  const bin = rbox(0.03, 0.1, 0.6, new THREE.MeshStandardMaterial({ color: 0x2c2d30, metalness: 0.7, roughness: 0.3 }), { r: 0.01 });
  bin.position.set(2.866, 1.47, 0.56); gd.add(bin);
  // Lower dash (tan) profile
  const lowerProf = [[2.875, 1.39], [2.87, 1.3], [2.9, 1.16], [2.96, 1.06], [3.05, 1.0], [WSX, 0.98], [WSX, 1.39]];
  gd.add(zExtrude(lowerProf, -0.93, 0.93, tan, { bevel: 0.015 }));
  // glovebox seam + handle
  const gbHinge = new THREE.Group(); gbHinge.position.set(2.878, 1.13, 0.56); gbHinge.rotation.z = 0.0; gd.add(gbHinge);
  const gbDoor = rbox(0.028, 0.2, 0.47, tan, { r: 0.012 }); gbDoor.position.set(-0.016, 0.1, 0); gbHinge.add(gbDoor);
  const gbSeam = rbox(0.024, 0.204, 0.474, new THREE.MeshStandardMaterial({ color: 0x5f4a31, roughness: 0.9 }), { r: 0.012 }); gbSeam.position.set(-0.012, 0.1, 0); gbHinge.add(gbSeam);
  const gbHandle = rbox(0.014, 0.022, 0.1, trimMetal, { r: 0.006 }); gbHandle.position.set(-0.033, 0.175, 0); gbHinge.add(gbHandle);
  const gbBin = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.44), new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.95, side: THREE.BackSide }));
  gbBin.position.set(3.02, 1.22, 0.56); gd.add(gbBin);
  out.glovebox = gbHinge;
  // knee bolster under steering column (tan) + column shroud
  // instrument cluster hood (black) over the 12" cluster
  const hood = zExtrude([[2.99, 1.545], [2.965, 1.612], [2.905, 1.62], [2.852, 1.602], [2.846, 1.572], [2.93, 1.56]], -0.66, -0.18, black, { bevel: 0.015 });
  gd.add(hood);
  // cluster bezel + screen
  const screens = buildScreens(app);
  out.screens = screens;
  const clusterW = 0.33, clusterH = 0.125;
  const cluster = new THREE.Mesh(new THREE.PlaneGeometry(clusterW, clusterH), screens.clusterMat);
  cluster.position.set(2.945, 1.5, -0.42); cluster.rotation.y = -Math.PI / 2; cluster.rotateX(-0.2);
  gd.add(cluster);
  const cbez = new THREE.Mesh(new THREE.ShapeGeometry(roundedRectShape(clusterW + 0.03, clusterH + 0.03, 0.02)), TM.gloss());
  cbez.position.set(2.948, 1.5, -0.42); cbez.rotation.y = -Math.PI / 2; cbez.rotateX(-0.2); gd.add(cbez);
  
  // center stack housing (black, slightly proud) + SYNC screen
  const stack = rbox(0.06, 0.25, 0.36, black, { r: 0.015 }); stack.position.set(2.86, 1.44, 0.02); gd.add(stack);
  const syncW = 0.27, syncH = 0.17;
  const sync = new THREE.Mesh(new THREE.PlaneGeometry(syncW, syncH), screens.syncMat);
  sync.position.set(2.826, 1.455, 0.02); sync.rotation.y = -Math.PI / 2; sync.rotateX(0.0); gd.add(sync);
  const sbez = new THREE.Mesh(new THREE.ShapeGeometry(roundedRectShape(syncW + 0.024, syncH + 0.024, 0.012)), gloss);
  sbez.position.set(2.828, 1.455, 0.02); sbez.rotation.y = -Math.PI / 2; gd.add(sbez);
  out.syncScreen = sync; out.clusterScreen = cluster;
  // dash vents: tall vents each side of the screen + outer corner vents (chrome surrounds)
  const ventMat = new THREE.MeshStandardMaterial({ color: 0x101010, roughness: 0.6 });
  const vent = (x, y, z, w, h) => {
    const v = new THREE.Group(); v.position.set(x, y, z); gd.add(v);
    const fr = new THREE.Mesh(new THREE.ShapeGeometry(roundedRectShape(w + 0.016, h + 0.016, 0.01)), TM.chrome());
    fr.rotation.y = -Math.PI / 2; v.add(fr);
    const inner = new THREE.Mesh(new THREE.BoxGeometry(0.02, h, w), ventMat); inner.position.x = 0.016; v.add(inner);
    for (let i = 0; i < Math.round(h / 0.018); i++) { const sl = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.004, w - 0.01), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.5 })); sl.position.set(0.003, -h / 2 + 0.009 + i * 0.018, 0); v.add(sl); }   // 1 mm behind the chrome ring, 1 mm proud of the duct
    const tab = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.018), TM.chrome()); tab.position.set(-0.004, 0, 0); v.add(tab);
  };
  vent(2.83, 1.455, -0.19, 0.05, 0.14); vent(2.83, 1.455, 0.23, 0.05, 0.14);
  vent(2.875, 1.47, -0.83, 0.12, 0.09); vent(2.875, 1.47, 0.83, 0.12, 0.09);
  // climate control panel with 4 chrome knobs (photos 5806, 7875)
  const cp = rbox(0.04, 0.12, 0.3, black, { r: 0.012 }); cp.position.set(2.85, 1.29, 0.02); cp.rotation.z = -0.25; gd.add(cp);
  const knobs = [];
  for (const [z, y] of [[-0.075, 1.31], [0.115, 1.31], [-0.035, 1.27], [0.075, 1.27]]) {
    const k = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.019, 0.025, 28), TM.chrome());
    k.rotation.z = Math.PI / 2 - 0.25; k.position.set(2.83, y, z); gd.add(k); knobs.push(k);
    const cap = new THREE.Mesh(new THREE.CircleGeometry(0.014, 24), black); cap.rotation.y = -Math.PI / 2; cap.rotation.x = 0; cap.position.set(2.817, y + 0.003, z); gd.add(cap);
  }
  for (let i = 0; i < 8; i++) { const b = rbox(0.008, 0.016, 0.03, gloss, { r: 0.003 }); b.position.set(2.836, 1.29 - (i % 2) * 0.02, -0.11 + Math.floor(i / 2) * 0.072); b.rotation.z = -0.25; gd.add(b); }
  // hazard button (center, under screen) + start button + 400W outlet
  const hazard = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.012, 3), new THREE.MeshStandardMaterial({ color: 0xc81e1e, roughness: 0.4, emissive: 0x300000 }));
  hazard.rotation.z = Math.PI / 2; hazard.rotation.x = Math.PI / 2; hazard.position.set(2.822, 1.355, 0.02); gd.add(hazard);
  out.controls.hazard = hazard;
  const startBtn = new THREE.Group(); startBtn.position.set(2.855, 1.35, -0.2); gd.add(startBtn);
  const sRing = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.004, 8, 28), TM.chrome()); sRing.rotation.y = Math.PI / 2; startBtn.add(sRing);
  const sCap = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.017, 0.01, 28), decalMat('startBtn', 128, 128, (c, w, h) => { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); c.fillStyle = '#ddd'; c.font = 'bold 20px Arial'; c.textAlign = 'center'; c.fillText('ENGINE', w / 2, 52); c.fillText('START', w / 2, 74); c.fillText('STOP', w / 2, 96); }, { emissive: 0xff8833 }));
  sCap.material.transparent = false; sCap.material.depthWrite = true;
  sCap.rotation.z = Math.PI / 2; sCap.position.x = -0.004; startBtn.add(sCap);
  out.controls.start = startBtn; out.startCapMat = sCap.material;
  const outlet = rbox(0.01, 0.05, 0.05, black, { r: 0.004 }); outlet.position.set(2.85, 1.205, 0.12); gd.add(outlet);
  // exhaust brake switch (lower center stack, left of the outlet)
  const ebBtn = rbox(0.01, 0.026, 0.04, gloss, { r: 0.004 }); ebBtn.position.set(2.848, 1.205, 0.05); gd.add(ebBtn);
  const ebLed = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.004, 0.012), new THREE.MeshStandardMaterial({ color: 0x113311, emissive: 0x33ff55, emissiveIntensity: 0 }));
  ebLed.position.set(2.842, 1.214, 0.05); gd.add(ebLed);
  out.controls.exhaustBrake = ebBtn; out.ebLed = ebLed;
  // wireless charger tray (front of console)
  // headlight switch panel (left of the wheel, lower dash) — photo 5490
  const hlPanel = rbox(0.02, 0.07, 0.12, black, { r: 0.008 }); hlPanel.position.set(2.88, 1.2, -0.79); hlPanel.rotation.z = -0.3; gd.add(hlPanel);
  const hlKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.02, 24), TM.chrome());
  hlKnob.rotation.z = Math.PI / 2 - 0.3; hlKnob.position.set(2.865, 1.2, -0.79); gd.add(hlKnob);
  out.controls.headlightKnob = hlKnob;
  const fogBtn = rbox(0.008, 0.016, 0.022, gloss, { r: 0.003 }); fogBtn.position.set(2.868, 1.2, -0.74); fogBtn.rotation.z = -0.3; gd.add(fogBtn);
  out.controls.fogBtn = fogBtn;
  const cargoBtn = rbox(0.008, 0.016, 0.022, gloss, { r: 0.003 }); cargoBtn.name = 'cargoLampButton'; cargoBtn.position.set(2.874, 1.178, -0.74); cargoBtn.rotation.z = -0.3; gd.add(cargoBtn);
  out.controls.cargoBtn = cargoBtn;

  // ------------------------------------------------- steering column & wheel
  const colBase = [2.95, 1.3, -0.42], colTop = [2.76, 1.44, -0.42];
  const column = cylinderBetween(colBase, colTop, 0.055, black); gs.add(column);
  const shroud = rbox(0.18, 0.11, 0.13, black, { r: 0.04 }); shroud.position.set(2.82, 1.39, -0.42); shroud.rotation.z = -0.62; gs.add(shroud);
  const wheelPivot = new THREE.Group(); wheelPivot.position.set(2.72, 1.475, -0.42);
  wheelPivot.rotation.z = -0.48; // tilt: top of wheel toward the dash
  gs.add(wheelPivot);
  const wheel = new THREE.Group(); wheel.rotation.y = -Math.PI / 2; wheelPivot.add(wheel); // wheel plane faces -X (driver)
  const rimMat = mat('leatherTruckBlack');
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.017, 16, 64), rimMat); wheel.add(rim);
  // stitching hint (tan top section like photos: dark rim w/ contrast stitch)
  const hub = new THREE.Mesh(roundedBoxGeo(0.15, 0.12, 0.07, 0.03), black); hub.position.set(0, -0.015, 0.02); wheel.add(hub);
  const oval = new THREE.Mesh(new THREE.CircleGeometry(0.035, 32), fordOvalMat()); oval.scale.set(1, 0.42, 1); oval.position.set(0, -0.005, 0.058); wheel.add(oval);
  // spokes (3, with button pads)
  for (const [a, len] of [[0, 0.17], [Math.PI, 0.17], [-Math.PI / 2, 0.16]]) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(len, 0.045, 0.025), black);
    sp.position.set(Math.cos(a) * len * 0.55, Math.sin(a) * len * 0.55 - 0.01, 0.01); sp.rotation.z = a; wheel.add(sp);
    if (a !== -Math.PI / 2) for (let i = 0; i < 4; i++) { const b = rbox(0.016, 0.012, 0.006, gloss, { r: 0.003 }); b.position.set(Math.cos(a) * (0.075 + (i % 2) * 0.022), -0.005 + (i < 2 ? 0.012 : -0.012), 0.025); wheel.add(b); }
  }
  out.steering = wheel; out.wheelPivot = wheelPivot;
  // column shifter stalk (right side of column) — photos 5806, 7875
  const shifter = new THREE.Group(); shifter.position.set(2.79, 1.43, -0.36); gs.add(shifter);
  const sStalk = cylinderBetween([0, 0, 0], [-0.02, 0.15, 0.06], 0.011, black); shifter.add(sStalk);
  const sKnob = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.016, 0.05, 20), black); sKnob.position.set(-0.024, 0.18, 0.072); sKnob.rotation.x = 0.35; shifter.add(sKnob);
  const sTip = new THREE.Mesh(new THREE.CylinderGeometry(0.0185, 0.0185, 0.006, 20), TM.chrome()); sTip.position.set(-0.026, 0.205, 0.08); sTip.rotation.x = 0.35; shifter.add(sTip);
  out.controls.shifter = shifter;
  // turn-signal / high-beam stalk (left of column)
  const tstalk = new THREE.Group(); tstalk.position.set(2.79, 1.42, -0.48); gs.add(tstalk);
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
  const cBody = rbox(0.82, 0.38, 0.34, tan, { r: 0.04 }); cBody.position.set(2.32, floorY + 0.19 + 0.12, 0); consoleG.add(cBody);
  const cTopFront = rbox(0.36, 0.03, 0.3, black, { r: 0.01 }); cTopFront.position.set(2.57, floorY + 0.5, 0); consoleG.add(cTopFront);
  for (const dz of [-0.07, 0.07]) {
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.08, 24, 1, true), new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.8, side: THREE.DoubleSide }));
    cup.position.set(2.5, floorY + 0.475, dz); consoleG.add(cup);
  }
  const chargePad = rbox(0.14, 0.012, 0.2, new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.9 }), { r: 0.006 }); chargePad.position.set(2.7, floorY + 0.52, 0); chargePad.rotation.z = 0.3; consoleG.add(chargePad);
  // chrome strips along the console top edges (photo 5806)
  for (const dz of [-0.165, 0.165]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.008, 0.008), TM.chrome()); st.position.set(2.56, floorY + 0.515, dz); consoleG.add(st); }
  // armrest lid (black leather top, hinged at rear)
  const lidHinge = new THREE.Group(); lidHinge.position.set(1.93, floorY + 0.51, 0); consoleG.add(lidHinge);
  const lidMesh = rbox(0.46, 0.075, 0.32, mat('leatherTruckBlack'), { r: 0.035 }); lidMesh.position.set(0.23, 0.04, 0); lidHinge.add(lidMesh);
  const lidTan = rbox(0.46, 0.035, 0.33, tan, { r: 0.012 }); lidTan.position.set(0.23, -0.005, 0); lidHinge.add(lidTan);
  const bin2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.25, 0.28), new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.9, side: THREE.BackSide }));
  bin2.position.set(2.16, floorY + 0.39, 0); consoleG.add(bin2);
  out.consoleLid = lidHinge;

  // -------------------------------------------------------------- seats
  const perf = mat('leatherTanPerforated'), tanL = mat('leatherTan'), blk = mat('leatherTruckBlack');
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
  const hl = new THREE.Mesh(new THREE.PlaneGeometry(TX - 1.47, 1.72), headliner);
  hl.rotation.x = Math.PI / 2; hl.position.set((TX + 1.47) / 2, D.roofRailY - 0.02, 0); g.add(hl);
  const backTrim = new THREE.Mesh(new THREE.PlaneGeometry(1.9, D.roofRailY - floorY), new THREE.MeshStandardMaterial({ color: 0x1c1b1a, roughness: 0.9 }));
  backTrim.rotation.y = Math.PI / 2; backTrim.position.set(D.cabBackX + 0.045, (D.roofRailY + floorY) / 2, 0); g.add(backTrim);
  // cut a window opening in the back trim visually (dark glass frame from inside)
  const rwIn = new THREE.Mesh(new THREE.PlaneGeometry(1.24, 0.36), TM.glassTint()); rwIn.rotation.y = Math.PI / 2; rwIn.position.set(D.cabBackX + 0.05, 1.72, 0); g.add(rwIn);
  backTrim.visible = true;
  // dome light + overhead console with map lights
  const ohc = rbox(0.24, 0.04, 0.3, black, { r: 0.015 }); ohc.position.set(TX - 0.04, D.roofRailY - 0.035, 0); g.add(ohc);
  const mapL = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.03, 0.07), null); mapL.position.set(TX - 0.04, D.roofRailY - 0.059, -0.08); mapL.rotation.z = Math.PI / 2; g.add(mapL);
  const mapR = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.03, 0.07), null); mapR.position.set(TX - 0.04, D.roofRailY - 0.059, 0.08); mapR.rotation.z = Math.PI / 2; g.add(mapR);
  const dome = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.01, 0.12), null); dome.position.set(2.3, D.roofRailY - 0.0275, 0); g.add(dome);
  out.lamps = { mapL, mapR, dome };
  // rear-view mirror
  const rvm = new THREE.Group(); rvm.position.set(TX + 0.03, 1.895, 0); g.add(rvm);
  rvm.add(cylinderBetween([0.04, 0.1, 0], [0, 0.0, 0], 0.008, black));
  const rvmHead = new THREE.Mesh(roundedBoxGeo(0.05, 0.075, 0.27, 0.025), black); rvmHead.position.set(-0.01, -0.02, 0); rvm.add(rvmHead);
  const rvmGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.25, 0.058), new THREE.MeshStandardMaterial({ color: 0xcfd6dc, metalness: 1, roughness: 0.02 }));
  rvmGlass.rotation.y = -Math.PI / 2; rvmGlass.position.set(-0.036, -0.02, 0); rvm.add(rvmGlass);
  // sun visors (hinged at header)
  out.visors = [];
  for (const s of [-1, 1]) {
    const vh = new THREE.Group(); vh.position.set(TX - 0.06, D.roofRailY - 0.035, s * 0.42); g.add(vh);
    const v = rbox(0.18, 0.025, 0.4, new THREE.MeshStandardMaterial({ color: 0x2a2928, roughness: 0.95 }), { r: 0.012 }); v.position.set(-0.09, -0.012, 0); vh.add(v);
    out.visors.push(vh);
  }
  // grab handles on A-pillars
  for (const s of [-1, 1]) g.add(tube([[3.8, 1.6, s * 0.82], [3.68, 1.68, s * 0.81], [3.38, 1.86, s * 0.79], [3.26, 1.93, s * 0.78]], 0.012, black, { segments: 16 }));

  // ------------------------------------- interior pillar + roof-rail trims
  const pillarTrim = new THREE.MeshStandardMaterial({ color: 0x1d1c1b, roughness: 0.92, side: THREE.DoubleSide });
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
  const header = rbox(0.12, 0.05, 1.7, pillarTrim, { r: 0.02 }); header.position.set(TX - 0.02, D.roofRailY - 0.03, 0); g.add(header);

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

  // A small anchor at the dash center for sounds (blinker relay, chimes)
  const dashAnchor = new THREE.Object3D(); dashAnchor.position.set(2.85, 1.3, -0.2); gd.add(dashAnchor);
  out.dashAnchor = dashAnchor;

  // ---------------------------------------------------------------- HUD
  const hud = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.07), screens.hudMat);
  hud.position.set(3.72, 1.62, -0.42); hud.rotation.y = -Math.PI / 2; hud.renderOrder = 5;
  g.add(hud); out.hud = hud;

  out.update = (dt, t) => screens.update(dt, t);
  return out;
}
