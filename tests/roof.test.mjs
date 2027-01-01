// Everything on the camper's roof must lie on it. The roof is bent: a low gable, a step, shoulders that fall outward, a rounded edge. Parts built flat
// hovered over it after its shape had been measured anew (the plumbing vents' flanges by up to 3 cm; user, 2026-12-24). Every part near the roof is taken
// apart into its connected pieces; all along a piece's rim the lowest point within a good centimetre must touch the shell's own surface or another part (2 mm).
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

const OVERHANG = {          // hang over the roof on purpose, and what carries them
  acShroud: 'the cover ends 1 to 3 cm above the roof all round (6251); the base under it closes the gap',
  rayzarBase: 'the bowl stands on its feet (6251)',
  rayzarBracket: 'the feet reach out from the bowl, 2 to 5 cm over the roof, and end on straps and plates that lie on it (6251, 5614)',
  solarFrame: 'a panel stands on its Z-brackets, 1 to 8 cm over the roof; the long ones hang down over the shoulder (5614, 5683, 9458). The brackets themselves are looked at',
};

let rig; test.before(async () => { rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&nomerge&only=camperExterior'); }, { timeout: 100000 }); test.after(() => rig?.close());

test('no part of the outer skin counts as indoors', { timeout: 100000 }, async () => {      // it would be lit like the room and turn black: core/zones.js, lzShell
  const bad = await rig.page.evaluate(async () => {
    const app = window.__app, { Vector3 } = await import('/tests/three.mjs'), q = new Vector3(), { CAMPER: C } = await import('/src/layout.js'), out = []; app.root.updateMatrixWorld(true);
    app.parts.camperExterior.group.traverse((o) => { if (o.name !== 'camperShell') return; const p = o.geometry.attributes.position;
      for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld); const zone = app.zoneOf(q); app.root.worldToLocal(q); if (zone !== 1 || [0, -0.004, 0.004].some((d) => app.pointInCut({ x: q.x + d, y: q.y, z: q.z })) || q.y < C.wingBottomY + 0.09 && Math.abs(q.z) < C.basementHalfWidth) continue; out.push(q.toArray().map((v) => v.toFixed(3)).join(', ')); } });      // where the basement stands in front of it nobody sees it
    return out;
  });
  assert.equal(bad.length, 0, `${bad.length} points of the shell, for example at ${bad.slice(0, 6).join(' · ')}`);
});

