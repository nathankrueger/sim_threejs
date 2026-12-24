// Contour of the molded fiberglass body, measured from photos 5813, 5597, 5683,
// 1370, 5614 (docs/MEASURES.md). The clamshell seam is the widest line: the upper
// mold leans in above it (tumblehome), the lower mold draws in below it. The rear
// wall's outer zones stand ~2 cm proud of the door zone. The roof is a low gable in
// the middle, a step, then shoulders falling to the side edges. The lower front wall
// leans; its outermost strips sweep back from a soft crease (8450, 9458).
// Everything mounted on the shell asks these functions where the surface is.
import * as THREE from 'three';
import { CAMPER } from '../../layout.js';

const C = CAMPER;
const ss = THREE.MathUtils.smoothstep;

export const BODY = {
  seamHalf: 1.236,          // half width at the seam (molding brings it to 98")
  tumble: 0.038,            // upper mold lean-in per metre of height
  draft: 0.042,             // lower mold draft
  crown: 0.005,             // outward bow of the upper side panel
  rRear: 0.106, rNose: 0.105, rRoof: 0.088, rBottom: 0.05, rLow: 0.022, rFront: 0.028,   // edge radii
  roof: { edge: 1.10, side: 0.19, step: [0.64, 0.68], stepH: [0.040, 0.004], gable: 0.055 },   // above the side edge: shoulder slope, step (it dies out at the top of the nose: 1518), gable
  front: { crease: 1.05, mid: [1.326, 1.367], side: [1.290, 1.360] },                             // x of the lower front wall at the wing's underside and at the cabover's: middle, outer corner
  rearProud: 0.018,
};

export function seamYAt(x) {
  const S = C.seam;
  return S.rearY + (S.frontY - S.rearY) * THREE.MathUtils.clamp((x - S.stepRearX) / (S.stepFrontX - S.stepRearX), 0, 1);
}

/** Half width of the body at side-profile point (x, y). */
export function bodyHalfWidth(x, y) {
  const s = seamYAt(x);
  if (y >= s) {
    const t = Math.min(1, (y - s) / (C.roofY - s));
    return BODY.seamHalf - BODY.tumble * (y - s) + BODY.crown * 4 * t * (1 - t);
  }
  return BODY.seamHalf - BODY.draft * (s - y);
}

/** How far the rear wall stands proud (toward -X) at z. */
export function rearOut(z) { return BODY.rearProud * (z > 0 ? ss(z, 0.605, 0.655) : ss(-z, 0.615, 0.665)); }      // the passenger side's step crosses the stripe and the seam at z 0.61 to 0.655 (5813, 5911)

/** How far the roof stands above its side edge line at (x, z). On the nose it runs out toward the tip. */
export function roofRise(x, z) {
  const R = BODY.roof, N = C.noseProfile, a = Math.abs(z), t = THREE.MathUtils.clamp((x - N.roofMeet.x) / (N.upperFront.x - N.roofMeet.x), 0, 1);
  const y = R.side * THREE.MathUtils.clamp(R.edge - a, 0, R.edge - R.step[1]) + (R.stepH[0] + (R.stepH[1] - R.stepH[0]) * t) * (1 - ss(a, ...R.step)) + R.gable * Math.max(0, R.step[0] - a);
  return y * THREE.MathUtils.clamp((N.tip.x - x) / (N.tip.x - N.upperFront.x), 0, 1);
}

/** Lower front wall (and, in the same plane, the basement's): x at height y. */
export function frontXAt(y, z = 0) {
  const F = BODY.front, f = Math.min(1, (y - C.wingBottomY) / (C.caboverUndersideY - C.wingBottomY)), k = THREE.MathUtils.clamp((Math.abs(z) - F.crease) / (1.215 - F.crease), 0, 1);
  const at = ([a, b]) => a + (b - a) * f; return at(F.mid) * (1 - k) + at(F.side) * k;
}

/** Point + outward normal of a wall. a = x on the sides, z on rear/front. */
export function wallPoint(wall, a, y) {
  if (wall === 'right' || wall === 'left') {
    const s = wall === 'right' ? 1 : -1, e = 0.01;
    const w = bodyHalfWidth(a, y);
    // slope from a wide stencil on this side of the seam, so items never straddle the crease
    const sy = seamYAt(a), up = y >= sy;
    const y0 = up ? Math.max(sy + 1e-4, y - 0.12) : y - 0.12, y1 = up ? y + 0.12 : Math.min(sy - 1e-4, y + 0.12);
    const dy = (bodyHalfWidth(a, y1) - bodyHalfWidth(a, y0)) / Math.max(e, y1 - y0);
    return { p: new THREE.Vector3(a, y, s * w), n: new THREE.Vector3(0, -dy, s).normalize() };
  }
  if (wall === 'rear') return { p: new THREE.Vector3(C.rearWallX - rearOut(a), y, a), n: new THREE.Vector3(-1, 0, 0) };
  return { p: new THREE.Vector3(frontXAt(y, a), y, a), n: new THREE.Vector3(1, 0, 0) };
}

