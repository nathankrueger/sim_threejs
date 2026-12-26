// The drop-in stainless sink of photo 3097: a rim with a faucet ledge at the back, sloped walls with
// big rounded corners, coved into a brushed floor, and a basket strainer in the middle.
import * as THREE from 'three';

const TAU = Math.PI * 2;

/** N+1 matching points around a rounded rectangle, starting mid-side, so rings of different size line up. */
export function ring(cx, cz, hx, hz, r, nSide = 8, nCorner = 10) {
  const out = [], corner = [[1, 1, 0], [-1, 1, 1], [-1, -1, 2], [1, -1, 3]];
  const side = (a, b) => { for (let i = 0; i < nSide; i++) { const t = i / nSide; out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } };
  const P = (k, end) => { const [sx, sz, q] = corner[k], a = (q + (end ? 1 : 0)) * Math.PI / 2; return [cx + sx * (hx - r) + Math.cos(a) * r, cz + sz * (hz - r) + Math.sin(a) * r]; };
  for (let k = 0; k < 4; k++) {
    const [sx, sz, q] = corner[k];
    side(P((k + 3) % 4, true), P(k, false));
    for (let i = 0; i < nCorner; i++) { const a = (q + i / nCorner) * Math.PI / 2; out.push([cx + sx * (hx - r) + Math.cos(a) * r, cz + sz * (hz - r) + Math.sin(a) * r]); }
  }
  out.push(out[0].slice());
  return out;
}

/** Bowl surface: x0..x1, z0..z1 is the opening at height yTop. Returns { walls, floor } geometries. */
export function bowlGeometry({ x0, x1, z0, z1, yTop, depth, drain, drainR = 0.0565, r = 0.055, cove = 0.036, slope = 0.013 }) {
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2, hz = (z1 - z0) / 2;
  const prof = [[-0.0090, 0.0002], [-0.0080, 0.0006], [-0.0030, 0.0006], [-0.0010, 0.0004], [0.0008, -0.0004], [0.0030, -0.0022], [0.0046, -0.0048], [0.0052, -0.009]];      // its edge lies on the rim, a fifth of a millimetre over it: with the two only meeting, light and dark dots stood along the joint
  const yCove = -(depth - cove);
  for (let i = 1; i <= 8; i++) prof.push([0.0052 + slope * i / 8, -0.009 + (yCove + 0.009) * i / 8]);
  for (let i = 1; i <= 9; i++) { const a = i / 9 * Math.PI / 2; prof.push([0.0052 + slope + cove * (1 - Math.cos(a)), yCove - cove * Math.sin(a)]); }
  const rows = prof.map(([d, y]) => ring(cx, cz, hx - d, hz - d, r - d * 0.25).map(([x, z]) => [x, yTop + y, z]));
  const nWall = rows.length, edge = rows[nWall - 1], fall = 0.0035;      // the floor drains toward the strainer
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    rows.push(edge.map(([x, y, z]) => { const a = Math.atan2(z - drain[1], x - drain[0]), tx = drain[0] + Math.cos(a) * drainR, tz = drain[1] + Math.sin(a) * drainR; return [x + (tx - x) * t, y - fall * t, z + (tz - z) * t]; }));
  }
  const run = [0]; for (let i = 1; i < prof.length; i++) run.push(run[i - 1] + Math.hypot(prof[i][0] - prof[i - 1][0], prof[i][1] - prof[i - 1][1]));   // length down the wall: brushed lines run around the bowl
  const n = rows[0].length, build = (from, to, uvOf) => {
    const pos = [], uv = [], idx = [];
    for (let j = from; j < to; j++) { let s = 0; for (let i = 0; i < n; i++) { const p = rows[j][i]; if (i) s += Math.hypot(p[0] - rows[j][i - 1][0], p[2] - rows[j][i - 1][2]); pos.push(...p); uv.push(...uvOf(p, s, j)); } }
    for (let j = 0; j < to - from - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i, b = a + 1, c = a + n, d = c + 1; idx.push(a, c, b, b, c, d); }   // faces up and in
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    g.computeVertexNormals();
    const N = g.attributes.normal, v = new THREE.Vector3();
    for (let j = 0; j < to - from; j++) { const a = j * n, b = a + n - 1; v.set(N.getX(a) + N.getX(b), N.getY(a) + N.getY(b), N.getZ(a) + N.getZ(b)).normalize(); N.setXYZ(a, v.x, v.y, v.z); N.setXYZ(b, v.x, v.y, v.z); }
    return g;
  };
  const walls = build(0, nWall, (p, s, j) => [s * 2.2, run[j] * 2.2]), floor = build(nWall, rows.length, (p) => [p[0] * 2.2, p[2] * 2.2]);
  for (let i = 0; i < 3 * n; i++) walls.attributes.normal.setXYZ(i, 0, 1, 0);      // on the rim it is as flat as the rim: no line shows where it begins
  // the cove ends flat, exactly where the floor begins: one shared normal, no visible crease
  for (const [g, row] of [[walls, nWall - 1], [floor, 0]]) for (let i = 0; i < n; i++) g.attributes.normal.setXYZ(row * n + i, 0, 1, 0);
  return { walls, floor, floorY: yTop - depth, drainY: yTop - depth - fall };
}

