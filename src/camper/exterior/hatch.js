// Generic exterior compartment: moulded frame, hinged door, latches, the box behind it. The parts are in hatch-parts.js, the paint in
// hatch-skin.js, the daylight inside the box in hatch-light.js. What can only be seen with the door open (box, jamb, back of the door) stands
// in groups called hatchBox.*: detailcull.js draws none of it while the door is shut.
import * as THREE from 'three';
import { CAMPER } from '../../layout.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { addCut, onWall, makeCutMesh } from './util.js';
import { markDynamic } from './merge.js';
import { registerBox, linerMat, pebbleMat, lumpyMat, boxMat } from './hatch-light.js';
import { skinMat, satin } from './hatch-skin.js';
import { mouldedFrame, gapGeometry, doorFront, stampedBack, flatBack, hingeStrip, camLatch, boxInside, throatFace, FACE, GAP, SHEET } from './hatch-parts.js';

/**
 * Build a compartment on a wall.
 * spec: { wall, x:[a0,a1] or z:[a0,a1], y:[y0,y1] } (layout OPENINGS.compartments)
 * opts: { id, label, hinge: 'left'|'right'|'top'|'bottom', depth, r, openAngle,
 *         latches: [{ x, y, tee, turn }], louvres: columns for doorFront(), joint: the frame's joint with its screw, hingeLen: share of the edge the hinge takes,
 *         back: 'stamped' (bare louvred sheet behind: propane, battery, fridge; plate: [y0, y1] of a pebbled sheet across it) | 'pebble' | 'smooth' (flat door),
 *         bounce: how much of the daylight the box's inside throws back, ownGloss: gloss in the box mirrors the outdoors only through the opening,
 *         flangeGrow: twice the frame's width, ledge: how far the frame's inner lip reaches into the opening, splitRubber: [top, bottom] half widths left free in the middle of its rubber, rubber: how thick that is (radius),
 *         thin: a lid of 12 mm instead of 24 (under the stairs),
 *         own: { cut: [w, h, r], light: [w, h] if daylight comes in wider than that, pivot: [x, y, z], build(H) → what can be clicked }: frame and door made elsewhere (water heater, shower) }
 * Returns { root (wall frame at door center), tub (Group inside, local z<0), door, back (seen only from behind), act, w, h }.
 */
