// Runs in the page (openings-*.test.mjs): opens everything that can be opened, one thing after another, and tries to get the walker's head into it.
// What counts as "inside" is worked out here from the drawn triangles themselves, on purpose without any help from src/core/headspace.js.
import * as THREE from './three.mjs';
import { activate as press, allInteractables, getInteractable as entry } from '/src/core/interact.js';
import { allActuators, tickActuators } from '/src/core/anim.js';
import { CAMPER as C, ZONES } from '/src/layout.js';

const app = window.__app, w = app.walk, I = C.interior, MT = C.bedPlatformY + ZONES.mattress.thickness, V = (x, y, z) => new THREE.Vector3(x, y, z), f2 = (v) => v.toArray().map((q) => +q.toFixed(2));
let seed = 7; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export const settle = () => { for (let i = 0, left = 12; i < 700 && left; i++) { if (!tickActuators(0.05)) left--; if (left % 3 === 0) for (const f of app.updaters) f(0.05, app.time); } app.root.updateMatrixWorld(true); };      // some parts follow their actuator only in the next picture (awnings)
const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
const drawn = (m) => { if (!m.isMesh || m.isInstancedMesh || m.userData.noPick || m.userData.qaIgnore || !m.geometry) return false; const t = [m.material].flat()[0]; return !(!t || t.visible === false || t.colorWrite === false || t.blending === THREE.AdditiveBlending || (t.transparent && t.opacity < 0.05)); };
const meshes = []; app.root.traverse((o) => { if (drawn(o)) meshes.push(o); });
const name = (o) => { for (let p = o; p; p = p.parent) if (p.name && !/^merged/.test(p.name)) return p.name; return o.name; }, st = (e) => String(e.state?.() ?? '');

