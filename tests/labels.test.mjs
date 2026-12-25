// Every small lettering of the cab can be read whole. The B&O on the door grilles was a flat label over a domed strip: half of it lay under the metal, "B&" and an arc were left
// (user, 2026-12-24). So: the ink of no label is cut off at the edge of its picture, and nothing lies in front of it, looked at along its own surface from 1 cm away.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

const CUT = { demisterLeaf: 'a pattern that fills its grille and runs under the frame', dashParting: 'no lettering: the fine line over the joint between dash and end piece, which runs on to both ends' };

test('no lettering in the cab is cut off or buried', { timeout: 200000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&only=truck&nomerge&nobatch&nolz&nowarm&noheat&nofast&nosplit'); t.after(() => rig.close());
  const r = await rig.page.evaluate(async () => {
    const app = window.__app, THREE = await import('/tests/three.mjs'), V3 = THREE.Vector3, mat = (await import('/src/truck/dash-kit.js')).labelMat(), cv = mat.map.image, W = cv.width, H = cv.height, px = cv.getContext('2d').getImageData(0, 0, W, H).data;
    const ink = (x, y) => px[(Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))) * 4 + 3], labels = [], solid = [], out = [], ray = new THREE.Raycaster(); ray.camera = app.camera;
    app.root.updateMatrixWorld(true); app.root.traverse((o) => { if (!o.isMesh || !o.geometry.attributes.position) return; for (let p = o; p; p = p.parent) if (!p.visible) return; if (o.material === mat) labels.push(o); else if (!o.material.transparent && o.material.visible !== false) solid.push([o, new THREE.Box3().setFromObject(o)]); });
    for (const o of labels) {
      const g = o.geometry, p = g.attributes.position, u = g.attributes.uv, ix = g.index, n = ix ? ix.count : p.count, box = new THREE.Box3().setFromObject(o).expandByScalar(0.012), near = solid.filter(([, b]) => b.intersectsBox(box)).map(([m]) => m), at = (k) => new V3().fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld);
      let u0 = 1, u1 = 0, v0 = 1, v1 = 0; for (let i = 0; i < u.count; i++) { u0 = Math.min(u0, u.getX(i)); u1 = Math.max(u1, u.getX(i)); v0 = Math.min(v0, u.getY(i)); v1 = Math.max(v1, u.getY(i)); }
      const x0 = Math.round(u0 * W), x1 = Math.round(u1 * W) - 1, y0 = Math.round((1 - v1) * H), y1 = Math.round((1 - v0) * H) - 1, side = o.matrixWorld.determinant() < 0 ? -1 : 1, S = Math.max(4, Math.min(24, Math.ceil(48 / Math.sqrt(n / 6)))), by = new Set(); let edge = 0, all = 0, under = 0;
      for (let x = x0; x <= x1; x++) edge += (ink(x, y0) > 60) + (ink(x, y1) > 60); for (let y = y0; y <= y1; y++) edge += (ink(x0, y) > 60) + (ink(x1, y) > 60);
      for (let t = 0; t < n; t += 3) { const k = [0, 1, 2].map((q) => (ix ? ix.getX(t + q) : t + q)), A = k.map(at), N = A[1].clone().sub(A[0]).cross(A[2].clone().sub(A[0])).normalize().multiplyScalar(side);
        for (let a = 0; a < S; a++) for (let b = 0; b < S - a; b++) { const s = (a + 0.33) / S, q = (b + 0.33) / S, w = 1 - s - q, x = w * u.getX(k[0]) + s * u.getX(k[1]) + q * u.getX(k[2]), y = w * u.getY(k[0]) + s * u.getY(k[1]) + q * u.getY(k[2]); if (ink(Math.floor(x * W), Math.floor((1 - y) * H)) < 128) continue; all++;
          ray.set(A[0].clone().multiplyScalar(w).addScaledVector(A[1], s).addScaledVector(A[2], q).addScaledVector(N, 0.010), N.clone().negate()); ray.far = 0.0099; const h = ray.intersectObjects(near, false)[0]; if (h) { under++; by.add(h.object.name || h.object.material.name); } } }
      out.push({ name: o.name, edge, all, under: all ? under / all : 1, by: [...by].join(', ') });
    }
    return out;
  });
  const bad = r.filter((q) => !CUT[q.name] && (q.edge > 4 || q.under > 0.01 || !q.all)).map((q) => `${q.name}: ${!q.all ? 'nothing on it' : q.edge > 4 ? `cut off at the edge of its picture (${q.edge} pixels)` : `${Math.round(q.under * 100)} % of it under ${q.by}`}`);
  console.log(`   ${r.length} labels looked at`); assert.ok(r.length > 60, 'labels found'); assert.equal(r.filter((q) => q.name === 'grilleMark').length, 4, 'a B&O on each door'); assert.deepEqual(bad, []);
});
