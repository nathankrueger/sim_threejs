// What grows and lies beside the road close by: bunch grass, green grass, low brush, weeds in flower, and stones that the grader has pushed aside. The aerial photo's infrared band says how green each place is
// and how light; under trees there is little grass and more brush, on the road and the lay-bys nothing. They stand in squares round the eye; squares that fall behind are filled again ahead.
//   new Cover(group, land, roads, world, picture, { lite })     .walk(x, y, z) every frame
import * as THREE from 'three';
import { LIGHT_GLSL, PLACE, lit } from './light.js';
import { bumps } from '../ground.js';

/** drawn for the eye alone: mirrors (their cameras see layer 0) go without grass and pebbles */
export const ROADSIDE = 9;
const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const SOIL = `
// the ground's own colour and slope at the plant's foot (soil, packed by Cover): with the distance a plant turns into the ground it stands on, and only then it goes. Faded by dots it looked like a screen door
vec3 soilTone( float v ) { float r = floor( v / 65536.0 ); v -= r * 65536.0; float g = floor( v / 256.0 ); vec3 c = vec3( r, g, v - g * 256.0 ) / 255.0; return c * c; }
vec3 soilFlat( float v ) { float a = floor( v / 4096.0 ); vec3 m = vec3( a, 0.0, v - a * 4096.0 ) / 4095.0 * 2.0 - 1.0; m.y = sqrt( max( 0.05, 1.0 - m.x * m.x - m.z * m.z ) ); return m; }
`;
const VERT = `${PLACE}${SOIL}
attribute vec2 soil; varying vec3 vSoil; varying vec3 vFlat; attribute vec4 at; attribute vec3 how; uniform vec3 reach; uniform float wTime; varying vec2 vU; varying float vUp; varying float vHue; varying vec3 vN; varying float vFade;      // how: which picture, turn, colour
void main() { vec4 o = modelMatrix * vec4( at.xyz, 1.0 ); mat3 back = transpose( mat3( modelMatrix ) ); float d = length( back * ( o.xyz - cameraPosition ) ), own = fract( how.y * 5.17 + at.z * 0.271 ), last = min( reach.y, reach.x / sqrt( max( own, 0.02 ) ) ), k = at.w; vFade = 1.0 - smoothstep( last * 0.62, last, d ); if ( vFade <= 0.0 ) k = 0.0;      // the further, the fewer. They do not grow out of the ground, they come out of its colour at full size (owner, 2026-12-31: "popping out")
  vSoil = soilTone( soil.x ); vFlat = soilFlat( soil.y ); float broad = 0.78 + 0.80 * fract( how.y * 3.17 ), u = fract( how.y * 9.13 ) < 0.5 ? uv.x : 1.0 - uv.x;      // no two alike: some wide, some narrow, some the other way round
  if ( k < 0.02 ) { gl_Position = vec4( 0.0, 0.0, - 2.0, 1.0 ); return; } float c = cos( how.y ), s = sin( how.y ); vec3 p = vec3( c * position.x + s * position.z, position.y, c * position.z - s * position.x ) * k * vec3( broad, 1.0, broad ); float w = p.y * p.y * ( sin( wTime * 1.7 + at.x * 0.35 + at.z * 0.22 ) * 0.10 + sin( wTime * 4.3 + at.x * 2.0 ) * 0.03 ); p.x += w; p.z += w * 0.5;
  vec4 q = modelMatrix * vec4( at.xyz + p, 1.0 ); vS = q.xyz; vW = back * ( q.xyz - cameraPosition ); vU = vec2( ( clamp( u, 0.012, 0.988 ) + how.x ) / 8.0, uv.y ); vUp = uv.y; vHue = how.z; vN = normalize( vec3( normal.x * c + normal.z * s, 1.6, normal.z * c - normal.x * s ) ); gl_Position = projectionMatrix * viewMatrix * q; }`;