/** The drawn triangles near a number of points, sorted into 10 cm cells: how far is a point from the nearest surface, does a line cross one? */
export class Near {
  constructor(points, list = meshes, place = (m) => m.matrixWorld) {
    const box = (this.box = new THREE.Box3().setFromPoints(points).expandByScalar(0.25)), S = box.getSize(V()), [nx, ny, nz] = (this.n = [S.x, S.y, S.z].map((v) => Math.ceil(v / 0.1) + 1)), used = (this.used = new Uint8Array(nx * ny * nz)), { min: lo, max: hi } = box; this.cells = new Map(); this.T = []; this.of = [];
    for (const p of points) { const i = Math.floor((p.x - lo.x) / 0.1), j = Math.floor((p.y - lo.y) / 0.1), k = Math.floor((p.z - lo.z) / 0.1); if (used[this._key(i, j, k)] === 2) continue; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) used[this._key(i + a, j + b, k + c)] ||= 1; used[this._key(i, j, k)] = 2; }
    const bb = new THREE.Box3(); for (const m of list) {
      const g = m.geometry, P = g.attributes.position; if (!P?.count || !shown(m)) continue; if (!g.boundingBox || m.userData.soft) g.computeBoundingBox(); if (!bb.copy(g.boundingBox).applyMatrix4(place(m)).intersectsBox(box)) continue;
      const E = place(m).elements, X = new Float32Array(P.count * 3), ix = g.index?.array, N = ix ? g.index.count : P.count, raw = P.isInterleavedBufferAttribute || P.normalized ? null : P.array; for (let i = 0, q = 0; i < P.count; i++, q += 3) { const x = raw ? raw[q] : P.getX(i), y = raw ? raw[q + 1] : P.getY(i), z = raw ? raw[q + 2] : P.getZ(i); X[q] = E[0] * x + E[4] * y + E[8] * z + E[12]; X[q + 1] = E[1] * x + E[5] * y + E[9] * z + E[13]; X[q + 2] = E[2] * x + E[6] * y + E[10] * z + E[14]; }
      const cut = [m.material].flat()[0]?.userData?.cutMat; for (let t = 0; t < N; t += 3) {
        const a = (ix ? ix[t] : t) * 3, b = (ix ? ix[t + 1] : t + 1) * 3, c = (ix ? ix[t + 2] : t + 2) * 3, ax = X[a], ay = X[a + 1], az = X[a + 2], bx = X[b], by = X[b + 1], bz = X[b + 2], cx = X[c], cy = X[c + 1], cz = X[c + 2];
        const x0 = Math.min(ax, bx, cx), x1 = Math.max(ax, bx, cx), y0 = Math.min(ay, by, cy), y1 = Math.max(ay, by, cy), z0 = Math.min(az, bz, cz), z1 = Math.max(az, bz, cz); if (x1 < lo.x || x0 > hi.x || y1 < lo.y || y0 > hi.y || z1 < lo.z || z0 > hi.z) continue;
        const f = (v, l, n) => Math.min(n - 1, Math.max(0, Math.floor((v - l) / 0.1))), i0 = f(x0, lo.x, nx), i1 = f(x1, lo.x, nx), j0 = f(y0, lo.y, ny), j1 = f(y1, lo.y, ny), k0 = f(z0, lo.z, nz), k1 = f(z1, lo.z, nz); let id = -1, px = 0, py = 0, pz = 0, d = 0; const small = i1 - i0 + j1 - j0 + k1 - k0 < 3;
        if (!small) { const ux = bx - ax, uy = by - ay, uz = bz - az, vx = cx - ax, vy = cy - ay, vz = cz - az; px = uy * vz - uz * vy; py = uz * vx - ux * vz; pz = ux * vy - uy * vx; const L = Math.hypot(px, py, pz) || 1; px /= L; py /= L; pz /= L; d = px * ax + py * ay + pz * az; }      // a big slanted one only goes into the cells its plane passes through
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) for (let k = k0; k <= k1; k++) { const q = this._key(i, j, k); if (!used[q] || (!small && Math.abs(px * (lo.x + i * 0.1 + 0.05) + py * (lo.y + j * 0.1 + 0.05) + pz * (lo.z + k * 0.1 + 0.05) - d) > 0.088)) continue;
          if (id < 0) { id = this.of.length; this.of.push(m, cut); this.T.push(ax, ay, az, bx, by, bz, cx, cy, cz); } const l = this.cells.get(q); if (l) l.push(id); else this.cells.set(q, [id]); }
      }
    }
  }
  _key(i, j, k) { return (i * this.n[1] + j) * this.n[2] + k; }
  _tri(id) { const o = id / 2 * 9; tri.a.fromArray(this.T, o); tri.b.fromArray(this.T, o + 3); tri.c.fromArray(this.T, o + 6); return tri; }
  /** the nearest surface within r (at most 10 cm) of p: { d, mesh } or null */
  dist(p, r) {
    const { min: lo } = this.box, seen = new Set(), F = (v, l) => Math.floor((v - l) / 0.1); let best = null;
    for (let i = F(p.x - r, lo.x); i <= F(p.x + r, lo.x); i++) for (let j = F(p.y - r, lo.y); j <= F(p.y + r, lo.y); j++) for (let k = F(p.z - r, lo.z); k <= F(p.z + r, lo.z); k++) for (const id of this.cells.get(this._key(i, j, k)) || []) {
      if (seen.has(id)) continue; seen.add(id); this._tri(id).closestPointToPoint(p, q1); const d = q1.distanceTo(p); if (d < r && (!best || d < best.d) && !(this.of[id + 1] && app.pointInCut?.(q1))) best = { d, mesh: this.of[id] };
    }
    return best;
  }
  /** what the straight line from a to b goes through */
  cross(a, b) {
    const L = a.distanceTo(b); if (L < 1e-6) return null; ray.origin.copy(a); ray.direction.subVectors(b, a).divideScalar(L); const { min: lo } = this.box, seen = new Set(), q = V();
    for (let s = 0, N = Math.ceil(L / 0.04); s <= N; s++) { q.copy(a).lerp(b, s / N); for (const id of this.cells.get(this._key(Math.floor((q.x - lo.x) / 0.1), Math.floor((q.y - lo.y) / 0.1), Math.floor((q.z - lo.z) / 0.1))) || []) { if (seen.has(id)) continue; seen.add(id); const t = this._tri(id), h = ray.intersectTriangle(t.a, t.b, t.c, false, q2); if (h && h.distanceTo(a) <= L && !(this.of[id + 1] && app.pointInCut?.(h))) return this.of[id]; } }
    return null;
  }
}
const tri = new THREE.Triangle(), q1 = V(), q2 = V(), ray = new THREE.Ray();

