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
  rRear: 0.106, rNose: 0.105, rSlope: 0.095, rRoof: 0.088, rBottom: 0.05, rLow: 0.022, rFront: 0.028,   // edge radii
  roof: { edge: 1.10, soft: 0.03, side: 0.19, step: [0.64, 0.68], stepH: [0.040, 0.004], gable: 0.055, rearEdge: 0.010 },   // above the side edge: shoulder slope, step (it dies out at the top of the nose: 1518), gable, radius of its rear edge
  front: { crease: 1.05, mid: [1.326, 1.367], side: [1.290, 1.360] },                             // x of the lower front wall at the wing's underside and at the cabover's: middle, outer corner
  rearProud: 0.018,
  belt: { from: 0.033, to: 0.057, flush: 3.05, deep: 0.75, back: 0.007 },
};
// The upper mould's rim along the front part. Its side wall runs on in one plane from the rear part, but the front seam lies 45 cm higher, where that plane has already come in by 1.7 cm; so above the
// seam the mould first stands upright for 3 cm, a belt as wide as the lower mould, and then goes in to the wall over a soft ledge. The ledge follows the seam 3.3 to 5.7 cm above it: round the nose, where
// it is widest, along both sides and down the slanting piece, where it runs out (9458, 1370, 5546, 8489, 5683, 1957, 8450; its outline at the nose's corners: 2.3 to 3.1 cm wide, 1 to 1.9 high).
// How far it stands out on the sides is inferred: were the wall one plane with the rear part it would be 1.7 cm, the light on the ledge (240 beside 215 in 9458, 228 beside 200 in 1370) asks for 1.1 to
// 1.6; built 1.3 (`deep`: share of the 1.7). At the nose the belt lies 7 mm behind the lower mould's tip (`back`), the middle of three outlines that differ by 1 cm
// Higher up the wall comes back to where it was, 3 cm per metre, up to y 3.05: roof, awning and the nose valance's corner (NOSE_END) are measured against it

export function seamYAt(x) {
  const S = C.seam;
  return S.rearY + (S.frontY - S.rearY) * THREE.MathUtils.clamp((x - S.stepRearX) / (S.stepFrontX - S.stepRearX), 0, 1);
}

// the slanting piece of the seam: rise per metre, and how much higher a line parallel to it lies, measured straight up
const RISE = (C.seam.frontY - C.seam.rearY) / (C.seam.stepFrontX - C.seam.stepRearX), UP = Math.hypot(1, RISE);
/** How far above the seam (square to it) a point of the side lies; the lines of equal distance keep its corners, a little rounded. */
export function aboveSeam(x, y) { const S = C.seam, a = (y - S.rearY - (x - S.stepRearX) * RISE) / UP, b = y - S.frontY; return Math.min(y - S.rearY, (a + b + Math.sqrt((a - b) ** 2 + 0.012 ** 2)) / 2); }
/** Height of the line that runs `c` above the seam, at x. */
export function seamLineAt(x, c) { const S = C.seam; return Math.max(S.rearY + c, Math.min(S.frontY + c, S.rearY + (x - S.stepRearX) * RISE + c * UP)); }
/** Heights above the seam at which the skin has a row of corners. No more than these: rows narrower than a pixel showed as a line of dots along the nose (8450's view). */
const LEDGE = (() => { const { from, to } = BODY.belt, steep = 0.053 / (to - from), lean = (u) => Math.atan(6 * u * (1 - u) * steep), L = [0]; let a = 0; for (let u = 0; u <= 0.5; u += 0.001) if (lean(u) >= a + 0.30) { a = lean(u); L.push(u); }
  return [...L, 0.5, ...L.map((u) => 1 - u).reverse()].map((u) => from + (to - from) * u); })();
/** 1 on the belt, 0 on the wall above the ledge */
const onBelt = (c) => 1 - ss(c, BODY.belt.from, BODY.belt.to);

/** Seam height the wall at (x, y) leans from. Away from the seam its two corners are drawn out over 24 cm: the wall below and above turned there by 5 degrees, an upright line in the shine that no photo has. */
const drawn = (v) => (v <= -0.12 ? 0 : v >= 0.12 ? v : (v + 0.12) ** 2 / 0.48);
function softSeam(x, y) { const S = C.seam, s = seamYAt(x); if (x < S.stepRearX - 0.12 || x > S.stepFrontX + 0.12) return s; return s + (S.rearY + RISE * (drawn(x - S.stepRearX) - drawn(x - S.stepFrontX)) - s) * ss(Math.abs(y - s), 0, 0.055); }