/** Rig-space surface point of a wall at (a, y), lifted `off` along the normal. */
export function surfacePoint(wall, a, y, off = 0) {
  const { p, n } = wallPoint(wall, a, y);
  return p.addScaledVector(n, off);
}

// ---------------------------------------------------------------------------
// Side profile outline with per-edge inset and a fixed number of samples, so
// successive insets correspond point to point.
// ---------------------------------------------------------------------------
function lineIntersect(p, d, q, e) {
  const den = d.x * e.y - d.y * e.x;
  if (Math.abs(den) < 1e-9) return p.clone();
  const t = ((q.x - p.x) * e.y - (q.y - p.y) * e.x) / den;
  return new THREE.Vector2(p.x + d.x * t, p.y + d.y * t);
}
function outlineBuilder(corners, radii, { arcSeg = 14, step = 0.06, dense = {}, column = null } = {}) {
  const P = corners.map(([x, y]) => new THREE.Vector2(x, y)), n = P.length;
  const dir = P.map((p, i) => P[(i + 1) % n].clone().sub(p).normalize());
  const nrm = dir.map((d) => new THREE.Vector2(d.y, -d.x));
  const fr = P.map((p, i) => { // straight-run sample fractions
    const L = P[(i + 1) % n].distanceTo(p), k = Math.max(1, Math.ceil(L / step));
    const f = []; for (let s = 0; s < k; s++) f.push(s / k);
    for (const t of dense[i] || []) f.push(t);
    return f.sort((a, b) => a - b);
  });
  return (inset, phi = 0) => {
    const pts = [], out = [], edge = []; // edge = fractional edge index (for blending radii)
    const I = P.map((p, i) => { const q = (i - 1 + n) % n; return lineIntersect(P[q].clone().addScaledVector(nrm[q], -inset[q]), dir[q], p.clone().addScaledVector(nrm[i], -inset[i]), dir[i]); });
    const F = P.map((_, i) => {
      const q = (i - 1 + n) % n, convex = dir[q].x * dir[i].y - dir[q].y * dir[i].x > 0;
      const avg = (inset[q] + inset[i]) / 2, rho = convex ? Math.max(i < 4 ? 0 : 0.010, radii[i] - Math.min(inset[q], inset[i])) : radii[i] + avg;      // two edges rounded differently: the corner keeps the radius of the smaller one, else the surface folds. Below (corners 0 to 3) the three roundings end in a ball
      const ang = Math.acos(THREE.MathUtils.clamp(dir[q].dot(dir[i]), -1, 1)), t = rho * Math.tan(ang / 2);
      const A = I[i].clone().addScaledVector(dir[q], -t), B = I[i].clone().addScaledVector(dir[i], t);
      const cen = A.clone().addScaledVector(nrm[q], convex ? -rho : rho);
      return { A, B, cen, rho, convex, ang, q };
    });
    if (column) { F[0].A = new THREE.Vector2(I[0].x, P[0].y + column.r); F[0].B = new THREE.Vector2(P[0].x + column.R, I[0].y); }
    for (let i = 0; i < n; i++) {
      const f = F[i], a0 = Math.atan2(f.A.y - f.cen.y, f.A.x - f.cen.x), da = f.convex ? f.ang : -f.ang;
      const segs = Math.max(2, Math.ceil(arcSeg * f.ang / (Math.PI / 2)));
      if (column && i === 0) {
        // The rear bottom corner of the lower body: a big vertical rounding (R) standing on a small rounded bottom edge (r) that runs round it. Going down
        // the rear, under the edge and forward along the bottom, the rows sweep that rolled edge; `zi` = how far in from the side. Blending the two
        // radii instead left a crescent-shaped lip in the corner (user, 2026-12-23).
        const { R, r } = column, H = Math.PI / 2, t = 1 - phi / H;
        for (let s = 0; s < 28; s++) {
          const a = s / 28, L = a <= 0.5 ? [0, 2 * a * H] : [(2 * a - 1) * H, H], turn = H + t * (L[0] - H), roll = t * L[1], q = R - r * (1 - Math.cos(roll));
          const p = new THREE.Vector2(P[0].x + R - q * Math.cos(turn), P[0].y + r * (1 - Math.sin(roll))); p.zi = R - q * Math.sin(turn); p.rear = Math.cos(turn);
          pts.push(p); out.push(new THREE.Vector2(-Math.cos(L[1]), -Math.sin(L[1]))); edge.push([f.q, i, a]);
        }
      } else
      for (let s = 0; s < segs; s++) {
        const a = a0 + da * (s / segs), c = Math.cos(a), sn = Math.sin(a);
        pts.push(new THREE.Vector2(f.cen.x + c * f.rho, f.cen.y + sn * f.rho));
        out.push(f.convex ? new THREE.Vector2(c, sn) : new THREE.Vector2(-c, -sn));
        edge.push([f.q, i, s / segs]);
      }
      const nx = F[(i + 1) % n];
      for (const t of fr[i]) { pts.push(f.B.clone().lerp(nx.A, t)); out.push(nrm[i].clone()); edge.push([i, i, 0]); }
    }
    return { pts, out, edge };
  };
}