/** `tv.arm#2` is the third of the extra buttons of a control. */
const getInteractable = (id) => entry(id.split('#')[0]), activate = (id) => { const [a, k] = id.split('#'); return press(a, k === undefined ? -1 : +k); };
/** Every control, and those extra buttons that put a thing somewhere else (the generator on the ground, the TV on its arm). */
export const controls = () => allInteractables().flatMap((e) => [e.id, ...e.extra.flatMap((x, k) => (/^(move|in opening|face|half)/i.test(x.label) ? [`${e.id}#${k}`] : []))]);
/** Back to how it was: the same button again, or one of its other ones. */
const undo = (id, was) => { const e = getInteractable(id), s = () => st(e) !== was; for (const k of [id, id.split('#')[0], ...e.extra.map((_, i) => `${id.split('#')[0]}#${i}`)]) { if (!s()) return; activate(k); settle(); } };

/** Everything that moves when a control is used, found by using it. */
const pose = () => meshes.map((m) => [m.matrixWorld.elements.slice(), m.geometry, m.geometry.attributes.position?.version, shown(m)]), NONE = new THREE.Box3();
const boxOf = (m) => { const g = m.geometry; if (!g.attributes.position?.count) return NONE.clone(); if (!g.boundingBox || m.userData.soft) g.computeBoundingBox(); return g.boundingBox.clone().applyMatrix4(m.matrixWorld); };
export function open(id) {
  const e = getInteractable(id), before = pose(), boxes = meshes.map(boxOf), was = st(e); if (!activate(id)) return null; settle();
  const shut = new THREE.Box3(), now = new THREE.Box3(), bb = new THREE.Box3(), moved = []; let far = 0, big = 0, front = null, wide = 0;
  meshes.forEach((m, i) => { const [q, g, v, s] = before[i], p = m.matrixWorld.elements, soft = m.geometry !== g || m.geometry.attributes.position?.version !== v; if (soft) m.userData.soft = true; if (!soft && s === shown(m) && !p.some((x, k) => Math.abs(x - q[k]) > 1e-3)) return; bb.copy(boxOf(m)); if (bb.isEmpty() && boxes[i].isEmpty() || (s === shown(m) && bb.min.distanceTo(boxes[i].min) + bb.max.distanceTo(boxes[i].max) < 1e-3)) return; moved.push(m); if (s) shut.union(boxes[i]); if (shown(m)) now.union(bb);
    if (s && shown(m)) far = Math.max(far, bb.min.distanceTo(boxes[i].min), bb.max.distanceTo(boxes[i].max)); else if (![m.material].flat()[0].transparent) far = 1; if (s && shown(m)) { const z = boxes[i].getSize(q1).toArray().sort((a, b) => b - a), area = z[0] * z[1]; if (area > wide) { wide = area; front = { shut: boxes[i], now: bb.clone(), mesh: m }; } } big = Math.max(big, Math.max(...bb.getSize(q1).toArray())); });
  return { id, was, shut, now, moved, far, big, front };
}

