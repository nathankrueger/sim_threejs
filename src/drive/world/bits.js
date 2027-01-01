// Small broken stuff of a crash: glass, lamp and paint chips. They fly, tumble, and lie where they fall for a while.
//   new Bits(world)    .add(x, y, z, vx, vy, vz, kind)    .step(dt)    .clear()
import * as THREE from 'three';
import { LIGHT_GLSL, PLACE, lit } from './light.js';

const KIND = { glass: [0.24, 0.31, 0.31, 1.0, 0.008], lamp: [0.34, 0.36, 0.38, 0.9, 0.013], paint: [0.010, 0.022, 0.075, 0.6, 0.017], white: [0.66, 0.66, 0.63, 0.25, 0.020] };
const VERT = `${PLACE}
attribute vec4 at; attribute vec4 lie; attribute vec4 tint; varying vec3 vN; varying vec4 vTint;
void main() { if ( at.w <= 0.0 ) { gl_Position = vec4( 0.0, 0.0, - 2.0, 1.0 ); return; } vec3 p = position * at.w; p += 2.0 * cross( lie.xyz, cross( lie.xyz, p ) + lie.w * p ); vN = vec3( 0.0, 1.0, 0.0 ); vN += 2.0 * cross( lie.xyz, cross( lie.xyz, vN ) + lie.w * vN ); vTint = tint;
  vec4 s = modelMatrix * vec4( at.xyz + p, 1.0 ); vS = s.xyz; vW = transpose( mat3( modelMatrix ) ) * ( s.xyz - cameraPosition ); gl_Position = projectionMatrix * viewMatrix * s; }`;
const FRAG = `${LIGHT_GLSL}
varying vec3 vN; varying vec4 vTint;
void main() { if ( wAboard() ) discard; vec3 v = normalize( vW ), n = normalize( vN ); if ( dot( n, v ) > 0.0 ) n = - n; float s = wSunny( n ), g = pow( max( 0.0, dot( reflect( v, n ), wSun ) ), 60.0 ) * 9.0; outC = vec4( wAir( wLit( vTint.rgb, n, s, wOpen(), 0.2 ) + vTint.a * ( wSunC * g * s + wSky * 0.10 ) ), 1.0 ); }`;
export class Bits {
  constructor(world, most = 420) {
    this.world = world; this.most = most; this.next = 0; this.P = Array.from({ length: most }, () => ({ on: false })); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, 0, -0.6, 0.9, 0, -0.8, 0.5, 0, 1]), 3)); g.instanceCount = most;
    for (const [k, n] of [['at', 4], ['lie', 4], ['tint', 4]]) g.setAttribute(k, this[k] = new THREE.InstancedBufferAttribute(new Float32Array(most * n), n)); const o = this.mesh = new THREE.Mesh(g, lit({}, { name: 'bits', vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide })); o.name = 'bits'; o.frustumCulled = false; o.raycast = () => {}; o.renderOrder = 1; o.visible = false; world.frame.add(o); this.origin = [0, 0, 0]; this.g = {};
  }
  clear() { for (const p of this.P) p.on = false; this.mesh.visible = false; }
  add(x, y, z, vx, vy, vz, kind) {
    const K = KIND[kind] || KIND.paint, i = this.next; this.next = (i + 1) % this.most; if (!this.mesh.visible) { this.origin = [x, y, z].map(Math.round); this.mesh.position.set(...this.origin); this.at.array.fill(0); this.mesh.visible = true; }
    const a = Math.random() * 6.28, b = Math.acos(2 * Math.random() - 1), s = Math.sin(b); Object.assign(this.P[i], { on: true, x, y, z, vx, vy, vz, r: K[4] * (0.5 + 1.1 * Math.random()), q: [s * Math.cos(a), s * Math.sin(a), Math.cos(b), 0], ax: [Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5].map((q) => q * 26), age: 0, still: false }); this.tint.array.set([K[0] * (0.8 + 0.4 * Math.random()), K[1], K[2], K[3]], i * 4); this.tint.needsUpdate = true;
  }
  step(dt) {
    if (!this.mesh.visible) return; let any = false; const A = this.at.array, L = this.lie.array, O = this.origin; for (let i = 0; i < this.most; i++) {
      const p = this.P[i]; if (!p.on) { A[i * 4 + 3] = 0; continue; } any = true; p.age += dt; if (p.age > 90) { p.on = false; continue; } if (!p.still) {
        p.vy -= 9.81 * dt; const f = Math.exp(-dt * 0.25); p.vx *= f; p.vz *= f; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; const [x, y, z, w] = p.q, [a, b, c] = p.ax, h = dt / 2; p.q = [x + h * (a * w + b * z - c * y), y + h * (b * w + c * x - a * z), z + h * (c * w + a * y - b * x), w - h * (a * x + b * y + c * z)]; const l = 1 / Math.hypot(...p.q); p.q = p.q.map((q) => q * l);
        const g = this.world.ground(p.x, p.z, this.g); if (p.y < g.h + 0.006) { p.y = g.h + 0.006; if (Math.abs(p.vy) < 0.7 && Math.hypot(p.vx, p.vz) < 0.8) { p.still = true; const t = Math.random() * 6.28, k = (Math.random() - 0.5) * 0.5; p.q = [Math.sin(k), Math.sin(t / 2) * Math.cos(k), 0, Math.cos(t / 2) * Math.cos(k)]; } p.vy = Math.abs(p.vy) * 0.28; p.vx *= 0.55; p.vz *= 0.55; p.ax = p.ax.map((q) => q * 0.6); } }
      const o = i * 4; A[o] = p.x - O[0]; A[o + 1] = p.y - O[1]; A[o + 2] = p.z - O[2]; A[o + 3] = p.r; L.set(p.q, o);
    }
    this.at.needsUpdate = this.lie.needsUpdate = true; if (!any) this.mesh.visible = false;
  }
}
