// Where a head can be inside the camper (walker rule 6: the camera is never inside anything that is drawn).
//
// Instead of a list of special places (nose slope, valance, bed header, pillows …) this looks at the geometry itself:
//   · everything that never moves is marked in a grid of 4 cm cells, triangle by triangle;
//   · parts that can move (found by posing every actuator open once and comparing) are tested where they are right now, as boxes in
//     their own frame: doors, lids, drawers, the TV.
// near(x, y, z, r) answers "is something within r of this point", clear(...) the nearest free height above or below one that isn't.
import * as THREE from 'three';
import { allActuators } from './anim.js';

const CELL = 0.04, _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

export class HeadSpace {
  /** box: { min, max } in rig space */
  constructor(root, box, inCut = null) {
    this.root = root; this.inCut = inCut;        // openings (doorway, windows, hatches) are cut out of the walls while drawing
    this.min = box.min.clone(); this.size = box.max.clone().sub(box.min); this.n = ['x', 'y', 'z'].map((k) => Math.ceil(this.size[k] / CELL));
    this.grid = new Uint8Array(this.n[0] * this.n[1] * this.n[2]); this.movers = []; this.ready = false;
  }
  static solid(m) {
    if (!m.isMesh || m.isInstancedMesh || m.userData.noPick || m.userData.qaIgnore) return false;
    const mt = Array.isArray(m.material) ? m.material[0] : m.material; if (!mt || mt.visible === false || mt.colorWrite === false || mt.blending === THREE.AdditiveBlending || (mt.transparent && mt.opacity < 0.05)) return false;
    return !!m.geometry?.attributes?.position;
  }
  build() { for (const _ of this._steps()) { /* all in one go */ } return this; }
  /** The same beside other work (main.js: while the graphics driver compiles), a few milliseconds at a time. */
  async buildBeside(pause, slice = 12) { let t = performance.now(); for (const _ of this._steps()) { if (this.ready) break; if (performance.now() - t > slice) { await pause(); t = performance.now(); } } return this; }
  *_steps() {
    this.movers = []; const { root } = this, t0 = performance.now(); root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert();
    // which meshes move at all?
    const before = new Map(); root.traverse((o) => { if (o.isMesh) before.set(o, o.matrixWorld.elements.slice()); });
    const acts = [...allActuators()]; for (const a of acts) { try { a.apply(a.easeFn(1), 1); } catch { /* a part that can't be posed now stays put */ } }
    root.updateMatrixWorld(true); const moving = new Set(); for (const [o, e] of before) { const q = o.matrixWorld.elements; for (let i = 0; i < 16; i++) if (Math.abs(q[i] - e[i]) > 1e-4) { moving.add(o); break; } }
    for (const a of acts) { try { a.apply(a.easeFn(a.raw), a.raw); } catch { /* as above */ } } root.updateMatrixWorld(true);
    const lo = this.min, hi = lo.clone().add(this.size), bb = new THREE.Box3(), shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    for (const [m] of before) {
      if (!HeadSpace.solid(m)) continue; const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox();
      if (moving.has(m)) { const s = g.boundingBox.getSize(_a), d = [s.x, s.y, s.z].sort((p, q) => p - q); if (d[2] > 0.08) this.movers.push({ m, bb: g.boundingBox, box: new THREE.Box3(), inv: new THREE.Matrix4(), r: g.boundingBox.getSize(_a).length() / 2 }); continue; }
      if (!shown(m)) continue; _m.multiplyMatrices(inv, m.matrixWorld); bb.copy(g.boundingBox).applyMatrix4(_m);
      if (bb.max.x < lo.x || bb.min.x > hi.x || bb.max.y < lo.y || bb.min.y > hi.y || bb.max.z < lo.z || bb.min.z > hi.z) continue;
      this._mark(g, _m, this.inCut && [m.material].flat()[0]?.userData?.cutMat ? this.inCut : null); yield;
    }
    this.ready = true; this.ms = performance.now() - t0;
  }
  _mark(g, m, inCut) {
    const P = g.attributes.position, I = g.index, n = I ? I.count : P.count, { min: lo } = this, [nx, ny, nz] = this.n, G = this.grid, e = m.elements;
    const X = new Float32Array(P.count * 3), raw = P.isBufferAttribute && P.itemSize === 3 && !P.normalized ? P.array : null; for (let i = 0; i < P.count; i++) { const x = raw ? raw[i * 3] : P.getX(i), y = raw ? raw[i * 3 + 1] : P.getY(i), z = raw ? raw[i * 3 + 2] : P.getZ(i); X[i * 3] = (e[0] * x + e[4] * y + e[8] * z + e[12] - lo.x) / CELL; X[i * 3 + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13] - lo.y) / CELL; X[i * 3 + 2] = (e[2] * x + e[6] * y + e[10] * z + e[14] - lo.z) / CELL; }
    const put = (x, y, z) => { const i = x | 0, j = y | 0, k = z | 0; if (x >= 0 && y >= 0 && z >= 0 && i < nx && j < ny && k < nz && !G[(i * ny + j) * nz + k] && !(inCut && inCut(_c.set(lo.x + x * CELL, lo.y + y * CELL, lo.z + z * CELL)))) G[(i * ny + j) * nz + k] = 1; }, ix = I ? I.array : null;
    for (let t = 0; t < n; t += 3) {
      const a = (ix ? ix[t] : t) * 3, b = (ix ? ix[t + 1] : t + 1) * 3, c = (ix ? ix[t + 2] : t + 2) * 3, ax = X[a], ay = X[a + 1], az = X[a + 2], ux = X[b] - ax, uy = X[b + 1] - ay, uz = X[b + 2] - az, vx = X[c] - ax, vy = X[c + 1] - ay, vz = X[c + 2] - az;
      if (Math.max(ax, X[b], X[c]) < 0 || Math.max(ay, X[b + 1], X[c + 1]) < 0 || Math.max(az, X[b + 2], X[c + 2]) < 0 || Math.min(ax, X[b], X[c]) > nx || Math.min(ay, X[b + 1], X[c + 1]) > ny || Math.min(az, X[b + 2], X[c + 2]) > nz) continue;
      const L = Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, (ux - vx) ** 2 + (uy - vy) ** 2 + (uz - vz) ** 2)), k = Math.min(400, Math.max(1, Math.ceil(L / 0.8)));      // sample points closer than a cell
      for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) { const p = i / k, q = j / k; put(ax + ux * p + vx * q, ay + uy * p + vy * q, az + uz * p + vz * q); }
    }
  }
  /** Call once per frame before asking: where the moving parts near (x, z) are now (as of the last drawn frame). */
  aim(x, y, z) {
    this.live = []; const inv = this.root.matrixWorld; _p.set(x, y, z).applyMatrix4(inv);
    for (const q of this.movers) { q.bb.getCenter(_a).applyMatrix4(q.m.matrixWorld); const k = Math.max(_b.setFromMatrixColumn(q.m.matrixWorld, 0).length(), _b.setFromMatrixColumn(q.m.matrixWorld, 1).length(), _b.setFromMatrixColumn(q.m.matrixWorld, 2).length()); if (_a.distanceTo(_p) > q.r * k + 1.9) continue; let vis = true; for (let p = q.m; p; p = p.parent) if (!p.visible) { vis = false; break; } if (!vis) continue; q.inv.copy(q.m.matrixWorld).invert().multiply(inv); q.k = k; q.box.copy(q.bb).applyMatrix4(_m.copy(q.inv).invert()); this.live.push(q); }
    return this;
  }
  /** Is anything drawn within r of this point (rig space)? fixed: leave out the parts that can move */
  near(x, y, z, r, fixed = false) {
    const { min: lo, n: [nx, ny, nz], grid: G } = this, fx = (x - lo.x) / CELL, fy = (y - lo.y) / CELL, fz = (z - lo.z) / CELL, R = r / CELL;
    const i0 = Math.max(0, Math.floor(fx - R)), i1 = Math.min(nx - 1, Math.floor(fx + R)), j0 = Math.max(0, Math.floor(fy - R)), j1 = Math.min(ny - 1, Math.floor(fy + R)), k0 = Math.max(0, Math.floor(fz - R)), k1 = Math.min(nz - 1, Math.floor(fz + R));
    for (let i = i0; i <= i1; i++) { const dx = Math.max(i - fx, fx - i - 1, 0); for (let j = j0; j <= j1; j++) { const dy = Math.max(j - fy, fy - j - 1, 0), d2 = R * R - dx * dx - dy * dy; if (d2 <= 0) continue; const row = (i * ny + j) * nz; for (let k = k0; k <= k1; k++) { if (!G[row + k]) continue; const dz = Math.max(k - fz, fz - k - 1, 0); if (dz * dz < d2) return true; } } }
    if (!fixed) for (const q of this.live || []) { const b = q.box; if (x < b.min.x - r || x > b.max.x + r || y < b.min.y - r || y > b.max.y + r || z < b.min.z - r || z > b.max.z + r) continue; _c.set(x, y, z).applyMatrix4(q.inv); if (q.bb.distanceToPoint(_c) * q.k < r) return true; }
    return false;
  }
  /** A free height for a head that wants to be at y: a little up or down if that does, else ducking, else (nothing below, as on a pillow) higher. */
  clear(x, y, z, r, lo, hi) {
    if (y <= hi && !this.near(x, y, z, r)) return y;
    for (let d = 0.01; d < 0.22; d += 0.01) { if (y - d >= lo && y - d <= hi && !this.near(x, y - d, z, r)) return y - d; if (y + d <= hi && !this.near(x, y + d, z, r)) return y + d; }
    for (let h = y - 0.22; h >= lo; h -= 0.01) if (h <= hi && !this.near(x, h, z, r)) return h;
    for (let h = y + 0.22; h <= hi; h += 0.01) if (!this.near(x, h, z, r)) return h;
    return null;
  }
}
