// 8' bed with DRW fender flares, tail lamps, fuel door, chrome rear bumper.
// Tailgate is off (camper installed); the camper basement occupies the bed.
import * as THREE from 'three';
import { D } from './dims.js';
import { TM, fx4Mat, plateMat } from './mats.js';
import { patch, archSE } from './loft.js';
import { BS, NOTCH, bedSideGeometry, bedZ, lampModule } from './bedside.js';
import { slab, shapeFrom } from './body-cab.js';
import { roundedRectShape } from '../core/geom.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function buildBed(root) {
  const out = { lamps: { tail: [], brake: [], turnR: [], turnL: [], reverse: [], chmsl: [], markersRear: [] } };
  const paint = TM.paint();
  const xr = D.bedRearOuterX, xf = D.bedFrontOuterX, yb = D.bedBotY, yr = D.bed.railY;
  const RA = D.rearArch;                                 // DRW rear arch (Ford drawing IMG_5419)
  const skin = bedSideGeometry();
  for (const s of [1, -1]) {
    const side = new THREE.Group(); if (s < 0) side.scale.z = -1; root.add(side);
    // bed side, dually fender and flare: one continuous painted skin (bedside.js)
    const flare = new THREE.Mesh(skin, paint);
    flare.name = 'dualFlare'; flare.castShadow = flare.receiveShadow = true; side.add(flare);
    // wheel-well liner (half cylinder)
    const linerMat = TM.linerBlack().clone(); linerMat.side = THREE.DoubleSide;
    const liner = new THREE.Mesh(patch((u, v) => { const x = -RA.a + 2 * RA.a * u; return [x, archSE(x, 0, RA.a - 0.012, RA.top - 0.012, yb, 2.4), D.bed.innerHalfWidth + 0.01 + (1.195 - D.bed.innerHalfWidth - 0.01) * v]; }, 40, 2, { flip: true }), linerMat);
    side.add(liner);
    // black moulded rail cap (9458, 2824)
    const cap = slab(shapeFrom([[xr, 0], [xf, 0], [xf, 0.088], [xr, 0.088]]), 0.026, 0.008, TM.texBlack(), 2);   // inner edge clear of the bed wall
    cap.rotation.x = -Math.PI / 2; cap.position.set(0, yr + 0.005, bedZ(0.9, yr) + 0.005);
    side.add(cap);
    // FX4 OFF ROAD decal behind the rear wheel, high on the fender (9458, 2824)
    const fx4 = new THREE.Mesh(new THREE.PlaneGeometry(0.232, 0.1), fx4Mat());
    { const y = BS.shoulder - 0.088; fx4.name = 'fx4Decal'; fx4.position.set(-0.655, y, bedZ(-0.655, y) + 0.004); if (s < 0) fx4.scale.x = -1; }
    side.add(fx4);
    // small oval side markers on the flare: clear/amber ahead of the wheel, red behind it (9458, 2824)
    for (const [x, y, list] of [[0.585, 0.80, (out.lamps.markersFront ||= [])], [-0.600, 0.80, out.lamps.markersRear]]) {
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
  const frontLower = new THREE.Mesh(new THREE.BoxGeometry(0.03, D.bed.floorY - D.bedBotY, 2 * D.bedOuterHalfW - 0.03), TM.underbody());
  frontLower.position.set(D.bedFrontOuterX - 0.015, (D.bed.floorY + D.bedBotY) / 2, 0); root.add(frontLower);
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
  fcap.position.set(D.bed.frontX + 0.02, yr + 0.013, 0); root.add(fcap);
  const chmsl = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.03, 0.34), null);
  chmsl.position.set(D.cabBackX - 0.004, D.roofRailY - 0.018, 0); root.add(chmsl); out.lamps.chmsl.push(chmsl);
  chmsl.name = 'chmsl';
  // cargo lamps flank the CHMSL (white LEDs aimed into the bed) — dark unless switched on
  const chHousing = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.042, 0.56), TM.housingBlack());
  chHousing.name = 'chmslHousing'; chHousing.position.set(D.cabBackX + 0.004, D.roofRailY - 0.018, 0); root.add(chHousing);
  out.lamps.cargo = [];
  for (const z of [-0.23, 0.23]) {
    const c = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.026, 0.07), null);
    c.name = 'cargoLampLens'; c.position.set(D.cabBackX - 0.004, D.roofRailY - 0.018, z); root.add(c); out.lamps.cargo.push(c);
  }
  // underside of bed
  const under = new THREE.Mesh(new THREE.BoxGeometry(xf - xr - 0.006, 0.005, 2 * D.bedOuterHalfW - 0.01), TM.underbody());   // 3 mm above the closures' bottoms
  under.name = 'bedUnderside'; under.position.set((xf + xr) / 2, yb + 0.0055, 0); root.add(under);

  // ------------------------------------------------------------- fuel door
  const fd = new THREE.Group(); fd.position.set(1.33, 1.29, -D.bedOuterHalfW); root.add(fd); // hinge at front edge
  const fdoor = new THREE.Group(); fdoor.scale.z = -1; fd.add(fdoor);
  const fpanel = slab(roundedRectShape(0.19, 0.15, 0.025, { cx: -0.095 }), 0.008, 0.003, paint, 2);
  fpanel.position.z = 0.004; fdoor.add(fpanel);
  const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 0.03), TM.satinBlack());   // face 1.5 mm proud of the bed side, hidden inside the closed door
  pocket.name = 'fuelPocket'; pocket.position.set(1.33 - 0.095, 1.29, -D.bedOuterHalfW - 0.0015 + 0.015); root.add(pocket);
  const capless = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.02, 24), TM.gloss());
  capless.geometry = new THREE.CylinderGeometry(0.035, 0.035, 0.005, 24);
  capless.name = 'caplessFiller'; capless.rotation.x = Math.PI / 2; capless.position.set(1.33 - 0.095, 1.29, -D.bedOuterHalfW - 0.0025 + 0.0025); root.add(capless);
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
