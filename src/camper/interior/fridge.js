// Dometic-style 6.3 cu ft 2-way fridge (photo 6518, 5576): tall black unit,
// freezer over fridge, both doors hinged on the door-side (rear) edge and
// independent, white liner, evaporator fins, wire shelves, crispers, door
// bins, food, interior light that comes on with the fridge door, mode panel.
import * as THREE from 'three';
import { mat } from '../../core/materials.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { createLight } from '../../core/lights.js';
import { addFront } from '../../core/clash.js';
import { playSfx } from '../../core/audio.js';
import { has12V, has120V, hasPropane, setLoad, setPropaneDraw } from '../../core/systems.js';
import { darkGlass } from '../../core/mirrors.js';
import { stockFridge, stockDoor } from './fridge-food.js';
import { K, lmat, makeRun, meshBox, boxGeo, mergeAt, slab, plate } from './kit.js';
import { ZONES } from '../../layout.js';
import { KITCHEN } from './kitchen/cabinets.js';

export function buildFridge(ctx) {
  const { app, root } = ctx;
  const G = 'Kitchen';
  const run = makeRun(root, '-z', K.KF);
  const [wx0, wx1] = KITCHEN.fridgeX;
  const x0 = -wx1 + 0.008, x1 = -wx0 - 0.008;    // local x
  const yb = K.CT - 0.480, yt = K.CT + 0.939;     // tall 2-door, nearly to the ceiling (3108), its foot well above the floor (6518)
  const D = 0.56;
  const split = yb + (yt - yb) * 0.66;             // freezer above
  const w = x1 - x0, cx = (x0 + x1) / 2;
  const black = new THREE.MeshPhysicalMaterial({ color: 0x060607, roughness: 0.12, specularIntensity: 0.9, clearcoat: 0 });                 // black glass
  const steel = new THREE.MeshStandardMaterial({ color: 0x33363b, metalness: 0.75, roughness: 0.38 });                                   // slim dark door frames (3108)
  const satin = new THREE.MeshPhysicalMaterial({ color: 0x141415, roughness: 0.48, specularIntensity: 0.7 });                             // the surround they sit in (6518)
  const RIM = { l: 0.016, r: 0.018, t: 0.038, b: 0.058 };                                                                                 // what shows round the doors: slim at the sides, a deep rail at the foot, on top the header and a dark gap (5576, 3108, 6518)
  const frameM = lmat('black');
  const liner = lmat('linerWhite');

  // ---- cabinet body: frame + liner cavities (hollow, open to front)
  const T = 0.02;
  run.add(meshBox(w - 2 * T, T, D - 0.002, frameM, [cx, yt - T / 2, -D / 2 + 0.001]));
  run.add(meshBox(w - 2 * T, T, D - 0.002, frameM, [cx, yb + T / 2, -D / 2 + 0.001]));
  run.add(meshBox(w - 2 * T, 0.028, D - 0.002, frameM, [cx, split, -D / 2 + 0.001]));
  for (const sx of [x0 + T / 2, x1 - T / 2]) run.add(meshBox(T, yt - yb, D, frameM, [sx, (yt + yb) / 2, -D / 2]));
  const cav = (ya, yz) => {
    const parts = [
      [boxGeo(w - 2 * T, yz - ya, 0.01), [cx, (ya + yz) / 2, -D + 0.04]],
      [boxGeo(0.01, yz - ya, D - 0.05), [x0 + T + 0.005, (ya + yz) / 2, -D / 2 - 0.02]],
      [boxGeo(0.01, yz - ya, D - 0.05), [x1 - T - 0.005, (ya + yz) / 2, -D / 2 - 0.02]],
      [boxGeo(w - 2 * T, 0.01, D - 0.05), [cx, ya + 0.005, -D / 2 - 0.02]],
      [boxGeo(w - 2 * T, 0.01, D - 0.05), [cx, yz - 0.005, -D / 2 - 0.02]],
    ];
    const m = new THREE.Mesh(mergeAt(parts), liner); m.receiveShadow = true; run.add(m);
  };
  const fA = yb + T, fZ = split - 0.014, zA = split + 0.014, zZ = yt - 0.066;      // the freezer's ceiling lies below the black strip with the buttons (user)
  cav(fA, fZ); cav(zA, zZ);
  // black surround around both doors
  for (const [a, b, c, d] of [[x0, x1, yb, yb + RIM.b], [x0, x0 + RIM.l, yb + RIM.b, yt - RIM.t], [x1 - RIM.r, x1, yb + RIM.b, yt - RIM.t]]) run.add(meshBox(b - a, d - c, 0.026, satin, [(a + b) / 2, (c + d) / 2, 0.0115], { r: 0.002 }));
  // header: a strip of dark brushed metal as proud as the doors, the maker's name in its middle; under it 9 mm of shadow before the freezer door begins (5576, 3108)
  run.add(meshBox(w, RIM.t - 0.003, 0.006, frameM, [cx, yt - RIM.t / 2, 0.0025], { cast: false }), meshBox(w, 0.029, 0.041, steel, [cx, yt - 0.0145, 0.0205], { r: 0.0015 }));
  { const c = document.createElement('canvas'); c.width = 400; c.height = 72; const q = c.getContext('2d'); q.fillStyle = q.strokeStyle = '#b9bcbf'; q.font = '700 50px Arial, Helvetica, sans-serif'; q.textBaseline = 'middle'; q.fillText('DOMETIC', 78, 38, 310); q.lineWidth = 9; q.beginPath(); q.moveTo(52, 14); q.lineTo(22, 36); q.lineTo(52, 58); q.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.0440, 0.0079), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.position.set(cx, yt - 0.0145, 0.0412); m.userData.noPick = true; m.name = 'fridgeName'; run.add(m); }
  { const sc = new THREE.CylinderGeometry(0.0034, 0.0036, 0.0016, 14).rotateX(Math.PI / 2); run.add(new THREE.Mesh(mergeAt([[x0 + 0.014, 0.040], [x0 + 0.030, 0.028], [x1 - 0.014, 0.040], [x1 - 0.030, 0.028]].map(([x, y]) => [sc, [x, yb + y, 0.0250]])), mat('stainlessDark'))); }      // two small screws at either end of the foot rail (6518)
  // the ledge inside the surround that the doors' gaskets close on, 5 mm wide: without it one saw past a shut door into the white inside
  for (const [a, b, c, d] of [[x0 + 0.015, x0 + RIM.l + 0.005, yb + 0.015, yt - 0.015], [x1 - RIM.r - 0.005, x1 - 0.015, yb + 0.015, yt - 0.015], [x0 + 0.015, x1 - 0.015, yb + 0.015, yb + RIM.b + 0.005], [x0 + 0.015, x1 - 0.015, yt - RIM.t - 0.005, yt - 0.015]]) run.add(meshBox(b - a, d - c, 0.004, satin, [(a + b) / 2, (c + d) / 2, -0.0030], { cast: false }));
  // evaporator fins at the back top of the fridge (absorption fridge look)
  const fin = new THREE.MeshStandardMaterial({ color: 0x33353a, metalness: 0.5, roughness: 0.5 });
  for (let i = 0; i < 22; i++) run.add(meshBox(0.002, 0.2, 0.05, fin, [x0 + 0.06 + i * ((w - 0.12) / 21), fZ - 0.13, -D + 0.0695], { cast: false }));
  // three white wire shelves, the lowest over the crispers (6518)
  const shelfYs = [fA + 0.185, fA + 0.425, fA + 0.665];
  { const parts = [], rod = new THREE.CylinderGeometry(0.0013, 0.0013, D - 0.13, 6).rotateX(Math.PI / 2), bar = new THREE.CylinderGeometry(0.0024, 0.0024, w - 0.0595, 8).rotateZ(Math.PI / 2), N = 30;
    for (const sy of shelfYs) { for (let i = 0; i < N; i++) parts.push([rod, [x0 + 0.036 + i * ((w - 0.072) / (N - 1)), sy, -D / 2 - 0.015]]); for (const z of [-0.080, -0.088, -D / 2, -D + 0.082]) parts.push([bar, [cx, sy - (z === -0.080 ? 0.010 : 0.003), z]]); }
    const sh = new THREE.Mesh(mergeAt(parts), lmat('whitePlastic')); sh.receiveShadow = sh.castShadow = true; run.add(sh); }
  // crisper bins: solid white with a deep lip (6518)
  for (const sx of [-1, 1]) {
    const bw = w / 2 - 0.042, bin = new THREE.Mesh(mergeAt([[boxGeo(bw, 0.135, 0.004, { r: 0.0015 }), [0, 0, 0]], [boxGeo(bw + 0.008, 0.034, 0.014, { r: 0.004 }), [0, 0.056, 0.006]], [boxGeo(bw, 0.004, 0.36), [0, -0.065, -0.18]], [boxGeo(0.004, 0.13, 0.36), [-bw / 2 + 0.002, 0, -0.18]], [boxGeo(0.004, 0.13, 0.36), [bw / 2 - 0.002, 0, -0.18]]]), new THREE.MeshStandardMaterial({ color: 0xf0f1f0, roughness: 0.35 }));
    bin.position.set(cx + sx * (w / 4 - 0.008), fA + 0.085, -0.07); bin.receiveShadow = true; run.add(bin);
  }
  const food = stockFridge({ x0: x0 + T + 0.012, x1: x1 - T - 0.012, shelves: shelfYs }); run.add(food);
  const frozen = new THREE.Mesh(mergeAt([[boxGeo(0.16, 0.06, 0.12, { r: 0.003 }), [cx, zA + 0.04, -0.3]], [boxGeo(0.14, 0.03, 0.22, { r: 0.004 }), [x0 + 0.12, zA + 0.0252, -0.25]]]), new THREE.MeshStandardMaterial({ color: 0xc9dbe6, roughness: 0.4 })); run.add(frozen);

  // ---- doors (hinge on viewer's right = local +x, rear side)
  const DW = w - RIM.l - RIM.r - 0.004, HX = x1 - RIM.r - 0.002;
  const lightHinge = [-HX, K.KF - 0.004, DW];      // where the open door's inside begins, for the light inside
  const mkDoor = (ya, yz, id, label, withBins) => {
    const w = DW, pivot = new THREE.Group(); pivot.userData.mergeKids = true; pivot.position.set(HX, (ya + yz) / 2, 0.004); run.add(pivot);   // door rides 4 mm off the frame on its gasket
    const dh = yz - ya;
    const panel = new THREE.Mesh(boxGeo(w, dh, 0.04, { r: 0.006 }), black);
    panel.position.set(-w / 2, 0, 0.02); panel.castShadow = true; pivot.add(panel);
    for (const [fx, fy, fw, fh] of [[-w / 2, dh / 2 - 0.006, w, 0.012], [-w / 2, -dh / 2 + 0.006, w, 0.012], [-0.005, 0, 0.010, dh - 0.024], [-w + 0.005, 0, 0.010, dh - 0.024]]) pivot.add(meshBox(fw, fh, 0.012, steel, [fx, fy, 0.0415], { cast: false, r: 0.0018 }));
    // inner liner + gasket
    const low = withBins ? 0 : 0.019, inner = meshBox(w - 0.05, dh - 0.05 - low, 0.02, liner, [-w / 2, -low / 2, -0.008], { cast: false }); pivot.add(inner);      // the freezer's ends lower: the strip with the buttons is behind its top edge
    const gasket = meshBox(w - 0.02, dh - 0.02, 0.004, new THREE.MeshStandardMaterial({ color: 0x5a5c5e, roughness: 0.8 }), [-w / 2, 0, -0.002], { cast: false }); pivot.add(gasket);
    // handle: a flat angular black loop, 4.6 x 15 cm (user), with a finger slot. Its outer edge lies on the door's free edge, the inner one stands
    // 2.5 cm off the glass; low on the freezer door, high on the fridge door, so the two sit close together (5576, 3076, 6518)
    const gh = 0.152, gw = 0.046, gy = withBins ? dh / 2 - gh / 2 - 0.026 : -dh / 2 + gh / 2 + 0.026, tilt = 0.50;
    const rr = (o, x0, y0, x1, y1, rl, rq) => { o.moveTo(x0 + rl, y0); o.lineTo(x1 - rq, y0); o.quadraticCurveTo(x1, y0, x1, y0 + rq); o.lineTo(x1, y1 - rq); o.quadraticCurveTo(x1, y1, x1 - rq, y1); o.lineTo(x0 + rl, y1); o.quadraticCurveTo(x0, y1, x0, y1 - rl); o.lineTo(x0, y0 + rl); o.quadraticCurveTo(x0, y0, x0 + rl, y0); return o; };
    const loop = rr(new THREE.Shape(), 0, -gh / 2, gw, gh / 2, 0.0015, 0.0065); loop.holes.push(rr(new THREE.Path(), 0.0112, -gh / 2 + 0.0225, 0.0262, gh / 2 - 0.0225, 0.0012, 0.0012));
    const lg = new THREE.ExtrudeGeometry(loop, { depth: 0.0054, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelOffset: -0.0012, bevelSegments: 3, curveSegments: 8 }); lg.rotateY(-tilt);
    const foot = new THREE.Shape(); foot.moveTo(0, 0); foot.lineTo(gw * Math.cos(tilt) - 0.004, 0); foot.lineTo(gw * Math.cos(tilt) - 0.004, gw * Math.sin(tilt) - 0.001); foot.closePath();        // closed ends under the loop
    const fg = new THREE.ExtrudeGeometry(foot, { depth: 0.0165, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelOffset: -0.0008, bevelSegments: 2 }).rotateX(Math.PI / 2);
    const grip = new THREE.Mesh(mergeAt([[lg, [0, 0, 0.0012]], ...[gh / 2 - 0.0030, -gh / 2 + 0.0195].map((y) => [fg, [0.0015, y, 0.0005]])]), new THREE.MeshPhysicalMaterial({ name: 'fridgeHandle', color: 0x0d0d0e, roughness: 0.34, specularIntensity: 0.8 })); grip.name = 'fridgeHandle';
    grip.position.set(-w + 0.0025, gy, 0.0402); grip.castShadow = true; pivot.add(grip);
    // hinge pin on the outer corner
    { const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.034, 14), mat('satinNickel')); pin.position.set(0.004, withBins ? dh / 2 - 0.012 : dh / 2 - 0.017, 0.044); pivot.add(pin); }
    if (withBins) {
      const binM = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.1, transparent: true, opacity: 0.7 });
      for (const by of [-dh * 0.3, 0.0, dh * 0.3]) {
        pivot.add(meshBox(w - 0.09, 0.05, 0.006, binM, [-w / 2, by, -0.085], { cast: false }));
        pivot.add(meshBox(w - 0.09, 0.006, 0.07, binM, [-w / 2, by - 0.025, -0.05], { cast: false }));
      }
      pivot.add(stockDoor({ w, ys: [-dh * 0.3, 0, dh * 0.3].map((q) => q - 0.021) }));
    } else {      // one white bin across the lower third of the freezer door (user; solid white like the ones in 6518, its exact form is inferred)
      const bw = w - 0.090, bh = 0.128, bd = 0.068, wall = 0.0035, y0 = -dh / 2 + 0.034, zb = -0.0175, bin = new THREE.Mesh(mergeAt([
        [boxGeo(bw, bh, wall, { r: 0.0015 }), [0, bh / 2, -bd]], [boxGeo(bw + 0.006, 0.011, 0.0085, { r: 0.003 }), [0, bh - 0.0055, -bd]], [boxGeo(bw, wall, bd, { r: 0.001 }), [0, wall / 2, -bd / 2]],
        ...[-1, 1].flatMap((q) => [[boxGeo(wall, bh, bd, { r: 0.001 }), [q * (bw - wall) / 2, bh / 2, -bd / 2]], [boxGeo(0.0085, 0.011, bd, { r: 0.003 }), [q * (bw - wall) / 2, bh - 0.0055, -bd / 2]]])]), lmat('whitePlastic'));
      bin.name = 'freezerDoorBin'; bin.position.set(-w / 2, y0, zb); bin.castShadow = bin.receiveShadow = true; pivot.add(bin);
    }
    let fridgeLightRef = null;
    const act = new Actuator({
      duration: 0.75, ease: ease.inOutCubic,
      // it turns on the pin at its outer corner, 4 cm in front of the gasket: on an axis at the gasket its thick edge swung into the pantry's fronts beside it
      apply: (e) => { const a = e * THREE.MathUtils.degToRad(110), x = HX - 0.040 * Math.sin(a), z = 0.004 + 0.040 * (1 - Math.cos(a)); pivot.rotation.y = a; pivot.position.x = x; pivot.position.z = z; if (withBins) { lightHinge[0] = -x; lightHinge[1] = K.KF - z; } },
      onStart: (tg) => { playSfx(tg > 0 ? 'click' : 'whoosh', pivot, { zone: 'camper', volume: 0.4 }); },
      onArrive: (tg) => { if (tg === 0) { playSfx('thunk', pivot, { zone: 'camper', volume: 0.55 }); } },
    });
    pivot.userData.entry = registerInteractable([panel, grip], {
      id, label, group: G, action: () => act.toggle(),
      state: () => (act.isOpen ? 'Open' : 'Closed'), verb: () => (act.isOpen ? 'Close' : 'Open'),
    }); addFront({ act, node: pivot, parts: [panel, grip], angle: THREE.MathUtils.degToRad(110), name: label });
    if (!app.lite) { act.glass = darkGlass(app, w - 0.012, dh - 0.012); act.glass.position.set(-w / 2, 0, 0.0406); act.glass.visible = false; pivot.add(act.glass); }     // the door's own reflection, wherever it swings
    act.pivot = pivot; return act;
  };
  const freezer = mkDoor(split + 0.003, yt - RIM.t - 0.002, 'kitchen.freezerDoor', 'Freezer door', false);
  const fridge = mkDoor(yb + RIM.b + 0.002, split - 0.003, 'kitchen.fridgeDoor', 'Fridge door', true);

  // both shut, the doors lie in one plane and share one reflection; with either one open, each door mirrors for itself (user)
  if (!app.lite) {
    const ga = yb + RIM.b + 0.008, gz = yt - RIM.t - 0.008, glass = darkGlass(app, DW - 0.012, gz - ga); glass.position.set(HX - DW / 2, (ga + gz) / 2, 0.0446); run.add(glass);
    app.onUpdate(() => { const pair = freezer.raw < 0.001 && fridge.raw < 0.001; glass.visible = pair; freezer.glass.visible = fridge.glass.visible = !pair; });
  }

  // ---- interior light (lens on the right inner wall, 6518). A small bulb: at seven times its strength the lining burned out to plain white, and because the eye settles on
  // the brightest part of what it sees, the room went dark as soon as the open box filled the view
  const lens = meshBox(0.012, 0.05, 0.03, new THREE.MeshStandardMaterial(), [x1 - T - 0.012, fZ - 0.1, -0.16], { cast: false });
  run.add(lens);
  const fl = createLight({ id: 'int.fridgeLight', label: 'Fridge light', group: 'Lights', parent: run, position: [cx, fZ - 0.1, -0.2], kind: 'point', color: 0xfff3da, intensity: 0.036, distance: 1.3, lenses: [lens], lensGlow: 1.2, register: false });
  const boxOf = (fx, ya, yz, door) => { if (fx.light) fx.light.userData.cell = { min: [-(x1 - T), ya, K.KF], max: [-(x0 + T), yz, K.KF + D], hinge: lightHinge, angle: () => door.pivot.rotation.y }; };      // rig axes (the run is turned round): its light leaves only through its own doorway
  boxOf(fl, fA, fZ, fridge);
  // the freezer has a lamp of its own (user; no photo shows it open): the same lens on the same wall, in the upper half
  const lensZ = meshBox(0.012, 0.05, 0.03, new THREE.MeshStandardMaterial(), [x1 - T - 0.012, zZ - 0.13, -0.16], { cast: false }); run.add(lensZ);
  const fz = createLight({ id: 'int.freezerLight', label: 'Freezer light', group: 'Lights', parent: run, position: [cx + 0.06, zZ - 0.15, -0.2], kind: 'point', color: 0xfff3da, intensity: 0.050, distance: 1.3, lenses: [lensZ], lensGlow: 1.2, register: false });
  boxOf(fz, zA, zZ, freezer);

  // ---- the control strip: black, across the whole width above the freezer's opening, covered by the shut freezer door (user). ON/OFF and AUTO/GAS are the two buttons the
  // owner names; their place on the strip, the lettering and the three small lamps follow the maker's usual panel (inferred)
  const sy = (yt - 0.043 + zZ - 0.010) / 2, panelG = new THREE.Group(); panelG.position.set(cx, sy, -0.003); run.add(panelG);
  { const y1 = yt - 0.015, y0 = zZ - 0.010; run.add(Object.assign(meshBox(w - 2 * T, y1 - y0, 0.043, satin, [cx, (y0 + y1) / 2, -0.0245], { r: 0.0015 }), { name: 'fridgeStrip' })); }
  { const c = document.createElement('canvas'), W = 1024, H = 128, k = W / 0.160; c.width = W; c.height = H; const q = c.getContext('2d'); q.fillStyle = '#c9ccce'; q.font = '700 24px Arial, Helvetica, sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle';
    for (const [t, x] of [['ON/OFF', -0.056], ['AUTO/GAS', -0.022], ['AUTO', 0.014], ['GAS', 0.034], ['CHECK', 0.056]]) q.fillText(t, W / 2 + x * k, 26);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.160, 0.020), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.position.z = 0.0002; m.userData.noPick = true; m.name = 'fridgeStripText'; panelG.add(m); }
  const keyM = new THREE.MeshStandardMaterial({ color: 0x34363a, roughness: 0.55 }), key = (x, name) => { const k = plate(0.022, 0.0100, 0.0022, 0.0016, keyM); k.position.set(x, -0.0045, 0.0020); k.name = name; panelG.add(k); return k; };
  const leds = [0.014, 0.034, 0.056].map((x) => { const l = new THREE.Mesh(new THREE.CircleGeometry(0.0018, 14), new THREE.MeshStandardMaterial({ color: 0x0c160d, roughness: 0.4, emissive: 0x1fd04a, emissiveIntensity: 0 })); l.position.set(x, -0.0045, 0.0004); l.name = 'fridgeLamp'; panelG.add(l); return l; }); leds[2].material.emissive.set(0xff3a1c);
  const mode = { on: true, gas: false }, press = (k) => { k.position.z = 0.0010; setTimeout(() => { k.position.z = 0.0020; }, 140); playSfx('beep', panelG, { zone: 'camper' }); };
  const running = () => { const src = activeSource(); return `${mode.on ? (mode.gas ? 'Gas only' : 'Auto') : 'Off'}${mode.on ? ` · running on ${src || 'nothing (no power)'}` : ''}`; };
  { const k = key(-0.056, 'fridgePowerKey'); registerInteractable(k, { id: 'kitchen.fridgePower', label: 'Fridge on/off', group: G, action: () => { mode.on = !mode.on; press(k); }, state: running, verb: () => (mode.on ? 'Turn off' : 'Turn on') }); }
  { const k = key(-0.022, 'fridgeModeKey'); registerInteractable(k, { id: 'kitchen.fridgeMode', label: 'Fridge auto/propane', group: G, action: () => { if (mode.on) mode.gas = !mode.gas; press(k); }, state: running, verb: () => (mode.gas ? 'Switch to auto' : 'Switch to propane') }); }
  function activeSource() {
    if (!mode.on || !has12V()) return null;
    return !mode.gas && has120V() ? '120V' : hasPropane() ? 'propane' : null;      // AUTO: shore power or generator first, else propane
  }
  app.onUpdate(() => {
    const src = activeSource();
    const live = mode.on && has12V(); [live && !mode.gas, src === 'propane', live && !src].forEach((v, i) => { leds[i].material.emissiveIntensity = v ? 0.10 : 0; });      // CHECK: nothing to run on
    setPropaneDraw('fridge', src === 'propane' ? 1200 : 0);
    setLoad('fridgeBoard', src ? 0.4 : 0);
    for (const [lamp, door] of [[fl, fridge], [fz, freezer]]) { const on = door.raw > 0.004 && has12V(); if (lamp.on !== on) lamp.set(on); }      // each lamp burns while its own door is open and there is power
  });
  app.onUpdate(() => { food.visible = fridge.raw > 0.001; frozen.visible = freezer.raw > 0.001; });   // nothing to draw behind shut doors
  return { freezer, fridge };
}
