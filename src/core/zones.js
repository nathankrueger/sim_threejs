// Where is a place: outdoors (0), in the camper (1) or in the truck's cab (2)? The rooms are boxes in the rig's own axes, cut to the camper's leaning, stepped and rounded shell, and everything that
// asks gets the answer from here: every lit pixel (ZONE_GLSL, part of the shader in lightshader.js) and the page itself (app.zoneOf: which room is the eye in, which one is a lamp in).
// The shape stands here twice, once for the graphics chip and once for the page, and must be the same: after a change of the shell (camper/exterior/contour.js, ceilingYAt() in layout.js) change
// both; tests/zones.test.mjs compares them at a million places, tests/roof.test.mjs looks for outer skin that counts as indoors (it would turn black).
//   placeZones(app)       once, by lightzones.js: fills in the numbers and makes app.zoneOf(place in the world)
//   lampZone(app, place)  the zone a lamp shines in: as zoneOf, but outdoors in the outdoor shower's box and while the rig is taken apart
import * as THREE from 'three';
import { CAMPER, OPENINGS, TRUCK, ZONES } from '../layout.js';
import { BODY } from '../camper/exterior/contour.js';
import { lzExplode } from './explode.js';

const V3 = (...p) => new THREE.Vector3(...p), three = () => ({ value: [V3(), V3(), V3()] });
export const zoneUniforms = {
  lzWorldToRig: { value: new THREE.Matrix4() }, lzWorldToCab: { value: new THREE.Matrix4() },            // into the camper's own axes, and into the truck's: the same as long as the one rides on the other
  lzBoxMin: three(), lzBoxMax: three(),                                                       // camper below the cabover, cabover, cab
  lzWing: { value: new THREE.Vector2(-1e3, 1e3) }, lzWallOut: { value: new THREE.Vector2(1e3, 0) },
  lzPlanes: { value: [new THREE.Vector4(0, 0, 0, 1), new THREE.Vector4(0, 0, 0, 1)] },
  lzBathMin: { value: V3() }, lzBathMax: { value: V3() },
  lzNicheMin: { value: V3(9, 9, 9) }, lzNicheMax: { value: V3(9, 9, 9) },
  lzWellMin: { value: V3(9, 9, 9) }, lzWellMax: { value: V3(9, 9, 9) }, lzPanMin: { value: V3(9, 9, 9) }, lzPanMax: { value: V3(9, 9, 9) },
  lzWin: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
  lzExplode,
};

