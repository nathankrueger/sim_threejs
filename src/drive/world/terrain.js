// Draws the land (land.js): one mesh a square, all with the same flat grid of corners and their own heights. Its colour from afar is the aerial photo; close by, photographed gravel, grass, needles and rock lie
// over it, which one goes by the photo's own colour and the slope, and each only adds its light and dark to the photo's tone, so that nothing changes colour as one comes nearer.
import * as THREE from 'three';
import { LIGHT_GLSL, PLACE, light, lit } from './light.js';
import { CELL, N1, Q, W } from './land.js';

const SKIRT = [2.5, 7, 30, 110];
let grid = null; const cuts = new Map();
/** corners of every square: column, row; the third number says that it hangs down as a skirt */
function corners() {
  if (grid) return grid; const p = []; for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) p.push(i, 0, j); for (const [side, f] of [[0, (k) => [k, 0]], [1, (k) => [Q, k]], [2, (k) => [Q - k, Q]], [3, (k) => [0, Q - k]]]) for (let k = 0; k <= Q; k++) { const [i, j] = f(k); p.push(i, 1, j); }
  return (grid = new THREE.BufferAttribute(new Float32Array(p), 3));
}
/** triangles without those that a finer square draws (mask: land.holes) */
function triangles(mask) {
  if (cuts.has(mask)) return cuts.get(mask); const I = []; for (let j = 0; j < Q; j++) for (let i = 0; i < Q; i++) { if (mask >> ((j >> 4) * 4 + (i >> 4)) & 1) continue; const a = j * N1 + i, b = a + 1, c = a + N1, d = c + 1; I.push(a, c, b, b, c, d); }
  const edge = [(k) => k, (k) => k * N1 + Q, (k) => Q * N1 + Q - k, (k) => (Q - k) * N1]; for (let s = 0; s < 4; s++) for (let k = 0; k < Q; k++) {
    const [i, j] = [[k, 0], [Q - 1, k], [Q - 1 - k, Q - 1], [0, Q - 1 - k]][s]; if (mask >> ((j >> 4) * 4 + (i >> 4)) & 1) continue;      // no skirt where a finer square has taken over either: its upper rim stood across the road like a wall (owner, 2026-12-31)
    const a = edge[s](k), b = edge[s](k + 1), c = N1 * N1 + s * N1 + k, d = c + 1; I.push(a, b, c, b, d, c); }
  const t = new THREE.BufferAttribute(new Uint16Array(I), 1); cuts.set(mask, t); return t;
}
const VERT = `${PLACE}
attribute float high; attribute vec4 face; uniform vec2 cell; uniform vec4 pic; varying vec2 vP; varying vec2 vPic; varying vec3 vN; varying float vPad;
void main() { vec3 p = vec3( position.x * cell.x, high - position.y * cell.y, position.z * cell.x ); vP = p.xz; vPic = p.xz * pic.x * vec2( 1.0, pic.w ) + pic.yz; vec3 n = vec3( face.x, 0.0, face.y ); n.y = sqrt( max( 0.02, 1.0 - dot( n, n ) ) ); vN = n; vPad = face.z;
  vec4 s = modelMatrix * vec4( p, 1.0 ); vS = s.xyz; vW = transpose( mat3( modelMatrix ) ) * ( s.xyz - cameraPosition ); gl_Position = projectionMatrix * viewMatrix * s; }`;
