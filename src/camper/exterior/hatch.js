// Generic exterior compartment: molded flange, hinged door (side or top hinge,
// gas-strut style swing), keyed latches, recessed tub, optional louvers. The
// parts are in hatch-parts.js, the daylight inside the box in hatch-light.js.
import * as THREE from 'three';
import { CAMPER } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { frameGeometry, roundedRectShape } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { addCut, onWall, keyLatch, makeCutMesh } from './util.js';
import { markDynamic } from './merge.js';
import { registerBox, linerMat, pebbleMat, boxMat } from './hatch-light.js';
import { ringSweep, mouldedFrame, stampedDoor, flatBack, camLatch, boxInside, throatFace } from './hatch-parts.js';

/** Louver grille texture-free geometry (horizontal slats) inside w×h. */
export function louvers(w, h, n, material, { depth = 0.012, slat = 0.6 } = {}) {
  const g = new THREE.Group();
  const pitch = h / n;
  for (let i = 0; i < n; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(w, pitch * slat, depth), material);
    s.position.set(0, -h / 2 + pitch * (i + 0.5), 0);
    s.rotation.x = -0.55;
    s.castShadow = true;
    g.add(s);
  }
  return g;
}

/**
 * Build a compartment on a wall.
 * spec: { wall, x:[a0,a1] or z:[a0,a1], y:[y0,y1] } (layout OPENINGS.compartments)
 * opts: { id, label, hinge: 'left'|'right'|'top'|'bottom', depth, r, openAngle, latches, louvered, doorColor, onOpen,
 *         back: 'stamped' (louvred sheet in a frame, bare aluminium behind: propane, battery, fridge) | 'pebble' | 'smooth' (flat door),
 *         bounce: how much of the daylight the box's inside throws back, ownGloss: gloss in the box mirrors the outdoors only through the opening,
 *         thin: a lid of 12 mm instead of 24, ledge: how far the frame's inner lip reaches into the opening }; with flangeWidth set the frame stays a flat ring (water heater, shower)
 * Returns { root (wall frame at door center), tub (Group inside, local z<0), door, act, w, h }.
 */
