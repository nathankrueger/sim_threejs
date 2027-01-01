// A part that stands out of the rig. The ledge in the knee panel once had one corner 9 m up: a tan pole went through dash and roof, and every other check found it in order (2026-12-25).
// At rest, with everything shut, every part that is drawn lies inside a box round the truck, round the camper from outside, round its rooms.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

// [from, to] in metres, a hand's breadth more than what stands furthest out: front plate, mirrors, antenna, rear deck, awnings rolled in
const ROOM = { truck: { x: [-1.40, 5.52], y: [-0.03, 2.13], z: [-1.47, 1.47] }, camperExterior: { x: [-3.15, 3.50], y: [-0.05, 3.80], z: [-1.45, 1.45] }, camperInterior: { x: [-2.12, 3.36], y: [1.35, 3.46], z: [-1.22, 1.22] }, tiedownTabs: { x: [-2.2, 1.6], y: [1.3, 1.75], z: [-1.32, 1.32] } };

test('no part stands out of the rig', { timeout: 200000 }, async (t) => {
  const rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&nomerge&nobatch&noweld'); t.after(() => rig.close());
  const parts = await rig.page.evaluate(async () => {
    const THREE = await import('/tests/three.mjs'), app = window.__app, v = new THREE.Vector3(), m = new THREE.Matrix4(), out = []; app.root.updateMatrixWorld(true); const inv = app.root.matrixWorld.clone().invert();
    for (const group of app.root.children.flatMap((g) => (g === app.camper ? g.children : g))) group.traverseVisible((o) => {
      const P = o.isMesh && !o.isInstancedMesh && o.geometry?.attributes?.position; if (!P?.count) return; m.multiplyMatrices(inv, o.matrixWorld);
      const box = new THREE.Box3(), I = o.geometry.index, n = I ? I.count : P.count; for (let i = 0; i < n; i++) box.expandByPoint(v.fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(m));
      if (!box.isEmpty()) out.push([group.name, [o.name, o.material?.name].filter(Boolean).join(' / ') || o.parent?.name || '?', box.min.toArray(), box.max.toArray()]);
    });
    return out;
  });
  assert.ok(parts.length > 1500, 'the rig is not there'); assert.deepEqual([...new Set(parts.map(([g]) => g))].sort(), Object.keys(ROOM).sort());
  const post = ([g, , , b]) => g === 'camperExterior' && b[2] < -3.6;                 // the campground's power post, 2.5 m beside the camper
  const outside = parts.filter((p) => !post(p) && ['x', 'y', 'z'].some((k, i) => p[2][i] < ROOM[p[0]][k][0] || p[3][i] > ROOM[p[0]][k][1]));
  assert.deepEqual(outside.map(([g, n, a, b]) => `${g}: ${n} reaches from ${a.map((c) => c.toFixed(2))} to ${b.map((c) => c.toFixed(2))}`), []);
});
