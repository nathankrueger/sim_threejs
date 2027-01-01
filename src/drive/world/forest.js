// The woods: every tree stands where the aerial photo shows a crown. Far off it is a picture that turns toward the eye and shows the side one would see; within 45 m a real one with boughs takes its place.
//   new Forest(group, meta, tex, { near, far, much })
//   .plant(tile, woods, land, roads)          the trees of one square of 512 m    .fell(tile)
//   .walk(x, y, z)                            picks the near ones when the eye has moved a few metres
//   .around(x, z, r, fn)                      trunks near a place: for bumping into them, and for the shade they throw on the rig
import * as THREE from 'three';
import { LIGHT_GLSL, PLACE, lit } from './light.js';
import { BOUGHS, KINDS, treeShape } from './treeshape.js';

const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const FAR_VERT = (cast) => `${PLACE}
attribute vec4 at; attribute vec3 how; uniform vec3 dims[ ${KINDS.length} ]; uniform vec2 reach; uniform vec3 castDir; varying vec2 vA; varying vec2 vB; varying float vMix; varying vec3 vRt; varying vec3 vFw; varying float vHue; varying float vKeep;
void main() {
  int k = int( how.x + 0.5 ); vec3 dm = dims[ k ]; vec4 s = modelMatrix * vec4( at.xyz, 1.0 ); mat3 back = transpose( mat3( modelMatrix ) ); vec3 rel = back * ( s.xyz - cameraPosition ); float d = length( rel.xz );
  vec2 to = ${cast ? 'normalize( castDir.xz )' : '- rel.xz / max( d, 0.01 )'}; vec3 right = vec3( to.y, 0.0, - to.x ); float a = atan( to.x, to.y ) + how.y; float v = a / 6.2831853 * 8.0; float f = floor( v ); vMix = v - f; vec2 q = position.xy;
  float h = dm.x * at.w, w = dm.y * at.w; vec3 p = vec3( 0.0, - 0.25, 0.0 ) + right * ( q.x - 0.5 ) * w + vec3( 0.0, 1.0, 0.0 ) * q.y * h; vKeep = ${cast ? '1.0' : 'smoothstep( reach.x - 6.0, reach.x + 1.0, d )'};
  ${cast ? '' : 'float own = fract( how.y * 7.31 + at.x * 0.173 ), last = reach.y * ( 0.62 + 0.38 * sqrt( own ) ), up = 1.0 - smoothstep( last * 0.86, last, d ); h *= up; w *= 0.5 + 0.5 * up; p = vec3( 0.0, - 0.25, 0.0 ) + right * ( q.x - 0.5 ) * w + vec3( 0.0, 1.0, 0.0 ) * q.y * h; if ( up < 0.02 ) vKeep = 0.0;      // far off they come one by one and grow, never a whole square of woods at once'}
  if ( vKeep <= 0.0 ) { gl_Position = vec4( 0.0, 0.0, - 2.0, 1.0 ); return; }
  float row = ( ${KINDS.length.toFixed(1)} - 1.0 - float( k ) + q.y ) / ${KINDS.length.toFixed(1)}; vA = vec2( ( mod( f, 8.0 ) + clamp( q.x, 0.01, 0.99 ) ) / 8.0, row ); vB = vec2( ( mod( f + 1.0, 8.0 ) + clamp( q.x, 0.01, 0.99 ) ) / 8.0, row ); vRt = right; vFw = vec3( to.x, 0.0, to.y ); vHue = how.z;
  vec4 c = vec4( s.xyz + mat3( modelMatrix ) * p, 1.0 ); vS = c.xyz; vW = rel + p; gl_Position = projectionMatrix * viewMatrix * c; }`;
