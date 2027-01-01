// What the truck leaves behind: dust that boils up behind the wheels on gravel and earth, hangs in the air, drifts and thins out; and the tracks of its six tyres in loose ground, with skid marks on asphalt.
//   new Trail(world)     .step(dt, vehicle) every frame     .lift() the truck has been put somewhere else: no track from there to here
import * as THREE from 'three';
import { LIGHT_GLSL, PLACE, lit } from './light.js';

const PUFFS = 420, MARKS = 1500, WIDE = 0.205;
const DUST_VERT = `${PLACE}
attribute vec4 at; attribute vec4 how; varying vec2 vU; varying float vA; varying float vSeed;      // at: place and size, how: share of its life, thickness, turn, seed
void main() { float t = how.x; if ( t >= 1.0 || how.y <= 0.0 ) { gl_Position = vec4( 0.0, 0.0, - 2.0, 1.0 ); return; } vec4 o = modelMatrix * vec4( at.xyz, 1.0 ); mat3 back = transpose( mat3( modelMatrix ) ); float c = cos( how.z ), s = sin( how.z ), r = at.w; vec2 q = mat2( c, s, - s, c ) * position.xy * r;
  vec4 v = viewMatrix * o; v.xy += q; vU = position.xy; vSeed = how.w; vS = o.xyz + vec3( viewMatrix[ 0 ][ 0 ], viewMatrix[ 1 ][ 0 ], viewMatrix[ 2 ][ 0 ] ) * q.x + vec3( viewMatrix[ 0 ][ 1 ], viewMatrix[ 1 ][ 1 ], viewMatrix[ 2 ][ 1 ] ) * q.y; vW = back * ( o.xyz - cameraPosition );
  // vS for every pixel: what of a puff would hang inside the cab is cut out of it, windows down or not
  vA = how.y * smoothstep( 0.0, 0.06, t ) * pow( 1.0 - t, 1.6 ) * smoothstep( 1.2, 9.0, length( vW ) ); gl_Position = projectionMatrix * v; }`;
const DUST_FRAG = `${LIGHT_GLSL}
varying vec2 vU; varying float vA; varying float vSeed; uniform sampler2D cloud;
void main() { float r = length( vU ); if ( r > 1.0 || wAboard() ) discard; float n = texture( cloud, vU * 0.21 + vSeed ).g * 0.6 + texture( cloud, vU * 0.47 - vSeed * 1.7 ).g * 0.4, a = smoothstep( 1.0, 0.15, r + ( n - 0.16 ) * 2.4 ) * vA; if ( a < 0.004 ) discard;
  vec3 v = normalize( vW ); float fwd = pow( max( 0.0, dot( v, wSun ) ), 3.0 ); vec3 own = vSeed > 45.0 ? vec3( 0.78, 0.80, 0.82 ) : vec3( 0.50, 0.43, 0.335 ), l = own * ( wSunC * ( 0.42 + 0.55 * fwd ) * mix( 1.0, wSunny( vec3( 0.0, 1.0, 0.0 ) ), 0.7 ) + wSky * 0.80 + wGround ) + own * wLamps( - v, 1.0 ); outC = vec4( wAir( l ), a ); }`;
const MARK_VERT = `${PLACE}
attribute vec4 mark; varying vec3 vM; varying float vL;      // mark: across −1…1, metres along, strength, kind (0 loose ground, 1 rubber on asphalt)
void main() { vM = mark.xyz; vL = mark.w; vec4 s = modelMatrix * vec4( position, 1.0 ); vS = s.xyz; vW = transpose( mat3( modelMatrix ) ) * ( s.xyz - cameraPosition ); gl_Position = projectionMatrix * viewMatrix * s; }`;
const MARK_FRAG = `${LIGHT_GLSL}
varying vec3 vM; varying float vL;
void main() { float x = vM.x, a = abs( x ), d = length( vW ), k = vM.z; if ( k < 0.02 ) discard; float fine = 1.0 - smoothstep( 9.0, 34.0, d ), rim = smoothstep( 0.70, 0.86, a ) * ( 1.0 - smoothstep( 0.90, 1.0, a ) ), bed = 1.0 - smoothstep( 0.74, 0.92, a );
  // three grooves along the tread and the blocks between them, pressed into the dust
  float lug = smoothstep( 0.30, 0.42, abs( fract( vM.y / 0.042 + ( a > 0.52 ? 0.25 : 0.0 ) + x * 0.6 ) - 0.5 ) ), groove = smoothstep( 0.10, 0.04, min( abs( a - 0.30 ), abs( a - 0.02 ) ) ); vec3 c; float al;
  if ( vL < 0.5 ) { float dent = mix( 0.42, clamp( 0.62 - 0.45 * groove - 0.35 * lug, 0.0, 1.0 ), fine ); c = mix( vec3( 0.120, 0.100, 0.076 ), vec3( 0.36, 0.315, 0.25 ), clamp( rim * 1.1 + 0.18 * lug * fine, 0.0, 1.0 ) ); al = k * ( bed * dent * 0.62 + rim * 0.42 ); }
  else { c = vec3( 0.012 ); al = k * bed * ( 0.60 - 0.30 * groove * fine ); }
  al *= 1.0 - smoothstep( 55.0, 95.0, d ); if ( al < 0.01 ) discard; float s = wSunny( vec3( 0.0, 1.0, 0.0 ) ); outC = vec4( wAir( wLit( c, vec3( 0.0, 1.0, 0.0 ), s, wOpen(), 0.0 ) ), al ); }`;