const PASS = /^(door\.entry|door\.screen|bath\.door)$/;                     // doors one walks through
const FREE = /^(tv\.|dinette\.bed|bumper\.|jack|truck\.(boards|mirror)|awning|generator|rear\.|heki|fan\.|door\.)/;      // where these were there is only air once they have moved, not a box to look into
const inside = (b) => { const c = b.getCenter(V()); return c.x > I.xRear - 0.03 && c.x < C.noseTipX && Math.abs(c.z) < I.zRight + 0.03 && c.y > C.floorY - 0.3 && !(c.x > C.frontWallX && c.y < C.caboverUndersideY); };
/** Is it used from inside the camper? What stands in a compartment of the outer wall isn't, though it reaches in under the cabinets. */
export const indoors = (id) => { const L = getInteractable(id).targets, up = (o, f) => { for (let p = o; p; p = p.parent) if (f(p)) return true; return false; }; if (!L.length || L.some((t) => up(t, (p) => /^hatch\./.test(p.name)))) return false; return L.some((t) => up(t, (p) => p === app.parts.camperInterior.group)) || fits(where(id)); };
const fits = (b) => !!b && inside(b) && b.min.x > I.xRear - 0.06 && b.max.x < C.noseTipX && Math.max(-b.min.z, b.max.z) < I.zRight + 0.06;
const CAVES = new Map();

/** Where the eye may never be once this is open: behind the place its front had (the biggest of its parts). */
export function cavity(o) {
  if (PASS.test(o.id) || FREE.test(o.id) || !o.front) return null; const { shut, now } = o.front, s = shut.getSize(V()), d = now.getCenter(V()).sub(shut.getCenter(V())), b = shut.clone(), k = ['x', 'z'].filter((a) => s[a] < 0.35).sort((p, q) => s[p] - s[q])[0];
  if (k && Math.abs(d[k]) > 0.04) { if (d[k] > 0) b.min[k] -= 0.5; else b.max[k] += 0.5; } return b;
}

const HEAD = 0.102;      // no surface nearer to the eye than this: in its corners the picture's front plane lies up to 10.25 cm ahead (app.js _applyFov)
/** One walk: from a place toward a point, crouching or not, looking up, down or level; then stand up, stand still, and walk back out. Returns the eye's way and what went wrong with it so far. */
export function visit(id, { from, to, feet, crouch, dt, pitch, run }) {
  const p = app.camera.position, way = [], up = [], bad = [], how = `from ${from.map((v) => +v.toFixed(2))} ${crouch ? 'crouched' : 'standing'}, ${Math.round(1 / dt)} pictures a second${run ? ', running' : ''}`, eye = feet > 2 ? 0.45 : w.eye;
  app.setMode('walk', { pos: [from[0], feet + eye, from[1]], target: [to[0], feet + eye, to[1]] }); w.feet = feet; if (feet > 2) w.eyeNow = eye; w.joy = null; w.crouch = crouch; w.pitch = pitch; for (let i = 0; i < 15; i++) app._updateWalk(1 / 60); way.push(p.clone());
  const go = (joy, secs) => { w.joy = joy; for (let t = 0; t < secs; t += dt) { w.trail = []; app._updateWalk(dt); for (const q of w.trail.slice(0, -1)) way.push(V(...q)); way.push(p.clone()); up.push([p.x, p.y - w.feet, p.z, p.y]); } w.joy = null; w.trail = null; };
  go({ x: 0, y: -1, run }, Math.hypot(to[0] - from[0], to[1] - from[1]) / (run ? 6 : 3) / (crouch ? 0.45 : 1) + 0.5); const nearest = p.clone(); w.crouch = false; go(null, crouch ? 1.6 : 0.8);
  const a = p.clone(); go(null, 0.3); if (a.distanceTo(p) > 2e-3) bad.push(`${id}: the camera does not come to rest (${(a.distanceTo(p) * 1000).toFixed(1)} mm) at ${f2(p)}; ${how}`);
  a.copy(p); go({ x: 0, y: 1 }, 0.7); let far = Math.hypot(a.x - p.x, a.z - p.z); if (far < 0.12) for (const [x, y] of [[1, 0], [-1, 0], [0, -1]]) { const c = p.clone(); go({ x, y }, 0.7); far = Math.max(far, Math.hypot(c.x - p.x, c.z - p.z)); } if (far < 0.12) bad.push(`${id}: stuck at ${f2(p)} (${(far * 100).toFixed(0)} cm in any direction); ${how}`);
  if (!crouch) for (let i = 1; i < up.length; i++) { const a = up[i - 1], b = up[i]; if (Math.min(Math.abs(b[1] - a[1]), Math.abs(b[3] - a[3])) > 0.35 && Math.hypot(b[0] - a[0], b[2] - a[2]) < 0.2) { bad.push(`${id}: the eye jumps ${(100 * (b[1] - a[1])).toFixed(0)} cm above the feet at ${f2(p.clone().set(b[0], b[3], b[2]))}; ${how}`); break; } }      // the eye and its height above the feet: falling out of the door moves only the one, climbing onto the bed only the other
  w.crouch = false; w.pitch = 0; return { id, way, how, bad, nearest };
}
/** a claw, a screw head: the map leaves out what is under 3 cm; it may stick out of its door by up to 2 cm */
const tiny = (m) => Math.max(...boxOf(m).getSize(q2).toArray()) < 0.03;
/** Did the eye on its way go through anything, come too close to a surface, or get behind the face of the opening? The first such thing, or null; false if the walk began in something. */
export function judge(near, { id, way, how }, cav = null, min = HEAD) {
  for (let i = 0; i < way.length; i++) { const p = way[i], say = (what) => `${id}: ${what} at ${f2(p)}; ${how}`; if (i && p.distanceToSquared(way[i - 1]) < 1e-10) continue;
    const h = i ? near.cross(way[i - 1], p) : null; if (h) return say(`goes through ${name(h)}`); const d = near.dist(p, min); if (d && !(d.d > min - 0.02 && tiny(d.mesh))) return i ? say(`${(d.d * 100).toFixed(1)} cm from ${name(d.mesh)}`) : false; if ([cav].flat().some((c) => c?.containsPoint(p))) return i ? say('behind the face of its opening') : false; }
  return null;
}

