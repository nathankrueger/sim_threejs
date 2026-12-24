// Four moulded rubber mud flaps, one behind each wheel. Rear: 0232 (square on) and 1957; front: 5484, 0230, 9458. Each hangs
// just inside the wheel-arch lip, follows it upward in a narrow horn, has its outer edge turned forward 2 cm, a pressed panel
// and an embossed Ford oval low on the plate. Heights and positions measured on 1957, 8489 and 9575.
import * as THREE from 'three';
import { D } from './dims.js';
import { TM, decalMat, drawFordScript } from './mats.js';
import { BS, bedZ } from './bedside.js';
import { cylinderBetween } from '../core/geom.js';
import { relief, fillet, sdf, wrapOn, lerp, ss } from './sculpt.js';

let _rubber = null; const rubber = () => (_rubber ||= Object.assign(new THREE.MeshStandardMaterial({ color: 0x262625, roughness: 0.80, side: THREE.DoubleSide }), { name: 'flapRubber' }));
const oval = () => decalMat('flapOval', 512, 220, (g, w, h) => { drawFordScript(g, w, h, 'rgba(150,153,158,0.045)'); }, { metal: 0, rough: 0.7 });

/** x of a wheel opening's rear lip at height y: arch centre cx, half width a, base and top heights, superellipse n. */
const lipX = (cx, a, base, top, n) => (y) => cx - a * Math.max(0, 1 - Math.max(0, (y - base) / (top - base)) ** n) ** (1 / n);

/** One flap (right side). z0..z1 = inner and outer edge, y0 = bottom, yb = body's lower edge, yh = tip of the horn, lip(y) → x, edge(y) → outer z allowed. */
function flap({ z0, y0, yb, yh, lip, edge, name, lean = 0.016, flip = 1 }) {      // flip = -1 on the mirrored side: the script still reads the right way
  const g = new THREE.Group(); g.name = name;
  const zo = (y) => edge(Math.max(yb, y)), x = (y) => (y >= yb ? lip(y) + 0.013 + 0.018 * ss(yb, yb + 0.10, y) : lip(yb) + 0.013 - lean * ((yb - y) / (yb - y0)) ** 1.5);   // hangs from the lip, trailing back a little at the bottom
  const horn = [0.25, 0.5, 0.75, 1].map((t) => { const y = lerp(yb, yh, t); return [zo(y), y]; }), W = zo(yb) - z0;
  const out = fillet([[z0, y0 + 0.018], [zo(yb) - 0.006, y0], [zo(yb), yb], ...horn, [zo(yh) - 0.014, yh - 0.004], [zo(lerp(yb, yh, 0.45)) - 0.040, lerp(yb, yh, 0.45)], [zo(yb) - 0.125, yb + 0.018], [z0, yb - 0.004]], [0.045, 0.030, 0.10, 0, 0, 0, 0.004, 0.004, 0.12, 0.050, 0.012], 8);
  const P = (z, y) => [x(y), y, z];                              // seen from behind: z to the right, y up, normal rearward
  const pan = fillet([[z0 + W * 0.17, y0 + 0.128], [zo(yb) - 0.040, y0 + 0.112], [zo(yb) - 0.036, yb + 0.10], [z0 + W * 0.17, yb + 0.10]], 0.030, 8), pd = sdf([pan]);
  const oc = [z0 + W * 0.42, y0 + 0.066], oa = 0.076, ob = 0.029;
  const nf = (z, y) => 0.0030 - 0.0026 * ss(-0.004, 0.004, pd(z, y)) + 0.0028 * ss(0.0125, 0.0085, zo(y) - z);       // pressed panel, thicker outer rim (5484, 6271)
  const sheet = wrapOn(relief(out, [], nf, { cell: 0.018, k: 3, roll: 0.0028, skirt: (z, y) => (z > zo(y) - 0.012 ? -0.030 : -0.0055), step: 0.012, fine: (z, y) => Math.abs(pd(z, y)) < 0.012 || zo(y) - z < 0.02 }), P);
  const m = new THREE.Mesh(sheet, rubber()); m.name = 'mudflap'; m.castShadow = m.receiveShadow = true; g.add(m);
  const s = new THREE.Mesh(new THREE.PlaneGeometry(oa * 1.72, oa * 1.72 * 220 / 512), oval()); s.name = 'mudflapScript'; s.scale.x = flip; s.rotation.y = -Math.PI / 2; s.position.set(x(oc[1]) - 0.0042, oc[1], oc[0]); g.add(s);
  { const E = new THREE.CatmullRomCurve3(Array.from({ length: 48 }, (_, i) => { const a = i / 48 * Math.PI * 2, y = oc[1] + Math.sin(a) * ob; return new THREE.Vector3(x(y) - 0.0030, y, oc[0] + Math.cos(a) * oa); }), true), r = new THREE.Mesh(new THREE.TubeGeometry(E, 96, 0.0013, 6, true), rubber()); r.name = 'mudflapOval'; g.add(r); }
  // steel strip and bolts holding its top edge to the body, inside the fender
  const by = yb + 0.004, bar = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.030, W - 0.17), TM.frameBlack()); bar.name = 'mudflapBracket'; bar.position.set(x(by) + 0.009, by - 0.018, z0 + (W - 0.17) / 2 + 0.012); g.add(bar);
  for (const t of [0.10, 0.5, 0.90]) { const z = z0 + 0.012 + (W - 0.17) * t; g.add(Object.assign(cylinderBetween([x(by) - 0.0055, by - 0.018, z], [x(by) + 0.015, by - 0.018, z], 0.0065, TM.frameBlack()), { name: 'mudflapBolt' })); }
  { const y = lerp(yb, yh, 0.30), z = zo(y) - 0.030; g.add(Object.assign(cylinderBetween([x(y) - 0.0045, y, z], [x(y) + 0.004, y, z], 0.0055, TM.frameBlack()), { name: 'mudflapScrew' })); }
  return g;
}

export function buildMudflaps(root) {
  const RA = BS.lip, RB = D.rearArch.base, rear = lipX(0, RA.a, RB, RA.top, RA.n), FA = D.frontArch, front = lipX(D.frontAxleX, FA.a, D.rockerY + 0.020, FA.top, 2.4);
  for (const s of [1, -1]) {
    const side = new THREE.Group(); side.name = 'mudflaps_' + (s > 0 ? 'R' : 'L'); if (s < 0) side.scale.z = -1; root.add(side);
    side.add(flap({ flip: s, name: 'mudflapRear', z0: 0.700, y0: 0.250, yb: RB + 0.004, yh: 0.760, lip: rear, edge: (y) => bedZ(rear(y) - 0.012, y) - 0.006 }));
    side.add(flap({ flip: s, name: 'mudflapFront', z0: 0.700, y0: 0.300, yb: D.rockerY + 0.026, yh: 0.760, lean: 0.045, lip: front, edge: (y) => 0.986 - 0.020 * ss(0.40, 0.70, y) }));
  }
}