export class Trail {
  constructor(world) {
    this.world = world; const lite = world.lite, n = this.puffs = lite ? 160 : PUFFS, m = this.marks = lite ? 500 : MARKS, tex = world.terrain.tex;
    { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; this.at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); this.how = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); g.setAttribute('at', this.at); g.setAttribute('how', this.how);
      const o = this.dust = new THREE.Mesh(g, lit({ cloud: tex.dDirt }, { name: 'dust', vertexShader: DUST_VERT, fragmentShader: DUST_FRAG, transparent: true, depthWrite: false })); o.renderOrder = 9; o.name = 'dust'; this.P = Array.from({ length: n }, () => ({ t: 1, life: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r: 0.3, grow: 1, a: 0, turn: 0, spin: 0, seed: 0 })); this.next = 0; }
    { const g = new THREE.BufferGeometry(); this.pos = new THREE.BufferAttribute(new Float32Array(m * 4 * 3), 3); this.mark = new THREE.BufferAttribute(new Float32Array(m * 4 * 4), 4); g.setAttribute('position', this.pos); g.setAttribute('mark', this.mark); const I = new Uint16Array(m * 6); for (let i = 0; i < m; i++) I.set([0, 1, 2, 1, 3, 2].map((k) => i * 4 + k), i * 6); g.setIndex(new THREE.BufferAttribute(I, 1));
      const o = this.tracks = new THREE.Mesh(g, lit({}, { name: 'tracks', vertexShader: MARK_VERT, fragmentShader: MARK_FRAG, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })); o.renderOrder = 3; o.name = 'tracks'; this.here = 0; this.last = Array.from({ length: 6 }, () => null); }
    for (const o of [this.dust, this.tracks]) { o.frustumCulled = false; o.raycast = () => {}; world.frame.add(o); } this.origin = null; this.owed = 0; this.g = {};
  }
  lift() { this.last.fill(null); for (const p of this.P) p.t = 1; }
  /** steam: white, not dust */
  puff(x, y, z, vx, vy, vz, r, a, life, steam = false) { const p = this.P[this.next]; this.next = (this.next + 1) % this.puffs; Object.assign(p, { t: 0, life, x, y, z, vx, vy, vz, r, grow: 1.1 + Math.random() * 0.9, a, turn: Math.random() * 6.28, spin: (Math.random() - 0.5) * 0.5, seed: Math.random() * 7 + (steam ? 50 : 0) }); }
  step(dt, v) {
    if (!this.origin || Math.hypot(v.p[0] - this.origin[0], v.p[2] - this.origin[2]) > 900) { this.origin = v.p.map(Math.round); for (const o of [this.dust, this.tracks]) o.position.set(...this.origin); this.mark.array.fill(0); this.mark.needsUpdate = true; this.lift(); }
    const O = this.origin, s = Math.abs(v.speed), T = v.tyres, rnd = () => Math.random() - 0.5;
    // ---- tracks: a new piece for every 35 cm of each tyre
    for (let i = 0; i < 6; i++) {
      const t = T[i], loose = t.kind !== 'asphalt', skid = Math.min(1, Math.max(0, t.over - 0.9)) * Math.min(1, Math.abs(t.slide) / 2 + 0.3); if (!t.on || (!loose && skid < 0.15)) { this.last[i] = null; continue; } const k = loose ? Math.min(0.95, 0.55 + 0.5 * skid) : 0.85 * skid, l = this.last[i]; if (!l) { this.last[i] = { x: t.x, z: t.z, s: 0, a: -1 }; continue; }
      const dx = t.x - l.x, dz = t.z - l.z, d = Math.hypot(dx, dz); if (d < 0.35) continue; if (d > 4) { this.last[i] = { x: t.x, z: t.z, s: 0, a: -1 }; continue; }
      const nx = -dz / d * WIDE * 0.5 * (1 + 0.6 * skid), nz = dx / d * WIDE * 0.5 * (1 + 0.6 * skid), h = (x, z) => this.world.ground(x, z, this.g).h + 0.012, A = this.pos.array, B = this.mark.array, q = this.here; this.here = (q + 1) % this.marks; const put = (c, x, z, side, along, y) => { const o = (q * 4 + c) * 3, w = (q * 4 + c) * 4; A[o] = x - O[0]; A[o + 1] = y - O[1]; A[o + 2] = z - O[2]; B[w] = side; B[w + 1] = along; B[w + 2] = k; B[w + 3] = loose ? 0 : 1; };
      const joined = l.a >= 0, x0 = joined ? l.x0 : l.x - nx, z0 = joined ? l.z0 : l.z - nz, x1 = joined ? l.x1 : l.x + nx, z1 = joined ? l.z1 : l.z + nz; put(0, x0, z0, -1, l.s, h(x0, z0)); put(1, x1, z1, 1, l.s, h(x1, z1)); put(2, t.x - nx, t.z - nz, -1, l.s + d, h(t.x - nx, t.z - nz)); put(3, t.x + nx, t.z + nz, 1, l.s + d, h(t.x + nx, t.z + nz));
      this.last[i] = { x: t.x, z: t.z, s: (l.s + d) % 84, a: q, x0: t.x - nx, z0: t.z - nz, x1: t.x + nx, z1: t.z + nz }; this.pos.addUpdateRange(q * 12, 12); this.mark.addUpdateRange(q * 16, 16); this.pos.needsUpdate = this.mark.needsUpdate = true;
    }
    // ---- dust: grows with the square of the speed; spinning and sliding wheels throw up more
    let wild = 0; for (const t of T) if (t.on && t.kind !== 'asphalt') wild += 1 / 6 * (t.kind === 'gravel' ? 1 : 0.55); const slip = T.reduce((m, t) => Math.max(m, t.on && t.kind !== 'asphalt' ? Math.min(1, Math.abs(t.slide) / 5) : 0), 0), rate = wild * (Math.min(1, s / 17) ** 1.7 * 34 + slip * 40) * (this.world.lite ? 0.45 : 1); this.owed = Math.min(12, this.owed + rate * dt);
    while (this.owed >= 1) { this.owed--; const i = 2 + Math.floor(Math.random() * 4), t = Math.random() < 0.14 ? T[Math.random() < 0.5 ? 0 : 1] : T[i]; if (!t.on || t.kind === 'asphalt') continue; const back = 0.4 + Math.random() * 0.9, up = 0.5 + Math.random() * 1.0; this.puff(t.x - v.R[0] * back + rnd() * 0.5, t.y + 0.15, t.z - v.R[6] * back + rnd() * 0.5, v.v[0] * 0.24 + rnd() * 1.4, up, v.v[2] * 0.24 + rnd() * 1.4, 0.35 + Math.random() * 0.3, (0.10 + 0.20 * Math.min(1, s / 18) + 0.16 * slip) * (0.7 + 0.6 * Math.random()), 3.2 + Math.random() * 4.5); }
    let any = false; const A = this.at.array, H = this.how.array; for (let i = 0; i < this.puffs; i++) { const p = this.P[i]; if (p.t >= 1) { if (H[i * 4] < 1) { H[i * 4] = 1; any = true; } continue; } any = true; p.t += dt / p.life; const f = Math.exp(-dt * 1.25); p.vx = p.vx * f + 0.9 * (1 - f); p.vz = p.vz * f + 0.35 * (1 - f); p.vy = p.vy * Math.exp(-dt * 1.0) + 0.05 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.grow * dt * (p.t < 0.3 ? 1.35 : 0.5); p.turn += p.spin * dt; const o = i * 4; A[o] = p.x - O[0]; A[o + 1] = p.y - O[1] + p.r * 0.45; A[o + 2] = p.z - O[2]; A[o + 3] = p.r; H[o] = Math.min(1, p.t); H[o + 1] = p.a; H[o + 2] = p.turn; H[o + 3] = p.seed; }
    if (any) this.at.needsUpdate = this.how.needsUpdate = true; this.dust.visible = any;
  }
}