/** Places to walk from, toward the middle of what is open (o.now) and of where it was (o.shut). */
export function approaches(o) {
  const u = o.shut.isEmpty() ? o.now.clone() : o.shut.clone().union(o.now), c = u.getCenter(V()), out = [], to = [o.shut, o.now].filter((b) => !b.isEmpty()).map((b) => { const q = b.getCenter(V()); return [q.x, q.z]; }); if (to.length > 1 && Math.hypot(to[0][0] - to[1][0], to[0][1] - to[1][1]) < 0.3) to.pop();
  if (indoors(o.id)) {
    const bed = c.x > 1.3, bath = /^bath\.(?!door)/.test(o.id) && c.z < -0.3, at = bed ? [[1.8, 0], [2.3, 0.3], [2.4, -0.35]] : bath ? [[-1.45, -0.62], [-1.2, -0.7]] : [[-1.75, 0.1], [-1.2, 0.12], [-0.7, 0.12], [-0.2, 0.15], [0.35, 0.15], [0.62, 0.15]];
    at.sort((a, b) => Math.hypot(a[0] - c.x, a[1] - c.z) - Math.hypot(b[0] - c.x, b[1] - c.z)); for (const a of at.slice(0, 3)) for (const t of to) out.push({ from: a, to: t, feet: bed ? MT : a[0] > 0.5 ? C.wingFloorY + 0.006 : C.floorY }); return out;
  }
  const deck = c.x < C.rearWallX + 0.1 && Math.abs(c.z) < 1.1, r = u.getSize(V()).setY(0).length() / 2 + 0.7;
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.2, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (x > -2.95 && x < 5.75 && Math.abs(z) < 1.5) continue; for (const t of to) out.push({ from: [x, z], to: t, feet: 0 }); }
  if (deck) for (const z of [-0.75, 0.1, 0.8]) for (const t of to) out.push({ from: [-2.45, z], to: t, feet: C.bumper.topY }); return out;
}

