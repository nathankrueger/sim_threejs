// Battery closet on the passenger side, rebuilt after 5662: a slim grey case with a moulded grip under a violet-blue lid, standing on a strip of plywood in the lower
// two thirds of the opening; over it the negative stud with its lugs, white cables in an arc to the front, a green loop and the bus studs on the rear wall. Positions
// in metres from the middle of the opening (x toward the front, y up, z out), read off the photo with its solved camera; the depths are judged by eye.
import * as THREE from 'three';
import { OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox } from '../../core/geom.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { sys } from '../../core/systems.js';
import { buildHatch } from './hatch.js';
import { labelPlane } from './util.js';
import { relight } from './hatch-light.js';
import { Kit, M, stand, turned, rod, slab, pipe, slack, wire } from './plumbing-parts.js';

const std = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const OUT = [0, 0, 1];

export function battery(app, group) {
  const s = OPENINGS.compartments.battery, w = s.x[1] - s.x[0], h = s.y[1] - s.y[0];
  const H = buildHatch(app, group, s, { id: 'battery', label: 'Battery closet', hinge: 'right', depth: 0.5, r: 0.062, back: 'stamped', bounce: 0.50, splitRubber: [0.0560, 0.0580], plate: [-0.080, 0.078], hingeLen: 0.64, latches: [{ x: -w / 2 + 0.046, y: 0.006 }], box: { x0: -0.137, x1: 0.137, y0: -0.192 },
    louvres: [{ x: 0, lip: h / 2 - 0.0489, w: 0.093, n: 3, p: 0.0289, hood: 0.0165 }, { x: 0, lip: -h / 2 + 0.0678, w: 0.093, n: 2, p: 0.0277, hood: 0.0165 }] });
  const b = new THREE.Group(), zf = -0.043, X0 = -0.0735, X1 = 0.1015, yb = -0.1705, yt = 0.0348, xm = (X0 + X1) / 2;
  const grey = std(0x888a88, 0.50), blue = std(0x33378c, 0.38), white = std(0xe4e2da, 0.42), yellow = std(0xe3c21c, 0.45), green = std(0x128065, 0.42), black = std(0x1b1c1e, 0.40), tinned = std(0xc4c6c6, 0.30, 0.6), copper = std(0xb27a52, 0.36, 0.6);
  const body = rbox(X1 - X0, yt - yb, 0.420, grey, { r: 0.003 }); body.position.set(xm, (yt + yb) / 2, zf - 0.210); b.add(body);
  { // grip: a raised hoop whose two legs run out to points
    const p = [[-0.0187, yt, 0.0052], [-0.0070, -0.0460, 0.0002], [-0.0017, 0.0194, 0.0042], [0.0265, 0.0194, 0.0042], [0.0338, -0.0460, 0.0002], [0.0435, yt, 0.0052]].map(([x, y, z]) => [x, y, zf + z + 0.0001]), g = [], tri = (a, c, d) => g.push(...a, ...c, ...d), low = (q) => [q[0], q[1], zf - 0.0002];
    const make = (m) => { const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(g.splice(0), 3)); G.computeVertexNormals(); const o = new THREE.Mesh(G, Object.assign(m, { side: THREE.DoubleSide })); o.castShadow = o.receiveShadow = true; b.add(o); }, [A, B, C, D, E, F] = p; tri(A, B, C); tri(A, C, D); tri(A, D, F); tri(D, E, F); make(std(0x959795, 0.50)); const wall = (a, c) => { tri(a, low(a), low(c)); tri(a, low(c), c); }; wall(A, B); wall(B, C); wall(C, D); wall(D, E); wall(E, F);
    make(std(0x5d5f5e, 0.55)); }
  const lid = rbox(X1 - X0 + 0.002, 0.0088, 0.422, blue, { r: 0.0018 }); lid.position.set(xm, yt + 0.0044, zf - 0.2095); b.add(lid);
  { const y = yt + 0.0086, s2 = new THREE.Shape([[-0.0150, 0], [-0.0065, 0.0176], [0.0880, 0.0176], [0.0965, 0]].map(([a, c]) => new THREE.Vector2(a, c))), g = new THREE.ExtrudeGeometry(s2, { depth: 0.34, bevelEnabled: false }), P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getZ(i) > 0.3 && P.getY(i) > 0.01) P.setZ(i, 0.332); g.computeVertexNormals(); const m = new THREE.Mesh(g.translate(0, y, zf - 0.360), blue); m.castShadow = m.receiveShadow = true; b.add(m); }      // raised field, set back from the front edge
  const k = new Kit();
  k.add(std(0xc9a469, 0.75), slab(0.1500, 0.0165, 0.0300, 0.0008, 0.0004), [0.0142, -0.1880, zf + 0.0020]); for (const y of [0.0045, 0.0100]) k.add(std(0x9a7440, 0.8), new THREE.BoxGeometry(0.1502, 0.0009, 0.0002), [0.0142, -0.1880 + y, zf + 0.0171]);      // plywood in front of the case, its plies
  // negative terminal: brass plate, copper lug of the thick taped cable, two crimped lugs on top, nut and stud
  const sx = -0.0360, sy = 0.0470, sz = -0.070;
  k.add(std(0xb0924a, 0.42, 0.6), slab(0.0260, 0.0016, 0.0200, 0.002, 0.0003), [sx + 0.002, yt + 0.0086, sz]); const lean = [0.10, 0.80, 0.60], up = (d) => new THREE.Vector3(sx, sy, sz).addScaledVector(new THREE.Vector3(...lean).normalize(), d);
  k.add(copper, turned([[0.0036, 0], [0.0098, 0], [0.0098, 0.0022], [0.0036, 0.0022]], 22), stand(up(0), lean)); k.add(tinned, turned([[0.0036, 0], [0.0088, 0], [0.0088, 0.0030], [0.0036, 0.0030]], 22), stand(up(0.0024), lean)); k.add(tinned, rod(0.0092, 0.0012, 20), stand(up(0.0056), lean)); k.add(tinned, rod(0.0066, 0.0052, 6), stand(up(0.0068), lean)); k.add(tinned, rod(0.0038, 0.0105, 14), stand(up(0.0068), lean));
  k.add(copper, pipe(slack([[sx - 0.004, sy + 0.001, sz], [sx - 0.014, sy + 0.003, sz], [sx - 0.020, sy + 0.004, sz - 0.002]], 6), 0.0052, 12)); k.add(black, pipe(slack([[sx - 0.012, sy + 0.003, sz], [sx - 0.030, sy + 0.009, sz - 0.006], [sx - 0.052, sy + 0.015, sz - 0.030], [sx - 0.074, sy + 0.022, sz - 0.090]], 22), 0.0068, 14));
  const cables = [[[sx + 0.004, sy + 0.006, sz + 0.001], [-0.0154, 0.0653, sz + 0.004], [0.0176, 0.0781, -0.074], [0.0529, 0.0761, -0.073], [0.0841, 0.0627, -0.071], [0.1140, 0.0300, -0.070], [0.1222, -0.0069, -0.072], [0.1130, -0.0500, -0.090], [0.1100, -0.0900, -0.150]], [[sx + 0.004, sy + 0.004, sz + 0.004], [-0.0143, 0.0560, sz + 0.010], [0.0130, 0.0667, -0.062], [0.0413, 0.0692, -0.060], [0.0770, 0.0626, -0.060], [0.1080, 0.0419, -0.060], [0.1190, 0.0179, -0.062], [0.1230, -0.0273, -0.070], [0.1130, -0.0650, -0.120]]];
  cables.forEach((c, i) => { const C = slack(c, 60); k.add(white, pipe(C, 0.0030, 9)); const a = C[5], d = C[9].clone().sub(C[3]).normalize(); k.add(tinned, slab(0.0100, 0.0016, 0.0220, 0.003, 0.0003), stand([sx + 0.003, sy + 0.006 - i * 0.003, sz + 0.001 + i * 0.002], lean, 1.1 - i * 0.35)); k.add(yellow, turned([[0.0040, 0], [0.0052, 0.0004], [0.0052, 0.0065], [0.0046, 0.0075], [0.0052, 0.0085], [0.0052, 0.0135], [0.0036, 0.0140]], 14), stand(a.clone().addScaledVector(d, -0.004), d)); });
  // green loop and the grey block with zinc and copper studs on the rear wall, whose wires go on into the dark
  k.add(green, pipe(slack([[-0.1340, 0.0900, -0.135], [-0.1290, 0.1081, -0.135], [-0.1093, 0.1456, -0.130], [-0.0803, 0.1610, -0.130], [-0.0611, 0.1560, -0.132], [-0.0508, 0.1249, -0.136], [-0.0544, 0.0978, -0.140], [-0.0665, 0.0810, -0.142], [-0.0900, 0.0780, -0.142], [-0.1096, 0.0900, -0.145], [-0.1087, 0.1083, -0.160]], 70), 0.0044, 10)); k.add(green, pipe(slack([[-0.1340, 0.0300, -0.140], [-0.1322, 0.0136, -0.140], [-0.1239, 0.0016, -0.142], [-0.1064, 0.0120, -0.160], [-0.1000, 0.0400, -0.190]], 24), 0.0044, 10));
  k.add(std(0x9da0a0, 0.55), new THREE.BoxGeometry(0.0140, 0.0420, 0.1050), new THREE.Matrix4().makeTranslation(-0.1210, 0.1210, -0.205).multiply(new THREE.Matrix4().makeRotationZ(0.35)));
  [[0.1330, -0.170, tinned], [0.1160, -0.182, copper], [0.1255, -0.214, tinned], [0.1085, -0.228, copper]].forEach(([y, z, m]) => { const d = [0.90, -0.28, 0.35], at = new THREE.Vector3(-0.1140, y, z); k.add(m === copper ? tinned : m, rod(0.0062, 0.0050, 6), stand(at, d)); k.add(m, rod(0.0030, 0.0250, 12), stand(at, d)); });
  for (const [y, z] of [[0.1150, -0.246], [0.1040, -0.238], [0.0980, -0.252]]) k.add(yellow, rod(0.0050, 0.0130, 12), stand([-0.0850, y, z], [0.5, -0.6, 0.3]));
  k.add(std(0x4b1c63, 0.45), rod(0.0052, 0.0140, 12), stand([-0.0980, 0.1060, -0.172], [0.1, -1, 0.1])); wire(k, black, [[-0.0980, 0.0920, -0.170], [-0.0994, 0.0638, -0.165], [-0.1228, 0.0197, -0.160], [-0.1310, -0.0264, -0.165], [-0.1280, -0.0900, -0.200]], 0.0046, 30);
  for (const c of [[[-0.0780, 0.1010, -0.250], [-0.0700, 0.0840, -0.235], [-0.0480, 0.0720, -0.215], [-0.0150, 0.0660, -0.170]], [[-0.0700, 0.1000, -0.255], [-0.0550, 0.0830, -0.245], [-0.0200, 0.0770, -0.235], [0.0400, 0.0820, -0.250], [0.0700, 0.0850, -0.300]]]) wire(k, white, c, 0.0030, 26);
  k.add(black, pipe(slack([[-0.0300, 0.0600, -0.200], [0.0300, 0.0830, -0.215], [0.0800, 0.0860, -0.245], [0.1300, 0.0800, -0.330]], 24), 0.0060, 10));
  k.add(std(0x101113, 0.85), pipe(slack([[-0.1130, -0.0750, -0.110], [-0.1080, -0.1050, -0.085], [-0.1000, -0.1400, -0.075], [-0.0880, -0.1880, -0.075]], 16), 0.0130, 8), new THREE.Matrix4().makeScale(1, 1, 0.35).setPosition(0, 0, -0.055));      // woven strap hanging beside the case
  k.build(b, 'batteryParts');
  const flag = (t, x, y, z, rz, W) => { const o = labelPlane(W, 0.0115, (g, X, Y) => { g.fillStyle = '#f0efea'; g.fillRect(0, 0, X, Y); g.fillStyle = '#c21d24'; g.font = `600 ${Y * 0.80}px Arial, sans-serif`; g.textAlign = 'center'; g.fillText(t, X / 2, Y * 0.80, X * 0.92); }, { pxPerM: 6000 }); o.material.side = THREE.DoubleSide; o.position.set(x, y, z); o.rotation.set(0.05, 0.25, rz); b.add(o); };
  flag('RY NEG', 0.0345, 0.0600, -0.0565, -1.42, 0.0240); flag('NEG', 0.0165, 0.0690, -0.0690, -0.95, 0.0190); flag('E.J. NEG', -0.0960, 0.0850, -0.1280, 0.60, 0.0190);
  H.tub.add(relight(b));
  registerInteractable([body, lid], {
    id: 'battery.lifepo4', label: 'LiFePO4 house battery', group: 'Power',
    action: () => flash(`House battery ${Math.round(sys.battery.soc * 100)}% · ${sys.battery.volts.toFixed(2)} V · ${sys.battery.amps >= 0 ? 'charging' : 'discharging'} ${Math.abs(sys.battery.amps).toFixed(1)} A`),
    state: () => `${Math.round(sys.battery.soc * 100)}% · ${sys.battery.volts.toFixed(1)} V`, verb: () => 'Check',
  });
  return H;
}
