// The small specialities of single materials: lap sealant, gauze, insect screen, brightwork, the underbody's light, car paint, window glass. Each used to be a shader of its own, half
// a second of compiling for three lines that differ. They stand together in one text now, and a number says which of them a material has. Those with a coat of gloss (paint, glass) and
// those without are two kinds anyway, so each kind only carries its own.
import * as THREE from 'three';

export const SEALANT = 1, GAUZE = 2, SCREEN = 3, SILVER = 4, UNDER = 5, PAINT = 6, GLASS = 7, LENS = 8;      // PAINT and GLASS have a coat of gloss, the others none

/** `a`: up to three values of its own (SCREEN: pitch, share of the thread; SILVER: contrast - 1, gain, bowl; PAINT: gain of the coat, how much blue
 * is taken out of the sky in it; GLASS: gain, how much of the tint counts for someone looking out;
 * LENS: brightest sun and surroundings it mirrors) */
export function trick(m, n, a = [0, 0, 0]) {
  const A = new THREE.Vector3(...a, ...[0, 0, 0].slice(a.length)); m.userData.look = `trick ${n} ${a}`;                    // batch.js: only parts with the same values may share a batch
  m.onBeforeCompile = function (sh) {
    sh.uniforms.trick = { value: n }; sh.uniforms.trickA = { value: A };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float trick;\nvarying vec3 vTrick;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTrick = position;');
    const lit = this?.userData?.lzPatched; let f = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + PARS);
    for (const [k, t] of Object.entries(lit ? { ...PARTS, envmap_physical_pars_fragment: GI } : PARTS)) f = f.replace(`#include <${k}>`, () => t);
    sh.fragmentShader = f;
  };
  m.customProgramCacheKey = () => 'tricks'; return m;
}

const PARS = `uniform float trick;
uniform vec3 trickA;
varying vec3 vTrick;
#ifndef USE_CLEARCOAT
float threads( float x, float w ) {
	float f = max( length( vec2( dFdx( x ), dFdy( x ) ) ) * 1.25, 1e-4 ), a = x - 0.5 * f, b = x + 0.5 * f;
	float s = ( floor( b ) * w + min( fract( b ), w ) - floor( a ) * w - min( fract( a ), w ) ) / f;
	return mix( clamp( s, 0.0, 1.0 ), w, smoothstep( 0.28, 0.65, f ) );
}
#endif
`;

