// Lofting tools for sculpted body panels: sweep a cross-section (in the Y-Z
// plane) along X, producing a smooth skinned surface with optional per-face
// material groups. Sections are sampled finely so curvature reads cleanly in
// reflections on the dark metallic paint.
import { made } from '../core/made.js';
import * as THREE from 'three';

/** Monotone-ish smooth keyframe interpolation: keys = [[x, v], ...] sorted by x. */
export function keys(k) {
  return (x) => {
    if (x <= k[0][0]) return k[0][1];
    if (x >= k[k.length - 1][0]) return k[k.length - 1][1];
    for (let i = 0; i < k.length - 1; i++) {
      const [x0, v0] = k[i], [x1, v1] = k[i + 1];
      if (x >= x0 && x <= x1) {
        const t = (x - x0) / (x1 - x0);
        const s = t * t * (3 - 2 * t);
        return v0 + (v1 - v0) * s;
      }
    }
    return k[k.length - 1][1];
  };
}

/** Linear keyframes. */
export function lkeys(k) {
  return (x) => {
    if (x <= k[0][0]) return k[0][1];
    if (x >= k[k.length - 1][0]) return k[k.length - 1][1];
    for (let i = 0; i < k.length - 1; i++) {
      const [x0, v0] = k[i], [x1, v1] = k[i + 1];
      if (x >= x0 && x <= x1) return v0 + (v1 - v0) * ((x - x0) / (x1 - x0));
    }
    return k[k.length - 1][1];
  };
}

/**
 * Inverted-U cross-section: up one side, round the shoulder, across the top,
 * down the other side. Returns array of [y, z]. Params:
 *  yb: bottom of sides, yt: top, w: half width at bottom, wt: half width of the
 *  flat top (before the shoulder radius), r: shoulder radius, crown: top bulge,
 *  pTop/pCorner/pSide: sample counts. `range` [a,b] (0..1 of full perimeter) to
 *  emit only part of the section (e.g. only the top for a hood).
 */
export function uSection({ yb, yt, w, wt, r, crown = 0, pSide = 8, pCorner = 9, pTop = 16, ybR = null, side = 'both' }) {
  const pts = [];
  const ybr = ybR ?? yb;
  const sideL = [];
  for (let i = 0; i < pSide; i++) { const t = i / pSide; sideL.push([yb + (yt - r - yb) * t, -(w + (wt + r - w) * t)]); }
  const cornerL = [];
  for (let i = 0; i < pCorner; i++) { const a = Math.PI - (i / pCorner) * (Math.PI / 2); cornerL.push([yt - r + Math.sin(a) * r, -wt + Math.cos(a) * r]); }
  const top = [];
  for (let i = 0; i <= pTop; i++) { const z = -wt + (2 * wt * i) / pTop; const q = z / wt; top.push([yt + crown * (1 - q * q), z]); }
  const cornerR = [];
  for (let i = 1; i <= pCorner; i++) { const a = Math.PI / 2 - (i / pCorner) * (Math.PI / 2); cornerR.push([yt - r + Math.sin(a) * r, wt + Math.cos(a) * r]); }
  const sideR = [];
  for (let i = 1; i <= pSide; i++) { const t = 1 - i / pSide; sideR.push([ybr + (yt - r - ybr) * t, w + (wt + r - w) * t]); }
  if (side === 'both' || side === 'left') pts.push(...sideL, ...cornerL);
  if (side === 'both') pts.push(...top, ...cornerR, ...sideR);
  if (side === 'right') pts.push(...cornerR.slice(0), ...sideR);
  if (side === 'top') return top;
  return pts;
}

/**
 * Loft: xs = array of x stations, section(x) → array of [y, z] (same length
 * for every x). materialFn(x, i, y, z) → material index (optional).
 * Returns BufferGeometry with smooth normals and physical UVs (meters/uvScale).
 */