const FRAG = (lite) => `${LIGHT_GLSL}
uniform sampler2D photo, dGrass, dFloor, dGravel, dRock, dDirt, nGrass, nFloor, nGravel, nRock; uniform float close; varying vec2 vP; varying vec2 vPic; varying vec3 vN; varying float vPad;
const vec3 LUM = vec3( 0.2126, 0.7152, 0.0722 );
vec2 gx, gy;      // how the place on the ground changes from pixel to pixel: worked out once, so that a kind of ground that does not show here need not be read at all
vec3 two( sampler2D t, float s ) { vec3 a = textureGrad( t, vP / s, gx / s, gy / s ).rgb; ${lite ? 'return a;' : 'const mat2 m = mat2( 0.8, 0.6, - 0.6, 0.8 ); float k = s * 3.7; return mix( a, textureGrad( t, m * vP / k + 0.37, m * gx / k, m * gy / k ).rgb, 0.38 );'} }
vec3 bump( sampler2D t, float s ) { return textureGrad( t, vP / s, gx / s, gy / s ).xyz * 2.0 - 1.0; }
void main() {
  vec3 macro = texture( photo, vPic ).rgb; float l = dot( macro, LUM ), d = length( vW ); vec3 n = normalize( vN ); gx = dFdx( vP ); gy = dFdy( vP );
  // from the air there is blue haze over everything, and shadows of trees that stand here as trees of their own: both come out
  float dark = 1.0 - smoothstep( 0.035, 0.115, l ), green = smoothstep( 0.004, 0.045, macro.g - max( macro.r, macro.b ) * 0.97 ); vec3 far = mix( vec3( l ), macro, 1.10 ) * vec3( 1.05, 1.0, 0.84 ) * 0.82; far = mix( far, vec3( 0.040, 0.052, 0.026 ) * ( 0.75 + 5.0 * l ), dark * 0.75 );
  vec3 albedo = far;
  if ( close > 0.5 ) {
    float near = 1.0 - smoothstep( 80.0, 340.0, d ); if ( near > 0.0 ) {
      // how the ground is mixed, in patches of a few metres and of some twenty centimetres, never even
      float m1 = textureGrad( dGrass, vP / 23.0, gx / 23.0, gy / 23.0 ).g / 0.13, m2 = textureGrad( dDirt, vP.yx / 7.3, gx.yx / 7.3, gy.yx / 7.3 ).g / 0.085, m3 = textureGrad( dFloor, vP / 61.0 + 0.4, gx / 61.0, gy / 61.0 ).g / 0.15; float steep = smoothstep( 0.86, 0.70, n.y ), pad = smoothstep( 0.30, 0.62, vPad + ( m2 - 1.0 ) * 0.30 );
      float wF = clamp( dark * 1.15 + ( m3 - 1.0 ) * 0.5, 0.0, 1.0 ), wB = clamp( smoothstep( 0.17, 0.30, l ) * ( 1.0 - green ) + ( m1 - 1.0 ) * 0.55, 0.0, 1.0 ), wR = steep * clamp( 0.8 + ( m1 - 1.0 ), 0.0, 1.0 ) * ( 1.0 - 0.7 * green ); wF *= 1.0 - wR; wB *= ( 1.0 - wR ) * ( 1.0 - wF ); float k = 1.0 - pad;
      vec4 w = max( vec4( max( 0.0, 1.0 - wR - wF - wB ), wF, wB, wR ) * k - 0.04, 0.0 ); float wP = max( 0.0, pad - 0.04 ), sum = 1.0 / ( w.x + w.y + w.z + w.w + wP ); w *= sum; wP *= sum;      // what hardly shows is left out
      vec3 own = vec3( 0.0 ), b = vec3( 0.0 ); bool fine = d < 110.0;
      if ( w.x > 0.0 ) { vec3 g = two( dGrass, 2.6 ); own += mix( vec3( 0.205, 0.178, 0.098 ), vec3( 0.082, 0.098, 0.038 ), clamp( green * 1.2 + ( m3 - 1.0 ) * 0.7, 0.0, 1.0 ) ) * ( dot( g, LUM ) / 0.125 ) * w.x; }
      if ( fine && w.x + w.z > 0.0 ) b += bump( nGrass, 2.6 ) * ( w.x + w.z );
      if ( w.y > 0.0 ) { vec3 q = two( dFloor, 2.4 ); own += mix( vec3( dot( q, LUM ) ), q, 0.55 ) * vec3( 0.52, 0.50, 0.46 ) * w.y; if ( fine ) b += bump( nFloor, 2.4 ) * w.y; }
      if ( w.z > 0.0 ) own += two( dDirt, 2.8 ) * vec3( 2.05, 1.95, 1.75 ) * w.z;
      if ( w.w > 0.0 ) { vec3 q = two( dRock, 5.0 ); own += mix( vec3( dot( q, LUM ) ), q, 0.45 ) * 0.95 * w.w; if ( fine ) b += bump( nRock, 5.0 ) * w.w; }
      if ( wP > 0.0 ) { vec3 q = two( dGravel, 2.2 ); own += mix( vec3( dot( q, LUM ) ), q, 0.70 ) * 1.02 * wP; if ( fine ) b += bump( nGravel, 2.2 ) * wP; }
      // the photo still has its say in how light a place is, seen over many metres
      own *= mix( 1.0, clamp( l / 0.16, 0.55, 1.5 ), 0.35 * ( 1.0 - pad ) * ( 1.0 - wF ) ); albedo = mix( far, own, near ); n = normalize( n + vec3( b.x, 0.0, - b.y ) * ( 1.0 - smoothstep( 20.0, 110.0, d ) ) * mix( 0.9, 1.3, wR ) );
    }
  }
  float sunny = d < 220.0 ? wSunny( n ) : 1.0, shut = close > 0.5 ? 1.0 - 0.45 * dark : 1.0; outC = vec4( wAir( wLit( albedo, n, sunny, ( d < 60.0 ? wOpen() : 1.0 ) * shut, 0.0 ) ), 1.0 );
}`;

