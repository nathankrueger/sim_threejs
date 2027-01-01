// Camper interior — Northern Lite 10-2EXCD LE wet bath. Orchestrates every
// interior module; each is isolated so one failure doesn't take down the rest.
// Owns device-bus ids 'tv' and 'radio'. See docs/FEATURE_MAP.md.
import { pause } from '../../core/pace.js';
import * as THREE from 'three';
import { buildKitchenCabinets } from './kitchen/cabinets.js';
import { buildRange } from './kitchen/range.js';
import { pizzaReady } from './kitchen/pizza.js';
import { buildSink } from './kitchen/sink.js';
import { buildHood } from './kitchen/hood.js';
import { buildMicrowave } from './kitchen/microwave.js';
import { buildFridge } from './fridge.js';
import { buildDinette } from './dinette.js';
import { buildFurnace } from './furnace.js';
import { buildBed } from './bed/index.js';
import { buildBath } from './bath/index.js';
import { buildTV } from './tv.js';
import { buildRadio } from './radio.js';
import { buildPanels } from './panels.js';
import { buildLights } from './lights.js';
import { buildTrim } from './trim.js';
import { mergeStatic } from './merge.js';
import { fitToNose } from './nose.js';
import { whenStopped } from '../../core/clash.js';
import { flash } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';

export async function buildCamperInterior(app) {
  const root = new THREE.Group();
  root.name = 'camperInterior';
  app.camper.add(root);
  const ctx = { app, root, mods: {} };
  window.__interior = ctx; // debug/test handle
  const steps = [
    ['kitchen cabinets', buildKitchenCabinets], ['range', buildRange, pizzaReady], ['sink', buildSink], ['hood', buildHood], ['microwave', buildMicrowave],
    ['fridge', buildFridge], ['dinette', buildDinette], ['furnace', buildFurnace], ['bed', buildBed],
    ['bath', buildBath], ['tv', buildTV], ['radio', buildRadio], ['lights', buildLights], ['panels', buildPanels], ['trim', buildTrim],
  ];
  const failed = [];
  // readable names for reports (z-fight / bounds / QA): step/material#n on every unnamed mesh
  const tag = (step) => {
    let n = 0;
    root.traverse((o) => {
      if (o === root || o.userData._tagged) return;
      o.userData._tagged = true;
      if (o.name) return;
      if (o.isMesh) { const m = Array.isArray(o.material) ? o.material[0] : o.material; o.name = `${step}/${(m && m.name) || (m?.color ? '#' + m.color.getHexString() : o.geometry?.type || 'mesh')}#${n++}`; }
      else o.name = step;
    });
  };
  for (const [name, fn, first] of steps) {      // first: what another core works on and this step needs
    await pause(); await first?.(); try { ctx.mods[name] = fn(ctx); }
    catch (err) { failed.push(name); console.error(`[interior] ${name} failed:`, err); }
    tag(name.replace(/\s+/g, ''));
  }
  // static interior meshes don't need per-frame matrix updates unless animated;
  // leave matrixAutoUpdate on (cheap at this size) for correctness.
  root.traverse((o) => { if (o.isMesh && o.castShadow === undefined) o.castShadow = true; });
  if (failed.length) console.warn('[interior] modules failed:', failed.join(', '));
  checkBounds(root);
  checkFronts(root);
  // if you can see any part of a door, lid or drawer (liner, shelves, back, contents) you can click it
  root.traverse((g) => { const e = g.userData.entry; if (e) g.traverse((m) => { if (m.isMesh && !m.userData.interactable && !m.userData.noPick) m.userData.interactable = e; }); });
  // follow the rounded nose: no interior corner may stick out through the shell
  try { console.info(`[interior] ${fitToNose(root)} parts shaped to the nose`); } catch (err) { console.error('[interior] nose fit failed:', err); }
  // bake static geometry that shares a look into one mesh per look (draw calls); ?nomerge=all keeps every part by itself here too (scripts/touch.mjs wants their names)
  if (!/[?&]nomerge=all\b/.test(globalThis.location?.search || '')) try { const r = mergeStatic(root); ctx.mergeStats = r; console.info(`[interior] meshes ${r.before} → ${r.after} (${r.merged} static meshes baked)`); }
  catch (err) { console.error('[interior] static merge failed:', err); }
  return { group: root, ctx, failed };
}

