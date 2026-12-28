// The window toward the truck's cab, low in the front wall between bench and kitchen, with its two black curtains (3105, 3107, 2796): a glossy black moulded frame in steps, a red-brown
// track, the curtains tied back like bows. The pane itself belongs to the shell (exterior/windows.js).
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Actuator, ease } from '../../../core/anim.js';
import { registerInteractable } from '../../../core/interact.js';
import { playSfx } from '../../../core/audio.js';
import { K, lmat, slab, mergeAt } from '../kit.js';
import { vnoise } from '../soft.js';
import { OPENINGS } from '../../../layout.js';
import { WX, place, roundRect } from './common.js';

export function buildCabWindow({ root }) {
  const ct = OPENINGS.windows.cabThru, czc = (ct.z[0] + ct.z[1]) / 2, stepTop = K.stepTop, rodY = 2.0980;
  {
    const black = new THREE.MeshStandardMaterial({ name: 'cabWindowFrame', color: 0x101012, roughness: 0.30 }), oct = (o, r, low = 0) => roundRect(ct.z[0] - o, ct.z[1] + o, ct.y[0] - o + low, ct.y[1] + o, r).getPoints(10);
    const ring = (out, inn, d, bev) => { const sh = new THREE.Shape(out); sh.holes.push(new THREE.Path(inn)); const g = new THREE.ExtrudeGeometry(sh, { depth: d - bev, bevelEnabled: true, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 1, curveSegments: 10 }); g.rotateY(-Math.PI / 2); g.translate(WX, 0, 0); return [g]; };
    const q = new THREE.Shape(oct(0.013, 0.056)); q.holes.push(new THREE.Path(oct(0.0025, 0.0505))); const sleeve = new THREE.ExtrudeGeometry(q, { depth: K.xF - WX + 0.0040, bevelEnabled: false, curveSegments: 10 }).rotateY(-Math.PI / 2).translate(K.xF - 0.001, 0, 0);
    // from the outside in: a rounded lip on the wall, its slope, a plain chamfer, running out on the flat part (an upright edge or the steep foot of a rounded one drew a dashed line there). A slope must be less than half as wide as its ring, or the whole window closes, the flat part with the screws, a second, higher lip round the opening
    place(root, mergeAt([ring(oct(0.043, 0.075, 0.012), oct(0.0340, 0.068, 0.012), 0.0100, 0.0042), ring(oct(0.038, 0.071, 0.012), oct(0.006, 0.052), 0.0060, 0.0010), ring(oct(0.012, 0.056), oct(-0.002, 0.048), 0.0120, 0.0060), [sleeve]]), black, 'cabThruFrame');
    const at = []; for (const y of [ct.y[0] - 0.0170, ct.y[1] + 0.0205]) for (let i = 0; i < 4; i++) at.push([y, ct.z[0] + 0.030 + (ct.z[1] - ct.z[0] - 0.060) * i / 3]); for (const z of [ct.z[0] - 0.0205, ct.z[1] + 0.0205]) for (let i = 0; i < 3; i++) at.push([ct.y[0] + 0.045 + (ct.y[1] - ct.y[0] - 0.090) * i / 2, z]);
    const track = [-0.095, 0.1666, 0.400].map((z) => [rodY + 0.0005, z]), head = new THREE.CylinderGeometry(0.0031, 0.0037, 0.0018, 14).rotateZ(Math.PI / 2), big = new THREE.CylinderGeometry(0.0044, 0.0050, 0.0020, 16).rotateZ(Math.PI / 2);
    place(root, mergeAt([...at.map(([y, z]) => [head, [WX - 0.0076, y, z]]), ...track.map(([y, z]) => [big, [WX - 0.0100, y, z]])]), new THREE.MeshStandardMaterial({ name: 'cabScrews', color: 0x8b8b88, roughness: 0.5 }), 'cabThruScrews').castShadow = false;
    slab(root, [WX - 0.0090, rodY - 0.0110, -0.125], [WX + 0.0005, rodY + 0.0110, 0.425], new THREE.MeshStandardMaterial({ name: 'curtainTrack', color: 0x3e2a20, roughness: 0.45 }), { r: 0.0022, cast: false }).name = 'cabThruTrack';
    slab(root, [WX - 0.0065, stepTop - 0.0005, K.dinetteAisleZ + 0.004], [WX + 0.0005, stepTop + 0.0115, K.KB - 0.002], lmat('birch'), { grain: 'z', cast: false }).name = 'cabThruSill';      // a strip of raw wood along the foot of the wall
  }
  // the curtains: small gathers on white gliders in the track, drawn in by a flat band of their own cloth at half the window's height, wide again below it, the hem cut straight. A tan loop on the wall holds the band
  const curt = [-1, 1].map((s) => curtainPanel(root, { side: s, x: WX - 0.0370, yTop: rodY - 0.0080, yBot: stepTop + 0.0135, zMeet: czc - s * 0.010, tieY: s < 0 ? 1.888 : 1.893 }));
  const ties = [];
  { const band = (s) => { const g = new THREE.CylinderGeometry(1, 1, 0.038, 28, 2, true), P = g.attributes.position, y = s < 0 ? 1.888 : 1.893, z = s < 0 ? -0.1000 : 0.3930; for (let i = 0; i < P.count; i++) { const f = 1 + 0.025 * vnoise(P.getX(i) * 3 + 5 + s, P.getZ(i) * 3 + 5); P.setXYZ(i, P.getX(i) * 0.0185 * f, P.getY(i) - s * 0.0045 * P.getZ(i), P.getZ(i) * 0.0365 * f); } g.computeVertexNormals(); return [g, [WX - 0.0350, y, z]]; };
    const bm = new THREE.Mesh(mergeAt([band(-1), band(1)]), mat('curtainBlack')); bm.name = 'curtainTies'; bm.castShadow = bm.receiveShadow = true; root.add(bm); ties.push(bm);
    const loop = (s) => { const z = s < 0 ? -0.1385 : 0.4315, y = s < 0 ? 1.888 : 1.893; return [[new THREE.BoxGeometry(0.0350, 0.0400, 0.0014), [WX - 0.0175, y, z]], [new THREE.BoxGeometry(0.0014, 0.0400, 0.0110), [WX - 0.0007, y, z + s * 0.0055]]]; };
    const lm = new THREE.Mesh(mergeAt([...loop(-1), ...loop(1)]), new THREE.MeshStandardMaterial({ name: 'backWebbing', color: 0xb0a274, roughness: 0.85 })); lm.name = 'curtainLoops'; lm.receiveShadow = true; root.add(lm); }
  const cabAct = new Actuator({ duration: 1.0, ease: ease.inOutCubic, value: 0, apply: (t) => { curt.forEach((c) => c.pose(t)); for (const tie of ties) tie.visible = t < 0.05; }, onStart: () => playSfx('whoosh', curt[0].mesh, { zone: 'camper', volume: 0.2 }) });
  registerInteractable([...curt.map((c) => c.mesh), ...ties], { id: 'bed.cabThruCurtain', label: 'Cab-thru window curtains', group: 'Bed', action: () => cabAct.toggle(), state: () => (cabAct.target > 0.5 ? 'Closed' : 'Open (tied back)'), verb: () => (cabAct.target > 0.5 ? 'Tie back' : 'Close') });
  return cabAct;
}