/** Open one thing, visit it from everywhere, shut it again. */
export function tryOne(id, { dts = [1 / 60, 0.2] } = {}) {
  const o = open(id), t0 = performance.now(); if (!o) return { id, not: String(getInteractable(id).enabled()) }; if (!o.moved.length && st(getInteractable(id)) === o.was) return { id, not: 'nothing happens', quiet: true }; const back = () => undo(id, o.was); if (!o.moved.length || o.far < 0.05 || o.big < 0.08) { back(); return { id, still: true }; }
  const walks = []; for (const a of approaches(o)) for (const crouch of [false, true]) for (const dt of dts) walks.push(visit(id, { ...a, crouch, dt, pitch: [0, 1.2, -1.2][walks.length % 3], run: walks.length % 4 === 3 })); const t1 = performance.now();
  const near = new Near(walks.flatMap((q) => q.way)), t2 = performance.now(), cav = cavity(o), bad = [], known = new Set(app._heads?.movers.map((q) => q.m)); for (const m of o.moved) if (shown(m) && !known.has(m) && !/^engineFan/.test(m.name) && Math.min(...[boxOf(m)].map((b) => (cav?.containsPoint(b.getCenter(q2)) ? 0 : Math.max(...b.getSize(q1).toArray())))) > 0.15) bad.push(`${id}: ${name(m)} moves and the head room does not know it`);
  CAVES.set(id, cav); let n = 0, closest = 9; for (const q of walks) { const r = judge(near, q, cav); if (r === false) continue; n++; if (r) bad.push(r); bad.push(...q.bad); closest = Math.min(closest, q.nearest.distanceTo(o.now.clampPoint(q.nearest, q2))); }
  back(); return { id, n, bad, closest: +closest.toFixed(2), was: o.was, now: st(getInteractable(id)), ms: [t1 - t0, t2 - t1, performance.now() - t2].map(Math.round) };
}