const FRAG = `${LIGHT_GLSL}
uniform sampler2D plants; varying vec2 vU; varying float vUp; varying float vHue; varying vec3 vN; varying float vFade; varying vec3 vSoil; varying vec3 vFlat;
void main() { vec4 t = texture( plants, vU ); float a = clamp( ( t.a * 1.15 - 0.42 ) / max( fwidth( t.a ), 0.08 ) + 0.5, 0.0, 1.0 ), own = smoothstep( 0.0, 0.9, vFade ); if ( a < 0.08 ) discard; vec3 c = t.rgb * mix( vec3( 0.66, 0.70, 0.62 ), vec3( 0.98, 0.93, 0.80 ), vHue ); c = mix( vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), c, 0.80 ); c = mix( vSoil, c * ( 0.34 + 0.66 * smoothstep( 0.0, 0.65, vUp ) ), own );
  vec3 n = normalize( mix( vFlat, normalize( vN ), own ) ); float s = wSunny( n ), thru = pow( max( 0.0, dot( normalize( vW ), wSun ) ), 4.0 ) * 0.5 * own; outC = vec4( wAir( wLit( c, n, s, wOpen(), 0.2 * own ) + c * wSunC * thru * s ), a ); }`;
const STONE_FRAG = `${LIGHT_GLSL}
varying vec3 vN; varying float vHue; varying vec3 vP; varying float vFade; varying vec3 vSoil; varying vec3 vFlat; uniform sampler2D rock;
void main() { float own = smoothstep( 0.0, 0.9, vFade ); vec3 n = normalize( mix( vFlat, normalize( vN ), own ) ); vec3 c = texture( rock, vP.xz * 0.9 + vP.y * 0.7 + vHue ).rgb; c = mix( vec3( dot( c, vec3( 0.333 ) ) ), c, 0.35 ) * mix( vec3( 1.25, 1.18, 1.05 ), vec3( 2.3, 2.15, 1.90 ), vHue ); c = mix( vSoil, c, own ); outC = vec4( wAir( wLit( c, n, wSunny( n ), wOpen() * mix( 1.0, 0.55 + 0.45 * n.y, own ), 0.0 ) ), 1.0 ); }`;
const STONE_VERT = `${PLACE}${SOIL}
attribute vec2 soil; varying vec3 vSoil; varying vec3 vFlat; attribute vec4 at; attribute vec3 how; uniform vec3 reach; varying vec3 vN; varying float vHue; varying vec3 vP; varying float vFade;
void main() { vec4 o = modelMatrix * vec4( at.xyz, 1.0 ); mat3 back = transpose( mat3( modelMatrix ) ); float d = length( back * ( o.xyz - cameraPosition ) ), last = min( reach.y, reach.x * ( 0.6 + at.w * 3.0 ) / sqrt( max( fract( how.y * 5.17 ), 0.02 ) ) ), k = at.w; vFade = 1.0 - smoothstep( last * 0.6, last, d ); vSoil = soilTone( soil.x ); vFlat = soilFlat( soil.y ); if ( vFade <= 0.0 ) k = 0.0; if ( k < 0.004 ) { gl_Position = vec4( 0.0, 0.0, - 2.0, 1.0 ); return; } float c = cos( how.y ), s = sin( how.y ); mat3 r = mat3( c, 0.0, - s, 0.0, 1.0, 0.0, s, 0.0, c );
  vec3 p = r * ( position * vec3( 1.0, how.x, 1.0 ) ) * k; vP = position + at.xyz * 0.13; vN = r * normalize( normal * vec3( 1.0, 1.0 / how.x, 1.0 ) ); vHue = how.z; vec4 q = modelMatrix * vec4( at.xyz + p, 1.0 ); vS = q.xyz; vW = back * ( q.xyz - cameraPosition ); gl_Position = projectionMatrix * viewMatrix * q; }`;

/** upright cards that cross */
function cards(n) {
  const P = [], N = [], U = [], I = [];
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI, c = Math.cos(a), s = Math.sin(a), b = P.length / 3, e = 0.10 * (i - (n - 1) / 2); for (const [x, y] of [[-0.5, 0], [0.5, 0], [0.5, 1], [-0.5, 1]]) { P.push(c * x - s * e, y - 0.03, s * x + c * e); N.push(-s, 0, c); U.push(x + 0.5, y); } I.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); return g;
}
function stone() { const g = new THREE.IcosahedronGeometry(0.5, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.22 * Math.sin(x * 7 + 1) * Math.cos(z * 6) + 0.16 * Math.sin(y * 9 + x * 4); p.setXYZ(i, x * k * 1.15, y * k, z * k * 0.9); } g.computeVertexNormals(); return g; }