// the shell's numbers, rounded once for both
const SHELL = { y: (CAMPER.ceilingY + 0.0095).toFixed(4), x: (CAMPER.interior.xFront + 0.012).toFixed(4), back: CAMPER.interior.xRear.toFixed(3), nose: CAMPER.noseTipX.toFixed(3) };
/** the values the shader needs, as it declares them */
export const ZONE_VALUES = /* glsl */`
#define LZ_RIG
uniform mat4 lzWorldToRig;
uniform mat4 lzWorldToCab;
uniform float lzReflCap;                   // brightest thing a surface indoors can mirror
uniform float lzExplode;                   // the rig is taken apart (explode.js): every part is outdoors
uniform vec3 lzBoxMin[ 3 ];
uniform vec3 lzBoxMax[ 3 ];
uniform vec4 lzPlanes[ 2 ];
uniform vec3 lzBathMin;
uniform vec3 lzBathMax;
uniform vec3 lzNicheMin;                   // the outdoor shower's box is let into the wall, but it is lit from outside
uniform vec3 lzNicheMax;
uniform vec3 lzWellMin;                    // the sink cabinet reaches down past the wing floor to the camper's own floor
uniform vec3 lzWellMax;
uniform vec3 lzPanMin;                     // and so does the wet bath's pan
uniform vec3 lzPanMax;
centroid varying vec3 vLzView;
uniform float lzOutGain;
uniform vec2 lzWallOut;                    // outer faces of the rear wall (x) and, at the seam, of the side walls (|z|), which lean in above it
uniform vec4 lzWin[ 4 ];                    // side windows with their frames (x0, x1, y0, y1): two in the passenger side, two in the driver side
uniform vec2 lzWing;                       // below height x, only |z| < y is indoors (truck bed sides, lower bays)
`;
export const ZONE_GLSL = /* glsl */`int lzFragZone = 0;
bool lzWallSide = false;                   // room side of something let into a wall
vec3 lzFragWorld = vec3( 0.0 );
vec3 lzViewToWorld( vec3 p ) { return transpose( mat3( viewMatrix ) ) * ( p - viewMatrix[ 3 ].xyz ); }
// between the cabin's ceiling and front wall and the skin outside, which is only 1 to 3 cm away: a low gable, a step down, falling sides, all of it dropping toward the nose
// (ceilingYAt() in layout.js, roofRise() and frontXAt() in camper/exterior/contour.js)
bool lzShell( vec3 p ) {
  float a = abs( p.z );
  return p.y < ${SHELL.y} - ( a < 0.65 ? 0.115 : 0.083 ) * max( 0.0, p.x - 1.43 ) - ( a < 0.65 ? 0.062 * a : 0.0855 + 0.19 * ( a - 0.70 ) ) - 0.2 * max( 0.0, a - 1.10 ) - ( p.x < 1.2 ? 2.5 * max( 0.0, a - 1.165 ) : 0.0 )      // over the cabinets the shell's rounded edge is nearer than the cupboards' corners
    && a < 1.155 + ( p.x - ( ${SHELL.back} ) )                       // the rounded corners at the back
    && ( p.y > 2.14 || p.x < ( p.y > 1.583 ? ${SHELL.x} - 0.236 * max( 0.0, a - 1.04 ) * clamp( ( 1.85 - p.y ) / 0.27, 0.0, 1.0 ) : 1.288 - 0.3 * max( 0.0, a - 1.165 ) ) );      // the front wall leans; under the step the space ends further back, and more so at the skin's rounded lower corner
}
float lzRim( float z ) { float d = max( 0.0, abs( z ) - 1.10 ); return d * d; }      // the nose's rounded side edge
vec3 lzNose( vec3 p ) { float a = abs( p.z ); return vec3( p.x, p.y - ( a < 0.65 ? 0.119 - 0.055 * a : 0.19 * max( 0.0, 1.10 - a ) + ( p.x < 2.80 ? 0.014 : 0.0 ) ) * clamp( ( ${SHELL.nose} - p.x ) / 0.642, 0.0, 1.0 ), p.z ); }      // the roof's middle stands higher, down to the tip
bool lzIn( vec3 p, int i ) { return all( greaterThan( p, lzBoxMin[ i ] ) ) && all( lessThan( p, lzBoxMax[ i ] ) ); }
int lzZoneW( vec3 w ) {
  if ( lzExplode > 0.5 ) return 0;
  vec3 p = ( lzWorldToRig * vec4( w, 1.0 ) ).xyz;
  if ( all( greaterThan( p, lzNicheMin ) ) && all( lessThan( p, lzNicheMax ) ) ) return 0;
  if ( lzIn( p, 0 ) && lzShell( p ) ) return p.y < lzWing.x && abs( p.z ) > lzWing.y && ! ( all( greaterThan( p, lzWellMin ) ) && all( lessThan( p, lzWellMax ) ) || all( greaterThan( p, lzPanMin ) ) && all( lessThan( p, lzPanMax ) ) ) ? 0 : 1;                                   // camper, below the cabover
  if ( lzIn( p, 1 ) && lzShell( p ) && dot( lzPlanes[ 0 ].xyz, lzNose( p ) ) + 4.4 * lzRim( p.z ) < lzPlanes[ 0 ].w   // cabover, clipped by the roof, the sloping nose
       && dot( lzPlanes[ 1 ].xyz, p ) + 0.40 * max( 0.0, abs( p.z ) - 1.10 ) < lzPlanes[ 1 ].w ) return 1;                             // and the chamfer under its tip
  if ( lzIn( ( lzWorldToCab * vec4( w, 1.0 ) ).xyz, 2 ) ) return 2;                                   // truck cab
  return 0;
}
// Things let into the walls (entry door, its shades and screen, window frames, stays and latches) have a side toward the room, and that
// side is lit by the room. Lit as outdoors, their edges showed as rows of glaring dashes.
int lzInWall( vec3 w, vec3 n ) {
  if ( lzExplode > 0.5 ) return 0;
  vec3 p = ( lzWorldToRig * vec4( w, 1.0 ) ).xyz, q = mat3( lzWorldToRig ) * n;
  if ( p.y < lzBoxMin[ 0 ].y || p.y > lzBoxMax[ 0 ].y || p.y < lzWing.x && abs( p.z ) > lzWing.y ) return 0;
  if ( all( greaterThan( p, lzNicheMin ) ) && all( lessThan( p, lzNicheMax ) ) ) return 0;
  if ( p.x > lzWallOut.x && p.x < lzBoxMin[ 0 ].x + 0.002 && p.z > ${(OPENINGS.entryDoor.frameZ[0] - 0.03).toFixed(3)} && p.z < ${(OPENINGS.entryDoor.frameZ[1] + 0.03).toFixed(3)} && p.y < ${(OPENINGS.entryDoor.frameTopY + 0.03).toFixed(3)} ) return q.x > 0.3 || q.x > - 0.5 && p.x > lzWallOut.x + 0.012 ? 1 : 0;
  float lzD = lzWallOut.y - ${BODY.tumble.toFixed(4)} * ( p.y - ( p.x > 0.6 ? ${CAMPER.seam.frontY.toFixed(3)} : ${CAMPER.seam.rearY.toFixed(3)} ) ) - abs( p.z );      // how deep under the leaning wall's face, from 14 mm on; the panes' room side lies 12 mm deep and mirrors the room, from top to bottom
  if ( abs( p.z ) > lzBoxMax[ 0 ].z - 0.002 && ( lzD > 0.0 || lzD > - 0.006 && - sign( p.z ) * q.z > 0.95 ) ) for ( int i = 0; i < 4; i ++ ) {          // only round the four side windows: the shell's own rounded corners lie in the wall's thickness too, and turned black
    vec4 o = lzWin[ i ]; if ( ( i < 2 ) == ( p.z > 0.0 ) && p.x > o.x && p.x < o.y && p.y > o.z && p.y < o.w ) return - sign( p.z ) * q.z > - 0.6 ? 1 : 0;       // all but what faces straight out: blind rails, stays, reveals
  }
  return 0;
}
int lzZone( vec3 viewPos ) { return lzZoneW( lzViewToWorld( viewPos ) ); }
`;