export function buildHatch(app, group, spec, opts) {
  const along = spec.x || spec.z;
  const a = (along[0] + along[1]) / 2, w = Math.abs(along[1] - along[0]);
  const yc = (spec.y[0] + spec.y[1]) / 2, h = spec.y[1] - spec.y[0];
  const r = opts.r ?? 0.05, own = opts.own, depth = opts.depth ?? 0.35;
  const root = onWall(spec.wall, a, yc, 0, opts.surface ?? null);
  root.name = 'hatch.' + opts.id;
  group.add(root);
  // cut only the outer skin
  const W = spec.wall, ledge = opts.ledge ?? 0.008, [cw, ch, cr] = own ? own.cut : [w + 0.008, h + 0.008, r];   // behind a moulded frame the skin ends outside the jamb, so no edge of it shows in the opening
  const outer = opts.surface ?? (W === 'right' || W === 'left' ? CAMPER.halfWidth : W === 'rear' ? CAMPER.rearWallX : CAMPER.frontWallX);
  if (W === 'right' || W === 'left') addCut('hatch.' + opts.id, [a, yc, Math.sign(W === 'right' ? 1 : -1) * Math.abs(outer)], [cw / 2, ch / 2, opts.cutDepth ?? 0.03], cr, 2);
  else addCut('hatch.' + opts.id, [outer, yc, a], [opts.cutDepth ?? 0.03, ch / 2, cw / 2], cr, 0);

  if (!own) { // vinyl stripes that run across the opening end at its edge, like the wall under them
    app.camper.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(app.camper.matrixWorld).invert(), hole = new THREE.Box3().setFromCenterAndSize(root.position, W === 'right' || W === 'left' ? new THREE.Vector3(w, h, 0.06) : new THREE.Vector3(0.06, h, w)), bb = new THREE.Box3();
    group.traverse((o) => { if (!o.isMesh || !/^vinyl(Black|Carbon)$/.test(o.material?.name) || o.material.userData.cutMat) return; o.geometry.computeBoundingBox(); if (bb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).applyMatrix4(inv).intersectsBox(hole)) makeCutMesh(o, app.camper, true); });
  }

  const box = (parent, part) => { const g = markDynamic(new THREE.Group()); g.name = 'hatchBox.' + opts.id + part; parent.add(g); return g; }, rooms = [];   // of its own when the static parts are merged, so that it can be left out
  const jamb = box(root, '.jamb'), tub = box(root, ''); rooms.push(jamb, tub);
  tub.position.z = -0.004;
  tub.quaternion.copy(root.userData.plumb); // the box behind stays plumb with the cabinetry
  const liner = opts.lining === undefined ? linerMat() : boxMat(new THREE.MeshStandardMaterial({ color: opts.lining, roughness: 0.6, side: THREE.DoubleSide }));
  // liner walls sit 8 mm inside the cut so they never share a plane with
  // furniture the interior builds tight around the locker. opts.box narrows
  // the box behind the wall (local x0/x1/y0/y1) where cabinetry needs room:
  // the opening then gets a short jamb through the wall and a dark frame face.
  const e = 0.0084;
  const bx = opts.box || {};
  const X0 = bx.x0 ?? -w / 2 + e, X1 = bx.x1 ?? w / 2 - e, Y0 = bx.y0 ?? -h / 2 + e, Y1 = bx.y1 ?? h / 2 - e;
  const throat = X0 > -w / 2 + e + 1e-4 || X1 < w / 2 - e - 1e-4 || Y0 > -h / 2 + e + 1e-4 || Y1 < h / 2 - e - 1e-4;
  const zT = own ? 0 : 0.0225; // the box starts where the moulded frame ends
  if (!opts.noLiner) { const inner = new THREE.Mesh(boxInside(X0, X1, Y0, Y1, -zT, -depth, bx.notch), liner); inner.receiveShadow = true; inner.name = 'hatchLiner.' + opts.id; tub.add(inner); }
  if (throat && !own) { const tf = throatFace(w + 0.01, h + 0.01, X0, X1, Y0, Y1, -zT); if (tf) { const face = new THREE.Mesh(tf, liner); face.name = 'hatchThroat.' + opts.id; face.receiveShadow = true; tub.add(face); } }
  const lc = new THREE.Color(opts.lining ?? 0x2a2b2d), lip = own ? 0 : ledge, hb = registerBox(app, root, own ? own.light?.[0] ?? cw : w - 2 * lip, own ? own.light?.[1] ?? ch : h - 2 * lip, own ? { x0: -cw / 2, x1: cw / 2, y0: -ch / 2, y1: ch / 2, depth } : { x0: Math.min(X0, -w / 2), x1: Math.max(X1, w / 2), y0: Math.min(Y0, -h / 2), y1: Math.max(Y1, h / 2), depth }, opts.bounce ?? 0.13 + 0.5 * (lc.r + lc.g + lc.b) / 3, opts.ownGloss);

  // door: turns about the pin of its hinge
  const hinge = opts.hinge || 'left', piv = markDynamic(new THREE.Group()), PZ = 0.0085;
  const [hx, hy, hz] = own?.pivot ?? [hinge === 'left' ? -w / 2 : hinge === 'right' ? w / 2 : 0, hinge === 'top' ? h / 2 : hinge === 'bottom' ? -h / 2 : 0, PZ];
  piv.position.set(hx, hy, hz); piv.userData.bakeOpen = true;         // left out of the light bake: an opened compartment is lit from outside
  root.add(piv);
  const door = new THREE.Group(); door.position.set(-hx, -hy, own ? -hz : FACE - 0.012 - PZ); piv.add(door);
  const back = box(door, '.back'); rooms.push(back);
  const H = { root, tub, door, back, piv, w, h, depth, hb, box: { x0: X0, x1: X1, y0: Y0, y1: Y1 } }, clickables = [];
  let gap = null;
  if (own) clickables.push(...own.build(H));
  else {
    const W2 = w - 2 * GAP, H2 = h - 2 * GAP, r2 = Math.max(0.01, r - GAP), cols = opts.louvres || [], vert = hinge === 'left' || hinge === 'right';
    const F = mouldedFrame(w, h, r, { fw: (opts.flangeGrow ?? 0.054) / 2, ledge, joint: opts.joint, split: opts.splitRubber, rubber: opts.rubber, seed: a * 7 }); root.add(...F.front); jamb.add(...F.inner);
    gap = markDynamic(new THREE.Mesh(satin(gapGeometry(w, h, r)), skinMat())); gap.name = 'hatchGap.' + opts.id; gap.userData.noCast = true; gap.receiveShadow = true; root.add(gap);
    const zB = opts.thin ? -0.001 : -0.010, front = doorFront(W2, H2, r2, cols, zB); front.name = 'hatchDoor.' + opts.id; door.add(front);
    back.add(...(opts.back === 'stamped' ? stampedBack(W2, H2, r2, cols, { plate: opts.plate, plateMat: lumpyMat() }) : flatBack(W2, H2, r2, zB, opts.back === 'smooth' ? skinMat() : pebbleMat())));
    const pin = hingeStrip((vert ? h : w) * (opts.hingeLen ?? 0.74), 0.012 + door.position.z); if (vert) pin.rotation.z = hinge === 'left' ? Math.PI / 2 : -Math.PI / 2; else if (hinge === 'bottom') pin.rotation.z = Math.PI; piv.add(pin);
    clickables.push(front, pin, gap, ...back.children); // usable from either side, open or shut
    for (const l of opts.latches || [{ x: 0, y: -h / 2 + 0.045 }]) { const k = camLatch(SHEET, opts.back === 'stamped' ? SHEET - 0.001 : zB - 0.0007, { ...l, level: hinge === 'top' }); for (const [q, to] of [[k.front, door], [k.back, back]]) { q.position.set(l.x, l.y, 0); to.add(q); clickables.push(...q.children); } }
  }
  const ang = opts.openAngle ?? (hinge === 'top' ? 1.35 : 1.7);
  const act = new Actuator({
    duration: opts.duration ?? 0.9, ease: ease.inOut,
    apply: (t) => {
      if (hinge === 'left') piv.rotation.y = -t * ang;
      else if (hinge === 'right') piv.rotation.y = t * ang;
      else if (hinge === 'top') piv.rotation.x = -t * ang;
      else piv.rotation.x = t * ang;
      if (gap) gap.visible = t < 0.015;
      opts.onMove?.(t);
    },
    onArrive: (v) => { if (v === 0) playSfx('thunk', root, { zone: 'outside', volume: 0.7 }); opts.onArrive?.(v); },
  });
  registerInteractable(clickables, {
    id: 'hatch.' + opts.id, label: opts.label, group: 'Compartments',
    action: () => {
      if (opts.beforeToggle && opts.beforeToggle(act) === false) return;
      if (act.target < 0.5) playSfx('latch', root, { zone: 'outside' }); act.toggle();
    },
    state: () => (act.target > 0.5 ? 'Open' : 'Closed'),
    verb: () => (act.target > 0.5 ? 'Close' : 'Unlock & open'),
  });
  for (const g of rooms) g.userData.hatch = act;                                    // detailcull.js: shut, they are not drawn
  jamb.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.userData.noCast = true; } });      // its edge would shade the sun at the door's edge
  back.traverse((o) => { if (o.isMesh) o.castShadow = true; });                      // the shade of the open door: its front is a thin skin, and the shadow map only draws what is turned away from the sun. Shut, detailcull.js leaves it out
  return Object.assign(H, { act });
}