const FAR_FRAG = `${LIGHT_GLSL}
uniform sampler2D colours, faces; varying vec2 vA; varying vec2 vB; varying float vMix; varying vec3 vRt; varying vec3 vFw; varying float vHue; varying float vKeep;
void main() { vec4 a = texture( colours, vA ), b = texture( colours, vB ); float m = smoothstep( 0.35, 0.65, vMix ); vec4 c = mix( a, b, m ); if ( wAboard() ) discard; float al = c.a * 1.15; al = clamp( ( al - 0.42 ) / max( fwidth( al ), 0.08 ) + 0.5, 0.0, 1.0 ) * vKeep; float see = wThrough(); if ( see < 1.0 ) al *= wThin( see, textureLod( colours, vA, 2.0 ).a ); if ( al < 0.06 ) discard;
  vec3 q = mix( texture( faces, vA ).xyz, texture( faces, vB ).xyz, m ) * 2.0 - 1.0, n = normalize( vRt * q.x + vec3( 0.0, 1.0, 0.0 ) * ( q.y * 0.8 + 0.15 ) + vFw * q.z ); vec3 col = c.rgb / max( c.a, 0.3 ) * mix( vec3( 1.22, 1.28, 1.20 ), vec3( 1.85, 1.66, 1.25 ), vHue );
  float d = length( vW ), sunny = d < 220.0 ? wSunny( n ) * 0.85 + 0.15 : 1.0; outC = vec4( wAir( wLit( col, n, sunny * 0.92, 1.0, 0.28 ) ), al ); }`;
const NEAR_VERT = `${PLACE}
uniform mat4 wToRig, wToCamp;
#ifdef LOG
attribute vec4 lie; attribute vec4 cut;      // lie: how it is turned; cut: from which height to which there is anything, and how far it bends out (two numbers)
varying vec3 vCut;
#endif
attribute float shade; attribute vec4 at; attribute vec3 how; uniform vec2 reach; uniform float wTime; varying vec2 vU; varying vec3 vN; varying float vD; varying float vHue; varying float vKeep;
void main() { float c = cos( how.y ), s = sin( how.y ); mat3 r = mat3( c, 0.0, - s, 0.0, 1.0, 0.0, s, 0.0, c ); vec3 p = r * position * at.w; float sway = sin( wTime * 1.3 + at.x + position.y * 0.35 ) * 0.010 * position.y * at.w * step( 0.0, uv.x ) + sin( wTime * 3.1 + position.x * 3.0 + at.z ) * 0.012 * step( 0.0, uv.x ); p.x += sway; p.z += sway * 0.6; float leaf = step( 0.0, uv.x );
  #ifdef LOG
  vCut = vec3( position.y * at.w, cut.xy ); p.xz += cut.zw * p.y * p.y / 12.0; p += 2.0 * cross( lie.xyz, cross( lie.xyz, p ) + lie.w * p );
  #endif
  vec4 w = modelMatrix * vec4( at.xyz + p + vec3( 0.0, - 0.25, 0.0 ), 1.0 );
  if ( leaf > 0.5 && dot( w.xyz, w.xyz ) < 900.0 ) { // boughs give way to the rig: what would be inside its outline goes to the nearest side of it
    vec3 q = ( wToRig * w ).xyz; float wide = q.y < 1.30 || q.x > 3.6 ? 1.10 : q.x > 1.4 && q.y < 2.2 ? 1.02 : 1.30, top = q.x > 3.5 ? 1.5 : 3.6, front = q.y > 2.2 ? 3.6 : 5.6; if ( q.x > - 2.4 && q.x < front && q.y < top && abs( q.z ) < wide ) { float side = wide - abs( q.z ), over = top - q.y, ahead = front - q.x; vec3 to = q; if ( ahead < side && ahead < over ) to.x = front; else if ( over < side ) to.y = top; else to.z = q.z < 0.0 ? - wide : wide; w.xyz += transpose( mat3( wToRig ) ) * ( to - q ); } }
  vS = w.xyz; mat3 back = transpose( mat3( modelMatrix ) ); vW = back * ( w.xyz - cameraPosition ); vec3 rel = back * ( ( modelMatrix * vec4( at.xyz, 1.0 ) ).xyz - cameraPosition ); vKeep = 1.0 - smoothstep( reach.x + 1.0, reach.x + 8.0, length( rel.xz ) );      // whole before its picture begins to go (FAR_VERT)
  vN = r * normal; vU = uv; vD = shade;
  #ifdef LOG
  vN += 2.0 * cross( lie.xyz, cross( lie.xyz, vN ) + lie.w * vN ); vKeep = 1.0;
  #endif
  vHue = how.z; gl_Position = projectionMatrix * viewMatrix * w; }`;
