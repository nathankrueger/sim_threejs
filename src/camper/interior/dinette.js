// Face-to-face dinette, driver side (2340, 2818, 3077, 3095, 3102–3106, 3109–3117, 5576):
// all-wood bench boxes standing on the wing-height vinyl platform, black / grey channel-stitched
// cushions, a round-cornered table that slides up and down a cream frame on the wall, one leg under it, rear-bench aisle face = drawer front lying on it +
// round register, front-bench aisle face = one black converter faceplate (furnace grille left,
// breakers behind a side-hinged door right) + round vent, two round speakers on the front bench's
// table side, front seat lifts to the water-heater bay, Greystokes panel around the EXIT window,
// arched black valance, two identical thin lift-up uppers wall to wall, and the animated
// conversion to the 40×75 bed (the table slides down level with the benches, cushions crosswise, 3103).
import * as THREE from 'three';
import { mat, matTiled } from '../../core/materials.js';
import { Actuator, ease, seg, lerp } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { boxProjectUV } from '../../core/geom.js';
import { K, lmat, wood, woodDark, ply, makeRun, faceFrame, hollowBox, liftDoor, drawer, slab, solid, walkable, meshBox, boxGeo, mergeAt, plate, layTiles } from './kit.js';
import { channelCushion, cushionVinyl, valance } from './soft.js';
import { ZONES, OPENINGS } from '../../layout.js';

export const DINETTE = {
  rear: { x0: ZONES.rearBench.x[0], x1: ZONES.rearBench.x[1] },     // [-0.636, -0.040]
  front: { x0: ZONES.frontBench.x[0], x1: ZONES.frontBench.x[1] },  // [0.731, 1.305]
  zW: K.zL, zA: K.dinetteAisleZ,
};
const BZ = -K.basement;                    // basement wall line (inner face)

/** three-band channel cushion as a group; `turn` rotates the stitched face (about z) from +y */
/** rounded rectangle as a Shape, lower left corner at x, y */
const roundedPath = (x, y, w, h, r) => { const p = new THREE.Shape(); p.moveTo(x + r, y); p.lineTo(x + w - r, y); p.quadraticCurveTo(x + w, y, x + w, y + r); p.lineTo(x + w, y + h - r); p.quadraticCurveTo(x + w, y + h, x + w - r, y + h); p.lineTo(x + r, y + h); p.quadraticCurveTo(x, y + h, x, y + h - r); p.lineTo(x, y + r); p.quadraticCurveTo(x, y, x + r, y); return p; };

export function cushion(parent, w, h, len, { channels, turn = 0, flip = false, seed = 1 }) {
  const g = new THREE.Group(); g.userData.mergeKids = true;
  const { sheet, side } = channelCushion(w, h, len, { channels, flip, seed });
  const tone = ['black', 'grey', 'black'], put = (geo, m) => { geo.rotateZ(turn); const q = new THREE.Mesh(geo, m); q.castShadow = q.receiveShadow = true; g.add(q); };
  sheet.forEach((b, i) => put(b, cushionVinyl(tone[i], true))); side.forEach((b, i) => put(b, cushionVinyl(tone[i], false)));
  parent.add(g); return g;
}

