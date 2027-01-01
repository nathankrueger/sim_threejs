// Soft shadow in corners and under things (after three's GTAO), without its grain and bands and for a fraction of the work: from close up it was a third of the whole picture's time.
//   · Which way the surface faces is worked out once per pixel from the depth picture and kept, with its distance, in a picture of its own (three did it again for each of the 12
//     neighbours it smooths over).
//   · Positions come from the four numbers of the lens that matter instead of whole matrices: two for its width and height, two for how far it looks past the middle. That is nought but for the tiles of the sharp
//     still picture (sharp.js); left out, each of its quarters had another shadow (owner, 774).
//   · The search looks at the depth at 24 places for every pixel, spread over up to 800 pixels when something is near: hardly one of them was in the chip's fast memory. Places
//     further away than NEAR pixels are read from small copies of the depth picture (half, quarter, eighth, sixteenth size, all in one picture, `far`). A pixel of a copy
//     is one real pixel's depth, no average, and counts at that pixel's own place: a point of the surface like any other, only moved by at most a twelfth of its distance.
//   · The 25 pixels of a square of 5 × 5 look along 25 directions and at 25 distances, and the smoothing takes the mean over exactly such a square: every direction and distance
//     counts once, so no grain is left, nor the bands and stains of a search in which all pixels look at the same four distances. scripts/aocheck.mjs measures grain and time.
//   · The last step also does what used to be a pass of its own: no NaN or infinite pixels, and the white balance.
import * as THREE from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { GTAOShader } from 'three/addons/shaders/GTAOShader.js';

/** three's own check: a bit-level test the driver cannot optimise away. NaN → 0, infinite → 30000 */
export const CLEAN = `float fixv(float x) { uint b = floatBitsToUint(x);
	if ((b & 0x7f800000u) == 0x7f800000u) return ((b & 0x007fffffu) != 0u || (b & 0x80000000u) != 0u) ? 0.0 : 3.0e4;
	return clamp(x, 0.0, 3.0e4); }
vec3 develop(vec3 c, vec4 wb) { c *= wb.rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return c * (1.0 + wb.w / (l + wb.w + 1.0e-7)); }`;      // white balance, and up to twice the light in the shadows

const NEAR = 6, LEVELS = 4;      // a place 2^k · NEAR pixels away is read from copy k
const VIEW = `uniform mat4 cameraProjectionMatrixInverse; uniform vec2 resolution;
vec3 viewAt( vec2 uv, float depth ) { vec3 n = vec3( uv, depth ) * 2.0 - 1.0; float w = cameraProjectionMatrixInverse[ 2 ][ 3 ] * n.z + cameraProjectionMatrixInverse[ 3 ][ 3 ]; return vec3( cameraProjectionMatrixInverse[ 0 ][ 0 ] * n.x + cameraProjectionMatrixInverse[ 3 ][ 0 ], cameraProjectionMatrixInverse[ 1 ][ 1 ] * n.y + cameraProjectionMatrixInverse[ 3 ][ 1 ], -1.0 ) / w; }`;
/** xyz: which way the surface faces (from the steps to its neighbours, on each axis the smoother side), w: how far in front of the eye; 0: nothing there; less than 0: as far, and an edge runs here: from one
 *  of the four pixels around to another it is more than 1.2 % further (one over the distance grows evenly with the depth) */
