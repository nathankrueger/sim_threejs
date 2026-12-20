// 8' bed with DRW fender flares, tail lamps, fuel door, chrome rear bumper.
// Tailgate is off (camper installed); the camper basement occupies the bed.
import * as THREE from 'three';
import { D } from './dims.js';
import { TM, fx4Mat, plateMat } from './mats.js';
import { patch, archSE, loft, stations } from './loft.js';
import { slab, shapeFrom } from './body-cab.js';
import { roundedRectShape } from '../core/geom.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function buildBed(root) {
  const out = { lamps: { tail: [], brake: [], turnR: [], turnL: [], reverse: [], chmsl: [], markersRear: [] } };
  const paint = TM.paint();
  const xr = D.bedRearOuterX, xf = D.bedFrontOuterX, yb = D.bedBotY, yr = D.bed.railY;
  const R = D.rearArchR;
  const A = D.flareHalfW - D.bedOuterHalfW;
  const [fx0, fx1] = D.flareX;
  const RA = D.rearArch;                                 // DRW rear arch (Ford drawing IMG_5419)
  const ybFn = (x) => archSE(x, 0, RA.a, RA.top, yb, 2.4);
  // ---- flare section (y, z) at station x
  const Z0 = D.bedOuterHalfW - 0.003, yTop = D.flareTopY, Rp = 0.17, rEdge = 0.04, rIn = 0.014, rBot = 0.01;
  const flareOut = (x) => {                               // plan view: outward offset with rounded ends
    const d = Math.min(x - fx0, fx1 - x);
    if (d <= 0) return 0;
    if (d >= Rp) return A;
    return A * Math.pow(1 - Math.pow(1 - d / Rp, 2.4), 1 / 2.4);
  };
  const tuck = (y) => 0.018 * ss(yb + 0.16, yb, y);       // lower face tucks under toward the bottom
  const flareZ = (x, y) => Z0 + flareOut(x) - tuck(y);
  const flareSection = (x) => {
    const o = flareOut(x), zO = Z0 + o, re = Math.min(rEdge, Math.max(0.0005, o * 0.6)), ri = Math.min(rIn, Math.max(0.0005, o * 0.25));
    const y0 = ybFn(x), yShelf = yTop + 0.008;            // shelf falls 8 mm toward the outer edge
    const pts = [];
    for (let i = 0; i <= 5; i++) { const t = (i / 5) * (Math.PI / 2); pts.push([yShelf + ri - ri * Math.sin(t), Z0 + ri - ri * Math.cos(t)]); }   // concave fillet off the bed side
    for (let i = 1; i <= 8; i++) { const z = Z0 + ri + (zO - re - Z0 - ri) * (i / 8); pts.push([yShelf + (yTop - yShelf) * Math.min(1, (z - Z0) / Math.max(1e-4, zO - re - Z0)), z]); }  // shelf
    for (let i = 1; i <= 12; i++) { const t = (i / 12) * (Math.PI / 2); pts.push([yTop - re + re * Math.cos(t), zO - re + re * Math.sin(t)]); }  // constant-radius outer edge
    const yF0 = yTop - re, yF1 = y0 + rBot;
    for (let i = 1; i <= 26; i++) { const y = yF0 + (yF1 - yF0) * (i / 26); pts.push([y, zO - tuck(y)]); }                                 // vertical face
    const zb = zO - tuck(yF1);
    for (let i = 1; i <= 5; i++) { const t = (i / 5) * (Math.PI / 2); pts.push([y0 + rBot - rBot * Math.sin(t), zb - rBot + rBot * Math.cos(t)]); } // bottom radius
    pts.push([y0, D.bedOuterHalfW - 0.05]);                                                                                                // return flange
    return pts;
  };
  const endSt = (x0, dir) => Array.from({ length: 16 }, (_, i) => x0 + dir * Rp * (1 - Math.cos((i / 15) * Math.PI / 2)));
  const flareXs = stations(fx0, fx1, 0.02, [...endSt(fx0, 1), ...endSt(fx1, -1), ...Array.from({ length: 61 }, (_, i) => -RA.a + (2 * RA.a * i) / 60)]);

  for (const s of [1, -1]) {
    const side = new THREE.Group(); if (s < 0) side.scale.z = -1; root.add(side);
    // outer bed side panel with the rear wheel arch cut
    const sh = new THREE.Shape();
    sh.moveTo(xr, yb);
    for (let i = 0; i <= 48; i++) { const x = -RA.a + (2 * RA.a * i) / 48; sh.lineTo(x, ybFn(x)); }
    sh.lineTo(xf, yb); sh.lineTo(xf, yr); sh.lineTo(xr, yr); sh.lineTo(xr, yb);
    const panel = slab(sh, 0.05, 0.012, TM.paintBack());
    panel.position.z = D.bedOuterHalfW; side.add(panel);
    // DRW flare: one clean extrusion along X of a fixed cross-section — a flat
    // horizontal shoulder shelf off the flat bed side, a constant-radius outer edge,
    // a vertical face dropping to the arch / bottom, and a short return flange.
    // Plan-view ends are rounded (superellipse); no displacement noise anywhere.
    const flare = new THREE.Mesh(loft(flareXs, flareSection, { flip: true }), paint);
    flare.name = 'dualFlare'; flare.castShadow = flare.receiveShadow = true; side.add(flare);
    // wheel-well liner (half cylinder)
    const linerMat = TM.linerBlack().clone(); linerMat.side = THREE.DoubleSide;
    const liner = new THREE.Mesh(patch((u, v) => { const x = -RA.a + 2 * RA.a * u; return [x, archSE(x, 0, RA.a - 0.012, RA.top - 0.012, yb, 2.4), D.bed.innerHalfWidth + 0.01 + (1.22 - D.bed.innerHalfWidth - 0.01) * v]; }, 40, 2, { flip: true }), linerMat);
    side.add(liner);
    // rail cap
    const cap = slab(shapeFrom([[xr, 0], [xf, 0], [xf, 0.111], [xr, 0.111]]), 0.026, 0.008, paint, 2);   // inner edge 4 mm clear of the bed wall
    cap.rotation.x = -Math.PI / 2; cap.position.set(0, yr + 0.005, D.bedOuterHalfW + 0.006);
    side.add(cap);
    // FX4 OFF ROAD decal behind the rear wheel on the bed side (photo 6810, 2824)
    const fx4 = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.086), fx4Mat());
    fx4.name = 'fx4Decal'; fx4.position.set(-0.72, D.flareTopY - rEdge - 0.06, flareZ(-0.72, 1.2) + 0.003); if (s < 0) fx4.scale.x = -1;   // on the flare face (6810, 3128)
    side.add(fx4);
    // amber side marker (front of flare) and red (rear of flare)
    const mF = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, 0.006), null);
    mF.position.set(0.93, 0.9, flareZ(0.93, 0.9) + 0.002); side.add(mF);
    const mR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.022, 0.006), null);
    mR.position.set(-0.86, 0.9, flareZ(-0.86, 0.9) + 0.002); side.add(mR);
    out.lamps.markersRear.push(mR); (out.lamps.markersFront ||= []).push(mF);

    // tail lamp (vertical, wraps to the side) — photos 6810 / 0232
    const tl = new THREE.Group(); tl.position.set(xr, 0, 0); side.add(tl);
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.06, D.bed.railY - 0.98, 0.12), TM.housingBlack()); // pillar runs up to the rail
    housing.position.set(0.028, (D.bed.railY + 0.98) / 2, D.bedOuterHalfW - 0.066); tl.add(housing);
    const segs = [
      ['tail', 1.43, 0.07], ['turn', 1.34, 0.09], ['reverse', 1.235, 0.09], ['brake', 1.12, 0.1], ['tail', 1.03, 0.06],
    ];
    for (const [kind, y, h] of segs) {
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.012, h - 0.008, 0.112), null);
      lens.position.set(-0.006, y, D.bedOuterHalfW - 0.066); lens.userData.lampKind = kind; lens.userData.side = s;
      tl.add(lens);
      const wrap = new THREE.Mesh(new THREE.BoxGeometry(0.05, h - 0.008, 0.006), null);
      wrap.position.set(0.024, y, D.bedOuterHalfW + 0.006); wrap.userData.lampKind = kind; wrap.userData.side = s;
      tl.add(wrap);
      for (const m of [lens, wrap]) {
        if (kind === 'tail') out.lamps.tail.push(m);
        else if (kind === 'brake') out.lamps.brake.push(m);
        else if (kind === 'reverse') out.lamps.reverse.push(m);
        else (s > 0 ? out.lamps.turnR : out.lamps.turnL).push(m);
      }
    }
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
  const prof = [[rb.frontX, rb.topY], [rb.backX + 0.03, rb.topY], [rb.backX + 0.005, rb.topY - 0.02], [rb.backX, rb.topY - 0.06], [rb.backX, rb.botY + 0.06], [rb.backX + 0.01, rb.botY + 0.02], [rb.backX + 0.05, rb.botY]];
  const wrap = (z) => 0.12 * Math.pow(ss(0.78, 1.02, Math.abs(z)), 1.5);
  const bumper = new THREE.Mesh(patch((u, v) => {
    const z = (u - 0.5) * 2.02;
    const idx = v * (prof.length - 1), i0 = Math.floor(idx), i1 = Math.min(prof.length - 1, i0 + 1), t = idx - i0;
    return [prof[i0][0] + (prof[i1][0] - prof[i0][0]) * t + wrap(z), prof[i0][1] + (prof[i1][1] - prof[i0][1]) * t, z];
  }, 70, 14, { flip: true }), TM.chromeDS());
  bumper.castShadow = true; root.add(bumper);
  for (const s of [1, -1]) {
    const cap = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(prof.map(([x, y]) => new THREE.Vector2(x + wrap(1.01), y)))), TM.chromeDS());
    cap.position.z = s * 1.01; root.add(cap);
  }
  // black step pads (center + corners)
  for (const [z, w] of [[0, 0.62], [0.78, 0.22], [-0.78, 0.22]]) {
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.008, w), TM.texBlack());
    pad.name = 'stepPad'; pad.position.set(rb.backX + 0.07 + (Math.abs(z) > 0.5 ? 0.02 : 0), rb.topY + 0.002, z); root.add(pad);   // sunk into the bumper top
  }
  // plate recess + temp tag (photo 5911)
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.15), plateMat('CCFH5277'));
  plate.rotation.y = -Math.PI / 2; plate.position.set(rb.backX - 0.004, rb.botY + 0.14, 0); root.add(plate);
  // receiver hitch
  const recv = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.065, 0.065), TM.frameBlack());
  recv.position.set(rb.backX + 0.06, rb.botY - 0.035, 0); root.add(recv);
  const recvHole = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.05), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  recvHole.rotation.y = -Math.PI / 2; recvHole.position.set(rb.backX - 0.051, rb.botY - 0.035, 0); root.add(recvHole);
  const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.11, 10), TM.chrome());
  pin.rotation.x = Math.PI / 2; pin.position.set(rb.backX + 0.02, rb.botY - 0.035, 0); root.add(pin);
  return out;
}