/** Stand in the way while something opens, and while it shuts again: it pushes you aside (at most you dip your head), it never goes through it. As in the page, a step of the parts, a step of the walker, a picture. */
export function swing(id, { dts = [1 / 60, 1 / 20] } = {}) {
  const o = open(id); if (!o) return { id, not: true }; const back = () => undo(id, o.was); back(); const e = getInteractable(id); if (!o.moved.length || o.far < 0.05 || o.big < 0.15 || st(e) !== o.was || !approaches(o).length) return { id, still: true };
  const c = o.now.getCenter(V()), s = o.shut.isEmpty() ? c : o.shut.getCenter(V()), dir = V(c.x - s.x, 0, c.z - s.z), bad = [], parts = o.moved.filter((m) => !m.userData.soft && Math.max(...m.geometry.boundingBox.getSize(V()).toArray()) > 0.05), M = new THREE.Matrix4(), ONE = new THREE.Matrix4(); if (dir.length() < 0.02) dir.set(0, 0, Math.sign(s.z) || 1); dir.normalize(); const side = V(-dir.z, 0, dir.x), p = app.camera.position, a = approaches(o)[0], r = o.now.getSize(V()).setY(0).length() / 2; let n = 0;
  const runs = [], ways = parts.map(() => []), note = (run) => { run.way.push(p.clone()); parts.forEach((m, i) => { m.updateWorldMatrix(true, false); ways[i][runs.length - 1].push(p.clone().applyMatrix4(M.copy(m.matrixWorld).invert())); }); };      // the eye as each part sees it
  for (const [k, [u, v]] of [[0.1, 0], [0.35, -0.15], [0.35, 0.2], [0.6, 0]].entries()) for (const crouch of [false, true]) { const dt = dts[(k + crouch) % dts.length];
    const at = o.now.getCenter(V()).addScaledVector(dir, (u - 0.3) * Math.max(0.5, r)).addScaledVector(side, v); app.setMode('walk', { pos: [at.x, a.feet + w.eye, at.z], target: [s.x, a.feet + w.eye, s.z] }); w.feet = a.feet; w.joy = null; w.crouch = crouch; for (let i = 0; i < 70; i++) app._updateWalk(1 / 60); if (p.distanceTo(q1.set(at.x, p.y, at.z)) > 0.5) continue; n++;
    for (const what of ['opens', 'shuts']) {
      const run = { way: [], how: `${id} ${what} on somebody ${crouch ? 'crouched' : 'standing'} at ${f2(p)}, ${Math.round(1 / dt)} pictures a second`, dt }; runs.push(run); for (const q of ways) q.push([]); note(run); activate(id); for (let i = 0, left = 6; i < 3 / dt && left; i++) { if (!tickActuators(dt)) left--; app._updateWalk(dt); note(run); }
      settle(); for (let i = 0; i < 1.2 / dt; i++) app._updateWalk(dt); const q = p.clone(); for (let i = 0; i < 12; i++) app._updateWalk(dt); if (q.distanceTo(p) > 2e-3) bad.push(`${run.how}: the camera does not come to rest afterwards (${(q.distanceTo(p) * 1000).toFixed(1)} mm)`);
    }
    w.crouch = false; if (st(e) !== o.was) back();
  }
  parts.forEach((m, i) => { const all = ways[i].flat(); if (!all.length) return; const near = new Near(all, [m], () => ONE); if (!near.of.length) return; ways[i].forEach((W, j) => W.forEach((q, k) => { const u = runs[j]; if (k && near.cross(W[k - 1], q)) u.worst = { d: -1, k, m }; const h = near.dist(q, u.dt > 0.04 ? 0.03 : 0.05); if (h && (!u.worst || h.d < u.worst.d)) u.worst = { d: h.d, k, m }; })); });
  for (const u of runs) { let go = 0; for (let i = 1; i < u.way.length; i++) go = Math.max(go, Math.hypot(u.way[i].x - u.way[i - 1].x, u.way[i].z - u.way[i - 1].z) / u.dt); if (u.worst) bad.push(`${u.how}: ${u.worst.d < 0 ? 'goes through the head' : `${(u.worst.d * 100).toFixed(1)} cm from the eye`} (${name(u.worst.m)}) when the eye was at ${f2(u.way[u.worst.k])}`); if (go > 7) bad.push(`${u.how}: throws you at ${go.toFixed(1)} m/s`); }
  app.root.updateMatrixWorld(true); return { id, n, bad };
}

/** With everything open at once: from one opening to the next for minutes, at every speed and rate of pictures, crouching and standing up anywhere. */
export function wander(ids, secs, at) {
  const C0 = [], goals = [], p = app.camera.position, list = []; let t = 0, last = null; const add = (o) => { goals.push(o.now.getCenter(V()), o.shut.isEmpty() ? o.now.getCenter(V()) : o.shut.getCenter(V())); const c = CAVES.get(o.id); if (c) C0.push(c); }; ids.forEach((o) => add(o));
  const start = () => { app.setMode('walk', { pos: [at[0], at[1] + w.eye, at[2]], target: [0, at[1] + w.eye, 0] }); w.feet = at[1]; w.joy = null; for (let i = 0; i < 40; i++) app._updateWalk(1 / 60); last = null; }; start();
  const bad = []; while (t < secs) {
    const g = goals[Math.floor(rnd() * goals.length)], dt = [1 / 60, 1 / 30, 1 / 20, 0.2][Math.floor(rnd() * 4)], run = rnd() < 0.25, long = 0.4 + rnd() * 1.6, way = last ? [last] : []; w.crouch = rnd() < 0.35; w.pitch = (rnd() - 0.5) * 2.6; w.yaw = rnd() < 0.7 ? Math.atan2(p.x - g.x, p.z - g.z) + (rnd() - 0.5) * 0.5 : rnd() * 6.283; w.joy = { x: 0, y: -1, run };
    for (let s = 0; s < long; s += dt) { w.trail = []; app._updateWalk(dt); for (const q of w.trail) way.push(V(...q)); way.push(p.clone()); } w.trail = null; t += long; last = p.clone(); list.push({ id: 'wandering', way, how: `${w.crouch ? 'crouched' : 'standing'}, ${Math.round(1 / dt)} pictures a second${run ? ', running' : ''}`, first: way.length > 0 });
    if (list.length % 25 === 0) { let far = 0; for (let k = 0; k < 8; k++) { const c = p.clone(); w.yaw = k * Math.PI / 4; w.joy = { x: 0, y: -1 }; for (let i = 0; i < 40; i++) app._updateWalk(1 / 60); far = Math.max(far, Math.hypot(c.x - p.x, c.z - p.z)); } if (far < 0.12) bad.push(`stuck at ${f2(p)}`); last = null; }
    if (Math.abs(p.z) > 5 || p.x < -6 || p.x > 8) start();
  }
  w.joy = null; w.crouch = false; const near = new Near(list.flatMap((q) => q.way)); for (const q of list) { const r = judge(near, q, C0); if (r) bad.push(r); } return { bad, legs: list.length, places: list.reduce((n, q) => n + q.way.length, 0) };
}

