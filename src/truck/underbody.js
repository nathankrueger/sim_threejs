// What sits under the bed and behind the wheels: wheel housings, frame, axles, springs, shocks, driveline, tank, spare.
// From the photos: the rear housing's smooth inner wall with the frame, brackets and flat spring pack below it (5683, 6810); the front
// one's moulded liner with an opening to the big black coil spring, its tower plate with bolts, and the shock behind it (0230, 9458);
// the hitch's cross tube (5911). Everything hidden in them (axle housings, driveshafts, tank, cross members, overload leaves, steering,
// brakes, where the spare hangs) is INFERRED from a 2023-26 F-350 DRW 4x4.
// All of it is matte and dusty: a thin bright edge down here would only break up into dots.
import * as THREE from 'three';
import { D } from './dims.js';
import { archSE } from './loft.js';
import { bedZ, bodyBottom, NOTCH, STEP } from './bedside.js';
import { cylinderBetween, tube } from '../core/geom.js';
import { spareTire } from './wheels.js';

/**
 * Daylight that comes in from the sides, under the body and through the wheel openings. The baked light volume was made with a closed plate
 * where the axle now is, and its 25 cm grid is too coarse for the gaps down here anyway: so take the light in the open beside the truck
 * (baked as well, so it follows the time of day) and let it fade toward the middle.
 */
const GLOW = `
vec3 underGI( vec3 w, vec3 n, int zone ) {
	if ( zone != 0 ) return giIrradiance( w, n, zone );
	mat3 m = mat3( lzWorldToRig ); vec3 p = ( lzWorldToRig * vec4( w, 1.0 ) ).xyz, nr = m * n, add = vec3( 0.0 );
	for ( int i = 0; i < 2; i ++ ) {
		float s = i == 0 ? 1.0 : - 1.0; vec3 q = vec3( p.x, 0.45, s * 1.50 ), f = vec3( 0.0, - 0.25, s * 0.97 );
		add += giIrradiance( w + ( q - p ) * m, normalize( vec3( 0.0, 0.1, s ) ) * m, 0 ) * exp( - max( 0.0, 1.15 - s * p.z ) / 0.50 ) * ( 0.22 + 0.78 * max( 0.0, dot( nr, f ) ) );
	}
	return add * 2.0;
}
#define giIrradiance( w, n, z ) underGI( w, n, z )
#include <envmap_physical_pars_fragment>
#undef giIrradiance
`;
function sideLit(m) {
  m.onBeforeCompile = (sh) => { if (m.userData.lzPatched) sh.fragmentShader = sh.fragmentShader.replace('#include <envmap_physical_pars_fragment>', GLOW); };
  m.customProgramCacheKey = () => 'underbody'; m.userData.unique = true; return m;
}
const made = {}, mat = (k, color, roughness = 0.94, o = {}) => (made[k] ||= sideLit(new THREE.MeshStandardMaterial({ name: k, color, roughness, metalness: 0, ...o })));
export const UM = {
  frame: () => mat('underFrame', 0x3a3631, 0.93), cast: () => mat('underCasting', 0x48423a, 0.94), spring: () => mat('underSpring', 0x3c3732, 0.92),
  tub: () => mat('underTub', 0x393530, 0.97, { side: THREE.DoubleSide }), rubber: () => mat('underRubber', 0x1c1b1a, 0.97), tank: () => mat('underTank', 0x2e2c2a, 0.92),
  shaft: () => mat('underShaft', 0x524c45, 0.9), brake: () => mat('underBrake', 0x463c32, 0.92),
};