const NEAR_FRAG = `${LIGHT_GLSL}
uniform sampler2D twigs; uniform vec3 bark; uniform float twig; varying vec2 vU; varying vec3 vN; varying float vD; varying float vHue; varying float vKeep;
#ifdef LOG
varying vec3 vCut;
#endif
void main() { vec3 c, n = normalize( vN ); float al = 1.0, wrap = 0.0; if ( wAboard() ) discard;
  #ifdef LOG
  { float split = vU.x < - 0.5 ? 0.10 * sin( vU.x * 41.0 ) + 0.07 * sin( vU.x * 97.0 + 1.0 ) : 0.0; if ( vCut.x < vCut.y + split || vCut.x > vCut.z + split ) discard; }
  #endif
  if ( vU.x < - 0.5 ) { vec2 q = vec2( vU.x * 9.0, vU.y * 5.0 ); float g = sin( q.x * 6.2831853 + sin( q.y * 2.1 ) * 1.4 ) * 0.5 + 0.5; c = bark * ( 0.55 + 0.75 * g * ( 0.7 + 0.3 * sin( q.y * 11.0 + q.x * 5.0 ) ) );
    #ifdef LOG
    float raw = min( abs( vCut.x - vCut.y ), abs( vCut.x - vCut.z ) ); if ( dot( n, vW ) > 0.0 ) { c = vec3( 0.46, 0.33, 0.19 ) * ( 0.75 + 0.5 * g ); n = - n; } else c = mix( vec3( 0.50, 0.37, 0.22 ), c, smoothstep( 0.05, 0.16, raw + 0.05 * g ) );      // fresh wood where it broke
    #endif
  }
  else { vec2 uv = vec2( ( clamp( vU.x, 0.01, 0.99 ) + twig ) / ${BOUGHS.toFixed(1)}, clamp( vU.y, 0.004, 0.996 ) ); vec4 t = texture( twigs, uv ); al = clamp( ( t.a * 1.12 - 0.42 ) / max( fwidth( t.a ), 0.06 ) + 0.5, 0.0, 1.0 ); c = t.rgb * mix( vec3( 1.22, 1.28, 1.20 ), vec3( 1.85, 1.66, 1.25 ), vHue ); wrap = 0.30; if ( dot( n, vW ) > 0.0 ) n = normalize( n - 0.6 * normalize( vW ) ); }
  float see = wThrough(); if ( see < 1.0 ) al *= wThin( see, vU.x < - 0.5 ? 0.5 + 0.4 * sin( vU.x * 41.0 ) * sin( vU.y * 9.0 ) : textureLod( twigs, vec2( ( clamp( vU.x, 0.01, 0.99 ) + twig ) / ${BOUGHS.toFixed(1)}, clamp( vU.y, 0.004, 0.996 ) ), 3.0 ).a );
  al *= vKeep; if ( al < 0.06 ) discard; c *= 0.30 + 0.70 * vD; float sunny = wSunny( n ) * 0.9 + 0.1, thru = vU.x < - 0.5 ? 0.0 : pow( max( 0.0, dot( normalize( vW ), wSun ) ), 3.0 ) * 0.55 * sunny; vec3 l = wLit( c, n, sunny * ( 0.45 + 0.55 * vD ), 0.50 + 0.60 * vD, wrap ) + c * vec3( 1.1, 1.15, 0.5 ) * wSunC * thru; outC = vec4( wAir( l ), al ); }`;
