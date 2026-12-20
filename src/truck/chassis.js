// Underbody: frame, axles, springs, driveline, fuel tank, DPF/SCR exhaust with
// dual tips, power running boards (animated), mud flaps, Torklift tie-downs +
// FastGun spring turnbuckles reaching up to the camper.
import * as THREE from 'three';
import { D } from './dims.js';
import { TM, decalMat } from './mats.js';
import { cylinderBetween, tube } from '../core/geom.js';
import { CAMPER } from '../layout.js';

const box = (w, h, d, m, x, y, z, parent) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; b.receiveShadow = true; parent.add(b); return b; };

export function buildChassis(root) {
  const out = {};
  const g = new THREE.Group(); g.name = 'chassis'; root.add(g);
  const fm = TM.frameBlack();
  // frame rails (C-channel look: two boxes) — kick up over the rear axle
  for (const s of [1, -1]) {
    box(D.frontBumperX - 0.35 - (D.rearBumper.frontX + 0.05), 0.2, 0.07, fm, (D.frontBumperX - 0.35 + D.rearBumper.frontX + 0.05) / 2, 0.62, s * D.frameHalfW, g);
  }
  for (const x of [5.0, 3.8, 2.6, 1.5, 0.6, -0.6, -1.05]) box(0.08, 0.12, 2 * D.frameHalfW, fm, x, 0.6, 0, g);

  // ---------------------------------------------------------- front axle
  const axleMat = new THREE.MeshStandardMaterial({ color: 0x161616, metalness: 0.5, roughness: 0.55 });
  g.add(cylinderBetween([D.frontAxleX, D.wheelY, -0.8], [D.frontAxleX, D.wheelY, 0.8], 0.05, axleMat));
  const fdiff = new THREE.Mesh(new THREE.SphereGeometry(0.15, 20, 14), axleMat);
  fdiff.scale.set(1, 0.85, 0.75); fdiff.position.set(D.frontAxleX - 0.02, D.wheelY, 0.1); g.add(fdiff);
  for (const s of [1, -1]) {
    // coil springs + shocks
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.012, 6, 24), new THREE.MeshStandardMaterial({ color: 0x222222, metalness: 0.5, roughness: 0.5 }));
    for (let i = 0; i < 6; i++) { const c = coil.clone(); c.rotation.x = Math.PI / 2 + 0.15; c.position.set(D.frontAxleX - 0.1, D.wheelY + 0.12 + i * 0.045, s * 0.52); g.add(c); }
    g.add(cylinderBetween([D.frontAxleX + 0.1, D.wheelY, s * 0.56], [D.frontAxleX + 0.13, 0.78, s * 0.54], 0.025, TM.gloss()));
    // radius arms
    g.add(cylinderBetween([D.frontAxleX, D.wheelY - 0.05, s * 0.45], [3.3, 0.52, s * 0.45], 0.03, fm));
  }
  g.add(cylinderBetween([D.frontAxleX + 0.18, D.wheelY + 0.08, -0.6], [D.frontAxleX + 0.18, D.wheelY + 0.08, 0.6], 0.018, fm)); // tie rod
  // engine oil pan + transmission (10R140) + transfer case
  box(0.7, 0.18, 0.4, axleMat, 4.35, 0.6, 0, g);
  box(1.0, 0.32, 0.38, axleMat, 3.2, 0.66, 0, g);
  box(0.36, 0.3, 0.42, axleMat, 2.55, 0.62, 0.05, g);
  g.add(cylinderBetween([2.4, 0.56, 0.05], [0.25, D.wheelY + 0.06, 0.05], 0.045, axleMat)); // rear driveshaft
  g.add(cylinderBetween([2.76, 0.55, 0.12], [D.frontAxleX - 0.12, D.wheelY + 0.02, 0.12], 0.035, axleMat)); // front driveshaft (starts inside the t-case)

  // ----------------------------------------------------------- rear axle
  g.add(cylinderBetween([0, D.wheelY, -1.0], [0, D.wheelY, 1.0], 0.06, axleMat));
  const rdiff = new THREE.Mesh(new THREE.SphereGeometry(0.19, 22, 16), axleMat);
  rdiff.scale.set(1, 0.9, 0.75); rdiff.position.set(0.02, D.wheelY, 0.05); g.add(rdiff);
  const cover = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.05, 24), axleMat);
  cover.rotation.z = Math.PI / 2; cover.position.set(-0.14, D.wheelY, 0.05); g.add(cover);
  for (const s of [1, -1]) {
    // leaf springs (stacked arcs)
    for (let k = 0; k < 4; k++) {
      const pts = [];
      const half = 0.75 - k * 0.11;                       // graduated leaves, each 1 mm clear of the one above
      for (let i = 0; i <= 16; i++) { const x = -half + 2 * half * (i / 16), t = (x + 0.75) / 1.5; pts.push([x, D.wheelY + 0.1 - 0.06 * Math.sin(Math.PI * t) - k * 0.017, s * 0.5]); }
      const leaf = tube(pts, 0.008, fm, { segments: 24, radial: 4 }); leaf.scale.z = 1; g.add(leaf);
    }
    g.add(cylinderBetween([0.12, D.wheelY, s * 0.6], [0.3, 0.76, s * 0.55], 0.025, TM.gloss()));
  }

  // --------------------------------------------- fuel tank (48 gal, midship)
  const tank = box(1.05, 0.34, 0.58, new THREE.MeshStandardMaterial({ color: 0x1e1e1e, metalness: 0.2, roughness: 0.7 }), 1.05, 0.57, -0.6, g);
  // DEF tank (driver side, behind cab)
  box(0.36, 0.25, 0.24, TM.texBlack(), 1.85, 0.56, -0.72, g);

  // -------------------------------------------- exhaust: DPF/SCR + dual tips
  const ex = TM.exhaust();
  const exPath = [[3.3, 0.6, 0.32], [2.9, 0.5, 0.38], [2.4, 0.48, 0.42], [1.2, 0.48, 0.42], [0.62, 0.5, 0.42], [0.45, 0.56, 0.45], [-0.62, 0.56, 0.47], [-0.84, 0.48, 0.5]];
  g.add(tube(exPath, 0.05, ex, { segments: 60, radial: 12 }));
  const dpf = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.7, 24), ex); dpf.rotation.z = Math.PI / 2; dpf.position.set(2.2, 0.5, 0.42); g.add(dpf);
  const scr = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.55, 24), ex); scr.rotation.z = Math.PI / 2; scr.position.set(1.3, 0.5, 0.42); g.add(scr);
  // Factory side-exit: two bare-steel 4" pipes turn outboard behind the rear duals and
  // exit sideways on the passenger side, heat-discoloured tan/brown, no tips (photos 0232, 6070).
  const heat = new THREE.MeshStandardMaterial({ color: 0x9c8a70, metalness: 0.55, roughness: 0.6 });
  const sootMat = new THREE.MeshStandardMaterial({ color: 0x0d0b09, roughness: 1, side: THREE.BackSide });
  const exitDir = new THREE.Vector3(-0.3, -0.04, 1).normalize();          // outboard, slightly rearward
  out.tailpipe = new THREE.Object3D(); out.tailpipe.position.set(-0.93, 0.46, 1.0); g.add(out.tailpipe);
  for (const dx of [0.06, -0.075]) {
    const start = new THREE.Vector3(-0.84 + dx * 0.4, 0.48, 0.5);
    const end = new THREE.Vector3(-0.93 + dx, 0.455, 1.02);
    const bend = end.clone().addScaledVector(exitDir, -0.22);
    g.add(tube([start.toArray(), [start.x - 0.02, 0.47, 0.62], bend.toArray(), end.clone().addScaledVector(exitDir, -0.06).toArray(), end.toArray()], 0.05, heat, { segments: 30, radial: 18 }));
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.003, 6, 24), heat);
    lip.position.copy(end); lip.lookAt(end.clone().add(exitDir)); g.add(lip);
    const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.047, 0.047, 0.12, 20, 1, true), sootMat);
    inner.position.copy(end).addScaledVector(exitDir, -0.06); inner.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), exitDir); g.add(inner);
  }
  // spare tire under the rear
  const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.39, 0.39, 0.24, 32), new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.9 }));
  spare.name = 'spareTire'; spare.position.set(-0.72, 0.478, 0); g.add(spare);   // top 2 mm under the bed underside

  // ------------------------------------------------- power running boards
  out.boards = {};
  for (const s of [1, -1]) {
    const pivot = new THREE.Group(); g.add(pivot);
    const board = new THREE.Group(); pivot.add(board);
    const len = D.boardX[1] - D.boardX[0];
    const top = new THREE.Mesh(new THREE.BoxGeometry(len, 0.025, 0.15), TM.texBlack());
    top.castShadow = true; board.add(top);
    const lip = new THREE.Mesh(new THREE.BoxGeometry(len - 0.006, 0.02, 0.012), new THREE.MeshStandardMaterial({ color: 0xbfbfbf, metalness: 0.9, roughness: 0.3 }));
    lip.position.set(0, -0.004, s * 0.075); board.add(lip);
    // ribbed tread pads
    for (let i = 0; i < 24; i++) { const r = new THREE.Mesh(new THREE.BoxGeometry(len - 0.04, 0.004, 0.0034), TM.rubber()); r.name = 'boardRib'; r.position.set(0, 0.0135, -0.065 + i * 0.0057); board.add(r); }
    const links = [];
    for (const lx of [-len * 0.32, len * 0.32]) {
      const link = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.16, 0.03), TM.frameBlack());
      link.geometry.translate(0, -0.08, 0);
      pivot.add(link); links.push({ link, lx });
    }
    const cx = (D.boardX[0] + D.boardX[1]) / 2;
    out.boards[s > 0 ? 'right' : 'left'] = {
      board, links, side: s,
      pose(t) { // t: 0 stowed (tucked under rocker) → 1 deployed (down & out)
        const z = s * (0.93 + 0.14 * t), y = 0.552 - 0.112 * t;   // stowed 4 mm under the rocker
        board.position.set(cx, y, z);
        for (const { link, lx } of links) {
          link.position.set(cx + lx, 0.6, s * 0.9);
          const dz = z - s * 0.9, dy = y - 0.6;
          link.rotation.x = Math.atan2(-dz, -dy);
          link.scale.y = Math.max(0.2, Math.hypot(dz, dy) / 0.16);
        }
      },
    };
    out.boards[s > 0 ? 'right' : 'left'].pose(0);
  }

  // ------------------------------------------------------------ mud flaps
  // Exactly one per front wheel (behind the tire, photo 0230) and one wide flap behind
  // each rear dual set (Ford oval embossed, photos 0232 / 6070).
  const flapMat = new THREE.MeshStandardMaterial({ color: 0x141414, roughness: 0.88 });
  const oval = new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.6 });
  for (const s of [1, -1]) {
    for (const f of [
      { x: D.frontAxleX - 0.53, z0: 0.77, z1: 1.0, y0: 0.27, y1: 0.66, ford: false },
      { x: -0.6, z0: 0.69, z1: 1.225, y0: 0.2, y1: 0.74, ford: true },
    ]) {
      const w = f.z1 - f.z0, h = f.y1 - f.y0;
      const flap = new THREE.Mesh(new THREE.BoxGeometry(0.012, h, w), flapMat);
      flap.position.set(f.x, (f.y0 + f.y1) / 2, s * (f.z0 + f.z1) / 2); flap.castShadow = true; g.add(flap);
      // stiffening rib along the outer edge + embossed oval on the rear flaps
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.02, h - 0.008, 0.025), flapMat);   // inset 4 mm from the flap's edges
      rib.name = 'mudflapRib'; rib.position.set(f.x - 0.005, (f.y0 + f.y1) / 2, s * (f.z1 - 0.0165)); g.add(rib);
      if (f.ford) {
        const o = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.006, 6, 32), oval);
        o.scale.set(1, 0.42, 1); o.rotation.y = Math.PI / 2; o.position.set(f.x - 0.008, f.y0 + 0.13, s * ((f.z0 + f.z1) / 2)); g.add(o);
      }
    }
  }

  // --------------------------------------- Torklift tie-downs + FastGuns
  // Torklift frame-mounted tie-downs: black powder-coated brackets bolt to the frame
  // rails UNDER the truck; only the square receiver tube pokes out — under the bed
  // just behind the cab (front pair) and under the rear bumper corners (rear pair,
  // photos 0232 / 6070). A tie-down insert with a loop is pinned in each receiver,
  // and a Torklift FastGun (stainless spring-loaded turnbuckle with a quick-release
  // handle) runs from that loop up to the camper's tie-down bracket.
  const td = new THREE.Group(); td.name = 'tiedowns'; g.add(td);
  const powder = new THREE.MeshStandardMaterial({ color: 0x0e0e0f, metalness: 0.3, roughness: 0.55 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xcfd2d4, metalness: 0.92, roughness: 0.22 });
  const label = decalMat('torkliftLabel', 256, 96, (c, w, h) => {
    c.fillStyle = '#f2f2f2'; c.fillRect(0, 0, w, h); c.fillStyle = '#111';
    c.font = 'bold 30px Arial'; c.textAlign = 'center'; c.fillText('TIEDOWNS', w / 2, 38);
    c.font = 'bold 20px Arial'; c.fillText('TORKLIFT', w / 2, 64); c.font = '13px Arial'; c.fillText('INTERNATIONAL', w / 2, 84);
  });
  const anchors = [
    { name: 'front', x: 1.29, y: 0.555, zEnd: 0.985, top: [CAMPER.frontWallX - 0.06, CAMPER.wingBottomY + 0.02, 1.2] },
    { name: 'rear', x: -1.225, y: 0.47, zEnd: 0.975, top: [CAMPER.rearLower.frontX - 0.06, CAMPER.rearLowerBottomY + 0.12, 1.2] },
  ];
  for (const s of [1, -1]) {
    for (const a of anchors) {
      const grp = new THREE.Group(); grp.name = 'torklift_' + a.name; if (s < 0) grp.scale.z = -1; td.add(grp);
      const zf = D.frameHalfW + 0.035;
      // frame bracket (bolted to the rail's outer face, under the truck) + receiver tube
      const plate = box(0.22, 0.17, 0.012, powder, a.x, a.y + 0.04, zf + 0.0075, grp); plate.name = 'torkliftPlate';
      for (const [dx, dy] of [[-0.075, 0.09], [0.075, 0.09], [-0.075, -0.01], [0.075, -0.01]]) {
        const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.012, 6), powder); bolt.name = 'bolt';
        bolt.rotation.x = Math.PI / 2; bolt.position.set(a.x + dx, a.y + dy, zf + 0.018); grp.add(bolt);
      }
      const tubeLen = a.zEnd - zf + 0.012;               // tube starts inside the frame rail
      const rcv = box(0.058, 0.058, tubeLen, powder, a.x, a.y, a.zEnd - tubeLen / 2, grp); rcv.name = 'torkliftReceiver';
      const gus = box(0.012, 0.09, tubeLen * 0.55, powder, a.x, a.y + 0.06, zf + tubeLen * 0.28, grp); gus.name = 'torkliftGusset';
      if (a.name === 'rear') {
        const lab = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.038), label); lab.name = 'torkliftLabel';
        lab.rotation.y = -Math.PI / 2; lab.position.set(a.x - 0.0305, a.y, a.zEnd - 0.09); if (s < 0) lab.scale.x = -1; grp.add(lab);
      }
      // receiver mouth (dark inside) + pinned insert with a loop
      const mouth = new THREE.Mesh(new THREE.PlaneGeometry(0.044, 0.044), new THREE.MeshBasicMaterial({ color: 0x000000 }));
      mouth.name = "receiverMouth"; mouth.position.set(a.x, a.y, a.zEnd + 0.0025); grp.add(mouth);
      const ins = box(0.042, 0.042, 0.11, powder, a.x, a.y, a.zEnd + 0.01, grp); ins.name = 'tiedownInsert';
      const pin = cylinderBetween([a.x, a.y + 0.04, a.zEnd - 0.03], [a.x, a.y - 0.04, a.zEnd - 0.03], 0.006, steel); pin.name = 'receiverPin'; grp.add(pin);
      const loopC = [a.x, a.y + 0.03, a.zEnd + 0.075];
      const loop = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.006, 8, 24), steel); loop.name = 'tiedownLoop';
      loop.position.set(...loopC); loop.rotation.y = Math.PI / 2; grp.add(loop);
      // FastGun: lower hook, threaded rod, stainless spring housing, quick-release lever, upper rod + hook
      const A = new THREE.Vector3(loopC[0], loopC[1] + 0.022, loopC[2]), B = new THREE.Vector3(...a.top);
      const dir = B.clone().sub(A).normalize();
      const P = (k) => A.clone().lerp(B, k).toArray();
      const side = new THREE.Vector3(1, 0, 0).cross(dir).normalize();
      const hook = (C, upward) => {                        // J-hook around a pin at C
        const pts = [];
        for (let i = 0; i <= 14; i++) {
          const t = (i / 14) * Math.PI * 1.35, c = Math.cos(t), sn = Math.sin(t);
          const p = new THREE.Vector3(...C).addScaledVector(dir, (upward ? 1 : -1) * -0.016 * c).addScaledVector(side, 0.016 * sn);
          pts.push(p.toArray());
        }
        return tube(pts, 0.005, steel, { segments: 24, radial: 8 });
      };
      const h0 = hook(A.toArray(), true); h0.name = 'fastgunHook'; grp.add(h0);
      const L = A.distanceTo(B), kk = (m) => m / L;
      const parts = [
        [kk(0.016), kk(0.17), 0.0065, steel, 'fastgunRod'],
        [kk(0.17), kk(0.47), 0.019, steel, 'fastgunHousing'],
        [kk(0.165), kk(0.185), 0.022, steel, 'fastgunCap'],
        [kk(0.455), kk(0.475), 0.022, steel, 'fastgunCap'],
        [kk(0.47), 1 - kk(0.016), 0.0065, steel, 'fastgunRod'],
      ];
      for (const [k0, k1, r, m, nm] of parts) { const c = cylinderBetween(P(k0), P(k1), r, m); c.name = nm; grp.add(c); }
      // quick-release lever folded along the housing
      const lv0 = new THREE.Vector3(...P(kk(0.46))).addScaledVector(side, 0.027), lv1 = new THREE.Vector3(...P(kk(0.3))).addScaledVector(side, 0.027);
      const lever = cylinderBetween(lv0.toArray(), lv1.toArray(), 0.007, steel); lever.name = 'fastgunLever'; lever.scale.x = 1; grp.add(lever);
      const grip = cylinderBetween(lv1.toArray(), new THREE.Vector3(...P(kk(0.26))).addScaledVector(side, 0.024).toArray(), 0.01, powder); grip.name = 'fastgunGrip'; grp.add(grip);
      const h1 = hook(B.toArray(), false); h1.name = 'fastgunHook'; grp.add(h1);
    }
  }
  return out;
}