/** Half width of the body at side-profile point (x, y). */
export function bodyHalfWidth(x, y) {
  const s = softSeam(x, y), S = C.seam, up = (from) => { const t = Math.min(1, (y - from) / (C.roofY - from)); return BODY.seamHalf - BODY.tumble * (y - from) + BODY.crown * 4 * t * (1 - t); };
  if (y < seamYAt(x)) return BODY.seamHalf - BODY.draft * (s - y);
  const top = up(s); if (x <= S.stepRearX - 0.12) return top;
  const c = aboveSeam(x, y), y0 = S.frontY + BODY.belt.to, u = (BODY.belt.flush - y) / (BODY.belt.flush - y0), e = 0.12, d = u <= 0 ? 0 : (u < 2 * e ? u * u / (4 * e) : u - e) / (1 - e);      // d: 1 at the ledge, 0 where the wall is back; a soft bend there
  const wall = top - Math.min(1, d) * BODY.belt.deep * (top - up(S.rearY)); return wall + Math.max(0, BODY.seamHalf - BODY.tumble * c - wall) * onBelt(c);
}

// the rear wall's step, 0 to 1: a flat slope between two soft edges, each a fine bright line in 5911: a fifth of the width bends at either end
const slope = (z, a, b) => { const t = THREE.MathUtils.clamp((z - a) / (b - a), 0, 1), w = 0.2, end = (q) => q * q / (2 * w * (1 - w)); return t < w ? end(t) : t > 1 - w ? 1 - end(1 - t) : (t - w / 2) / (1 - w); };
/** The passenger side's step does not stand upright: from the seam, where it lies furthest out, it runs toward the door both ways, 4 cm up to y 3.06 and 6 cm down to the lower edge, and below the seam it
 * gets lower, from 18 mm to 8, always as steep. So the model's name stands clear of it: only the dash lies on the slope (5813 at eight heights; 3057, where dash, 0 and 2 tell slope and height).
 * Returns where the slope begins and ends, and how high it is. Behind the rolled-up awning it comes back to its place at the roof. Further out the wall is as proud as ever: ladder, jacks and awning stand on it */
const STEP = [0.605, 0.655], ENDS = [0.45, 0.80];
function stepEdges(y) {
  const t = y - C.seam.rearY; if (t >= 0) { const d = (0.0185 - 0.0577 * t + 0.0136 * t * t) * (1 - ss(y, 3.10, 3.24)); return [STEP[0] + d, STEP[1] + d, BODY.rearProud]; }
  const high = Math.max(0.0075, BODY.rearProud + 0.0101 * t), out = 0.6755 + 0.0905 * t + 0.028 * t * t; return [out - (STEP[1] - STEP[0]) * high / BODY.rearProud, out, high];
}
const between = (v, A, B) => { let k = 1; while (k < A.length - 1 && v > A[k]) k++; return v <= A[0] || v >= A.at(-1) ? v : B[k - 1] + (v - A[k - 1]) * (B[k] - B[k - 1]) / (A[k] - A[k - 1]); };
/** From the skin's columns of corners, drawn for the upright step, to where they stand at height y, and back. */
export function stepAt(z, y) { const [a, b] = stepEdges(y); return between(z, [ENDS[0], ...STEP, ENDS[1]], [ENDS[0], a, b, ENDS[1]]); }
export function stepFrom(z, y) { const [a, b] = stepEdges(y); return between(z, [ENDS[0], a, b, ENDS[1]], [ENDS[0], ...STEP, ENDS[1]]); }
/** How far the rear wall stands proud (toward -X) at z and height y. */
export function rearOut(z, y = C.seam.rearY) {
  if (z <= 0) return BODY.rearProud * slope(-z, 0.615, 0.665);
  const [, b, high] = stepEdges(y); return high * slope(stepFrom(z, y), ...STEP) + (BODY.rearProud - high) * ss(z, b, b + 0.055);
}