/** Where a control sits. */
export const where = (id) => { const b = new THREE.Box3(); for (const t of getInteractable(id).targets) b.expandByObject(t); return b.isEmpty() ? null : b; };
/** Opens all of these, one after another, and leaves them open. */
export function openAll(ids) {
  const was = new Map(ids.map((id) => [id, st(getInteractable(id))])), out = []; for (let k = 0; k < 2; k++) for (const id of ids) { if (st(getInteractable(id)) !== was.get(id)) continue; const o = open(id); if (o && o.moved.length && o.far > 0.05 && o.big > 0.08) out.push(o); }
  return (window.OPEN = out).map((o) => o.id);
}
export function shutAll() { for (const o of (window.OPEN || []).reverse()) undo(o.id, o.was); window.OPEN = []; }

/** Places the walker is put to rather than walks to: out of the truck on either side, and back from the orbit view, or from a page loaded again, to a spot where something stands by now. */
export function landings() {
  const bad = [], p = app.camera.position, free = (what) => { const near = new Near([p.clone()]), d = near.dist(p, HEAD); if (d) bad.push(`${what}: ${(d.d * 100).toFixed(1)} cm from ${name(d.mesh)} at ${f2(p)}`); };
  for (const seat of ['driver', 'passenger']) { app.setMode('seat', { pos: [2.64, 1.88, seat === 'driver' ? -0.42 : 0.42], target: [8, 1.6, 0] }); app._seat = seat; app.toggleTruckSeat(); w.joy = null; const door = `truck.door.${seat === 'driver' ? 'fl' : 'fr'}`; for (let i = 0; i < 240; i++) { if (i === 84 && /^open/i.test(st(getInteractable(door)))) activate(door); tickActuators(1 / 60); app._updateWalk(1 / 60); app.root.updateMatrixWorld(true); if (i % 6 === 0) free(`out of the ${seat}'s seat, ${(i / 60).toFixed(1)} s`); } settle(); for (const d of ['truck.door.fl', 'truck.door.fr']) if (/^open/i.test(st(getInteractable(d)))) { activate(d); settle(); } }
  app.setMode('walk', { pos: [1.06, 1.62, 1.72], target: [1.06, 1.6, 0] }); w.feet = 0; for (let i = 0; i < 60; i++) app._updateWalk(1 / 60); const stood = p.clone(); app.toggleWalk(); openAll(['hatch.propane', 'propane.tray']); app.toggleWalk(); app._updateWalk(1 / 60); free('back from the orbit view, the propane tray is out now'); if (p.distanceTo(stood) > 1.2) bad.push(`moved ${p.distanceTo(stood).toFixed(2)} m from where you stood`);
  shutAll(); return bad;
}
