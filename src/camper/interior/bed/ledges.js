// The ledges under the side windows with two lift lids each (3079, 3083, 3088, 3089).
import * as THREE from 'three';
import { matTiled } from '../../../core/materials.js';
import { boxProjectUV } from '../../../core/geom.js';
import { toCreasedNormals } from '../../../core/geomfast.js';
import { K, lmat, liftDoor, slab, solid, boxGeo, mergeAt } from '../kit.js';
import { vnoise } from '../soft.js';
import { NX0, P, zW, CLOSET_X, CUBBY_X, CUBBY_TOP, LEDGE_TOP, LEDGE_Z, mTop, ledgeOak, place } from './common.js';

// One board of the darker oak (measured in 3083: 0.46 of the lids' light, the same brown) from the cabinet at the foot of the bed to the nose, two openings in it, each edged with a strip of the same wood 8 mm wide and 34 mm deep. The two
// light oak lids lie ON the board with their whole thickness, larger than the openings (user: no lid in this camper is recessed), and are exactly the same size. All
// places from the four photos' cameras, which agree to 1 cm: lids 44.5 x 27 cm, 5 cm apart, 2 cm behind the board's front edge, 7.5 cm off the wall.
// Two nickel cup hinges at the wall edge: open, a lid stands on the board behind its opening and leans a little to the wall. Rear and front one open equally far (user);
// 95 degrees is where the front one's handle comes to the wall. In 3083 the rear one leans back to about 105, into the window's niche, where the front one has the wall behind it.
export function buildLedges(ctx) {
  const { app, root } = ctx, wp = matTiled('wallpaper', 1, 1);
  const nsTop = LEDGE_TOP, zLedge = LEDGE_Z, LW = 0.445, lids = [2.067, 2.564].map((x) => [x, x + LW]);
  const LZ = [0.834, 1.104], HZ = [LZ[0] + 0.030, LZ[1] - 0.0165], holes = lids.map(([a, b]) => [a + 0.016, b - 0.028]), rim = 0.008;      // |z| of the lids and of the clear openings
  const joint = (a, b, tile = 0.6) => { slab(root, [Math.min(a[0], b[0]), a[1], Math.min(a[2], b[2])], [Math.max(a[0], b[0]), b[1], Math.max(a[2], b[2])], lmat('jointBead'), { r: 0.002, cast: false, tile }).name = 'jointBead'; };      // tile 0.5: takes no board from the oak, so the wood of everything built later stays as it is (kit.js, cutBoard)
  for (const side of [-1, 1]) {
    const nsX = [side < 0 ? CLOSET_X : CUBBY_X, NX0 - 0.057];      // the ledge runs tight against the cabinet at the foot of the bed (3083, 3088; user)
    const zi = side * zLedge, zwall = side * (zW - 0.003), lo = (a, b) => [Math.min(a, b), Math.max(a, b)], at = (x0, y0, z0, x1, y1, z1) => { const [p, q] = lo(side * z0, side * z1); return [[x0, y0, p], [x1, y1, q]]; };
    { // the board, its edges a little rounded: light catches the front one (3079, 3083). That edge runs on down to the bed base as the ledge's face, in one piece: a joint drew as a dashed line
      const e = 0.003, V = (x, z) => new THREE.Vector2(x, -side * z), sh = new THREE.Shape([V(nsX[0] - 0.001, zLedge + e), V(nsX[1], zLedge + e), V(nsX[1], zW - 0.004), V(nsX[0] - 0.001, zW - 0.004)]);
      for (const [a, b] of holes) sh.holes.push(new THREE.Path([V(a - rim, HZ[0] - rim), V(a - rim, HZ[1] + rim), V(b + rim, HZ[1] + rim), V(b + rim, HZ[0] - rim)]));
      const raw = new THREE.ExtrudeGeometry(sh, { depth: 0.0198 - 2 * e, bevelEnabled: true, bevelThickness: e, bevelSize: e, bevelSegments: 3 }).rotateX(-Math.PI / 2).translate(0, nsTop - 0.0198 + e, 0), q = raw.attributes.position, keep = [];
      for (let i = 0; i < q.count; i += 3) { const v = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(q, i + k)), low = v.map((p) => p.y < nsTop - 0.0198 + e + 1e-5 && Math.abs(p.z) < zLedge + e + 1e-5); if (v.every((p) => p.y < nsTop - 0.0197) || low.every(Boolean)) continue; v.forEach((p, k) => { if (low[k]) p.set(p.x, P, side * zLedge); keep.push(p.x, p.y, p.z); }); }      // without its underside, which nobody sees
      const g = toCreasedNormals(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(keep, 3)), 0.7);
      const uv = boxProjectUV(g, 0.6, { offset: [-nsX[0], 0.1 - P, side < 0 ? 1.352 : -0.64] }).attributes.uv, fit = 1.19 / (nsX[1] - nsX[0] + 0.01); for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * fit);      // from the wide panels of the oak picture, fitted to its length (kit.js, cutBoard)
      place(root, g, ledgeOak(), 'ledgeTop'); }
    for (const [a, b] of holes) for (const [q, grain] of [[at(a - rim, 0, HZ[0] - rim, b + rim, 0, HZ[0]), 'x'], [at(a - rim, 0, HZ[1], b + rim, 0, HZ[1] + rim), 'x'], [at(a - rim, 0, HZ[0], a, 0, HZ[1]), 'z'], [at(b, 0, HZ[0], b + rim, 0, HZ[1]), 'z']]) { q[0][1] = nsTop - 0.034; q[1][1] = nsTop; slab(root, ...q, ledgeOak(), { grain, cast: false }).name = 'ledgeRim'; }
    // pale beads in the joints. Three meet in the corner at the foot of the bed: ledge and cabinet, ledge and wall, cabinet and wall (3079, 3083 on the passenger side)
    { const h = 0.0065, x = nsX[0], w = side * (zW + 0.002), c = side * (zW - h); joint([x, nsTop, zi], [x + h, nsTop + h, c]); joint([x, nsTop, c], [nsX[1], nsTop + h, w]); joint([x, nsTop + h, c], [x + h, side < 0 ? K.ceil(x, zW) : CUBBY_TOP, w]);
      const e = nsX[1]; joint([e - h, nsTop, zi], [e, nsTop + h, c], 0.5); joint([e - h, mTop - 0.02, zi - side * h], [e, nsTop + h, zi], 0.5); }      // and along the wood at the foot of the nose, round the ledge's corner and down (3083)
    { // one open space under both lids, no partition (user, 2026-12-23), papered. It runs on under the board to the side wall (3083: 9 cm past the opening) and, inferred, to the ledge's face; on its floor
      // a joint in the paper, 7 cm from the wall (3083). Seen from above only: the wood between the lids is only a top
      const t = 0.01, x0 = holes[0][0], x1 = holes[1][1], yb = P + t, yt = nsTop - 0.0200, w = x1 - x0, [z0, z1] = lo(side * (zLedge + 0.012), side * (zW - 0.006)), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, d = z1 - z0, B = (a, h, c) => boxGeo(a, h, c, { tile: 0.9 });
      const m = new THREE.Mesh(mergeAt([[B(w + 2 * t, t, d + 0.004), [cx, P + t / 2, cz]], ...[x0 - t / 2, x1 + t / 2].map((x) => [B(t, yt - yb, d), [x, (yb + yt) / 2, cz]]), ...[z0 - 0.001, z1 + 0.001].map((z) => [B(w, yt - yb, 0.002), [cx, (yb + yt) / 2, z]])]), wp); m.name = 'ledgeCavity'; m.receiveShadow = true; root.add(m);
      const seam = new THREE.Mesh(new THREE.PlaneGeometry(w, 0.0016).rotateX(-Math.PI / 2), lmat('blackMatte')); seam.name = 'ledgeSeam'; seam.position.set(cx, yb + 0.0004, side * 1.107); seam.receiveShadow = true; root.add(seam);
    }
    const holder = new THREE.Group(); holder.userData.static = true; holder.position.set(0, nsTop, side * LZ[1]); root.add(holder);            // hinge line: the lids' wall edge on the board
    holder.rotation.set(-Math.PI / 2, 0, side > 0 ? Math.PI : 0);   // local y: hinge → bed is -y, local z up; local x = world x (driver) / -world x (passenger)
    lids.forEach(([a, b], i) => {
      const lid = liftDoor({ run: holder, x0: side > 0 ? -b : a, x1: side > 0 ? -a : b, y0: LZ[0] - LZ[1], y1: 0, t: 0.02, over: LZ[1] - HZ[1], drop: 0.009, hingeDeep: 0.016, strut: false, id: `bed.ledge${side > 0 ? 'R' : 'L'}${i + 1}`, label: `Cabover ledge lid (${side > 0 ? 'passenger' : 'driver'} ${i ? 'front' : 'rear'})`, group: 'Bed', maxAngle: THREE.MathUtils.degToRad(95), pull: { len: 0.140, fromBottom: 0.023 } });      // handle 15.6 cm over its feet, 2.3 cm behind the lid's edge (3079, 3088)
      solid(app, ...at(a, P, zLedge, b, nsTop + 0.022, zW - 0.003), { enabled: () => lid.act.value < 0.05 }); (ctx.ledgeLids ||= {})[side * (i + 1)] = lid;
    });
  }  coaster(root, [1.981, nsTop, 0.912]);
}