export function loft(...a) { return made('loft.loft', loftNow, a); }
function loftNow(xs, section, { materialFn = null, uvScale = 1, flip = false } = {}) {
  const secs = xs.map((x) => section(x));
  const n = secs[0].length;
  const pos = new Float32Array(xs.length * n * 3);
  const uv = new Float32Array(xs.length * n * 2);
  for (let s = 0; s < xs.length; s++) {
    let acc = 0;
    for (let i = 0; i < n; i++) {
      const [y, z] = secs[s][i];
      const k = (s * n + i);
      pos[k * 3] = xs[s]; pos[k * 3 + 1] = y; pos[k * 3 + 2] = z;
      if (i > 0) { const [py, pz] = secs[s][i - 1]; acc += Math.hypot(y - py, z - pz); }
      uv[k * 2] = xs[s] / uvScale; uv[k * 2 + 1] = acc / uvScale;
    }
  }
  const groups = new Map();
  for (let s = 0; s < xs.length - 1; s++) {
    for (let i = 0; i < n - 1; i++) {
      const a = s * n + i, b = (s + 1) * n + i, c = (s + 1) * n + i + 1, d = s * n + i + 1;
      let m = 0;
      if (materialFn) {
        const xm = (xs[s] + xs[s + 1]) / 2;
        const [ya, za] = secs[s][i], [yb, zb] = secs[s][i + 1];
        m = materialFn(xm, i, (ya + yb) / 2, (za + zb) / 2);
      }
      if (m < 0) continue; // hole
      if (!groups.has(m)) groups.set(m, []);
      const g = groups.get(m);
      if (flip) g.push(a, d, b, b, d, c); else g.push(a, b, d, b, c, d);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  const idx = [];
  const keysSorted = [...groups.keys()].sort((a, b) => a - b);
  for (const m of keysSorted) {
    const start = idx.length;
    for (const i of groups.get(m)) idx.push(i);
    geo.addGroup(start, idx.length - start, m);
  }
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}

/** Sample x stations between a and b with roughly `step` spacing. */
export function stations(a, b, step = 0.02, extra = []) {
  const n = Math.max(2, Math.ceil(Math.abs(b - a) / step));
  const xs = [];
  for (let i = 0; i <= n; i++) xs.push(a + ((b - a) * i) / n);
  for (const e of extra) if (e > Math.min(a, b) && e < Math.max(a, b)) xs.push(e);
  return xs.sort((p, q) => p - q);
}

/**
 * Parametric surface patch: f(u, v) → [x, y, z], u/v in [0,1].
 * Returns BufferGeometry with smooth normals.
 */
export function patch(f, nu = 32, nv = 16, { flip = false, uvScale = 1 } = {}) {
  const pos = new Float32Array((nu + 1) * (nv + 1) * 3);
  const uv = new Float32Array((nu + 1) * (nv + 1) * 2);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const p = f(i / nu, j / nv); const k = j * (nu + 1) + i;
    pos[k * 3] = p[0]; pos[k * 3 + 1] = p[1]; pos[k * 3 + 2] = p[2];
    uv[k * 2] = (i / nu) * uvScale; uv[k * 2 + 1] = (j / nv) * uvScale;
  }
  const idx = [];
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 2, d = a + nu + 1;
    if (flip) idx.push(a, d, b, b, d, c); else idx.push(a, b, d, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/** Mirror a geometry across the X-Y plane (z → -z) and fix winding. */
export function mirrorZ(geo) {
  const g = geo.clone();
  g.scale(1, 1, -1);
  const idx = g.index;
  if (idx) {
    const a = idx.array;
    for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; }
    idx.needsUpdate = true;
  }
  g.computeVertexNormals();
  return g;
}

/** Arch height function: bottom edge rises over a wheel of center cx, radius R, axle height h. */
export function archY(x, cx, R, h, base) {
  const d = x - cx;
  if (Math.abs(d) >= R) return base;
  return Math.max(base, h + Math.sqrt(R * R - d * d));
}

/** Boxy Super Duty wheel arch: superellipse of half-width a, top height `top`, rising from `base`. */
export function archSE(x, cx, a, top, base, n = 3.2) {
  const d = Math.abs(x - cx) / a;
  if (d >= 1) return base;
  return base + (top - base) * Math.pow(1 - Math.pow(d, n), 1 / n);
}

/**
 * Sheet-metal skin as a smooth height field over the side view: z = zf(X, Y) for
 * X in [x0, x1], Y in [yb(X), yt(X)]. Each edge can roll inward (toward -z) with
 * radius r and continue as a flange f, so shut lines read as thin dark gaps and
 * panels never show a raw edge. Face rows are split at `creases` (fixed Y) and
 * clustered toward them, so crisp character lines land on a vertex row on every
 * column (no wavy / stair-stepped highlights). Returns an indexed geometry with
 * welded smooth normals; the face looks toward +z (mirror the mesh for -z).
 *   edges: { x0: {r, f}, x1: {r, f}, yb: {r, f}, yt: {r, f} } (omit = open edge)
 */
export function skinPanel({ x0, x1, yb, yt, zf, creases = [], edges = {}, du = 0.01, dv = 0.01, xBreaks = [] }) {
  const rollSteps = (e) => (e ? [[Math.PI / 2, e.f || 0], [Math.PI / 2, 0], [Math.PI * 3 / 8, 0], [Math.PI / 4, 0], [Math.PI / 8, 0]] : []);
  // ---- columns: [Xe (tangent point), dX, depth]
  const ex0 = edges.x0, ex1 = edges.x1;
  const fx0 = x0 + (ex0 ? ex0.r : 0), fx1 = x1 - (ex1 ? ex1.r : 0);
  const cols = [];
  for (const [th, f] of rollSteps(ex0)) cols.push([fx0, -ex0.r * Math.sin(th), ex0.r * (1 - Math.cos(th)) + f]);
  const n = Math.max(2, Math.ceil((fx1 - fx0) / du));
  const xs = [];
  for (let i = 0; i <= n; i++) xs.push(fx0 + ((fx1 - fx0) * i) / n);
  for (const b of xBreaks) if (b > fx0 + 1e-4 && b < fx1 - 1e-4) xs.push(b);
  xs.sort((a, b) => a - b);
  for (const x of xs) cols.push([x, 0, 0]);
  for (const [th, f] of rollSteps(ex1).reverse()) cols.push([fx1, ex1.r * Math.sin(th), ex1.r * (1 - Math.cos(th)) + f]);
  // ---- rows: functions of the column's Xe → [Ye, dY, depth]
  const eb = edges.yb, et = edges.yt;
  const segLen = (a, b) => Math.max(0, b - a);
  const xm = (fx0 + fx1) / 2;
  const yb0 = (X) => yb(X) + (eb ? eb.r : 0), yt0 = (X) => yt(X) - (et ? et.r : 0);
  const cr = creases.slice().sort((a, b) => a - b);
  const bounds = (X) => { const lo = yb0(X), hi = yt0(X); const c = cr.map((y) => Math.min(hi, Math.max(lo, y))); return [lo, ...c, hi]; };
  const nominal = bounds(xm);
  const segN = [];
  for (let k = 0; k < nominal.length - 1; k++) segN.push(Math.max(2, Math.ceil(segLen(nominal[k], nominal[k + 1]) / dv)));
  const rows = [];   // each: (X) => [Ye, dY, depth]
  for (const [th, f] of rollSteps(eb)) rows.push((X) => [yb0(X), -eb.r * Math.sin(th), eb.r * (1 - Math.cos(th)) + f]);
  for (let k = 0; k < segN.length; k++) {
    for (let i = k === 0 ? 0 : 1; i <= segN[k]; i++) {
      const t = i / segN[k], tc = t - (0.8 * Math.sin(2 * Math.PI * t)) / (2 * Math.PI);   // cluster toward both ends (creases)
      rows.push((X) => { const B = bounds(X); return [B[k] + (B[k + 1] - B[k]) * tc, 0, 0]; });
    }
  }
  for (const [th, f] of rollSteps(et).reverse()) rows.push((X) => [yt0(X), et.r * Math.sin(th), et.r * (1 - Math.cos(th)) + f]);
  // ---- grid
  const nu = cols.length, nv = rows.length;
  const pos = new Float32Array(nu * nv * 3), uv = new Float32Array(nu * nv * 2);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
    const [Xe, dX, du2] = cols[i];
    const [Ye, dY, dv2] = rows[j](Xe);
    const k = j * nu + i;
    pos[k * 3] = Xe + dX; pos[k * 3 + 1] = Ye + dY; pos[k * 3 + 2] = zf(Xe, Ye) - du2 - dv2;
    uv[k * 2] = Xe + dX; uv[k * 2 + 1] = Ye + dY;
  }
  const idx = [];
  for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
    const a = j * nu + i, b = a + 1, c = a + nu + 1, d = a + nu;
    idx.push(a, b, d, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}
