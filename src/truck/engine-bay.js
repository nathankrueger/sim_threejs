// Under the hood: 6.7L High Output Power Stroke of a 2025 Super Duty.
// Laid out from the owner's reference photo (_assets/ref_engine_bay_2025.png), taken from the front passenger corner toward the driver's side of the cowl. Its
// camera was worked out, so parts are placed by where they sit in that picture: Q(u, v, y) = pixel column and row, height above the ground (engine-bay-kit.js).
// What the photo cuts off (the driver's front corner, the panel up to the grille) follows an older picture taken from the grille; what neither shows is dark
// masses only. No engine cover: the real one shows its castings.
//   engine-bay-kit.js     placing, shapes, castings, darkness between the parts
//   engine-bay-mats.js    surfaces, printing, light under the open hood
//   engine-bay-bits.js    bolts, clamps, plugs, hoses, labels
//   engine-bay-pass.js    battery, connectors, air box, bellows, intake elbow, painted inner fenders
//   engine-bay-engine.js  upper and lower intake, throttle body, exhaust gas recirculation, exhaust, hoses across
//   engine-bay-front.js   coolant bottles, fan shroud, front panel, brake booster, fuel filter, dipstick, charge pipe, cowl wall
// Depth: one photo cannot tell it. Where Ford's 6.7 L book shows how the parts stand to each other from above and from the side, that decides; and
// `node scripts/bayclash.mjs` lists parts that run through each other and hoses that end in the air.
import * as THREE from 'three';
import { Bay, V, box, at, clamp } from './engine-bay-kit.js';
import { bayMaterials, bayOpen } from './engine-bay-mats.js';
import { bits } from './engine-bay-bits.js';
import { passengerSide } from './engine-bay-pass.js';
import { engineMiddle } from './engine-bay-engine.js';
import { coolantBottle, frontEnd, driverSide, cowlFront } from './engine-bay-front.js';

export function buildEngineBay(root, front) {
  const g = new THREE.Group(); g.name = 'engineBay'; root.add(g); const fan = new THREE.Group(); fan.name = 'engineFan'; g.add(fan);
  const M = bayMaterials(), B = new Bay(), X = bits(B, M);
  // firewall and floor: dark, so nothing is seen through to the ground; the strip closes the view into the cab behind the hood's rear edge
  B.put(M.low, at(box(0.02, 0.62, 1.74, 0.004, { sub: 0.1 }), V(3.985, 1.145, 0)), 0x101011); B.put(M.low, at(box(0.51, 0.02, 1.36, 0.004, { sub: 0.1 }), V(4.895, 0.86, 0)), 0x101011); B.put(M.low, at(box(0.70, 0.02, 0.94, 0.004, { sub: 0.1 }), V(4.30, 0.86, 0)), 0x101011); B.put(M.low, at(box(0.008, 0.112, 1.62, 0.002, { sub: 0.2 }), V(3.934, 1.452, 0)), 0x101011);
  for (const s of [1, -1]) B.put(M.low, at(box(0.70, 0.02, 0.24, 0.004, { sub: 0.1 }), V(4.30, 0.978, s * 0.58)), 0x101011);      // over the coil springs and shocks the floor lies above their towers: in one level it cut through the coils, seen from the wheel
  passengerSide(B, M, X); engineMiddle(B, M, X); coolantBottle(B, M, X); frontEnd(B, M, X, fan); driverSide(B, M, X); cowlFront(B, M, X);
  B.build(g);
  // the light comes in as the hood goes up
  const lid = front?.hoodPivot, look = () => { const t = clamp((lid ? lid.rotation.z / 0.98 : 1) * 1.25, 0, 1); bayOpen.value = t * t * (3 - 2 * t); }; g.traverse((o) => { if (o.isMesh) o.onBeforeRender = look; });
  return { group: g, fan };
}
