// The night over Skyland Road: the real stars (scripts/world/stars.mjs), each in its place, brightness and colour as one sees them from 48° north on a night in the middle of July, and the Milky Way. Under
// the trees at home a few random dots do (core/daylight.js); out here the whole sky is open (seen 2026-12-31: all of them equally big and bright).
//   new Stars(bytes, clouds)     .turn(f)   the hour of the day (0…1, the sun's own time)     .object   its axes are the world's (x east, y up, z south)
import * as THREE from 'three';
import { light } from './light.js';

const LAT = 48.3 * Math.PI / 180, SUN_RA = 7.6;                    // the sun's right ascension in the middle of July, hours
// what the clouds of the evening sky (core/eveningsky.js) hide
const CLOUDS = 'uniform sampler2D cloudMap; float covered( vec3 d ) { vec2 q = d.xz / ( max( d.y, 0.0 ) + 0.16 ); float a = textureLod( cloudMap, q * 0.085 + 0.13, 1.0 ).r, b = textureLod( cloudMap, q * 0.21 + a * 0.05, 1.0 ).g; return smoothstep( 0.52, 0.72, a * 0.72 + b * 0.28 ) * smoothstep( 0.015, 0.14, d.y ); }';
/** the colour of a star from its B−V: first its temperature (Ballesteros 2012), then a black body's colour, paler, for the eye hardly sees colours in the dark */
function colour(bv, out) {
  const T = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)) / 100, r = T <= 66 ? 255 : 329.7 * (T - 60) ** -0.1332, g = T <= 66 ? 99.47 * Math.log(T) - 161.12 : 288.12 * (T - 60) ** -0.0755, b = T >= 66 ? 255 : 138.52 * Math.log(Math.max(1.01, T - 10)) - 305.04;
  return out.setRGB(...[r, g, b].map((v) => 0.35 + 0.65 * Math.min(1, Math.max(0, v / 255)) ** 2.2));
}
export class Stars {
  constructor(data, clouds) {
    const n = data.length / 6, D = new DataView(data.buffer, data.byteOffset), at = new Float32Array(n * 3), how = new Float32Array(n * 4), c = new THREE.Color();
    for (let i = 0; i < n; i++) { const ra = D.getUint16(i * 6, true) / 65536 * Math.PI * 2, de = D.getInt16(i * 6 + 2, true) / 32767 * Math.PI / 2, v = data[i * 6 + 4] / 25 - 2; at.set([Math.cos(de) * Math.cos(ra), Math.cos(de) * Math.sin(ra), Math.sin(de)], i * 3); colour(D.getInt8(i * 6 + 5) / 50, c); how.set([c.r, c.g, c.b, v], i * 4); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(at, 3)); g.setAttribute('how', new THREE.BufferAttribute(how, 4)); this.sky = { value: new THREE.Matrix3() };
    const shared = { sky: this.sky, cloudMap: { value: clouds }, wOut: light.wOut, much: { value: 0 }, dots: { value: 1 } }; this.much = shared.much; this.dots = shared.dots;
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, glslVersion: THREE.GLSL3, toneMapped: false, uniforms: shared };
    this.points = new THREE.Points(g, new THREE.ShaderMaterial({ ...add, name: 'roadStars',
      vertexShader: `attribute vec4 how; varying vec3 vC; uniform mat3 sky; uniform float much, dots, wOut; ${CLOUDS}
void main() { vec3 d = sky * position; vec4 p = projectionMatrix * vec4( mat3( modelViewMatrix ) * d, 1.0 ); gl_Position = d.y < - 0.02 ? vec4( 0.0, 0.0, - 2.0, 1.0 ) : vec4( p.xy, p.w * 0.9999990, p.w );
  float air = 0.22 / max( 0.04, d.y + 0.03 ), m = how.w + air, e = pow( 10.0, - 0.25 * m ); gl_PointSize = dots * ( 2.4 + 2.4 * smoothstep( 3.5, - 0.5, m ) ); vC = how.rgb * ( e * 1.35 * much * wOut * ( 1.0 - 0.92 * covered( d ) ) ); }`,
      fragmentShader: 'layout(location = 0) out highp vec4 outC; varying vec3 vC; void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float r = dot( q, q ); if ( r > 1.0 ) discard; outC = vec4( vC * exp( - r * 2.6 ), 1.0 ); }' }));
    // the Milky Way: a pale band along the galaxy's own equator, broad and bright towards its middle in Sagittarius, with the dark lanes of dust along it
    this.band = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({ ...add, name: 'milkyWay', side: THREE.BackSide,
      vertexShader: 'varying vec3 d; void main() { d = position; vec4 p = projectionMatrix * vec4( mat3( modelViewMatrix ) * position, 1.0 ); gl_Position = vec4( p.xy, p.w * 0.9999992, p.w ); }',
      fragmentShader: `layout(location = 0) out highp vec4 outC; varying vec3 d; uniform mat3 sky; uniform float much, wOut; ${CLOUDS}
const mat3 GAL = mat3( - 0.0548756, 0.4941094, - 0.8676661, - 0.8734371, - 0.4448296, - 0.1980764, - 0.4838350, 0.7469822, 0.4559838 );      // equator of 2000 to galactic
void main() { vec3 v = normalize( d ); if ( v.y < 0.0 ) discard; vec3 g = GAL * ( transpose( sky ) * v ); float b = asin( clamp( g.z, - 1.0, 1.0 ) ), l = atan( g.y, g.x ), mid = exp( - l * l * 0.9 ); vec2 q = vec2( l, b ) * 0.31;
  float n = textureLod( cloudMap, q + 0.2, 0.0 ).r, m = textureLod( cloudMap, q * 3.1 - 0.4, 0.0 ).g, fine = textureLod( cloudMap, q * 9.0, 0.0 ).r, wide = 0.11 + 0.10 * mid, glow = exp( - pow( abs( b ) / wide, 1.5 ) ) * ( 0.42 + 0.85 * mid + 0.30 * exp( - pow( l - 1.35, 2.0 ) * 5.0 ) );
  float lane = smoothstep( 0.46, 0.66, n * 0.5 + m * 0.35 + fine * 0.15 + 0.10 - abs( b + 0.015 ) * 1.6 ) * smoothstep( 2.6, 1.2, abs( l - 0.3 ) ); glow *= ( 0.62 + 0.76 * ( m * 0.6 + fine * 0.4 ) ) * ( 1.0 - 0.72 * lane ); glow *= smoothstep( 0.0, 0.35, v.y ) * ( 1.0 - 0.92 * covered( v ) );
  outC = vec4( vec3( 0.0086, 0.0088, 0.0098 ) * ( glow * much * wOut ), 1.0 ); }` }));
    this.object = new THREE.Group(); this.object.name = 'roadNight'; for (const o of [this.band, this.points]) { o.frustumCulled = false; o.raycast = () => {}; o.renderOrder = -3; this.object.add(o); }
  }
  /** the axes of the sky at this hour; how much of it one sees, and how many pixels of the picture one of the screen's is */
  turn(f, much, dots) {
    const t = (SUN_RA + (f - 0.5) * 24) / 24 * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), S = Math.sin(LAT), C = Math.cos(LAT); this.sky.value.set(-s, c, 0, C * c, C * s, S, S * c, S * s, -C); this.much.value = much; this.dots.value = dots; this.object.visible = much > 0.01;
  }
}