export function buildHatch(app, group, spec, opts) {
  const along = spec.x || spec.z;
  const a = (along[0] + along[1]) / 2, w = Math.abs(along[1] - along[0]);
  const yc = (spec.y[0] + spec.y[1]) / 2, h = spec.y[1] - spec.y[0];
  const r = opts.r ?? 0.05;
  const depth = opts.depth ?? 0.35;
  const root = onWall(spec.wall, a, yc, 0, opts.surface ?? null);
  root.name = 'hatch.' + opts.id;
  group.add(root);
  // cut only the outer skin
  const W = spec.wall;
  const flat = opts.flangeWidth !== undefined, ledge = opts.ledge ?? 0.008, cut = flat ? -0.004 : 0.004;   // behind a moulded frame the skin ends outside the jamb, so no edge of it shows in the opening
  const outer = opts.surface ?? (W === 'right' || W === 'left' ? CAMPER.halfWidth : W === 'rear' ? CAMPER.rearWallX : CAMPER.frontWallX);
  if (W === 'right' || W === 'left') addCut('hatch.' + opts.id, [a, yc, Math.sign(W === 'right' ? 1 : -1) * Math.abs(outer)], [w / 2 + cut, h / 2 + cut, opts.cutDepth ?? 0.03], r, 2);
  else addCut('hatch.' + opts.id, [outer, yc, a], [opts.cutDepth ?? 0.03, h / 2 + cut, w / 2 + cut], r, 0);

  if (!flat) { // vinyl stripes that run across the opening end at its edge, like the wall under them
    app.root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(app.root.matrixWorld).invert(), hole = new THREE.Box3().setFromCenterAndSize(root.position, W === 'right' || W === 'left' ? new THREE.Vector3(w, h, 0.06) : new THREE.Vector3(0.06, h, w)), bb = new THREE.Box3();
    group.traverse((o) => { if (!o.isMesh || o.material?.name !== 'vinylBlack' || o.material.userData.cutMat) return; o.geometry.computeBoundingBox(); if (bb.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).applyMatrix4(inv).intersectsBox(hole)) makeCutMesh(o, app.root, true); });
  }

  // frame: moulded, with a ledge and black rubber behind the door (5662); a flat ring for the fittings that bring their own
  if (flat) {
    const fl = new THREE.Mesh(frameGeometry(w + (opts.flangeGrow ?? 0.07), h + (opts.flangeGrow ?? 0.07), opts.flangeWidth, 0.016, { r: r + (opts.flangeGrow ?? 0.06) / 2, rIn: r }), mat('hatchPlastic'));
    fl.position.z = 0.005; // back face recessed 3 mm into the gelcoat (no coplanar faces)
    fl.name = 'hatchFlange.' + opts.id; fl.castShadow = true; fl.receiveShadow = true;
    root.add(fl);
  } else { const fr = mouldedFrame(w, h, r, { fw: (opts.flangeGrow ?? 0.07) / 2, ledge }); fr.name = 'hatchFlange.' + opts.id; root.add(fr); }
  // the thin dark line all round every closed door (photos 2824, 1370): a seal on the flat ones, the shadow of the gap on the moulded ones
  const gasket = flat ? new THREE.Mesh(frameGeometry(w + 0.001, h + 0.001, 0.009, 0.012, { r: r + 0.002, rIn: Math.max(0.01, r - 0.006) }), opts.gasketMat ?? mat('rubberBlack'))
    : markDynamic(new THREE.Mesh(ringSweep(w, h, r, [[-0.0062, 0], [-0.0003, 0]]), opts.gasketMat ?? mat('rubberBlack')));
  gasket.position.z = flat ? 0.0095 : 0.0062; gasket.name = 'hatchGasket.' + opts.id; root.add(gasket);
  // tub (dark molded liner)
  const tub = new THREE.Group(); tub.name = 'hatchBox.' + opts.id;
  tub.position.z = -0.004;
  tub.quaternion.copy(root.userData.plumb); // the box behind stays plumb with the cabinetry
  root.add(tub);
  const liner = opts.lining === undefined ? linerMat() : boxMat(new THREE.MeshStandardMaterial({ color: opts.lining, roughness: 0.6, side: THREE.DoubleSide }));
  // liner walls sit 8 mm inside the cut so they never share a plane with
  // furniture the interior builds tight around the locker. opts.box narrows
  // the box behind the wall (local x0/x1/y0/y1) where cabinetry needs room:
  // the opening then gets a short jamb through the wall and a dark frame face.
  const e = 0.008;
  const bx = opts.box || {};
  const X0 = bx.x0 ?? -w / 2 + e, X1 = bx.x1 ?? w / 2 - e, Y0 = bx.y0 ?? -h / 2 + e, Y1 = bx.y1 ?? h / 2 - e;
  const throat = X0 > -w / 2 + e + 1e-4 || X1 < w / 2 - e - 1e-4 || Y0 > -h / 2 + e + 1e-4 || Y1 < h / 2 - e - 1e-4;
  const zT = flat ? (throat ? 0.028 : 0) : 0.0225; // box liner starts behind the wall skin, or where the moulded frame ends
  const inner = new THREE.Mesh(boxInside(X0, X1, Y0, Y1, -zT, -depth), liner); inner.receiveShadow = true; inner.name = 'hatchLiner.' + opts.id; tub.add(inner);
  if (throat) {
    const ow = flat ? w - 2 * e : w + 0.01, oh = flat ? h - 2 * e : h + 0.01;
    if (flat) { const jamb = new THREE.Mesh(ringSweep(ow, oh, 0.004, [[0, -zT], [0, 0]], 2), liner); jamb.geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(jamb.geometry.attributes.position.count * 2).fill(0.4), 2)); jamb.receiveShadow = true; tub.add(jamb); }
    const tf = throatFace(ow, oh, X0, X1, Y0, Y1, -zT);
    if (tf) { const face = new THREE.Mesh(tf, liner); face.name = 'hatchThroat.' + opts.id; face.receiveShadow = true; tub.add(face); }
  }
  const lc = new THREE.Color(opts.lining ?? 0x2a2b2d), hb = registerBox(app, root, w - 2 * (flat ? 0 : ledge), h - 2 * (flat ? 0 : ledge), { x0: Math.min(X0, -w / 2), x1: Math.max(X1, w / 2), y0: Math.min(Y0, -h / 2), y1: Math.max(Y1, h / 2), depth }, opts.bounce ?? 0.13 + 0.5 * (lc.r + lc.g + lc.b) / 3, opts.ownGloss);

  // door
  const hinge = opts.hinge || 'left';
  const piv = new THREE.Group();
  const hx = hinge === 'left' ? -w / 2 : hinge === 'right' ? w / 2 : 0;
  const hy = hinge === 'top' ? h / 2 : hinge === 'bottom' ? -h / 2 : 0;
  piv.position.set(hx, hy, flat ? 0.014 : 0.0085); piv.userData.bakeOpen = true;         // left out of the light bake: an opened compartment is lit from outside
  root.add(piv);
  const doorGroup = new THREE.Group();
  doorGroup.position.set(-hx, -hy, 0);
  piv.add(doorGroup);
  const doorMat = opts.doorMaterial || mat('hatchPlastic'), gap = flat ? 0.009 : 0.0048, W2 = w - 2 * gap, H2 = h - 2 * gap, r2 = Math.max(0.01, r - (flat ? 0.006 : gap));
  const stamped = opts.back === 'stamped', louvres = [opts.louvered || []].flat(), clickables = [], insides = [];
  if (stamped) {
    const d = stampedDoor(W2, H2, r2, louvres.map((q) => ({ w: q.w ?? w * 0.6, h: q.h ?? h * 0.5, n: q.n ?? 8, x: q.x, y: q.y })));
    d.front[0].name = 'hatchDoor.' + opts.id; doorGroup.add(...d.front, ...d.back); clickables.push(...d.front); insides.push(...d.back);
  } else {
    const zB = opts.thin ? -0.003 : -0.012, dGeo = new THREE.ExtrudeGeometry(roundedRectShape(W2, H2, r2), { depth: 0.004 - zB, bevelEnabled: true, bevelThickness: 0.004, bevelSize: flat ? 0.004 : 0.003, bevelOffset: flat ? 0 : -0.003, bevelSegments: 2, curveSegments: 8 });
    dGeo.translate(0, 0, zB + 0.004);
    const door = new THREE.Mesh(dGeo, doorMat);
    door.castShadow = door.receiveShadow = true;
    door.name = 'hatchDoor.' + opts.id;
    doorGroup.add(door); clickables.push(door);
    if (flat) {
      const inside = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.05, h - 0.05), new THREE.MeshStandardMaterial({ color: opts.insideColor ?? 0xe4e2dc, roughness: 0.5 }));
      inside.rotation.y = Math.PI; inside.position.z = opts.insideZ ?? -0.0155; doorGroup.add(inside); insides.push(inside);
    } else { const bk = flatBack(W2, H2, r2, zB, opts.back === 'smooth' ? mat('hatchPlastic') : pebbleMat()); doorGroup.add(...bk); insides.push(...bk); }
    for (const lv of louvres) {
      const L = louvers(lv.w ?? w * 0.6, lv.h ?? h * 0.5, lv.n ?? 8, doorMat);
      L.position.set(lv.x ?? 0, lv.y ?? 0, 0.012);
      doorGroup.add(L);
      clickables.push(...L.children);
    }
  }
  { // slim hinge rod along the hinge edge
    const vert = hinge === 'left' || hinge === 'right', len = (vert ? h : w) * 0.78;
    const rod = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, len, 4, 10), doorMat);
    if (!vert) rod.rotation.z = Math.PI / 2;
    rod.position.set(hx - Math.sign(hx) * 0.0063, hy - Math.sign(hy) * 0.0063, 0.0125); rod.castShadow = true; doorGroup.add(rod);
    clickables.push(rod, ...insides, gasket); // usable from either side, open or shut
  }
  // keyed latches
  const nl = opts.latches ?? 1;
  const latchPos = opts.latchPos || (hinge === 'left' ? [[w / 2 - 0.05, 0]] : hinge === 'right' ? [[-w / 2 + 0.05, 0]] : hinge === 'top' ? (nl === 2 ? [[-w / 2 + 0.06, -h / 2 + 0.05], [w / 2 - 0.06, -h / 2 + 0.05]] : [[0, -h / 2 + 0.05]]) : [[0, h / 2 - 0.05]]);
  for (const [lx, ly] of latchPos) {
    if (flat) { const k = keyLatch(mat('chrome'), mat('plasticBlack')); k.position.set(lx, ly, 0.008); doorGroup.add(k); clickables.push(...k.children); continue; }
    const k = camLatch(stamped ? 0.0082 : 0.012, stamped ? 0.0072 : opts.thin ? -0.0036 : -0.0126);
    for (const q of [k.front, k.back]) { q.position.set(lx, ly, 0); doorGroup.add(q); clickables.push(...q.children); }
  }
  const ang = opts.openAngle ?? (hinge === 'top' ? 1.35 : 1.7);
  const act = new Actuator({
    duration: opts.duration ?? 0.9, ease: ease.inOut,
    apply: (t) => {
      if (hinge === 'left') piv.rotation.y = -t * ang;
      else if (hinge === 'right') piv.rotation.y = t * ang;
      else if (hinge === 'top') piv.rotation.x = -t * ang;
      else piv.rotation.x = t * ang;
      if (!flat) gasket.visible = t < 0.015;
      opts.onMove?.(t);
    },
    onArrive: (v) => { if (v === 0) playSfx('thunk', root, { zone: 'outside', volume: 0.7 }); opts.onArrive?.(v); },
  });
  markDynamic(piv);
  registerInteractable(clickables, {
    id: 'hatch.' + opts.id, label: opts.label, group: 'Compartments',
    action: () => {
      if (opts.beforeToggle && opts.beforeToggle(act) === false) return;
      if (act.target < 0.5) playSfx('latch', root, { zone: 'outside' }); act.toggle();
    },
    state: () => (act.target > 0.5 ? 'Open' : 'Closed'),
    verb: () => (act.target > 0.5 ? 'Close' : 'Unlock & open'),
  });
  tub.userData.hatch = act;                                    // detailcull.js: shut, its contents are not drawn
  return { root, tub, door: doorGroup, act, w, h, depth, hb, box: { x0: X0, x1: X1, y0: Y0, y1: Y1 } };
}