export function buildDinette(ctx) {
  const { app, root } = ctx;
  const G = 'Dinette';
  const zW = K.zL, zA = DINETTE.zA;
  const zMid = (zW + zA) / 2, zLen = zA - zW;
  const R = DINETTE.rear, Fr = DINETTE.front;
  const base = K.seatBase, X1 = K.bulkX - 0.001, deckY = K.dinPlat;
  const tableX = [R.x1 + 0.005, Fr.x0 - 0.005], tcx = (tableX[0] + tableX[1]) / 2;
  const vinyl = matTiled('vinylPlank', 1, 1);
  ctx.breakers = { main: true, converter: true, kitchen: true, fridge: true, wh: true, ac: true };

  // ---------------------------------------------------------------- vinyl platform between the benches, level from the wall to the aisle (3095, 3104)
  // a thin shelf with a full round nose, 4.4 cm lower than the step beside it and open underneath: the aisle's floor runs on below it (3104, 3095)
  layTiles(slab(root, [R.x1 - 0.015, deckY - 0.030, zW - 0.012], [Fr.x0 + 0.015, deckY, zA], vinyl, { tile: 2.4, r: 0.0149 }), 'x', [R.x1 - 0.3, zA - 0.208]).name = 'dinettePlatform';
  walkable(app, [R.x1, K.F, zW], [Fr.x0, deckY, zA]);

  // ---------------------------------------------------------------- bench boxes: all Greystokes wood
  const aisle = makeRun(root, '+z', zA);
  const rDrawer = [R.x0 + 0.069, R.x1 - 0.096, 1.707, 1.918];      // the opening: the front laps 12 mm over it all round
  faceFrame(aisle, R.x0 + 0.001, R.x1, K.F + 0.006, base, [rDrawer]).name = 'rearBenchFace';
  const LT = 0.018, hingeX = Fr.x1 - 0.13;                                                   // the front bench's lid lies on its box, its edge shows as a strip under the cushion (3104-3106, 3116; user)
  faceFrame(aisle, Fr.x0, X1, K.stepTop - 0.025, base - LT, []).name = 'frontBenchFace';      // runs on behind the step's rounded edge: no dark slit there
  slab(aisle, [Fr.x0, K.F + 0.006, -0.019], [Fr.x0 + 0.045, K.stepTop - 0.025, 0], ply(), { grain: 'y' }).name = 'frontBenchCorner';      // it reaches the floor in the 3 cm between the bench's corner and the step (3095)
  for (const [b, x1] of [[R, R.x1], [Fr, X1]]) {
    const isR = b === R, tx = isR ? b.x1 - 0.019 : b.x0;                                    // table-facing panel
    slab(root, [tx, deckY, zW], [tx + 0.019, isR ? base : base - LT, zA - 0.019], ply(), { grain: 'z' });
    slab(root, [tx, K.F + 0.006, BZ], [tx + 0.019, deckY, zA - 0.019], ply(), { grain: 'z' });
    // seat deck between the table panel and the back (finished wood: it shows in the gaps between cushions)
    const dx0 = isR ? b.x0 + 0.001 : hingeX, dx1 = isR ? b.x1 - 0.019 : x1 - 0.001;
    slab(root, [dx0, base - 0.018, zW + 0.002], [dx1, base, isR ? zA - 0.019 : zA], wood(), { cast: false, grain: 'z' });      // behind the front bench's lid the same strip runs on to the wall (3104)
    solid(app, [b.x0, K.F, zW], [x1, K.seatTop, zA]);
  }

  // ---------------------------------------------------------------- rear bench aisle face: the drawer's front lies on the panel like the doors, all its thickness proud (3104; user); its round register is in furnace.js
  drawer({ run: aisle, x0: rDrawer[0] - 0.012, x1: rDrawer[1] + 0.012, y0: rDrawer[2] - 0.012, y1: rDrawer[3] + 0.012, depth: 0.36, id: 'dinette.benchDrawer', label: 'Dinette bench drawer', group: G });

  // ---------------------------------------------------------------- front bench, table side: two round speakers stacked by the aisle corner + small lit socket (3095)
  const tside = makeRun(root, '-x', Fr.x0);                                                 // local x = world z
  ctx.dinetteSpeakers = [0.130, 0.275].map((dy) => {
    const sp = new THREE.Group(); sp.userData.static = true; sp.position.set(zA - 0.115, deckY + dy, 0.001); tside.add(sp);
    sp.add(new THREE.Mesh(new THREE.TorusGeometry(0.0475, 0.0055, 10, 44), lmat('blackMatte')));
    const cone = new THREE.Mesh(new THREE.LatheGeometry([[0.0465, 0.005], [0.023, 0.0024], [0.014, 0.0066], [0, 0.007]].map(([r, z]) => new THREE.Vector2(r, z)), 36).rotateX(Math.PI / 2), lmat('blackMatte')); sp.add(cone);
    return sp;
  });
  { const p = plate(0.036, 0.062, 0.006, 0.003, lmat('black')); p.position.set(zA - 0.225, deckY + 0.265, 0.006); tside.add(p);
    const led = new THREE.Mesh(new THREE.CircleGeometry(0.0014, 10), new THREE.MeshStandardMaterial({ color: 0x0a2a10, emissive: 0x4dff6a, emissiveIntensity: 1.2 })); led.position.set(zA - 0.225, deckY + 0.248, 0.0066); tside.add(led); }

  // ---------------------------------------------------------------- front bench aisle face: ONE black converter faceplate (3104–3106)
  const PW = 0.336, PH = 0.184, PZ = 0.010;
  const cp = new THREE.Group(); cp.name = 'converterPlate'; cp.userData.static = true; cp.position.set(Fr.x0 + 0.257, deckY + 0.227, 0); cp.scale.set(1.06, 1, 1); aisle.add(cp);
  const plateBlack = new THREE.MeshStandardMaterial({ name: 'converterBlack', color: 0x151517, roughness: 0.5 });
  const face = plate(PW, PH, 0.012, 0.006, plateBlack); face.position.z = PZ; cp.add(face);
  // raised rim around the plate
  { const rim = new THREE.Shape(); const w2 = PW / 2, h2 = PH / 2; rim.moveTo(-w2, -h2); rim.lineTo(w2, -h2); rim.lineTo(w2, h2); rim.lineTo(-w2, h2); rim.closePath();
    const hp = new THREE.Path(), a = w2 - 0.011, b = h2 - 0.011; hp.moveTo(-a, -b); hp.lineTo(-a, b); hp.lineTo(a, b); hp.lineTo(a, -b); hp.closePath(); rim.holes.push(hp);
    const rg = new THREE.ExtrudeGeometry(rim, { depth: 0.004, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelOffset: -0.002, bevelSegments: 2 }); rg.translate(0, 0, PZ - 0.001); cp.add(new THREE.Mesh(rg, plateBlack)); }
  // grille: louvers across a dark opening
  const grille = new THREE.Group(); grille.name = 'furnaceGrille'; grille.userData.static = true; grille.position.set(-0.084, 0, PZ); cp.add(grille);
  grille.add(meshBox(0.136, 0.148, 0.004, lmat('blackMatte'), [0, 0, 0.0015], { cast: false }));
  for (let k = 0; k < 13; k++) { const v = meshBox(0.13, 0.004, 0.006, lmat('black'), [0, -0.066 + k * 0.011, 0.005], { cast: false }); v.rotation.x = -0.45; grille.add(v); }
  ctx.furnaceGrille = grille;
  {
  // breaker section (3105, 3106): a recess behind a door hinged on its rear edge, next to the grille. Inside: three twin breakers in a
  // row at the top, the blade fuses in a column on the left, the maker's label below; the circuit chart is stuck inside the door
  const bp = new THREE.Group(); bp.name = 'breakerPanel'; bp.position.set(0.082, 0, PZ); cp.add(bp);
  const PBW = 0.146, PBH = 0.158, plateIn = new THREE.MeshStandardMaterial({ name: 'breakerBay', color: 0x0c0c0d, roughness: 0.6 });
  bp.add(meshBox(PBW, PBH, 0.004, plateIn, [0, 0, 0.0015], { cast: false }));
  { // dead-front plate with the fuse slot cut out of it
    const sh = roundedPath(-PBW / 2 + 0.004, -PBH / 2 + 0.004, PBW - 0.008, PBH - 0.008, 0.006), slot = roundedPath(-0.0625, -0.066, 0.0175, 0.112, 0.001); sh.holes.push(slot);
    const g = new THREE.ExtrudeGeometry(sh, { depth: 0.0022, bevelEnabled: false }); g.translate(0, 0, 0.0052); bp.add(new THREE.Mesh(g, plateBlack)); }
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const sticker = (parent, w, h, t, x, y, z, ry = 0) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; m.userData.noPick = true; parent.add(m); return m; };
  const brk = [['main', '30', 'MAIN'], ['converter', '15', 'CONVERTER'], ['kitchen', '15', 'KITCHEN/TV/MICROWAVE'], ['fridge', '15', 'FRIDGE BENCH'], ['wh', '15', 'WTR HEATER'], ['ac', '20', 'AIR CONDITIONER']];
  let coverAct;
  const X0 = -0.0245, twin = 0.0315, top = 0.0360;                                                                              // three twin breakers, 28 mm wide, under the top edge
  for (let k = 0; k < 3; k++) {
    const x = X0 + k * twin, body = meshBox(0.0285, 0.066, 0.0065, new THREE.MeshStandardMaterial({ name: 'breakerBody', color: 0x171718, roughness: 0.42 }), [x, top, 0.0100], { cast: false, r: 0.0008 }); bp.add(body);
    sticker(bp, 0.0270, 0.0645, tex(216, 516, (c, W, H) => { c.fillStyle = '#19191a'; c.fillRect(0, 0, W, H); c.textAlign = 'center'; c.fillStyle = '#c9c9c6';
      for (const i of [0, 1]) { const cx = W * (0.27 + 0.46 * i); c.font = '26px Arial'; c.fillText('On/I', cx, 34); c.font = 'bold 34px Arial'; c.fillText(brk[k * 2 + i][1], cx, 74); c.font = '26px Arial'; c.fillText('Off/O', cx, 214); }
      c.font = 'bold 26px Arial'; c.fillText('E\u00b7T\u00b7N', W * 0.34, 252); c.font = '15px Arial'; c.textAlign = 'left'; ['BD' + (brk[k * 2][1] + brk[k * 2 + 1][1]), 'Types BR, BD', '120/240 V~', 'HACR Type', '2-Pole Unit', 'E129'].forEach((t, i) => c.fillText(t, 26, 278 + i * 20)); c.font = '24px Arial'; c.fillText('CSA  UL', 26, 440); }), x, top, 0.01345);
    for (const i of [0, 1]) {
      const [key, amp, nm] = brk[k * 2 + i], tx = x + (i ? 0.0062 : -0.0062), ty = top + 0.0180;
      const slot = meshBox(0.0098, 0.0150, 0.0008, plateIn, [tx, ty, 0.01385], { cast: false }), toggle = meshBox(0.0090, 0.0048, 0.0062, new THREE.MeshStandardMaterial({ name: 'breakerToggle', color: 0x34342f, roughness: 0.35 }), [tx, ty, 0.0168], { cast: false, r: 0.0009 }); toggle.userData.noMerge = true; bp.add(slot, toggle);
      registerInteractable([slot, toggle], {
        id: `power.breaker.${key}`, label: `Breaker ${amp} A ${nm}`, group: 'Power',
        action: () => { ctx.breakers[key] = !ctx.breakers[key]; playSfx('latch', bp, { zone: 'camper' }); },
        state: () => (ctx.breakers[key] ? 'ON' : 'OFF (tripped)'), verb: () => (ctx.breakers[key] ? 'Switch off' : 'Reset'),
        enabled: () => (coverAct.value > 0.6 ? true : 'Open the breaker panel door first'),
      });
      app.onUpdate(() => { toggle.position.y = ty + (ctx.breakers[key] ? 0.0040 : -0.0040); });
    }
  }
  // blade fuses in their holder: five 15 A blue, 7.5 A brown, 10 A red, 15 A blue; two empty places above, some below (3106)
  const fuseM = { b: 0x3f74c4, n: 0x7a3a1c, r: 0xb3211d }, fy = (i) => 0.0280 - i * 0.0082;
  'bbbbnrb'.split('').forEach((c, i) => { bp.add(meshBox(0.0150, 0.0052, 0.0050, new THREE.MeshPhysicalMaterial({ name: 'fuse_' + c, color: fuseM[c], roughness: 0.25, transparent: true, opacity: 0.92 }), [-0.0538, fy(i) - 0.006, 0.0070], { cast: false, r: 0.0012 })); });
  { const brass = mat('stainlessDark'); for (const i of [-3.0, -2.2, -1.2, -0.4, 6.9, 7.8]) for (const s2 of [-1, 1]) bp.add(meshBox(0.0048, 0.0022, 0.0034, brass, [-0.0538 + s2 * 0.0042, fy(i) - 0.006, 0.0056], { cast: false })); }
  { const led = meshBox(0.0135, 0.0105, 0.0024, new THREE.MeshPhysicalMaterial({ name: 'fusePcb', color: 0x14603a, roughness: 0.35 }), [-0.0520, 0.0620, 0.0086], { cast: false }); bp.add(led); }
  sticker(bp, 0.0560, 0.0530, tex(672, 636, (c, W, H) => { c.fillStyle = '#efece2'; c.fillRect(0, 0, W, H); c.fillStyle = '#191919'; c.textAlign = 'center'; c.font = 'bold 24px Arial'; c.fillText('324L', 90, 40); c.beginPath(); c.arc(90, 88, 34, 0, 7); c.lineWidth = 5; c.stroke(); c.font = 'bold 34px Arial'; c.fillText('UL', 90, 100); c.font = '20px Arial'; c.fillText('LISTED', 90, 146);
    c.font = '25px Arial'; ['Progressive Dynamics, Inc.', 'Power Converter', 'System', 'PD4045KA'].forEach((t, i) => c.fillText(t, 380, 40 + i * 28)); c.font = '19px Arial'; ['Panel Rating: 120V, 60 Hz, 30 A', 'Input: 105-130 VAC, 50-60 Hz, 725W', 'Output: 13.6 VDC, 45A', 'Class CTL Distribution Panelboard', 'Type 1 Enclosure (Indoor)'].forEach((t, i) => c.fillText(t, 370, 152 + i * 24));
    const block = (t, y) => { c.font = 'bold 30px Arial'; c.fillText(t, W / 2, y); c.fillStyle = '#777'; for (let k = 0; k < 3; k++) c.fillRect(40 + k * 14, y + 12 + k * 16, W - 80 - k * 28, 6); c.fillStyle = '#191919'; }; block('WARNING', 292); block('CAUTION:', 380); block('AVERTISSEMENT', 468); block('ATTENTION:', 556); }), 0.0135, -0.0365, 0.00785);
  bp.add(new THREE.Mesh(new THREE.SphereGeometry(0.0030, 16, 8).scale(1, 1, 0.5).translate(-0.0175, -0.0235, 0.0075), mat('brass')));
  bp.add(meshBox(0.0085, 0.0115, 0.0070, plateBlack, [0.0655, -0.0065, 0.0085], { cast: false, r: 0.0010 }), meshBox(0.0040, 0.0040, 0.0074, mat('stainlessDark'), [0.0655, -0.0065, 0.0090], { cast: false }));         // catch
  const coverPivot = new THREE.Group(); coverPivot.position.set(-PBW / 2 - 0.0005, 0, 0.0150); bp.add(coverPivot);
  const cover = meshBox(PBW, PBH + 0.001, 0.0035, plateBlack, [PBW / 2, 0, 0.0022], { r: 0.0016 }); coverPivot.add(cover);
  for (const [w, h, x, y] of [[PBW - 0.006, 0.0025, PBW / 2, PBH / 2 - 0.002], [PBW - 0.006, 0.0025, PBW / 2, -PBH / 2 + 0.002], [0.0025, PBH - 0.004, PBW - 0.002, 0], [0.0025, PBH - 0.004, 0.003, 0]]) coverPivot.add(meshBox(w, h, 0.0045, plateBlack, [x, y, -0.0010], { cast: false }));   // stiffening rim behind it
  coverPivot.add(meshBox(0.005, 0.003, 0.005, plateBlack, [PBW - 0.012, -0.0065, -0.002], { cast: false }));
  bp.add(meshBox(0.0045, PBH - 0.004, 0.0130, plateBlack, [-PBW / 2 - 0.0005, 0, 0.0100], { cast: false }));      // the strip it is hinged on
  const chart = tex(740, 1100, (c, W, H) => { // the circuit chart exactly as filled in (3106)
    c.fillStyle = '#f3f1ea'; c.fillRect(0, 0, W, H); c.fillStyle = '#141414'; c.fillRect(0, 0, W, 74); c.fillStyle = '#f3f1ea'; c.textAlign = 'center'; c.font = 'bold 30px Arial'; c.fillText('120VAC Branch Circuits', 192, 48); c.font = 'bold 26px Arial'; c.fillText('12VDC Branch Circuits', 560, 48);
    c.strokeStyle = '#141414'; c.lineWidth = 4; const L = [['30A', ['MAIN']], ['15A', ['CONVERTER']], ['15A', ['KITCHEN/TV/', 'MICROWAVE (opt)']], ['15A', ['FRIDGE BENCH']], ['15A', ['WTR HEATER.']], ['20A', ['AIR', 'CONDITIONER (opt.)']]], R = [[[''], 'A'], [[''], 'A'], [['RH Bunk &', 'Kitchen Lights'], '15A'], [['Ceiling Lighting', '& Fan'], '15A'], [['LH Bunk & Dinette', 'Lights, Wtr Htr.'], '15A'], [['Water Pump'], '15A'], [['Furnace'], '7.5A'], [['USB'], '10A'], [['Rear & Side', 'Awnings'], '15A']];
    const rh = 79; c.fillStyle = '#141414'; for (let i = 0; i < 12; i++) { const y = 74 + i * rh, m = y + rh / 2 + 10; c.beginPath(); c.moveTo(0, y + rh); c.lineTo(W, y + rh); c.stroke(); c.textAlign = 'center';
      if (L[i]) { c.font = 'bold 36px Arial'; c.fillText(L[i][0], 48, m); const t = L[i][1]; c.font = `bold ${t.length > 1 ? 23 : 31}px Arial`; t.forEach((q, k) => c.fillText(q, 232, t.length > 1 ? m - 16 + k * 27 : m)); }
      c.font = '18px Arial'; c.fillText(String(i + 1), 390, y + 22); if (R[i]) { const t = R[i][0]; c.font = `bold ${t.length > 1 ? 23 : 28}px Arial`; t.forEach((q, k) => c.fillText(q, 520, t.length > 1 ? m - 16 + k * 27 : m)); c.font = 'bold 32px Arial'; c.fillText(R[i][1], 688, m); } }
    for (const x of [98, 372, 640]) { c.beginPath(); c.moveTo(x, 74); c.lineTo(x, 74 + 12 * rh); c.stroke(); } c.textAlign = 'right'; c.font = '24px Arial'; c.fillText('RDEC300 1024', W - 16, H - 20); });
  sticker(coverPivot, 0.092, 0.137, chart, PBW / 2 + 0.006, -0.001, 0.0003, Math.PI);
  coverAct = new Actuator({ duration: 0.6, ease: ease.inOutCubic, apply: (t) => { coverPivot.rotation.y = -t * 1.95; }, onArrive: (tg) => playSfx(tg ? 'click' : 'thunk', bp, { zone: 'camper', volume: 0.4 }) });
  registerInteractable(cover, { id: 'power.breakerCover', label: 'Breaker / fuse panel door', group: 'Power', action: () => coverAct.toggle(), state: () => (coverAct.target > 0.5 ? 'Open' : 'Closed'), verb: () => (coverAct.target > 0.5 ? 'Close' : 'Open') });
  }

  // ---------------------------------------------------------------- cushions (3102–3105, 3085): channels run the length of the bench,
  // black / light grey / black along it; the seats fill the whole bench and the backs stand on them
  const SH = K.seatTop - base, BH = 0.385, BT = 0.105;
  const seatW = R.x1 + 0.004 - (R.x0 + 0.003);
  const rs = cushion(root, seatW, SH, zLen - 0.006, { channels: 8, flip: true, seed: 2 }); rs.position.set(R.x1 + 0.004 - seatW / 2, base + SH / 2 + 0.001, zMid); rs.userData.static = true;
  const frontSeat = new THREE.Group(); frontSeat.position.set(hingeX, base, 0); root.add(frontSeat);   // hinge at the backrest
  const fsW = X1 - 0.003 - (Fr.x0 - 0.004);
  const fs = cushion(frontSeat, fsW, SH, zLen - 0.006, { channels: 8, seed: 5 }); fs.position.set(Fr.x0 - 0.004 + fsW / 2 - hingeX, SH / 2 + 0.001, zMid);
  const lid = slab(frontSeat, [Fr.x0 - hingeX, -LT, zW + 0.004], [-0.0006, 0, zA], wood(), { grain: 'z' }); lid.name = 'frontSeatLid'; lid.userData.lid = 'dinette.frontSeatLid';
  { // the raw wood frame round the opening that carries it (3115-3117)
    const y1 = base - LT, y0 = y1 - 0.030, w = 0.038, [x0, x1, z0, z1] = [Fr.x0 + 0.0192, hingeX, zW + 0.004, zA - 0.0192];
    for (const [a, b] of [[[x0, z0], [x1, z0 + w]], [[x0, z1 - w], [x1, z1]], [[x0, z0 + w], [x0 + w, z1 - w]], [[x1 - w, z0 + w], [x1, z1 - w]]]) slab(root, [a[0], y0, a[1]], [b[0], y1, b[1]], lmat('birch'), { cast: false }).name = 'frontSeatFrame'; }
  const backs = [cushion(root, BH, BT, zLen - 0.012, { channels: 6, turn: -Math.PI / 2, seed: 8 }), cushion(root, BH, BT, zLen - 0.012, { channels: 6, turn: Math.PI / 2, seed: 11 })];
  const upY = K.seatTop + BH / 2 - 0.012;
  const up = [{ x: R.x0 + 0.078, y: upY, rz: 0.11 }, { x: X1 - 0.078, y: upY, rz: -0.11 }];
  const tableW = tableX[1] - tableX[0];
  const bed = [{ x: tableX[0] + tableW * 0.25, y: base + BT / 2, rz: Math.PI / 2 }, { x: tableX[0] + tableW * 0.75, y: base + BT / 2, rz: -Math.PI / 2 }], bedZ = zW + 0.0735 + (zLen - 0.012) / 2;      // the two in the middle lie against the frame on the wall and reach 6 cm further into the aisle than the seats (3102, 3104)

  // ---------------------------------------------------------------- water-heater bay under the front seat (3115–3117)
  const wb = new THREE.Group(); wb.userData.static = true; root.add(wb);
  const bx = (Fr.x0 + Fr.x1) / 2 - 0.05;
  const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.36, 28), new THREE.MeshStandardMaterial({ color: 0xd9dad6, roughness: 0.5, metalness: 0.2 }));
  tank.rotation.x = Math.PI / 2; tank.position.set(bx, K.F + 0.1355, -0.39); wb.add(tank);      // on the camper's floor, the pipes on it
  for (const [dz, c] of [[-0.06, 0xc0392b], [0.06, 0x2e6fb5]]) {
    const pm = new THREE.MeshStandardMaterial({ color: c, roughness: 0.5 });
    const p = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.36, 8), pm); p.rotation.z = Math.PI / 2; p.position.set(bx, K.F + 0.2930, -0.39 + dz); wb.add(p);
    wb.add(meshBox(0.03, 0.03, 0.03, mat('brass'), [Fr.x0 + 0.12, K.F + 0.2930, -0.39 + dz]), meshBox(0.04, 0.006, 0.012, pm, [Fr.x0 + 0.12, K.F + 0.3108, -0.39 + dz]));
  }
  const duct = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.035, 10, 20, Math.PI), new THREE.MeshStandardMaterial({ color: 0xb8b8b4, metalness: 0.7, roughness: 0.4 }));
  duct.position.set(Fr.x1 - 0.22, K.F - 0.0145, -0.36); duct.rotation.y = Math.PI / 2; wb.add(duct);
  let conv;
  const seatAct = new Actuator({ duration: 0.9, ease: ease.inOutCubic, apply: (t) => { frontSeat.rotation.z = -t * 1.2; }, onArrive: (tg) => playSfx(tg ? 'click' : 'thunk', frontSeat, { zone: 'camper', volume: 0.5 }) });
  registerInteractable([lid, ...fs.children], {
    id: 'dinette.frontSeatLid', label: 'Front bench seat (lift for water-heater bay)', group: G,
    action: () => { if (conv.value > 0) return; seatAct.toggle(); },
    state: () => (seatAct.target > 0.5 ? 'Lifted' : 'Down'), verb: () => (seatAct.target > 0.5 ? 'Lower seat' : 'Lift seat'),
    enabled: () => (conv.value > 0 ? 'Convert the bed back to a dinette first' : true),
  });

  // ---------------------------------------------------------------- table: all four corners round (3077), dark edge band, inlaid border line (2340, 3077, 5576)
  const tW = tableW - 0.02, tz0 = zW + 0.0725, tz1 = -0.158, tD = tz1 - tz0, tzc = (tz0 + tz1) / 2, TT = 0.03;      // its rear edge runs down in front of the frame on the wall, its front edge stands 3 cm over the benches (3077, 3104)
  const table = new THREE.Group(); root.add(table);
  const outline = (inset, r) => { const s = new THREE.Shape(), a = tW / 2 - inset, b = tD / 2 - inset; s.moveTo(-a, b - r); s.absarc(-a + r, b - r, r, Math.PI, Math.PI / 2, true); s.lineTo(a - r, b); s.absarc(a - r, b - r, r, Math.PI / 2, 0, true); s.lineTo(a, -b + r); s.absarc(a - r, -b + r, r, 0, -Math.PI / 2, true); s.lineTo(-a + r, -b); s.absarc(-a + r, -b + r, r, -Math.PI / 2, -Math.PI, true); s.closePath(); return s; };
  const tg = new THREE.ExtrudeGeometry(outline(0, 0.105), { depth: TT - 0.006, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelOffset: -0.003, bevelSegments: 3, curveSegments: 20 });
  tg.rotateX(-Math.PI / 2); tg.translate(0, -TT / 2 + 0.003, 0);
  { const p = tg.attributes.position, n = tg.attributes.normal, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { const side = Math.abs(n.getY(i)) < 0.6; uv[i * 2] = ((side ? p.getX(i) + p.getZ(i) : p.getZ(i)) + 0.6) / 0.6; uv[i * 2 + 1] = side ? 1.0 : (p.getX(i) + 0.395) * 0.75 / 0.6;   /* the two flame-figured boards side by side (3115, 2340) */ } tg.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); }
  const top = new THREE.Mesh(tg, [lmat('tableTop'), lmat('edgeDark')]); top.castShadow = top.receiveShadow = true; table.add(top);
  { // inlaid line: a rectangle with square corners (3077, 5576), drawn with soft sides so that it fades with distance instead of breaking up into dots
    const N = 64, d = new Uint8Array(N * 4); for (let i = 0; i < N; i++) { const q = Math.abs((i + 0.5) / N - 0.5) * 0.016; d.set([255, 255, 255, 255 * THREE.MathUtils.smoothstep(0.0026 - q, 0, 0.0012)], i * 4); }
    const t = new THREE.DataTexture(d, N, 1); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 16; t.needsUpdate = true;
    const lm = new THREE.MeshStandardMaterial({ name: 'tableInlay', color: 0x33291f, map: t, transparent: true, opacity: 0.85, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), a = tW / 2 - 0.072, b = tD / 2 - 0.080;
    for (const [x, z, len, turn] of [[-a, 0, 2 * b, 0], [a, 0, 2 * b, 0], [0, -b, 2 * a, 1], [0, b, 2 * a, 1]]) { const ln = new THREE.Mesh(new THREE.PlaneGeometry(0.016, len + 0.004).rotateX(-Math.PI / 2), lm); if (turn) ln.rotation.y = Math.PI / 2; ln.position.set(x, TT / 2 + 0.0004, z); ln.receiveShadow = true; ln.userData.noPick = true; table.add(ln); } }
  // ---- what carries it: a "Dream Dinette" by Cass Hudson Co. (sticker, 3110). On the wall a wooden box with a cap and on it an upright frame of cream steel, its sides
  // folded forward into channels. In them runs a plate that hangs under the table's rear edge: the table goes down with it in a straight line and stays level. Pushed
  // right down the plate stands on the platform (up it ends 1.977 above the ground, 35 cm higher; the way down to the benches is 35 cm, too). A leg from the frame's foot
  // to a slide under the table, held in its middle by a link from the plate's top, half as long as the leg: so the leg's end always stays right under the table and
  // travels outward in its rail while the table sinks (3095 shows all of it raised; owner: "the support slides down the part on the wall"). All places: 3095, 3102, 3104, 3110
  const cream = new THREE.MeshStandardMaterial({ name: 'tableCream', color: 0xe6dcc4, roughness: 0.45, metalness: 0.3 });
  const W0 = zW + 0.0045, BOX = W0 + 0.044, FT = 2.1625, FH = 0.1973, LIP = 0.022, put = (g, m, name, to = root) => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; to.add(o); return o; };      // W0: the wall's panel; BOX: front of the wooden box; FT: top of the frame; FH: half its width
  const B3 = (x0, x1, y0, y1, z0, z1) => [new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]], sheet = (sh, z, t = 0.0015) => [new THREE.ExtrudeGeometry(sh, { depth: t, bevelEnabled: false, curveSegments: 6 }), [0, 0, z]];
  slab(root, [tcx - 0.2525, deckY, W0], [tcx + 0.2525, 2.1995, BOX], ply(), { grain: 'y' }).name = 'tableWallBox';
  for (const q of [-1, 1]) slab(root, [tcx + q * 0.2525 - 0.0022, deckY, W0], [tcx + q * 0.2525 + 0.0022, 2.1995, BOX + 0.0004], wood(), { grain: 'y', tile: 0.12, cast: false }).name = 'tableWallBox';      // its edges are a little lighter (3110)
  slab(root, [tcx - 0.2575, 2.1990, W0], [tcx + 0.2575, 2.2195, W0 + 0.050], wood(), { grain: 'x', r: 0.0035 }).name = 'tableWallCap';
  slab(root, [tcx - 0.0145, 2.2190, W0 - 0.0005], [tcx - 0.0055, OPENINGS.windows.dinetteExit.inner.y[0] - 0.050, W0 + 0.0030], wood(), { grain: 'y', tile: 0.12, cast: false }).name = 'wallBatten';      // strip over the panel's joint, from the window's trim down to the cap (3104, 3110)
  { // frame: back sheet with its window and the small notch over it, sides and top folded forward, their edges once more inward
    const sh = roundedPath(tcx - FH, deckY, 2 * FH, FT - deckY, 0.002), w = 0.145, y0 = 1.680, y1 = 2.088, r = 0.018, h = new THREE.Path(); h.moveTo(tcx - w + r, y0); h.lineTo(tcx + w - r, y0); h.absarc(tcx + w - r, y0 + r, r, -Math.PI / 2, 0, false); h.lineTo(tcx + w, y1 - r); h.absarc(tcx + w - r, y1 - r, r, 0, Math.PI / 2, false);
    h.lineTo(tcx + 0.0075, y1); h.lineTo(tcx + 0.0075, y1 + 0.003); h.lineTo(tcx - 0.0075, y1 + 0.003); h.lineTo(tcx - 0.0075, y1); h.lineTo(tcx - w + r, y1); h.absarc(tcx - w + r, y1 - r, r, Math.PI / 2, Math.PI, false); h.lineTo(tcx - w, y0 + r); h.absarc(tcx - w + r, y0 + r, r, Math.PI, Math.PI * 1.5, false); sh.holes.push(h);
    put(mergeAt([sheet(sh, BOX - 0.0003), ...[-1, 1].flatMap((q) => { const o = tcx + q * FH, i = o - q * 0.0015, k = o - q * 0.0062; return [B3(Math.min(o, i), Math.max(o, i), deckY, FT, BOX, BOX + LIP), B3(Math.min(o, k), Math.max(o, k), deckY, FT, BOX + LIP - 0.0015, BOX + LIP)]; }),
      B3(tcx - FH, tcx + FH, FT - 0.0015, FT, BOX, BOX + LIP), B3(tcx - FH, tcx + FH, FT - 0.0100, FT, BOX + LIP - 0.0015, BOX + LIP + 0.0002), ...[-1, 1].map((q) => B3(tcx + q * 0.0120 - 0.0010, tcx + q * 0.0120 + 0.0010, deckY + 0.004, deckY + 0.040, BOX, W0 + 0.0850))]), cream, 'tableFrame');      // the last two: the ears the leg stands on
    const head = new THREE.CylinderGeometry(0.0034, 0.0046, 0.0022, 12).rotateX(Math.PI / 2), pin = new THREE.CylinderGeometry(0.0034, 0.0034, 0.034, 10).rotateZ(Math.PI / 2); put(mergeAt([...[-1, 1].map((q) => [head, [tcx + q * 0.1660, 2.0170, BOX + 0.0022]]), [pin, [tcx, deckY + 0.026, W0 + 0.0755]]]), mat('stainlessDark'), 'tableFrameScrews');
    // the maker's sticker above the window; what cannot be read on it stays lines
    const c = document.createElement('canvas'); c.width = 512; c.height = 220; const g = c.getContext('2d'), ink = '#2b3a86', T = (t, x, y, px, w, f = '700') => { g.font = `${f} ${px}px Arial, sans-serif`; g.fillText(t, x, y, w); }; g.fillStyle = g.strokeStyle = ink; g.lineWidth = 17; g.beginPath(); g.arc(62, 70, 37, 0.5, 5.6); g.stroke(); g.lineWidth = 9; g.beginPath(); g.arc(66, 70, 13, 0.6, 5.4); g.stroke();
    for (const x of [112, 154]) { g.beginPath(); g.moveTo(x + 12, 8); g.lineTo(x + 40, 8); g.lineTo(x + 22, 112); g.lineTo(x - 6, 112); g.closePath(); g.fill(); } g.fillRect(96, 38, 122, 10); T('Cass Hudson Co.', 238, 50, 34, 268); T('Elkhart, Indiana', 268, 76, 21, 190, '400'); for (const [x, y, w] of [[240, 96, 250], [270, 126, 176], [48, 196, 350]]) for (let q = x; q < x + w; q += 17) g.fillRect(q, y, 12, y === 96 ? 11 : 7); T('Dream Dinette™', 30, 178, 38, 400);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const st = new THREE.Mesh(new THREE.PlaneGeometry(0.0480, 0.0206), new THREE.MeshStandardMaterial({ name: 'dreamDinette', map: t, transparent: true, roughness: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); st.position.set(tcx + 0.0067, 2.1050, BOX + 0.0016); st.userData.noPick = true; st.receiveShadow = true; root.add(st); }
  // ---- what goes down with the table: the plate in the channels, the board under the table, on it the slide's rail, the release bar with its black grip and the black knob
  const lift = new THREE.Group(); lift.name = 'tableLift'; root.add(lift);
  const UN = K.tableTop - TT, BB = UN - 0.012, zP = W0 + 0.0755, zPL = W0 + 0.0595, CX = 0.185, CB = 1.977, RX = [zP + 0.49, tz1 - 0.042];      // underside of the table and of the board; the pins' line; the plate; the rail from … to
  { const sh = new THREE.Shape([[-CX, CB], [-0.0150, CB], [-0.0150, CB + 0.021], [0.0150, CB + 0.021], [0.0150, CB], [CX, CB], [CX, BB], [-CX, BB]].map(([x, y]) => new THREE.Vector2(tcx + x, y)));      // the notch in its lower edge goes over the leg's foot
    const u = (x0, x1, y0, y1, z0, z1) => B3(tcx + x0, tcx + x1, y0, y1, z0, z1), tube = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0.004, zP + 0.500], [-0.040, zP + 0.505], [-0.062, zP + 0.525], [-0.064, zP + 0.60], [-0.064, tz1 - 0.066], [-0.058, tz1 - 0.040], [-0.038, tz1 - 0.032], [0.010, tz1 - 0.040], [0.080, tz1 - 0.056]].map(([x, z]) => new THREE.Vector3(tcx + x, BB - 0.0056, z)), false, 'centripetal'), 70, 0.0055, 8);
    put(mergeAt([sheet(sh, zPL - 0.0015), ...[-1, 1].map((q) => u(q * CX - 0.00075, q * CX + 0.00075, CB, BB, zPL - 0.0120, zPL)), u(-CX, CX, BB - 0.0015, BB, zPL - 0.001, zPL + 0.034), ...[-1, 1].map((q) => u(q * 0.0120 - 0.001, q * 0.0120 + 0.001, BB - 0.026, BB - 0.001, zPL - 0.001, zP + 0.010)),
      u(-0.0165, 0.0165, BB - 0.0020, BB, ...RX), ...[-1, 1].map((q) => u(q * 0.0155 - 0.001, q * 0.0155 + 0.001, BB - 0.0150, BB, ...RX)), u(-0.0165, 0.0165, BB - 0.0150, BB, RX[1] - 0.0015, RX[1]), [tube, [0, 0, 0]], ...[tz1 - 0.14, zP + 0.66].map((z) => u(-0.0800, -0.0480, BB - 0.0118, BB, z - 0.005, z + 0.005)), u(-0.2180, -0.1420, BB - 0.0080, BB, tz1 - 0.147, tz1 - 0.133)]), cream, 'tableCarriage', lift); }
  { const sh = new THREE.Shape([[-0.238, W0 + 0.0668], [0.238, W0 + 0.0668], [0.238, tz1 - 0.140], [0.173, tz1 - 0.032], [-0.173, tz1 - 0.032], [-0.238, tz1 - 0.140]].map(([x, z]) => new THREE.Vector2(tcx + x, -z))), g = new THREE.ExtrudeGeometry(sh, { depth: 0.0122, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, BB, 0); boxProjectUV(g, 0.6); put(g, woodDark(), 'tableBoard', lift); }
  put(mergeAt([[new THREE.CylinderGeometry(0.0078, 0.0078, 0.046, 14).rotateZ(Math.PI / 2).rotateY(0.228), [tcx + 0.093, BB - 0.0056, tz1 - 0.0590]], [new THREE.SphereGeometry(0.0160, 20, 14), [tcx - 0.180, BB - 0.0290, tz1 - 0.140]], [new THREE.CylinderGeometry(0.0070, 0.0085, 0.0120, 14), [tcx - 0.180, BB - 0.0120, tz1 - 0.140]]]), lmat('black'), 'tableGrips', lift);
  // ---- leg, link and the white slide: placed anew for every height
  const yF = deckY + 0.026, zF = zP, tY = BB - 0.0175, LEG = Math.hypot(0.52, tY - yF), chan = (w, d, y0, y1, t = 0.0018) => [B3(-w / 2, w / 2, y0, y1, d / 2 - t, d / 2), ...[-1, 1].map((q) => B3(q * (w / 2 - t / 2) - t / 2, q * (w / 2 - t / 2) + t / 2, y0, y1, -d / 2, d / 2))];
  const leg = put(mergeAt(chan(0.0340, 0.0200, -0.0100, LEG + 0.0060)), cream, 'tableLeg'), bolt = new THREE.CylinderGeometry(0.0042, 0.0042, 0.0390, 12).rotateZ(Math.PI / 2), legPins = put(mergeAt([0, LEG / 2, LEG].map((y) => [bolt, [0, y, 0]])), mat('stainlessDark'), 'tableLegPins', leg);
  const link = put(mergeAt([B3(-0.0095, 0.0095, -LEG / 2 - 0.0090, 0.0090, -0.0022, 0.0022)]), cream, 'tableLink'), slide = put(boxGeo(0.0260, 0.0300, 0.0340, { r: 0.003 }), lmat('whitePlastic'), 'tableSlide');
  for (const o of [leg, link, slide, legPins]) o.userData.noMerge = true;
  const tablePose = (y) => { const h = y - K.tableTop, dy = tY + h - yF, dz = Math.sqrt(LEG * LEG - dy * dy), a = Math.atan2(dz, dy); table.position.set(tcx, y - TT / 2, tzc); lift.position.y = h; leg.position.set(tcx, yF, zF); leg.rotation.x = a; link.position.set(tcx, tY + h, zF); link.rotation.x = -a; slide.position.set(tcx, tY + h, zF + dz); };
  tablePose(K.tableTop);
  // cleats on the bench panels carry the table as a bed (3104)
  const tableCollider = { on: true };
  // reaches into both benches so there is no pocket to fall into at the wall; as a bed the same span is solid at deck height
  solid(app, [R.x1 - 0.05, deckY + 0.01, zW - 0.02], [Fr.x0 + 0.05, K.tableTop + 0.01, tz1], { enabled: () => tableCollider.on });
  solid(app, [R.x1 - 0.05, K.F, zW - 0.02], [Fr.x0 + 0.05, K.seatTop, zA], { enabled: () => !tableCollider.on });

  conv = new Actuator({
    duration: 5.0, ease: ease.linear,
    apply: (t) => {
      const a = ease.inOutCubic(seg(t, 0, 0.32)), c = ease.inOutCubic(seg(t, 0.64, 1));
      backs.forEach((bk, i) => {
        const u = up[i], d = bed[i], midY = K.tableTop + 0.16;
        bk.position.set(lerp(u.x, d.x, a), c > 0 ? lerp(midY, d.y, c) : lerp(u.y, midY, a), lerp(zMid, bedZ, a));
        bk.rotation.set(0, 0, lerp(u.rz, d.rz, a));
      });
      tablePose(lerp(K.tableTop, base, ease.inOutCubic(seg(t, 0.32, 0.66))));      // straight down
      tableCollider.on = t < 0.3;
    },
    onStart: () => playSfx('whoosh', table, { zone: 'camper', volume: 0.4 }),
    onArrive: () => playSfx('thunk', table, { zone: 'camper', volume: 0.6 }),
  });
  conv.apply(0, 0);
  // the light was baked with the table up: once it is down, its shadow has to leave the cushions (gi.js)
  app.giLift = () => (conv.value > 0.55 ? { x: [R.x1 - 0.12, Fr.x0 + 0.12], z: [zW - 0.1, zA + 0.05], y: [K.seatBase - 0.06, K.tableTop + 0.05] } : null);
  registerInteractable([...backs.flatMap((b) => b.children), top], {
    id: 'dinette.bed', label: 'Dinette ↔ bed conversion', group: G,
    action: () => { if (seatAct.value > 0) seatAct.close(); conv.toggle(); },
    state: () => (conv.value === 0 ? 'Dinette' : conv.value === 1 ? 'Bed (40×75)' : 'Converting…'),
    verb: () => (conv.target > 0.5 ? 'Make dinette' : 'Make into bed'),
  });

  // ---------------------------------------------------------------- exactly TWO identical lift-up uppers, wall to wall (user, 2340, 3077):
  // short doors (~9") tucked under the soffit, carcass ~12" deep, papered underside
  const UT = 3.288, UB = 3.088, UFz = K.DUF;
  const win = OPENINGS.windows.dinetteExit;
  const fx0 = K.bathX1 - 0.005, fx1 = K.bulkX + 0.005;
  // the doors stop 13 cm short of either wall (rear 12.5 to 13.5: 2340, 3103, 3077; front 13.8: 1488, 3077, 3109), with 11 cm of plain face between them; behind the face the
  // space runs wall to wall (user). The openings are cut 12 mm smaller than the doors on every side: a front door once shortened without its opening left a slit (user, 650)
  const uw = (fx1 - fx0 - 0.133 - 0.112 - 0.137) / 2, ux = [[fx0 + 0.133, fx0 + 0.133 + uw], [fx1 - 0.137 - uw, fx1 - 0.137]];
  const up6 = makeRun(root, '+z', UFz);
  faceFrame(up6, fx0, fx1, UB - 0.010, K.ceil(0, UFz) + 0.004, ux.map(([a, b]) => [a + 0.012, b - 0.012, UB + 0.014, UT - 0.014]));
  const uDepth = UFz - K.zL - 0.032;                                      // stops short of the window's trim frame
  // one open space from wall to wall behind both doors, dark ply inside (3109; user: no partition). Each door's strut is on the viewer's left like the
  // kitchen's (3109 shows the front one); there is no cabinet side behind it, so its foot sits on a cleat behind the frame's edge (inferred: hidden in the photo)
  hollowBox(up6, fx0 + 0.014, fx1 - 0.014, UB + 0.014, UT - 0.014, uDepth, { cap: (z) => K.ceil(0, UFz + z) - 0.006 });
  ux.forEach(([a, b], i) => liftDoor({ run: up6, x0: a, x1: b, y0: UB, y1: UT, catches: [0.030, 0.0182], id: `dinette.upper${i + 1}`, label: `Dinette upper cabinet ${['(rear)', '(front)'][i]}`, group: G, pull: { fromBottom: 0.032 } }));
  for (const [a] of ux) slab(up6, [a - 0.026, UB + 0.0145, -0.060], [a + 0.012, UB + 0.062, -0.0190], ply(), { grain: 'y' }).name = 'strutCleat';
  slab(up6, [fx0, UB - 0.022, -uDepth], [fx1, UB - 0.010, 0], wood());
  slab(up6, [fx0 + 0.002, UB - 0.0245, -uDepth + 0.001], [fx1 - 0.002, UB - 0.0222, -0.026], matTiled('wallpaper', 1, 1), { tile: 0.9, cast: false }).name = 'upperUnderside';
  // a thin pale bead closes the joint between the frame and the wall at both ends (3109, 5576, 3077)
  const bead = new THREE.Mesh(mergeAt([[K.bathX1, 1], [K.bulkX, -1]].map(([x, s]) => { const y0 = UB - 0.022, y1 = K.ceil(0, UFz) - 0.004; return [new THREE.BoxGeometry(0.0030, y1 - y0, 0.0024), [x + s * 0.0013, (y0 + y1) / 2, 0.0010]]; })), lmat('jointBead'));
  bead.name = 'upperEndBead'; bead.receiveShadow = true; up6.add(bead);
  dishes(up6, ux[0][0] + 0.03, UB + 0.026, uDepth);   // 3109: bowls + plates in the dinette upper
  ctx.dinetteUppers = { x: [fx0, fx1], bottom: UB - 0.0245, top: UT, face: UFz, window: win.x };

  // ---------------------------------------------------------------- Greystokes wall panel around the EXIT window, platform to uppers (3104, 3110)
  const px0 = K.bathX1 - 0.004, px1 = K.bulkX + 0.004, py0 = deckY, py1 = K.ceil(0, zW) + 0.005;
  const wh = OPENINGS.compartments.waterHeater, notch = [[wh.x[0] + 0.015, py0], [wh.x[0] + 0.015, wh.y[1] - 0.010], [wh.x[1] - 0.015, wh.y[1] - 0.010], [wh.x[1] - 0.015, py0]].map((q) => new THREE.Vector2(...q));      // inside the front bench the water heater's pan comes through the wall
  const shp = new THREE.Shape([new THREE.Vector2(px0, py0), ...notch, new THREE.Vector2(px1 - 0.030, py0), new THREE.Vector2(px1, py0 + 0.160), new THREE.Vector2(px1, py1),      // behind the bench the front wall draws back toward the foot
    new THREE.Vector2(px0, py1)]);
  const wo = 0.012;                          // the window's trim laps over the panel's edge
  shp.holes.push(new THREE.Path([new THREE.Vector2(win.x[0] - wo, win.y[0] - wo), new THREE.Vector2(win.x[0] - wo, win.y[1] + wo), new THREE.Vector2(win.x[1] + wo, win.y[1] + wo), new THREE.Vector2(win.x[1] + wo, win.y[0] - wo)]));
  const pg = new THREE.ExtrudeGeometry(shp, { depth: 0.003, bevelEnabled: false });
  pg.translate(0, 0, zW + 0.0015); pg.computeVertexNormals();
  const ppos = pg.attributes.position, puv = new Float32Array(ppos.count * 2);
  for (let i = 0; i < ppos.count; i++) { puv[i * 2] = (ppos.getY(i) - 1.3) / 0.6; puv[i * 2 + 1] = (ppos.getX(i) + 0.9) / 0.6; }
  pg.setAttribute('uv', new THREE.BufferAttribute(puv, 2));
  const wallPanel = new THREE.Mesh(pg, ply()); wallPanel.name = 'dinetteWallPanel'; wallPanel.receiveShadow = true; root.add(wallPanel);

  // ---------------------------------------------------------------- arched black valance between the cabinet and the window (2340, 3077, 3112)
  // 3077, 3112: black leather board 14 cm high at the ends and 5 cm in the middle, one piped arch, and behind it a grey board with a straight lower edge
  const v = valance(win.x[1] - win.x[0] + 0.205, { depth: 0.122, hEnd: 0.122, hMid: 0.050, straight: true });
  const vg = new THREE.Group(); vg.name = 'dinetteValance'; vg.userData.static = true; vg.position.set((win.x[0] + win.x[1]) / 2, UB - 0.0255, zW + 0.0105); root.add(vg);
  for (const [g, m] of [[v.board, mat('valanceLeather')], [v.liner, mat('valanceLining')], [v.piping, mat('valancePiping')]]) { const q = new THREE.Mesh(g, m); q.castShadow = q.receiveShadow = true; vg.add(q); }

  return { conv, table, seatAct };
}

function dishes(run, x0, y0, depth) {
  const plateM = new THREE.MeshStandardMaterial({ color: 0xf2f0ea, roughness: 0.25 });
  const pg = new THREE.CylinderGeometry(0.12, 0.1, 0.012, 28);
  for (let i = 0; i < 6; i++) { const p = new THREE.Mesh(pg, plateM); p.position.set(x0 + 0.14, y0 - 0.0058 + i * 0.012, -depth / 2); run.add(p); }
  const bg = new THREE.LatheGeometry([[0, 0], [0.045, 0], [0.075, 0.06], [0.073, 0.06], [0.0432, 0.003], [0, 0.003]].map(([r, y]) => new THREE.Vector2(r, y)), 20);      // they stand in each other
  const bm = new THREE.MeshStandardMaterial({ color: 0xf4f2ee, roughness: 0.3 });
  for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(bg, bm); b.position.set(x0 + 0.36, y0 - 0.0118 + i * 0.0075, -depth / 2); run.add(b); }
}