const FACING = `uniform highp sampler2D tDepth; ${VIEW}
float at( ivec2 p ) { return texelFetch( tDepth, p, 0 ).r; }
void main() {
	ivec2 p = ivec2( gl_FragCoord.xy ); float c = at( p ); if ( c >= 1.0 ) { gl_FragColor = vec4( 0.0 ); return; }
	float l = at( p - ivec2( 1, 0 ) ), r = at( p + ivec2( 1, 0 ) ), b = at( p - ivec2( 0, 1 ) ), t = at( p + ivec2( 0, 1 ) );
	float dl = abs( ( 2.0 * l - at( p - ivec2( 2, 0 ) ) ) - c ), dr = abs( ( 2.0 * r - at( p + ivec2( 2, 0 ) ) ) - c ), db = abs( ( 2.0 * b - at( p - ivec2( 0, 2 ) ) ) - c ), dt = abs( ( 2.0 * t - at( p + ivec2( 0, 2 ) ) ) - c );
	vec2 uv = gl_FragCoord.xy / resolution, e = 1.0 / resolution; vec3 o = viewAt( uv, c );
	vec3 x = dl < dr ? o - viewAt( uv - vec2( e.x, 0.0 ), l ) : viewAt( uv + vec2( e.x, 0.0 ), r ) - o, y = db < dt ? o - viewAt( uv - vec2( 0.0, e.y ), b ) : viewAt( uv + vec2( 0.0, e.y ), t ) - o, n = cross( x, y );
	vec4 q = vec4( l, r, b, t ) * 2.0 - 1.0; float m = cameraProjectionMatrixInverse[ 2 ][ 3 ], k = cameraProjectionMatrixInverse[ 3 ][ 3 ], hi = m * max( max( q.x, q.y ), max( q.z, q.w ) ) + k, lo = m * min( min( q.x, q.y ), min( q.z, q.w ) ) + k, own = m * ( 2.0 * c - 1.0 ) + k;
	gl_FragColor = vec4( n / max( length( n ), 1.0e-30 ), max( max( hi, lo ), own ) - min( min( hi, lo ), own ) > 0.012 * max( max( hi, lo ), own ) ? o.z : - o.z );
}`;
/** the small copies in one picture, the half size on the left, the others above each other beside it: each pixel one depth from the middle of the 2, 4, 8 or 16 pixels it stands for */
const SMALL = `uniform highp sampler2D tDepth; uniform vec2 resolution;
void main() { ivec2 p = ivec2( gl_FragCoord.xy ), s = ivec2( resolution ); int k = 1; if ( p.x >= s.x >> 1 ) { p.x -= s.x >> 1; for ( k = 2; k < ${LEVELS} && p.y >= s.y >> k; k ++ ) p.y -= s.y >> k; }
	gl_FragColor = vec4( texelFetch( tDepth, min( ( p << k ) + ( 1 << ( k - 1 ) ), s - 1 ), 0 ).r ); }`;
