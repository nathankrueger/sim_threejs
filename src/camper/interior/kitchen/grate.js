// Furrion cooktop parts from close-ups 3098–3101: the one-piece cast grate (seven rows of rounded openings, a well with
// eight fingers over every burner), the polished burner rings and their FURRION caps.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

const W = 0.505, D = 0.395, HALF = 0.0036, BEVEL = 0.0028;                 // half bar width before the rounded edge adds BEVEL
const COLS = [0.041, 0.0975, 0.173, 0.227];                                // bars left and right of the centre line
const ROWS = [0.044, 0.101, 0.148, 0.216, 0.286, 0.346];                   // bars, measured from the back edge

/** contour lines of f = 0 over the grate as closed loops (marching squares, linear interpolation) */
function contours(f, nx, ny, step) {
  const v = new Float32Array((nx + 1) * (ny + 1)); for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) v[j * (nx + 1) + i] = f((i - nx / 2) * step, (j - ny / 2) * step);
  const next = new Map(), pt = new Map(), at = (i, j) => v[j * (nx + 1) + i];
  const edge = (i, j, k) => { // k 0: along x from (i,j); 1: along y
    const id = 2 * (j * (nx + 1) + i) + k; if (!pt.has(id)) { const a = at(i, j), b = k ? at(i, j + 1) : at(i + 1, j), t = a / (a - b); pt.set(id, [(i + (k ? 0 : t) - nx / 2) * step, (j + (k ? t : 0) - ny / 2) * step]); } return id; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = at(i, j) < 0, b = at(i + 1, j) < 0, c = at(i + 1, j + 1) < 0, d = at(i, j + 1) < 0, s = a | b << 1 | c << 2 | d << 3; if (!s || s === 15) continue;
    const S = () => edge(i, j, 0), E = () => edge(i + 1, j, 1), N = () => edge(i, j + 1, 0), Wt = () => edge(i, j, 1);
    const seg = (p, q) => next.set(p, q);                                                            // metal on the left
    ({ 1: () => seg(S(), Wt()), 2: () => seg(E(), S()), 3: () => seg(E(), Wt()), 4: () => seg(N(), E()), 5: () => { seg(S(), Wt()); seg(N(), E()); }, 6: () => seg(N(), S()), 7: () => seg(N(), Wt()),
      8: () => seg(Wt(), N()), 9: () => seg(S(), N()), 10: () => { seg(E(), S()); seg(Wt(), N()); }, 11: () => seg(E(), N()), 12: () => seg(Wt(), E()), 13: () => seg(S(), E()), 14: () => seg(Wt(), S()) })[s]();
  }
  const loops = []; while (next.size) { const start = next.keys().next().value, L = []; let p = start; while (next.has(p)) { L.push(pt.get(p)); const q = next.get(p); next.delete(p); p = q; } if (L.length > 8) loops.push(L); }
  return loops;
}
function simplify(L, tol) { // closed Douglas–Peucker
  const n = L.length, keep = new Uint8Array(n); let far = 0, dm = 0; for (let i = 1; i < n; i++) { const d = Math.hypot(L[i][0] - L[0][0], L[i][1] - L[0][1]); if (d > dm) { dm = d; far = i; } } keep[0] = keep[far] = 1;
  const rec = (a, b) => { let m = -1, md = tol; const A = L[a], B = L[b % n], ux = B[0] - A[0], uy = B[1] - A[1], l = Math.hypot(ux, uy) || 1e-9; for (let i = a + 1; i < b; i++) { const d = Math.abs((L[i][0] - A[0]) * uy - (L[i][1] - A[1]) * ux) / l; if (d > md) { md = d; m = i; } } if (m > 0) { keep[m] = 1; rec(a, m); rec(m, b); } };
  rec(0, far); rec(far, n); const out = [];
  for (let i = 0; i < n; i++) if (keep[i]) { const p = L[i], q = out[out.length - 1]; if (!q || Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.0004) out.push(p); }   // near-duplicate points make the triangulator leave gaps
  if (Math.hypot(out[0][0] - out[out.length - 1][0], out[0][1] - out[out.length - 1][1]) < 0.0004) out.pop(); return out;
}