/** The ground's colour at one of a square's 128 × 128 places as terrain.js mixes it close by, out of the aerial photo's colour there, with the average of each kind of ground. Three bytes in one number, roots of the values */
const LINEAR = Float32Array.from({ length: 256 }, (_, i) => (i <= 10 ? i / 255 / 12.92 : ((i / 255 + 0.055) / 1.055) ** 2.4)), ramp = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }, clip = (x) => Math.min(1, Math.max(0, x)), pack = (c) => c.reduce((s, x) => s * 256 + Math.round(255 * Math.sqrt(clip(x))), 0), PLAIN = pack([0.22, 0.18, 0.10]);
const MEAN = { grass: [0.2836, 0.2331, 0.1368], floor: [0.2943, 0.1795, 0.0564], dirt: [0.1519, 0.1091, 0.0633] };      // of public/world/s_*_c.webp, linear
function soilAt(t, c) {
  const P = t.tex?.userData.tones; if (!P) return PLAIN; const S = (t.soil ||= new Float32Array(16384)); if (S[c]) return S[c];
  const r = LINEAR[P[c * 4]], g = LINEAR[P[c * 4 + 1]], b = LINEAR[P[c * 4 + 2]], l = r * 0.2126 + g * 0.7152 + b * 0.0722, dark = 1 - ramp(0.035, 0.115, l), green = ramp(0.004, 0.045, g - Math.max(r, b) * 0.97);
  const M = MEAN, m1 = M.grass[1] / 0.13, m3 = M.floor[1] / 0.15, wF = clip(dark * 1.15 + (m3 - 1) * 0.5), wB = clip(ramp(0.17, 0.30, l) * (1 - green) + (m1 - 1) * 0.55) * (1 - wF), wG = Math.max(0, 1 - wF - wB), sum = wF + wB + wG, k = clip(green * 1.2 + (m3 - 1) * 0.7), lum = (q) => q[0] * 0.2126 + q[1] * 0.7152 + q[2] * 0.0722, say = 1 + (Math.min(1.5, Math.max(0.55, l / 0.16)) - 1) * 0.35 * (1 - wF);
  const straw = [0.205, 0.178, 0.098], leaf = [0.082, 0.098, 0.038]; return (S[c] = pack([0, 1, 2].map((i) => ((straw[i] + (leaf[i] - straw[i]) * k) * (lum(M.grass) / 0.125) * wG + (lum(M.floor) + (M.floor[i] - lum(M.floor)) * 0.55) * [0.52, 0.50, 0.46][i] * wF + M.dirt[i] * [2.05, 1.95, 1.75][i] * wB) / sum * say)));
}