const SEARCH = `uniform highp sampler2D tDepth, tNormal, tFar; uniform sampler2D tNoise; uniform mat4 cameraProjectionMatrix; uniform float radius, distanceExponent, distanceFallOff, thickness; ${VIEW}
#define PI 3.141592653589793
vec3 seen( vec3 s ) { // the surface behind this point, as the eye sees it
	vec2 uv = ( vec2( cameraProjectionMatrix[ 0 ][ 0 ], cameraProjectionMatrix[ 1 ][ 1 ] ) * s.xy / - s.z - cameraProjectionMatrix[ 2 ].xy ) * 0.5 + 0.5, p = uv * resolution, d = abs( p - gl_FragCoord.xy ); float far = max( d.x, d.y );
	#ifdef FAR
	if ( far >= ${(2 * NEAR).toFixed(1)} ) {
		int k = clamp( int( log2( far * ${(1 / NEAR).toFixed(6)} ) ), 1, ${LEVELS} ); ivec2 size = ivec2( resolution ), q = clamp( ivec2( floor( p ) ) >> k, ivec2( 0 ), ( size >> k ) - 1 ), o = ivec2( 0 ); if ( k > 1 ) { o.x = size.x >> 1; for ( int i = 2; i < k; i ++ ) o.y += size.y >> i; }
		vec2 to = ( vec2( min( ( q << k ) + ( 1 << ( k - 1 ) ), size - 1 ) ) + 0.5 ) / resolution; return viewAt( to + uv - clamp( uv, 0.0, 1.0 ), texelFetch( tFar, q + o, 0 ).r );
	}
	#endif
	return viewAt( uv, textureLod( tDepth, uv, 0.0 ).r );
}
void main() {
	vec4 f = texelFetch( tNormal, ivec2( gl_FragCoord.xy ), 0 ); if ( f.w == 0.0 ) { gl_FragColor = vec4( 1.0 ); return; }
	vec2 uv = gl_FragCoord.xy / resolution; vec3 o = viewAt( uv, texelFetch( tDepth, ivec2( gl_FragCoord.xy ), 0 ).r ), v = normalize( - o ), n = normalize( f.xyz );
	vec4 noise = texelFetch( tNoise, ivec2( gl_FragCoord.xy ) % textureSize( tNoise, 0 ), 0 ); vec2 turn = normalize( noise.xy * 2.0 - 1.0 ); float ao = 0.0;
	ivec2 t5 = ivec2( gl_FragCoord.xy ) % 5; float early = ( float( ( t5.x + 2 * t5.y ) % 5 * 5 + ( 2 * t5.x + t5.y ) % 5 ) + 0.5 ) / 25.0 + 0.5;      // and each of the 25 looks at other distances: all at the same four left bands
	const int DIRECTIONS = SAMPLES < 30 ? 3 : 5, STEPS = ( SAMPLES + DIRECTIONS - 1 ) / DIRECTIONS;
	for ( int i = 0; i < DIRECTIONS; i ++ ) {
		float a = float( i ) / float( DIRECTIONS ) * PI; vec2 c = vec2( cos( a ), sin( a ) ); vec3 dir = vec3( turn * c.x + vec2( - turn.y, turn.x ) * c.y, 0.0 );
		vec3 side = normalize( cross( dir, v ) ), along = cross( side, v ), m = normalize( n - side * dot( n, side ) ), edge = cross( m, side ); vec2 h = vec2( dot( v, edge ), - dot( v, edge ) );      // how high the horizon stands on either side
		for ( int j = 0; j < STEPS; j ++ ) { // the further away, the less a point raises the horizon
			float k = mix( 1.0, 2.0 / float( j + 2 ), distanceFallOff ); vec3 step = dir * radius * pow( ( float( j ) + early ) / float( STEPS ), distanceExponent ), d = seen( o + step ) - o; if ( abs( d.z ) < thickness ) h.x += k * max( dot( v, normalize( d ) ) - h.x, 0.0 );
			d = seen( o - step ) - o; if ( abs( d.z ) < thickness ) h.y += k * max( dot( v, normalize( d ) ) - h.y, 0.0 );
		}
		h = clamp( h, -1.0, 1.0 ); vec2 s = sqrt( max( 1.0 - h * h, 0.0 ) );      // clamped: rounding takes a horizon just above 1, and the root of what is left is no number
		ao += dot( m, along ) * 0.5 * ( acos( h.y ) - acos( h.x ) + s.x * h.x - s.y * h.y ) + dot( m, v ) * 0.5 * ( 2.0 - h.x * h.x - h.y * h.y );
	}
	gl_FragColor = vec4( clamp( ao / float( DIRECTIONS ), 0.0, 1.0 ) );
}`;
/** The search looks along one of 25 directions, laid out in squares of 5 × 5 pixels (three's noise picture). So the mean over the 5 × 5 pixels around holds every direction exactly
 *  once, wherever it is taken, and no grain is left; first along the rows, then along the columns, of neighbours that lie on the same surface. (Three's twelve neighbours at random
 *  left a grain in every shadow.) */
const SMOOTH = `uniform highp sampler2D tNormal; uniform sampler2D tDiffuse; uniform mat4 cameraProjectionMatrixInverse; uniform vec2 resolution; uniform ivec2 way; uniform float depthPhi;
vec3 place( ivec2 p, float z ) { return vec3( ( ( ( vec2( p ) + 0.5 ) / resolution * 2.0 - 1.0 ) * vec2( cameraProjectionMatrixInverse[ 0 ][ 0 ], cameraProjectionMatrixInverse[ 1 ][ 1 ] ) + cameraProjectionMatrixInverse[ 3 ].xy ) * z, - z ); }
void main() {
	ivec2 p = ivec2( gl_FragCoord.xy ), size = ivec2( resolution ) - 1; vec4 f = texelFetch( tNormal, p, 0 ); if ( f.w == 0.0 ) { gl_FragColor = vec4( 1.0 ); return; }
	vec3 n = normalize( f.xyz ), o = place( p, abs( f.w ) ); float sum = texelFetch( tDiffuse, p, 0 ).r, all = 1.0;
	for ( int i = -2; i <= 2; i ++ ) { if ( i == 0 ) continue; ivec2 q = clamp( p + i * way, ivec2( 0 ), size ); vec4 g = texelFetch( tNormal, q, 0 ); if ( g.w == 0.0 ) continue;
		float same = max( dot( n, g.xyz ), 0.0 ), w = max( 1.0 - abs( dot( o - place( q, abs( g.w ) ), n ) ) * depthPhi, 0.0 ) * same * same * same; sum += w * texelFetch( tDiffuse, q, 0 ).r; all += w; }
	#ifdef FAR
	if ( f.w < 0.0 && way.y == 1 ) sum = - sum;      // an edge: told to the last step by the sign, so that it need not look for it
	#endif
	gl_FragColor = vec4( sum / all );
}`;

