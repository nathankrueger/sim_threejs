// Stickers (materials with a negative polygonOffset) are drawn a little nearer than they lie, so that they do not flicker with the surface under them. From a few steps away that little is several
// millimetres, and whatever stands less than that above them disappears behind them: the raised silver "Ford" in the grille did (user, 2026-12-25: "lighting on ford badge is wrong and too dark").
// So: nothing raised may stand on a sticker. A field under raised letters is a solid face (mats.js, fordOvalMat).
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

// Looked at one by one: small fittings behind a hatch or on an appliance, which one only sees from close by (the pull is about 1 mm there), and glows that are meant to lie over everything.
const NEAR = /^(hatchBox\.|generator|fanPrint < fanKnobStem|sink\/|\?\/\? < rubberBlack|vinylCarbon < |markerSpill < )/;

test('nothing raised stands on a sticker', { timeout: 200000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&nomerge&nobatch&nolz&nowarm&noheat&nofast&nosplit'); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, THREE = await import('/tests/three.mjs'), V3 = THREE.Vector3, HIGH = 0.006, stickers = [], solid = [], out = [], ray = new THREE.Raycaster(); ray.camera = app.camera; app.root.updateMatrixWorld(true);
    app.root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || !o.geometry.attributes.position || Array.isArray(o.material)) return; for (let p = o; p; p = p.parent) if (!p.visible) return; const m = o.material; if (m.polygonOffset && m.polygonOffsetFactor < 0) stickers.push(o); else if (!m.transparent && m.colorWrite !== false) solid.push({ o, box: new THREE.Box3().setFromObject(o) }); });
    // where a sticker is clear, nothing is hidden: how much ink lies at a point of it
    const pics = new Map(), read = (tx) => { const i = tx?.source?.data; if (!i) return null; if (pics.has(i)) return pics.get(i); let d = null; try { const w = Math.min(512, i.width), h = Math.max(1, Math.round(i.height * w / i.width)), c = new OffscreenCanvas(w, h), g = c.getContext('2d'); g.drawImage(i, 0, 0, w, h); d = { w, h, px: g.getImageData(0, 0, w, h).data }; } catch { /* no picture to look at: counts as solid */ } pics.set(i, d); return d; };
    const uvq = new THREE.Vector2(), look = (tx, u, v, ch) => { const d = read(tx); if (!d) return 1; uvq.set(u, v); tx.updateMatrix(); tx.transformUv(uvq); const w01 = (x) => x - Math.floor(x); return d.px[(Math.min(d.h - 1, Math.floor(w01(uvq.y) * d.h)) * d.w + Math.min(d.w - 1, Math.floor(w01(uvq.x) * d.w))) * 4 + ch] / 255; };
    const ink = (m, u, v) => (m.transparent || m.alphaTest ? m.opacity * (m.map ? look(m.map, u, v, 3) : 1) * (m.alphaMap ? look(m.alphaMap, u, v, 1) : 1) : 1);
    for (const o of stickers) {
      const g = o.geometry, p = g.attributes.position, ix = g.index, n = (ix ? ix.count : p.count) / 3, U = g.attributes.uv, box = new THREE.Box3().setFromObject(o).expandByScalar(HIGH), near = solid.filter((q) => q.box.intersectsBox(box)).map((q) => q.o); if (!near.length) { out.push({ name: o.name, by: {} }); continue; }
      const at = (i) => new V3().fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld), by = {}, side = o.matrixWorld.determinant() < 0 ? -1 : 1, per = Math.max(1, Math.ceil(240 / n)), jump = Math.max(1, Math.floor(n / 240)); let all = 0;
      for (let t = 0; t < n; t += jump) { const A = [at(t * 3), at(t * 3 + 1), at(t * 3 + 2)], N = A[1].clone().sub(A[0]).cross(A[2].clone().sub(A[0])); if (N.lengthSq() < 1e-16) continue; N.normalize().multiplyScalar(side);
        for (let k = 0; k < per; k++) { let a = ((k + 1) * 0.7548777) % 1, b = ((k + 1) * 0.5698403) % 1; if (a + b > 1) { a = 1 - a; b = 1 - b; } if (U) { const k3 = [0, 1, 2].map((q) => (ix ? ix.getX(t * 3 + q) : t * 3 + q)), c = 1 - a - b, mix = (f) => c * f.call(U, k3[0]) + a * f.call(U, k3[1]) + b * f.call(U, k3[2]); if (ink(o.material, mix(U.getX), mix(U.getY)) < 0.25) continue; } else if (ink(o.material, 0.5, 0.5) < 0.25) continue; all++;
          const P = A[0].clone().multiplyScalar(1 - a - b).addScaledVector(A[1], a).addScaledVector(A[2], b); ray.set(P.addScaledVector(N, HIGH), N.clone().negate()); ray.far = HIGH - 0.00035; const h = ray.intersectObjects(near, false).find((q) => q.face && q.face.normal.clone().transformDirection(q.object.matrixWorld).dot(N) * (q.object.matrixWorld.determinant() < 0 ? -1 : 1) > 0.5);
          if (h) { const q = by[h.object.name || h.object.material.name] ||= [0, 0]; q[0]++; q[1] = Math.max(q[1], HIGH - h.distance); } } }
      for (const k in by) by[k] = [+(by[k][0] / all).toFixed(3), +(by[k][1] * 1000).toFixed(1)]; out.push({ name: o.name || o.material.name || (o.parent?.name || o.parent?.parent?.name || '?') + '/?', by });
    }
    return out;
  });
  const bad = r.flatMap((q) => Object.entries(q.by).filter(([k, [share]]) => share > 0.02 && !NEAR.test(`${q.name} < ${k}`)).map(([k, [share, mm]]) => `${q.name} < ${k}: ${Math.round(share * 100)} % of the sticker, up to ${mm} mm above it`));
  console.log(`   ${r.length} stickers looked at`); assert.ok(r.length > 40, 'stickers found'); assert.deepEqual([...new Set(bad)], []);
});