/** burners: [{ x, d (from the back edge), r }]. Geometry lies flat, top at y = 0, x across, z from the back edge (−D/2) to the front. */
export function grateGeometry(burners) {
  const seg = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, t = Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy))); return Math.hypot(x - ax - t * dx, y - ay - t * dy); };
  const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k / 4; };
  const hx = W / 2 - 0.0065, hy = D / 2 - 0.0065, F = [];
  for (const b of burners) for (const base of [0, 90, 180, 270]) for (const s of [-1, 1]) { const a = (base + s * 24) * Math.PI / 180, c = Math.cos(a), q = Math.sin(a), y = b.d - D / 2; F.push([b, b.x + c * 0.094, y + q * 0.094, b.x + c * (b.r - 0.004), y + q * (b.r - 0.004)]); }
  const f = (x, y) => {
    let d = 1; const K = 0.017, qx = Math.abs(x) - hx + 0.012, qy = Math.abs(y) - hy + 0.012;
    d = Math.abs(Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 0.012) - HALF - 0.0008;               // outer rim
    for (const c of COLS) d = smin(d, seg(Math.abs(x), y, c, -hy, c, hy) - HALF, K);
    for (const r of ROWS) d = smin(d, seg(x, y, -hx, r - D / 2, hx, r - D / 2) - HALF, K);
    for (const b of burners) d = -smin(-d, -(b.r + 0.0085 - Math.hypot(x - b.x, y - (b.d - D / 2))), 0.006);                              // the burner wells
    for (const [b, ax, ay, bx, by] of F) if (Math.hypot(x - b.x, y - (b.d - D / 2)) < 0.11) d = smin(d, seg(x, y, ax, ay, bx, by) - HALF - 0.0004, 0.010);
    return Math.max(d, Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 0.012 - HALF - 0.0008);                // straight outer edge
  };
  const step = 0.0016, loops = contours(f, Math.ceil(W / step) + 4, Math.ceil(D / step) + 4, step).map((L) => simplify(L, 0.00016));
  const area = (L) => { let a = 0; for (let i = 0; i < L.length; i++) { const [x0, y0] = L[i], [x1, y1] = L[(i + 1) % L.length]; a += x0 * y1 - x1 * y0; } return a / 2; };
  loops.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
  const v2 = (L) => L.map(([x, y]) => new THREE.Vector2(x, -y)), shape = new THREE.Shape(v2(loops[0])); for (const L of loops.slice(1)) shape.holes.push(new THREE.Path(v2(L)));
  let g = new THREE.ExtrudeGeometry(shape, { depth: 0.0065, bevelEnabled: true, bevelThickness: BEVEL, bevelSize: BEVEL, bevelSegments: 2 });
  g.rotateX(-Math.PI / 2); g.translate(0, -0.0065 - BEVEL, 0); g = toCreasedNormals(g, 1.0);
  return g;
}

let capTex = null;
function furrion() {
  if (capTex) return capTex;
  const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
  g.translate(128, 128); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 40px Arial'; g.letterSpacing = '7px';
  g.fillStyle = 'rgba(0,0,0,0.75)'; g.fillText('FURRION', 4, 2.5); g.fillStyle = 'rgba(92,94,98,0.75)'; g.fillText('FURRION', 3, -1); g.fillStyle = 'rgba(24,24,26,1)'; g.fillText('FURRION', 3, 1);   // cast letters: lit top edge, dark lower edge
  capTex = new THREE.CanvasTexture(c); capTex.colorSpace = THREE.SRGBColorSpace; capTex.anisotropy = 8; return capTex;
}
/** One burner at the origin, standing on the pan (y = 0): dark throat, polished flared ring, cast cap with a stepped rim. */
export function burnerMeshes(r, { polished, cast }) {
  const lathe = (pts, m) => { const o = new THREE.Mesh(new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 48), m); o.receiveShadow = true; return o; };
  const ring = lathe([[r + 0.016, -0.0005], [r + 0.0155, 0.0018], [r + 0.009, 0.0036], [r + 0.0045, 0.0075], [r + 0.0035, 0.0125], [r + 0.0005, 0.0138], [r - 0.003, 0.0125]], polished);
  const cap = lathe([[r - 0.004, 0.0120], [r + 0.0005, 0.0128], [r + 0.0012, 0.0150], [r + 0.0002, 0.0176], [r - 0.0022, 0.0186], [r - 0.0085, 0.0187], [r - 0.0100, 0.0176], [r - 0.0112, 0.0175], [r - 0.0126, 0.0184], [0, 0.0186]], cast); cap.castShadow = true;
  const name = new THREE.Mesh(new THREE.PlaneGeometry(2 * r - 0.018, 2 * r - 0.018).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: furrion(), transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  name.position.y = 0.0188; name.userData.noPick = true;
  return [ring, cap, name];
}
export const GRATE = { W, D };