const quad = (() => { let g = null; return () => { if (g) return g; g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; }; })();
const instanced = (base, n, a, b) => { const g = new THREE.InstancedBufferGeometry(); for (const k in base.attributes) g.setAttribute(k, base.attributes[k]); g.setIndex(base.index); g.instanceCount = n; g.setAttribute('at', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('how', new THREE.InstancedBufferAttribute(b, 3)); return g; };

export class Forest {
  constructor(group, info, tex, { near = 42, far = 1500, much = 1, most = 260 } = {}) {
    this.group = group; this.tiles = new Map(); this.much = much; this.near = near; this.last = [1e9, 1e9]; const dims = { value: info.kinds.map((k) => new THREE.Vector3(k.height, k.width, 0)) }, reach = { value: new THREE.Vector2(near, far) }, castDir = { value: new THREE.Vector3(1, 0, 0) }; this.reach = reach; this.castDir = castDir;
    const cover = { alphaToCoverage: true, side: THREE.DoubleSide }; this.farMat = lit({ dims, reach, castDir, colours: tex.colours, faces: tex.faces }, { name: 'treesFar', vertexShader: FAR_VERT(false), fragmentShader: FAR_FRAG, ...cover });
    this.castMat = new THREE.ShaderMaterial({ name: 'treesShade', glslVersion: THREE.GLSL3, side: THREE.DoubleSide, uniforms: { dims, reach, castDir, colours: tex.colours, wEye: { value: new THREE.Vector3() } }, vertexShader: FAR_VERT(true), fragmentShader: 'layout(location = 0) out highp vec4 outC; uniform sampler2D colours; varying vec2 vA; varying vec2 vB; varying float vMix; varying float vKeep; varying vec3 vRt; varying vec3 vFw; varying float vHue; varying vec3 vW; varying vec3 vS; void main() { if ( texture( colours, vA ).a < 0.45 ) discard; outC = vec4( 1.0 ); }' });
    this.nearSets = KINDS.map((K, k) => { const T = treeShape(k), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(T.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(T.nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T.uv, 2)); g.setAttribute('shade', new THREE.BufferAttribute(T.shade, 1)); g.setIndex(new THREE.BufferAttribute(T.index, 1));
      const a = new Float32Array(most * 4), b = new Float32Array(most * 3), i = instanced(g, 0, a, b), u = { reach, twigs: tex.twigs, bark: { value: new THREE.Vector3(...K.bark) }, twig: { value: K.bough } }, m = new THREE.Mesh(i, lit(u, { name: 'treesNear', vertexShader: NEAR_VERT, fragmentShader: NEAR_FRAG, ...cover })); m.frustumCulled = false; m.raycast = () => {}; m.name = 'treesNear'; m.renderOrder = 1; group.add(m); return { m, a, b, n: 0, most, g, u }; }); this.cover = cover; this.logs = null; this.gone = new Map();
  }
  plant(tile, woods, land, roads) {
    const R = rng((tile.x * 73856093) ^ (tile.z * 19349663)), A = [], B = [], q = {}, step = 4; let hi = -1e9, lo = 1e9; const sum = KINDS.reduce((s, k) => s + k.share, 0);
    for (let j = 0; j < 128; j++) for (let i = 0; i < 128; i++) {
      const w = woods[j * 128 + i]; if (!w) continue; const dark = (w & 15) / 15, light = (w >> 4) / 15, p = 0.56 * dark ** 0.8 + 0.26 * light; if (R() > p * this.much) { R(); R(); continue; }
      const x = tile.x + (i + R()) * step, z = tile.z + (j + R()) * step; roads.near(x, z, q); if (q.r && q.out < 2.6) continue; const y = land.height(x, z); if (!(y > 0)) continue;
      let k = KINDS.length - 1; if (R() < dark / (dark + light + 1e-6)) { let u = R() * sum; for (k = 0; k < KINDS.length - 1 && (u -= KINDS[k].share) > 0; k++); } A.push(x - tile.x, y, z - tile.z, 0.58 + 0.60 * R() ** 1.4); B.push(k, R() * 6.283, R()); if (y > hi) hi = y; if (y < lo) lo = y;
    }
    const n = A.length / 4, t = { ...tile, n, a: new Float32Array(A), b: new Float32Array(B), lo, key: `${tile.x},${tile.z}` }; if (!n) { this.tiles.set(`${tile.x},${tile.z}`, t); return; } for (let i = 0; i < n; i++) t.a[i * 4 + 1] -= lo;      // mixed order: fewer of them are still spread evenly
    for (let i = n - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); for (let c = 0; c < 4; c++) { const v = t.a[i * 4 + c]; t.a[i * 4 + c] = t.a[j * 4 + c]; t.a[j * 4 + c] = v; } for (let c = 0; c < 3; c++) { const v = t.b[i * 3 + c]; t.b[i * 3 + c] = t.b[j * 3 + c]; t.b[j * 3 + c] = v; } }
    for (const i of this.gone.get(t.key)?.keys() || []) t.a[i * 4 + 3] = 0;      // felled while you were here before
    const g = instanced(quad(), n, t.a, t.b); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(256, (hi - lo) / 2 + 9, 256), Math.hypot(366, (hi - lo) / 2 + 12)); const m = new THREE.Mesh(g, this.farMat); m.position.set(tile.x, lo, tile.z); m.name = 'treesFar'; m.raycast = () => {}; m.renderOrder = 1; m.userData.noDetailCull = true; this.group.add(m); t.mesh = m;
    // trunks by place, for `around`
    t.cells = new Map(); for (let i = 0; i < n; i++) { const c = (t.a[i * 4] >> 5) * 16 + (t.a[i * 4 + 2] >> 5); let L = t.cells.get(c); if (!L) t.cells.set(c, L = []); L.push(i); } this.tiles.set(`${tile.x},${tile.z}`, t); this.last[0] = 1e9;
  }
  fell(tile) { const k = `${tile.x},${tile.z}`, t = this.tiles.get(k); if (!t) return; if (t.mesh) { this.group.remove(t.mesh); t.mesh.geometry.dispose(); } this.tiles.delete(k); }
  around(x, z, r, fn) {
    for (let tz = Math.floor((z - r) / 512); tz <= Math.floor((z + r) / 512); tz++) for (let tx = Math.floor((x - r) / 512); tx <= Math.floor((x + r) / 512); tx++) { const t = this.tiles.get(`${tx * 512},${tz * 512}`); if (!t?.cells) continue; const X = x - t.x, Z = z - t.z;
      for (let i = Math.max(0, (X - r) >> 5); i <= Math.min(15, (X + r) >> 5); i++) for (let j = Math.max(0, (Z - r) >> 5); j <= Math.min(15, (Z + r) >> 5); j++) for (const q of t.cells.get(i * 16 + j) || []) { const dx = t.a[q * 4] - X, dz = t.a[q * 4 + 2] - Z; if (dx * dx + dz * dz < r * r) fn(t.x + t.a[q * 4], t.lo + t.a[q * 4 + 1], t.z + t.a[q * 4 + 2], t.a[q * 4 + 3], t.b[q * 3], t.b[q * 3 + 1], t.b[q * 3 + 2], t, q); } }
  }
  /** a tree that has been run into leaves the standing ones: from here on felling.js moves it and `lay` draws it */
  take(tile, i) { let G = this.gone.get(tile.key); if (!G) this.gone.set(tile.key, G = new Map()); G.set(i, tile.a[i * 4 + 3]); tile.a[i * 4 + 3] = 0; const at = tile.mesh?.geometry.attributes.at; if (at) { at.addUpdateRange(i * 4, 4); at.needsUpdate = true; } this.last[0] = 1e9; }
  /** all of them stand again */
  heal() { for (const [k, G] of this.gone) { const t = this.tiles.get(k); if (!t?.a) continue; for (const [i, w] of G) t.a[i * 4 + 3] = w; if (t.mesh) t.mesh.geometry.attributes.at.needsUpdate = true; } this.gone.clear(); this.last[0] = 1e9; if (this.logs) for (const s of this.logs) s.m.visible = false; }
  /** trees that lean, sway or lie: list from felling.js */
  lay(list, x, y, z) {
    if (!this.logs) { if (!list.length) return; const MOST = 64; this.logs = this.nearSets.map((s) => { const a = new Float32Array(MOST * 4), b = new Float32Array(MOST * 3), i = instanced(s.g, 0, a, b), lie = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4), cut = new THREE.InstancedBufferAttribute(new Float32Array(MOST * 4), 4); i.setAttribute('lie', lie); i.setAttribute('cut', cut); const m = new THREE.Mesh(i, lit(s.u, { name: 'treesDown', defines: { LOG: 1 }, vertexShader: NEAR_VERT, fragmentShader: NEAR_FRAG, ...this.cover })); m.frustumCulled = false; m.raycast = () => {}; m.name = 'treesDown'; m.renderOrder = 1; this.group.add(m); return { m, a, b, lie, cut, n: 0, MOST }; }); }
    const ox = Math.round(x), oy = Math.round(y), oz = Math.round(z), o = [0, 0, 0]; for (const s of this.logs) s.n = 0;
    const put = (t, px, py, pz, q, lo, hi, bx, bz) => { const s = this.logs[t.kind]; if (s.n >= s.MOST || Math.hypot(px - x, pz - z) > 260) return; const i = s.n++; s.a.set([px - ox, py - oy, pz - oz, t.scale], i * 4); s.b.set([t.kind, t.turn, t.hue], i * 3); s.lie.array.set(q, i * 4); s.cut.array.set([lo, hi, bx, bz], i * 4); };
    for (const t of list) { if (t.gone) continue; if (t.state === 'log') { const q = t.q, d = t.cut + t.mid; o[0] = 2 * (q[0] * q[1] - q[3] * q[2]) * d; o[1] = (1 - 2 * (q[0] * q[0] + q[2] * q[2])) * d; o[2] = 2 * (q[1] * q[2] + q[3] * q[0]) * d; put(t, t.c[0] - o[0], t.c[1] - o[1] + 0.25, t.c[2] - o[2], q, t.cut || -9, 99, 0, 0); if (t.stump !== null) { const e = t.stump / 2, k = Math.sin(e); put(t, t.x, t.y, t.z, [t.dz * k, 0, -t.dx * k, Math.cos(e)], -9, t.cut, 0, 0); } }
      else { const e = t.lean / 2, k = Math.sin(e); put(t, t.x, t.y, t.z, [t.dz * k, 0, -t.dx * k, Math.cos(e)], -9, 99, t.dx * t.bend, t.dz * t.bend); } }
    for (const s of this.logs) { s.m.position.set(ox, oy, oz); s.m.geometry.instanceCount = s.n; s.m.visible = s.n > 0; if (s.n) for (const k of ['at', 'how', 'lie', 'cut']) s.m.geometry.attributes[k].needsUpdate = true; }
  }
  walk(x, z) {
    if (Math.hypot(x - this.last[0], z - this.last[1]) < 4) return false; this.last = [x, z]; const S = this.nearSets; for (const s of S) s.n = 0; const ox = Math.round(x), oz = Math.round(z); let oy = null;
    this.around(x, z, this.near + 11, (a, y, c, scale, kind, turn, hue) => { const s = S[kind]; if (s.n >= s.most || !scale) return; oy ??= Math.round(y); const i = s.n++; s.a[i * 4] = a - ox; s.a[i * 4 + 1] = y - oy; s.a[i * 4 + 2] = c - oz; s.a[i * 4 + 3] = scale; s.b[i * 3] = kind; s.b[i * 3 + 1] = turn; s.b[i * 3 + 2] = hue; });
    for (const s of S) { s.m.position.set(ox, oy ?? 0, oz); s.m.geometry.instanceCount = s.n; s.m.visible = s.n > 0; const { at, how } = s.m.geometry.attributes; at.needsUpdate = how.needsUpdate = true; } return true;
  }
}
