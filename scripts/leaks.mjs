// Finds hairline gaps in the camper's shell: places where the inside can be seen from outside (so daylight and sun can get in there).
//   node scripts/leaks.mjs [--px=4096] [--dirs=24] [--sun] [--all]      --sun: what the shadow map sees (only shadow casters, and of those the faces turned away)
// The camper is drawn flat from many directions (the sun's own among them), every part in its own colour, glass opaque. Wherever an
// inside part shows, the pixel is a gap; each group of such pixels is listed with its place, the part seen and the parts beside it.
// Works only with doors, hatches and windows shut, which is how the rig starts.
import { openRig } from '../tests/rig.mjs';

const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, v] = a.slice(2).split('='); return [k, v ?? true]; }));
const rig = await openRig('&nogi&noprobe&nomirror&noao&q=low&photo');
await rig.page.waitForFunction(() => window.__photoReady !== undefined && window.__photoReady !== false, null, { timeout: 40000 }).catch(() => {});
const res = await rig.page.evaluate(async ({ PX, ND, SUN }) => {
  const app = window.__app, THREE = await import('/tests/three.mjs'), { cutMaterial, updateCutMatrix } = await import('/src/camper/exterior/util.js'), r = app.renderer;
  app.root.updateMatrixWorld(true); updateCutMatrix(app.root);
  const ins = app.parts.camperInterior.group, exg = app.parts.camperExterior.group, meshes = [], inside = [];
  const path = (o) => { const n = []; for (let p = o; p && n.length < 3 && p !== ins && p !== exg; p = p.parent) if (p.name) n.push(p.name); return n.join(' < ') || `${o.material?.name || o.material?.[0]?.name || '?'} (${o.geometry.type})`; };
  const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const add = (g, isIn) => g.traverse((o) => { if (o.isMesh && shown(o) && (o.name !== 'shellLining' || SUN && o.castShadow)) { meshes.push(o); inside.push(isIn); } });
  add(exg, false); add(ins, true);
  const keep = [], scene = new THREE.Scene(), col = (i) => new THREE.Color().setRGB(((i + 1) & 255) / 255, ((i + 1) >> 8) / 255, inside[i] ? 1 : 0.5, THREE.LinearSRGBColorSpace);
  meshes.forEach((m, i) => {
    const o = [m.material].flat()[0]; if (!o || o.isShaderMaterial || o.isSpriteMaterial || o.blending === THREE.AdditiveBlending) return;
    if (SUN && !m.castShadow && !(o.transparent && /glass|acrylic|pane|dome/i.test(o.name + m.name))) return;                              // --sun: only what stops sunlight in the app
    let b = new THREE.MeshBasicMaterial({ color: col(i), side: SUN ? (o.shadowSide ?? (o.side === THREE.FrontSide ? THREE.BackSide : o.side === THREE.BackSide ? THREE.FrontSide : THREE.DoubleSide)) : THREE.DoubleSide, toneMapped: false, fog: false }); if (o.userData.cutMat) { const c = cutMaterial(b); b = c; }
    const q = m.isInstancedMesh ? new THREE.InstancedMesh(m.geometry, b, m.count) : new THREE.Mesh(m.geometry, b); if (m.isInstancedMesh) q.instanceMatrix = m.instanceMatrix;
    q.matrixAutoUpdate = false; q.matrix.copy(m.matrixWorld); q.frustumCulled = false; q.userData.i = i; scene.add(q); keep.push(q);
  });
  scene.updateMatrixWorld(true);
  const T = 2048, rt = new THREE.WebGLRenderTarget(T, T, { colorSpace: THREE.NoColorSpace }), buf = new Uint8Array(T * T * 4), H = 2.75, c0 = new THREE.Vector3(0.45, 2.35, 0).applyMatrix4(app.root.matrixWorld), cam = new THREE.OrthographicCamera(), dirs = [], tiles = Math.ceil(PX / T);
  const t0 = app.timeOfDay; for (const t of [0.36, 0.42, 0.5, 0.58, 0.66]) { app.setTimeOfDay(t); dirs.push([`sun ${t}`, app.sun.position.clone().sub(app.sun.target.position).normalize()]); } if (app.photoEnv?.sunDir) dirs.push(['photo sun', app.photoEnv.sunDir.clone()]); app.setTimeOfDay(t0);
  for (let i = 0; i < ND; i++) { const y = -0.25 + 1.2 * (i + 0.5) / ND, a = 2.39996 * i, s = Math.sqrt(Math.max(0, 1 - y * y)); dirs.push([`${(Math.asin(y) * 57.3).toFixed(0)}° up`, new THREE.Vector3(s * Math.cos(a), y, s * Math.sin(a))]); }
  const old = [r.getRenderTarget(), r.outputColorSpace, r.toneMapping, r.shadowMap.enabled]; const out = new Map(), ray = new THREE.Raycaster(), v = new THREE.Vector3(), inv = app.root.matrixWorld.clone().invert(); let px = 0; const perDir = [];
  r.toneMapping = THREE.NoToneMapping; r.shadowMap.enabled = false;
  for (const [name, d] of dirs) { let count = 0, cover = 0; const by = new Map();
    for (let tx = 0; tx < tiles; tx++) for (let ty = 0; ty < tiles; ty++) {
      cam.position.copy(c0).addScaledVector(d, 12); cam.up.set(0, 1, 0); if (Math.abs(d.y) > 0.98) cam.up.set(1, 0, 0); cam.lookAt(c0); cam.near = 0.1; cam.far = 24;
      const w = 2 * H / tiles; cam.left = -H + tx * w; cam.right = cam.left + w; cam.bottom = -H + ty * w; cam.top = cam.bottom + w; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
      r.setRenderTarget(rt); r.setClearColor(0, 0); r.clear(); r.render(scene, cam); r.readRenderTargetPixels(rt, 0, 0, T, T, buf);
      const cells = new Map(); for (let j = 0, k = 2; j < T * T; j++, k += 4) if (buf[k]) { cover++; if (buf[k] > 200) count++; if (!(j & 63)) { const e = buf[k - 2] + (buf[k - 1] << 8) - 1; by.set(e, (by.get(e) || 0) + 1); } } for (let j = 0, k = 2; j < T * T; j++, k += 4) if (buf[k] > 200) { const x = j % T, y = (j / T) | 0, key = (x >> 5) + 4096 * (y >> 5); const c = cells.get(key); if (c) c.n++; else cells.set(key, { x, y, n: 1 }); }
      for (const c of cells.values()) {
        const id = (x, y) => { if (x < 0 || y < 0 || x >= T || y >= T) return -1; const k = 4 * (y * T + x); return buf[k] + (buf[k + 1] << 8) - 1; }, seen = id(c.x, c.y), near = new Set();
        for (let q = 1; q < 9; q++) for (const [dx, dy] of [[q, 0], [-q, 0], [0, q], [0, -q]]) { const e = id(c.x + dx, c.y + dy); if (e >= 0 && !inside[e]) near.add(path(meshes[e])); }
        const key = `${path(meshes[seen])}  |  ${[...near].slice(0, 3).join(' , ') || 'open sky'}`, e = out.get(key) || { n: 0, cells: 0, at: [], dirs: new Set() }; e.n += c.n; e.cells++; e.dirs.add(name);
        if (e.at.length < 3) { v.set((c.x + 0.5) / T * 2 - 1, (c.y + 0.5) / T * 2 - 1, -1).unproject(cam); ray.set(v, d.clone().negate()); ray.far = 30; const h = ray.intersectObject(keep.find((q2) => q2.userData.i === seen), false)[0]; const p = h ? h.point.clone().applyMatrix4(inv) : null; e.at.push(p ? p.toArray().map((q3) => +q3.toFixed(3)) : 'edge'); }
        out.set(key, e);
      }
    }
    px += count; perDir.push(`${name}: ${count} of ${(cover / 1e6).toFixed(1)}M (${[...by].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([e, n]) => `${meshes[e] ? path(meshes[e]) : e} ${n}`).join(', ')})`);
  }
  r.setRenderTarget(old[0]); r.toneMapping = old[2]; r.shadowMap.enabled = old[3];
  return { px, perDir, list: [...out].map(([k, e]) => ({ k, n: e.n, cells: e.cells, at: e.at, dirs: [...e.dirs].slice(0, 4) })).sort((a, b) => b.cells - a.cells) };
}, { PX: +(opt.px || 4096), ND: +(opt.dirs || 24), SUN: !!opt.sun });
await rig.close();
console.log(res.perDir.join('  '));
for (const e of res.list.slice(0, opt.all ? 1e9 : 45)) console.log(`${e.cells} spots, ${e.n} px  ${e.k}\n     at ${JSON.stringify(e.at)}  from ${e.dirs.join(', ')}`);
console.log(`${res.px} pixels of the inside visible through the shell, ${res.list.length} different places`);
process.exit(res.px ? 1 : 0);      // scripts/publish.sh lets nothing through that shows