/** Basket strainer: polished flange, tapered cup, six-slot plate with a hub over a dark pipe. */
export function strainer({ steel, dark, y }) {
  const g = new THREE.Group(); g.name = 'strainer';
  const cup = new THREE.LatheGeometry([[0.0575, -0.0004], [0.0572, 0.0008], [0.0555, 0.0015], [0.0500, 0.0014], [0.0462, 0.0006], [0.0444, -0.0010], [0.0434, -0.0045], [0.0425, -0.0150], [0.0405, -0.0270], [0.0370, -0.0330], [0.0310, -0.0358], [0.0215, -0.0366]].map(([r, h]) => new THREE.Vector2(r, h)), 48);
  g.add(new THREE.Mesh(cup, steel));
  const plate = new THREE.Shape().absarc(0, 0, 0.0218, 0, TAU, false);
  for (let k = 0; k < 6; k++) {
    const a0 = (k + 0.14) / 6 * TAU, a1 = (k + 0.86) / 6 * TAU, p = new THREE.Path();
    p.moveTo(Math.cos(a0) * 0.0195, Math.sin(a0) * 0.0195); p.absarc(0, 0, 0.0195, a0, a1, false);
    p.lineTo(Math.cos(a1 - 0.12) * 0.0088, Math.sin(a1 - 0.12) * 0.0088); p.absarc(0, 0, 0.0088, a1 - 0.12, a0 + 0.12, true); p.closePath();
    plate.holes.push(p);
  }
  const pg = new THREE.ExtrudeGeometry(plate, { depth: 0.0012, bevelEnabled: false, curveSegments: 10 }); pg.rotateX(-Math.PI / 2); pg.translate(0, -0.0372, 0);
  g.add(new THREE.Mesh(pg, steel));
  const hub = new THREE.Mesh(new THREE.TorusGeometry(0.0046, 0.0014, 8, 24), steel); hub.rotation.x = Math.PI / 2; hub.position.y = -0.0355; g.add(hub);
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.0212, 0.0212, 0.03, 24, 1, true), dark); pipe.position.y = -0.0525; g.add(pipe);
  const bottom = new THREE.Mesh(new THREE.CircleGeometry(0.0212, 24), dark); bottom.rotation.x = -Math.PI / 2; bottom.position.y = -0.067; g.add(bottom);
  // the underside, seen with the cabinet doors open
  const shell = new THREE.Mesh(new THREE.LatheGeometry([[0.0208, -0.0676], [0.0235, -0.068], [0.0235, -0.0395], [0.040, -0.037], [0.0455, -0.030], [0.0475, -0.006], [0.056, -0.006], [0.056, -0.0032]].map(([r, h]) => new THREE.Vector2(r, h)), 32), dark); g.add(shell);
  g.position.y = y;
  g.traverse((m) => { if (m.isMesh) m.receiveShadow = true; });
  return g;
}