/** How far out (|z|) the skin reaches at (x, y), under the roof's rounded edge and in the rounded rear corners too: what is inside must stay inside of it. */
export function skinZ(x, y) {
  const N = C.noseProfile, bend = (R, k) => R * (1 - Math.sqrt(1 - THREE.MathUtils.clamp(k, 0, 1) ** 2)), [a, b, R] = x < N.roofMeet.x ? [N.rearTop, N.roofMeet, BODY.rRoof] : x < N.upperFront.x ? [N.roofMeet, N.upperFront, BODY.rRoof] : [N.upperFront, N.tip, BODY.rNose];
  const under = (a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x) - y) * (b.x - a.x) / Math.hypot(b.x - a.x, b.y - a.y);      // how far below the side edge of roof or nose
  return bodyHalfWidth(x, y) - bend(BODY.rRear, (C.rearWallX + BODY.rRear - x) / (BODY.rRear + BODY.rearProud)) - bend(R, 1 - under / R);
}

/** How far the roof stands above its side edge line at (x, z). On the nose it runs out toward the tip. */
export function roofRise(x, z) {
  const R = BODY.roof, N = C.noseProfile, a = Math.abs(z), t = THREE.MathUtils.clamp((x - N.roofMeet.x) / (N.upperFront.x - N.roofMeet.x), 0, 1);
  const d = R.edge - a, w = R.soft, y = R.side * Math.min(R.edge - R.step[1], d >= w ? d : d <= -w ? 0 : (d + w) * (d + w) / (4 * w)) + (R.stepH[0] + (R.stepH[1] - R.stepH[0]) * t) * (1 - ss(a, ...R.step)) + R.gable * Math.max(0, R.step[0] - a);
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
    // slope from a wide stencil on this side of the seam, so items never straddle the crease, nor the ledge above it
    const sy = seamYAt(a), up = y >= sy;
    const rim = seamLineAt(a, BODY.belt.to), y0 = up ? Math.max(y > rim ? rim : sy + 1e-4, y - 0.12) : y - 0.12, y1 = up ? y + 0.12 : Math.min(sy - 1e-4, y + 0.12);
    const dy = (bodyHalfWidth(a, y1) - bodyHalfWidth(a, y0)) / Math.max(e, y1 - y0);
    return { p: new THREE.Vector3(a, y, s * w), n: new THREE.Vector3(0, -dy, s).normalize() };
  }
  if (wall === 'rear') return { p: new THREE.Vector3(C.rearWallX - rearOut(a, y), y, a), n: new THREE.Vector3(-1, 0, 0) };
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
function outlineBuilder(corners, radii, { arcSeg = 14, step = 0.06, dense = {}, column = null, edgeR = null, belt = null } = {}) {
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
      const avg = (inset[q] + inset[i]) / 2, R = edgeR ? Math.min(edgeR[q], edgeR[i]) : 0, ball = R * Math.cos(phi) + 0.004;
      // Below (corners 0 to 3) the three roundings end in a ball. Above, the edge across the body is rounded tighter than the two that meet in the corner: a ball of its radius ended half
      // way, and from there on the two ran into each other in a mitre, a crease from the roof's step down to the corner (user, 2026-12-24). So the corner keeps the edge's own radius until
      // it meets the ball that belongs to the two, and follows that one: wider than the ball, the light's edge would sag in the corner
      const rho = !convex ? radii[i] + avg : i < 4 ? Math.max(0, radii[i] - Math.min(inset[q], inset[i])) : radii[i] >= R ? radii[i] - Math.min(inset[q], inset[i]) : 0.5 * (radii[i] + ball - Math.hypot(radii[i] - ball, 0.008));
      const ang = Math.acos(THREE.MathUtils.clamp(dir[q].dot(dir[i]), -1, 1)), t = rho * Math.tan(ang / 2);
      const A = I[i].clone().addScaledVector(dir[q], -t), B = I[i].clone().addScaledVector(dir[i], t);
      const cen = A.clone().addScaledVector(nrm[q], convex ? -rho : rho);
      return { A, B, cen, rho, convex, ang, q };
    });
    if (column) { F[0].A = new THREE.Vector2(I[0].x, P[0].y + column.r); F[0].B = new THREE.Vector2(P[0].x + column.R, I[0].y); }
    // The nose's tip is no rounded corner: the lower mould ends at the seam, above it stands the belt, and over the ledge begins the sloping face. Rows of even height, so that the ledge runs level all round
    const on = (q, y) => { const g = I[q], d = dir[q]; return new THREE.Vector2(g.x + d.x * (y - g.y) / d.y, y); }; let rows = null;
    if (belt) { const y0 = P[belt.i].y, low = belt.i - 1, xb = on(low, y0).x - belt.back, y1 = y0 - belt.back * dir[low].y / dir[low].x; F[belt.i].A = on(low, y1 - 0.007); F[belt.i].B = on(belt.i, y0 + 0.080);      // y1: where the lower mould's slope meets the belt's plane, under the seam's moulding
      rows = [F[belt.i].A, ...[y1 - y0 + 0.007, 0.0205, ...LEDGE, 0.066].map((c) => { const y = y0 + c, top = on(belt.i, y).x; return new THREE.Vector2(top + (xb - top) * onBelt(c), y); })]; }
    for (let i = 0; i < n; i++) {
      if (belt?.i === i) { rows.forEach((p, k) => { const c = p.y - P[i].y, w = onBelt(c); pts.push(p); out.push(k ? nrm[i].clone().lerp(new THREE.Vector2(1, 0), w).normalize() : nrm[i - 1].clone()); edge.push([i - 1, i, k ? 1 - w : 0]); }); }
      else { const f = F[i], a0 = Math.atan2(f.A.y - f.cen.y, f.A.x - f.cen.x), da = f.convex ? f.ang : -f.ang;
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
      } }
      const nx = F[(i + 1) % n];
      for (const t of fr[i]) { pts.push(F[i].B.clone().lerp(nx.A, t)); out.push(nrm[i].clone()); edge.push([i, i, 0]); }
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

