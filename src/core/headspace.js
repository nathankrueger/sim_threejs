// Where a head can be, in the camper and round the rig (walker rule 6: the camera is never inside anything that is drawn).
//
// Instead of a list of special places (nose slope, valance, bed header, pillows, mirrors, jacks …) this looks at the geometry itself:
//   · everything that never moves is marked in grids of 4 cm cells, triangle by triangle: one for the room, one for the outside, both kept to where a head can come;
//   · parts that can move (found by posing every actuator the other way once and comparing) are tested where they are right now: doors, lids, drawers, trays, the TV, the truck's
//     doors, hood and mirrors. Each as a box in its own frame, or, where most of that box is air (an awning's cloth and arms), as cells in its own frame;
//   · where a cabinet's door, lid or drawer lies when it is shut stays closed to the head when it is open: you look in from in front of it, never with your head inside.
// near(x, y, z, r) answers "is something within r of this point", clear(...) the nearest free height above or below one that isn't, body(...) whether a part
// that moves is in the way of the walker's body.
import * as THREE from 'three';
import { allActuators, posed } from './anim.js';
import { allFronts } from './clash.js';

const CELL = 0.04, _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();
const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

const scaleOf = ({ elements: e }) => Math.max(Math.hypot(e[0], e[1], e[2]), Math.hypot(e[4], e[5], e[6]), Math.hypot(e[8], e[9], e[10]));

/** Is this rectangle, seen from above, wholly covered by columns? */
const behind = (C, x0, z0, x1, z1) => {
  if (x1 - x0 < 1e-6 || z1 - z0 < 1e-6) return true; const c = C.find(({ min, max }) => min.x < x1 && max.x > x0 && min.z < z1 && max.z > z0); if (!c) return false; const a = Math.max(x0, c.min.x), b = Math.min(x1, c.max.x);
  return behind(C, x0, z0, a, z1) && behind(C, b, z0, x1, z1) && behind(C, a, z0, b, Math.min(z1, c.min.z)) && behind(C, a, Math.max(z0, c.max.z), b, z1);
};

