// Camper interior — Northern Lite 10-2EXCD LE wet bath. Orchestrates every
// interior module; each is isolated so one failure doesn't take down the rest.
// Owns device-bus ids 'tv' and 'radio'. See docs/FEATURE_MAP.md.
import * as THREE from 'three';
import { buildKitchenCabinets } from './kitchen/cabinets.js';
import { buildRange } from './kitchen/range.js';
import { buildSink } from './kitchen/sink.js';
import { buildHood } from './kitchen/hood.js';
import { buildMicrowave } from './kitchen/microwave.js';
import { buildFridge } from './fridge.js';
import { buildDinette } from './dinette.js';
import { buildFurnace } from './furnace.js';
import { buildBed } from './bed.js';
import { buildBath } from './bath/index.js';
import { buildTV } from './tv.js';
import { buildRadio } from './radio.js';
import { buildPanels } from './panels.js';
import { buildLights } from './lights.js';
import { buildTrim } from './trim.js';

export function buildCamperInterior(app) {
  const root = new THREE.Group();
  root.name = 'camperInterior';
  app.root.add(root);
  const ctx = { app, root, mods: {} };
  window.__interior = ctx; // debug/test handle
  const steps = [
    ['kitchen cabinets', buildKitchenCabinets], ['range', buildRange], ['sink', buildSink], ['hood', buildHood], ['microwave', buildMicrowave],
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
  for (const [name, fn] of steps) {
    try { ctx.mods[name] = fn(ctx); }
    catch (err) { failed.push(name); console.error(`[interior] ${name} failed:`, err); }
    tag(name.replace(/\s+/g, ''));
  }
  // static interior meshes don't need per-frame matrix updates unless animated;
  // leave matrixAutoUpdate on (cheap at this size) for correctness.
  root.traverse((o) => { if (o.isMesh && o.castShadow === undefined) o.castShadow = true; });
  if (failed.length) console.warn('[interior] modules failed:', failed.join(', '));
  checkBounds(root);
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
    if (box.min.y < W - 0.003 && (box.max.z > BZ || box.min.z < -BZ)) why.push('below wing floor outside basement');
    if (box.max.y > CAMPER.ceilingY + 0.012) why.push('above ceiling');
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
