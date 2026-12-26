// Dometic Midi Heki (lever version) skylight over the bed: domed acrylic lid hinged at the FRONT edge.
// A white bow handle inside the shaft, above the blinds, swings down and pushes the lid up to 3 detents
// (15/30/45°): oval bar, rounded corners, ends curling outward into the side linkages (3078, user sketch). What one sees of it from
// the bed, frame, blackout blind and flyscreen: heki-inside.js.
import * as THREE from 'three';
import { OPENINGS, ceilingYAt } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { frameGeometry, roundedRectShape, rbox } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { addStay } from '../../core/stays.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { cabinMats } from './fans.js';
import { addCut } from './util.js';
import { roofYAt, roofSlopeAt } from './shell.js';
import { lieOnRoof } from './roof-bed.js';
import { markDynamic } from './merge.js';
import { buildHekiInside } from './heki-inside.js';

export function buildHeki(app, group) {
  const H = OPENINGS.roof.heki;
  const x = H.x, z = H.z;
  const sx = H.sizeX, sz = H.sizeZ; // 0.5 (x) × 0.7 (z) cut-out
  const yR = roofYAt(x), slope = roofSlopeAt(x);
  const ceilAt = ceilingYAt(x, 0);
  addCut('heki', [x, (yR + ceilAt) / 2 - 0.02, z], [sx / 2, (yR - ceilAt) / 2 + 0.14, sz / 2], 0.04, 1);
  const root = new THREE.Group(); root.name = 'heki';
  root.position.set(x, yR, z);
  root.rotation.z = slope;
  group.add(root);
  // exterior frame (raised curb)
  const curb = new THREE.Mesh(frameGeometry(sz + 0.18, sx + 0.18, 0.095, 0.06, { r: 0.07, rIn: 0.03 }), mat('plasticWhite'));
  curb.rotation.x = -Math.PI / 2; curb.rotation.z = Math.PI / 2; curb.position.y = 0.027; curb.castShadow = true; curb.name = 'hekiCurb'; root.add(curb); lieOnRoof(curb, { frame: root, full: 0.004, none: 0.05 });      // its top stays level across the ridge, its foot follows the roof down on both sides
  // lid: domed acrylic, hinged at the FRONT edge (+x, toward the cab); lifts at the rear (photos 8408, 3078)
  const hinge = new THREE.Group(); hinge.position.set(sx / 2 + 0.07, 0.065, 0); root.add(hinge);
  const lidShape = roundedRectShape(sx + 0.13, sz + 0.13, 0.07);
  const lidGeo = new THREE.ExtrudeGeometry(lidShape, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 4, curveSegments: 12 });
  lidGeo.rotateX(-Math.PI / 2);
  // dome it
  { const p = lidGeo.attributes.position; for (let i = 0; i < p.count; i++) { const lx = p.getX(i) / ((sx + 0.13) / 2), lz = p.getZ(i) / ((sz + 0.13) / 2); p.setY(i, p.getY(i) + 0.035 * Math.max(0, 1 - lx * lx) * Math.max(0, 1 - lz * lz)); } lidGeo.computeVertexNormals(); }
  // clear, colourless acrylic, dome and inner sheet (user; 5614, 6251, 8408: sky and trees show in their own colours). A pane adds its mirror image and takes a little light: the blending
  // is 'picture behind x 0.96 + mirror image', not the usual mix, in which so clear a pane would mirror nothing. Through all three faces 88 % is left
  const lidMat = new THREE.MeshPhysicalMaterial({ name: 'hekiLid', color: 0x000000, roughness: 0.05, transparent: true, opacity: 0.04, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, specularIntensity: 0.6, clearcoat: 0.6, clearcoatRoughness: 0.04, depthWrite: false, side: THREE.DoubleSide });
  const lid = new THREE.Mesh(lidGeo, lidMat); lid.position.set(-(sx / 2 + 0.07), 0, 0); lid.renderOrder = 2;
  hinge.add(lid);
  // inner glazing: a flat acrylic sheet under the dome (lifts with it)
  const pane = new THREE.Mesh(new THREE.PlaneGeometry(sx + 0.06, sz + 0.06), lidMat);
  pane.rotation.x = -Math.PI / 2; pane.position.set(-(sx / 2 + 0.07), -0.006, 0); pane.renderOrder = 2; pane.name = 'hekiInnerPane';
  hinge.add(pane);
  const lidFrame = new THREE.Mesh(frameGeometry(sz + 0.16, sx + 0.16, 0.035, 0.03, { r: 0.075, rIn: 0.045 }), mat('plasticWhite'));
  lidFrame.rotation.x = -Math.PI / 2; lidFrame.rotation.z = Math.PI / 2; lidFrame.position.set(-(sx / 2 + 0.07), 0.01, 0); hinge.add(lidFrame);
  // two flat stays carry the open lid (inferred: no photo shows the lid from the side). Each is pinned to the side of the lid's frame halfway back and slides with its foot
  // on the curb; it keeps its length (tests/stays.test.mjs)
  const SL = sx * 0.55 - 0.050, SZ = sz / 2 + 0.0826, stays = [], AX = new THREE.Vector3(0, 0, 1), along = new THREE.Vector3(), side = new THREE.Vector3(), turn = new THREE.Matrix4();
  for (const s of [-1, 1]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.012, SL + 0.012), mat('plasticGrey')); root.add(st); stays.push({ st, s, a: new THREE.Vector3(0, 0.0630, s * SZ), b: new THREE.Vector3(), foot: new THREE.Vector3(), q: new THREE.Vector3(-sx * 0.55, 0.0060, s * SZ) }); }

  // frame, blinds and shaft under it: heki-inside.js. The shaft stands in front of the curb up to the glass: the curb's own inside is lit as outdoors and showed as a dark blue band (8408)
  const { inner, fixed, moving, blindAct, flyAct, setBlind, setFly, label: blindLabel } = buildHekiInside(app, root, { y: ceilAt - yR, yGlass: 0.0565 }), inWhite = cabinMats().white;
  // bow handle, pivoted on the lid's sides halfway back; it lies flat under the glass when the lid is shut
  const handle = new THREE.Group(); handle.name = 'hekiHandle';
  const PX = -0.015, ZF = sz / 2 - 0.034, xg = -(sx / 2 - 0.040) - PX;       // pivot x, foot z, grip x (from the pivot)
  handle.position.set(-(sx / 2 + 0.07) + PX, -0.030, 0); hinge.add(handle);
  const half = [[0.004, ZF + 0.012], [-0.012, ZF + 0.004], [-0.034, ZF - 0.010], [-0.075, ZF - 0.017], [xg * 0.62, ZF - 0.018], [xg + 0.052, ZF - 0.020], [xg + 0.016, ZF - 0.034], [xg + 0.001, ZF - 0.070], [xg + 0.002, ZF - 0.120], [xg + 0.011, ZF * 0.38], [xg + 0.016, 0]];
  const path = new THREE.CatmullRomCurve3([...half, ...half.slice(0, -1).reverse().map(([px2, pz]) => [px2, -pz])].map(([px2, pz]) => new THREE.Vector3(px2, 0, pz)), false, 'centripetal');
  const barG = (() => { // oval section swept along the bow, slimmer toward the feet, closed ends
    const NS = 150, NR = 18, pos = [], idx = [], P = new THREE.Vector3(), T = new THREE.Vector3();
    for (let i = 0; i <= NS; i++) {
      const u = i / NS; path.getPointAt(u, P); path.getTangentAt(u, T); const nx = -T.z, nz = T.x;
      const e = Math.min(u, 1 - u), cap = Math.min(1, e / 0.010), k = Math.sqrt(1 - (1 - cap) ** 2), wide = (0.0120 + 0.0045 * THREE.MathUtils.smoothstep(e, 0.02, 0.10)) * Math.max(k, 0.02), thick = (0.0068 + 0.0014 * THREE.MathUtils.smoothstep(e, 0.02, 0.10)) * Math.max(k, 0.02);
      for (let r = 0; r <= NR; r++) { const a2 = r / NR * Math.PI * 2, c = Math.cos(a2), s2 = Math.sin(a2), w2 = Math.sign(c) * Math.abs(c) ** 0.8 * wide; pos.push(P.x + nx * w2, Math.sign(s2) * Math.abs(s2) ** 0.8 * thick, P.z + nz * w2); }
    }
    for (let i = 0; i < NS; i++) for (let r = 0; r < NR; r++) { const a2 = i * (NR + 1) + r, b2 = a2 + NR + 1; idx.push(a2, a2 + 1, b2, a2 + 1, b2 + 1, b2); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    const N2 = g.attributes.normal; for (let i = 0; i <= NS; i++) { const a2 = i * (NR + 1), b2 = a2 + NR, v = new THREE.Vector3(N2.getX(a2) + N2.getX(b2), N2.getY(a2) + N2.getY(b2), N2.getZ(a2) + N2.getZ(b2)).normalize(); N2.setXYZ(a2, v.x, v.y, v.z); N2.setXYZ(b2, v.x, v.y, v.z); }
    return g;
  })();
  const grip = new THREE.Mesh(barG, inWhite); grip.castShadow = grip.receiveShadow = true; grip.name = 'hekiGrip'; handle.add(grip);
  // side linkages on the lid: slim plate with a dark slot and two screws, where the feet pivot
  const linkMeshes = [];
  for (const sd of [-1, 1]) {
    const pl = rbox(0.190, 0.024, 0.006, mat('plasticWhite'), { r: 0.0025 }); pl.position.set(-(sx / 2 + 0.07) + PX - 0.040, -0.026, sd * (sz / 2 - 0.012)); hinge.add(pl); linkMeshes.push(pl);
    for (const [dx, wx, hy] of [[-0.052, 0.034, 0.0055], [0.028, 0.022, 0.0050]]) { const sl = new THREE.Mesh(new THREE.BoxGeometry(wx, hy, 0.0008), mat('plasticBlack')); sl.position.set(dx, 0, -sd * 0.0033); pl.add(sl); }
    for (const dx of [-0.084, 0.080]) { const sc = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0034, 0.0014, 12).rotateX(Math.PI / 2), mat('stainlessDark')); sc.position.set(dx, 0, -sd * 0.0034); pl.add(sc); }
    const pin = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.018, 16).rotateX(Math.PI / 2), mat('plasticGrey')); pin.position.set(0, 0, sd * (ZF + 0.014)); handle.add(pin); linkMeshes.push(pin);
  }
  markDynamic(hinge, handle, moving, stays.map((q) => q.st));
  const lidAct = new Actuator({
    duration: 1.6, ease: ease.linear,
    apply: (t) => {
      hinge.rotation.z = -THREE.MathUtils.degToRad(45) * ease.inOut(t);
      handle.rotation.z = Math.min(1, t * 4) * 0.45 + t * 0.55;   // the bow swings down first, then hangs from the rising lid
      for (const s of stays) {
        s.b.copy(s.q).applyAxisAngle(AX, hinge.rotation.z).add(hinge.position); const dy = s.b.y - s.a.y; s.a.x = s.b.x + Math.sqrt(SL * SL - dy * dy); s.foot.copy(s.a).y = 0.0570;
        along.subVectors(s.b, s.a).normalize(); s.st.position.copy(s.a).lerp(s.b, 0.5); s.st.quaternion.setFromRotationMatrix(turn.makeBasis(AX, side.crossVectors(along, AX), along));
        s.st.visible = t > 0.03;
      }
    },
  });