/** Cells that hold a piece of a surface. */
class Cells {
  constructor(min, max) { this.min = min.clone(); this.n = ['x', 'y', 'z'].map((k) => Math.max(1, Math.ceil((max[k] - min[k]) / CELL))); this.max = max.clone(); this.cells = new Uint8Array(this.n[0] * this.n[1] * this.n[2]); }
  meets(b) { const { min: lo, max: hi } = this; return b.max.x >= lo.x && b.min.x <= hi.x && b.max.y >= lo.y && b.min.y <= hi.y && b.max.z >= lo.z && b.min.z <= hi.z; }
  /** Marks a shape placed by matrix m. out(x, y, z): leave this point out (cut out of a wall while drawing) · hidden(x, z): nobody gets there. A generator: big shapes take several slices. */
  *mark(g, m, out = null, hidden = null) {
    const P = g.attributes.position, I = g.index, n = I ? I.count : P.count, { min: lo } = this, [nx, ny, nz] = this.n, G = this.cells, e = m.elements;
    const X = new Float32Array(P.count * 3), raw = P.isBufferAttribute && P.itemSize === 3 && !P.normalized ? P.array : null, H = hidden && new Uint8Array(P.count);
    for (let i = 0; i < P.count; i++) { const x = raw ? raw[i * 3] : P.getX(i), y = raw ? raw[i * 3 + 1] : P.getY(i), z = raw ? raw[i * 3 + 2] : P.getZ(i), wx = e[0] * x + e[4] * y + e[8] * z + e[12], wz = e[2] * x + e[6] * y + e[10] * z + e[14]; X[i * 3] = (wx - lo.x) / CELL; X[i * 3 + 1] = (e[1] * x + e[5] * y + e[9] * z + e[13] - lo.y) / CELL; X[i * 3 + 2] = (wz - lo.z) / CELL; if (H) H[i] = hidden(wx, wz); }
    const put = (x, y, z) => { const i = x | 0, j = y | 0, k = z | 0; if (x >= 0 && y >= 0 && z >= 0 && i < nx && j < ny && k < nz && !G[(i * ny + j) * nz + k] && !(out && out(_c.set(lo.x + x * CELL, lo.y + y * CELL, lo.z + z * CELL)))) G[(i * ny + j) * nz + k] = 1; }, ix = I ? I.array : null;
    for (let t = 0, w = 0; t < n; t += 3) {
      if (++w > 20000) { w = 0; yield; }
      const p0 = ix ? ix[t] : t, p1 = ix ? ix[t + 1] : t + 1, p2 = ix ? ix[t + 2] : t + 2; if (H && H[p0] && H[p0] === H[p1] && H[p0] === H[p2]) continue;
      const a = p0 * 3, b = p1 * 3, c = p2 * 3, ax = X[a], ay = X[a + 1], az = X[a + 2], ux = X[b] - ax, uy = X[b + 1] - ay, uz = X[b + 2] - az, vx = X[c] - ax, vy = X[c + 1] - ay, vz = X[c + 2] - az;
      if (Math.max(ax, X[b], X[c]) < 0 || Math.max(ay, X[b + 1], X[c + 1]) < 0 || Math.max(az, X[b + 2], X[c + 2]) < 0 || Math.min(ax, X[b], X[c]) > nx || Math.min(ay, X[b + 1], X[c + 1]) > ny || Math.min(az, X[b + 2], X[c + 2]) > nz) continue;
      const L = Math.sqrt(Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz, (ux - vx) ** 2 + (uy - vy) ** 2 + (uz - vz) ** 2)), k = Math.min(400, Math.max(1, Math.ceil(L / 0.8)));      // sample points closer than a cell
      for (let i = 0; i <= k; i++) for (let j = 0; j <= k - i; j++) { const p = i / k, q = j / k; put(ax + ux * p + vx * q, ay + uy * p + vy * q, az + uz * p + vz * q); }
    }
  }
  near(x, y, z, r) {
    const { min: lo, n: [nx, ny, nz], cells: G } = this, fx = (x - lo.x) / CELL, fy = (y - lo.y) / CELL, fz = (z - lo.z) / CELL, R = r / CELL;
    const i0 = Math.max(0, Math.floor(fx - R)), i1 = Math.min(nx - 1, Math.floor(fx + R)), j0 = Math.max(0, Math.floor(fy - R)), j1 = Math.min(ny - 1, Math.floor(fy + R)), k0 = Math.max(0, Math.floor(fz - R)), k1 = Math.min(nz - 1, Math.floor(fz + R));
    for (let i = i0; i <= i1; i++) { const dx = Math.max(i - fx, fx - i - 1, 0); for (let j = j0; j <= j1; j++) { const dy = Math.max(j - fy, fy - j - 1, 0), d2 = R * R - dx * dx - dy * dy; if (d2 <= 0) continue; const row = (i * ny + j) * nz; for (let k = k0; k <= k1; k++) { if (!G[row + k]) continue; const dz = Math.max(k - fz, fz - k - 1, 0); if (dz * dz < d2) return true; } } }
    return false;
  }
}

