// Light zones + interior reflection probes.
//
// 1) Light zones: a cheap substitute for point-light shadows. Interior lamps
//    don't cast shadows, so without this their light passes straight through
//    the camper/cab walls and lights exterior trim as rows of bright dots.
//    Every point/spot light and every lit fragment is classified into a zone
//    (0 outside, 1 camper interior, 2 truck cab); a light only lights
//    fragments in its own zone.
// 2) Interior probes: indoors, glossy surfaces (oven glass, faucet, counters,
//    TV) used to reflect the outdoor forest photo, and all indoor ambient light
//    came from the open sky as if there were no walls. Each interior zone gets
//    its own cube-map probe captured from inside (one face per frame,
//    re-captured when lights/time change), sampled with box-projected
//    parallax. Indoors, that probe replaces the outdoor environment for
//    both specular reflections and diffuse ambient. Repeated captures add
//    light bounces, so turning a lamp on lights the room indirectly as well.
// 3) Eye adaptation: when the camera is inside, exposure follows the
//    probe's measured brightness, as a phone camera's would.
//
// Zoning uses the camera-independent world position (from viewMatrix), so it
// is correct in every render pass: mirrors, probe faces and the main view.
// ?nolz disables all of this; ?noprobe keeps the zones but skips the probes.
import { addSwitches, shareLate } from './oneshader.js';
import { lampUniforms, LAMP_GLSL, installLampShadows } from './lampshadows.js';
import { dataUniforms, DATA_GLSL, writeLamps } from './shaderdata.js';
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { AsyncNumber } from './asyncnumber.js';
import { CAMPER, ZONES, TRUCK, OPENINGS } from '../layout.js';
import { BODY } from '../camper/exterior/contour.js';
import { mirrorState } from './mirrors.js';
import { lzExplode } from './explode.js';
import { GI_GLSL, giUniforms } from './gi.js';
import { lzOutGain, selfGain, signalGain } from './outgain.js';
import { gelCab } from './gloss.js';
import { CLEAN } from './ao.js';
import { sceneFormat } from './sceneformat.js';

const PROBE_SIZE = 256;
const LZ_MAX_LOD = Math.log2(PROBE_SIZE) - 3; // PMREM LOD_MIN = 3

const shared = {
  lzWorldToRig: { value: new THREE.Matrix4() },
  lzBoxMin: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
  lzBoxMax: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
  lzWing: { value: new THREE.Vector2(-1e3, 1e3) }, lzWallOut: { value: new THREE.Vector2(1e3, 0) },
  lzPlanes: { value: [new THREE.Vector4(0, 0, 0, 1), new THREE.Vector4(0, 0, 0, 1)] },
  lzEnvA: { value: null },
  lzEnvB: { value: null },
  lzEnvOn: { value: new THREE.Vector2(0, 0) },
  lzProbePos: { value: [new THREE.Vector3(), new THREE.Vector3()] },
  lzParMin: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
  lzParMax: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
  lzParSplitX: { value: 0 },
  lzEnvIntensity: { value: 1 },
  lzBathMin: { value: new THREE.Vector3() }, lzBathMax: { value: new THREE.Vector3() },
  ...giUniforms,
  ...lampUniforms,
  lzNicheMin: { value: new THREE.Vector3(9, 9, 9) }, lzNicheMax: { value: new THREE.Vector3(9, 9, 9) },
  lzWellMin: { value: new THREE.Vector3(9, 9, 9) }, lzWellMax: { value: new THREE.Vector3(9, 9, 9) },
  ...dataUniforms,
  lzWin: { value: Array.from({ length: 4 }, () => new THREE.Vector4()) },
  lzOutGain,
  lzExplode,
  lzReflCap: { value: 1e6 },
};

/** light given off by a dome lamp by direction: `up` everywhere, plus `down` toward the floor, plus `side`: the lens bulges 3 cm out of the ceiling, so its rim also shines level, `reach` up and
 *  down from there (the front of the air conditioner half a metre away is as bright as the walls, 5576); `near` (m²) stands for the size of the lens */
export const LOBE = { up: '0.03', down: '1.0', from: 0.10, to: 0.95, side: '0.13', mid: '0.06', reach: '0.40', near: '0.05' };