test('nothing on the roof hovers over it', { timeout: 100000 }, async () => {
  const r = await rig.page.evaluate(async (skip) => {
    const app = window.__app, THREE = await import('/tests/three.mjs'), root = app.parts.camperExterior.group, inv = new THREE.Matrix4(), M = new THREE.Matrix4(), v = new THREE.Vector3(); app.root.updateMatrixWorld(true); inv.copy(app.root.matrixWorld).invert();
    const S = 0.03, X1 = 2.70, NEAR = 0.030, OK = 0.002, shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
    // triangles by the square of the roof they lie over
    const grid = () => new Map(), put = (G, a, b, c, id) => { const lo = (k) => Math.floor(Math.min(a[k], b[k], c[k]) / S), hi = (k) => Math.floor(Math.max(a[k], b[k], c[k]) / S); for (let i = lo(0); i <= hi(0); i++) for (let j = lo(2); j <= hi(2); j++) { const k = i * 4096 + j; (G.get(k) || G.set(k, []).get(k)).push([a, b, c, id]); } };
    const over = (G, x, z, f) => { for (const [a, b, c, id] of G.get(Math.floor(x / S) * 4096 + Math.floor(z / S)) || []) { const d = (b[2] - c[2]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[2] - c[2]); if (Math.abs(d) < 1e-13) continue; const u = ((b[2] - c[2]) * (x - c[0]) + (c[0] - b[0]) * (z - c[2])) / d, w = ((c[2] - a[2]) * (x - c[0]) + (a[0] - c[0]) * (z - c[2])) / d, q = 1 - u - w; if (u > -1e-5 && w > -1e-5 && q > -1e-5) f(u * a[1] + w * b[1] + q * c[1], id); } };
    const points = (o) => { M.multiplyMatrices(inv, o.matrixWorld); const p = o.geometry.attributes.position; return Array.from({ length: p.count }, (_, i) => v.fromBufferAttribute(p, i).applyMatrix4(M).toArray()); }, corners = (o) => { const ix = o.geometry.index; return ix ? ix.array : Array.from({ length: o.geometry.attributes.position.count }, (_, i) => i); };
    const roof = grid(), parts = grid(), pieces = []; let shell; root.traverse((o) => { if (o.name === 'camperShell') shell = o; });
    { const P = points(shell), I = corners(shell); for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [P[I[i]], P[I[i + 1]], P[I[i + 2]]]; if (Math.max(a[1], b[1], c[1]) > 3) put(roof, a, b, c, 0); } }
    const height = (x, z) => { let y = -Infinity; over(roof, x, z, (h) => { if (h > y) y = h; }); return y; };
    root.traverse((o) => {
      if (!o.isMesh || !o.geometry?.attributes?.position || !shown(o) || /^(camperShell|shellLining|camperBasement|basementSkin|inner|ceiling|nose|bed|wing|aisle)/.test(o.name)) return;
      if ([o.material].flat()[0]?.colorWrite === false) return;      // throws a shadow and is never seen
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const bb = o.geometry.boundingBox.clone().applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)); if (bb.max.y < 3.2 || bb.min.x > X1) return;
      const P = points(o), I = corners(o), id = new Map(), key = P.map((p) => { const k = p.map((q) => Math.round(q * 2e4)).join(); if (!id.has(k)) id.set(k, id.size); return id.get(k); }), up = [...id.keys()].map((_, i) => i), find = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
      for (let i = 0; i < I.length; i += 3) { up[find(key[I[i]])] = find(key[I[i + 1]]); up[find(key[I[i + 1]])] = find(key[I[i + 2]]); }
      let name = ''; for (let p = o; p && p !== root && !name; p = p.parent) name = p.name; const mine = new Map(), at = (i) => { const k = find(key[i]); if (!mine.has(k)) { mine.set(k, { id: pieces.length, name: o.name || `${name} (${o.material.name || o.geometry.type})`, tube: o.geometry.type === 'TubeGeometry', P: [] }); pieces.push(mine.get(k)); } return mine.get(k); };
      P.forEach((p, i) => at(i).P.push(p)); for (let i = 0; i < I.length; i += 3) put(parts, P[I[i]], P[I[i + 1]], P[I[i + 2]], at(I[i]).id);
    });
    const out = [], worst = {}; let n = 0;
    for (const c of pieces) {
      if (skip.includes(c.name)) continue; const b = new THREE.Box3().setFromPoints(c.P.map((p) => v.fromArray(p).clone())), cx = (b.min.x + b.max.x) / 2, cz = (b.min.z + b.max.z) / 2, low = new Map(), far = Array(24).fill(0), dir = (p) => Math.floor((Math.atan2(p[2] - cz, p[0] - cx) / Math.PI / 2 + 1.01) * 24) % 24, off = (p) => Math.hypot(p[0] - cx, p[2] - cz), W = 0.012, cell = (p) => Math.floor(p[0] / W) * 4096 + Math.floor(p[2] / W); let min = Infinity;
      for (const p of c.P) { if (p[0] > X1 || app.pointInCut({ x: p[0], y: height(p[0], p[2]), z: p[2] })) continue; const g = p[1] - height(p[0], p[2]), k = cell(p); if (!Number.isFinite(g)) continue; min = Math.min(min, g); if (!(low.get(k)?.g <= g)) low.set(k, { g, p }); far[dir(p)] = Math.max(far[dir(p)], off(p)); }
      const near = (k) => { let m = null; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { const q = low.get(k + i * 4096 + j); if (q && (!m || q.g < m.g)) m = q; } return m; }, rim = new Set(c.P.filter((p) => off(p) > far[dir(p)] - 0.010).map(cell)), L = [...new Set([...rim].map(near))].filter((q) => q && q.g < 0.040); if (!L.length || min > NEAR) continue; n++;
      if (/sealant/i.test(c.name) && Math.max(...c.P.map((p) => p[1] - height(p[0], p[2]))) < 0.002) out.push(`${c.name} at ${cx.toFixed(2)}, ${cz.toFixed(2)} is sunk into the roof`);
      for (const q of c.tube ? [L.reduce((a, e) => (e.g < a.g ? e : a))] : L) { if (q.g <= OK) { if (q.g > (worst[c.name] ?? -1)) worst[c.name] = q.g; continue; } let held = false; for (const [ex, ez] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]]) over(parts, q.p[0] + ex / 1000, q.p[2] + ez / 1000, (y, id) => { if (id !== c.id && y > q.p[1] - 0.0025 && y < q.p[1] + 0.012) held = true; }); if (held) continue;      // stands on another part or is sunk into it
        out.push(`${c.name} hovers ${(q.g * 1000).toFixed(1)} mm over the roof at x ${q.p[0].toFixed(3)}, z ${q.p[2].toFixed(3)}`); }
    }
    const per = {}; for (const s of out) { const k = s.split(' hovers')[0].split(' at')[0], g = +(s.match(/hovers ([\d.]+)/)?.[1] ?? 0); if (!per[k] || g > per[k][0]) per[k] = [g, s, (per[k]?.[2] || 0) + 1]; else per[k][2]++; }
    return { n, out: Object.values(per).sort((a, b) => b[0] - a[0]).map(([, s, m]) => `${s} (${m} places)`), worst: Object.entries(worst).map(([k, g]) => `${k} ${(g * 1000).toFixed(1)}`) };
  }, Object.keys(OVERHANG));
  console.log(`   ${r.n} pieces near the roof; largest gap of those that touch it, mm: ${r.worst.join(', ')}`); assert.ok(r.n > 60, `only ${r.n} pieces found`); assert.deepEqual(r.out, []);
});

