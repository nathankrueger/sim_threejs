// The roads as one sees them: a strip along each, a little higher than the land, that frays out into its verge. Asphalt with the lines a two-lane highway has in Montana (yellow in the middle, broken where one
// may pass, white at the edges); gravel with two worn tracks, a loose ridge between them and coarse stones at the sides.
import * as THREE from 'three';
import { LIGHT_GLSL, PLACE, lit } from './light.js';
import { Roads, VERGE } from './roads.js';

const VERT = `${PLACE}
attribute vec3 turned; attribute vec3 way; varying vec3 vN; varying vec3 vR; varying vec3 vT;      // way: metres to the right, metres along, bend
void main() { vN = normal; vT = turned; vR = way; vec4 s = modelMatrix * vec4( position, 1.0 ); vS = s.xyz; vW = transpose( mat3( modelMatrix ) ) * ( s.xyz - cameraPosition ); gl_Position = projectionMatrix * viewMatrix * s; }`;
const FRAG = (rim) => `${LIGHT_GLSL}
uniform sampler2D dTar, nTar, dGravel, nGravel, dStones, nStones; uniform vec4 kind;      // half width, lane, 1 gravel
varying vec3 vN; varying vec3 vR; varying vec3 vT;
float band( float x, float at, float w ) { float f = fwidth( x ) + 1e-4; return clamp( ( w * 0.5 - abs( x - at ) ) / f + 0.5, 0.0, 1.0 ) * min( 1.0, w / f ); }
vec3 grey( vec3 c, float k ) { return mix( vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), c, k ); }
void main() {
  float x = vR.x, s = vR.y, a = abs( x ), d = length( vW ); vec2 p = vec2( x, s ), q = mat2( 0.8, 0.6, - 0.6, 0.8 ) * p; vec3 n = normalize( vN ), t = normalize( vT ), r = normalize( cross( t, n ) ), c, b;
  float big = texture( dStones, p / 41.0 ).g / 0.16, mid = texture( dStones, q / 11.0 ).g / 0.16, wave = ( texture( dStones, vec2( 0.31, s / 57.0 ) ).g / 0.16 - 1.0 ) * 0.35, edge = kind.x + ( mid - 1.0 ) * 0.7 + wave, soft = ( texture( dStones, p / 1.9 ).g / 0.16 - 1.0 ) * 0.45;
  vec3 crush = grey( mix( texture( dGravel, p / 2.3 ).rgb, texture( dGravel, q / 6.1 + 0.2 ).rgb, 0.35 ), 0.68 ), cb = mix( texture( nGravel, p / 2.3 ).xyz, texture( nGravel, q / 6.1 + 0.2 ).xyz, 0.35 ) * 2.0 - 1.0, loose = grey( texture( dStones, q / 1.7 ).rgb, 0.4 ) * vec3( 1.22, 1.14, 1.0 ), lb = texture( nStones, q / 1.7 ).xyz * 2.0 - 1.0; float alpha;
  if ( kind.z > 0.5 ) {
    // wheels both ways share the middle of a forest road: packed smooth and pale where they roll, loose stones between and beside them
    float lane = kind.x * 0.44 + wave * 0.8, tr = exp( - pow( ( a - lane ) / 0.50, 4.0 ) ), side = smoothstep( kind.x * 0.70, kind.x * 1.02, a + ( mid - 1.0 ) * 0.5 ), ridge = exp( - pow( ( x + wave ) / 0.42, 2.0 ) ) * 0.75, rough = clamp( side + ridge * ( 0.6 + 0.5 * mid ), 0.0, 1.0 );
    crush *= vec3( 0.96, 0.97, 0.90 ); vec3 dust = crush * vec3( 1.26, 1.22, 1.10 ); dust = mix( dust, vec3( 0.318, 0.284, 0.226 ), 0.45 ); c = mix( crush * 0.92, dust, tr ); c = mix( c, loose, rough * 0.72 ); c *= 0.86 + 0.14 * big; float pot = smoothstep( 1.32, 1.55, mid ) * ( 1.0 - side ); c *= 1.0 - 0.28 * pot; b = mix( cb * mix( 1.1, 0.5, tr ), lb * 1.5, rough * 0.8 ); alpha = 1.0 - smoothstep( edge + 0.35, edge + 1.35, a + soft );
  } else {
    vec3 tar = texture( dTar, p / 4.0 ).rgb; vec3 tb = texture( nTar, p / 4.0 ).xyz * 2.0 - 1.0; float worn = exp( - pow( ( abs( a - kind.y * 0.5 ) - 0.92 ) / 0.35, 2.0 ) );
    c = tar * 0.95 * ( 0.90 + 0.10 * big ) * ( 1.0 - 0.13 * worn ); b = tb * 0.7; float wear = smoothstep( 0.35, 1.1, mid + 0.35 ); c = mix( c, vec3( 0.62, 0.62, 0.60 ), band( a, kind.y, 0.11 ) * wear * 0.92 );
    float open = step( abs( vR.z ), 0.0016 ), dash = open > 0.5 ? step( fract( s / 12.2 ), 0.25 ) * band( x, 0.0, 0.11 ) : band( a, 0.10, 0.10 ); c = mix( c, vec3( 0.60, 0.37, 0.045 ), dash * wear * 0.92 );
    float rimd = smoothstep( edge - 0.10, edge + 0.05, a ); c = mix( c, loose, rimd ); b = mix( b, lb * 1.4, rimd ); alpha = 1.0 - smoothstep( edge + 0.6, edge + 1.5, a + soft );
  }
  ${rim ? 'if ( alpha > 0.985 || alpha < 0.01 ) discard;' : 'if ( alpha <= 0.985 ) discard; alpha = 1.0;'} float k = 1.0 - smoothstep( 25.0, 130.0, d ); n = normalize( n + ( r * b.x + t * b.y ) * 0.95 * k );
  float sunny = d < 220.0 ? wSunny( n ) : 1.0; vec3 l = wLit( c, n, sunny, d < 60.0 ? wOpen() : 1.0, 0.0 );
  if ( kind.z < 0.5 ) { vec3 v = - normalize( vW ), h = normalize( v + wSun ); float f = pow( 1.0 - max( 0.0, dot( n, v ) ), 5.0 ); l += ( wSunC * sunny * pow( max( 0.0, dot( n, h ) ), 60.0 ) * 0.35 + mix( wHaze, wSky, 0.3 ) * f * 0.16 ) * 0.6; }
  outC = vec4( wAir( l ), alpha );
}`;
export function roadMeshes(roads, group, tex) {
  const LEN = 60, out = []; for (const r of roads.list) {
    const kind = { value: new THREE.Vector4(r.half, r.lane || r.half, r.surface === 'gravel' ? 1 : 0, 0) }, make = (rim) => lit({ ...tex, kind }, { name: rim ? 'roadRim' : 'road', vertexShader: VERT, fragmentShader: FRAG(rim), transparent: rim, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }), m = make(false), m2 = make(true);      // the road itself, and its frayed rim, which only colours what lies there
    const H = r.half + VERGE, O = [-H, -r.half - 0.6, -r.half, -r.half * 0.5, 0, r.half * 0.5, r.half, r.half + 0.6, H], K = O.length, p = r.p;
    for (let i0 = 0; i0 < r.n - 1; i0 += LEN) {
      const i1 = Math.min(r.n - 1, i0 + LEN), n = i1 - i0 + 1, bx = p[i0 * 5], bz = p[i0 * 5 + 1], by = p[i0 * 5 + 2], P = new Float32Array(n * K * 3), N = new Float32Array(n * K * 3), T = new Float32Array(n * K * 3), S = new Float32Array(n * K * 3), I = [];
      for (let i = i0; i <= i1; i++) {
        const a = Math.max(0, i - 1) * 5, b = Math.min(r.n - 1, i + 1) * 5, dx = p[b] - p[a], dz = p[b + 1] - p[a + 1], dy = p[b + 2] - p[a + 2], l = Math.hypot(dx, dz) || 1, tx = dx / l, tz = dz / l, q = i * 5;
        for (let k = 0; k < K; k++) { const o = O[k], v = ((i - i0) * K + k) * 3, y = p[q + 2] + p[q + 3] * o + Roads.crown(r, o), e = 0.06, side = p[q + 3] + (Roads.crown(r, o + e) - Roads.crown(r, o - e)) / (2 * e), along = dy / l; P[v] = p[q] - tz * o - bx; P[v + 1] = y - by; P[v + 2] = p[q + 1] + tx * o - bz;
          const nx = -(along * tx - side * tz), nz = -(along * tz + side * tx), m2 = 1 / Math.hypot(nx, 1, nz); N[v] = nx * m2; N[v + 1] = m2; N[v + 2] = nz * m2; T[v] = tx; T[v + 1] = along; T[v + 2] = tz; S[v] = o; S[v + 1] = i * 2; S[v + 2] = p[q + 4];
          if (i > i0 && k) { const c = (i - i0) * K + k, d = c - K; I.push(d - 1, d, c - 1, d, c, c - 1); } }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 3)); g.setAttribute('turned', new THREE.BufferAttribute(T, 3)); g.setAttribute('way', new THREE.BufferAttribute(S, 3)); g.setIndex(I); g.computeBoundingSphere();
      for (const w of [m, m2]) { const o = new THREE.Mesh(g, w); o.position.set(bx, by, bz); o.name = 'road'; o.raycast = () => {}; o.renderOrder = w === m2 ? 2 : r.joins === undefined ? 1.6 : 1.5;      // after the land, the highway over the side road. No depth: the corner shadows took the step down to the land under the road's ragged edge for a deep crack, all black specks
      o.userData.noDetailCull = true; group.add(o); out.push(o); }
    }
  }
  return out;
}
