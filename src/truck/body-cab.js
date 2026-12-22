// Crew cab: doors (open, power windows), greenhouse, windshield, roof with
// clearance lights, cab back wall + sliding rear window, tow mirrors.
// Left-side parts are built in right-side convention and mirrored with a
// negative Z scale on their group (three.js flips culling automatically).
import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { D, beltAt, roofTopY, sideS, SIDE, ghZ, GH } from './dims.js';
import { TM } from './mats.js';
import { patch, skinPanel } from './loft.js';
import { roundedRectShape } from '../core/geom.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const shapeFrom = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));

/** Extrude an XY outline along Z with smooth rounded edges; outer face at z=0, body toward -z. */
export function slab(shape, depth, bevel, material, segs = 3) {
  let g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-4, depth - 2 * bevel), bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: segs, curveSegments: 12 });
  g.translate(0, 0, -depth + bevel);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-5);
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, material);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Roof surface height at (x, z): traced roof centerline, rounding down to the side rail. */
export function roofY(x, z) {
  const fz = ss(D.roofRailHalfW + 0.004, D.roofHalfW - 0.03, Math.abs(z));
  const top = roofTopY(Math.min(D.windshield.tx, Math.max(1.445, x)));
  const tx = D.windshield.tx;
  const fx = ss(1.44, 1.53, x);                                    // runs straight into the windshield's top edge
  return D.roofRailY + (top - D.roofRailY) * Math.sqrt(Math.max(0, fz * fx)) - 0.004 * Math.abs(z);
}

