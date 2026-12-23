// Door openings: what you see of the body with a door open (photos 5491, 7874): painted rocker rising
// to a black scuff plate at floor height, painted posts ahead of, between and behind the doors, black
// lower trims inside them, and the rubber seal running round each opening. Built right-hand side,
// mirrored for the left.
import * as THREE from 'three';
import { D, beltAt } from './dims.js';
import { TM } from './mats.js';
import { rbox } from '../core/geom.js';
import { PM } from './doorpanel.js';
import { bead, dense, fillet } from './sculpt.js';

/** Section [[z, y], ...] run along X from x0 to x1, normals facing out/up. */
function runX(sec, x0, x1, m, name) {
  const pos = [], idx = [], n = sec.length;
  const pts = []; sec.forEach((p, i) => { if (i) { const q = sec[i - 1], l = Math.hypot(p[0] - q[0], p[1] - q[1]), e = Math.min(0.002, l * 0.3) / l; pts.push([q[0] + (p[0] - q[0]) * e, q[1] + (p[1] - q[1]) * e], [p[0] + (q[0] - p[0]) * e, p[1] + (q[1] - p[1]) * e]); } else pts.push(p); if (i === n - 1) pts.push(p); });
  for (const x of [x0, x1]) for (const [z, y] of pts) pos.push(x, y, z);
  const N = pts.length; for (let j = 0; j < N - 1; j++) idx.push(j, N + j, j + 1, j + 1, N + j, N + j + 1);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; return o;
}

export function buildApertures(root) {
  const paint = TM.paint(), black = PM.upper(), floorY = D.rideHeight.cabFloor, y0 = D.doorBotY;
  const X0 = D.cabBackX + 0.045, X1 = D.fenderRearX + 0.02;
  const FX = D.frontDoor[1], BP = D.bPillarX, CX = D.rearDoor[0];
  for (const s of [1, -1]) {
    const g = new THREE.Group(); g.name = 'doorOpening_' + (s > 0 ? 'R' : 'L'); if (s < 0) g.scale.z = -1; root.add(g);
    const box = (xa, xb, ya, yb, za, zb, m, name, r = 0.01) => { const b = rbox(xb - xa, yb - ya, zb - za, m, { r }); b.position.set((xa + xb) / 2, (ya + yb) / 2, (za + zb) / 2); b.name = name; b.castShadow = b.receiveShadow = true; g.add(b); return b; };
    // sill: black scuff plate at floor height, painted step down to the rocker
    g.add(runX([[0.770, floorY + 0.0105], [0.790, floorY + 0.0165], [0.826, floorY + 0.0165], [0.836, floorY + 0.011], [0.8385, floorY - 0.004]], X0, X1, black, 'scuffPlate'));
    for (let i = 0; i < 4; i++) for (const [a, b] of [[CX + 0.09, BP - 0.12], [BP + 0.12, FX - 0.14]]) { const r = new THREE.Mesh(new THREE.BoxGeometry(b - a, 0.0050, 0.0032), PM.satin()); r.name = 'scuffRib'; r.position.set((a + b) / 2, floorY + 0.0152, 0.7955 + i * 0.0085); g.add(r); }
    g.add(runX([[0.8375, floorY], [0.8375, 0.700], [0.8400, 0.672], [0.8520, 0.652], [0.8820, 0.636], [0.9250, 0.618], [0.9360, 0.606], [0.9365, 0.575]], X0, X1, paint, 'sillPainted'));
    // posts: hinge post ahead of the front door, B-post between the doors, latch post behind the rear door
    const post = (xa, xb, yt, name) => { box(xa, xb, y0 + 0.02, yt, 0.872, 0.936, paint, name, 0.012); };
    post(FX - 0.092, FX + 0.055, 1.500, 'hingePost'); post(BP - 0.066, BP + 0.014, beltAt(BP) + 0.02, 'bPost'); post(X0 - 0.01, CX + 0.016, beltAt(CX) + 0.01, 'latchPost');
    box(BP - 0.060, BP + 0.010, floorY - 0.01, beltAt(BP) + 0.045, 0.846, 0.884, black, 'bPostTrim', 0.012);
    box(X0 - 0.02, CX + 0.010, floorY - 0.01, beltAt(CX) + 0.03, 0.846, 0.884, black, 'cPostTrim', 0.012);
    box(FX - 0.094, FX + 0.180, floorY - 0.02, 1.045, 0.836, 0.856, black, 'kickPanel', 0.008);
    // seal around each opening (up to the window line; the frame seal carries on behind the pillar trims)
    const seal = (xa, xb, ya, yb, zt) => { const p = fillet([[xa, ya], [xa, floorY + 0.016], [xb, floorY + 0.016], [xb, yb]], [0, 0.06, 0.06, 0], 8, false); const o = new THREE.Mesh(bead(dense(p, 0.15).map(([x, y]) => [x, y, -zt]), 0.0078, { seg: 7, per: 1.2 }), PM.pocket()); o.name = 'openingSeal'; g.add(o); };
    seal(BP + 0.020, FX - 0.098, beltAt(BP) + 0.01, 1.46, 0.8445); seal(CX + 0.024, BP - 0.074, beltAt(CX) - 0.005, beltAt(BP) + 0.01, 0.8445);
  }
}
