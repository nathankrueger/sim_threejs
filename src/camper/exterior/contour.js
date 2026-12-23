// Contour of the molded fiberglass body, measured from photos 5813, 5597, 5683,
// 1370, 5614. The clamshell seam is the widest line: the upper mold leans in
// above it (tumblehome), the lower mold has a slight draft below it. The rear
// wall's outer zones stand ~2 cm proud of the door zone, and the roof carries a
// raised centre plateau with lower shelves either side (bath fan / fridge vent).
// Everything mounted on the shell asks these functions where the surface is.
import * as THREE from 'three';
import { CAMPER } from '../../layout.js';

const C = CAMPER;
const ss = THREE.MathUtils.smoothstep;

export const BODY = {
  seamHalf: 1.236,          // half width at the seam (molding brings it to 98")
  tumble: 0.0294,           // upper mold lean-in per metre of height
  draft: 0.012,             // lower mold draft
  crown: 0.005,             // outward bow of the upper side panel
  rRear: 0.106, rNose: 0.105, rRoof: 0.088, rBottom: 0.05, rLow: 0.022, rFront: 0.06,   // edge radii
  shelfDrop: 0.034, plateau: 0.05,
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
export function rearOut(z) { return BODY.rearProud * (z > 0 ? ss(z, 0.555, 0.605) : ss(-z, 0.615, 0.665)); }

/** Height of the raised roof plateau above the side shelves at (x, z). */
export function plateauAt(x, z) {
  const lat = z < 0 ? 1 - ss(-z, 0.44, 0.50) : 1 - ss(z, 0.55, 0.62);
  if (lat <= 0) return 0;
  const lon = ss(x, C.rearWallX + 0.022, C.rearWallX + 0.05) * (1 - ss(x, 2.40, 2.68));   // the step runs on to the top of the nose (2772, 6251)
  return lon * lat * (BODY.plateau + 0.006 * (1 - Math.min(1, (z / 0.5) ** 2)));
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
  return { p: new THREE.Vector3(C.frontWallX, y, a), n: new THREE.Vector3(1, 0, 0) };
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
      const avg = (inset[q] + inset[i]) / 2, rho = convex ? Math.max(0.010, radii[i] - Math.min(inset[q], inset[i])) : radii[i] + avg;      // two edges rounded differently: the corner keeps the radius of the smaller one, else the surface folds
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
          const p = new THREE.Vector2(P[0].x + R - q * Math.cos(turn), P[0].y + r * (1 - Math.sin(roll))); p.zi = R - q * Math.sin(turn);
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
export function buildBodyGeometry(corners, cornerRadii, edgeRadii, { nPhi = 18, cell = 0.06, dense } = {}) {
  const outline = outlineBuilder(corners, cornerRadii, { dense, column: { R: edgeRadii.at(-1), r: edgeRadii[0] } });
  const ringAt = (phi) => outline(edgeRadii.map((r) => r * (1 - Math.cos(phi))), phi);
  const rings = []; for (let k = 0; k <= nPhi; k++) rings.push(ringAt((k / nPhi) * Math.PI / 2));
  const base = rings[0], N = base.pts.length;
  const zFix = [-1.05, -1, -0.9, -0.8, -0.72, -0.665, -0.652, -0.64, -0.628, -0.615, -0.56, -0.5, -0.488, -0.47, -0.452, -0.44, -0.35, -0.25, -0.125,
    0, 0.125, 0.25, 0.35, 0.45, 0.52, 0.55, 0.567, 0.58, 0.593, 0.605, 0.62, 0.68, 0.76, 0.85, 0.95, 1.05];
  const pos = [], idx = [];
  const M = 2 * (nPhi + 1) + zFix.length;
  const relief = (p, n, z) => ({ r: ss(-n.x, 0.75, 0.98) * rearOut(z), y: ss(n.y, 0.35, 0.8) * plateauAt(p.x, z) });
  for (let i = 0; i < N; i++) {
    const [e0, e1, t] = base.edge[i], R = edgeRadii[e0] * (1 - t) + edgeRadii[e1] * t, n = base.out[i];
    const side = (s, k) => {
      const phi = (k / nPhi) * Math.PI / 2, p = rings[k].pts[i];
      const z = s * (bodyHalfWidth(p.x, p.y) - (p.zi ?? R * (1 - Math.sin(phi)))), f = relief(p, n, z).r * Math.cos(phi);
      pos.push(p.x + n.x * f, p.y + n.y * f, z);
    };
    for (let k = nPhi; k >= 0; k--) side(-1, k);
    const p = base.pts[i];
    for (const z of zFix) { const f = relief(p, n, z); pos.push(p.x + n.x * f.r, p.y + n.y * f.r + f.y, z); }
    for (let k = 0; k <= nPhi; k++) side(1, k);
  }
  for (let i = 0; i < N; i++) {
    const j = (i + 1) % N;
    for (let k = 0; k < M - 1; k++) { const a = i * M + k, b = j * M + k, c = j * M + k + 1, d = i * M + k + 1; idx.push(a, b, d, b, c, d); }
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
  return { geometry: g, outline: base };
}