export function buildCab(root, { badgePS }) {
  const out = { doors: {}, mirrors: {}, lamps: { roof: [] }, glassClips: [] };
  const paint = TM.paint();
  const W = D.cabHalfW, Yp = D.beltY, ct = Math.cos(D.tumble);
  const ws = D.windshield, kA = (ws.bx - ws.tx) / (ws.ty - ws.by);
  /** A-pillar outer rear edge: one straight line parallel to the windshield edge. */
  const XA = (y) => ws.bx - 0.075 - (y - ws.by) * kA;
  out.XA = XA;
  const yR = D.roofRailY - 0.003, gTop = D.sideGlassTopY;
  const FX = D.frontDoor[1], BX = D.frontDoor[0], RX = D.rearDoor[1], CX = D.rearDoor[0], GX = D.rearGlassRearX;
  const QX = CX - 0.004;                                   // fixed cab quarter (C-pillar) leading edge: 4 mm shut line
  const blk = TM.gloss(), jambMat = TM.satinBlack();

  // ------------------------------------------------------------- body sides
  // One cross-section (dims.sideS) for fender → doors → quarter: tumblehome above
  // the shoulder crease (yS, at handle height), lower crease (yL), tuck to the rocker.
  // Everything above the belt (frames, glass, B/C-pillars, A-pillar edge) lies in
  // ONE greenhouse plane (dims.ghZ) leaned in by D.tumble about the belt.
  const handleY = 1.228;
  const handleAt = { front: BX + 0.215, rear: CX + 0.25 };
  const dish = (X, Y, hx) => {                                 // recessed handle pocket
    const rx = (X - hx) / 0.112, ry = (Y - (handleY - 0.002)) / 0.034;
    const r = Math.sqrt(rx * rx + ry * ry);
    return r >= 1 ? 0 : 0.013 * ss(1, 0.5, r);
  };
  const skinZ = (hx) => (X, Y) => W + sideS(Y) - (hx ? dish(X, Y, hx) : 0);
  const creases = [SIDE.yL, SIDE.yS];
  const botR = (x0, x1, rc = 0.035) => (X) => {                 // door bottoms with rounded corners (side view)
    const d = Math.min(X - x0, x1 - X);
    return D.doorBotY + (d < rc ? rc - Math.sqrt(Math.max(0, rc * rc - (rc - d) * (rc - d))) : 0);
  };
  const shut = { r: 0.0035, f: 0.022 };
  const mkSkin = (opts, name) => {
    const m = new THREE.Mesh(skinPanel({ creases, du: 0.014, dv: 0.0115, ...opts }), paint);
    m.name = name; m.castShadow = m.receiveShadow = true; return m;
  };

  // ------------------------------------------------------------------ doors
  const beltPts = (x0, x1, dy, n = 24) => { const p = []; for (let i = 0; i <= n; i++) { const x = x1 + ((x0 - x1) * i) / n; p.push([x, beltAt(x) + dy]); } return p; }; // x1 → x0
  const arc = (cx, cy, r, a0, a1, n = 10) => { const p = []; for (let i = 0; i <= n; i++) { const a = a0 + ((a1 - a0) * i) / n; p.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return p; };
  // front door: frame = sail + A-pillar edge + roof-rail header + B-pillar upright; glass fills the rest
  const ySail = ws.by + (ws.bx - 0.075 - 0.003 - 0.036 - (FX - 0.062)) / kA;   // where the glass's A-pillar edge meets the sail
  const yA = ws.by + (ws.bx - 0.075 - 0.003 - FX) / kA;                         // door frame front edge meets the A-pillar line
  const frontOuter = [...beltPts(BX, FX, -0.03).reverse(), [FX, yA], [XA(yR) - 0.003, yR], [BX + 0.012, yR], [BX, yR - 0.012]];
  const frontGlass = [...beltPts(BX + 0.03, FX - 0.062, 0.008, 20).reverse(), [FX - 0.062, ySail], [XA(gTop) - 0.039, gTop], [BX + 0.042, gTop], [BX + 0.03, gTop - 0.012]];
  // rear door: B-pillar applique (6 cm) + header; body-colour panel behind the glass up to the C-pillar
  const rt = 0.10, rb = 0.04, o = 0.022;
  const rearGlassRear = [...arc(GX + rt, gTop - rt, rt, Math.PI / 2, Math.PI, 8), ...arc(GX + rb, beltAt(GX) + 0.008 + rb, rb, Math.PI, Math.PI * 1.5, 6)];
  const rearGlass = [[RX - 0.06, beltAt(RX - 0.06) + 0.008], [RX - 0.06, gTop - 0.012], [RX - 0.072, gTop], ...rearGlassRear, ...beltPts(GX + rb, RX - 0.06, 0.008, 12).reverse()];
  // frame rear boundary: from the header (yR) around the glass's rounded rear edge down below the belt
  const topA = Math.asin(Math.min(1, (yR - (gTop - rt)) / (rt + o)));               // angle where the offset arc reaches the rail
  const fRear = [...arc(GX + rt, gTop - rt, rt + o, Math.PI - topA, Math.PI, 10), ...arc(GX + rb, beltAt(GX) + 0.008 + rb, rb + o, Math.PI, Math.PI * 1.5, 8)];
  const fRearBot = fRear[fRear.length - 1];
  const rearOuter = [[RX, beltAt(RX) - 0.03], [RX, yR - 0.012], [RX - 0.012, yR], ...fRear, [fRearBot[0], beltAt(fRearBot[0]) - 0.03], ...beltPts(fRearBot[0] + 0.01, RX, -0.03, 10).reverse().slice(0, -1)];
  const rearBody = [[CX, beltAt(CX) - 0.03], [fRearBot[0], beltAt(fRearBot[0]) - 0.03], ...fRear.slice().reverse(), [CX + 0.004, yR], [CX, yR - 0.004]];

  const defs = {
    front: { hinge: FX, x0: BX, x1: FX, handle: handleAt.front, outer: frontOuter, glass: frontGlass, clipY: beltAt(FX) - 0.004 },
    rear: { hinge: RX, x0: CX, x1: RX, handle: handleAt.rear, outer: rearOuter, glass: rearGlass, body: rearBody, clipY: D.beltF - 0.004 },
  };
  for (const [key, side, kind] of [['fl', -1, 'front'], ['fr', 1, 'front'], ['rl', -1, 'rear'], ['rr', 1, 'rear']]) {
    const def = defs[kind], s = side, hx = def.hinge;
    const hinge = new THREE.Group(); hinge.name = 'door_' + key; hinge.position.set(hx, 0, s * W); root.add(hinge);
    const door = new THREE.Group(); if (s < 0) door.scale.z = -1; hinge.add(door); // right-side convention
    const loc = new THREE.Group(); loc.position.set(-hx, 0, -W); door.add(loc);    // world X/Y/Z inside
    const up = (pts) => pts.map(([X, Y]) => [X - hx, (Y - Yp) / ct]);
    // outer skin: curved section, crisp creases, rolled shut-line edges, recessed handle pocket
    const skin = mkSkin({
      x0: def.x0, x1: def.x1, yb: botR(def.x0, def.x1), yt: (X) => beltAt(X), zf: skinZ(def.handle),
      edges: { x0: shut, x1: shut, yb: { r: 0.006, f: 0.02 }, yt: { r: 0.007, f: 0.03 } },
      xBreaks: [def.handle - 0.112, def.handle + 0.112],
    }, 'doorSkin_' + key);
    loc.add(skin);
    // body-colour handle on the pocket + (front) lock cylinder cap
    const handle = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.16, 6, 16), paint);
    handle.name = 'doorHandle_' + key;
    handle.rotation.z = Math.PI / 2; handle.scale.set(1, 1, 0.7);
    handle.position.set(def.handle, handleY, W + sideS(handleY) + 0.004); handle.castShadow = true; loc.add(handle);
    for (const dx of [-0.075, 0.075]) {                       // handle stanchions into the pocket
      const st = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.02), paint); st.name = 'handlePost';
      st.position.set(def.handle + dx, handleY, W + sideS(handleY) - 0.006); loc.add(st);
    }
    if (kind === 'front') {
      const lockCyl = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.006, 20), TM.chrome());
      lockCyl.name = 'lockCylinder';
      lockCyl.rotation.x = Math.PI / 2; lockCyl.position.set(def.handle + 0.088, handleY, W + sideS(handleY) + 0.006); loc.add(lockCyl);
      if (badgePS) { // 6.7L POWER STROKE on the lower front of the front doors (photos 5484, 6810), on the tuck-under
        const by = 0.713, slope = (sideS(by + 0.01) - sideS(by - 0.01)) / 0.02;
        const badge = new THREE.Mesh(new THREE.PlaneGeometry(0.27, 0.042), badgePS);
        badge.name = 'badgePowerStroke';
        badge.position.set(FX - 0.2, by, W + sideS(by) + 0.003); badge.rotation.x = Math.atan(slope);
        if (s < 0) badge.scale.x = -1; loc.add(badge);
      }
    }
    // greenhouse: gloss-black frame (sail, A-pillar edge, header, B-pillar applique) + flush glass
    const upper = new THREE.Group(); upper.name = 'doorUpper_' + key; upper.position.set(0, Yp, GH.z0); upper.rotation.x = -D.tumble; door.add(upper);
    const frameShape = shapeFrom(up(def.outer));
    frameShape.holes.push(new THREE.Path(up(def.glass).map(([x, y]) => new THREE.Vector2(x, y))));
    const frame = slab(frameShape, 0.024, 0.003, blk, 2); frame.name = 'doorSurround_' + key; upper.add(frame);
    if (def.body) { const b = slab(shapeFrom(up(def.body)), 0.024, 0.003, paint, 2); b.name = 'doorCPanel_' + key; upper.add(b); }
    const glassMat = (kind === 'front' ? TM.glassSide() : TM.glassPrivacy()).clone();   // rear doors: darker factory privacy glass
    const clip = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    glassMat.clippingPlanes = [clip];
    const gShape = shapeFrom(up(def.glass));
    const glass = new THREE.Mesh(new THREE.ShapeGeometry(gShape, 16), glassMat);
    glass.name = 'doorGlass_' + key;
    glass.scale.set(1.012, 1.02, 1); // tuck the edges 1 cm under the frame
    const gb = new THREE.Box2().setFromPoints(up(def.glass).map(([x, y]) => new THREE.Vector2(x, y))), gc = gb.getCenter(new THREE.Vector2());
    glass.position.set(-gc.x * 0.012, -gc.y * 0.02, -0.005); glass.renderOrder = 3;
    const gHolder = new THREE.Group(); upper.add(gHolder); gHolder.add(glass);
    const inner = new THREE.Group(); inner.name = 'doorInner'; door.add(inner);
    const H = (gTop - def.clipY) / ct + 0.07;   // travel takes the top edge below the lowest belt point
    const cl = [[def.x0 - hx, (def.clipY - Yp) / ct], [def.x1 - hx, (def.clipY - Yp) / ct]];
    out.doors[key] = { hinge, door, upper, glass: gHolder, clip, inner, side: s, front: kind === 'front', len: def.x1 - def.x0, x0: def.x0, x1: def.x1, handle, H };
    out.glassClips.push({ upper, clip, line: cl });
  }

  // ------------------------------------------------------------ fixed body
  for (const s of [1, -1]) {
    const side = new THREE.Group(); side.name = 'cabSide_' + (s > 0 ? 'R' : 'L'); if (s < 0) side.scale.z = -1; root.add(side);
    // dark jambs behind each shut line (the gaps read as thin dark lines, never see-through)
    const jamb = (x, y0, y1, z) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.03, y1 - y0, 0.02), jambMat); m.name = 'jamb'; m.position.set(x, (y0 + y1) / 2, z); side.add(m); };
    jamb(D.bPillarX, D.doorBotY + 0.012, D.beltF - 0.02, W - 0.055);
    jamb(D.fenderRearX - 0.002, D.doorBotY + 0.012, beltAt(FX) - 0.02, W - 0.055);
    jamb(CX - 0.002, D.doorBotY + 0.012, D.beltR - 0.02, W - 0.055);
    const gh = new THREE.Group(); gh.position.set(0, Yp, W + GH.z0); gh.rotation.x = -D.tumble; side.add(gh);
    const ghl = (pts) => pts.map(([X, Y]) => [X, (Y - Yp) / ct]);
    const bj = new THREE.Mesh(new THREE.BoxGeometry(0.03, (yR - D.beltF) / ct, 0.02), jambMat); bj.name = 'jambB';
    bj.position.set(D.bPillarX, ((D.beltF + yR) / 2 - Yp) / ct, -0.045); gh.add(bj);
    // front shut line above the belt (door sail ↔ cowl side), behind the greenhouse plane
    const yA0 = ws.by + (ws.bx - 0.075 - 0.003 - FX) / kA;
    const fj = new THREE.Mesh(new THREE.BoxGeometry(0.03, (yA0 - beltAt(FX) + 0.06) / ct, 0.03), jambMat); fj.name = 'jambF';
    fj.position.set(FX + 0.003, ((beltAt(FX) - 0.06 + yA0) / 2 - Yp) / ct, -0.032); gh.add(fj);
    // fixed cab quarter below the belt: same section, wraps around the cab back corner
    const q = mkSkin({
      x0: D.cabBackX, x1: QX, yb: (X) => D.doorBotY, yt: (X) => beltAt(X), zf: skinZ(0),
      edges: { x0: { r: 0.03, f: 0.03 }, x1: shut, yb: { r: 0.006, f: 0.02 }, yt: { r: 0.007, f: 0.03 } },
    }, 'cabQuarter');
    side.add(q);
    // C-pillar above the belt: body colour in the greenhouse plane, up to the rail
    const cp = slab(shapeFrom(ghl([[D.cabBackX + 0.004, beltAt(QX) - 0.03], [QX, beltAt(QX) - 0.03], [QX, yR - 0.004], [QX - 0.004, yR], [D.cabBackX + 0.03, yR], [D.cabBackX + 0.004, yR - 0.03]])), 0.03, 0.006, paint, 3);
    const cj = new THREE.Mesh(new THREE.BoxGeometry(0.03, (yR - D.beltR + 0.04) / ct, 0.02), jambMat); cj.name = 'jambC';
    cj.position.set(CX - 0.002, ((D.beltR - 0.04 + yR) / 2 - Yp) / ct, -0.045); gh.add(cj);
    cp.name = 'cPillar'; gh.add(cp);
    // rocker under the doors (tucked in under the tuck-under)
    const rocker = slab(shapeFrom([[D.cabBackX + 0.035, D.rockerY + 0.015], [D.fenderRearX - 0.015, D.rockerY + 0.015], [D.fenderRearX - 0.015, D.doorBotY - 0.005], [D.cabBackX + 0.035, D.doorBotY - 0.005]]), 0.07, 0.015, paint);   // outline inset by the bevel
    rocker.name = 'rocker'; rocker.position.z = W + sideS(D.doorBotY) - 0.009; side.add(rocker);
    // roof drip molding: a slightly raised lip along the roof edge above the door tops
    const drip = new THREE.Mesh(new THREE.BoxGeometry(XA(D.roofRailY + 0.012) - 0.01 - 1.47, 0.022, 0.016), blk);
    drip.name = 'dripRail';
    drip.position.set((XA(D.roofRailY + 0.012) - 0.01 + 1.47) / 2, D.roofRailY + 0.011, ghZ(D.roofRailY) + 0.002); side.add(drip);
  }

  // ------------------------------------------------------------- windshield
  const wsPoint = (u, v, inset = 0) => { // u: 0..1 across (−z → +z), v: 0..1 base → top
    const zw = ws.bw + (ws.tw - ws.bw) * v;
    const z = (u - 0.5) * 2 * zw;
    const q = z / zw;
    return [ws.bx + (ws.tx - ws.bx) * v + 0.04 * (1 - q * q) - 0.012 * Math.sin(v * Math.PI) - inset, ws.by + (ws.ty - ws.by) * v, z];
  };
  const windshield = new THREE.Mesh(patch((u, v) => wsPoint(u, v), 24, 12, { flip: true }), TM.glassFront());
  windshield.renderOrder = 2;
  root.add(windshield);
  out.windshield = windshield; out.wsPoint = wsPoint;
  // A-pillars: round from the windshield edge to the greenhouse plane; the outer
  // rear edge is the straight line XA(y) that the front door frame follows.
  for (const s of [1, -1]) {
    const geo = patch((u, v) => {
      const Y = ws.by + (ws.ty - ws.by) * u;
      const zw = ws.bw + (ws.tw - ws.bw) * u;
      const xIn = ws.bx + (ws.tx - ws.bx) * u - 0.012 * Math.sin(u * Math.PI);
      const P0 = [xIn + 0.004, zw - 0.012], P1 = [xIn - 0.014, ghZ(Y) - 0.004], P2 = [XA(Y), ghZ(Y)];
      const a = (1 - v) * (1 - v), b = 2 * v * (1 - v), c = v * v;
      return [a * P0[0] + b * P1[0] + c * P2[0], Y + 0.006 * b, s * (a * P0[1] + b * P1[1] + c * P2[1])];
    }, 28, 12, { flip: s < 0 });
    const ap = new THREE.Mesh(geo, paint); ap.name = 'aPillar'; ap.castShadow = true; root.add(ap);
  }
  // cowl + wipers
  const cowl = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.025, 1.66), TM.texBlack());
  cowl.name = 'cowl'; cowl.position.set(ws.bx + 0.012, ws.by + 0.004, 0); cowl.scale.set(1, 1.4, 1.1); root.add(cowl);
  for (const z of [-0.36, 0.2]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.012, 0.6), TM.gloss());
    arm.position.set(ws.bx - 0.02, ws.by + 0.022, z); arm.rotation.z = 0.62; root.add(arm);
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.016, 0.58), TM.rubber());
    blade.position.set(ws.bx - 0.03, ws.by + 0.027, z + 0.02); blade.rotation.z = 0.62; root.add(blade);
  }

  // ------------------------------------------------------------------- roof
  const roof = new THREE.Mesh(patch((u, v) => {
    const z = (v - 0.5) * 2 * (D.roofRailHalfW + 0.004);
    const xF = D.windshield.tx + 0.007 + 0.04 * Math.max(0, 1 - (z / D.windshield.tw) ** 2);   // front edge follows the windshield's bow
    const x = D.cabBackX + u * (xF - D.cabBackX);   // roof covers the back wall's top
    return [x, roofY(x, z), z];
  }, 60, 40, { flip: true }), paint);
  roof.castShadow = roof.receiveShadow = true; root.add(roof);
  // 5 amber cab-roof clearance lights on the front edge (photos 1957, 2772)
  for (const z of [-0.42, -0.21, 0, 0.21, 0.42]) {
    const x = D.windshield.tx - 0.06, y = roofY(x, z);
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.016, 0.08), TM.gloss());
    base.position.set(x, y + 0.004, z); base.rotation.z = 0.42; root.add(base);
    const lens = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), null);
    lens.scale.set(0.85, 0.42, 1.1); lens.position.set(x + 0.003, y + 0.011, z); lens.rotation.z = 0.42;
    root.add(lens); out.lamps.roof.push(lens);
  }

  // -------------------------------------------------------- cab back + window
  const bwHalf = 0.945, bwTop = ghZ(D.roofRailY) - 0.035;
  const bw = slab(shapeFrom([[-bwHalf, D.bedBotY], [bwHalf, D.bedBotY], [bwHalf, beltAt(D.cabBackX)], [bwTop, D.roofRailY - 0.012], [-bwTop, D.roofRailY - 0.012], [-bwHalf, beltAt(D.cabBackX)]]), 0.04, 0.012, paint);   // tucked behind the quarters' corner wrap and under the roof
  bw.name = 'cabBackWall';
  bw.userData.xOff = 0.004;
  bw.rotation.y = -Math.PI / 2; bw.position.x = D.cabBackX + 0.004;   // 4 mm inside the quarters' corner flanges
  root.add(bw);
  const rw = new THREE.Group(); rw.position.set(D.cabBackX - 0.003, 1.7, 0); root.add(rw);
  const rframe = new THREE.Mesh(new THREE.ShapeGeometry(roundedRectShape(1.3, 0.42, 0.05)), TM.gloss());
  rframe.rotation.y = -Math.PI / 2; rw.add(rframe);
  out.rearPanes = [];
  for (const [zc, w] of [[-0.44, 0.39], [0, 0.42], [0.44, 0.39]]) {
    const pane = new THREE.Mesh(new THREE.ShapeGeometry(roundedRectShape(w, 0.34, 0.03)), TM.glassTint());
    pane.rotation.y = -Math.PI / 2; pane.position.set(-0.004, 0, zc); rw.add(pane);
    out.rearPanes.push(pane);
  }
  out.rearWindow = rw;

  // ----------------------------------------------------------- tow mirrors
  for (const key of ['fl', 'fr']) {
    const d = out.doors[key];
    const mount = new THREE.Group(); // on the door's front-upper corner (sail)
    mount.position.set(-0.034, 1.47, ghZ(1.47) - W + 0.004);   // on the door's black sail (front of the glass)
    d.door.add(mount);
    const sail = new THREE.Mesh(roundedBoxGeo(0.05, 0.12, 0.03, 0.01), TM.gloss());   // mirror foot
    sail.name = 'mirrorFoot'; sail.position.set(0, -0.005, 0.012); mount.add(sail);
    const fold = new THREE.Group(); mount.add(fold);
    for (const y of [0.04, -0.05]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.032, 0.25), TM.gloss());
      arm.position.set(-0.012, y, 0.14); fold.add(arm);
    }
    const tele = new THREE.Group(); fold.add(tele);
    const head = new THREE.Group(); head.position.set(-0.035, 0.02, 0.33); tele.add(head);
    const housing = new THREE.Mesh(roundedBoxGeo(0.12, 0.34, 0.235, 0.03), TM.gloss());
    housing.castShadow = true; head.add(housing);
    const mirrorMat = new THREE.MeshStandardMaterial({ color: 0xe8eef2, metalness: 1, roughness: 0.02 });
    head.rotation.y = key === 'fl' ? -0.24 : -0.30;                        // toed in at the driver's eye
    const glassUp = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.2), mirrorMat.clone());
    glassUp.material.name = 'mirror'; glassUp.material.userData.unique = true; glassUp.name = 'towMirrorGlass'; glassUp.userData.noMerge = true;   // core/mirrors.js makes it a real reflector
    glassUp.rotation.y = -Math.PI / 2; glassUp.position.set(-0.0712, 0.058, 0); head.add(glassUp);
    const glassLo = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.095), mirrorMat);
    glassLo.rotation.y = -Math.PI / 2; glassLo.position.set(-0.0715, -0.1, 0); glassLo.rotation.x = 0.06; head.add(glassLo);
    const turn = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.024, 0.19), null);
    turn.position.set(0.062, 0.125, 0); head.add(turn);
    const marker = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.03), null);
    marker.position.set(0.012, 0.172, 0.06); head.add(marker);
    const puddle = new THREE.Mesh(new THREE.CircleGeometry(0.018, 16), null);
    puddle.rotation.x = Math.PI / 2; puddle.position.set(0, -0.175, 0.02); head.add(puddle);
    out.mirrors[key] = { mount, fold, tele, head, turn, marker, puddle, side: d.side };
  }
  return out;
}