/** squares of `size` metres in a ring round the eye, `each` plants in every one */
class Ring {
  constructor(group, base, mat, { size, wide, each, fill }) {
    this.size = size; this.wide = wide; this.each = each; this.fill = fill; const n = wide * wide * each; this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.how = new THREE.InstancedBufferAttribute(new Float32Array(n * 3), 3); this.soil = new THREE.InstancedBufferAttribute(new Float32Array(n * 2), 2); for (const a of [this.at, this.how, this.soil]) a.setUsage(THREE.DynamicDrawUsage);
    const g = new THREE.InstancedBufferGeometry(); for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); if (base.index) g.setIndex(base.index); g.instanceCount = n; g.setAttribute('at', this.at); g.setAttribute('how', this.how); g.setAttribute('soil', this.soil);
    const m = this.mesh = new THREE.Mesh(g, mat); m.frustumCulled = false; m.raycast = () => {}; m.name = 'groundCover'; m.renderOrder = 1; m.layers.set(ROADSIDE); group.add(m); this.slots = new Array(wide * wide).fill(null); this.origin = null;
  }
  walk(x, y, z, most) {
    if (!this.origin || Math.hypot(x - this.origin[0], z - this.origin[2]) > 400) { this.origin = [Math.round(x), Math.round(y), Math.round(z)]; this.slots.fill(null); this.at.array.fill(0); this.at.clearUpdateRanges(); this.at.needsUpdate = true; this.mesh.position.set(...this.origin); }
    const { size: S, wide: W } = this, cx = Math.floor(x / S), cz = Math.floor(z / S), here = cx * 100003 + cz; if (here === this.last && this.full) return; this.last = here;
    const h = W >> 1, want = []; for (let j = -h; j < W - h; j++) for (let i = -h; i < W - h; i++) { const a = cx + i, b = cz + j, k = ((a % W) + W) % W + (((b % W) + W) % W) * W, key = a * 100003 + b; if (this.slots[k] !== key) want.push([i * i + j * j, a, b, k, key]); }
    this.full = !want.length; if (this.full) return; want.sort((p, q) => p[0] - q[0]); let did = 0;
    for (const [, a, b, k, key] of want) { if (did >= most) break; if (!this.fill(a, b, k * this.each, this)) continue; this.slots[k] = key; did++; this.at.addUpdateRange(k * this.each * 4, this.each * 4); this.how.addUpdateRange(k * this.each * 3, this.each * 3); this.soil.addUpdateRange(k * this.each * 2, this.each * 2); }
    if (did) this.at.needsUpdate = this.how.needsUpdate = this.soil.needsUpdate = true;
  }
}