const SHELL = { y: (CAMPER.ceilingY + 0.0095).toFixed(4), x: (CAMPER.interior.xFront + 0.012).toFixed(4) };
const GLSL = /* glsl */`
#define LZ_RIG
uniform mat4 lzWorldToRig;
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
centroid varying vec3 vLzView;
uniform float lzOutGain;
uniform vec2 lzWallOut;                    // outer faces of the rear wall (x) and, at the seam, of the side walls (|z|), which lean in above it
uniform vec4 lzWin[ 4 ];                    // side windows with their frames (x0, x1, y0, y1): two in the passenger side, two in the driver side
uniform vec2 lzWing;                       // below height x, only |z| < y is indoors (truck bed sides, lower bays)
${DATA_GLSL}
int lzFragZone = 0;
bool lzWallSide = false;                   // room side of something let into a wall
vec3 lzFragWorld = vec3( 0.0 );
vec3 lzViewToWorld( vec3 p ) { return transpose( mat3( viewMatrix ) ) * ( p - viewMatrix[ 3 ].xyz ); }
// between the cabin's ceiling and front wall and the skin outside, which is only 1 to 3 cm away: a low gable, a step down, falling sides, all of it dropping toward the nose
// (ceilingYAt() in layout.js, roofRise() and frontXAt() in camper/exterior/contour.js)
bool lzShell( vec3 p ) {
  float a = abs( p.z );
  return p.y < ${SHELL.y} - ( a < 0.65 ? 0.115 : 0.083 ) * max( 0.0, p.x - 1.43 ) - ( a < 0.65 ? 0.062 * a : 0.0855 + 0.19 * ( a - 0.70 ) ) - 0.2 * max( 0.0, a - 1.10 ) - ( p.x < 1.2 ? 2.5 * max( 0.0, a - 1.165 ) : 0.0 )      // over the cabinets the shell's rounded edge is nearer than the cupboards' corners
    && a < 1.155 + ( p.x - ( ${CAMPER.interior.xRear.toFixed(3)} ) )                       // the rounded corners at the back
    && ( p.y > 2.14 || p.x < ( p.y > 1.583 ? ${SHELL.x} - 0.236 * max( 0.0, a - 1.04 ) * clamp( ( 1.85 - p.y ) / 0.27, 0.0, 1.0 ) : 1.288 - 0.3 * max( 0.0, a - 1.165 ) ) );      // the front wall leans; under the step the space ends further back, and more so at the skin's rounded lower corner
}
float lzRim( float z ) { float d = max( 0.0, abs( z ) - 1.10 ); return d * d; }      // the nose's rounded side edge
vec3 lzNose( vec3 p ) { float a = abs( p.z ); return vec3( p.x, p.y - ( a < 0.65 ? 0.119 - 0.055 * a : 0.19 * max( 0.0, 1.10 - a ) + ( p.x < 2.80 ? 0.014 : 0.0 ) ) * clamp( ( ${CAMPER.noseTipX.toFixed(3)} - p.x ) / 0.642, 0.0, 1.0 ), p.z ); }      // the roof's middle stands higher, down to the tip
bool lzIn( vec3 p, int i ) { return all( greaterThan( p, lzBoxMin[ i ] ) ) && all( lessThan( p, lzBoxMax[ i ] ) ); }
int lzZoneW( vec3 w ) {
  if ( lzExplode > 0.5 ) return 0;
  vec3 p = ( lzWorldToRig * vec4( w, 1.0 ) ).xyz;
  if ( all( greaterThan( p, lzNicheMin ) ) && all( lessThan( p, lzNicheMax ) ) ) return 0;
  if ( lzIn( p, 0 ) && lzShell( p ) ) return p.y < lzWing.x && abs( p.z ) > lzWing.y && ! ( all( greaterThan( p, lzWellMin ) ) && all( lessThan( p, lzWellMax ) ) ) ? 0 : 1;                                   // camper, below the cabover
  if ( lzIn( p, 1 ) && lzShell( p ) && dot( lzPlanes[ 0 ].xyz, lzNose( p ) ) + 4.4 * lzRim( p.z ) < lzPlanes[ 0 ].w   // cabover, clipped by the roof, the sloping nose
       && dot( lzPlanes[ 1 ].xyz, p ) + 0.40 * max( 0.0, abs( p.z ) - 1.10 ) < lzPlanes[ 1 ].w ) return 1;                             // and the chamfer under its tip
  if ( lzIn( p, 2 ) ) return 2;                                   // truck cab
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
// A dome light is a 27 cm lens facing down, not a glowing point: hardly any light goes up at the ceiling it hangs on, and
// right beside it the light spreads instead of rising without limit (3079, 3093). tracer.c lampE() uses the same numbers.
float lzLampLobe( float look, vec3 to ) {      // to: from here to the lamp, in the rig's axes
  if ( look >= 0.0 ) return 1.0;
  float r2 = max( dot( to, to ), 1e-5 ), c = to.y / sqrt( r2 );
  return ( ${LOBE.up} + ${LOBE.down} * smoothstep( ${LOBE.from.toFixed(2)}, ${LOBE.to.toFixed(2)}, c ) + ${LOBE.side} * ( 1.0 - smoothstep( 0.0, ${LOBE.reach}, abs( c - ${LOBE.mid} ) ) ) ) * r2 / ( r2 + ${LOBE.near} );
}
// The lamps in the fridge and in the freezer light their own box and what can be seen from them through its doorway (toward -z). Without this they shone through the shelf and
// the closed freezer door, whose rounded edges then glittered in dots (user, 2026-12-23). Each lamp brings its box and its door along (shaderdata.js).
float lzCellPass( int i, vec3 w, vec3 l ) {
  vec4 m = lzRow( i, 4 ), M = lzRow( i, 5 ), D = lzRow( i, 6 );      // two corners of the box, the hinge in their last places; then width and angle of the door
  vec3 p = ( lzWorldToRig * vec4( w, 1.0 ) ).xyz, c = ( lzWorldToRig * vec4( l, 1.0 ) ).xyz;
  if ( all( greaterThan( p, m.xyz - 0.004 ) ) && all( lessThan( p, M.xyz + 0.004 ) ) ) return 1.0;
  { vec2 d = vec2( cos( D.y ), - sin( D.y ) ), n = vec2( d.y, - d.x ), h = vec2( m.w, M.w ), P = p.xz - h, C = c.xz - h; float u = dot( n, C ) - 0.034, v = dot( n, P ) - 0.034;      // behind the open door
    if ( v > 0.0 && u < 0.0 ) { float k = dot( d, mix( C, P, u / ( u - v ) ) ); if ( k > - 0.012 && k < D.x + 0.004 ) return 0.0; } }
  float a = m.z - c.z, b = m.z - p.z;
  if ( b <= 0.0 ) return 0.0;
  vec3 h = mix( c, p, a / ( a - b ) ), e = min( h - m.xyz, M.xyz - h ) + vec3( 0.0, 0.0, 1.0 );
  return smoothstep( - 0.004, 0.012, min( e.x, min( e.y, e.z ) ) );
}
${GI_GLSL}
// Beside the open skylight there is ten times the light of the rest of the room, and the wood and wallpaper there burned out to white. A phone holds
// such places back on their own (local tone mapping): up to a normal white wall nothing changes, beyond it the light is rolled off. lzReflCap is 1.4 / exposure.
vec3 lzHeld( vec3 e ) {
  if ( lzFragZone != 1 ) return e;
  float x = dot( e, vec3( 0.2126, 0.7152, 0.0722 ) ) * ${(1.4 / Math.PI).toFixed(5)} / lzReflCap, o = x - 1.1;
  return o > 0.0 ? e * ( ( 1.1 + o / ( 1.0 + o / 0.6 ) ) / x ) : e;
}
// The LED strips of an awning: what arrives from all of them together, as one direction whose length is the light (for a row of even points the sum along it can be written down
// exactly, so a wall, the cloth and the ground beside a strip of 3 m are lit as by a strip and not as by a lamp). s: first row, how many, the side of the rig they hang on.
vec3 lzStrips( vec3 s, vec3 w ) {
  vec3 e = vec3( 0.0 ), c = vec3( 0.0 ), p = ( lzWorldToRig * vec4( w, 1.0 ) ).xyz; if ( p.y > 3.25 && p.x > - 2.10 && abs( p.z ) < 1.19 ) return e; bool side = s.z < 1.5; vec3 away = ( side ? vec3( 0.0, 0.0, 1.0 ) : vec3( - 1.0, 0.0, 0.0 ) ) * mat3( lzWorldToRig );      // away: from the wall outwards. The roof lies above the cloth: its steps and edges faced the strips and shone
  for ( int i = int( s.x ); i < int( s.x + s.y ); i ++ ) {
    vec4 a = lzRow( i, 0 ), b = lzRow( i, 1 ); if ( a.w <= 0.0 ) continue;
    vec3 o = a.xyz - w, q = b.xyz - w, u = normalize( b.xyz - a.xyz ); float s0 = dot( o, u ), s1 = dot( q, u ); vec3 h = o - u * s0;
    float d = dot( h, h ) + 0.0006, r0 = inversesqrt( d + s0 * s0 ), r1 = inversesqrt( d + s1 * s1 ); vec3 v = h / d * ( s1 * r1 - s0 * r0 ) + u * ( r0 - r1 );
    e += v * a.w * ( 0.10 + 0.90 * smoothstep( - 0.25, 0.75, ( v.y * sqrt( 1.0 - b.w * b.w ) - dot( v, away ) * b.w ) * inversesqrt( dot( v, v ) + 1e-12 ) ) ); if ( i == int( s.x ) ) c = 0.5 * ( a.xyz + b.xyz );
  }
  if ( side && abs( p.z ) < 1.25 ) e *= 1.0 - smoothstep( 3.180, 3.215, p.y );                              // where the cloth begins, the rail and the wall's upper rim lie in the dark (night photo)
  if ( p.y > 0.9 ) return e;
  vec3 l = ( lzWorldToRig * vec4( c, 1.0 ) ).xyz; float in0 = side ? 1.0 - p.z : p.x + 2.1; if ( in0 <= 0.0 ) return e;      // under the rig its body stands in the light's way: how high does the line to the first strip pass the body's edge, and is there body at that place?
  vec3 m = mix( p, l, in0 / ( side ? l.z - p.z : p.x - l.x ) ); float there = side ? smoothstep( - 2.3, - 1.9, m.x ) * ( 1.0 - smoothstep( 4.9, 5.3, m.x ) ) : 1.0 - smoothstep( 0.9, 1.2, abs( m.z ) );
  e *= 1.0 - smoothstep( 0.0, 0.2, in0 ) * smoothstep( 0.30, 0.75, m.y ) * there;
  return e;
}
//LAMPS
#ifdef USE_ENVMAP
uniform samplerCube lzEnvA;
uniform samplerCube lzEnvB;
uniform vec2 lzEnvOn;
uniform vec3 lzProbePos[ 2 ];
uniform vec3 lzParMin[ 3 ];
uniform vec3 lzParMax[ 3 ];
uniform float lzParSplitX;
uniform float lzEnvIntensity;
bool lzUseProbe() { return ( lzFragZone == 1 && lzEnvOn.x > 0.5 ) || ( lzFragZone == 2 && lzEnvOn.y > 0.5 ); }
vec3 lzBoxHit( vec3 bmin, vec3 bmax, vec3 d ) {
  vec3 p = lzFragWorld;
  d = max( abs( d ), vec3( 1e-4 ) ) * ( step( 0.0, d ) * 2.0 - 1.0 );   // never divide by zero (NaN)
  vec3 tf = max( ( bmax - p ) / d, ( bmin - p ) / d );
  float t = max( min( min( tf.x, tf.y ), tf.z ), 0.0 );
  return p + d * t;
}
vec3 lzProbe( vec3 d, float lod, bool parallax ) {
  if ( lzFragZone == 1 ) {
    if ( parallax ) {
      vec3 h = lzFragWorld.x < lzParSplitX ? lzBoxHit( lzParMin[ 0 ], lzParMax[ 0 ], d ) : lzBoxHit( lzParMin[ 1 ], lzParMax[ 1 ], d );
      d = h - lzProbePos[ 0 ];
    }
    return textureLod( lzEnvA, d, lod ).rgb * lzEnvIntensity;
  }
  if ( parallax ) d = lzBoxHit( lzParMin[ 2 ], lzParMax[ 2 ], d ) - lzProbePos[ 1 ];
  return textureLod( lzEnvB, d, lod ).rgb * lzEnvIntensity;
}
#endif
`;

// Edge smoothing (MSAA) runs the shader for pixels a triangle only partly covers, and by default hands it values taken at the pixel's middle,
// which can lie past the triangle's edge: past a wall's edge the sun shines, so edges everywhere were strewn with bright dots. `centroid`
// takes the values inside the covered part instead. Only for places that are looked up (shadow map, light zone): the shaders take slopes of
// vViewPosition for bump maps, and slopes of centroid values are wrong along every triangle edge.
const CENTROID = [[/(^|[^\w])varying (vec4 vDirectionalShadowCoord|vec4 vSpotLightCoord)/g, '$1centroid varying $2']];
const PLAIN = typeof location !== 'undefined' && new URLSearchParams(location.search).has('nocentroid');      // the old way, for scripts/sundots.mjs to compare with
export const centroid = (src) => PLAIN ? src : CENTROID.reduce((q, [a, b]) => q.replace(a, b), src);
for (const k of ['shadowmap_pars_vertex', 'shadowmap_pars_fragment']) THREE.ShaderChunk[k] = centroid(THREE.ShaderChunk[k]);
// The sun's soft shadow edge: three takes five samples and turns them by a noise of its own for every pixel, which on white fibreglass shows as a grid of dots (5813, 5911).
// Nine samples between the pixels of the shadow map, weighted so that together they are one even tent five map pixels wide (Castaño, "Shadow Mapping Summary"): the same
// softness, and nothing changes from pixel to pixel but the shadow itself.
{ const k = 'shadowmap_pars_fragment', src = THREE.ShaderChunk[k], a = src.indexOf('vec2 texelSize = vec2( 1.0 ) / shadowMapSize;'), b = src.indexOf(') * 0.2;', a); if (a < 0 || b < 0 || b - a > 1600) throw new Error('shadow filter layout changed');
  THREE.ShaderChunk[k] = src.slice(0, a) + `vec2 q = shadowCoord.xy * shadowMapSize, o = floor( q + 0.5 ), f = q + 0.5 - o; o = ( o - 0.5 ) / shadowMapSize;
				vec3 wu = vec3( 4.0 - 3.0 * f.x, 7.0, 1.0 + 3.0 * f.x ), wv = vec3( 4.0 - 3.0 * f.y, 7.0, 1.0 + 3.0 * f.y );
				vec3 pu = vec3( ( 3.0 - 2.0 * f.x ) / wu.x - 2.0, ( 3.0 + f.x ) / 7.0, f.x / wu.z + 2.0 ) / shadowMapSize.x + o.x, pv = vec3( ( 3.0 - 2.0 * f.y ) / wv.x - 2.0, ( 3.0 + f.y ) / 7.0, f.y / wv.z + 2.0 ) / shadowMapSize.y + o.y;
				float sum = 0.0; for ( int i = 0; i < 3; i ++ ) for ( int j = 0; j < 3; j ++ ) sum += wu[ i ] * wv[ j ] * texture( shadowMap, vec3( pu[ i ], pv[ j ], shadowCoord.z ) );
				shadow = sum / 144.0;` + src.slice(b + ') * 0.2;'.length); }

