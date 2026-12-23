// Generic exterior compartment: molded flange, hinged door (side or top hinge,
// gas-strut style swing), keyed latches, recessed tub, optional louvers.
import * as THREE from 'three';
import { CAMPER } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { frameGeometry, roundedRectShape } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { addCut, onWall, keyLatch } from './util.js';
import { markDynamic } from './merge.js';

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
 * opts: { id, label, hinge: 'left'|'right'|'top'|'bottom', depth, r, openAngle, latches, louvered, doorColor, onOpen }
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
  const outer = opts.surface ?? (W === 'right' || W === 'left' ? CAMPER.halfWidth : W === 'rear' ? CAMPER.rearWallX : CAMPER.frontWallX);
  if (W === 'right' || W === 'left') addCut('hatch.' + opts.id, [a, yc, Math.sign(W === 'right' ? 1 : -1) * Math.abs(outer)], [w / 2 - 0.004, h / 2 - 0.004, opts.cutDepth ?? 0.03], r, 2);
  else addCut('hatch.' + opts.id, [outer, yc, a], [opts.cutDepth ?? 0.03, h / 2 - 0.004, w / 2 - 0.004], r, 0);

  // flange (molded white frame)
  const fl = new THREE.Mesh(frameGeometry(w + (opts.flangeGrow ?? 0.07), h + (opts.flangeGrow ?? 0.07), opts.flangeWidth ?? 0.045, 0.016, { r: r + (opts.flangeGrow ?? 0.06) / 2, rIn: r }), mat('hatchPlastic'));
  fl.position.z = 0.005; // back face recessed 3 mm into the gelcoat (no coplanar faces)
  fl.name = 'hatchFlange.' + opts.id; fl.castShadow = true; fl.receiveShadow = true;
  root.add(fl);
  // black gasket: the thin dark line all round every door (photos 2824, 1370)
  const gasket = new THREE.Mesh(frameGeometry(w + 0.001, h + 0.001, 0.009, 0.012, { r: r + 0.002, rIn: Math.max(0.01, r - 0.006) }), opts.gasketMat ?? mat('rubberBlack'));
  gasket.position.z = 0.0095; gasket.name = 'hatchGasket.' + opts.id; root.add(gasket);
  // tub (dark molded liner)
  const tub = new THREE.Group();
  tub.position.z = -0.004;
  tub.quaternion.copy(root.userData.plumb); // the box behind stays plumb with the cabinetry
  root.add(tub);
  const liner = new THREE.MeshStandardMaterial({ color: opts.lining ?? 0x232323, roughness: 0.85, side: THREE.DoubleSide });
  const backMat = new THREE.MeshStandardMaterial({ color: opts.lining ?? 0x1b1b1b, roughness: 0.9 });
  // liner walls sit 8 mm inside the cut so they never share a plane with
  // furniture the interior builds tight around the locker. opts.box narrows
  // the box behind the wall (local x0/x1/y0/y1) where cabinetry needs room:
  // the opening then gets a short jamb through the wall and a dark frame face.
  const e = 0.008;
  const bx = opts.box || {};
  const X0 = bx.x0 ?? -w / 2 + e, X1 = bx.x1 ?? w / 2 - e, Y0 = bx.y0 ?? -h / 2 + e, Y1 = bx.y1 ?? h / 2 - e;
  const throat = X0 > -w / 2 + e + 1e-4 || X1 < w / 2 - e - 1e-4 || Y0 > -h / 2 + e + 1e-4 || Y1 < h / 2 - e - 1e-4;
  const zT = throat ? 0.028 : 0; // box liner starts behind the wall skin
  const cx = (X0 + X1) / 2, cy = (Y0 + Y1) / 2, bw = X1 - X0, bh = Y1 - Y0, dd = depth - zT;
  const back = new THREE.Mesh(new THREE.PlaneGeometry(bw, bh), backMat);
  back.position.set(cx, cy, -depth); tub.add(back);
  const sides = [
    [bw, dd, [cx, Y1, -(depth + zT) / 2], [Math.PI / 2, 0, 0]],
    [bw, dd, [cx, Y0, -(depth + zT) / 2], [-Math.PI / 2, 0, 0]],
    [dd, bh, [X1, cy, -(depth + zT) / 2], [0, -Math.PI / 2, 0]],
    [dd, bh, [X0, cy, -(depth + zT) / 2], [0, Math.PI / 2, 0]],
  ];
  if (throat) {
    const ow = w - 2 * e, oh = h - 2 * e;
    sides.push(
      [ow, zT, [0, oh / 2, -zT / 2], [Math.PI / 2, 0, 0]],
      [ow, zT, [0, -oh / 2, -zT / 2], [-Math.PI / 2, 0, 0]],
      [zT, oh, [ow / 2, 0, -zT / 2], [0, -Math.PI / 2, 0]],
      [zT, oh, [-ow / 2, 0, -zT / 2], [0, Math.PI / 2, 0]],
    );
    const fs = new THREE.Shape([new THREE.Vector2(-ow / 2, -oh / 2), new THREE.Vector2(ow / 2, -oh / 2), new THREE.Vector2(ow / 2, oh / 2), new THREE.Vector2(-ow / 2, oh / 2)]);
    fs.holes.push(new THREE.Path([new THREE.Vector2(X0, Y0), new THREE.Vector2(X0, Y1), new THREE.Vector2(X1, Y1), new THREE.Vector2(X1, Y0)]));
    const face = new THREE.Mesh(new THREE.ShapeGeometry(fs), liner);
    face.position.z = -zT; face.name = 'hatchThroat.' + opts.id; face.receiveShadow = true; tub.add(face);
  }
  for (const [pw, ph, p, rot] of sides) { const m = new THREE.Mesh(new THREE.PlaneGeometry(pw, ph), liner); m.position.set(...p); m.rotation.set(...rot); m.receiveShadow = true; tub.add(m); }

  // door
  const hinge = opts.hinge || 'left';
  const piv = new THREE.Group();
  const hx = hinge === 'left' ? -w / 2 : hinge === 'right' ? w / 2 : 0;
  const hy = hinge === 'top' ? h / 2 : hinge === 'bottom' ? -h / 2 : 0;
  piv.position.set(hx, hy, 0.014); piv.userData.bakeOpen = true;         // left out of the light bake: an opened compartment is lit from outside
  root.add(piv);
  const doorGroup = new THREE.Group();
  doorGroup.position.set(-hx, -hy, 0);
  piv.add(doorGroup);
  const dShape = roundedRectShape(w - 0.018, h - 0.018, Math.max(0.01, r - 0.006));
  const dGeo = new THREE.ExtrudeGeometry(dShape, { depth: 0.016, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 8 });
  dGeo.translate(0, 0, -0.008);
  const doorMat = opts.doorMaterial || mat('hatchPlastic');
  const door = new THREE.Mesh(dGeo, doorMat);
  door.castShadow = door.receiveShadow = true;
  door.name = 'hatchDoor.' + opts.id;
  doorGroup.add(door);
  // inner face (aluminum-backed insulation look)
  const inside = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.05, h - 0.05), new THREE.MeshStandardMaterial(opts.insideColor ? { color: opts.insideColor, roughness: 0.5 } : { color: 0xb9bcbf, metalness: 0.6, roughness: 0.55 }));
  inside.rotation.y = Math.PI; inside.position.z = -0.0155; doorGroup.add(inside);
  const clickables = [door];
  for (const lv of [opts.louvered || []].flat()) {
    const L = louvers(lv.w ?? w * 0.6, lv.h ?? h * 0.5, lv.n ?? 8, doorMat);
    L.position.set(lv.x ?? 0, lv.y ?? 0, 0.012);
    doorGroup.add(L);
    clickables.push(...L.children);
  }
  { // slim hinge rod along the hinge edge
    const vert = hinge === 'left' || hinge === 'right', len = (vert ? h : w) * 0.78;
    const rod = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, len, 4, 10), doorMat);
    if (!vert) rod.rotation.z = Math.PI / 2;
    rod.position.set(hx * 0.965, hy * 0.965, 0.0125); rod.castShadow = true; doorGroup.add(rod);
    clickables.push(rod, inside, gasket); // usable from either side, open or shut
  }
  // keyed latches
  const nl = opts.latches ?? 1;
  const latchPos = opts.latchPos || (hinge === 'left' ? [[w / 2 - 0.05, 0]] : hinge === 'right' ? [[-w / 2 + 0.05, 0]] : hinge === 'top' ? (nl === 2 ? [[-w / 2 + 0.06, -h / 2 + 0.05], [w / 2 - 0.06, -h / 2 + 0.05]] : [[0, -h / 2 + 0.05]]) : [[0, h / 2 - 0.05]]);
  for (const [lx, ly] of latchPos) {
    const k = keyLatch(mat('chrome'), mat('plasticBlack'));
    k.position.set(lx, ly, 0.008);
    doorGroup.add(k);
    clickables.push(...k.children);
  }
  const ang = opts.openAngle ?? (hinge === 'top' ? 1.35 : 1.7);
  const act = new Actuator({
    duration: opts.duration ?? 0.9, ease: ease.inOut,
    apply: (t) => {
      if (hinge === 'left') piv.rotation.y = -t * ang;
      else if (hinge === 'right') piv.rotation.y = t * ang;
      else if (hinge === 'top') piv.rotation.x = -t * ang;
      else piv.rotation.x = t * ang;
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
  return { root, tub, door: doorGroup, act, w, h, depth, box: { x0: X0, x1: X1, y0: Y0, y1: Y1 } };
}