export class Cover {
  constructor(group, land, roads, world, plants, { lite }) {
    const opts = { alphaToCoverage: true, side: THREE.DoubleSide }, mat = (reach) => lit({ plants, reach: { value: new THREE.Vector3(...reach) } }, { name: 'groundCover', vertexShader: VERT, fragmentShader: FRAG, ...opts });
    const rock = lit({ rock: world.terrain.tex.dRock, reach: { value: new THREE.Vector3(lite ? 26 : 56, lite ? 44 : 90, 0) } }, { name: 'stones', vertexShader: STONE_VERT, fragmentShader: STONE_FRAG, alphaToCoverage: true }), s = {}, q = {}; let tone = PLAIN, lean = 0;
    /** goes through the places of one square and says of each what the maps know: g greenness 0…15, l lightness 0…15, wood 0…1, out metres beyond the road's edge */
    const plant = (a, b, S, seed, each, put) => {
      const x0 = a * S, z0 = b * S, t = world.tiles.get(`${Math.floor(x0 / 512) * 512},${Math.floor(z0 / 512) * 512}`); if (t && !t.done) return false; const R = rng((a * 73856093) ^ (b * 19349663) ^ seed);
      for (let i = 0; i < each; i++) {
        const x = x0 + R() * S, z = z0 + R() * S; let g = 4, l = 5, wood = 0; tone = PLAIN; if (t) { const c = Math.max(0, Math.min(127, (z - t.z) >> 2)) * 128 + Math.max(0, Math.min(127, (x - t.x) >> 2)); g = t.veg[c] & 15; l = t.veg[c] >> 4; wood = Math.min(1, ((t.crowns[c] & 15) + (t.crowns[c] >> 4)) / 10); tone = soilAt(t, c); }
        roads.near(x, z, q); const out = q.r && !q.end ? q.out : 99, y = land.height(x, z, s), v = 1 / Math.hypot(s.nx || 0, 1, s.nz || 0); lean = Math.round(((s.nx || 0) * v * 0.5 + 0.5) * 4095) * 4096 + Math.round(((s.nz || 0) * v * 0.5 + 0.5) * 4095); put(i, R, x, y, z, g, l, wood, out, t ? s.pad : 1, q.r);
      } return true;
    };
    const write = (ring, o, x, y, z, k, a, b, c) => { const O = ring.origin, A = ring.at.array, H = ring.how.array; A[o * 4] = x - O[0]; A[o * 4 + 1] = y - O[1]; A[o * 4 + 2] = z - O[2]; A[o * 4 + 3] = k; H[o * 3] = a; H[o * 3 + 1] = b; H[o * 3 + 2] = c; const G = ring.soil.array; G[o * 2] = tone; G[o * 2 + 1] = lean; };
    // grass, dense and near
    const near = lite ? [22, 32] : [44, 58], S1 = 7, W1 = Math.ceil(near[1] * 2 / S1) + 1;
    this.grass = new Ring(group, cards(3), mat([near[0], near[1], -9]), { size: S1, wide: W1, each: lite ? 110 : 420, fill: (a, b, o, ring) => plant(a, b, S1, 7, ring.each, (i, R, x, y, z, g, l, wood, out, pad) => {
      const edge = out < 0.9 ? 0 : Math.min(1, (out - 0.9) / 2.2), p = edge * (1 - Math.min(1, pad * 1.6)) * (0.30 + 0.05 * g) * (1 - 0.72 * wood) * (l > 12 && g < 3 ? 0.25 : 1), r = R(), dry = g < 5 ? 0.85 : g < 9 ? 0.5 : 0.18, u = R(), thick = 0.5 + 0.5 * bumps(x, z, 3.1) + 0.45 * bumps(x + 40, z, 9), tall = (0.12 + 0.36 * R() ** 2.2) * (0.65 + 0.7 * Math.max(0, Math.min(1, thick)));
      write(ring, o + i, x, y, z, r < p * Math.max(0.12, Math.min(1.5, thick * 1.7)) ? tall * (0.7 + 0.5 * edge) : 0, u < dry ? (R() < 0.7 ? 0 : 2) : R() < 0.75 ? 1 : 2, R() * 6.28, 0.25 + 0.75 * R()); }) });
    // brush, weeds, small green: thinner, further
    const wide = lite ? [44, 70] : [105, 170], S2 = 16, W2 = Math.ceil(wide[1] * 2 / S2) + 1;
    this.brush = new Ring(group, cards(3), mat([wide[0], wide[1], -9]), { size: S2, wide: W2, each: lite ? 16 : 46, fill: (a, b, o, ring) => plant(a, b, S2, 99, ring.each, (i, R, x, y, z, g, l, wood, out, pad) => {
      const p = (out < 2 ? 0 : 1) * (1 - Math.min(1, pad * 1.6)) * (0.16 + 0.045 * g + 0.25 * wood), u = R(), k = u < 0.34 ? 3 : u < 0.41 ? 4 : u < 0.52 && out < 14 ? 5 : u < 0.64 ? 6 : 7, tall = (k === 7 ? 0.42 : k === 5 ? 0.62 : 0.34 + 0.62 * R() ** 1.6) * (0.7 + 0.6 * R());
      write(ring, o + i, x, y - 0.03, z, R() < p * Math.max(0.1, Math.min(1.7, 0.75 + 1.1 * bumps(x + 11, z, 7.5))) ? tall : 0, k, R() * 6.28, 0.15 + 0.8 * R()); }) });
    // stones: many small ones where the road's edge frays out, now and then a big one
    const S3 = 10, W3 = Math.ceil((lite ? 44 : 90) * 2 / S3) + 1;
    this.stones = new Ring(group, stone(), rock, { size: S3, wide: W3, each: lite ? 14 : 34, fill: (a, b, o, ring) => plant(a, b, S3, 1234, ring.each, (i, R, x, y, z, g, l, wood, out, pad, road) => {
      const berm = Math.exp(-(((out - 0.7) / 0.7) ** 2)) * (road?.surface === 'gravel' ? 1 : 0.35), p = out < 0.05 ? 0 : 0.95 * berm + 0.10 * (1 - g / 15) + (pad > 0.3 ? 0.12 : 0), big = R() < 0.05 && out > 3 && pad < 0.1, k = big ? 0.35 + 0.8 * R() ** 2 : 0.045 + 0.14 * R() ** 2.6; let h = y; if (out < 1.7 && road) h = Math.max(h, roads.height(q));
      write(ring, o + i, x, h + k * 0.10, z, R() < p ? k : 0, 0.55 + 0.3 * R(), R() * 6.28, R()); }) });
  }
  walk(x, y, z) { this.grass.walk(x, y, z, 6); this.brush.walk(x, y, z, 3); this.stones.walk(x, y, z, 3); }
}