// LAMP_ONCE: a lamp's mirror image has the shape of its lens (lzLensSpecular), so three's own, a point's, need not be worked out for it as well: it was, for every lamp and pixel, and thrown away
{ const K = 'lights_physical_pars_fragment'; let c = THREE.ShaderChunk[K]; const put = (a, b) => { if (c.split(a).length !== 2) throw new Error(K + ' layout changed'); c = c.replace(a, b); };
  if (!c.includes('lzLamp')) { put('clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat(', 'if ( ! lzLamp ) clearcoatSpecularDirect += ccIrradiance * BRDF_GGX_Clearcoat('); put('vec3 specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );', 'vec3 specularBRDF = vec3( 0.0 ); if ( ! lzLamp ) specularBRDF = BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );'); THREE.ShaderChunk[K] = 'bool lzLamp = false;\n' + c; } }

let chunks = null; const texts = [];                    // texts: shader text as three has it, and as it has to be (patchMaterial)
function patchChunks(lampShadows) {
  let lf = THREE.ShaderChunk.lights_fragment_begin;
  const anchor = 'vec3 geometryPosition = - vViewPosition;';
  if (!lf.includes(anchor)) throw new Error('lights_fragment_begin layout changed');
  lf = lf.replace(anchor, anchor + '\nlzFragWorld = lzViewToWorld( - vLzView );\nlzFragZone = ownRoom < - 0.5 ? lzZoneW( lzFragWorld ) : ownRoom < 2.5 ? int( ownRoom + 0.5 ) : ownRoom < 3.5 ? ( lzOuterFace ? 0 : 2 ) : ( lzExplode > 0.5 ? 0 : 2 );\nif ( lzFragZone == 0 ) { lzFragZone = lzInWall( lzFragWorld, transpose( mat3( viewMatrix ) ) * normal ); lzWallSide = lzFragZone == 1; }\nelse if ( lzFragZone == 1 ) { vec3 lzq = ( lzWorldToRig * vec4( lzFragWorld, 1.0 ) ).xyz; lzWallSide = lzq.x < lzBoxMin[ 0 ].x + 0.090 && lzq.y > lzBoxMin[ 0 ].y + 0.135 && abs( lzq.z ) < 0.5;\n  if ( lzq.y < lzWing.x && abs( lzq.z ) > lzWing.y ) { vec3 lzn = mat3( lzWorldToRig ) * ( transpose( mat3( viewMatrix ) ) * normal ); if ( lzn.z > 0.9 && lzq.z < ' + (CAMPER.basementHalfWidth + 0.0018).toFixed(4) + ' || lzn.y < - 0.9 && abs( lzq.y - ' + (CAMPER.wingBottomY - 0.001).toFixed(4) + ' ) < 0.0008 ) lzFragZone = 0; } }');      // the last line: the skin over the sink cabinet's hole in the basement's wall and in the wing (camper/exterior/shell.js)
  // One loop for every light: sun, moon and the rig's lamps. three pastes the whole calculation once per light into every shader (30 times here), which made shaders slow to
  // compile and to run. The lamps have no shadow maps, so one real loop does the same job, skipping those that are off, out of range or in another zone; sun and moon are its first
  // two rounds, so that the calculation stands in the text once and not four times (a fifth to a third less compiling, and in the shade the sun is not worked out at all).
  const from = lf.indexOf('#if ( NUM_POINT_LIGHTS > 0 ) && defined( RE_Direct )'), to = lf.indexOf('#if ( NUM_RECT_AREA_LIGHTS > 0 )');
  if (from < 0 || to < from || !lf.includes('getDirectionalLightInfo( directionalLight, directLight );')) throw new Error('light loops layout changed');
  const loop = `
#if NUM_SPOT_LIGHT_SHADOWS > 0 || NUM_POINT_LIGHT_SHADOWS > 0 || NUM_DIR_LIGHT_SHADOWS > 1 || NUM_SUN_LIGHTS > 0
#error only the first directional light may have a shadow map (lightzones.js)
#endif
#if defined( RE_Direct )
	// what is the same for all lamps, once: this place, its direction and the mirrored line of sight, in the rig's axes
	mat3 lzTurn = mat3( 1.0 ); vec3 lzHere = vec3( 0.0 ), lzUpright = vec3( 0.0 ), lzMirror = vec3( 0.0 ), lzMirrorC = vec3( 0.0 );
	if ( lzLampN.x + lzLampN.y > 0.5 ) {
		lzTurn = mat3( lzWorldToRig ) * transpose( mat3( viewMatrix ) ); lzHere = ( lzWorldToRig * vec4( lzFragWorld, 1.0 ) ).xyz; lzUpright = lzTurn * geometryNormal; lzMirror = lzTurn * reflect( - geometryViewDir, geometryNormal );
		#ifdef USE_CLEARCOAT
		lzMirrorC = lzTurn * reflect( - geometryViewDir, geometryClearcoatNormal );
		#endif
	}
	for ( int k = 0; k < NUM_DIR_LIGHTS + int( lzLampN.x + lzLampN.y ); k ++ ) {
		int i = k - NUM_DIR_LIGHTS;
		vec4 lzL = vec4( 0.0 ); vec3 lzTo = vec3( 0.0 ), lzTop = vec3( 0.0 );      // lzTo: from here to the lamp, in the rig's axes
		directLight.visible = true;
		#if NUM_DIR_LIGHTS > 0
		if ( i < 0 ) {
			directLight.color = directionalLights[ k ].color; directLight.direction = directionalLights[ k ].direction;
			if ( k > 0 ) {
				if ( lzFragZone != 0 ) continue;                             // the moon has no shadow map: keep it out of the camper and the cab
			} else {
				float lzUp = dot( geometryNormal, directLight.direction ); if ( noSun > 0.5 || lzUp <= 0.0 ) continue;
				directLight.color *= smoothstep( 0.0, 0.07, lzUp );          // a round edge is made of facets, and each one falls into its own shadow a little early: let the sun fade out before that shows as a sawtooth
				directLight.color *= lzWallSide ? 0.0 : lzFragZone == 1 ? 0.28 : lzFragZone == 2 ? 0.55 : 1.0;   // sun through tinted glass; the room side of a window frame or door never faces the sun outside (the shadow test is too coarse for parts this thin)
				#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
				if ( receiveShadow ) { DirectionalLightShadow lzSh = directionalLightShadows[ 0 ]; directLight.color *= getShadow( directionalShadowMap[ 0 ], lzSh.shadowMapSize, lzSh.shadowIntensity, lzSh.shadowBias, lzSh.shadowRadius, vDirectionalShadowCoord[ 0 ] ); }
				#endif
			}
			if ( directLight.color.r + directLight.color.g + directLight.color.b <= 0.0 ) continue;
		} else
		#endif
		{
			vec4 lzT = lzRow( i, 3 ); if ( int( lzT.x ) != lzFragZone ) continue;
			vec4 lzP = lzRow( i, 0 ); vec3 lzWay = ( viewMatrix * vec4( lzP.xyz, 1.0 ) ).xyz - geometryPosition; float lzD2 = dot( lzWay, lzWay ); lzL = lzRow( i, 2 );
			if ( lzT.w < 0.5 ) { // out of reach, or the whole lens lies behind this surface: nothing arrives, and nothing more has to be worked out (a ceiling and its lamps, the far side of everything)
				if ( lzP.w > 0.0 && lzD2 >= lzP.w * lzP.w ) continue;
				float lzFront = dot( geometryNormal, lzWay );
				#ifdef USE_CLEARCOAT
				lzFront = max( lzFront, dot( geometryClearcoatNormal, lzWay ) );
				#endif
				if ( lzFront + length( lzL.xyz ) <= 0.0 ) continue;
			}
			vec4 lzQ = lzRow( i, 1 ); bool lzSpot = i >= int( lzLampN.x ); directLight.direction = lzWay * inversesqrt( max( lzD2, 1e-12 ) ); directLight.color = lzQ.rgb; lzTo = lzTurn * lzWay;
			if ( lzT.w > 0.5 ) { // rows of LEDs along an awning (lzStrips)
				vec3 lzV = lzStrips( lzRow( i, 4 ).xyz, lzFragWorld ); float lzM = length( lzV ); directLight.direction = ( viewMatrix * vec4( lzV / max( lzM, 1e-6 ), 0.0 ) ).xyz; if ( dot( directLight.direction, geometryNormal ) <= 0.0 ) continue;
				directLight.color *= max( 0.0, lzM - 0.012 );                  // so that it ends some 9 m away
			} else {
			if ( lzSpot ) { vec4 lzK = lzRow( i, 5 ); directLight.color *= getSpotAttenuation( lzK.x, lzK.y, dot( directLight.direction, normalize( ( viewMatrix * vec4( lzRow( i, 4 ).xyz, 0.0 ) ).xyz ) ) ); }
			// getDistanceAttenuation() without its two powers: with the square of the distance at hand
			float lzFade = 1.0 / max( lzQ.w == 2.0 ? lzD2 : pow( sqrt( lzD2 ), lzQ.w ), 0.01 ); if ( lzP.w > 0.0 ) { float lzC = lzD2 / ( lzP.w * lzP.w ); lzFade *= pow2( saturate( 1.0 - lzC * lzC ) ); } directLight.color *= lzFade; }
			if ( directLight.color.r + directLight.color.g + directLight.color.b <= 0.0 ) continue;
			lzTop = lzQ.rgb / max( max( lzQ.r, lzQ.g ), max( lzQ.b, 1e-6 ) ) * abs( lzL.w );
			if ( ! lzSpot ) {
				if ( lzFragZone == 1 ) directLight.color *= lzLampLobe( lzL.w, lzTo );
				if ( lzT.z > 0.5 ) directLight.color *= lzCellPass( i, lzFragWorld, lzP.xyz );
				${lampShadows ? 'if ( lzFragZone == 1 && dot( directLight.direction, geometryNormal ) > 0.0 ) directLight.color *= lzLampShadow( int( lzT.y ), lzHere, lzUpright );' : ''}
			}
		}
		#ifdef STANDARD
		vec3 lzS = reflectedLight.directSpecular;
		#ifdef USE_CLEARCOAT
		vec3 lzC = clearcoatSpecularDirect;
		#endif
		#endif
		#ifdef STANDARD
		lzLamp = i >= 0;                                                     // its mirror image is worked out below: not here as well (see LAMP_ONCE)
		#endif
		RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
		#ifdef STANDARD
		if ( i >= 0 ) { // a lamp has the size of its lens: shiny things mirror that shape, never brighter than the lens itself, instead of a glaring dot
			reflectedLight.directSpecular = lzS + lzLensSpecular( lzTo, lzMirror, lzTurn, lzL.xyz, geometryNormal, geometryViewDir, material.roughness, material.specularColorBlended, material.specularF90, directLight.color, lzTop );
			#ifdef USE_CLEARCOAT
			clearcoatSpecularDirect = lzC + lzLensSpecular( lzTo, lzMirrorC, lzTurn, lzL.xyz, geometryClearcoatNormal, geometryViewDir, material.clearcoatRoughness, material.clearcoatF0, material.clearcoatF90, directLight.color, lzTop );
			#endif
		} else if ( k > 0 ) { // the moon has no size here either: polished lids and screw heads flashed like stars. Its mirror image stays a faint sheen, a few times a moonlit white wall
			vec3 lzT = directLight.color * 0.8 + 1e-6, lzD = reflectedLight.directSpecular - lzS; reflectedLight.directSpecular = lzS + lzD / ( 1.0 + lzD / lzT );
			#ifdef USE_CLEARCOAT
			lzD = clearcoatSpecularDirect - lzC; clearcoatSpecularDirect = lzC + lzD / ( 1.0 + lzD / lzT );
			#endif
		}
		#endif
	}
#endif
`;
  lf = lf.slice(0, from) + loop + lf.slice(to);
  // baked GI already contains the sky/hemisphere ambient, with walls in the way
  const am = 'vec3 iblIrradiance = vec3( 0.0 );';
  if (!lf.includes(am)) throw new Error('ambient layout changed');
  lf = lf.replace(/(#if defined\( RE_IndirectSpecular \))/, '#if defined( RE_IndirectDiffuse )\n\tif ( giOn > 0.5 ) irradiance = vec3( 0.0 );\n#endif\n$1');

  let ep = THREE.ShaderChunk.envmap_physical_pars_fragment;
  const irr = 'vec3 worldNormal = transformNormalByInverseViewMatrix( normal, viewMatrix );';
  const rad = 'reflectVec = transformDirectionByInverseViewMatrix( reflectVec, viewMatrix );';
  if (!ep.includes(irr) || !ep.includes(rad)) throw new Error('envmap_physical_pars_fragment layout changed');
  // Chrome (tricks.js) says so with a roughness of 2 and more; what lies over 2 is how far its mirrored line of sight turns from this pixel to the next. It takes the picture of the room blurred by
  // just that much (a lobe as wide as the turn: its width goes with the square of the roughness): looked up sharp, every pixel along the edge of a tap's neck met another spot of the room, in rows of dark and light dots (5576, 2796)
  const head = 'const in vec3 normal, const in float roughness ) {', first = ep.indexOf(head, ep.indexOf('vec3 getIBLRadiance('));
  if (first < 0) throw new Error('getIBLRadiance layout changed');
  ep = ep.slice(0, first) + `const in vec3 normal, const in float lzRough ) {
		bool lzShiny = lzRough < 0.1 || lzRough > 1.5; float roughness = lzRough > 1.5 ? clamp( sqrt( ( lzRough - 2.0 ) * 0.30 ), 0.05, 0.8 ) : lzRough;` + ep.slice(first + head.length);
  ep = ep.replace(irr, irr + `\n\t\t\tif ( giOn > 0.5 ) return lzHeld( giIrradiance( lzFragWorld, worldNormal, lzFragZone ) );\n\t\t\tif ( lzUseProbe() ) return PI * lzProbe( worldNormal, ${LZ_MAX_LOD.toFixed(1)}, false );`);
  ep = ep.replace(rad, rad + `\n\t\t\tbool lzPr = lzUseProbe(); vec3 lzGr = giOn > 0.5 && ( ! lzPr || lzFragZone == 1 ) ? giIrradiance( lzFragWorld, reflectVec, lzFragZone ) : vec3( 0.0 );      // (looked up in one place: the text of it is long)\n\t\t\tif ( lzPr ) { float lzr = clamp( roughness, 0.0, 1.0 ); vec3 lzR = lzProbe( reflectVec, ${LZ_MAX_LOD.toFixed(1)} * lzr * ( 2.0 - lzr ), true );
				if ( giOn > 0.5 && lzFragZone == 1 ) { // a side room lit much brighter than the cabin the probe saw (bath with its lamp on): chrome there reflects its own bright walls
					vec3 lzG = lzGr * RECIPROCAL_PI; float lzA = dot( lzProbe( reflectVec, ${LZ_MAX_LOD.toFixed(1)}, false ), vec3( 0.333 ) );
					float lzQ = dot( lzG, vec3( 0.333 ) ) / max( lzA, 1e-4 );
					// the wet bath is its own white room, which the probe in the cabin cannot see: its gloss mirrors its own walls, never the kitchen
					vec3 lzp = ( lzWorldToRig * vec4( lzFragWorld, 1.0 ) ).xyz; bool lzb = all( greaterThan( lzp, lzBathMin ) ) && all( lessThan( lzp, lzBathMax ) );
					float lzc = lzShiny ? 0.62 : 0.14;                  // chrome (roughness under 0.1) keeps the light and dark of its surroundings
					lzR = lzb ? lzG * ( 1.0 - lzc + lzc * clamp( dot( lzR, vec3( 0.333 ) ) / max( lzA, 1e-4 ), 0.0, 2.5 ) ) : mix( lzR, lzG * ( 0.55 + 0.45 * clamp( lzR / max( lzA, 1e-4 ), 0.0, 2.5 ) ), smoothstep( 7.0, 16.0, lzQ ) );
				}
				// the window itself is held back like a phone's HDR (lzOutGain), but the probe saw it at full strength: a mirror image never outshines the thing itself.
				// Seen edge-on even black plastic mirrors well, and thin rims by the windows broke up into white dashes
				float lzm = max( lzR.r, max( lzR.g, lzR.b ) ), lzk = lzReflCap * 0.5; if ( lzShiny ) { float lzn = mix( 1.0, min( 1.0, lzOutGain ), smoothstep( lzReflCap, lzReflCap * 3.6, lzm ) ); lzR *= lzn; lzm *= lzn; }      // chrome: the window in the mirror image is held back like the window itself, so it stays a picture with light and dark, not one white patch (6178)
				if ( lzm > lzk ) lzR *= ( lzk + ( lzm - lzk ) / ( 1.0 + ( lzm - lzk ) / lzk ) ) / lzm;
				return lzR; }
			float lzOcc = 1.0;
			if ( giOn > 0.5 ) { // reflections: indoors without a probe use the baked light; outdoors fade where the rig blocks the sky
				if ( lzFragZone != 0 ) return lzGr * RECIPROCAL_PI;
				vec3 fr = PI * textureLod( envMap, envMapRotation * reflectVec, ENVMAP_MAX_LOD ).rgb * envMapIntensity;
				lzOcc = smoothstep( 0.02, 0.5, dot( lzGr, vec3( 0.333 ) ) / max( dot( fr, vec3( 0.333 ) ), 1e-4 ) );   // open surfaces keep full reflections
			}`);
  { // dim the specular return of getIBLRadiance only (first plain return after its reflectVec transform)
    const at = ep.indexOf('return envMapColor.rgb * envMapIntensity;', ep.indexOf(rad));
    if (at > 0) ep = ep.slice(0, at) + 'return envMapColor.rgb * envMapIntensity * lzOcc;' + ep.slice(at + 'return envMapColor.rgb * envMapIntensity;'.length);
  }
  if (!ep.includes('* lzOcc')) throw new Error('getIBLRadiance layout changed');
  // Mirror image of a lamp's lens, a box with half size h: aim at the point of the lens nearest to the mirrored line of sight, and spread the light
  // over the lens (Karis, "Real Shading in Unreal Engine 4", representative point). Kept under what the lens itself looks like in that mirror.
  const LENS = `
vec3 lzLensSpecular( vec3 l, vec3 r, mat3 m, vec3 h, vec3 n, vec3 v, float rough, vec3 f0, float f90, vec3 light, vec3 top ) {
	if ( top.r + top.g + top.b <= 0.0 ) return vec3( 0.0 );
	float d = max( length( l ), 0.01 ), a = pow2( max( rough, 0.045 ) );
	vec3 q = l + clamp( dot( l, r ) * r - l, - h, h ), u = l / d, s = h * sqrt( max( 1.0 - u * u, 0.0 ) ) / ( 2.0 * d );
	vec3 w = normalize( q * m ), hv = normalize( w + v );
	float nl = saturate( dot( n, w ) ), nv = saturate( dot( n, v ) ), k = a * a * a / ( ( a + s.x ) * ( a + s.y ) * ( a + s.z ) );
	vec3 f = F_Schlick( f0, f90, saturate( dot( v, hv ) ) ), x = light * f * ( nl * k * V_GGX_SmithCorrelated( a, nl, nv ) * D_GGX( a, saturate( dot( n, hv ) ) ) );
	vec3 lim = top * f + 1e-6;
	return x / ( 1.0 + x / lim );
}
`;
  return { lf, ep, LENS, glsl: GLSL.replace('//LAMPS', lampShadows ? LAMP_GLSL : '') };
}

/** what a material's own shader changes were before the light was added: batch.js needs them again for its copy */
export const ownCompile = new WeakMap();
// `userData.room`: a material that knows better than the light zones' boxes where it is. 0 outdoors, 1 camper (but not in Explode), 2 cab; OUTSIDE: a skin of the cab, its front face outdoors, its
// back in the cab; INSIDE: cab, however far it reaches (but not in Explode). A number, not a line of its own in the shader, so that all of them share one program.
export const OUTSIDE = 3, INSIDE = 4;
// The far side of a pane (twosided.js, `farSide`) is a number too (`ownSide` -1). three writes a program of its own for it (FLIP_SIDED); the finished build leaves that out
// (vite.config.js). Only for those: a pane that three itself draws twice changes its side in the middle of a picture, and the number would not follow
const TURN = '#ifndef FLIP_SIDED\ntransformedNormal *= ownSide;\n#endif\n', TURN_B = '#if defined( USE_TANGENT ) && ! defined( FLIP_SIDED )\nvBitangent *= ownSide;\n#endif\n';
const FACE = '#ifdef FLIP_SIDED\n#define lzOuterFace false\n#else\n#define lzOuterFace ( ownSide > 0.0 && gl_FrontFacing )\n#endif\n';      // see-through double-sided glass is drawn in two passes; in the back-face pass three turns gl_FrontFacing round

function patchMaterial(m) {
  if (m.userData.lzPatched || !(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)) return;
  m.userData.lzPatched = true;
  const noSun = { value: m.userData.noSun ? 1 : m.userData.pleated ? -1 : 0 };          // thin upholstery hanging right beside a window: the shadow map is too coarse for it, its edges caught the sun
  const own = m.userData.room ?? -1, room = own === 1 ? { get value() { return lzExplode.value > 0.5 ? -1 : 1; } } : { value: own };      // in Explode everything stands outdoors
  const prev = m.onBeforeCompile; m.userData.ownShader = Object.hasOwn(m, 'onBeforeCompile') || Object.hasOwn(m, 'customProgramCacheKey');      // slim.js
  m.onBeforeCompile = function (shader, renderer) {                          // `this` is m or its twin for the far side (twosided.js), which differs in nothing but the side
    if (prev) prev.call(m, shader, renderer); shader.uniforms.noSun = noSun; shader.uniforms.ownRoom = room; shader.uniforms.ownSide = { value: this?.farSide ? -1 : 1 };
    for (const k of Object.keys(shared)) shader.uniforms[k] = shared[k];
    // nearly a thousand materials come through here with the same few texts, and each time some thirty lines were looked for in 150,000 letters: keep what came out
    const v0 = shader.vertexShader, f0 = shader.fragmentShader, same = texts.find((q) => q.f0 === f0 && q.v0 === v0 && q.one === !!m.userData.one); if (same) { shader.vertexShader = same.v; shader.fragmentShader = same.f; addSwitches(m, shader, true); return; }
    shader.vertexShader = centroid(shader.vertexShader).replace('#include <common>', '#include <common>\nuniform float ownSide;\ncentroid varying vec3 vLzView;').replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n' + TURN).replace('#include <normal_vertex>', '#include <normal_vertex>\n' + TURN_B).replace('vViewPosition = - mvPosition.xyz;', 'vViewPosition = - mvPosition.xyz;\nvLzView = vViewPosition;');
    if (PLAIN) shader.vertexShader = shader.vertexShader.replace('centroid varying vec3 vLzView', 'varying vec3 vLzView');
    shader.fragmentShader = centroid(shader.fragmentShader)
      .replace('#include <common>', '#include <common>\nuniform float noSun;\nuniform float ownRoom;\nuniform float ownSide;\n' + FACE + (PLAIN ? chunks.glsl.replace('centroid varying vec3 vLzView', 'varying vec3 vLzView') : chunks.glsl))
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + chunks.LENS)
      .replace('#include <lights_fragment_begin>', chunks.lf)
      .replace('#include <envmap_physical_pars_fragment>', chunks.ep)
      .replace('#include <opaque_fragment>', 'if ( lzFragZone == 0 ) outgoingLight *= lzOutGain;\n#include <opaque_fragment>');
    addSwitches(m, shader); texts.push({ v0, f0, one: !!m.userData.one, v: shader.vertexShader, f: shader.fragmentShader }); if (texts.length > 24) texts.shift();
  };
  const prevKey = m.customProgramCacheKey?.bind(m); ownCompile.set(m, { compile: prev, key: () => (prevKey ? prevKey() : '') });
  m.customProgramCacheKey = () => 'lz37|' + (prevKey ? prevKey() : '');
  m.needsUpdate = true;
}

/** line through a and b (x,y) as a half-plane n·p < d that contains q */
function halfPlane(a, b, q) {
  const n = new THREE.Vector3(-(b[1] - a[1]), b[0] - a[0], 0).normalize();
  let d = n.x * a[0] + n.y * a[1];
  if (n.x * q[0] + n.y * q[1] > d) { n.negate(); d = -d; }
  return new THREE.Vector4(n.x, n.y, 0, d);
}

export function installLightZones(app, { probes = true } = {}) {
  chunks ||= patchChunks(!app.lite && !!app.parts?.camperInterior);
  const I = CAMPER.interior, N = CAMPER.noseProfile, C = CAMPER;
  // ---- zone boxes, rig-local (they follow the rig when it drives later)
  shared.lzBoxMin.value[0].set(I.xRear - 0.01, C.floorY - 0.12, I.zLeft - 0.012);
  shared.lzBoxMax.value[0].set(I.xFront + 0.012, C.ceilingY + 0.03, I.zRight + 0.012);
  shared.lzBoxMin.value[1].set(I.xFront - 0.02, C.caboverUndersideY + 0.022, I.zLeft - 0.012);
  shared.lzBoxMax.value[1].set(N.tip.x, C.ceilingY + 0.03, I.zRight + 0.012);
  const q = [2.0, 2.6];
  shared.lzPlanes.value[0].copy(halfPlane([N.upperFront.x - 0.02, N.upperFront.y], [N.tip.x - 0.02, N.tip.y], q));          // nose face
  shared.lzPlanes.value[1].copy(halfPlane([N.tip.x - 0.03, N.tip.y], [N.lowerFront.x - 0.03, N.lowerFront.y], q));          // lower chamfer
  shared.lzWing.value.set(C.wingBottomY + 0.014, C.basementHalfWidth - 0.010);
  ['kitchen', 'caboverRight', 'dinetteExit', 'caboverLeft'].forEach((k, i) => { const w = OPENINGS.windows[k], m = 0.08; shared.lzWin.value[i].set(w.x[0] - m, w.x[1] + m, w.y[0] - m, w.y[1] + m); });
  shared.lzWallOut.value.set(C.rearWallX + 0.006, BODY.seamHalf - 0.0105);
  shared.lzWellMin.value.set(0.2030, C.floorY + 0.0050, 0.50); shared.lzWellMax.value.set(0.7540, C.wingBottomY + 0.05, 0.8740);      // the white skin round it is outdoors
  shared.lzBathMin.value.set(I.xRear, C.floorY - 0.05, I.zLeft); shared.lzBathMax.value.set(ZONES.wetBath.x[1] + 0.004, C.ceilingY + 0.02, -0.306);   // the whole moulded room: a wall left out mirrors the brown kitchen
  { const S = OPENINGS.compartments.shower; shared.lzNicheMin.value.set(S.x[0], S.y[0], -1.3); shared.lzNicheMax.value.set(S.x[1], S.y[1], -1.1500); }      // the bath's own liner starts at z −1.145
  const zc = TRUCK.bodyHalfWidthFront - 0.03;
  shared.lzBoxMin.value[2].set(TRUCK.cabBackX + 0.04, TRUCK.rideHeight.cabFloor - 0.05, -zc);
  shared.lzBoxMax.value[2].set(TRUCK.windshieldBase.x - 0.02, TRUCK.roofY - 0.025, zc);

  // same test in JS, world space -> 0 outside, 1 camper, 2 cab
  const zp = new THREE.Vector3(), B = shared.lzBoxMin.value, T2 = shared.lzBoxMax.value, P = shared.lzPlanes.value;
  const wa = shared.lzWellMin.value, wb = shared.lzWellMax.value, inWell = (q) => q.x > wa.x && q.y > wa.y && q.z > wa.z && q.x < wb.x && q.y < wb.y && q.z < wb.z;
  const noseY = () => { const a = Math.abs(zp.z); return zp.y - (a < 0.65 ? 0.119 - 0.055 * a : 0.19 * Math.max(0, 1.10 - a) + (zp.x < 2.80 ? 0.014 : 0)) * THREE.MathUtils.clamp((CAMPER.noseTipX - zp.x) / 0.642, 0, 1); };
  const inShell = () => { const a = Math.abs(zp.z); return zp.y < +SHELL.y - (a < 0.65 ? 0.115 : 0.083) * Math.max(0, zp.x - 1.43) - (a < 0.65 ? 0.062 * a : 0.0855 + 0.19 * (a - 0.70)) - 0.2 * Math.max(0, a - 1.10) - (zp.x < 1.2 ? 2.5 * Math.max(0, a - 1.165) : 0) && a < 1.155 + (zp.x - CAMPER.interior.xRear) && (zp.y > 2.14 || zp.x < (zp.y > 1.583 ? +SHELL.x - 0.236 * Math.max(0, a - 1.04) * THREE.MathUtils.clamp((1.85 - zp.y) / 0.27, 0, 1) : 1.288 - 0.3 * Math.max(0, a - 1.165))); };
  const within = (i) => zp.x > B[i].x && zp.y > B[i].y && zp.z > B[i].z && zp.x < T2[i].x && zp.y < T2[i].y && zp.z < T2[i].z;
  app.zoneOf = (w) => { zp.copy(w); app.root.worldToLocal(zp); const W = shared.lzWing.value; if (within(0) && inShell()) return zp.y < W.x && Math.abs(zp.z) > W.y && !inWell(zp) ? 0 : 1; return (within(1) && inShell() && P.every((q2, k) => q2.x * zp.x + q2.y * (k ? zp.y : noseY()) + q2.z * zp.z + (k ? 0.40 * Math.max(0, Math.abs(zp.z) - 1.10) : 4.4 * Math.max(0, Math.abs(zp.z) - 1.10) ** 2) < q2.w)) ? 1 : within(2) ? 2 : 0; };

  const sweep = () => app.scene.traverse((o) => {
    const mm = o.material; if (!mm) return;
    // every lit surface takes the sun's shadow: a mesh without the flag is sunlit straight through the walls
    if (o.isMesh && !o.receiveShadow && (Array.isArray(mm) ? mm[0] : mm)?.isMeshStandardMaterial) o.receiveShadow = true;
    for (const m of Array.isArray(mm) ? mm : [mm]) { patchMaterial(m); shareLate(m, o); }
  });
  sweep(); app.lightSweep = sweep;
  let late = false; app.scene.addEventListener('childadded', () => { late = true; });      // the photo ground arrives later: unpatched, it glared white through the door for its first 90 frames
  // size and look of every lamp's lens, in the order in which the renderer collects the lights; a light without a lens (the glow of the burners) has no mirror image
  const lensBox = new THREE.Box3(), partBox = new THREE.Box3(), toRig = new THREE.Matrix4();
  const lensSize = (o) => {
    const u = o.userData; if (u.lensHalf) return u.lensHalf;
    lensBox.makeEmpty(); const inv = app.root.matrixWorld.clone().invert();
    for (const l of u.lenses || []) { if (!l.geometry) continue; l.geometry.boundingBox || l.geometry.computeBoundingBox(); lensBox.union(partBox.copy(l.geometry.boundingBox).applyMatrix4(toRig.multiplyMatrices(inv, l.matrixWorld))); }
    return (u.lensHalf = lensBox.isEmpty() ? new THREE.Vector3() : lensBox.getSize(new THREE.Vector3()).multiplyScalar(0.5));
  };
  // the lamps, looked up again now and then (some are built late); which of them are on is written for every picture
  const points = [], spots = [], zv = new THREE.Vector3(), nicheIn = (w) => { zv.copy(w); app.root.worldToLocal(zv); const a = shared.lzNicheMin.value, b = shared.lzNicheMax.value; return zv.x > a.x && zv.y > a.y && zv.z > a.z && zv.x < b.x && zv.y < b.y && zv.z < b.z; };
  const lampZone = (w) => (shared.lzExplode.value > 0.5 || nicheIn(w) ? 0 : app.zoneOf(w));
  const softLamps = () => {
    points.length = spots.length = 0;
    app.scene.traverse((o) => { if (o.isPointLight) points.push(o); else if (o.isSpotLight) spots.push(o); else return; lensSize(o); });
  };
  const before = app.scene.onBeforeRender; app.scene.onBeforeRender = function (...a) { before.apply(this, a); writeLamps(points, spots, lampZone); };
  softLamps();
  let frame = 0; const truck = app.root.getObjectByName('truck');
  app.onUpdate(() => {
    // the rig hangs directly off the scene, so its local matrix is its world matrix
    // (a full updateMatrixWorld() here walked all ~2,700 objects every frame)
    app.root.updateMatrix(); gelCab.value = shared.lzExplode.value > 0.5 || !truck?.visible ? 0 : 1;
    shared.lzWorldToRig.value.copy(app.root.matrix).invert();
    if (++frame % 90 === 0 || late) { late = false; sweep(); softLamps(); } // materials created later (clones, dynamic parts)
  });
  if (!app.lite && app.parts?.camperInterior) try { app.lampShadows = installLampShadows(app); } catch (e) { console.error('[lampshadows] failed', e); }
  if (probes) app.probes = installProbes(app);
}

// =====================================================================================
// Interior probes
function installProbes(app) {
  const r = app.renderer;
  const I = CAMPER.interior, C = CAMPER, T = TRUCK;
  const toW = (x, y, z) => app.root.localToWorld(new THREE.Vector3(x, y, z));
  const aabbW = (mn, mx) => { const b = new THREE.Box3().setFromPoints([toW(...mn), toW(...mx)]); return [b.min, b.max]; };
  const pmrem = new THREE.PMREMGenerator(r);
  // Apple's chips finish a shader once more for every kind of picture it is drawn into (number formats, samples per pixel), 80 ms each at its first use. The reflections went straight into
  // a plain cube, the main picture has four samples: right after opening all 66 shaders were finished a second time, and the desktop stood still for 5.5 s (time log of the owner's MacBook,
  // counted with a hook on the drawing calls). So each face is drawn into a small picture that is just like the main one, and copied into the cube from there.
  // Nothing but proper numbers may pass: the cube is blurred, and a single invalid pixel (a flame's tip did it) made everything black that mirrors anything (user, 2026-12-24).
  const like = app.composer?.renderTarget1, flat = like ? new THREE.WebGLRenderTarget(PROBE_SIZE, PROBE_SIZE, { ...sceneFormat(r), samples: like.samples, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }) : null;
  const copy = flat && new FullScreenQuad(new THREE.ShaderMaterial({ name: 'probeCopy', uniforms: { t: { value: flat.texture } }, vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }', fragmentShader: `uniform sampler2D t; ${CLEAN} void main() { vec4 c = texelFetch( t, ivec2( gl_FragCoord.xy ), 0 ); gl_FragColor = vec4( fixv( c.r ), fixv( c.g ), fixv( c.b ), c.a ); }`, depthTest: false, depthWrite: false, toneMapped: false }));
  const probes = [
    { zone: 1, local: [(I.xRear + I.xFront) / 2, C.floorY + 1.25, 0.17], uni: 'lzEnvA', on: 'x' },
    { zone: 2, local: [(T.cabBackX + T.seats.driverEye.x) / 2 + 0.15, T.seats.driverEye.y - 0.12, 0], uni: 'lzEnvB', on: 'y' },
  ];
  for (const p of probes) {
    p.rt = new THREE.WebGLCubeRenderTarget(PROBE_SIZE, { type: THREE.HalfFloatType, generateMipmaps: false, depthBuffer: !flat });
    p.cam = new THREE.CubeCamera(0.03, 400, p.rt);
    p.pmremRT = null; p.face = -1; p.todo = 0; p.lum = 0;
  }
  const placeBoxes = () => {
    probes[0].pos = toW(...probes[0].local); probes[1].pos = toW(...probes[1].local);
    shared.lzProbePos.value[0].copy(probes[0].pos); shared.lzProbePos.value[1].copy(probes[1].pos);
    let b = aabbW([I.xRear, C.floorY, I.zLeft], [I.xFront, C.ceilingY, I.zRight]);
    shared.lzParMin.value[0].copy(b[0]); shared.lzParMax.value[0].copy(b[1]);
    b = aabbW([I.xRear, C.floorY, I.zLeft], [C.noseProfile.tip.x - 0.08, C.ceilingY, I.zRight]);
    shared.lzParMin.value[1].copy(b[0]); shared.lzParMax.value[1].copy(b[1]);
    b = aabbW([T.cabBackX + 0.05, T.rideHeight.cabFloor, -0.95], [T.windshieldBase.x - 0.15, T.roofY - 0.06, 0.95]);
    shared.lzParMin.value[2].copy(b[0]); shared.lzParMax.value[2].copy(b[1]);
    shared.lzParSplitX.value = toW(I.xFront, 0, 0).x;
  };
  placeBoxes();

  // ---- brightness meter: average luminance of a cube map (1×1 float readback)
  const meterRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType });
  const meterMat = new THREE.ShaderMaterial({
    uniforms: { env: { value: null }, lod: { value: LZ_MAX_LOD } },
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: `uniform samplerCube env; uniform float lod;
      void main(){ vec3 s = vec3(0.0);
        for (int i = 0; i < 26; i++) { int a = i / 9, b = (i / 3) % 3, c = i % 3;
          vec3 d = vec3(float(a) - 1.0, float(b) - 1.0, float(c) - 1.0); if (i >= 13) d = vec3(float((i+1)/9) - 1.0, float(((i+1)/3)%3) - 1.0, float((i+1)%3) - 1.0);
          s += textureLod(env, normalize(d), lod).rgb; }
        gl_FragColor = vec4(vec3(dot(s / 26.0, vec3(0.2126, 0.7152, 0.0722))), 1.0); }`,
    depthTest: false, depthWrite: false,
  });
  const meterScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), meterMat); quad.frustumCulled = false; meterScene.add(quad);
  const meterCam = new THREE.Camera();
  const px = new Float32Array(4);
  const measure = (tex, lod = LZ_MAX_LOD) => {
    if (!tex) return 0;
    meterMat.uniforms.env.value = tex; meterMat.uniforms.lod.value = lod;
    const prev = r.getRenderTarget();
    r.setRenderTarget(meterRT); r.render(meterScene, meterCam);
    r.readRenderTargetPixels(meterRT, 0, 0, 1, 1, px);
    r.setRenderTarget(prev);
    return Number.isFinite(px[0]) ? px[0] : 0;
  };

  // later measurements of the same thing do not wait for the graphics chip: the number follows a frame or two behind
  const waiting = []; const measureSoon = (tex, then) => {
    let m = waiting.find((q) => !q.asked); if (!m) { if (waiting.length > 5) return then(measure(tex)); waiting.push(m = new AsyncNumber(r, `uniform samplerCube env; uniform float lod;
      float value(){ vec3 s = vec3(0.0); for (int i = 0; i < 26; i++) { int j = i < 13 ? i : i + 1; s += textureLod(env, normalize(vec3(float(j / 9), float((j / 3) % 3), float(j % 3)) - 1.0), lod).rgb; } return log2(max(dot(s / 26.0, vec3(0.2126, 0.7152, 0.0722)), 1e-6)); }`, { env: { value: null }, lod: { value: LZ_MAX_LOD } }, { lo: -20, hi: 12, bits: 16 })); }
    m.uniforms.env.value = tex; m.ask((x) => then(2 ** x)); m.uniforms.env.value = null;
  };

  // ---- capture: one cube face per frame; the 7th step filters it into a PMREM
  const step = (p) => {
    const prevRT = r.getRenderTarget(), prevFace = r.getActiveCubeFace(), prevMip = r.getActiveMipmapLevel();
    const ac = r.autoClear, sm = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate; r.shadowMap.needsUpdate = false;      // the sun's shadow is drawn with the main picture, when the sun is in its new place
    const og = lzOutGain.value; lzOutGain.value = 1; const rc = shared.lzReflCap.value; shared.lzReflCap.value = 1e6;           // the room's own reflections and light level keep the true brightness of the windows
    mirrorState.frozen = true;
    try {
      if (p.face < 6) {
        if (p.face === 0) { p.gain = signalGain.value;
          p.cam.position.copy(p.pos); p.cam.updateMatrixWorld(true);
          if (p.cam.coordinateSystem !== r.coordinateSystem) { p.cam.coordinateSystem = r.coordinateSystem; p.cam.updateCoordinateSystem(); }
        }
        r.autoClear = true; r.shadowMap.autoUpdate = false;
        r.setRenderTarget(flat || p.rt, flat ? 0 : p.face);
        r.render(app.scene, p.cam.children[p.face]);
        if (flat) { r.setRenderTarget(p.rt, p.face); r.autoClear = false; copy.render(r); }
        p.face++;
      } else {
        p.pmremRT = pmrem.fromCubemap(p.rt.texture, p.pmremRT);
        shared[p.uni].value = p.pmremRT.texture;
        shared.lzEnvOn.value[p.on] = 1;
        if (!p.lum) p.lum = measure(p.pmremRT.texture); else measureSoon(p.pmremRT.texture, (x) => { p.lum = x; });
        p.face = -1; p.todo--; p.captures = (p.captures || 0) + 1;
      }
    } finally {
      r.setRenderTarget(prevRT, prevFace, prevMip); r.autoClear = ac; r.shadowMap.autoUpdate = sm; r.shadowMap.needsUpdate = nu;
      mirrorState.frozen = false; lzOutGain.value = og; shared.lzReflCap.value = rc;
    }
  };

  // ---- when to re-capture: lights switched, time of day, photo env, and a slow refresh
  const lights = [];
  const relist = () => { lights.length = 0; app.scene.traverse((o) => { if (o.isPointLight || o.isSpotLight || o.isRectAreaLight) lights.push(o); }); };
  relist();
  let sig = '', clock = 0, relistClock = 0;
  const signature = () => {
    let s = `${app.timeOfDay.toFixed(3)}|${app.scene.environment?.uuid}|`;
    for (const l of lights) s += l.visible && l.intensity > 0 ? (l.intensity * 10 | 0) + ',' : '0,';
    return s;
  };
  const markAll = (n) => { for (const p of probes) p.todo = Math.max(p.todo, n); }; let look;
  const lite = app.quality === 'mobile';
  let giSeen = !!app.gi;
  markAll(giSeen ? 1 : 4);       // without baked GI: outdoor-lit first guess, then 3 bounces from it

  // outside stays about HOLD × its normal brightness, through the panes and through an open door alike
  const HOLD = 1.5;

  const bathP = new THREE.Vector3(), DOOR = new THREE.Vector3(CAMPER.interior.xRear, CAMPER.floorY + 1.2, 0.07);
  const look3 = new THREE.Vector3(); let cabStir = false, cabSide = 0;                         // cabSide: 1 beside an open truck door, looking in
  let adapt = 1, settled = false, base = r.toneMappingExposure, written = null, outLum = 0, outEnv = null; let viewK = 1;
  app.onUpdate((dt) => {
    for (const m of waiting) m.poll();
    if (app.cabLook !== look) { look = app.cabLook; probes[1].todo = Math.max(probes[1].todo, 2); }          // the dash's big screen changed to its night page a moment after the light did: the windshield must not go on mirroring the white one
    clock += dt; relistClock += dt;
    if (!giSeen && app.gi) { giSeen = true; sig = ''; markAll(1); }
    if (relistClock > 3) { relistClock = 0; relist(); }
    if (clock > 0.25) {
      clock = 0;
      const s = signature();
      if (s !== sig) { const first = !sig; sig = s; if (!first) { placeBoxes(); markAll(3); } }                    // glass in the capture mirrors the capture before it: three rounds flush the old light out
    }
    // the probe for the zone the camera is in refreshes every few seconds (doors, shades, curtains)
    const zone = app._listenerZone?.() ?? 'outside';
    const zp = zone === 'camper' ? probes[0] : zone === 'cab' ? probes[1] : null;
    if (zp && !lite && zp.todo === 0 && zp.face < 0) { zp.idle = (zp.idle || 0) + dt; if (zp.idle > 4 && (app._stirred || zp.idle > 60)) { zp.idle = 0; zp.todo = 1; app._stirred = false; } }      // only after something moved: six extra pictures of the room every four seconds were felt
    // standing beside the cab: once a door has come to rest the dash and the seats mirror what is outside it now
    if (app.moving) cabStir = true; else if (cabStir && !lite && zone === 'outside' && probes[1].todo === 0 && probes[1].face < 0 && app.camera.position.distanceTo(probes[1].pos) < 3.5) { cabStir = false; probes[1].todo = 1; }
    // Lit screens and lamp glass are captured as bright as they look to the eye at that moment. Taken while you stood in the sun, the picture would show the
    // dash's screen too bright in the windshield once you sit in the cab: arrived and used to the light, the room's picture is taken once more
    if (zp && settled && zp.todo === 0 && zp.face < 0 && Math.abs(Math.log(signalGain.value / (zp.gain || signalGain.value))) > 0.14) zp.todo = 1;
    // at most one capture step per frame, camera's zone first
    const order = zp ? [zp, ...probes.filter((p) => p !== zp)] : probes;
    const p = order.find((x) => x.todo > 0 || x.face >= 0);
    if (p) { if (p.face < 0) p.face = 0; step(p); }

    // ---- eye adaptation
    if (app.scene.environment && app.scene.environment !== outEnv) { outEnv = app.scene.environment; const k = app.scene.environmentIntensity; if (!outLum) outLum = measure(outEnv) * k; else measureSoon(outEnv, (x) => { outLum = x * k; }); }
    let target = 1;
    if (app.gi) { // auto-exposure from the baked light where the camera stands (lamps: ~as much direct as bounced)
      // The room's typical level sets the base; the picture itself corrects it (a white ceiling by the skylight closes
      // the iris, a dark corner opens it a little, so a dim room still looks dim).
      const z = app.zoneOf(app.camera.position), seen = app.viewMeter?.value, b0 = Math.max(0.05, base);
      // By lamplight a phone keeps the evening mood: darker than by day (3094, 3103). The all-white bath is metered on its own: its walls
      // stay below white (3073–3075), and by day the eye opens up further there than the bright cabin's level would allow.
      const bp = app.root.worldToLocal(bathP.copy(app.camera.position)), bath = z === 1 && bp.x < shared.lzBathMax.value.x && bp.z < shared.lzBathMax.value.z && bp.x > shared.lzBathMin.value.x;
      // The cab is mostly black: metered to mid grey its dash turned blue-grey, so it aims lower (0111, 1527, 7874).
      const inside = (zn) => { const T = THREE.MathUtils.clamp((app.exposureK?.[zn] ?? (zn === 1 ? 1.9 : 1.3)) / Math.pow(app.gi.level(zn) + 0.012, 0.86), 0.6, 26); viewK = seen == null ? 1 : THREE.MathUtils.clamp(Math.pow((zn === 2 ? 0.065 : app.photoEnv?.active === false ? (bath ? 0.075 : 0.13) : 0.22 * (zn === 1 ? app.gi.shade?.(1) ?? 1 : 1) ** 0.4) / Math.max(1e-4, seen * T), 0.85), 0.05, bath ? 4 : app.photoEnv?.active ? 2.2 : 1.5); 
        // a lit white room behind a dark doorway (the bath seen from the aisle, 3074): the dark wood around it must not burn it out, the brightest eighth of the picture stays below white
        // (the more so, the darker the rest); in the cabin itself (5576, 3085) this hardly ever takes hold
        if (zn === 1 && app.photoEnv?.active === false && app.viewMeter?.bright) { const b = app.viewMeter.bright, c = THREE.MathUtils.clamp(Math.log2(b / Math.max(1e-4, seen)) - 1.4, 0, 1); viewK = Math.min(viewK, Math.max(0.05, (1.15 - 0.57 * c) / (b * T))); }
        return T * viewK; };
      if (z) target = inside(z) / b0;
      else if (seen != null && outLum > 0) { // outside: as the dark doorway fills the view, open up before stepping in, so nothing jumps at the threshold
        const w = THREE.MathUtils.smoothstep(Math.log((app.photoEnv?.active === false ? 0.10 : 0.20) * outLum) - Math.log(Math.max(1e-5, seen)), 0, Math.log(5));
        // only near the entry door does "dark" mean "about to go in"; a black grille or an open cubby may brighten the picture a little, no more
        const door = 1 - THREE.MathUtils.smoothstep(app.root.worldToLocal(bathP.copy(app.camera.position)).distanceTo(DOOR), 2.6, 4.2), open = w > 0 ? Math.exp(Math.log(Math.max(b0, inside(1)) / b0) * w) : 1;
        const shade = THREE.MathUtils.clamp(Math.sqrt(0.10 / Math.max(1e-4, seen * b0)), 1, 1.45);          // close to the camper's shady side the picture is lifted; ordinary outdoor views stay as they are (exposure test)
        target = app.photoEnv?.active === false ? Math.min(open, 1.5) + Math.max(0, open - 1.5) * door : Math.max(shade, Math.min(open, shade) + Math.max(0, open - shade) * door);
        // the same beside an open truck door: the eye settles on the dark cab, not on the woods beyond it (7874, 5490)
        let cab = 0; app.camera.getWorldDirection(look3).transformDirection(app.root.matrixWorld.clone().invert());
        for (const [x0, x1, , , side, k] of app.cabDoorways?.() ?? []) if (side * bathP.z > 0) { const X = (x0 + x1) / 2 - bathP.x, Y = 1.25 - bathP.y, Z = side * 0.6 - bathP.z; cab = Math.max(cab, k * (1 - THREE.MathUtils.smoothstep(Math.hypot(Math.max(x0 - bathP.x, 0, bathP.x - x1), Math.max(0, side * bathP.z - 0.95)), 0.6, 2.8)) * THREE.MathUtils.smoothstep((X * look3.x + Y * look3.y + Z * look3.z) / Math.hypot(X, Y, Z), 0.35, 0.80)); }
        if (cab > 0) { const keep = viewK; target = Math.max(target, Math.exp(Math.log(Math.max(b0, inside(2)) / b0) * 0.75 * cab)); viewK = keep; } cabSide = cab;
      }
    } else if (zp && zp.captures) target = THREE.MathUtils.clamp(Math.pow((outLum + 1e-4) / (zp.lum + 1e-4), 0.55), 0.6, 3.5);
    if (!Number.isFinite(target)) target = adapt; if (!Number.isFinite(adapt)) adapt = 1;      // a bad reading must never black out the picture
    // arrived: stays put until the light really changes (a quarter of one step of 255), so a still picture can rest (still.js)
    if (Math.abs(target - adapt) > adapt * (settled ? 0.002 : 0.0004)) { settled = false; adapt += (target - adapt) * (1 - Math.exp(-dt / (Math.abs(target - adapt) < adapt * 0.008 ? 0.08 : 0.4))); } else settled = true;      // (the last percent, which nobody sees, goes quickly: until it is done the page cannot rest)
    lzOutGain.value = Math.min(1, HOLD / adapt);
    if (app.gi && app.whiteBalance) { // auto white balance: take out most of the tint the room's own surfaces give the light
      const z = app.zoneOf(app.camera.position), [tr, , tb] = z ? app.gi.tint(z) : [1, 1, 1], k = z === 1 ? (app.photoEnv?.active === false ? 0.45 : 0.8) : z === 2 ? 0.15 : 0;      // by lamplight whites stay white and the paper keeps its cream (3085, 3096)
      const gr = Math.pow(THREE.MathUtils.clamp(1 / tr, 0.55, 1.6), k), gb = Math.pow(THREE.MathUtils.clamp(1 / tb, 0.6, 2.2), k), n = 1 / (0.2126 * gr + 0.7152 + 0.0722 * gb), e = 1 - Math.exp(-dt / 0.5), w = app.whiteBalance;
      if (Math.abs(gr * n - w.x) + Math.abs(n - w.y) + Math.abs(gb * n - w.z) > 0.0015) { w.x += (gr * n - w.x) * e; w.y += (n - w.y) * e; w.z += (gb * n - w.z) * e; }
      // the film curve sinks everything dark into black, a phone does the opposite: indoors the shadows are lifted (ao.js), in units of what is exposed to mid grey
      const lift = (z === 1 ? 0.045 : (z === 2 ? 0.010 : 0.022 * cabSide)) / Math.max(0.05, written || 1);      // the cab's black leather and trim keep their form, as in 5488 and 7874
      if (Math.abs(lift - w.w) > lift * 0.01 + 1e-6) w.w += (lift - w.w) * e;      // arrived: stays put, so the picture can rest (still.js)
    }
    if (r.toneMappingExposure !== written) base = r.toneMappingExposure;   // someone else set a new base exposure
    written = base * adapt;
    r.toneMappingExposure = written; signalGain.value = 1 / Math.max(0.05, written * lzOutGain.value); shared.lzReflCap.value = 1.4 / Math.max(0.05, written); selfGain.value = (app.photoEnv?.active ? 0.30 : 1) / Math.max(0.05, written);
    // glow is computed before exposure: scale it back when the camera has opened up for a dim room, or every lamp turns to fog
    if (app.bloom) { const g = Math.max(1, written / 0.74); app.bloom.strength = 0.2 / Math.pow(g, 0.9); }
  });
  return { probes, shared, busy: () => !settled || probes.some((p) => p.todo > 0 || p.face >= 0), get viewK() { return viewK; }, status: () => probes.map((p) => ({ zone: p.zone, captures: p.captures || 0, lum: +p.lum.toFixed(4), todo: p.todo })), get adapt() { return adapt; }, get outLum() { return outLum; } };
}
