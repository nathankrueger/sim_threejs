// Entry door ↔ screen door clearance check (run headless or from the console):
//   const { checkEntryDoorClearance } = await import('/src/camper/exterior/doorcheck.js');
//   checkEntryDoorClearance(window.__app)
// Sweeps the main-door angle 0→open and, for each, the screen-door angle
// 0→door angle (the screen can never pass the door: it is clamped to it), plus
// the latched case (equal angles). For every screen mesh × door mesh pair whose
// oriented boxes overlap, every triangle edge of one is ray-tested against the
// other's triangles (both sides) — a hit means real interpenetration.
// Also reports the minimum gap between the two doors' facing planes when shut.
import * as THREE from 'three';
import { OBB } from 'three/addons/math/OBB.js';

function meshesUnder(o) {
  const out = [];
  o.traverse((m) => {
    if (!m.isMesh || !m.geometry?.attributes?.position) return;
    for (let p = m; p && p !== o.parent; p = p.parent) if (!p.visible) return;
    out.push(m);
  });
  return out;
}

function edgesHit(A, B, ray) {
  const pos = A.geometry.attributes.position, idx = A.geometry.index;
  const n = idx ? idx.count : pos.count;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), d = new THREE.Vector3();
  const sides = [B.material].flat().map((m) => m.side);
  [B.material].flat().forEach((m) => { m.side = THREE.DoubleSide; });
  let hit = null;
  try {
    for (let t = 0; t < n && !hit; t += 3) {
      for (let e = 0; e < 3 && !hit; e++) {
        const i0 = idx ? idx.getX(t + e) : t + e, i1 = idx ? idx.getX(t + ((e + 1) % 3)) : t + ((e + 1) % 3);
        a.fromBufferAttribute(pos, i0).applyMatrix4(A.matrixWorld);
        b.fromBufferAttribute(pos, i1).applyMatrix4(A.matrixWorld);
        const len = d.subVectors(b, a).length();
        if (len < 1e-6) continue;
        ray.set(a, d.divideScalar(len)); ray.near = 0.0004; ray.far = len - 0.0004;
        const h = ray.intersectObject(B, false)[0];
        if (h) hit = h.point.toArray().map((v) => +v.toFixed(4));
      }
    }
  } finally { [B.material].flat().forEach((m, i) => { m.side = sides[i]; }); }
  return hit;
}

export function checkEntryDoorClearance(app, { steps = 20 } = {}) {
  const root = app.camper.getObjectByName('entryDoor');
  const dp = root.getObjectByName('entryDoorPivot'), sp = root.getObjectByName('screenDoorPivot');
  const OPEN = root.userData.doorOpenAngle;
  const save = [dp.rotation.y, sp.rotation.y];
  const doorMeshes = meshesUnder(dp), scrMeshes = meshesUnder(sp);
  const ray = new THREE.Raycaster();
  const obb = (m) => { m.geometry.boundingBox || m.geometry.computeBoundingBox(); return new OBB().fromBox3(m.geometry.boundingBox).applyMatrix4(m.matrixWorld); };
  const failures = [];
  let configs = 0, pairTests = 0;
  try {
    for (let i = 0; i <= steps; i++) {
      for (let j = 0; j <= i; j++) {
        const td = (i / steps) * OPEN, ts = (j / steps) * OPEN; // j === i → latched together / resting on the door
        dp.rotation.y = td; sp.rotation.y = ts;
        root.updateMatrixWorld(true);
        configs++;
        const dO = doorMeshes.map(obb), sO = scrMeshes.map(obb);
        for (let s = 0; s < scrMeshes.length; s++) for (let d = 0; d < doorMeshes.length; d++) {
          if (!sO[s].intersectsOBB(dO[d], 1e-6)) continue;
          pairTests++;
          const at = edgesHit(scrMeshes[s], doorMeshes[d], ray) || edgesHit(doorMeshes[d], scrMeshes[s], ray);
          if (at) failures.push({ door: +(td).toFixed(3), screen: +(ts).toFixed(3), screenMesh: scrMeshes[s].name || scrMeshes[s].geometry.type, doorMesh: doorMeshes[d].name || doorMeshes[d].geometry.type, at });
        }
      }
    }
    // shut gap: closest door-mesh point to the screen's outward face plane (rear-wall frame, +Z outward)
    dp.rotation.y = 0; sp.rotation.y = 0; root.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), v = new THREE.Vector3();
    let scrOut = -Infinity, doorIn = Infinity;
    for (const m of scrMeshes) { const p = m.geometry.attributes.position; for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld).applyMatrix4(inv); scrOut = Math.max(scrOut, v.z); } }
    const slab = doorMeshes.filter((m) => m.geometry.type === 'ExtrudeGeometry' && m.material?.name === 'gelcoat');
    for (const m of slab) { const p = m.geometry.attributes.position; for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(m.matrixWorld).applyMatrix4(inv); doorIn = Math.min(doorIn, v.z); } }
    return { configs, pairTests, failures: failures.slice(0, 40), failureCount: failures.length, shutGapToSlab: +(doorIn - scrOut).toFixed(4), screenMeshes: scrMeshes.length, doorMeshes: doorMeshes.length };
  } finally {
    dp.rotation.y = save[0]; sp.rotation.y = save[1]; root.updateMatrixWorld(true);
  }
}
