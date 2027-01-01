// 2025 Ford F-350 Super Duty DRW Crew Cab Lariat 4x4 — 6.7L HO Power Stroke.
// Orchestrates exterior, chassis, wheels, interior, lighting, controls and the
// diesel engine sound. Everything is parented under app.root (the rig).
import * as THREE from 'three';
import { buildFront } from './body-front.js';
import { buildCab, updateGlassClips } from './body-cab.js';
import { buildCowl } from './cowl.js';
import { buildBed } from './body-bed.js';
import { buildWheels } from './wheels.js';
import { runningGear } from './running-gear.js';
import { buildChassis } from './chassis.js';
import { buildEngineBay } from './engine-bay.js';
import { buildEngineInternals } from './engine-internals.js';
import { buildInterior } from './interior.js';
import { buildLighting } from './lighting.js';
import { buildControls } from './controls.js';
import { D } from './dims.js';
import { mergeStatic, acceleratePicking } from './merge.js';
import { VIEWS } from '../layout.js';
import { pause } from '../core/pace.js';

export async function buildTruck(app) {
  app.renderer.localClippingEnabled = true; // power-window glass is clipped at the beltline
  // Seat views: pitch ~14° down so the cluster shows through the wheel and the hood is in view.
  // (Runtime override of layout VIEWS — the coordinator owns layout.js.)
  const e = D.eye;
  if (VIEWS.driverSeat) VIEWS.driverSeat.target = [e.x + 3.4, e.y - 0.85, e.z];
  if (VIEWS.passengerSeat) VIEWS.passengerSeat.target = [e.x + 3.0, e.y - 0.7, 0.1];
  const g = new THREE.Group(); g.name = 'truck';
  app.root.add(g); app.truck = g;

  const sub = (name) => { const o = new THREE.Group(); o.name = name; g.add(o); return o; };
  const front = await buildFront(sub('frontClip'));
  await pause(); const cab = buildCab(sub('cab')); await pause();
  buildCowl(sub('cowlPanel'), cab.wsPoint);
  const bed = buildBed(sub('bed'), cab);
  await pause(); const gear = runningGear(g), wheels = buildWheels(gear); await pause();
  const chassis = buildChassis(g, gear, app);
  await pause(); const engineBay = buildEngineBay(g, front); await pause();
  const engineInternals = buildEngineInternals(g, { lite: app.quality === 'mobile' });              // crank, pistons, cam …: hidden and not even built until Explode opens
  await pause(); const interior = await buildInterior(app, g, { cab });
  front.hoodPivot.userData.exFirst = 0; if (engineBay?.group) engineBay.group.userData.exFirst = 0.08;      // Explode: the hood goes first, then what lies on the engine, then the engine is lifted out
  const parts = { front, cab, bed, wheels, chassis, engineBay, engineInternals, interior };
  parts.dashAnchor = interior.dashAnchor; await pause();
  const lighting = buildLighting(app, g, parts);
  const controls = buildControls(app, g, { ...parts, lighting });
  parts.doorsOpen = controls.doorsOpen;

  // Walk-mode colliders: cab, front clip, bed (+ walkable running boards)
  const box = (a, b) => new THREE.Box3(new THREE.Vector3(...a), new THREE.Vector3(...b));
  app.addCollider(box([D.cabBackX, 0, -D.cabHalfW], [D.windshield.bx, D.roofY, D.cabHalfW]), { walkable: false, object: g, name: 'truck.cab' });
  app.addCollider(box([D.windshield.bx, 0, -1.0], [D.bumperFrontX, 1.42, 1.0]), { walkable: false, object: g, name: 'truck.front' });
  app.addCollider(box([D.rearBumper.backX, 0, -D.flareHalfW], [D.cabBackX, D.bed.railY, D.flareHalfW]), { walkable: false, object: g, name: 'truck.bed' });
  for (const s of [1, -1]) {
    app.addCollider(box([D.boardX[0], 0.0, s > 0 ? 0.90 : -1.04], [D.boardX[1], 0.41, s > 0 ? 1.04 : -0.90]), { walkable: true, solid: false, enabled: () => controls.boardsOut(s), object: g, name: 'truck.board' });
  }

  await pause(); // Draw-call reduction: bake static parts sharing a material (moving parts keep their own domain)
  const dynamic = [front.hoodPivot, ...front.hoodUnder.moving, bed.fuel.door, bed.fuel.recess, interior.consoleLid, interior.mediaDoor, interior.monitor.slack, interior.outlets.o110, interior.glassesHolder, interior.glovebox, interior.gasPedal, interior.brakePedal, interior.wheelPivot, engineBay?.fan, ...(interior.visors || [])];
  for (const d of Object.values(cab.doors)) dynamic.push(d.hinge, d.glass);
  for (const m of Object.values(cab.mirrors)) dynamic.push(m.fold, m.tele);
  for (const b of Object.values(chassis.boards)) dynamic.push(b.board, ...b.links.map((l) => l.link));
  dynamic.push(...(cab.rearPanes || []), ...gear.moving, ...chassis.tiedowns.tabs.children, ...chassis.tiedowns.guns.flatMap((q) => [q.gun, q.pin, q.handle]));
  g.traverse((o) => { if (/^(grille|frontBumper|rearBumper|tailLamp|headlamp[LR])$/.test(o.name)) dynamic.push(o); });      // what can be torn off (drive/damage.js)
  // ?nomerge keeps every part separate (seam/z-fight diagnostics raycast far faster on small meshes)
  const mergeStats = new URLSearchParams(location.search).has('nomerge') ? { before: 0, after: 0, absorbed: 0, mergedMeshes: 0 } : mergeStatic(g, dynamic);
  console.info(`[truck] meshes ${mergeStats.before} → ${mergeStats.after} (merged ${mergeStats.absorbed} into ${mergeStats.mergedMeshes})`);
  g.userData.mergeStats = mergeStats;
  acceleratePicking(g);                                         // hover picks: ~19 ms → well under 1 ms

  // Name every part group and any unnamed mesh (diagnostics: z-fight / seam reports)
  let n = 0;
  g.traverse((o) => {
    if (!o.isMesh || o.name) return;
    let p = o.parent; while (p && !p.name) p = p.parent;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    o.name = `${p?.name || 'truck'}.${(o.geometry?.type || 'mesh').replace('Geometry', '')}${mat?.name ? '.' + mat.name : ''}#${n++}`;
  });

  // Transparent glass/HUD must not occlude in override passes (GTAO normals, outline masks)
  g.traverse((o) => {
    if (!o.isMesh || !o.material || Array.isArray(o.material) || !o.material.transparent) return;
    o.userData.notInOverride = true;                              // twosided.js: its far side needs the same
    o.onBeforeRender = (r, scene, cam, geo) => { if (scene.overrideMaterial) { o.userData._dr = geo.drawRange.count; geo.setDrawRange(0, 0); } };
    o.onAfterRender = (r, scene, cam, geo) => { if (o.userData._dr !== undefined) { geo.setDrawRange(0, o.userData._dr); o.userData._dr = undefined; } };
  });

  app.onUpdate((dt, t) => {
    updateGlassClips(cab);
    lighting.update(dt);
    controls.update(dt, t);
    interior.update?.(dt, t);
  });
  return { group: g, parts, controls, lighting };
}