/** Triangles of a small polygon, best ears first. Every corner is used, also those on a straight side: three's own triangulation skips them, which opens the seam to the neighbour. */
function fill(P) {
  const L = P.map((_, i) => i), out = [], area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), side = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  while (L.length > 2) {
    let best = -Infinity, at = 0; const n = L.length;
    for (let i = 0; i < n; i++) { const T = [L[(i + n - 1) % n], L[i], L[(i + 1) % n]], [a, b, c] = T.map((k) => P[k]), h = area(a, b, c) / Math.max(side(a, b), side(b, c), side(c, a)); if (h > best && (h < 1e-9 || !L.some((k) => !T.includes(k) && area(a, b, P[k]) > -1e-12 && area(b, c, P[k]) > -1e-12 && area(c, a, P[k]) > -1e-12))) { best = h; at = i; } }
    out.push([L[(at + n - 1) % n], L[at], L[(at + 1) % n]]); L.splice(at, 1);
  }
  return out;
}

/** Contoured body geometry (indexed, welded by the caller) + its outer outline. */
export function buildBodyGeometry(corners, cornerRadii, edgeRadii, { nPhi = 15, cell = 0.12, dense } = {}) {
  const outline = outlineBuilder(corners, cornerRadii, { dense, edgeR: edgeRadii, column: { R: edgeRadii.at(-1), r: edgeRadii[0] }, belt: { i: 6, back: BODY.belt.back } });
  const ringAt = (phi) => outline(edgeRadii.map((r) => r * (1 - Math.cos(phi))), phi);
  const rings = []; for (let k = 0; k <= nPhi; k++) rings.push(ringAt((k / nPhi) * Math.PI / 2));
  const base = rings[0], N = base.pts.length;
  const zFix = [-1.10, -1.075, -1.05, -1, -0.9, -0.8, -0.72, -0.695, -0.68, -0.665, -0.660, -0.655, -0.64, -0.625, -0.620, -0.615, -0.56, -0.45, -0.35, -0.25, -0.125, -0.03,
    0, 0.03, 0.125, 0.25, 0.35, 0.45, 0.52, 0.55, 0.567, 0.58, 0.593, 0.605, 0.610, 0.615, 0.627, 0.64, 0.645, 0.650, 0.655, 0.665, 0.68, 0.695, 0.72, 0.8, 0.9, 1, 1.05, 1.075, 1.10];
  const pos = [], idx = [];
  const M = 2 * (nPhi + 1) + zFix.length;
  // The front wall's outer strips sweep back: every row of it moves straight forward as a whole, both rounded ends included, and the flat undersides below and above take up the
  // difference; faded out inside the roundings it left a wave in the corner under the cabover. Only up there: the rear section's own front face is flat (2824, 6070), it had been given
  // the same sweep and folded over into the wing above and the corner below (user, 2026-12-24)
  const swept = base.pts.map((p, i) => p.x > C.frontWallX - 0.12 && p.x < C.frontWallX + 0.06 && p.y < C.caboverUndersideY + 1e-6 && (base.out[i].x > 0.01 || p.y > C.wingBottomY + 0.1)), front = (y, z) => frontXAt(y, z) - frontXAt(y, 1.215);
  // The rear wall's proud outer zones: wall, both rolled edges and all move straight back, and the flat roof takes up the difference. `rear`: how much of it in the lower corner, where
  // it runs out round the column. Faded out inside the roundings it left creases and a notch, below (22 mm roll) as well as above (user, 2026-12-24)
  // x: straight forward · y: straight up (roof: from the nose, where the rise sets in above the ledge, to the rounded rear edge)
  // The raised middle of the roof ends over the rear wall in an upright face with a tight edge, 1 cm (5813, 8489, 8330 and 5597: seen from below the edge stands at y 3.44 in all four, within 5 mm); the shoulders
  // beside it keep the wide one. The rounding is drawn in toward its own corner, and lets go where the step ends the middle
  const [Ix, Iy] = corners[9], tight = (e, i1, z) => (e === 8 && i1 === 9 ? (BODY.roof.rearEdge / cornerRadii[9] - 1) * (1 - ss(Math.abs(z), 0.61, BODY.roof.step[1])) : 0);      // 0.61: let go at the step's own start, the two bends met in a crease
  const relief = (p, z, [e, i1, t], i) => ({ x: tight(e, i1, z) * (p.x - Ix) + (p.rear ?? +(i1 === 9)) * -rearOut(z, p.y) + (swept[i] ? front(p.y, z) : 0), y: tight(e, i1, z) * (p.y - Iy) + (e >= 6 && e <= 8 ? roofRise(p.x, z) * (e === 6 ? ss(p.y, C.seam.frontY + 0.066, C.seam.frontY + 0.24) : 1) : 0) });
  for (let i = 0; i < N; i++) {
    const [e0, e1, t] = base.edge[i], R = edgeRadii[e0] + (edgeRadii[e1] - edgeRadii[e0]) * ss(t, 0, 1);      // eased: in a straight line from one radius to the other it left a kink where the bend begins
    const side = (s, k) => {
      const phi = (k / nPhi) * Math.PI / 2, p = rings[k].pts[i];
      const z = s * (bodyHalfWidth(p.x, p.y) - (p.zi ?? R * (1 - Math.sin(phi)))), q = relief(p, z, base.edge[i], i);
      pos.push(p.x + q.x * (p.rear != null ? 1 : Math.cos(phi)), p.y + q.y, z);
    };
    for (let k = nPhi; k >= 0; k--) side(-1, k);
    const p = base.pts[i], lim = bodyHalfWidth(p.x, p.y) - (p.zi ?? R);      // never past the start of the rounding: a fold there cancels the normals and shows as a black line down the corner
    for (const q0 of zFix) { const q = p.rear != null || base.edge[i][1] === 9 ? stepAt(q0, p.y) : q0, z = Math.sign(q) * Math.min(Math.abs(q), lim); const f = relief(p, z, base.edge[i], i); pos.push(p.x + f.x, p.y + f.y, z); }
    for (let k = 0; k <= nPhi; k++) side(1, k);
  }
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    for (let k = 0; k < M - 1; k++) { const a = i * M + k, b = j * M + k, c = j * M + k + 1, d = i * M + k + 1; k < M / 2 - 1 ? idx.push(a, b, c, a, c, d) : idx.push(a, b, d, b, c, d); }      // cut the same way on both sides: across the bend, or the driver side's corners show facets
  }
  // Side panels: the area inside the last ring, laid out in cells so that it follows the bow and the kink at the seam. Panel and rounded edge share every corner: where a line of
  // the grid meets the ring it goes to the nearer end of that piece of the ring. Before, the panel had corners of its own along the joint, and all of it was an open seam, a hundredth
  // of a millimetre wide, through which here and there a dark pixel showed
  const ring = rings[nPhi].pts, poly = ring.map((p, i) => Object.assign([p.x, p.y], { i })), xs = ring.map((p) => p.x), ys = ring.map((p) => p.y);
  const lines = (v, fix) => { const K = [Math.min(...v), ...fix, Math.max(...v)], o = [K[0]]; for (let i = 1; i < K.length; i++) { const k = Math.ceil((K[i] - K[i - 1]) / cell); for (let j = 1; j <= k; j++) o.push(j === k ? K[i] : K[i - 1] + (K[i] - K[i - 1]) * j / k); } return o; };
  const S = C.seam, cR = S.stepRearX, cF = S.stepFrontX, span = (a, b, n) => Array.from({ length: n + 1 }, (_, i) => a + (b - a) * i / n);
  // Along the slanting piece of the seam the grid's level lines go down with it, and behind its lower end, where the wall is even, back up again: so the ledge has whole rows of corners there too
  const LX = lines(xs, [0.12, ...span(cR - 0.120, cR - 0.040, 3), ...span(cR - 0.040, cR, 4).slice(1), ...span(cR, cF - 0.040, 7).slice(1), ...span(cF - 0.040, cF, 8).slice(1), ...span(cF, cF + 0.120, 4).slice(1)]), LY = lines(ys, [1.80, C.seam.rearY, S.frontY, S.frontY + 0.0205, ...LEDGE.map((c) => S.frontY + c), S.frontY + 0.080, 3.0]), node = new Map();
  const sink = (x, y) => { if (x <= 0.12 || x >= cF || y <= 1.80 || y >= 3.0) return y; const c = Math.min(0.080, Math.max(0, y - S.frontY)), at = S.frontY + c, back = Math.max(0, (cR - 0.040 - x) / (cR - 0.160)), to = seamLineAt(x, c) * (1 - back) + at * back;
    return y < S.frontY ? 1.80 + (y - 1.80) * (to - 1.80) / (S.frontY - 1.80) : y > S.frontY + 0.080 ? to + (y - at) * (3.0 - to) / (3.0 - at) : to; };
  const onRing = ([x, y]) => { let best = 1e-6, at = 0; for (let i = 0; i < N; i++) { const a = poly[i], b = poly[(i + 1) % N], dx = b[0] - a[0], dy = b[1] - a[1], l = dx * dx + dy * dy; if (l < 1e-16) continue; const t = THREE.MathUtils.clamp(((x - a[0]) * dx + (y - a[1]) * dy) / l, 0, 1), d = Math.hypot(a[0] + dx * t - x, a[1] + dy * t - y); if (d < best) { best = d; at = t < 0.5 + 1e-6 ? i : (i + 1) % N; } } return at; };
  // corners of a cell: [x, y, number on the passenger side, on the driver side]
  const corner = (q, a, b) => {
    if (q.i == null && (a && q[0] === LX[a] || a + 2 < LX.length && q[0] === LX[a + 1]) && (b && q[1] === LY[b] || b + 2 < LY.length && q[1] === LY[b + 1])) { const k = q[0] + '|' + q[1]; if (!node.has(k)) { const o = pos.length / 3, y = sink(q[0], q[1]), w = bodyHalfWidth(q[0], y); pos.push(q[0], y, w, q[0], y, -w); node.set(k, [q[0], y, o, o + 1]); } return node.get(k); }
    const i = q.i ?? onRing(q); return [ring[i].x, ring[i].y, i * M + M - 1, i * M]; };
  for (let a = 0; a < LX.length - 1; a++) for (let b = 0; b < LY.length - 1; b++) {
    const q = clipCell(poly, LX[a], LX[a + 1], LY[b], LY[b + 1]).map((p) => corner(p, a, b)).filter((p, i, A) => p[2] !== A[(i + 1) % A.length][2]);
    if (q.length < 3) continue;
    const far = (i, j) => Math.hypot(q[i][0] - q[j][0], q[i][1] - q[j][1]); for (const [i, j, k] of q.length === 4 ? (far(0, 2) <= far(1, 3) + 1e-9 ? [[0, 1, 2], [0, 2, 3]] : [[0, 1, 3], [1, 2, 3]]) : fill(q)) idx.push(q[i][2], q[j][2], q[k][2], q[i][3], q[k][3], q[j][3]);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return { geometry: g, outline: base, net: { pos, N, M } };      // net: N rows round the outline, M points from the driver side to the passenger side each
}