export class Terrain {
  constructor(land, group, tex, { lite = false } = {}) { this.land = land; this.group = group; this.tex = tex; this.meshes = new Map(); const none = new THREE.DataTexture(new Uint8Array([120, 120, 90, 255]), 1, 1); none.colorSpace = THREE.SRGBColorSpace; none.needsUpdate = true; this.none = none; this.base = lit({ photo: { value: none }, cell: { value: new THREE.Vector2() }, pic: { value: new THREE.Vector4() }, close: { value: 0 }, ...tex }, { name: 'land', vertexShader: VERT, fragmentShader: FRAG(lite) }); }
  /** picture: { tex, x, z, size (metres across), sizeZ } */
  add(s, picture) {
    s.drawn = true;
    const n = N1 * N1, high = new Float32Array(n + 4 * N1), face = new Int8Array((n + 4 * N1) * 4), h = s.h, k = 2 * s.cell; let lo = 1e9, hi = -1e9;
    for (let j = 0, v = 0; j <= Q; j++) for (let i = 0; i <= Q; i++, v++) { const p = (j + 1) * W + i + 1, nx = (h[p - 1] - h[p + 1]) / k, nz = (h[p - W] - h[p + W]) / k, l = 1 / Math.hypot(nx, 1, nz), y = h[p]; high[v] = y; if (y < lo) lo = y; if (y > hi) hi = y; face[v * 4] = nx * l * 127; face[v * 4 + 1] = nz * l * 127; face[v * 4 + 2] = s.pad ? s.pad[v] >> 1 : 0; }
    const from = [(q) => q, (q) => q * N1 + Q, (q) => Q * N1 + Q - q, (q) => (Q - q) * N1]; for (let e = 0; e < 4; e++) for (let q = 0; q <= Q; q++) { const a = from[e](q), b = n + e * N1 + q; high[b] = high[a]; for (let c = 0; c < 4; c++) face[b * 4 + c] = face[a * 4 + c]; } for (let v = 0; v < high.length; v++) high[v] -= lo;
    const g = new THREE.BufferGeometry(); g.setAttribute('position', corners()); g.setAttribute('high', new THREE.BufferAttribute(high, 1)); g.setAttribute('face', new THREE.BufferAttribute(face, 4, true)); g.setIndex(triangles(this.land.holes(s))); const r = s.size / 2; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(r, (hi - lo) / 2, r), Math.hypot(r * Math.SQRT2, (hi - lo) / 2 + SKIRT[s.level])); g.boundingBox = new THREE.Box3(new THREE.Vector3(0, -SKIRT[s.level], 0), new THREE.Vector3(s.size, hi - lo, s.size));
    const m = this.base.clone(); for (const u in this.base.uniforms) if (!['photo', 'cell', 'pic', 'close'].includes(u)) m.uniforms[u] = this.base.uniforms[u]; m.uniforms.photo.value = picture.tex || this.none; m.uniforms.cell.value.set(s.cell, SKIRT[s.level]); m.uniforms.close.value = s.level < 2 ? 1 : 0; m.uniforms.pic.value.set(1 / picture.size, (s.x - picture.x) / picture.size, (s.z - picture.z) / picture.size, 1);
    const o = new THREE.Mesh(g, m); o.name = `land${s.level}`; o.position.set(s.x, lo, s.z); o.raycast = () => {}; o.renderOrder = 1; o.userData.noDetailCull = true; this.group.add(o); this.meshes.set(`${s.level},${s.x},${s.z}`, o); return o;
  }
  /** the nearest squares are drawn first: what a hill hides is then never painted */
  order(x, z) { if (this.from && Math.hypot(x - this.from[0], z - this.from[1]) < 24 && this.from[2] === this.meshes.size) return; this.from = [x, z, this.meshes.size]; for (const o of this.meshes.values()) { const r = o.geometry.boundingBox.max.x, p = o.position; o.renderOrder = 1 + 1e-6 * Math.hypot(Math.max(p.x - x, 0, x - p.x - r), Math.max(p.z - z, 0, z - p.z - r)); } }
  /** a finer square has come or gone: the coarse one round it is cut anew */
  recut(s) { const o = s && this.meshes.get(`${s.level},${s.x},${s.z}`); if (o) o.geometry.setIndex(triangles(this.land.holes(s))); }
  picture(level, x, z, tex) { const o = this.meshes.get(`${level},${x},${z}`); if (o) o.material.uniforms.photo.value = tex; }
  remove(level, x, z) { const k = `${level},${x},${z}`, o = this.meshes.get(k); if (!o) return; this.group.remove(o); o.geometry.attributes.high.array = null; o.geometry.deleteAttribute('position'); o.geometry.index = null; o.geometry.dispose(); o.material.dispose(); this.meshes.delete(k); }
}
export { light, CELL };