const PARTS = {
  color_fragment: `#include <color_fragment>
#ifndef USE_CLEARCOAT
if ( trick < 1.5 ) { // dust stains on the sealant
	vec2 q = vTrick.xz + 0.02 * sin( vTrick.zx * vec2( 31.0, 27.0 ) + 1.0 ) + 0.006 * sin( vTrick.zx * vec2( 173.0, 149.0 ) );
	float v = sin( q.x * 37.0 + 1.3 ) * sin( q.y * 43.0 ) * 0.09 + sin( q.x * 118.0 + q.y * 31.0 ) * sin( q.y * 97.0 - q.x * 22.0 ) * 0.07; diffuseColor.rgb *= 0.92 + v;
} else if ( trick > 2.5 && trick < 3.5 ) { // woven threads, as the share of the pixel they cover
	vec2 q = vTrick.xz / trickA.x; diffuseColor.a *= 1.0 - ( 1.0 - threads( q.x, trickA.y ) ) * ( 1.0 - threads( q.y, trickA.y ) );
}
#endif`,
  lights_physical_fragment: `#include <lights_physical_fragment>
#ifdef USE_CLEARCOAT
// where a bent sheet or pane turns away, one pixel mirrors several degrees of the forest: it takes the picture blurred by just as much. Looked up sharp, roof edge, fenders and the
// windshield's far edge broke up into fine streaks that flickered (three adds the bend to the roughness; the width of the mirrored patch goes with its square)
material.clearcoatRoughness = min( pow( pow4( max( clearcoatRoughness, 0.045 ) ) + 0.6 * geometryRoughness * geometryRoughness, 0.25 ), 1.0 );
#endif`,
  normal_fragment_maps: `#include <normal_fragment_maps>
#ifndef USE_CLEARCOAT
if ( trick > 1.5 && trick < 2.5 ) normal = normalize( normalize( vViewPosition ) + 0.25 * normal );      // gauze: threads are round, one sees the side of them that faces the eye
#endif`,
  lights_fragment_end: `
#if defined( RE_IndirectSpecular )
#ifdef USE_CLEARCOAT
float gz = 1.0 - saturate( dot( geometryClearcoatNormal, geometryViewDir ) ); gz *= gz;
if ( trick < 6.5 ) { vec3 pr = clearcoatRadiance * trickA.x; pr = mix( pr, vec3( dot( pr, vec3( 0.2126, 0.7152, 0.0722 ) ) ), trickA.y * smoothstep( 1.0, 1.6, pr.b / max( pr.g, 1e-4 ) ) ); clearcoatRadiance = pr / ( 1.0 + dot( pr, vec3( 0.333 ) ) * ( 0.06 + 0.9 * gz * gz ) ); }   // glassy top coat: sky and trunks read on the doors. At a glancing angle bright gaps between the trees are held back: on edges thinner than a pixel they came out as rows of white dots
#else
if ( trick > 3.5 && trick < 4.5 ) { // brightwork
	if ( trickA.z > 0.0 ) radiance = mix( radiance, getIBLRadiance( geometryViewDir, geometryViewDir, 0.75 ), trickA.z );
	float sl = dot( radiance, vec3( 0.2126, 0.7152, 0.0722 ) ); vec3 sn = mix( vec3( sl ) * vec3( 0.985, 1.0, 1.03 ), radiance, 0.12 );
	float sk = max( sl, 1e-4 ) / 0.35; sn *= pow( sk, trickA.x ) * trickA.y; radiance = sn / ( 1.0 + dot( sn, vec3( 0.333 ) ) * 0.52 );   // soft shoulder: sky gaps stay below bloom
} else if ( trick > 7.5 ) radiance /= 1.0 + dot( radiance, vec3( 0.333 ) ) / trickA.y;      // coloured lens: seen edge-on it mirrors the white sky, but its own colour still shows (5911)
#endif
#endif
#ifdef USE_CLEARCOAT
#ifdef lzOuterFace
bool glassOut = ownRoom > 2.5 && ownRoom < 3.5 ? lzOuterFace : gl_FrontFacing;                // (core/lightzones.js)
#else
bool glassOut = gl_FrontFacing;
#endif
#if defined( RE_IndirectSpecular )
if ( trick > 6.5 ) { vec3 wr = clearcoatRadiance * ( glassOut ? mix( trickA.x, 1.0, gz ) : 0.35 );      // at a glancing angle glass mirrors nearly everything: no more than there is
	 clearcoatRadiance = wr / ( 1.0 + dot( wr, vec3( 0.333 ) ) * 0.06 ); radiance *= glassOut ? 1.0 : 0.3; }
#endif
#endif
#include <lights_fragment_end>
#ifdef USE_CLEARCOAT
reflectedLight.directSpecular = min( reflectedLight.directSpecular, vec3( trick < 6.5 ? 0.9 : 1.2 ) );
clearcoatSpecularDirect = min( clearcoatSpecularDirect, vec3( 1.9 ) );                      // the sun's glint stays under the bloom threshold
#else
if ( trick > 3.5 && trick < 4.5 || trick > 7.5 ) reflectedLight.directSpecular = min( reflectedLight.directSpecular, vec3( trick < 4.5 ? 1.7 : trickA.x ) );
#endif`,
  opaque_fragment: `
#ifdef USE_CLEARCOAT
if ( trick > 6.5 ) { // what you see through glass fades with its tint, the reflection on top does not
	if ( glassOut ) diffuseColor.a = 1.0 - ( 1.0 - diffuseColor.a ) * pow2( 1.0 - 0.96 * gz * gz * ( 1.0 - saturate( dot( geometryClearcoatNormal, geometryViewDir ) ) ) ); else diffuseColor.a *= trickA.y;      // edge-on a pane lets nothing through: both faces mirror it all
	gl_FragColor = vec4( max( outgoingLight - totalDiffuse, 0.0 ) + totalDiffuse * diffuseColor.a, diffuseColor.a );
} else {
#else
if ( trick > 3.5 && trick < 4.5 ) { float pk = max( outgoingLight.r, max( outgoingLight.g, outgoingLight.b ) ); if ( pk > 1.5 ) outgoingLight *= ( 1.5 + ( pk - 1.5 ) / ( 1.0 + ( pk - 1.5 ) / 0.7 ) ) / pk; }   // sky and sun together stay under the bloom threshold (2.4): no white blobs on the wheels
{
#endif
#include <opaque_fragment>
}`,
};

// SILVER: how much of the surroundings a mirror sees is asked a metre out along the mirrored line of sight: right at the bumper the baked light is that of the dark underside, and the
// chrome mirrored nothing but black. UNDER: the light that comes in under the truck from both sides (truck/underbody.js)
const GI = `#ifndef USE_CLEARCOAT
vec3 trickGI( vec3 w, vec3 n, int zone ) {
	if ( trick < 4.5 || trick > 7.5 || zone != 0 ) return giIrradiance( trick > 3.5 && trick < 4.5 && zone == 0 ? w + n * 1.0 : w, n, zone );
	mat3 m = mat3( lzWorldToRig ); vec3 p = ( lzWorldToRig * vec4( w, 1.0 ) ).xyz, nr = m * n, add = vec3( 0.0 );
	for ( int i = 0; i < 2; i ++ ) {
		float s = i == 0 ? 1.0 : - 1.0; vec3 q = vec3( p.x, 0.45, s * 1.50 ), f = vec3( 0.0, - 0.25, s * 0.97 );
		add += giIrradiance( w + ( q - p ) * m, normalize( vec3( 0.0, 0.1, s ) ) * m, 0 ) * exp( - max( 0.0, 1.15 - s * p.z ) / 0.50 ) * ( 0.22 + 0.78 * max( 0.0, dot( nr, f ) ) );
	}
	return add * 2.0;
}
#define giIrradiance( w, n, z ) trickGI( w, n, z )
#endif
#include <envmap_physical_pars_fragment>
#undef giIrradiance`;