export function roundedBoxGeo(w, h, d, r) {
  const shape = roundedRectShape(w, h, r);
  let g = new THREE.ExtrudeGeometry(shape, { depth: d - 2 * r * 0.6, bevelEnabled: true, bevelThickness: r * 0.6, bevelSize: r * 0.3, bevelSegments: 3 });
  g.translate(0, 0, -(d - 2 * r * 0.6) / 2);
  g.deleteAttribute('normal'); g.deleteAttribute('uv');
  g = mergeVertices(g, 1e-5);
  g.computeVertexNormals();
  return g;
}

/** Keep each door glass's clipping plane on its (moving, sloped) beltline. Call per frame. */
export function updateGlassClips(cab) {
  const p0 = new THREE.Vector3(), p1 = new THREE.Vector3(), up = new THREE.Vector3(), n = new THREE.Vector3(), nz = new THREE.Vector3();
  for (const { upper, clip, line } of cab.glassClips) {
    upper.updateWorldMatrix(true, false);
    p0.set(line[0][0], line[0][1], 0).applyMatrix4(upper.matrixWorld);
    p1.set(line[1][0], line[1][1], 0).applyMatrix4(upper.matrixWorld);
    nz.set(0, 0, 1).transformDirection(upper.matrixWorld);            // glass plane normal
    up.set(0, 1, 0).transformDirection(upper.matrixWorld);
    n.subVectors(p1, p0).cross(nz).normalize();                          // in-plane, perpendicular to the belt
    if (n.dot(up) < 0) n.negate();                                       // keep the side above the belt
    clip.setFromNormalAndCoplanarPoint(n, p0);
  }
}