/** line through a and b (x,y) as a half-plane n·p < d that contains q */
function halfPlane(a, b, q) {
  const n = new THREE.Vector3(-(b[1] - a[1]), b[0] - a[0], 0).normalize();
  let d = n.x * a[0] + n.y * a[1];
  if (n.x * q[0] + n.y * q[1] > d) { n.negate(); d = -d; }
  return new THREE.Vector4(n.x, n.y, 0, d);
}

const between = (p, a, b) => p.x > a.x && p.y > a.y && p.z > a.z && p.x < b.x && p.y < b.y && p.z < b.z;

/** The boxes and planes, in the rig's own axes (they follow the rig when it drives later), and app.zoneOf */
export function placeZones(app) {
  const Z = zoneUniforms, I = CAMPER.interior, N = CAMPER.noseProfile, C = CAMPER;
  Z.lzBoxMin.value[0].set(I.xRear - 0.01, C.floorY - 0.12, I.zLeft - 0.012);
  Z.lzBoxMax.value[0].set(I.xFront + 0.012, C.ceilingY + 0.03, I.zRight + 0.012);
  Z.lzBoxMin.value[1].set(I.xFront - 0.02, C.caboverUndersideY + 0.022, I.zLeft - 0.012);
  Z.lzBoxMax.value[1].set(N.tip.x, C.ceilingY + 0.03, I.zRight + 0.012);
  const q = [2.0, 2.6];
  Z.lzPlanes.value[0].copy(halfPlane([N.upperFront.x - 0.02, N.upperFront.y], [N.tip.x - 0.02, N.tip.y], q));          // nose face
  Z.lzPlanes.value[1].copy(halfPlane([N.tip.x - 0.03, N.tip.y], [N.lowerFront.x - 0.03, N.lowerFront.y], q));          // lower chamfer
  Z.lzWing.value.set(C.wingBottomY + 0.014, C.basementHalfWidth - 0.010);
  ['kitchen', 'caboverRight', 'dinetteExit', 'caboverLeft'].forEach((k, i) => { const w = OPENINGS.windows[k], m = 0.08; Z.lzWin.value[i].set(w.x[0] - m, w.x[1] + m, w.y[0] - m, w.y[1] + m); });
  Z.lzWallOut.value.set(C.rearWallX + 0.006, BODY.seamHalf - 0.0105);
  Z.lzWellMin.value.set(0.2030, C.floorY + 0.0050, 0.50); Z.lzWellMax.value.set(0.7540, C.wingBottomY + 0.05, 0.8740); Z.lzPanMin.value.set(-1.56, C.floorY + 0.0050, -0.7130); Z.lzPanMax.value.set(-0.855, C.wingBottomY + 0.05, -0.50);      // the white skin round it is outdoors
  Z.lzBathMin.value.set(I.xRear, C.floorY - 0.05, I.zLeft); Z.lzBathMax.value.set(ZONES.wetBath.x[1] + 0.004, C.ceilingY + 0.02, -0.286);   // the whole moulded room: a wall left out mirrors the brown kitchen
  { const S = OPENINGS.compartments.shower; Z.lzNicheMin.value.set(S.x[0], S.y[0], -1.3); Z.lzNicheMax.value.set(S.x[1], S.y[1], -1.1500); }      // the bath's own liner starts at z −1.145
  const zc = TRUCK.bodyHalfWidthFront - 0.03;
  Z.lzBoxMin.value[2].set(TRUCK.cabBackX + 0.04, TRUCK.rideHeight.cabFloor - 0.05, -zc);
  Z.lzBoxMax.value[2].set(TRUCK.windshieldBase.x - 0.02, TRUCK.roofY - 0.025, zc);

  const p = new THREE.Vector3(), c = new THREE.Vector3();
  app.zoneOf = (w) => { app.camper.worldToLocal(p.copy(w)); return zoneAt(p, app.truck.worldToLocal(c.copy(w))); };
}

