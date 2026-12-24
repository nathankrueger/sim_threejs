// 8' bed with DRW fender flares, tail lamps, fuel door, chrome rear bumper.
// Tailgate is off (camper installed); the camper basement occupies the bed.
import * as THREE from 'three';
import { D, CR } from './dims.js';
import { TM, plateMat } from './mats.js';
import { fx4, raised } from './badges.js';
import { fillet, relief, wrapOn, gridOn } from './sculpt.js';
import { patch } from './loft.js';
import { BS, NOTCH, STEP, bedSideGeometry, bedZ, lampModule, tailPiece } from './bedside.js';
import { UM } from './underbody.js';
import { slab, shapeFrom } from './body-cab.js';
import { roundedRectShape } from '../core/geom.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function buildBed(root, cab) {
  const out = { lamps: { tail: [], brake: [], turnR: [], turnL: [], reverse: [], chmsl: [], markersRear: [] } };
  const paint = TM.paint();
  const xr = D.bedRearOuterX, xf = D.bedFrontOuterX, yb = D.bedBotY, yr = D.bed.railY;
  const { skin, under } = bedSideGeometry(), endPiece = tailPiece();
  for (const s of [1, -1]) {
    const side = new THREE.Group(); if (s < 0) side.scale.z = -1; root.add(side);
    // bed side, dually fender and flare: one continuous painted skin (bedside.js)
    const flare = new THREE.Mesh(skin, paint);
    flare.name = 'dualFlare'; flare.castShadow = flare.receiveShadow = true; side.add(flare);
    const flange = new THREE.Mesh(under, UM.tub()); flange.name = 'dualFlareUnder'; flange.castShadow = flange.receiveShadow = true; side.add(flange);
    const end = new THREE.Mesh(endPiece, TM.texBlack()); end.name = 'bedSideEndPiece'; end.castShadow = end.receiveShadow = true; side.add(end);
    // the wheel housing and everything behind it: underbody.js
    // black moulded rail cap (9458, 2824)
    const cap = slab(shapeFrom([[xr, 0], [xf, 0], [xf, 0.088], [xr, 0.088]]), 0.026, 0.008, TM.texBlack(), 2);   // inner edge clear of the bed wall
    cap.rotation.x = -Math.PI / 2; cap.position.set(0, yr + 0.005, bedZ(0.9, yr) + 0.005);
    side.add(cap);
    // FX4 OFF ROAD film behind the rear wheel, high on the fender (5683, 6810, 9458)
    const onSkin = (x, y) => [x, y, bedZ(x, y)];
    for (const [g, m, n] of fx4(onSkin, s < 0, -0.540, BS.shoulder - 0.041)) { const o = new THREE.Mesh(g, m); o.name = n; o.receiveShadow = true; side.add(o); }
    // step let into the bed side ahead of the wheel: broad grey frame, flat as a panel toward the cab, dark recess with an upright plate in it, thick step
    // with slanted bars standing out to z 1.07 (6810 and 9458 measured alike, 9575)
    {
      const [a, b] = STEP.x, [y0, y1] = STEP.y, [[sx], [ex, ey]] = STEP.slope, [ha, hb] = STEP.hole, yi = y1 - STEP.w, ye = ey - 0.030, dark = TM.bedliner(), grey = TM.texBlack(), put = (g, m, n) => { const o = new THREE.Mesh(g, m); o.name = n; o.castShadow = o.receiveShadow = true; side.add(o); return o; };
      const ring = fillet([[a, y0], [a, y1], [sx, y1], [ex, ey], [b, ey], [b, y0], [hb, y0], [hb, ye], [sx + 0.010, yi], [ha, yi], [ha, y0]], [0.002, 0.034, 0.050, 0.030, 0.003, 0.002, 0.002, 0.022, 0.040, 0.018, 0.002], 7), cy = [CR.rows[0], CR.rows[5]];
      put(wrapOn(relief(ring, [], () => 0.0085, { cell: 0.016, k: 3, roll: 0.0065, skirt: -0.022, rows: [CR.rows], fine: (x, y) => y > cy[0] - 0.008 && y < cy[1] + 0.008 }), onSkin), grey, 'bedStepSurround');
      const zi = 0.800, zo = 0.990, xa = ha - 0.006, xb = hb + 0.006, roof = (x) => yi + 0.004 - Math.max(0, x - sx - 0.010) * (yi - ye) / (hb - sx - 0.010), X = (u) => xa + (xb - xa) * u;
      put(gridOn((u, v) => [X(u), 0.545 + (roof(X(u)) - 0.545) * v, zi], 8, 1), dark, 'bedStepRecess'); put(gridOn((u, v) => [X(u), roof(X(u)), zi + (zo - zi) * v], 8, 1), dark, 'bedStepRecess');
      put(gridOn((u, v) => [xa, 0.545 + (roof(xa) - 0.545) * v, zo - (zo - zi) * u], 1, 1), dark, 'bedStepRecess'); put(gridOn((u, v) => [xb, 0.545 + (roof(xb) - 0.545) * v, zi + (zo - zi) * u], 1, 1), dark, 'bedStepRecess');
      const plate = slab(shapeFrom([[1.112, 0.590], [1.344, 0.590], [1.344, 0.690], [1.130, 0.690]]), 0.014, 0.004, grey, 2); plate.name = 'bedStepPlate'; plate.position.z = 0.915; side.add(plate);
      const [s0, s1, zf] = [1.052, 1.320, 1.071], tr = slab(shapeFrom([[s0, -zf + 0.026], [s0 + 0.024, -zf], [s1 - 0.018, -zf], [s1, -zf + 0.020], [s1, -0.880], [s0, -0.880]]), 0.076, 0.0095, grey, 3); tr.name = 'bedStep'; tr.rotation.x = -Math.PI / 2; tr.position.y = 0.634; side.add(tr);
      for (let i = 0; i < 9; i++) { const r = put(new THREE.BoxGeometry(0.011, 0.006, 0.150), grey, 'bedStepRib'); r.position.set(1.076 + i * 0.0272, 0.6352, 0.975); r.rotation.y = 0.42; }
    }
    // small oval side markers on the flare: clear/amber ahead of the wheel, red behind it (9458, 2824)
    for (const [x, y, list] of [[0.560, 0.805, (out.lamps.markersFront ||= [])], [-0.566, 0.808, out.lamps.markersRear]]) {
      const m = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12).scale(0.027, 0.0125, 0.006), null), e = 0.004, n = new THREE.Vector3(-(bedZ(x + e, y) - bedZ(x - e, y)) / (2 * e), -(bedZ(x, y + e) - bedZ(x, y - e)) / (2 * e), 1).normalize();
      m.name = 'fenderMarker'; m.position.set(x, y, bedZ(x, y) + 0.001); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); side.add(m); list.push(m);
    }

    // tail lamp (5683, 9458): dark red body, broad on top and stepping in below the middle; red modules above
    // and below a smoked centre, slim vertical light bars in the lower one
    const tl = new THREE.Group(); tl.name = 'tailLamp'; side.add(tl);
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.05, yr - 0.93, 0.105), TM.housingBlack()); pillar.position.set(xr + 0.028, (yr + 0.93) / 2, 0.92); tl.add(pillar);
    const bodyM = new THREE.MeshPhysicalMaterial({ name: 'tailBody', color: 0x6a070c, roughness: 0.08, clearcoat: 1, clearcoatRoughness: 0.03 });
    const lampBody = new THREE.Mesh(lampModule(0, 1, 0, 1, 0, 0.016), bodyM); lampBody.name = 'tailBody'; lampBody.castShadow = true; tl.add(lampBody);
    const part = (list, ...q) => { const m = new THREE.Mesh(lampModule(...q), null); m.name = 'tailLens'; tl.add(m); list.push(m); };
    part(out.lamps.tail, 0.13, 0.97, 0.655, 0.955, 0.0022, 0.004);
    part(out.lamps.reverse, 0.13, 0.97, 0.425, 0.640, 0.0016, 0.004);
    part(out.lamps.brake, 0.30, 0.97, 0.045, 0.410, 0.0022, 0.004);
    part(s > 0 ? out.lamps.turnR : out.lamps.turnL, 0.10, 0.27, 0.045, 0.400, 0.0022, 0.004);
  }

  // ---------------------------------------------------------- bed interior
  const bedIn = new THREE.Group(); bedIn.name = 'bedInterior'; root.add(bedIn); // open-topped box (camper sits here)
  const bl = TM.bedliner();
  // closures below the bed floor at the front (behind the cab) and the rear sill above the bumper
  // (cut to the bed sides' own section and corner rounding, so neither comes out through the paint)
  const mirrored = (R) => [...R, ...R.slice().reverse().map(([z, v]) => [-z, v])], plateOf = (P, d) => new THREE.ExtrudeGeometry(shapeFrom(P), { depth: d, bevelEnabled: false });
  const fl = plateOf(mirrored(Array.from({ length: 9 }, (_, i) => { const y = D.bedBotY + (D.bed.floorY - D.bedBotY) * i / 8; return [bedZ(D.bedFrontOuterX - 0.0015, y) - 0.004, y]; })), 0.030); fl.rotateY(-Math.PI / 2);   // z across, then x along the depth
  const frontLower = new THREE.Mesh(fl, TM.underbody()); frontLower.name = 'bedFrontLower'; frontLower.position.x = D.bedFrontOuterX - 0.0015; root.add(frontLower);
  const sill = new THREE.Mesh(new THREE.BoxGeometry(0.04, D.bed.floorY + 0.015 - D.rearBumper.topY + 0.01, 2 * D.bedOuterHalfW - 0.03), paint);
  sill.position.set(D.bedRearOuterX + 0.02, (D.bed.floorY + 0.015 + D.rearBumper.topY - 0.01) / 2, 0); root.add(sill);
  const floor = new THREE.Mesh(new THREE.BoxGeometry(D.bed.frontX - D.bed.rearX, 0.03, 2 * D.bed.innerHalfWidth), bl);
  floor.position.set((D.bed.frontX + D.bed.rearX) / 2, D.bed.floorY - 0.015, 0); floor.receiveShadow = true; bedIn.add(floor);
  for (const s of [1, -1]) {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(D.bed.frontX - D.bed.rearX, yr - D.bed.floorY, 0.03), bl);
    wall.position.set((D.bed.frontX + D.bed.rearX) / 2, (yr + D.bed.floorY) / 2, s * (D.bed.innerHalfWidth + 0.015)); bedIn.add(wall);
    const ww = new THREE.Mesh(new THREE.BoxGeometry(D.bed.wheelWellX[1] - D.bed.wheelWellX[0], D.bed.wheelWellTopY - D.bed.floorY, D.bed.innerHalfWidth - D.bed.wheelWellHalfGap), bl);
    ww.position.set(0, (D.bed.wheelWellTopY + D.bed.floorY) / 2, s * (D.bed.innerHalfWidth + D.bed.wheelWellHalfGap) / 2); bedIn.add(ww);
    // tail-lamp pillar inner face
  }
  const fw = new THREE.Mesh(new THREE.BoxGeometry(0.03, yr - D.bed.floorY - 0.003, 2 * D.bed.innerHalfWidth), bl);   // top tucked 3 mm under the front cap
  fw.name = 'bedFrontWall'; fw.position.set(D.bed.frontX + 0.015, (yr - 0.003 + D.bed.floorY) / 2, 0); bedIn.add(fw);
  // bed front cap (body colour, top of front wall) + CHMSL on cab
  const fcap = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.026, 2 * D.bedOuterHalfW), paint);
  fcap.position.set(D.bed.frontX + 0.02, yr - 0.008, 0); root.add(fcap);
  // third brake lamp with the cargo lamps either side, set into the cab's leaning header above the rear glass (6810)
  const hdr = (z, t) => { const p = cab.onBack(z, t); return [p[0], p[1], z]; }, bar = (z0, z1, h, r) => fillet([[z0, 1.957 - h], [z1, 1.957 - h], [z1, 1.957 + h], [z0, 1.957 + h]], r, 5);
  const put = (g, m, n) => { const o = new THREE.Mesh(g, m); o.name = n; root.add(o); return o; };
  put(raised(hdr, bar(-0.200, 0.200, 0.0215, 0.012), [], 0.0085, { roll: 0.0035, base: -0.002, cell: 0.012 }), TM.housingBlack(), 'chmslHousing');
  out.lamps.chmsl.push(put(raised(hdr, bar(-0.078, 0.078, 0.0145, 0.004), [], 0.0108, { roll: 0.0018, base: 0.006, cell: 0.010 }), null, 'chmsl'));
  out.lamps.cargo = [-1, 1].map((s) => put(raised(hdr, bar(...[s * 0.086, s * 0.188].sort((p, q) => p - q), 0.0145, 0.004), [], 0.0106, { roll: 0.0018, base: 0.006, cell: 0.010 }), null, 'cargoLampLens'));
  // ------------------------------------------------------------- fuel door
  // (6810, 5683: 26 x 21 cm, its middle at 1.01 m, almost flush)
  const FH = [1.322, 1.012], fz = bedZ(1.19, FH[1]), fd = new THREE.Group(); fd.position.set(FH[0], FH[1], -fz); root.add(fd); // hinge at front edge
  const fdoor = new THREE.Group(); fdoor.scale.z = -1; fd.add(fdoor);
  // both pressed to the bed side's own curve
  const fSkin = (x, y) => [x, y, bedZ(FH[0] + x, FH[1] + y) - fz], fRect = (g) => fillet([[-0.254 - g, -0.101 - g], [-0.002 + g, -0.101 - g], [-0.002 + g, 0.101 + g], [-0.254 - g, 0.101 + g]], 0.030 + g, 8);
  const fpanel = new THREE.Mesh(wrapOn(relief(fRect(0), [], () => 0.0034, { cell: 0.016, k: 2, roll: 0.0012, skirt: -0.0040, step: 0.012 }), fSkin), paint); fpanel.name = 'fuelDoor'; fpanel.castShadow = fpanel.receiveShadow = true; fdoor.add(fpanel);
  const pocket = new THREE.Mesh(wrapOn(relief(fRect(0.005), [], () => 0.0008, { cell: 0.016, k: 2, roll: 0.0002, skirt: -0.0010, step: 0.012 }), fSkin), TM.satinBlack());   // a dark line round the closed door
  pocket.name = 'fuelPocket'; pocket.scale.z = -1; pocket.position.copy(fd.position); root.add(pocket);
  const capless = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.005, 24), TM.gloss());
  capless.name = 'caplessFiller'; capless.rotation.x = Math.PI / 2; capless.position.set(FH[0] - 0.128, FH[1], -fz + 0.0009); root.add(capless);
  out.fuelDoor = fd; out.fuelPanel = fpanel;

  // ---------------------------------------------------------- rear bumper
  const rb = D.rearBumper;
  // chrome bar wrapping both corners up to the bed side, right under the taillights; black pads let into the corners
  // and the centre, black step below (9458, 2824, 5546)
  const BT = 0.872, BB = 0.655, HW = 1.018, RC = 0.10, XE = NOTCH.x - 0.008, l1 = HW - RC, l2 = RC * Math.PI / 2, l3 = XE - (rb.backX + RC), LT = l1 + l2 + l3;
  const plan = (s, d = 0) => { const a = Math.abs(s), g = Math.sign(s) || 1, bow = 0.022 * (Math.min(a, l1) / l1) ** 2; if (a <= l1) return [rb.backX + bow + d, g * a, -1, 0]; if (a <= l1 + l2) { const t = (a - l1) / RC; return [rb.backX + 0.022 * (1 - (a - l1) / l2) + RC - Math.cos(t) * (RC - d), g * (l1 + Math.sin(t) * (RC - d))]; } return [rb.backX + RC + (a - l1 - l2), g * (HW - d)]; };
  const strip = (s0, s1, y0, y1, material, { lift = 0, roll = 0.016, nu = 90, name } = {}) => {
    const sec = [[0, 0.055], [0, roll], [roll * 0.3, roll * 0.3], [roll, 0], [0.5, 0], [-roll, 0], [-roll * 0.3, roll * 0.3], [-1e-9, roll], [-1e-9, 0.055]].map(([v, d]) => [v === 0.5 ? (y0 + y1) / 2 : v < 0 ? y1 + v : y0 + v, d]);
    const m = new THREE.Mesh(patch((u, v) => { const k = v * (sec.length - 1), i = Math.min(sec.length - 2, Math.floor(k)), t = k - i, y = sec[i][0] + (sec[i + 1][0] - sec[i][0]) * t, d = sec[i][1] + (sec[i + 1][1] - sec[i][1]) * t, e = Math.min(u, 1 - u) < 1e-6 ? 0.05 : 0, q = plan(s0 + (s1 - s0) * u, d - lift + e); return [q[0], y, q[1]]; }, nu, 24), material);
    m.name = name; m.castShadow = m.receiveShadow = true; root.add(m); return m;
  };
  strip(-LT, LT, BB, BT, TM.chromeDS(), { roll: 0.020, nu: 150, name: 'rearBumperChrome' });
  for (const g of [1, -1]) strip(g > 0 ? l1 - 0.05 : -LT + 0.010, g > 0 ? LT - 0.010 : -l1 + 0.05, BB + 0.004, BT - 0.052, TM.texBlack(), { lift: 0.0035, roll: 0.012, nu: 50, name: 'bumperCornerPad' });
  strip(-0.33, 0.33, BB + 0.004, BT - 0.045, TM.texBlack(), { lift: 0.0035, roll: 0.012, nu: 20, name: 'bumperCentrePad' });
  strip(-LT + 0.03, LT - 0.03, rb.botY + 0.03, BB + 0.004, TM.texBlack(), { lift: -0.012, roll: 0.018, nu: 110, name: 'bumperStep' });
  // top deck with grippy step pads
  { const sh = new THREE.Shape(); for (let i = 0; i <= 60; i++) { const [x, z] = plan(-LT + 2 * LT * i / 60, 0.012); if (i) sh.lineTo(x, z); else sh.moveTo(x, z); } sh.closePath();
    const g = new THREE.ShapeGeometry(sh, 4); g.rotateX(Math.PI / 2); { const n = g.index.array; for (let i = 0; i < n.length; i += 3) { const t = n[i]; n[i] = n[i + 1]; n[i + 1] = t; } g.computeVertexNormals(); }
    const deck = new THREE.Mesh(g, TM.texBlack()); deck.name = 'bumperDeck'; deck.position.y = BT - 0.004; deck.receiveShadow = true; root.add(deck); }
  // plate recess + temp tag (photo 5911)
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), plateMat('SIM 350'));
  plate.rotation.y = -Math.PI / 2; plate.position.set(rb.backX - 0.006, BB + 0.082, 0); root.add(plate);
  // receiver hitch
  const recv = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.065, 0.065), TM.frameBlack());
  recv.position.set(rb.backX + 0.06, rb.botY - 0.035, 0); root.add(recv);
  const recvHole = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  recvHole.rotation.y = -Math.PI / 2; recvHole.position.set(rb.backX - 0.051, rb.botY - 0.035, 0); root.add(recvHole);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.11, 10), TM.chrome());
  pin.rotation.x = Math.PI / 2; pin.position.set(rb.backX + 0.02, rb.botY - 0.035, 0); root.add(pin);
  return out;
}
