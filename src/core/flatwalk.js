// three.js walks through the whole tree of objects for every picture, and a frame has several: the main one, a mirror, a light probe. Of the rig's 4,500
// objects 1,950 are empty stand-ins of parts that were merged, 700 are groups, and most of the rest is out of sight. Here the question "what is in this
// picture?" is answered from one flat list, in the order of the tree, and three is handed only what it has to draw: for the length of its walk the scene
// has these few hundred objects for children. What is drawn, and in which order, stays the same; so does everything that asks the tree at other times.
// Not used for the sun's shadows (three has a walk of its own for them), while Explode is open, or when a comparison wants the plain way.
import * as THREE from 'three';
import { shown as vis } from './seenswitch.js';
import { mirrorState } from './mirrors.js';

const NONE = [];
/** at opacity 0 nothing of it reaches the picture (steam, drops, lamps' halos that wait for their moment) */
const clear = (m) => m.transparent === true && m.opacity === 0 && !m.depthWrite && (m.blending === THREE.NormalBlending || m.blending === THREE.AdditiveBlending) && !m.premultipliedAlpha && !m.transmission && !m.userData.ownShader && (m.isSpriteMaterial || m.isMeshBasicMaterial || m.isMeshStandardMaterial);

export function installFlatWalk(app) {
  const r = app.renderer, scene = app.scene, cull = app.detailCull, fast = app.fast; if (!cull || !fast?.nodes) return null;
  const M = new THREE.Matrix4(), crop = new THREE.Matrix4(), frames = Array.from({ length: 4 }, () => new THREE.Frustum()), P = new Float64Array(24), out = []; let depth = -1, away = null, version = -1;
  let list = [], up = null, keep = [], par = null, shown = new Uint8Array(0), draw = [], at = null, own = null, room = null, mask = null, stay = null, part = [], where = null, seenAt = -1, ball = new Float64Array(0), kids = [], fine = false, frame = -1;
  // what can matter for a picture: things to draw, lamps, and what they hang on
  const gather = () => {
    open.length = 0;      // places in the old list: when parts are taken away while others move (squares of land on the road) they pointed past the end of the new one, and the picture stopped for good (owner, 2026-12-31)
    ({ list, up, version } = fast.nodes()); const n = list.length, need = new Uint8Array(n); fine = true;
    const paints = (o) => (o.isMesh || o.isLine || o.isPoints || o.isSprite) && !(o.isMesh && !o.geometry?.attributes.position?.count && o.material?.visible === false && !o.isBatchedMesh);
    for (let i = n - 1; i >= 0; i--) { const o = list[i]; if (i && (paints(o) || o.isLight)) need[i] = 2; if (o.isLOD || (o.isGroup && o.renderOrder)) fine = false; if (need[i] && up[i] >= 0) need[up[i]] ||= 1; }
    const place = new Int32Array(n).fill(-1); keep = []; const p = []; for (let i = 0; i < n; i++) if (need[i]) { place[i] = keep.push(list[i]) - 1; p.push(up[i] < 0 ? -1 : place[up[i]]); } par = Int32Array.from(p); shown = new Uint8Array(keep.length);
    const D = []; draw = []; for (let i = 0; i < n; i++) if (need[i] === 2) { D.push(place[i]); draw.push(list[i]); } at = Int32Array.from(D); ball = new Float64Array(draw.length * 4); room = new Uint8Array(draw.length); mask = new Int32Array(draw.length); stay = new Uint8Array(draw.length); part = draw.map((o) => o._part || null); where = new Int32Array(n).fill(-1); { let d = 0; for (let i = 0; i < n; i++) if (need[i] === 2) where[i] = d++; } seenAt = -1; full = true;
    own = new Uint8Array(draw.length); draw.forEach((o, d) => { own[d] = o.isLight ? 3 : !o.isMesh || !o.frustumCulled || !o._cull || o._cull.own ? 1 : 0; }); kids = draw.filter((o) => o.children.length).map((o) => [o, o.children]);
  };
  // once a frame: the ball of every mesh and all else that is asked of it. While nothing is touched and no door moves, only of what moved, and of the others in turns
  let full = true; const learn = (d) => {
    const o = draw[d], k = d * 4; mask[d] = o.layers.mask; if (own[d]) return; const c = o._cull, l = o.geometry.boundingSphere; room[d] = c.room; stay[d] = c.keep ? 1 : 0; if (!l) { ball[k + 3] = 1e9; return; }
    const m = l.center; if (c.dirty || c.x !== m.x || c.y !== m.y || c.z !== m.z || c.r !== l.radius) { ball[k + 3] = 1e9; return; }      // moved or changed: detailcull.js works its ball out when it is asked; from the next look on it is here
    const b = c.ball; ball[k] = b.center.x; ball[k + 1] = b.center.y; ball[k + 2] = b.center.z; ball[k + 3] = b.radius; };
  const refresh = () => {
    const all = full || fast.all; full = false; app.batch?.tend?.(all, frame); for (const i of open) learn(i); open.length = 0;
    if (all) for (let d = 0; d < draw.length; d++) learn(d); else { for (let d = frame & 3; d < draw.length; d += 4) learn(d); for (const i of fast.dirtied) if (where[i] >= 0) { learn(where[i]); open.push(where[i]); } } fast.taken();
  }; const open = [];
  const back = () => { if (!away) return; scene.children = away; away = null; for (const k of kids) k[0].children = k[1]; cull.given = false; };
  const sync = () => { if (fast.version < 0) return false; if (version !== fast.version) gather(); if (!fine) return false; if (frame !== fast.frame) { frame = fast.frame; refresh(); } if (seenAt !== vis.version) { seenAt = vis.version; for (let i = 0; i < keep.length; i++) { const p = par[i]; shown[i] = (p < 0 || shown[p]) && keep[i].visible ? 1 : 0; } } return true; };
  const walk = (cam) => {
    if (!sync()) return;
    const F = frames[depth], want = cam.layers.mask, H = cull.hidden, T = cull.through, e = cull.cam, main = cull.main, noBath = cull.shut && (main || mirrorState.depth > 0), B = app.batch, k2 = (cull.k / cull.minPx) ** 2; M.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    // a mirror fills only its own part of the picture (scissor, mirrors.js): what lies outside it need not be drawn at all
    const t = r.getRenderTarget(), v = t?.viewport, c = t?.scissor; if (t?.scissorTest && c.z > 0 && c.w > 0) { const x0 = Math.max(-1, 2 * (c.x - v.x) / v.z - 1), x1 = Math.min(1, 2 * (c.x + c.z - v.x) / v.z - 1), y0 = Math.max(-1, 2 * (c.y - v.y) / v.w - 1), y1 = Math.min(1, 2 * (c.y + c.w - v.y) / v.w - 1);
      if (x1 > x0 && y1 > y0) M.premultiply(crop.set(2 / (x1 - x0), 0, 0, -(x1 + x0) / (x1 - x0), 0, 2 / (y1 - y0), 0, -(y1 + y0) / (y1 - y0), 0, 0, 1, 0, 0, 0, 0, 1)); }
    F.setFromProjectionMatrix(M, cam.coordinateSystem, cam.reversedDepth); app.batch?.frame?.(cam, F);
    for (let q = 0; q < 6; q++) { const p = F.planes[q]; P[q * 4] = p.normal.x; P[q * 4 + 1] = p.normal.y; P[q * 4 + 2] = p.normal.z; P[q * 4 + 3] = p.constant; }
    if (main) cull.fr ||= F;
    out.length = 0;
    next: for (let d = 0, k = 0; d < draw.length; d++, k += 4) {
      if (!(mask[d] & want) || !shown[at[d]]) continue; const s = ball[k + 3];
      if (own[d] === 0 && s < 1e8 && room[d] !== cull.spare) { // everything is known: the same questions as in detailcull.js, in the same order
        if (H[room[d]] || (noBath && room[d] === cull.bath)) continue; const x = ball[k], y = ball[k + 1], z = ball[k + 2]; for (let q = 0; q < 24; q += 4) if (P[q] * x + P[q + 1] * y + P[q + 2] * z + P[q + 3] < -s) continue next;
        const z2 = (x - e.x) ** 2 + (y - e.y) ** 2 + (z - e.z) ** 2, thru = main && !stay[d] && T[room[d]] === 1; if (!stay[d] && s * s * k2 <= z2) continue; if (thru && !cull.linedAt(x, y, z, s)) continue;
        const o = draw[d], p = part[d]; if (main) o._cull.at = cull.shot; if (p && B.quick(p, z2, F, thru ? cull.cones : null, e)) continue; if (!clear(o.material)) out.push(o); continue;
      }
      const o = draw[d]; if (own[d] < 3 && ((o.frustumCulled && !o.intersectsFrustum(F)) || clear(o.material))) continue; out.push(o);
    }
    away = scene.children; scene.children = out.slice(); for (const k of kids) { k[1] = k[0].children; k[0].children = NONE; } cull.given = true;
  };
  const render = r.render, before = scene.onBeforeRender, shadows = r.shadowMap, sun = shadows.render; let cam = null; const st = { on: true,
    /** interact.js: the first thing this ray meets that `counts`, or null. What the ray cannot reach before the best hit so far is not looked at. undefined: ask the plain way */
    first(ray, counts) {
      if (!st.on || fast.off || cull.exact || app.explode?.active || !sync()) return undefined; const { origin: o, direction: v } = ray.ray, L = near, want = ray.layers.mask; let n = 0;
      for (let d = 0, k = 0; d < draw.length; d++, k += 4) {
        if (own[d] === 3 || !(mask[d] & want) || !shown[at[d]]) continue; let t = 0; const s = ball[k + 3];
        if (own[d] === 0 && s < 1e8) { const x = ball[k] - o.x, y = ball[k + 1] - o.y, z = ball[k + 2] - o.z, a = x * v.x + y * v.y + z * v.z, q = s * s * 1.0001 - (x * x + y * y + z * z - a * a); if (q < 0) continue; const h = Math.sqrt(q); if (a + h < 0) continue; t = Math.max(0, a - h); if (t > ray.far) continue; }
        const e = L[n] ||= { d: 0, t: 0, s: 0 }; e.d = d; e.t = t; e.s = s; n++;
      }
      const C = L.slice(0, n).sort((a, b) => a.t - b.t || a.s - b.s); let best = null, bd = 0; const far = ray.far;      // round you: small things first, then the shells, of which only what is nearer counts
      for (const e of C) { if (best && e.t > best.distance) break; hits.length = 0; draw[e.d].raycast(ray, hits); for (const h of hits) if ((!best || h.distance < best.distance || (h.distance === best.distance && e.d < bd)) && counts(h)) { best = h; bd = e.d; } if (best) ray.far = best.distance; }
      ray.far = far; return best;
    } }, near = [], hits = [];
  r.render = function (s, c) { depth++; const was = cam; cam = s === scene && st.on && !fast.off && !cull.exact && cull.on && !app.explode?.active && !c.isArrayCamera && depth < 4 ? c : null; if (s === scene && !cam) full = true; try { return render.call(this, s, c); } finally { back(); cam = was; depth--; } };
  scene.onBeforeRender = function (rr, s, c, ...a) { before.call(this, rr, s, c, ...a); if (cam === c) walk(c); };
  shadows.render = function (...a) { back(); return sun.apply(this, a); };                       // the walk is over: three always asks for the shadows next
  return (app.flat = st);
}