/** For a tile of the sharp still picture (sharp.js): its shadow is read from that of the usual picture, which shows the whole view. A tile knows only what stands in itself, and close to things the shadow of a
 *  corner reaches over half the screen: worked out anew, each quarter came out a little lighter or darker than the next (owner, 774, 782: beside a pillow, in the fridge). Of the four pixels around the place
 *  only those count that lie on the same surface: as far away, facing the same way. */
const TAKE = `varying vec2 vUv; uniform highp sampler2D tNormal, tBase; uniform sampler2D tDiffuse; uniform vec4 place;
void main() {
	vec4 f = texelFetch( tNormal, ivec2( gl_FragCoord.xy ), 0 ); if ( f.w == 0.0 ) { gl_FragColor = vec4( 1.0 ); return; }
	ivec2 size = textureSize( tBase, 0 ); vec2 at = ( vUv * place.xy + place.zw ) * vec2( size ) - 0.5, k = fract( at ); ivec2 i = ivec2( floor( at ) ); vec3 n = normalize( f.xyz ); float z = abs( f.w ), sum = 0.0, all = 0.0, near = 1.0e9, best = 1.0;
	for ( int j = 0; j < 4; j ++ ) { ivec2 o = ivec2( j & 1, j >> 1 ), q = clamp( i + o, ivec2( 0 ), size - 1 ); vec4 g = texelFetch( tBase, q, 0 ); if ( g.w == 0.0 ) continue; float a = abs( texelFetch( tDiffuse, q, 0 ).r ), off = abs( abs( g.w ) - z ) / z, same = max( dot( n, normalize( g.xyz ) ), 0.0 );
		if ( off < near ) { near = off; best = a; } float w = ( o.x == 1 ? k.x : 1.0 - k.x ) * ( o.y == 1 ? k.y : 1.0 - k.y ) * max( 1.0 - off * 60.0, 0.0 ) * same * same; sum += w * a; all += w; }
	float ao = all > 0.02 ? sum / all : best;
	#ifdef FAR
	if ( f.w < 0.0 ) ao = - ao;
	#endif
	gl_FragColor = vec4( ao );
}`;

/** Shadow times picture. Along the edge of a thing a pixel's colour is a mixture of what stands in front and what lies behind, but its depth, and with it its shadow, belongs to only one of the two: before a
 *  wall in shadow every black edge (TV, closet) got a row of bright dashes. There the two shadows are mixed in the same parts as the two colours; what both look like is read from the four pixels around. */
const APPLY = `varying vec2 vUv; uniform sampler2D tDiffuse, tAO; uniform highp sampler2D tNormal; uniform float intensity; uniform vec4 wb;
${CLEAN}
vec3 seenAt( ivec2 p ) { vec3 c = texelFetch( tDiffuse, p, 0 ).rgb; return vec3( fixv( c.r ), fixv( c.g ), fixv( c.b ) ); }
void main() {
	ivec2 p = ivec2( gl_FragCoord.xy ), size = textureSize( tNormal, 0 ) - 1; vec3 c = seenAt( p ); float ao = 1.0;
	float away0 = abs( texelFetch( tNormal, p, 0 ).w );      // on the road the picture reaches to the mountains: past a hundred metres depth is too coarse for this, and dark specks swam over them (owner, 2026-12-31)
	if ( intensity > 0.0 && away0 < 110.0 ) {
		ao = texelFetch( tAO, p, 0 ).r;
		if ( ao < 0.0 ) { // an edge
			ao = - ao; float z = - texelFetch( tNormal, p, 0 ).w;
			ivec2 q[ 4 ] = ivec2[ 4 ]( ivec2( min( p.x + 1, size.x ), p.y ), ivec2( max( p.x - 1, 0 ), p.y ), ivec2( p.x, min( p.y + 1, size.y ) ), ivec2( p.x, max( p.y - 1, 0 ) ) );
			vec4 far = abs( vec4( texelFetch( tNormal, q[ 0 ], 0 ).w, texelFetch( tNormal, q[ 1 ], 0 ).w, texelFetch( tNormal, q[ 2 ], 0 ).w, texelFetch( tNormal, q[ 3 ], 0 ).w ) ); far = mix( far, vec4( 2.0 * z ), equal( far, vec4( 0.0 ) ) );      // the sky is far away
			float lo = min( z, min( min( far.x, far.y ), min( far.z, far.w ) ) ), hi = max( z, max( max( far.x, far.y ), max( far.z, far.w ) ) );
			float mid = 0.5 * ( lo + hi ), n = 0.0, away = - 1.0, back = 0.0; vec3 B = vec3( 0.0 ), F = vec3( 0.0 ), k[ 4 ];
			if ( z <= mid ) { // only where the depth is that of the front and the front is darker than the back: that draws the dashes. Beside something white every other mixture is smooth as it is, and dots appeared along the ladder
				for ( int i = 0; i < 4; i ++ ) { k[ i ] = seenAt( q[ i ] ); if ( far[ i ] > mid ) { B += k[ i ]; back += abs( texelFetch( tAO, q[ i ], 0 ).r ); n += 1.0; } }
				if ( n > 0.0 ) { B /= n; for ( int i = 0; i < 4; i ++ ) if ( far[ i ] <= mid ) { vec3 d = k[ i ] - B; float e = dot( d, d ); if ( e > away ) { away = e; F = k[ i ]; } }      // of what stands in front, the pixel least like the back: the others may be mixtures themselves
					float r = away >= 0.0 ? dot( c - F, B - F ) / max( away, 1.0e-9 ) : dot( c, B ) / max( dot( B, B ), 1.0e-9 );      // (a wire has no pixel of its own colour beside it: away < 0, F = 0)
					if ( dot( B - F, vec3( 1.0 ) ) > 0.0 ) ao = mix( ao, min( ao, back / n ), clamp( r, 0.0, 1.0 ) ); }
			}
		}
	}
	if ( away0 > 60.0 ) ao = mix( abs( ao ), 1.0, smoothstep( 60.0, 110.0, away0 ) );
	gl_FragColor = vec4( develop( c, wb ) * mix( 1.0, ao, intensity ), 1.0 );
}`;