// "light sits next to fan not on top of it" (owner, 2026-12-29): the bath's lamp lay 3.5 cm over the plate of the fan. What is screwed to the ceiling has its own piece of it: lamps, fans' plates, the air conditioner, the skylight's frame
test('lamps, fans and all else on the ceiling lie beside each other, never on each other', { timeout: 100000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&nomerge&only=camperExterior,camperInterior'); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, THREE = await import('/tests/three.mjs'); app.root.updateMatrixWorld(true); const inv = app.root.matrixWorld.clone().invert(), L = [], b = new THREE.Box3(), mm = (v) => Math.round(v * 1000);
    app.root.traverse((o) => { if (!/^(twinDome|fanGarnish\..*|acCeilingHousing|hekiInnerFrame)$/.test(o.name)) return; const box = new THREE.Box3(); o.traverse((q) => { if (q.isMesh && !q.material.transparent) box.union(b.setFromObject(q, true).applyMatrix4(inv)); }); L.push({ name: `${o.name} at ${((box.min.x + box.max.x) / 2).toFixed(2)}, ${((box.min.z + box.max.z) / 2).toFixed(2)}`, box }); });
    const bad = [], near = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const A = L[i].box, B = L[j].box, gap = Math.max(A.min.x - B.max.x, B.min.x - A.max.x, A.min.z - B.max.z, B.min.z - A.max.z); if (A.min.y > B.max.y + 0.05 || B.min.y > A.max.y + 0.05) continue; if (gap < 0) bad.push(`${L[i].name} lies ${mm(-gap)} mm over ${L[j].name}`); else if (gap < 0.03) near.push(`${L[i].name} and ${L[j].name}: ${mm(gap)} mm apart`); }
    return { n: L.length, names: L.map((q) => q.name), bad, near };
  });
  console.log(`   ${r.n} fittings; close neighbours: ${r.near.join('; ') || 'none'}`); assert.ok(r.n >= 10, r.names.join(', ')); assert.deepEqual(r.bad, []);
});
