// 8' bed with DRW fender flares, tail lamps, fuel door; the rear bumper is in rear-bumper.js.
// Tailgate is off (camper installed); the camper basement occupies the bed.
import * as THREE from 'three';
import { D } from './dims.js';
import { TM } from './mats.js';
import { fx4, raised } from './badges.js';
import { fillet, relief, wrapOn, gridOn } from './sculpt.js';
import { BS, STEP, bedSideGeometry, bedZ, lampParts } from './bedside.js';
import { slab, shapeFrom } from './body-cab.js';
import { buildRearBumper } from './rear-bumper.js';
import { roundedRectShape } from '../core/geom.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Oval side marker, 5.4 × 2.6 cm, facing +z: the lens and the seal it sits in. */
function fenderMarker() {
  const rings = (R, N = 36) => { const pos = [], idx = []; for (const [k, h] of R) for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; pos.push(Math.cos(a) * 0.027 * k, Math.sin(a) * 0.013 * k, h); } for (let j = 0; j + 1 < R.length; j++) for (let i = 0; i < N; i++) { const n = (i + 1) % N, a = j * N + i, b = j * N + n; idx.push(a, b, a + N, b, b + N, a + N); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; };
  const block = (x) => { const g = new THREE.BoxGeometry(0.0085, 0.0140, 0.0022).translate(x, 0, 0.0054); g.deleteAttribute('uv'); return g; };
  return { lens: mergeGeometries([rings([[1, -0.004], [1, 0.0030], [0.975, 0.0044], [0.91, 0.0044], [0.875, 0.0032], [0.83, 0.0040], [0.55, 0.0056], [0.01, 0.0060]]), block(-0.0095), block(0.0095)]), seal: rings([[1.10, -0.003], [1.085, 0.0014], [0.99, 0.0014]]) };
}