export class AmbientPass extends GTAOPass {
  constructor(scene, camera, w, h, { depthTexture, whiteBalance, canFloat = false }) {
    super(scene, camera, w, h, { depthTexture });
    const near = { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, quad = { depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: GTAOShader.vertexShader }, g = this.gtaoMaterial, p = this.pdMaterial;
    this.normalTarget = new THREE.WebGLRenderTarget(w, h, { ...near, type: THREE.HalfFloatType });
    if (canFloat) for (const k of ['gtaoRenderTarget', 'pdRenderTarget']) { this[k].dispose(); this[k] = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, format: THREE.RedFormat, depthBuffer: false }); }      // one number a pixel, not four
    this.far = canFloat ? new THREE.WebGLRenderTarget(1, 1, { ...near, type: THREE.FloatType, format: THREE.RedFormat }) : null;
    const size = g.uniforms.resolution, inv = g.uniforms.cameraProjectionMatrixInverse;
    this.normalMat = new THREE.ShaderMaterial({ ...quad, name: 'aoFacing', uniforms: { tDepth: { value: depthTexture }, cameraProjectionMatrixInverse: inv, resolution: size }, fragmentShader: FACING });
    this.smallMat = new THREE.ShaderMaterial({ ...quad, name: 'aoSmall', uniforms: { tDepth: { value: depthTexture }, resolution: size }, fragmentShader: SMALL });
    Object.assign(g, { name: 'aoSearch', fragmentShader: SEARCH, blending: THREE.NoBlending, depthTest: false, depthWrite: false, needsUpdate: true }); if (canFloat) g.defines.FAR = p.defines.FAR = 1; g.uniforms.tNormal.value = this.normalTarget.texture; g.uniforms.tFar = { value: this.far?.texture || null };
    Object.assign(p, { name: 'aoSmooth', fragmentShader: SMOOTH, blending: THREE.NoBlending, depthTest: false, depthWrite: false, needsUpdate: true }); p.uniforms.tNormal.value = this.normalTarget.texture; p.uniforms.way = { value: new THREE.Vector2() }; p.uniforms.depthPhi = { value: 20 };      // 5 cm off the surface: not the same one
    this.rows = this.gtaoRenderTarget.clone(); this.tile = null; this.base = null;      // tile: which way a tile's surfaces face; base: the lens and place the shadow at hand was worked out for
    this.takeMat = new THREE.ShaderMaterial({ ...quad, name: 'aoTake', uniforms: { tNormal: { value: null }, tBase: { value: this.normalTarget.texture }, tDiffuse: { value: this.pdRenderTarget.texture }, place: { value: new THREE.Vector4() } }, defines: canFloat ? { FAR: 1 } : {}, fragmentShader: TAKE });
    this.lastMat = new THREE.ShaderMaterial({ ...quad, name: 'aoApply', uniforms: { tDiffuse: { value: null }, tAO: { value: this.pdRenderTarget.texture }, tNormal: { value: this.normalTarget.texture }, intensity: { value: 1 }, wb: { value: whiteBalance } },
      fragmentShader: APPLY });
    this.lastMat.uniforms.wb.value = whiteBalance; this.lastMat.uniforms.tAO.value = this.pdRenderTarget.texture; this.lastMat.uniforms.tNormal.value = this.normalTarget.texture; this.setSize(w, h);
  }
  /** the depth of the picture that is being worked on (it changes between two buffers) */
  set depth(t) { this.depthTexture = this.gtaoMaterial.uniforms.tDepth.value = this.normalMat.uniforms.tDepth.value = this.smallMat.uniforms.tDepth.value = t; }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.gtaoMaterial.uniforms, c = this.camera; u.cameraProjectionMatrix.value.copy(c.projectionMatrix); u.cameraProjectionMatrixInverse.value.copy(c.projectionMatrixInverse); this.pdMaterial.uniforms.cameraProjectionMatrixInverse.value.copy(c.projectionMatrixInverse);
    const L = this.lastMat.uniforms; L.tAO.value = this.pdRenderTarget.texture; L.tNormal.value = this.normalTarget.texture;
    if (!this.off && c.view?.enabled && this.fits(c)) {
      const b = this.base.lens, e = c.projectionMatrix.elements, N = this.normalTarget; this.tile ||= new THREE.WebGLRenderTarget(N.width, N.height, { depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.HalfFloatType });
      const sx = b[0] / e[0], sy = b[1] / e[5]; this.takeMat.uniforms.place.value.set(sx, sy, ((e[8] - 1) * sx - b[2] + 1) / 2, ((e[9] - 1) * sy - b[3] + 1) / 2);      // a place in the tile → the same line of sight in the usual picture
      this._renderPass(renderer, this.normalMat, this.tile); this.takeMat.uniforms.tNormal.value = this.tile.texture; this._renderPass(renderer, this.takeMat, this.gtaoRenderTarget); L.tAO.value = this.gtaoRenderTarget.texture; L.tNormal.value = this.tile.texture;
    } else if (!this.off) {                                                 // governor.js: a slow chip goes without; the last step (light of the room, faulty pixels) stays
      if (this.far) this._renderPass(renderer, this.smallMat, this.far);
      this._renderPass(renderer, this.normalMat, this.normalTarget);
      this._renderPass(renderer, this.gtaoMaterial, this.gtaoRenderTarget);
      const p = this.pdMaterial.uniforms; p.tDiffuse.value = this.gtaoRenderTarget.texture; p.way.value.set(1, 0); this._renderPass(renderer, this.pdMaterial, this.rows); p.tDiffuse.value = this.rows.texture; p.way.value.set(0, 1); this._renderPass(renderer, this.pdMaterial, this.pdRenderTarget);
      const e = c.projectionMatrix.elements; this.base = c.view?.enabled ? null : { lens: [e[0], e[5], e[8], e[9]], at: c.matrixWorld.toArray() };
    }
    this.lastMat.uniforms.tDiffuse.value = readBuffer.texture; this.lastMat.uniforms.intensity.value = this.off ? 0 : this.blendIntensity;
    this._renderPass(renderer, this.lastMat, this.renderToScreen ? null : writeBuffer);
  }
  /** is there a shadow of the whole view for this camera's place? (sharp.js asks before it draws a tile) */
  fits(c) { return !!this.base && c.matrixWorld.elements.every((v, i) => Math.abs(v - this.base.at[i]) < 1e-6); }
  setSize(w, h) { super.setSize(w, h); this.base = null; this.tile?.setSize(w, h); this.normalTarget?.setSize(w, h); this.rows?.setSize(w, h); this.far?.setSize(Math.max(1, (w >> 1) + (w >> 2)), Math.max(1, h >> 1)); }
  dispose() { super.dispose(); for (const k of ['normalTarget', 'rows', 'far', 'tile', 'smallMat', 'normalMat', 'takeMat', 'lastMat']) this[k]?.dispose(); }
}