/** One black curtain on its gliders. `side`: -1 the driver's. Open (t = 0) it is a bow: gathered at the track, drawn in at the tie, wide at the hem, whose outer corner hangs higher; closed it runs evenly to zMeet. */
function curtainPanel(root, { side, x, yTop, yBot, zMeet, tieY }) {
  const nu = 96, nv = 30, H = yTop - yBot, g = new THREE.PlaneGeometry(1, 1, nu, nv), mesh = new THREE.Mesh(g, mat('curtainBlack')), smooth = (a, b, q) => { const k = Math.min(1, Math.max(0, (q - a) / (b - a))); return k * k * (3 - 2 * k); };
  mesh.name = 'cabCurtain'; mesh.castShadow = mesh.receiveShadow = true; root.add(mesh);
  // the rail runs past the last glider on both sides: 2 cm toward the driver, 4 cm toward the kitchen, where one of its screws shows beside the cloth (3105, 3107; owner, 712)
  // the outer edge's place at the track, at the tie, at the hem, and how wide it is there (3105, 3107)
  const [zt, zk, zh] = side < 0 ? [-0.1110, -0.133, -0.170] : [0.3900, 0.427, 0.482], [wt, wk, wh] = [0.0820, 0.064, 0.138], vk = (yTop - tieY) / H, dir = -side, full = Math.abs(zMeet - zt), pos = g.attributes.position;
  // the gliders are all alike (owner, 721): the cloth comes to them, not they to the cloth. Each stands 9 mm out of the track, and the top of the curtain runs through their ends
  const TIP = K.bulkX - 0.0180, rider = [0.05, 0.35, 0.65, 0.95], tab = new THREE.BoxGeometry(0.0105, 0.0024, 0.0085).translate(TIP + 0.0042, 0, 0).toNonIndexed(), tn = tab.attributes.position.count, gl = new THREE.Mesh(mergeAt(rider.map(() => [tab, [0, 0, 0]])), lmat('jointBead')), gp = gl.geometry.attributes.position, base = gp.array.slice(); gl.name = 'curtainGliders'; gl.receiveShadow = true; gl.userData.noMerge = gl.userData.noWeld = true;      // (its corners are moved: weld.js would put others in their place, and the gliders stood still: owner, 783)
   root.add(gl);
  const mix = THREE.MathUtils.lerp;
  function pose(t) {
    const o = 1 - t, edge = (v) => mix(v < vk ? mix(zt, zk, smooth(0.02, vk - 0.02, v)) : mix(zk, zh, smooth(vk + 0.02, 1.0, v)), zt, t), wide = (v) => mix(v < vk ? mix(wt, wk, smooth(0.04, vk - 0.03, v)) : mix(wk, wh, smooth(vk + 0.02, 0.98, v)), full, t);
    const fold = (u, v, n) => Math.sin(u * Math.PI * 2 * 6 + 1.2 * n) * mix(0.0075, 0.0150, o) * (1 - smooth(0.05, 0.50, v) * 0.72 * o), rough = (u, v) => 0.0030 * (vnoise(u * 9 + 3, v * 6) - 0.5);
    const off = rider.map((u) => { const n = vnoise(u * 3.1 + side * 7 + 20, 0); return x + 0.010 + fold(u, 0, n) + rough(u, 0) - TIP; }), pull = (u) => { let k = 0; while (k < rider.length - 2 && u > rider[k + 1]) k++; return mix(off[k], off[k + 1], smooth(rider[k], rider[k + 1], u)); };      // how far the cloth would hang from each glider's end
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
      const u = i / nu, v = j / nv, pinch = o * Math.exp(-(((v - vk) / 0.10) ** 2)), low = smooth(vk, 1, v);
      const lift = o * low * (0.046 * smooth(0.36, 0, u) + 0.022 * smooth(0.78, 1, u)), y = yTop - v * H + lift;                       // u = 0: the outer edge
      const n = vnoise(u * 3.1 + side * 7 + 20, v * 1.6), fine = fold(u, v, n), broad = Math.sin(u * Math.PI * 2 * 2.5 + 2.2 * n + v * 1.4) * mix(0.0060, 0.0150, o);
      const d = (fine * (1 - 0.6 * low * o) + broad * smooth(0, 0.2, v)) * (1 - 0.62 * pinch) + rough(u, v), near = Math.exp(-((v / 0.09) ** 2)), X = x + 0.0060 * o * low + 0.010 * Math.exp(-((v / 0.05) ** 2)) + d - pull(u) * near, most = K.bulkX - 0.0125;      // it never goes into the track or the window's frame
      pos.setXYZ(j * (nu + 1) + i, X > most - 0.008 ? most - 0.008 * Math.exp(-(X - most + 0.008) / 0.008) : X, y, edge(v) + dir * u * wide(v));
    }
    pos.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
    rider.forEach((u, k) => { for (let i = k * tn; i < (k + 1) * tn; i++) gp.setXYZ(i, base[i * 3], base[i * 3 + 1] + yTop + 0.0015, base[i * 3 + 2] + zt + dir * u * wide(0)); }); gp.needsUpdate = true; gl.geometry.computeBoundingSphere(); gl.geometry.computeBoundingBox();      // from the cloth into the track
  }
  pose(0);
  return { mesh, pose };
}