export function buildBed(root, cab) {
  const out = { lamps: { tail: [], brake: [], turnR: [], turnL: [], reverse: [], chmsl: [], markersRear: [] } };
  const paint = TM.paint();
  const xr = D.bedRearOuterX, xf = D.bedFrontOuterX, yb = D.bedBotY, yr = D.bed.railY;
  const skin = bedSideGeometry(), lampGeo = lampParts(), markerGeo = fenderMarker();
  for (const s of [1, -1]) {
    const side = new THREE.Group(); if (s < 0) side.scale.z = -1; root.add(side);
    // bed side, dually fender and flare: one continuous painted skin (bedside.js)
    const flare = new THREE.Mesh(skin, paint);
    flare.name = 'dualFlare'; flare.castShadow = flare.receiveShadow = true; side.add(flare);
    // the wheel housing and everything behind it: underbody.js
    // black moulded rail cap (9458, 2824)
    const cap = slab(shapeFrom([[xr, 0], [xf, 0], [xf, 0.088], [xr, 0.088]]), 0.026, 0.008, TM.texBlack(), 2);   // inner edge clear of the bed wall
    cap.rotation.x = -Math.PI / 2; cap.position.set(0, yr + 0.005, bedZ(0.9, yr) + 0.005);
    side.add(cap);
    // FX4 OFF ROAD film behind the rear wheel, high on the fender (5683, 6810, 9458)
    const onSkin = (x, y) => [x, y, bedZ(x, y)];
    for (const [g, m, n] of fx4(onSkin, s < 0, -0.540, BS.shoulder - 0.026)) { const o = new THREE.Mesh(g, m); o.name = n; o.receiveShadow = true; side.add(o); }
    // step let into the bed side ahead of the wheel: moulded surround, dark recess, ribbed tread standing out a little
    {
      const [a, b] = STEP.x, [y0, y1] = STEP.y, [sx, sy] = STEP.slope, W = 0.036, blk = TM.texBlackDS(), put = (g, m, n) => { const o = new THREE.Mesh(g, m); o.name = n; o.castShadow = o.receiveShadow = true; side.add(o); };
      const ring = fillet([[a, y0], [a, y1], [sx, y1], [b, sy], [b, y0], [b - W, y0], [b - W, sy - 0.024], [sx - 0.012, y1 - W], [a + W, y1 - W], [a + W, y0]], [0.002, 0.030, 0.060, 0.030, 0.002, 0.002, 0.020, 0.040, 0.016, 0.002], 7);
      put(wrapOn(relief(ring, [], () => 0.0065, { cell: 0.013, k: 2, roll: 0.0045, skirt: -0.020 }), onSkin), TM.texBlack(), 'bedStepSurround');
      const zi = 0.800, zo = 0.992, xa = a + 0.020, xb = b - 0.014, yt = y1 - 0.016;
      put(gridOn((u, v) => [xa + (xb - xa) * u, 0.560 + (yt - 0.560) * v, zi], 1, 1), blk, 'bedStepRecess'); put(gridOn((u, v) => [xa + (xb - xa) * u, yt - Math.max(0, xa + (xb - xa) * u - 1.300) * 0.52, zo - (zo - zi) * v], 8, 1), blk, 'bedStepRecess');
      for (const x of [xa, xb]) put(gridOn((u, v) => [x, 0.560 + (yt - 0.560) * v, zi + (zo - zi) * u], 1, 1), blk, 'bedStepRecess');
      const tr = slab(roundedRectShape(0.270, 0.225, 0.020), 0.052, 0.008, TM.texBlack(), 3); tr.name = 'bedStep'; tr.rotation.x = -Math.PI / 2; tr.position.set(1.222, 0.607, 0.925); side.add(tr);
      for (let i = 0; i < 7; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.235, 0.004, 0.009), TM.texBlack()); r.name = 'bedStepRib'; r.position.set(1.222, 0.6085, 0.862 + i * 0.024); side.add(r); }
    }
    // small oval side markers on the flare: clear ahead of the wheel, red behind it (7811, 0232): a low lens with a raised rim and two blocks inside, a dark line round it
    for (const [x, y, list] of [[0.560, 0.805, (out.lamps.markersFront ||= [])], [-0.566, 0.808, out.lamps.markersRear]]) {
      const e = 0.004, n = new THREE.Vector3(-(bedZ(x + e, y) - bedZ(x - e, y)) / (2 * e), -(bedZ(x, y + e) - bedZ(x, y - e)) / (2 * e), 1).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n);
      for (const [geo, mat, name] of [[markerGeo.lens, null, 'fenderMarker'], [markerGeo.seal, TM.texBlack(), 'fenderMarkerSeal']]) { const m = new THREE.Mesh(geo, mat); m.name = name; m.position.set(x, y, bedZ(x, y)); m.quaternion.copy(q); side.add(m); if (!mat) list.push(m); }
    }

    // tail lamp: bedside.js. The lenses get their light in lighting.js
    const tl = new THREE.Group(); tl.name = 'tailLamp'; side.add(tl);
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.05, yr - 0.885, 0.105), TM.housingBlack()); pillar.position.set(xr + 0.028, (yr + 0.885) / 2, 0.92); tl.add(pillar);
    const lists = { tail: out.lamps.tail, reverse: out.lamps.reverse, brake: out.lamps.brake, turn: s > 0 ? out.lamps.turnR : out.lamps.turnL };
    for (const [g, k] of lampGeo) { const m = new THREE.Mesh(g, k === 'body' ? TM.tailBody() : k === 'seal' ? TM.texBlack() : k === 'inner' ? TM.texBlackDS() : null); m.name = { body: 'tailBody', seal: 'tailSeal', inner: 'tailHousing' }[k] || 'tailLens'; m.castShadow = k === 'body'; m.receiveShadow = true; tl.add(m); lists[k]?.push(m); }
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

  buildRearBumper(root, out);                            // chrome wings, step pockets, plate, hitch: rear-bumper.js
  return out;
}