for (const s of stays) addStay({ name: `skylight ${s.s < 0 ? 'left' : 'right'}`, act: lidAct, from: 0.05, space: root, a: s.a, b: s.b, foot: s.foot, move: hinge, tip: [s.q.x, s.q.y, s.s * (sz / 2 + 0.0800)], tube: s.st, rod: s.st, radius: 0.0025, own: [] });
  const DET = [0, 1 / 3, 2 / 3, 1]; // 0°, 15°, 30°, 45°
  const detIdx = () => DET.reduce((b, v, i) => (Math.abs(v - lidAct.target) < Math.abs(DET[b] - lidAct.target) ? i : b), 0);
  const toDet = (i) => { lidAct.set(DET[i]); playSfx('click', inner, { zone: 'camper' }); setTimeout(() => playSfx('latch', inner, { zone: 'camper', volume: 0.5 }), 900); };
  registerInteractable([lid, lidFrame, pane, grip, curb, ...linkMeshes, ...fixed], {
    id: 'heki', label: 'Heki skylight (over bed)', group: 'Bed',
    action: () => { const i = detIdx(); toDet(i >= 3 ? 0 : i + 1); },
    state: () => `${lidAct.moving ? 'Moving…' : ['Closed', 'Vent 15°', '30°', 'Open 45°'][detIdx()]} · ${blindLabel()}`,
    verb: () => (detIdx() >= 3 ? 'Pull bar down — close' : 'Push bar up — next detent'),
    extra: [
      { label: 'Close', action: () => toDet(0) }, { label: '15°', action: () => toDet(1) }, { label: '30°', action: () => toDet(2) }, { label: '45°', action: () => toDet(3) },
      { label: 'Blackout', action: () => setBlind(blindAct.target > 0.5 ? 0 : 1) },
      { label: 'Screen', action: () => setFly(flyAct.target > 0.5 ? 0 : 1) },
      { label: '½ + ½', action: () => { blindAct.set(0.5); flyAct.set(0.5); } },
    ],
  });
  return { lidAct, blindAct, flyAct };
}