// Automated containment check: nothing may poke through the shell, the roof, the
// floor, or (below the wing floor) the basement walls.
import { CAMPER } from '../../layout.js';
function checkBounds(root) {
  root.updateWorldMatrix(true, true);
  const I = CAMPER.interior, W = CAMPER.wingFloorY, BZ = I.basementInnerHalf + 0.042;
  const bad = [];
  const box = new THREE.Box3();
  root.traverse((o) => {
    if (!o.isMesh || o.isSprite || o.userData.noBoundsCheck) return;
    for (let p = o; p; p = p.parent) if (!p.visible) return;
    if (o.isInstancedMesh) return;
    box.setFromObject(o);
    if (box.isEmpty()) return;
    const why = [];
    const sinkWell = box.min.x > 0.195 && box.max.x < 0.775 && box.min.z > 0.45 && box.max.z < 0.90;      // kitchen/cabinets.js: this one goes down to the camper's floor
    if (!sinkWell && box.min.y < W - 0.022 && (box.max.z > BZ || box.min.z < -BZ)) why.push('below wing floor outside basement');
    if (box.max.y > CAMPER.ceilingY + 0.045) why.push('above ceiling');
    if (box.min.y < CAMPER.floorY - 0.01) why.push('below floor');
    if (box.max.z > I.zRight + 0.012 || box.min.z < I.zLeft - 0.012) why.push('outside side walls');
    if (box.min.x < I.xRear - 0.012 || box.max.x > CAMPER.noseTipX) why.push('outside rear/nose');
    if (why.length) {
      let path = o.name || o.geometry?.type || 'mesh';
      for (let p = o.parent; p && p !== root; p = p.parent) path = (p.name || p.type) + '/' + path;
      bad.push(`${path} [${why.join(', ')}] x ${box.min.x.toFixed(2)}..${box.max.x.toFixed(2)} y ${box.min.y.toFixed(2)}..${box.max.y.toFixed(2)} z ${box.min.z.toFixed(2)}..${box.max.z.toFixed(2)}`);
    }
  });
  if (bad.length) console.warn(`[interior] bounds check: ${bad.length} violation(s)\n` + bad.slice(0, 25).join('\n'));
  else console.info('[interior] bounds check: OK');
  window.__interiorBounds = bad;
  return bad;
}

// Every closed door / drawer front must be fully visible in the plane of its face: nothing may
// cover it, and drawer boxes may not run into a neighbour. Fronts tag themselves in kit.js.
whenStopped((a, b, opening) => { flash(`${b.name} is in the way`); playSfx('thunk', a.node, { zone: 'camper', volume: 0.3 }); void opening; });
function checkFronts(root) {
  const fronts = [], meshes = [], ray = new THREE.Raycaster(); ray.camera = new THREE.PerspectiveCamera();
  root.traverse((o) => { if (!o.isMesh || !o.visible || o.isInstancedMesh || o.userData.noPick) return; for (let p = o; p; p = p.parent) if (!p.visible) return; o.updateWorldMatrix(true, false); meshes.push({ o, box: new THREE.Box3().setFromObject(o) }); if (o.userData.front) fronts.push(o); });
  const bad = [], c = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Box3();
  for (const f of fronts) {
    const { id, move, w, h, t } = f.userData.front;
    const inMove = (o) => { for (let p = o; p; p = p.parent) if (p === move) return true; return false; };
    n.set(0, 0, 1).transformDirection(f.matrixWorld);
    q.setFromObject(f).expandByScalar(0.02);
    const near = meshes.filter((m) => m.box.intersectsBox(q) && !inMove(m.o)).map((m) => m.o);
    let covered = 0, N = 0; const by = new Map();
    for (let i = 0; i <= 8; i++) for (let j = 0; j <= 4; j++) {
      c.set((i / 8 - 0.5) * (w - 0.008), (j / 4 - 0.5) * (h - 0.008), -t / 2 + 0.001).applyMatrix4(f.matrixWorld); N++;
      ray.set(c, n); ray.far = t + 0.016;
      const hit = ray.intersectObjects(near, false)[0];
      if (hit) { covered++; by.set(hit.object.name, (by.get(hit.object.name) || 0) + 1); }
    }
    if (covered) bad.push(`${id}: ${Math.round((100 * covered) / N)}% covered by ${[...by.keys()].slice(0, 3).join(', ')}`);
  }
  if (bad.length) console.warn(`[interior] obscured fronts: ${bad.length} of ${fronts.length}\n` + bad.join('\n')); else console.info(`[interior] fronts check: OK (${fronts.length})`);
  window.__interiorFronts = bad; return bad;
}