/** Straight-sided beam through stations { x, y0, y1, z0, z1 } (x rising), closed at both ends, flat shaded. */
function beam(st, m, name, parent) {
  const pos = [], quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d), P = (s) => [[s.x, s.y0, s.z0], [s.x, s.y0, s.z1], [s.x, s.y1, s.z1], [s.x, s.y1, s.z0]];
  for (let i = 0; i < st.length - 1; i++) { const a = P(st[i]), b = P(st[i + 1]); for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; quad(a[k], b[k], b[n], a[n]); } }
  { const a = P(st[0]), b = P(st[st.length - 1]); quad(a[0], a[1], a[2], a[3]); quad(b[0], b[3], b[2], b[1]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); g.computeVertexNormals();
  return put(g, m, name, parent);
}
function put(g, m, name, parent) { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; parent.add(o); return o; }
const box = (x0, x1, y0, y1, z0, z1, m, name, parent) => put(new THREE.BoxGeometry(x1 - x0, y1 - y0, Math.abs(z1 - z0)).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), m, name, parent);
const rod = (a, b, r, m, name, parent, o) => { const c = cylinderBetween(a, b, r, m, { radialSegments: 14, ...o }); c.name = name; c.receiveShadow = true; parent.add(c); return c; };
const hose = (P, r, name, parent, m = UM.rubber()) => { const o = tube(P, r, m, { segments: 40, radial: 10 }); o.name = name; o.receiveShadow = true; parent.add(o); return o; };
/** Grid of points f(u, v) → [x, y, z] with smooth normals. */
function sheet(f, nu, nv, m, name, parent) {
  const pos = [], uv = [], idx = [], n = nv + 1;
  for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { pos.push(...f(i / nu, j / nv)); uv.push(i / nu, j / nv); }
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * n + j, b = a + n; idx.push(a, b, a + 1, a + 1, b, b + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return put(g, m, name, parent);
}
const sides = (g, name, f) => { for (const s of [1, -1]) { const h = new THREE.Group(); h.name = name; if (s < 0) h.scale.z = -1; g.add(h); f(h, s); } };

const CEIL = 0.934, ZI = 0.885;                 // underside of the bed floor; inner face of the double-walled bed side
const RA = D.rearArch, FX = D.frontAxleX, WY = D.wheelY, ZF = D.frameHalfW + 0.035;
/** Frame rail: bottom and top edge. Level under the cab, up over the rear axle and on to the bumper, whose deck lies over their low ends. */
const RAIL = [[-1.24, 0.700, 0.762], [D.bedSillX + 0.007, 0.700, 0.762], [D.bedSillX + 0.008, 0.700, 0.895], [0.72, 0.700, 0.895], [0.86, 0.672, 0.870], [1.04, 0.565, 0.765], [1.16, 0.520, 0.720], [D.frontBumperX - 0.35, 0.520, 0.720]];
const railAt = (x) => { for (let i = 1; i < RAIL.length; i++) if (x <= RAIL[i][0]) { const a = RAIL[i - 1], b = RAIL[i], t = Math.max(0, (x - a[0]) / (b[0] - a[0])); return [a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; } return RAIL[RAIL.length - 1].slice(1); };

function wheelHousings(root) {
  sides(root, 'wheelHousing', (g) => {
    const a = RA.a - 0.012, top = RA.top - 0.012, arc = (x) => archSE(x, 0, a, top, RA.base, 2.35), xs = (u) => -a * Math.cos(Math.PI * u);
    sheet((u, v) => { const x = xs(u); return [x, arc(x), 1.195 + (ZI - 1.195) * v]; }, 56, 1, UM.tub(), 'wheelTub', g);
    sheet((u, v) => { const x = xs(u), y = arc(x); return [x, Math.min(CEIL, y) + (y - Math.min(CEIL, y)) * v, ZI]; }, 56, 1, UM.tub(), 'wheelTubStep', g);
    // inner side of the double-walled bed side, from the skin's bottom flange up to the bed floor, ahead of the wheel and behind it
    for (const [x0, x1] of [[NOTCH.x, -a], [a, STEP.x[0] - 0.004]]) {
      const n = 16, X = (u) => x0 + (x1 - x0) * u, zb = (x) => bedZ(x, bodyBottom(x)) - 0.076;
      sheet((u, v) => { const x = X(u), y = bodyBottom(x) + 0.0015; return v < 0.5 ? [x, y, zb(x) + (ZI - zb(x)) * v * 2] : [x, y + (CEIL - y) * (v * 2 - 1), ZI]; }, n, 2, UM.tub(), 'bedSideInner', g);
    }
    box(STEP.x[0] - 0.004, D.bedFrontOuterX - 0.035, 0.600, CEIL, 0.780, 0.790, UM.tub(), 'bedStepBack', g);   // behind the step's recess
    box(STEP.x[0] - 0.012, STEP.x[0] - 0.004, 0.590, CEIL, 0.780, 0.930, UM.tub(), 'bedStepEnd', g);
  });
  box(D.bedSillX + 0.010, D.bedFrontOuterX - 0.035, CEIL, CEIL + 0.004, -0.884, 0.884, UM.tub(), 'bedFloorUnder', root);
}

function frame(root) {
  sides(root, 'frame', (g) => {
    const w = (z0, z1, f) => RAIL.map(([x, a, b]) => ({ x, ...f(a, b), z0, z1 }));
    beam(w(ZF - 0.010, ZF, (a, b) => ({ y0: a, y1: b })), UM.frame(), 'frameWeb', g);
    beam(w(ZF - 0.070, ZF - 0.010, (a) => ({ y0: a, y1: a + 0.010 })), UM.frame(), 'frameFlange', g);
    beam(w(ZF - 0.070, ZF - 0.010, (a, b) => ({ y0: b - 0.010, y1: b })), UM.frame(), 'frameFlange', g);
    beam(w(ZF - 0.070, ZF - 0.062, (a, b) => ({ y0: a + 0.010, y1: b - 0.010 })).slice(5), UM.frame(), 'frameBoxed', g);   // boxed from the cab forward
    // holes and bolt heads along the web (6810 shows pairs of them behind the wheel and ahead of it)
    for (const [x, dy, r] of [[-1.05, 0.05, 0.012], [-0.92, 0.10, 0.010], [-0.86, 0.10, 0.010], [-0.52, 0.06, 0.014], [-0.38, 0.13, 0.010], [0.28, 0.12, 0.010], [0.40, 0.06, 0.014], [0.52, 0.13, 0.010], [0.60, 0.13, 0.010]]) { const y = railAt(x)[0] + dy; rod([x, y, ZF], [x, y, ZF + 0.007], r, UM.cast(), 'frameBolt', g); }
    // bed mounts: a low channel on the rail, tight under the bed floor
    box(0.24, 0.56, 0.550, 0.800, ZF - 0.024, ZF - 0.020, UM.tub(), 'wheelTubLower', g);       // the housing reaches down behind the rail: no daylight between rail, spring and tyre (6810, 5683)
    box(-1.10, 0.80, 0.895, CEIL, ZF - 0.060, ZF - 0.012, UM.frame(), 'bedMountRail', g);
    for (const x of [-0.98, -0.30, 0.45]) box(x - 0.045, x + 0.045, 0.800, 0.905, ZF, ZF + 0.030, UM.frame(), 'bedMountBracket', g);
    // plate from the rail down to the rear tie-down's receiver
    box(-1.203, -1.093, 0.505, 0.760, ZF, ZF + 0.008, UM.frame(), 'tiedownHanger', g);
  });
  for (const x of [5.0, 3.8, 2.95]) box(x - 0.04, x + 0.04, 0.545, 0.655, -ZF + 0.012, ZF - 0.012, UM.frame(), 'crossMember', root);
  for (const [x, y0, y1] of [[0.455, 0.592, 0.830], [-0.30, 0.790, 0.890], [-1.055, 0.730, 0.830]]) box(x - 0.045, x + 0.045, y0, y1, -ZF + 0.012, ZF - 0.012, UM.frame(), 'crossMember', root);
  box(2.16, 2.24, 0.635, 0.705, -ZF + 0.012, ZF - 0.012, UM.frame(), 'crossMember', root);
  // the one behind the cab arches over the tank and carries the driveshaft's centre bearing
  box(1.42, 1.50, 0.752, 0.790, -ZF, ZF, UM.frame(), 'crossMember', root); for (const z of [-ZF, ZF - 0.012]) box(1.42, 1.50, 0.640, 0.752, z, z + 0.012, UM.frame(), 'crossMemberFoot', root); for (const z of [-0.030, 0.118]) box(1.440, 1.480, 0.545, 0.752, z, z + 0.012, UM.frame(), 'carrierBracket', root);
  for (const x of [-1.02, -0.70, 0.60, 0.92, 1.24]) box(x - 0.035, x + 0.035, 0.900, CEIL, -0.880, 0.880, UM.frame(), 'bedSill', root);       // hat sections under the bed floor
  // hitch: cross tube between two side plates, the receiver welded to its middle (5911)
  box(-1.262, -1.192, 0.462, 0.528, -0.500, 0.500, UM.frame(), 'hitchTube', root);
  for (const s of [1, -1]) box(-1.262, -1.160, 0.462, 0.760, Math.min(s * 0.430, s * 0.442), Math.max(s * 0.430, s * 0.442), UM.frame(), 'hitchPlate', root);
}

/** Axle housing seen from every side: cover, ring-gear bulge, long nose to the pinion; axis along x, the cover at -dir. */
function diff(x, y, z, k, dir, parent) {
  const P = [[0, -0.168], [0.070, -0.167], [0.118, -0.156], [0.148, -0.132], [0.158, -0.108], [0.174, -0.104], [0.174, -0.084], [0.163, -0.078], [0.166, -0.030], [0.152, 0.030], [0.118, 0.085], [0.088, 0.135], [0.074, 0.200], [0.070, 0.245], [0.052, 0.250], [0.052, 0.290], [0, 0.290]].map(([r, h]) => new THREE.Vector2(r * k, h * k));
  const g = new THREE.LatheGeometry(P, 36); g.rotateZ(-Math.PI / 2); if (dir < 0) g.rotateY(Math.PI); put(g.translate(x, y, z), UM.cast(), 'diffHousing', parent);
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, c = [Math.cos(a) * 0.164 * k + y, Math.sin(a) * 0.164 * k + z], X = x - dir * 0.104 * k; rod([X, ...c], [X - dir * 0.010, ...c], 0.008, UM.cast(), 'diffBolt', parent, { radialSegments: 6 }); }
}
const taper = (a, b, r0, r1, name, parent) => rod(a, b, r0, UM.cast(), name, parent, { rTop: r1, radialSegments: 22 });

function rearAxle(root) {
  const zd = 0.05;
  diff(0, WY, zd, 1.0, 1, root);
  for (const s of [1, -1]) {
    taper([0, WY, zd + s * 0.10], [0, WY, zd + s * 0.24], 0.105, 0.056, 'axleNeck', root); rod([0, WY, zd + s * 0.20], [0, WY, s * 0.735], 0.052, UM.cast(), 'axleTube', root, { radialSegments: 22 });
  }
  sides(root, 'rearSuspension', (g, s) => {
    const zs = 0.576, hw = 0.038, sp = (x) => 0.525 + 0.050 * (x / 0.72) ** 2;                      // almost flat under the camper's weight
    const leaf = (x0, x1, dy, t, name = 'leafSpring', q = sp) => beam(Array.from({ length: 13 }, (_, i) => { const x = x0 + (x1 - x0) * i / 12, y = q(x) + dy; return { x, y0: y, y1: y + t, z0: zs - hw, z1: zs + hw }; }), UM.spring(), name, g);
    leaf(-0.72, 0.68, 0, 0.012); leaf(-0.60, 0.58, -0.0135, 0.012); leaf(-0.44, 0.44, -0.027, 0.012);
    leaf(-0.36, 0.36, -0.052, 0.022, 'overloadLeaf', (x) => 0.525);                                    // thick flat helper at the bottom
    leaf(-0.50, 0.50, 0.030, 0.014, 'overloadLeaf', (x) => 0.525 + 0.34 * x * x);                      // the upper one works against pads on the frame
    for (const x of [-0.50, 0.50]) box(x - 0.045, x + 0.045, 0.630, 0.740, ZF, zs + hw, UM.frame(), 'overloadPad', g);
    box(-0.065, 0.065, WY + 0.040, 0.474, zs - 0.045, zs + 0.045, UM.cast(), 'springSeat', g); box(-0.075, 0.075, 0.570, 0.590, zs - 0.050, zs + 0.050, UM.cast(), 'springPlate', g);
    for (const x of [-0.055, 0.055]) for (const z of [zs - 0.0455, zs + 0.0455]) rod([x, WY - 0.07, z], [x, 0.605, z], 0.0075, UM.spring(), 'uBolt', g, { radialSegments: 8 });
    // eyes: hanger in front, shackle behind
    for (const x of [0.690, -0.730]) rod([x, 0.575, zs - 0.044], [x, 0.575, zs + 0.044], 0.029, UM.spring(), 'springEye', g);
    box(0.645, 0.735, 0.545, 0.760, ZF, ZF + 0.022, UM.frame(), 'springHanger', g); box(0.660, 0.720, 0.545, 0.720, zs + 0.045, zs + 0.053, UM.frame(), 'springHanger', g); box(0.645, 0.735, 0.690, 0.760, ZF, zs + 0.053, UM.frame(), 'springHanger', g);
    for (const z of [zs - 0.052, zs + 0.045]) box(-0.755, -0.705, 0.550, 0.735, z, z + 0.007, UM.frame(), 'springShackle', g); box(-0.775, -0.685, 0.705, 0.790, ZF, zs + 0.053, UM.frame(), 'shackleHanger', g);
    // bump stop
    box(-0.045, 0.045, 0.672, 0.702, ZF - 0.060, zs + 0.030, UM.frame(), 'bumpStopSeat', g); taper([0, 0.674, zs], [0, 0.622, zs], 0.034, 0.020, 'bumpStop', g).material = UM.rubber();
    // shocks, staggered: one ahead of the axle, one behind it
    const d = s < 0 ? 1 : -1, A = [d * 0.10, WY - 0.035, 0.646], B = [d * 0.33, 0.800, 0.640], m = [A[0] + (B[0] - A[0]) * 0.52, A[1] + (B[1] - A[1]) * 0.52, 0.643];
    rod(A, m, 0.026, UM.spring(), 'shockBody', g); rod(m, B, 0.031, UM.frame(), 'shockShield', g); for (const q of [A, B]) rod([q[0], q[1], q[2] - 0.040], [q[0], q[1], q[2] + 0.022], 0.015, UM.cast(), 'shockEye', g);
    box(B[0] - 0.035, B[0] + 0.035, 0.760, 0.850, ZF, 0.612, UM.frame(), 'shockMount', g); box(Math.min(0, A[0]) - 0.01, Math.max(0, A[0]) + 0.01, WY - 0.060, WY - 0.020, 0.590, 0.640, UM.cast(), 'shockMount', g);
    // disc, its splash shield and the calliper, inside the inner wheel
    rod([0, WY, 0.722], [0, WY, 0.758], 0.182, UM.brake(), 'rearRotor', g, { radialSegments: 40 }); rod([0, WY, 0.704], [0, WY, 0.709], 0.194, UM.frame(), 'splashShield', g, { radialSegments: 40 }); rod([0, WY, 0.690], [0, WY, 0.80], 0.078, UM.cast(), 'axleEnd', g);
    box(0.105, 0.190, WY - 0.075, WY + 0.095, 0.690, 0.775, UM.cast(), 'rearCalliper', g);
    hose([[0.12, WY + 0.11, 0.690], [0.10, WY + 0.21, 0.665], [0.05, WY + 0.17, 0.52], [0.06, WY + 0.062, 0.36], [0.06, WY + 0.062, 0.22]], 0.006, 'brakeLine', g);
  });
  hose([[0.03, WY + 0.17, 0.05], [0.10, 0.66, 0.02], [0.30, 0.76, 0.10], [0.42, 0.79, 0.30]], 0.008, 'axleVent', root);
  // driveshaft in two pieces with a carrier bearing on the cross member
  const T = [2.40, 0.560, 0.05], C = [1.46, 0.545, 0.05], R = [0.30, WY + 0.004, 0.05];
  rod(T, C, 0.045, UM.shaft(), 'driveshaft', root); rod([C[0] - 0.10, C[1] - 0.012, 0.05], [R[0] + 0.06, R[1] + 0.008, 0.05], 0.050, UM.shaft(), 'driveshaft', root);
  for (const [p, r] of [[[C[0] - 0.075, C[1] - 0.008, 0.05], 0.040], [[R[0] + 0.03, R[1] + 0.004, 0.05], 0.044], [T, 0.050]]) { rod([p[0], p[1], p[2] - r], [p[0], p[1], p[2] + r], 0.017, UM.cast(), 'uJoint', root); rod([p[0], p[1] - r, p[2]], [p[0], p[1] + r, p[2]], 0.017, UM.cast(), 'uJoint', root); rod([p[0] - 0.045, p[1], p[2]], [p[0] + 0.045, p[1], p[2]], 0.030, UM.cast(), 'uJointYoke', root); }
  rod([C[0] - 0.022, C[1], 0.05], [C[0] + 0.022, C[1], 0.05], 0.070, UM.rubber(), 'carrierBearing', root);
}

function tankAndSpare(root) {
  // 48 gal tank between the left rail and the driveshaft, held by two straps; the filler hose comes down from the fuel door
  const s = new THREE.Shape(), r = 0.045, y0 = 0.425, y1 = 0.745, z0 = -0.428, z1 = -0.055;
  s.moveTo(z0 + r, y0); s.lineTo(z1 - r, y0); s.quadraticCurveTo(z1, y0, z1, y0 + r); s.lineTo(z1, y1 - r); s.quadraticCurveTo(z1, y1, z1 - r, y1); s.lineTo(z0 + r, y1); s.quadraticCurveTo(z0, y1, z0, y1 - r); s.lineTo(z0, y0 + r); s.quadraticCurveTo(z0, y0, z0 + r, y0);
  put(new THREE.ExtrudeGeometry(s, { depth: 1.30, bevelEnabled: false, curveSegments: 5 }).rotateY(-Math.PI / 2).translate(1.80, 0, 0), UM.tank(), 'fuelTank', root);
  for (const x of [0.78, 1.52]) { box(x - 0.022, x + 0.022, y0 - 0.004, y0 - 0.0005, z0 + 0.02, z1 - 0.02, UM.frame(), 'tankStrap', root); for (const z of [z0 - 0.004, z1 + 0.0005]) box(x - 0.022, x + 0.022, y0 + 0.03, 0.735, z, z + 0.0035, UM.frame(), 'tankStrap', root); }
  hose([[1.19, 1.00, -0.860], [1.17, 0.88, -0.790], [1.08, 0.80, -0.640], [0.98, 0.79, -0.530], [0.90, 0.775, -0.420], [0.86, 0.735, -0.340]], 0.026, 'fillerHose', root); hose([[1.21, 0.99, -0.850], [1.21, 0.86, -0.740], [1.13, 0.81, -0.600], [1.04, 0.80, -0.480], [1.00, 0.735, -0.320]], 0.011, 'fillerVent', root);
  // spare, winched up between the rails
  const sp = spareTire(UM); sp.name = 'spareTire'; sp.position.set(-0.735, 0.607, -0.012); root.add(sp);
  rod([-0.735, 0.62, 0], [-0.735, 0.905, 0], 0.010, UM.cast(), 'spareWinchCable', root); box(-0.80, -0.67, 0.850, 0.905, -0.080, 0.080, UM.frame(), 'spareWinch', root); box(-0.775, -0.695, 0.860, 0.900, -ZF + 0.012, ZF - 0.012, UM.frame(), 'spareCrossMember', root);
}

function frontAxle(root) {
  const zd = -0.27;                                                                                     // the front differential sits on the driver's side
  diff(FX, WY, zd, 0.86, -1, root);
  taper([FX, WY, zd - 0.08], [FX, WY, zd - 0.20], 0.085, 0.048, 'axleNeck', root); taper([FX, WY, zd + 0.08], [FX, WY, zd + 0.24], 0.085, 0.048, 'axleNeck', root); rod([FX, WY, -0.70], [FX, WY, 0.70], 0.046, UM.cast(), 'axleTube', root, { radialSegments: 22 });
  rod([2.62, 0.545, -0.225], [FX - 0.27, WY + 0.006, zd], 0.032, UM.shaft(), 'frontDriveshaft', root); for (const [x, y, z] of [[2.66, 0.543, -0.226], [FX - 0.275, WY + 0.006, zd]]) rod([x - 0.03, y, z], [x + 0.04, y, z], 0.040, UM.cast(), 'uJointYoke', root);
  sides(root, 'frontSuspension', (g) => {
    const zc = 0.590, xc = FX - 0.015, y0 = 0.485, y1 = 0.905;
    // the coil: five and a half open turns of 19 mm wire, black (0230)
    put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 177 }, (_, i) => { const t = i / 176, a = t * Math.PI * 11; return new THREE.Vector3(xc + Math.cos(a) * 0.072, y0 + 0.012 + (y1 - y0 - 0.024) * t, zc + Math.sin(a) * 0.072); })), 260, 0.0095, 9, false), UM.spring(), 'coilSpring', g);
    rod([xc, WY + 0.02, zc], [xc, y0, zc], 0.050, UM.cast(), 'coilSeat', g); rod([xc, y0 - 0.010, zc], [xc, y0, zc], 0.088, UM.cast(), 'coilSeat', g, { radialSegments: 28 }); rod([xc, 0.52, zc], [xc, 0.62, zc], 0.030, UM.rubber(), 'bumpStop', g);
    // tower: cup over the coil, and the pressed plate with its two bolts ahead of it (0230)
    rod([xc, y1, zc], [xc, y1 + 0.060, zc], 0.094, UM.frame(), 'springTower', g, { radialSegments: 28, rTop: 0.082 }); box(xc - 0.10, xc + 0.10, 0.700, y1 + 0.060, 0.488, 0.500, UM.frame(), 'springTowerBack', g);
    box(xc + 0.098, xc + 0.106, 0.600, 0.985, 0.500, 0.690, UM.frame(), 'springTowerPlate', g); for (const [y, z] of [[0.930, 0.600], [0.790, 0.655]]) rod([xc + 0.106, y, z], [xc + 0.116, y, z], 0.013, UM.cast(), 'towerBolt', g, { radialSegments: 6 });
    // shock behind the spring, its lower eye on the axle's bracket (0230)
    const A = [FX - 0.150, WY - 0.015, 0.640], B = [FX - 0.235, 0.955, 0.600], m = A.map((v, k) => v + (B[k] - v) * 0.55);
    rod(A, m, 0.027, UM.spring(), 'shockBody', g); rod(m, B, 0.032, UM.frame(), 'shockShield', g); rod([A[0], A[1], 0.600], [A[0], A[1], 0.672], 0.017, UM.cast(), 'shockEye', g); box(FX - 0.165, FX, WY - 0.045, WY + 0.010, 0.585, 0.612, UM.cast(), 'shockBracket', g); box(FX - 0.290, FX - 0.180, 0.945, 0.965, ZF, 0.650, UM.frame(), 'shockTower', g);
    // radius arm back to the frame
    beam([{ x: 3.40, y0: 0.440, y1: 0.500, z0: 0.440, z1: 0.480 }, { x: FX - 0.10, y0: WY - 0.060, y1: WY + 0.050, z0: 0.500, z1: 0.545 }, { x: FX + 0.09, y0: WY - 0.045, y1: WY + 0.045, z0: 0.500, z1: 0.545 }], UM.cast(), 'radiusArm', g); box(3.34, 3.46, 0.425, 0.530, 0.425, 0.500, UM.frame(), 'radiusArmBracket', g);
    // steering knuckle, ball joints, splash shield behind the disc
    rod([FX, WY - 0.150, 0.700], [FX, WY + 0.150, 0.690], 0.034, UM.cast(), 'knuckle', g); rod([FX, WY, 0.690], [FX, WY, 0.800], 0.085, UM.cast(), 'knuckle', g, { radialSegments: 24 }); rod([FX, WY, 0.796], [FX, WY, 0.801], 0.196, UM.frame(), 'splashShield', g, { radialSegments: 40 });
    hose([[FX - 0.10, WY + 0.10, 0.770], [FX - 0.17, WY + 0.24, 0.720], [FX - 0.14, 0.78, 0.640], [FX - 0.12, 0.80, 0.52]], 0.007, 'brakeHose', g);
    // inner wall of the housing below the engine bay's apron, ahead of the opening (0230: the moulded liner runs down to the bumper)
    sheet((u, v) => { const x = xc + 0.125 + (FX + 0.480 - xc - 0.125) * u, y = 0.560 + 0.285 * v; return [x, y, 0.700 - 0.028 * Math.sin(Math.PI * Math.min(1, u * 1.15)) * (1 - 0.6 * v)]; }, 14, 4, UM.tub(), 'frontLinerLower', g);
    sheet((u, v) => [FX - 0.485 + 0.165 * u, 0.560 + 0.285 * v, 0.700 - 0.020 * Math.sin(Math.PI * u)], 8, 2, UM.tub(), 'frontLinerLower', g);
    box(FX - 0.33, xc + 0.13, 0.720, 1.020, 0.470, 0.476, UM.tub(), 'frontInnerWall', g);
  });
  // tie rod, drag link, track bar, steering damper
  const y = WY + 0.055, x = FX + 0.175;
  rod([x, y, -0.68], [x, y, 0.68], 0.019, UM.cast(), 'tieRod', root); for (const s of [1, -1]) { rod([x, y, s * 0.68], [FX, y, s * 0.71], 0.024, UM.cast(), 'steeringArm', root); }
  rod([x + 0.045, y + 0.055, 0.600], [x + 0.060, 0.600, -0.400], 0.018, UM.cast(), 'dragLink', root); rod([FX + 0.115, WY + 0.080, 0.480], [FX + 0.130, 0.640, -0.440], 0.022, UM.cast(), 'trackBar', root); rod([x + 0.035, y - 0.045, 0.02], [x + 0.035, y - 0.045, 0.44], 0.024, UM.spring(), 'steeringDamper', root);
}

export function buildUnderbody(root) {
  const g = new THREE.Group(); g.name = 'underbody'; root.add(g);
  wheelHousings(g); frame(g); rearAxle(g); tankAndSpare(g); frontAxle(g);
  return g;
}