export class HeadSpace {
  /** box: the room, { min, max, below: ahead of below.x nothing under below.y belongs to it (the truck's cab) } in rig space · around: the same for the ground round the rig · columns: [{ min, max }] seen from above, where the walls of the truck and the camper keep everybody out */
  constructor(root, box, inCut = null, around = null, columns = []) {
    this.root = root; this.inCut = inCut;        // openings (doorway, windows, hatches) are cut out of the walls while drawing
    this.room = new Cells(box.min, box.max); this.below = box.below; this.around = around && new Cells(around.min, around.max); this.columns = columns; this.faces = new Cells(box.min, box.max); this.grid = this.room.cells; this.movers = []; this.ready = false;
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
    this.movers = []; const { root, room, around, below } = this, t0 = performance.now(); root.updateMatrixWorld(true); const inv = root.matrixWorld.clone().invert();
    // the places of the cabinets' fronts, shut
    const F = allFronts(), ajar = F.filter((f) => f.act.raw); for (const f of ajar) f.act.apply(f.act.easeFn(0), 0); if (ajar.length) root.updateMatrixWorld(true);
    for (const f of F) { const L = []; f.node.traverse((m) => { if (HeadSpace.solid(m) && shown(m)) L.push(m); }); for (const m of L) yield* this.faces.mark(m.geometry, new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld)); }
    // which meshes move at all, or change their shape (an awning's cloth)?
    const before = new Map(); root.traverse((o) => { if (o.isMesh) before.set(o, [o.matrixWorld.elements.slice(), o.geometry, o.geometry?.attributes?.position?.version]); });
    const acts = [...allActuators()]; for (const a of acts) { const to = a.raw > 0.5 ? 0 : 1; try { a.apply(a.easeFn(to), to); } catch { /* a part that can't be posed now stays put */ } }
    root.updateMatrixWorld(true); const moving = new Set(), soft = new Set(); for (const [o, [e, g, v]] of before) { const q = o.matrixWorld.elements; if (o.geometry !== g || g?.attributes?.position?.version !== v) { moving.add(o); soft.add(o); } else for (let i = 0; i < 16; i++) if (Math.abs(q[i] - e[i]) > 1e-4) { moving.add(o); break; } }
    for (const a of acts) { try { a.apply(a.easeFn(a.raw), a.raw); } catch { /* as above */ } } root.updateMatrixWorld(true);
    const follows = (o) => { for (let p = o; p; p = p.parent) if (p.userData.dyn) return true; return false; }; for (const [o] of before) if (follows(o)) moving.add(o);       // those that only follow their actuator in the next picture (awnings, exterior/merge.js markDynamic)
    const bb = new THREE.Box3(), C = this.columns, column = (x, z) => { for (let i = 0; i < C.length; i++) { const { min, max } = C[i]; if (x > min.x && x < max.x && z > min.z && z < max.z) return i + 1; } return 0; };
    for (const [m] of before) {
      if (!HeadSpace.solid(m)) continue; const g = m.geometry; if (!g.boundingBox) g.computeBoundingBox();
      if (moving.has(m) || !shown(m)) { const e = m.matrixWorld.elements, s = g.boundingBox.getSize(_a), d = Math.max(s.x * Math.hypot(e[0], e[1], e[2]), s.y * Math.hypot(e[4], e[5], e[6]), s.z * Math.hypot(e[8], e[9], e[10])); if (!(d <= 0.03) || soft.has(m) || g.boundingBox.isEmpty()) this.movers.push({ ...this._mover(m), soft: soft.has(m) }); continue; }
      _m.multiplyMatrices(inv, m.matrixWorld); bb.copy(g.boundingBox).applyMatrix4(_m); const at = _m.clone(), cut = this.inCut && [m.material].flat()[0]?.userData?.cutMat ? this.inCut : null;
      if (room.meets(bb) && !(below && bb.min.x > below.x && bb.max.y < below.y)) { yield* room.mark(g, at, cut); yield; }
      if (around?.meets(bb) && !behind(C, bb.min.x, bb.min.z, bb.max.x, bb.max.z)) { yield* around.mark(g, at, cut, column); yield; }
    }
    for (const q of this.movers) if (shown(q.m) && q.m.geometry.attributes.position.count) { this._shape(q); q.k = scaleOf(q.m.matrixWorld); this._fill(q); yield; }       // now, not when somebody walks up to them
    this.ready = true; this.ms = performance.now() - t0;
  }
  _mover(m) {
    let tread = false; for (let p = m; p; p = p.parent) if (p.userData.tread) tread = true;                                     // steps: what the feet stand on is no wall for the legs
    return { m, tread, bb: null, g: null, v: -1, wait: 0, cells: undefined, box: new THREE.Box3(), inv: new THREE.Matrix4(), r: 0, far: 0, k: 1 };
  }
  /** What a part looks like in its own frame: again when its shape has changed; an awning that is on its way out changes it in every picture, so then only now and then. */
  _shape(q, busy) {
    const g = q.m.geometry, P = g.attributes.position; if (q.g === g && (q.v === P.version || (busy && q.wait-- > 0))) return; q.wait = q.v < 0 ? 0 : 10; q.g = g; q.v = P.version; const first = !q.bb && !q.soft && !P.version && g.boundingBox; q.bb = first ? g.boundingBox.clone() : new THREE.Box3().setFromBufferAttribute(P); q.r = q.bb.isEmpty() ? 0 : q.bb.getSize(_a).length() / 2; q.far = q.bb.isEmpty() ? 0 : Math.hypot(Math.max(-q.bb.min.x, q.bb.max.x), Math.max(-q.bb.min.y, q.bb.max.y), Math.max(-q.bb.min.z, q.bb.max.z)); q.cells = undefined;
  }
  /** A part whose box is mostly air is looked at in cells (worked out when somebody comes near it for the first time). What lies inside a closed shape counts as solid. */
  _fill(q) {
    q.cells = null; const s = q.bb.getSize(new THREE.Vector3()).multiplyScalar(q.k), m = new THREE.Matrix4().makeScale(q.k, q.k, q.k); if (Math.min(s.x, s.y, s.z) < 0.09) return;      // a leaf, a slat, a knob: the box is as good
    const lo = q.bb.min.clone().multiplyScalar(q.k).subScalar(CELL), hi = q.bb.max.clone().multiplyScalar(q.k).addScalar(CELL), c = new Cells(lo, hi); for (const _ of c.mark(q.g, m)) { /* all at once */ }
    const G = c.cells, [nx, ny, nz] = c.n, L = [0], sx = ny * nz; G[0] = 2; while (L.length) { const i = L.pop(), x = (i / sx) | 0, y = ((i / nz) | 0) % ny, z = i % nz; if (x > 0 && !G[i - sx]) { G[i - sx] = 2; L.push(i - sx); } if (x < nx - 1 && !G[i + sx]) { G[i + sx] = 2; L.push(i + sx); } if (y > 0 && !G[i - nz]) { G[i - nz] = 2; L.push(i - nz); } if (y < ny - 1 && !G[i + nz]) { G[i + nz] = 2; L.push(i + nz); } if (z > 0 && !G[i - 1]) { G[i - 1] = 2; L.push(i - 1); } if (z < nz - 1 && !G[i + 1]) { G[i + 1] = 2; L.push(i + 1); } }
    let full = 0; for (let i = 0; i < G.length; i++) { G[i] = G[i] === 2 ? 0 : 1; full += G[i]; } if (full < G.length * 0.4) q.cells = c;
  }
  /** Call once per step before asking: where the moving parts near (x, y, z) are now (as of the last drawn frame). Nothing has moved and you neither: the last answer still holds. */
  aim(x, y, z, reach = 1.9) {
    const A = (this.aimed ||= { n: -1, left: 0, p: new THREE.Vector3(1e9, 0, 0), reach: 0 }); if (this.live && A.n === posed.n && A.left-- > 0 && A.reach >= reach && A.p.distanceToSquared(_p.set(x, y, z)) < 0.06) return this;
    const busy = A.n !== posed.n; A.left = busy ? 1 : 12; A.n = posed.n; A.p.set(x, y, z); A.reach = reach;                    // once more after the last movement (it is drawn after this), and every 12th step for the few parts that move without an actuator
    this.live = []; const inv = this.root.matrixWorld; _p.set(x, y, z).applyMatrix4(inv); reach += 0.25;
    for (const q of this.movers) {
      const e = q.m.matrixWorld.elements, dx = e[12] - _p.x, dy = e[13] - _p.y, dz = e[14] - _p.z, w = q.far * q.k * 1.01 + reach; if (q.g === q.m.geometry && q.v === q.g.attributes.position?.version && dx * dx + dy * dy + dz * dz > w * w) continue;       // most are far away
      if (!q.m.geometry?.attributes?.position) continue; this._shape(q, busy); if (q.bb.isEmpty()) continue; const M = q.m.matrixWorld; q.bb.getCenter(_a).applyMatrix4(M); const k = scaleOf(M); if (_a.distanceTo(_p) > q.r * k + reach || !shown(q.m)) continue;
      if (Math.abs(q.k - k) > 1e-4) { q.k = k; q.cells = undefined; } if (q.cells === undefined) this._fill(q);
      q.inv.copy(M).invert().multiply(inv); q.box.copy(q.bb).applyMatrix4(_m.copy(q.inv).invert()); this.live.push(q);
    }
    return this;
  }
  _touches(q, x, y, z, r) {
    const b = q.box; if (x < b.min.x - r || x > b.max.x + r || y < b.min.y - r || y > b.max.y + r || z < b.min.z - r || z > b.max.z + r) return false; _c.set(x, y, z).applyMatrix4(q.inv);
    return q.cells ? q.cells.near(_c.x * q.k, _c.y * q.k, _c.z * q.k, r) : q.bb.distanceToPoint(_c) * q.k < r;
  }
  /** Is anything drawn within r of this point (rig space)? fixed: leave out the parts that can move, and their places */
  near(x, y, z, r, fixed = false) {
    if (this.room.near(x, y, z, r) || this.around?.near(x, y, z, r)) return true;
    if (fixed) return false; if (this.faces.near(x, y, z, r)) return true;
    for (const q of this.live || []) if (this._touches(q, x, y, z, r)) return true;
    return false;
  }
  /** Is a part that moves (an open door, a tray) in the way of a body that stands here from height y0 to y1? */
  body(x, y0, y1, z, r) {
    for (const q of this.live || []) { if (q.tread || q.box.max.y < y0 || q.box.min.y > y1) continue; const a = Math.max(y0, q.box.min.y), b = Math.min(y1, q.box.max.y), n = Math.ceil((b - a) / 0.1) || 1; for (let i = 0; i <= n; i++) if (this._touches(q, x, a + (b - a) * i / n, z, r)) return true; }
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