// ---- the same test for the page (see lzShell, lzNose and lzZoneW above, line by line), in the rig's axes
const inShell = (p) => {
  const a = Math.abs(p.z);
  return p.y < +SHELL.y - (a < 0.65 ? 0.115 : 0.083) * Math.max(0, p.x - 1.43) - (a < 0.65 ? 0.062 * a : 0.0855 + 0.19 * (a - 0.70)) - 0.2 * Math.max(0, a - 1.10) - (p.x < 1.2 ? 2.5 * Math.max(0, a - 1.165) : 0)
    && a < 1.155 + (p.x - +SHELL.back)
    && (p.y > 2.14 || p.x < (p.y > 1.583 ? +SHELL.x - 0.236 * Math.max(0, a - 1.04) * THREE.MathUtils.clamp((1.85 - p.y) / 0.27, 0, 1) : 1.288 - 0.3 * Math.max(0, a - 1.165)));
};
const noseY = (p) => { const a = Math.abs(p.z); return p.y - (a < 0.65 ? 0.119 - 0.055 * a : 0.19 * Math.max(0, 1.10 - a) + (p.x < 2.80 ? 0.014 : 0)) * THREE.MathUtils.clamp((+SHELL.nose - p.x) / 0.642, 0, 1); };
const underNose = (p) => {
  const [roof, chamfer] = zoneUniforms.lzPlanes.value, rim = Math.max(0, Math.abs(p.z) - 1.10);
  return roof.x * p.x + roof.y * noseY(p) + roof.z * p.z + 4.4 * rim ** 2 < roof.w && chamfer.x * p.x + chamfer.y * p.y + chamfer.z * p.z + 0.40 * rim < chamfer.w;
};
/** p: in the camper's axes, c: in the truck's */
export function zoneAt(p, c = p) {
  const { lzBoxMin: { value: lo }, lzBoxMax: { value: hi }, lzWing: { value: wing }, lzWellMin, lzWellMax, lzPanMin, lzPanMax } = zoneUniforms;
  if (between(p, lo[0], hi[0]) && inShell(p)) return p.y < wing.x && Math.abs(p.z) > wing.y && !between(p, lzWellMin.value, lzWellMax.value) && !between(p, lzPanMin.value, lzPanMax.value) ? 0 : 1;
  if (between(p, lo[1], hi[1]) && inShell(p) && underNose(p)) return 1;
  return between(c, lo[2], hi[2]) ? 2 : 0;
}
const _lamp = new THREE.Vector3();
export function lampZone(app, w) { return lzExplode.value > 0.5 || between(app.camper.worldToLocal(_lamp.copy(w)), zoneUniforms.lzNicheMin.value, zoneUniforms.lzNicheMax.value) ? 0 : app.zoneOf(w); }
