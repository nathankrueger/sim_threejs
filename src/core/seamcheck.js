// Seam / gap detector. With everything closed, cast a dense grid of parallel
// rays at a target from each side. A closed vehicle skin returns shallow first
// hits everywhere; a crack shows up as a cell whose hit is much DEEPER than its
// neighbours (you can see into the cabin), a hole as a cell with NO hit while
// its neighbours hit. Flagged cells are clustered and reported in world space.
// Run headlessly with scripts/seams.mjs; markers can be shown in-scene.
import * as THREE from 'three';

const SIDES = {
  '+z': { dir: [0, 0, -1], u: 'x', v: 'y', w: 'z', sign: 1 },  // passenger side, looking toward driver side
  '-z': { dir: [0, 0, 1], u: 'x', v: 'y', w: 'z', sign: -1 },
  '+x': { dir: [-1, 0, 0], u: 'z', v: 'y', w: 'x', sign: 1 },  // front
  '-x': { dir: [1, 0, 0], u: 'z', v: 'y', w: 'x', sign: -1 },  // rear
  '+y': { dir: [0, -1, 0], u: 'x', v: 'z', w: 'y', sign: 1 },  // top
};

export function seamCheck(app, { target, sides = ['+z', '-z', '+x', '-x', '+y'], step = 0.03, jump = 0.09, minY = 0.08, exclude = () => false, bounds = null } = {}) {
  target.updateMatrixWorld(true);
  const meshes = [];
  target.traverse((o) => {
    if (!o.isMesh || !o.visible || o.userData.noSeam || exclude(o)) return;
    for (let p = o; p; p = p.parent) if (!p.visible) return;
    meshes.push(o);
  });
  const B = bounds ? bounds.clone() : new THREE.Box3().setFromObject(target);
  const ray = new THREE.Raycaster();
  const out = { sides: {}, clusters: [] };
  for (const sideName of sides) {
    const S = SIDES[sideName];
    const umin = B.min[S.u], umax = B.max[S.u], vmin = Math.max(B.min[S.v], S.v === 'y' ? minY : -1e9), vmax = B.max[S.v];
    const nu = Math.max(2, Math.ceil((umax - umin) / step)), nv = Math.max(2, Math.ceil((vmax - vmin) / step));
    const start = S.sign > 0 ? B.max[S.w] + 0.5 : B.min[S.w] - 0.5;
    const depth = new Float32Array(nu * nv).fill(Infinity);
    const o = new THREE.Vector3(), d = new THREE.Vector3(...S.dir);
    for (let j = 0; j < nv; j++) {
      for (let i = 0; i < nu; i++) {
        o[S.u] = umin + (i + 0.5) * step; o[S.v] = vmin + (j + 0.5) * step; o[S.w] = start;
        ray.set(o, d); ray.far = (B.max[S.w] - B.min[S.w]) + 1.0;
        const hit = ray.intersectObjects(meshes, false)[0];
        if (hit) depth[j * nu + i] = hit.distance - 0.5;
      }
    }
    // flag cracks (deep vs neighbours) and holes (no hit, surrounded by hits)
    const flag = new Uint8Array(nu * nv);
    for (let j = 1; j < nv - 1; j++) {
      for (let i = 1; i < nu - 1; i++) {
        const k = j * nu + i, me = depth[k];
        const nb = [];
        for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) if (di || dj) nb.push(depth[(j + dj) * nu + i + di]);
        const finite = nb.filter(Number.isFinite);
        if (!Number.isFinite(me)) { if (finite.length >= 6) flag[k] = 2; continue; }
        const shallower = finite.filter((x) => x < me - jump).length;
        if (shallower >= 5) flag[k] = 1;
      }
    }
    // cluster
    const seen = new Uint8Array(nu * nv);
    let count = 0;
    for (let k0 = 0; k0 < flag.length; k0++) {
      if (!flag[k0] || seen[k0]) continue;
      const stack = [k0]; seen[k0] = 1; const cells = [];
      while (stack.length) {
        const k = stack.pop(); cells.push(k);
        const i = k % nu, j = (k / nu) | 0;
        for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]]) {
          const ii = i + di, jj = j + dj; if (ii < 0 || jj < 0 || ii >= nu || jj >= nv) continue;
          const kk = jj * nu + ii; if (flag[kk] && !seen[kk]) { seen[kk] = 1; stack.push(kk); }
        }
      }
      let su = 0, sv = 0, sw = 0, nw = 0, holes = 0;
      for (const k of cells) {
        const i = k % nu, j = (k / nu) | 0;
        su += umin + (i + 0.5) * step; sv += vmin + (j + 0.5) * step;
        if (Number.isFinite(depth[k])) { sw += depth[k]; nw++; } else holes++;
      }
      const c = { side: sideName, cells: cells.length, kind: holes > cells.length / 2 ? 'hole' : 'crack' };
      const p = { x: 0, y: 0, z: 0 };
      p[S.u] = su / cells.length; p[S.v] = sv / cells.length;
      p[S.w] = S.sign > 0 ? B.max[S.w] - (nw ? sw / nw : 0) : B.min[S.w] + (nw ? sw / nw : 0);
      c.at = [+p.x.toFixed(3), +p.y.toFixed(3), +p.z.toFixed(3)];
      out.clusters.push(c); count++;
    }
    out.sides[sideName] = { rays: nu * nv, flagged: flag.reduce((a, b) => a + (b ? 1 : 0), 0), clusters: count };
  }
  out.clusters.sort((a, b) => b.cells - a.cells);
  return out;
}

/** Show red markers at reported clusters (for screenshots). */
export function showSeamMarkers(app, clusters) {
  const g = new THREE.Group(); g.name = 'seamMarkers';
  const m = new THREE.MeshBasicMaterial({ color: 0xff2020, depthTest: false });
  for (const c of clusters) {
    const s = new THREE.Mesh(new THREE.SphereGeometry(0.025 + Math.min(0.06, c.cells * 0.002), 10, 8), m);
    s.position.set(...c.at); s.renderOrder = 999; s.userData.noPick = true; g.add(s);
  }
  app.scene.add(g);
  return g;
}