test('with their lids shut, nothing of the roof shows in the mouths of the fans', { timeout: 100000 }, async () => {      // the bath fan's white curb did: a bright sliver between dark blades (owner, 808)
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, { pickAt } = await import('/src/core/pickat.js'), cam = app.camera, seen = {}, gauze = {}; let n = 0; app.root.updateMatrixWorld(true);
    app.root.traverse((o) => { if (/^fanScreen(\.bath)?$/.test(o.name)) gauze[o.name] = o; });
    for (const [id, o] of Object.entries(gauze)) { const mid = app.root.worldToLocal(cam.position.clone().setFromMatrixPosition(o.matrixWorld)), R = o.geometry.parameters?.radius || 0.1455;
      for (let k = 0; k < 8; k++) for (const [far, y] of [[0.25, 2.75], [0.42, 2.85], [0.55, 2.95]]) { // eyes round about and below, inside the walls
        const e = mid.clone().set(mid.x + far * Math.cos(k * Math.PI / 4 + 0.2), y, mid.z + far * Math.sin(k * Math.PI / 4 + 0.2)); if (e.z < -1.10) continue; cam.position.copy(app.root.localToWorld(e)); const eye = o.worldToLocal(cam.position.clone()), away = Math.atan2(-eye.z, -eye.x);
        // through the gauze, toward the far side of its rim: there one looks along the throat's edge
        for (const q of [0.60, 0.70, 0.78, 0.85, 0.91, 0.96]) for (let i = -6; i <= 6; i++) { const a = away + i * 0.17; cam.lookAt(o.localToWorld(eye.clone().set(q * R * Math.cos(a), 0, q * R * Math.sin(a)))); cam.updateMatrixWorld(true); n++;
          const h = pickAt(app, 0, 0, { solid: true }); if (h && /Curb|Flange|[sS]ealant|Shell|Frame/.test(h.name)) { const s = `${id}: ${h.name}`; seen[s] = (seen[s] || 0) + 1; } }
      } }
    return { n, fans: Object.keys(gauze), seen };
  });
  assert.equal(r.fans.length, 2); assert.ok(r.n > 2500, `only ${r.n} looks`); assert.deepEqual(r.seen, {});
});