/** Clip a polygon to an axis-aligned cell (Sutherland–Hodgman). */
export function clipCell(poly, x0, x1, y0, y1) {
  const cut = (P, inside, at) => {
    const o = [];
    for (let i = 0; i < P.length; i++) {
      const a = P[i], b = P[(i + 1) % P.length], ia = inside(a), ib = inside(b);
      if (ia) o.push(a);
      if (ia !== ib) o.push(at(a, b));
    }
    return o;
  };
  const X = (v) => (a, b) => { const t = (v - a[0]) / (b[0] - a[0]); return [v, a[1] + (b[1] - a[1]) * t]; };
  const Y = (v) => (a, b) => { const t = (v - a[1]) / (b[1] - a[1]); return [a[0] + (b[0] - a[0]) * t, v]; };
  let p = cut(poly, (a) => a[0] >= x0, X(x0)); if (p.length < 3) return p;
  p = cut(p, (a) => a[0] <= x1, X(x1)); if (p.length < 3) return p;
  p = cut(p, (a) => a[1] >= y0, Y(y0)); if (p.length < 3) return p;
  return cut(p, (a) => a[1] <= y1, Y(y1));
}

/** Contoured body geometry (indexed, welded by the caller) + its outer outline. */
export function buildBodyGeometry(corners, cornerRadii, edgeRadii, { nPhi = 15, cell = 0.06, dense } = {}) {
  const outline = outlineBuilder(corners, cornerRadii, { dense, column: { R: edgeRadii.at(-1), r: edgeRadii[0] } });
  const ringAt = (phi) => outline(edgeRadii.map((r) => r * (1 - Math.cos(phi))), phi);
  const rings = []; for (let k = 0; k <= nPhi; k++) rings.push(ringAt((k / nPhi) * Math.PI / 2));
  const base = rings[0], N = base.pts.length;
  const zFix = [-1.10, -1.075, -1.05, -1, -0.9, -0.8, -0.72, -0.695, -0.68, -0.665, -0.652, -0.64, -0.628, -0.615, -0.56, -0.45, -0.35, -0.25, -0.125, -0.03,
    0, 0.03, 0.125, 0.25, 0.35, 0.45, 0.52, 0.55, 0.567, 0.58, 0.593, 0.605, 0.625, 0.64, 0.652, 0.665, 0.68, 0.695, 0.72, 0.8, 0.9, 1, 1.05, 1.075, 1.10];
  const pos = [], idx = [];
  const M = 2 * (nPhi + 1) + zFix.length;
  // The front wall's outer strips sweep back: every row of it moves straight forward as a whole, both rounded ends included, and the flat undersides below and above take up the
  // difference; faded out inside the roundings it left a wave in the corner under the cabover. Only up there: the rear section's own front face is flat (2824, 6070), it had been given
  // the same sweep and folded over into the wing above and the corner below (user, 2026-12-24)
  const swept = base.pts.map((p, i) => p.x > C.frontWallX - 0.12 && p.x < C.frontWallX + 0.06 && p.y < C.caboverUndersideY + 1e-6 && (base.out[i].x > 0.01 || p.y > C.wingBottomY + 0.1)), front = (y, z) => frontXAt(y, z) - frontXAt(y, 1.215);
  // `rear`: in the lower rear corner the proud outer zone moves the whole rolled edge with it and runs out round the corner; faded out inside the 2 cm roll it left a crease and a notch
  // r: along the outline's normal · x, y: straight forward, straight up (edges 6 to 8 of the outline: nose slope and roof)
  const relief = (p, n, z, e, i) => (p.rear != null ? { r: 0, x: -rearOut(z) * p.rear, y: 0, turned: true } : { r: ss(-n.x, 0.75, 0.98) * rearOut(z), x: swept[i] ? front(p.y, z) : 0, y: e >= 6 && e <= 8 ? roofRise(p.x, z) : 0 });
  for (let i = 0; i < N; i++) {
    const [e0, e1, t] = base.edge[i], R = edgeRadii[e0] * (1 - t) + edgeRadii[e1] * t, n = base.out[i];
    const side = (s, k) => {
      const phi = (k / nPhi) * Math.PI / 2, p = rings[k].pts[i];
      const z = s * (bodyHalfWidth(p.x, p.y) - (p.zi ?? R * (1 - Math.sin(phi)))), q = relief(p, n, z, e0, i), c = Math.cos(phi), f = q.r * c;
      pos.push(p.x + n.x * f + q.x * (q.turned ? 1 : c), p.y + n.y * f + q.y, z);
    };
    for (let k = nPhi; k >= 0; k--) side(-1, k);
    const p = base.pts[i], lim = bodyHalfWidth(p.x, p.y) - (p.zi ?? R);      // never past the start of the rounding: a fold there cancels the normals and shows as a black line down the corner
    for (const q of zFix) { const z = Math.sign(q) * Math.min(Math.abs(q), lim); const f = relief(p, n, z, e0, i); pos.push(p.x + n.x * f.r + f.x, p.y + n.y * f.r + f.y, z); }
    for (let k = 0; k <= nPhi; k++) side(1, k);
  }
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    for (let k = 0; k < M - 1; k++) { const a = i * M + k, b = j * M + k, c = j * M + k + 1, d = i * M + k + 1; k < M / 2 - 1 ? idx.push(a, b, c, a, c, d) : idx.push(a, b, d, b, c, d); }      // cut the same way on both sides: across the bend, or the driver side's corners show facets
  }
  // Behind the joint between the rounded edge and the side panel lies a narrow strip, a millimetre deeper: the panel has corners of its own along that line, and here and there a
  // pixel fell between the two and showed the dark lining (black dots and dashes along the lower edge). Not round the tight corners, where its two edges would run against each other
  for (const s of [1, -1]) {
    const o = pos.length / 3, A = rings[nPhi].pts, B = rings[nPhi - 2].pts, ph = (nPhi - 2) / nPhi * Math.PI / 2;
    for (let i = 0; i < N; i++) { const [e0, e1, t] = base.edge[i], R = edgeRadii[e0] * (1 - t) + edgeRadii[e1] * t, n = base.out[i], a = A[i], b = B[i]; pos.push(a.x - n.x * 0.005, a.y - n.y * 0.005, s * (bodyHalfWidth(a.x, a.y) - 0.0012), b.x, b.y, s * (bodyHalfWidth(b.x, b.y) - (b.zi ?? R * (1 - Math.sin(ph))) - 0.0012)); }
    for (let i = 0; i < N; i++) { const j = (i + 1) % N, a = o + i * 2, b = o + j * 2; if (B[i].rear != null || B[j].rear != null || (A[j].x - A[i].x) * (B[j].x - B[i].x) + (A[j].y - A[i].y) * (B[j].y - B[i].y) <= 0) continue; s > 0 ? idx.push(a + 1, b + 1, b, a + 1, b, a) : idx.push(a + 1, b, b + 1, a + 1, a, b); }
  }
  // side panels: innermost ring cut into cells so the surface can follow the contour
  const poly = rings[nPhi].pts.map((p) => [p.x, p.y]);
  const xs = poly.map((p) => p[0]), ys = poly.map((p) => p[1]);
  const X0 = Math.min(...xs), X1 = Math.max(...xs), Y0 = Math.min(...ys), Y1 = Math.max(...ys);
  const nx = Math.ceil((X1 - X0) / cell), ny = Math.ceil((Y1 - Y0) / cell);
  for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) {
    const x0 = X0 + (X1 - X0) * a / nx, x1 = X0 + (X1 - X0) * (a + 1) / nx, y0 = Y0 + (Y1 - Y0) * b / ny, y1 = Y0 + (Y1 - Y0) * (b + 1) / ny;
    const q = clipCell(poly, x0, x1, y0, y1).filter((p, i, A) => { const o = A[(i + 1) % A.length]; return Math.hypot(p[0] - o[0], p[1] - o[1]) > 1e-6; });
    if (q.length < 3) continue;
    const v = q.map((p) => new THREE.Vector2(p[0], p[1]));
    if (Math.abs(THREE.ShapeUtils.area(v)) < 1e-8) continue;
    const tris = v.length === 4 ? [[0, 1, 2], [0, 2, 3]] : THREE.ShapeUtils.triangulateShape(v, []);
    for (const s of [1, -1]) {
      const o = pos.length / 3;
      for (const p of v) pos.push(p.x, p.y, s * bodyHalfWidth(p.x, p.y));
      for (const [i, j, k] of tris) s > 0 ? idx.push(o + i, o + j, o + k) : idx.push(o + i, o + k, o + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return { geometry: g, outline: base, net: { pos, N, M } };      // net: N rows round the outline, M points from the driver side to the passenger side each
}