/** The owner's round coaster on the passenger's ledge beside the cubby (3079, 3080, 3083, 3087, 3088): 10 cm across, 4 mm thick, marbled in white, blue and plum with a dark edge. Its veins are painted after 3083, not copied. */
function coaster(root, [x, y, z]) {
  const N = 128, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N), d = im.data;
  const n = (a, b) => vnoise(a, b) * 0.58 + vnoise(a * 2.7 + 7, b * 2.7) * 0.30 + vnoise(a * 7.1, b * 7.1 + 3) * 0.12, step = (v, a, b) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, over = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
  const white = [222, 226, 234], sky = [140, 160, 200], blue = [54, 64, 134], plum = [58, 38, 66], pink = [118, 52, 108];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {      // veins that run aslant and wander: pale blue smoke, darker blue in it, streaks of plum, pink among them at one edge
    const u = i / N, v = j / N, a = (u * 0.85 + v * 0.5) * 3, b = (v * 0.85 - u * 0.5) * 3, w = vnoise(a * 1.3 + 1.7, b * 1.3) * 0.7 + vnoise(a * 3.5, b * 3.5) * 0.3 - 0.5, smoke = n(a * 1.5 + w * 2.2, b * 3.4 + w * 3 + 9), dark = n(a * 0.9 + w * 1.5 + 20, b * 2.9 + w * 3 + 4) + 0.16 * step(-v, -0.34, -0.05), r = Math.hypot(u - 0.5, v - 0.5) * N;
    let q = over(over(white, sky, step(smoke, 0.40, 0.62)), blue, step(smoke, 0.58, 0.74)); q = over(q, over(plum, pink, step(-v, -0.26, -0.12) * step(smoke, 0.44, 0.60)), step(dark, 0.60, 0.68)); q = over(q, plum, step(r, N / 2 - 2.5, N / 2 - 1)); d.set([...q, 255], (j * N + i) * 4);
  }
  g.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const face = new THREE.CylinderGeometry(0.0505, 0.0510, 0.0036, 40, 1), uv = face.attributes.uv, nr = face.attributes.normal; for (let i = 0; i < uv.count; i++) if (nr.getY(i) < 0.5) uv.setXY(i, 0.5, 0.001);      // the edge takes the picture's dark rim
  const m = place(root, face, new THREE.MeshStandardMaterial({ name: 'coaster', map: t, roughness: 0.32 }), 'coaster'); m.position.set(x, y + 0.0019, z); m.rotation.y = 0.5;
}
