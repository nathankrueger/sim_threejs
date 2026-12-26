// The cab's rear wall from inside: trim over the sheet metal, drawn in round the rear window by a soft lip that ends on the glass's black border, whose two bars stand between the panes. The glass itself and its
// slider belong to body-cab.js: they are looked through from here, at the camper's front wall a hand's breadth behind. Not in any photo of the owner, so inferred: the lip's section and the plain wall below.
import * as THREE from 'three';
import { D, backX, ghZ } from './dims.js';
import { DM, skin } from './dash-kit.js';
import { fillet, lerp } from './sculpt.js';

const WIN = { y0: 1.4950, y1: 1.8790, in: 0.0480 };             // opening of the trim: heights, and how far it stays inside the wall's own edge

export function buildRearWall(g, cab, floorY) {
  const half = (y) => Math.min(0.90, ghZ(y) - 0.045), top = D.roofRailY - 0.012, wall = new THREE.MeshStandardMaterial({ color: 0x2b2a29, roughness: 0.9, side: THREE.DoubleSide }), faceX = (y) => backX(y) + 0.030;      // leans and narrows with the cab
  const put = (rows, m, name) => { const o = new THREE.Mesh(skin(rows, [1, 0, 0]), m); o.name = name; o.receiveShadow = true; g.add(o); return o; };
  // rings from the opening out to the wall's edge; `w`: a point's place on the way, lift: how far the lip stands into the cab there
  const w0 = half(WIN.y0) - WIN.in, w1 = half(WIN.y1) - WIN.in, open = fillet([[-w0, WIN.y0], [w0, WIN.y0], [w1, WIN.y1], [-w1, WIN.y1]], 0.045, 7), low = WIN.y0 - 0.060, yc = (WIN.y0 + WIN.y1) / 2;
  const loop = []; open.forEach((p, i) => { const q = open[(i + 1) % open.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / 0.045)); for (let k = 0; k < n; k++) loop.push([lerp(p[0], q[0], k / n), lerp(p[1], q[1], k / n)]); }); loop.push(loop[0]);
  /** the point of the wall's edge that lies outward of p */
  const rim = ([z, y]) => { let a = 1, b = 4; const out = (k) => { const Z = z * k, Y = yc + (y - yc) * k; return Math.abs(Z) > half(Math.min(top, Math.max(low, Y))) || Y > top || Y < low; }; if (out(1.0001)) return [z, y]; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (out(m)) b = m; else a = m; } return [z * a, yc + (y - yc) * a]; };
  const steps = [[1, 0], [0.55, 0], [0.24, 0], [0.12, 0.002], [0.055, 0.0050], [0.025, 0.0056], [0.008, 0.0040], [0, 0]];
  put(loop.map((p) => { const e = rim(p), l = Math.hypot(e[0] - p[0], e[1] - p[1]); return [...steps.map(([k, h]) => { const q = Math.min(1, k * 0.36 / Math.max(l, 0.02)), t = k === 1 ? 1 : q, z = lerp(p[0], e[0], t), y = lerp(p[1], e[1], t); return [faceX(y) + h, y, z]; }), [backX(p[1]) + 0.0045, p[1] - 0.0010 * Math.sign(p[1] - yc), p[0]]]; }), wall, 'cabBackTrim');
  put([floorY, 0.95, 1.15, 1.30, 1.40, low].map((y) => [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((k) => [faceX(y), y, k * half(y)])), wall, 'cabBackTrim');
  // the black border as seen from inside, its bars between the panes included
  const border = cab.rearBorder.geometry.clone(), ix = border.index.array; for (let i = 0; i < ix.length; i += 3) [ix[i + 1], ix[i + 2]] = [ix[i + 2], ix[i + 1]]; const n = border.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, 0, -1);
  const b = new THREE.Mesh(border, DM.seam()); b.name = 'rearBorderInside'; b.rotation.copy(cab.rearBorder.rotation); b.position.x = 0.0010; cab.rearWindow.add(b);
}
