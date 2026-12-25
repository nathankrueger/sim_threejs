// Build-time geometry QA. Catches parts placed where they physically can't be
// (floating above the roof, poking out through the shell below the wings).
// Meshes whose CENTER is outside their allowed region are hidden; partial
// violators are reported so the owning module can fix them.
import * as THREE from 'three';
import { CAMPER } from '../layout.js';

const box = new THREE.Box3(), c = new THREE.Vector3();

export function runQA(app) {
  const I = CAMPER.interior, tol = 0.03;
  const interior = app.parts.camperInterior?.group || app.root.getObjectByName('camperInterior');
  const report = { hidden: [], partial: [] };
  if (!interior) return report;
  app.root.updateMatrixWorld(true);
  interior.traverse((o) => {
    if (!o.isMesh || !o.geometry || o.userData.qaIgnore || /^merged\//.test(o.name)) return; // merged batches span the whole cabin: their bounds mean nothing
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    if (box.isEmpty() || !Number.isFinite(box.min.x)) return;
    box.getCenter(c);
    const inside = (p) => {
      if (p.x < I.xRear - tol || p.x > CAMPER.noseTipX + tol) return false;
      if (p.y < CAMPER.floorY - tol || p.y > CAMPER.ceilingY + tol) return false;
      if (Math.abs(p.z) > I.zRight + tol) return false;
      // below the wing floor only the basement (aisle) width exists, except in the sink cabinet, which goes down to the camper's floor
      if (p.x > 0.195 && p.x < 0.775 && p.z > 0.5 && p.z < 0.90 && p.y > CAMPER.floorY) return true;
      if (p.y < CAMPER.wingFloorY - tol && Math.abs(p.z) > I.basementInnerHalf + tol && p.x < I.xFront) return false;
      return true;
    };
    const name = `${o.name || o.parent?.name || 'mesh'} [${box.min.x.toFixed(2)},${box.min.y.toFixed(2)},${box.min.z.toFixed(2)}]→[${box.max.x.toFixed(2)},${box.max.y.toFixed(2)},${box.max.z.toFixed(2)}]`;
    if (!inside(c)) { o.visible = false; report.hidden.push(name); return; }
    const lowOutboard = box.min.y < CAMPER.wingFloorY - tol && Math.max(Math.abs(box.min.z), Math.abs(box.max.z)) > I.basementInnerHalf + tol && box.min.x < I.xFront;
    const above = box.max.y > CAMPER.ceilingY + tol;
    if (lowOutboard || above) report.partial.push(name);
  });
  if (report.hidden.length) console.warn(`[QA] hid ${report.hidden.length} interior meshes placed outside the cabin:\n  ` + report.hidden.slice(0, 40).join('\n  '));
  if (report.partial.length) console.warn(`[QA] ${report.partial.length} interior meshes extend through the shell (fix in owning module):\n  ` + report.partial.slice(0, 40).join('\n  '));
  return report;
}

/**
 * NaN guard: any geometry with non-finite vertex positions is hidden and
 * reported. (On Metal/ANGLE such vertices can rasterize as huge black triangles
 * covering the screen.) Runs over the whole rig after build.
 */
export function nanGuard(root) {
  const bad = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry?.attributes?.position) return;
    const a = o.geometry.attributes.position.array;
    for (let i = 0; i < a.length; i++) {
      if (!Number.isFinite(a[i])) {
        o.visible = false;
        const chain = []; for (let p = o; p && chain.length < 6; p = p.parent) chain.push(p.name || p.type);
        bad.push(`${o.geometry.type} in ${chain.join(' < ')}`);
        break;
      }
    }
  });
  if (bad.length) console.error(`[QA] hid ${bad.length} meshes with NaN/Infinity vertices (fix in owning module):\n  ` + bad.join('\n  '));
  return bad;
}

/** Zero-length vertex normals (slivers left by merging) become NaN in the shader: replace them with the face normal. */
const repaired = new WeakSet();
export function repairNormals(root) {
  let fixed = 0; const a = new THREE.Vector3(), b = new THREE.Vector3(), c2 = new THREE.Vector3();
  root.traverse((o) => {
    const g = o.isMesh && o.geometry, N = g?.attributes?.normal, P = g?.attributes?.position; if (!N || !P || repaired.has(g)) return; repaired.add(g);
    let bad = null; const raw = N.isBufferAttribute && N.itemSize === 3 && !N.normalized ? N.array : null; for (let i = 0; i < N.count; i++) { const l = raw ? raw[i * 3] ** 2 + raw[i * 3 + 1] ** 2 + raw[i * 3 + 2] ** 2 : N.getX(i) ** 2 + N.getY(i) ** 2 + N.getZ(i) ** 2; if (!(l > 1e-6)) (bad ||= new Map()).set(i, null); }
    if (!bad) return;
    const X = g.index, n = X ? X.count : P.count;
    for (let t = 0; t + 2 < n; t += 3) { const v = [0, 1, 2].map((k) => (X ? X.getX(t + k) : t + k)); if (!v.some((i) => bad.has(i))) continue; a.fromBufferAttribute(P, v[0]); b.fromBufferAttribute(P, v[1]).sub(a); c2.fromBufferAttribute(P, v[2]).sub(a); b.cross(c2); if (b.lengthSq() > 1e-20) { b.normalize(); for (const i of v) if (bad.has(i) && !bad.get(i)) bad.set(i, b.clone()); } }
    for (const [i, f] of bad) { N.setXYZ(i, f?.x ?? 0, f?.y ?? 1, f?.z ?? 0); fixed++; }
    N.needsUpdate = true;
  });
  if (fixed) console.info(`[QA] repaired ${fixed} zero-length normals`);
  return fixed;
}

/**
 * Runtime NaN guard: geometry rebuilt by animations (blinds, fabric, flames) is
 * re-checked whenever its position buffer changes; bad meshes are hidden until
 * their geometry is valid again, and each offender is reported once.
 */
export function installRuntimeNanGuard(app) {
  const versions = new WeakMap();
  const reported = new Set();
  let frame = 0;
  app.onUpdate(() => {
    if (++frame % 30) return;
    app.root.traverse((o) => {
      const pos = o.isMesh && o.geometry?.attributes?.position;
      if (!pos) return;
      const key = pos.version + ':' + o.geometry.uuid;
      if (versions.get(o) === key) return;
      versions.set(o, key);
      const a = pos.array;
      let ok = true;
      for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) { ok = false; break; }
      if (!ok) {
        o.userData._nanHidden = true; o.visible = false;
        const name = []; for (let p = o; p && name.length < 6; p = p.parent) name.push(p.name || p.type);
        const id = name.join(' < ');
        if (!reported.has(id)) { reported.add(id); console.error(`[QA] runtime NaN vertices — hidden: ${o.geometry.type} in ${id}`); }
      } else if (o.userData._nanHidden) { o.userData._nanHidden = false; o.visible = true; }
    });
  });
}
