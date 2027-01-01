// The light out on the road, one text for all of its shaders (land, roads, trees, grass): sun with the rig's own shadow and the trees', sky from above and ground from below, the dark under the rig, haze with
// the distance. These surfaces do not go through the rig's own light (core/lightshader.js): that one is made for rooms and lamps and costs ten times as much for every pixel.
// Values are shared by all of them; names begin with w. Places are the world's own (x east, y up, z south; light.eye and the rest in the same), only the shadows ask where something is on the screen's side.
import * as THREE from 'three';

const V = (...p) => new THREE.Vector3(...p), one = (() => { const d = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType); d.compareFunction = THREE.LessEqualCompare; d.minFilter = d.magFilter = THREE.LinearFilter; d.needsUpdate = true; return d; })();
export const LAMPS = 10;      // at most this many lamps at once (beams.js)
const many = () => Array.from({ length: LAMPS }, () => V(0, 0, 0));
export const light = {
  wSun: { value: V(0.5, 0.7, 0.4) }, wSunC: { value: V(1, 1, 1) }, wSky: { value: V(0.4, 0.45, 0.65) }, wGround: { value: V(0.1, 0.09, 0.07) }, wHaze: { value: V(0.45, 0.49, 0.6) }, wHazeK: { value: 1 / 21000 }, wEye: { value: V(0, 0, 0) },
  wRigMap: { value: one }, wRigM: { value: new THREE.Matrix4() }, wRigOn: { value: 0 }, wTreeMap: { value: one }, wTreeM: { value: new THREE.Matrix4() }, wTreeOn: { value: 0 },
  wToRig: { value: new THREE.Matrix4() }, wToCamp: { value: new THREE.Matrix4() }, wCamp: { value: 0 },      // into the truck's axes and the camper's: for the dark under them; wCamp: the camper stands by itself
  wLampN: { value: 0 }, wLampP: { value: many() }, wLampD: { value: many() }, wLampR: { value: many() }, wLampC: { value: many() }, wLampK: { value: Array.from({ length: LAMPS }, () => new THREE.Vector4()) }, wOut: { value: 1 }, wTime: { value: 0 }, wSee: { value: new THREE.Vector4() },      // wSee: from the eye to the rig, and 1 while one looks at it from outside
};
export const LIGHT_VALUES = /* glsl */`
uniform vec3 wSun, wSunC, wSky, wGround, wHaze, wEye; uniform vec4 wSee;
uniform float wHazeK, wRigOn, wTreeOn, wOut, wCamp;
uniform highp sampler2DShadow wRigMap, wTreeMap;
uniform mat4 wRigM, wTreeM, wToRig, wToCamp;
uniform int wLampN; uniform vec3 wLampP[ ${LAMPS} ], wLampD[ ${LAMPS} ], wLampR[ ${LAMPS} ], wLampC[ ${LAMPS} ]; uniform vec4 wLampK[ ${LAMPS} ];      // place, direction, its right-hand side, strength, kind + cone + reach
varying vec3 vW;                    // place in the world, from the eye
varying vec3 vS;                    // the same place where the rig stands still
`;
export const LIGHT_GLSL = /* glsl */`${LIGHT_VALUES}
const vec2 SPREAD[ 4 ] = vec2[ 4 ]( vec2( - 0.330, 0.302 ), vec2( 0.055, - 0.630 ), vec2( 0.471, 0.614 ), vec2( - 0.881, - 0.156 ) );
float wShade( highp sampler2DShadow m, vec3 c, float r ) {
  if ( min( c.x, c.y ) < 0.003 || max( c.x, c.y ) > 0.997 || c.z > 1.0 ) return 1.0; float s = 0.0;
  s = texture( m, c ); if ( r <= 0.0 ) return s;      // far off one look is enough: the edge is finer than a pixel there
  for ( int i = 0; i < 4; i ++ ) s += texture( m, vec3( c.xy + SPREAD[ i ] * r, c.z ) ); return s * 0.2;
}
/** how much of the sun arrives; up: how far to go out of the surface before asking */
float wSunny( vec3 n ) {
  float s = 1.0, wide = dot( vW, vW ) < 3600.0 ? 1.0 : 0.0; if ( wRigOn > 0.5 ) { vec4 q = wRigM * vec4( vS, 1.0 ); s = wShade( wRigMap, q.xyz / q.w - vec3( 0.0, 0.0, 0.0006 ), 0.0009 * wide ); }
  if ( wTreeOn > 0.5 ) { vec4 q = wTreeM * vec4( vW, 1.0 ); vec3 c = q.xyz; float e = max( abs( c.x - 0.5 ), abs( c.y - 0.5 ) ); s *= mix( wShade( wTreeMap, c - vec3( 0.0, 0.0, 0.0008 ), 0.0011 * wide ), 1.0, smoothstep( 0.42, 0.495, e ) ); }
  return s;
}
/** the sky does not get under a truck: how open the ground is at a place in the axes of truck or camper, for a floor at height h */
float wOpenBox( vec3 p, vec3 a, vec3 b, float k ) { vec2 d = max( a.xz - p.xz, p.xz - b.xz ); float o = max( d.x, d.y ) + max( 0.0, p.y ) * 0.5; return 1.0 - k * smoothstep( 0.75, - 0.55, o ); }
float wOpen() { vec3 p = ( wToRig * vec4( vS, 1.0 ) ).xyz; float o = 1.0; if ( abs( p.x ) < 9.0 && abs( p.z ) < 4.0 ) o = wOpenBox( p, vec3( - 1.3, 0.0, - 1.05 ), vec3( 5.4, 0.0, 1.05 ), 0.80 );
  if ( wCamp > 0.5 ) { p = ( wToCamp * vec4( vS, 1.0 ) ).xyz; if ( abs( p.x ) < 9.0 && abs( p.z ) < 4.0 ) o *= wOpenBox( p, vec3( - 2.1, 0.0, - 1.1 ), vec3( 1.4, 0.0, 1.1 ), 0.62 ); } return o; }
/** inside the truck's cab or the camper: nothing that grows or blows outside is drawn there (owner, 2026-12-31: trees came into the cabin) */
bool wAboard() {
  if ( dot( vS, vS ) > 900.0 && dot( vW, vW ) > 900.0 ) return false; vec3 p = ( wToRig * vec4( vS, 1.0 ) ).xyz; if ( abs( p.z ) < 0.93 && p.y > 0.60 && p.y < 2.03 && p.x > 1.47 && p.x < 3.86 - 1.46 * max( 0.0, p.y - 1.50 ) && abs( p.z ) < 0.93 - 0.42 * max( 0.0, p.y - 1.45 ) ) return true;
  p = ( wToCamp * vec4( vS, 1.0 ) ).xyz; return abs( p.z ) < 1.16 && p.y > 1.15 && p.y < 3.38 && ( p.x > - 2.02 && p.x < 1.33 || p.y > 2.30 && p.x > 0.0 && p.x < 3.45 - 0.55 * abs( p.y - 2.85 ) );
}
/** seen from outside: boughs between the eye and the rig let it show through. A felled tree across the camera filled the whole picture with its crown (2026-12-31) */
float wThrough() {
  if ( wSee.w < 0.5 ) return 1.0; float q = dot( vW, wSee.xyz ) / dot( wSee.xyz, wSee.xyz ); if ( q > 0.94 ) return 1.0; q = max( q, 0.0 ); float r = 2.6 + 1.2 * q; return smoothstep( 0.5 * r, r, length( vW - wSee.xyz * q ) );
}
/** how much of it is left where the bough is h dense (0…1): it thins out from its edges inward. Faded by the chip's own dots it looked like a screen door */
float wThin( float through, float h ) { return clamp( ( h - ( 1.0 - through ) * 1.1 ) * 10.0 + 1.0, 0.0, 1.0 ); }
/** boughs give way to the rig: a place in the shape (screen's side) that is inside its outline goes to the nearest side of it */
/** the lamps of the rig on what is round about (beams.js). soft: leaves, needles and dust, which are lit from wherever the lamp stands. Rough ground sends light back to where it came from: seen from beside the
 *  lamp a gravel road stays bright far out, though the beam only skims it (Oren and Nayar) */
vec3 wLamps( vec3 n, float soft ) {
  vec3 e = vec3( 0.0 );
  for ( int i = 0; i < wLampN; i ++ ) {
    vec3 l = wLampP[ i ] - vW; vec4 k = wLampK[ i ]; float d2 = dot( l, l ); if ( d2 > k.w * k.w ) continue; l *= inversesqrt( d2 ); float c = - dot( l, wLampD[ i ] ), f;
    if ( k.x < 0.5 ) f = smoothstep( k.y, k.z, c );
    else {
      if ( c < 0.12 ) continue; float side = - dot( l, wLampR[ i ] ) / c, up = - dot( l, cross( wLampR[ i ], wLampD[ i ] ) ) / c, a = up / 0.055, w = side * side;
      if ( k.x < 1.5 ) f = ( 0.70 * exp( - w * 9.0 ) + 0.30 * exp( - w * 1.1 ) ) / ( 1.0 + a * a ) * ( 1.0 - 0.988 * smoothstep( - 0.004, 0.010, up - 0.012 * smoothstep( 0.0, 0.10, side ) ) );
      else if ( k.x < 2.5 ) f = exp( - w * 26.0 - up * up * 110.0 );
      else { a = up / 0.16; f = exp( - w * 0.9 ) / ( 1.0 + a * a ) * ( 1.0 - smoothstep( - 0.02, 0.01, up ) ); }
    }
    float m = dot( n, l ), t = mix( max( 0.0, m ) + 0.25 * ( 1.0 - max( 0.0, m ) ) * smoothstep( - 0.04, 0.03, m ), 0.55, soft ), q = d2 / ( k.w * k.w ); e += wLampC[ i ] * ( f * t * ( 1.0 - q * q ) / ( d2 + 0.3 ) );
  }
  return e;
}
vec3 wLit( vec3 albedo, vec3 n, float sunny, float open, float wrap ) {
  float d = max( 0.0, ( dot( n, wSun ) + wrap ) / ( 1.0 + wrap ) ); return albedo * ( wSunC * d * sunny + ( mix( wGround, wSky, 0.5 + 0.5 * n.y ) ) * open + wLamps( n, min( 1.0, wrap * 2.5 ) ) );
}
vec3 wAir( vec3 c ) { float d = length( vW - wEye * 0.0 ), k = 1.0 - exp( - d * wHazeK ); vec3 v = vW / max( d, 1e-3 ); float s = max( 0.0, dot( v, wSun ) ); return ( mix( c, wHaze * ( 1.0 + 0.9 * s * s * s * s ), k ) ) * wOut; }
`;
/** vertex side: w = place in the world from the eye, s = place where the rig stands still */
export const PLACE = 'varying vec3 vW; varying vec3 vS; uniform vec3 wEye;';
export const lit = (uniforms, more) => new THREE.ShaderMaterial({ uniforms: { ...light, ...uniforms }, glslVersion: THREE.GLSL3, toneMapped: false, ...more, fragmentShader: `layout(location = 0) out highp vec4 outC;\n${more.fragmentShader}` });
