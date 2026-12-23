// Propane flames of the cooktop: each port of a burner ring burns with a small, sharp light-blue cone inside a longer, hardly visible blue
// mantle that bends upward. They are drawn as soft strips that turn toward the camera, so they stay smooth at any distance, and their
// brightness is set for the picture: clear blue by lamplight, faint by day (user), never a white glare.
import * as THREE from 'three';
import { selfGain } from '../../../core/outgain.js';

const PORTS = 26, SEG = 9;

/** burners: [{ x, z }], y: height of the ports, r: radius of the ring. Returns { mesh, set(i, level), tick(t) } */
export function burnerFlames(burners, { y, r }) {
  const strip = new THREE.InstancedBufferGeometry(), pos = [], idx = [];
  for (let i = 0; i <= SEG; i++) for (const u of [-1, 1]) pos.push(u, i / SEG, 0);
  for (let i = 0; i < SEG; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  strip.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); strip.setIndex(idx);
  const base = [], dir = [], tag = [];
  burners.forEach((b, i) => { for (let k = 0; k < PORTS; k++) { const a = (k + 0.5) / PORTS * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); base.push(b.x + c * r, y, b.z + s * r); dir.push(c, 0, s); tag.push(i, (k * 0.618) % 1); } });
  strip.setAttribute('base', new THREE.InstancedBufferAttribute(new Float32Array(base), 3)); strip.setAttribute('dir', new THREE.InstancedBufferAttribute(new Float32Array(dir), 3)); strip.setAttribute('tag', new THREE.InstancedBufferAttribute(new Float32Array(tag), 2));
  strip.instanceCount = burners.length * PORTS;
  const uni = { level: { value: burners.map(() => 0) }, time: { value: 0 }, selfGain };
  const mat = new THREE.ShaderMaterial({
    name: 'burnerFlame', uniforms: uni, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    vertexShader: `attribute vec3 base, dir; attribute vec2 tag; uniform float level[ ${burners.length} ]; uniform float time; varying vec2 vF; varying float vL, vS;
      void main() {
        float f = level[ int( tag.x + 0.5 ) ], t = position.y, ph = tag.y * 6.2832;
        float flick = 1.0 + 0.10 * sin( time * 23.0 + ph * 3.0 ) + 0.07 * sin( time * 37.0 + ph * 7.0 );
        float len = ( 0.007 + 0.017 * f ) * flick;                                       // low: short stubs; high: about 24 mm
        vec3 p = base + dir * len * ( 0.80 * t - 0.22 * t * t ) + vec3( 0.0, len * ( 0.16 * t + 0.62 * t * t ), 0.0 );
        vec3 q = base + dir * len * ( 0.80 * ( t + 0.05 ) - 0.22 * ( t + 0.05 ) * ( t + 0.05 ) ) + vec3( 0.0, len * ( 0.16 * ( t + 0.05 ) + 0.62 * ( t + 0.05 ) * ( t + 0.05 ) ), 0.0 );
        p += dir.zyx * vec3( 1.0, 0.0, -1.0 ) * sin( time * 11.0 + ph * 2.0 ) * 0.0010 * t;
        vec4 mv = modelViewMatrix * vec4( p, 1.0 ); vec3 ax = ( modelViewMatrix * vec4( q - p, 0.0 ) ).xyz, sd = normalize( cross( ax, mv.xyz ) );
        mv.xyz += sd * position.x * 0.0052 * ( 0.55 + 0.75 * t );
        vF = vec2( position.x, t ); vL = f; vS = step( 0.02, f ); gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float selfGain; varying vec2 vF; varying float vL, vS;
      void main() {
        if ( vS < 0.5 ) discard;
        float u = abs( vF.x ), t = vF.y, w = 1.0 / ( 0.55 + 0.75 * t );
        float cone = smoothstep( 0.0, 0.16, 0.46 * ( 1.0 - t / 0.50 ) * w - u ) * smoothstep( 0.0, 0.05, t );                   // sharp inner cone
        float rim = cone * ( 0.55 + 0.45 * smoothstep( 0.24, 0.02, 0.46 * ( 1.0 - t / 0.50 ) * w - u ) );                       // brightest along its skin
        float mantle = exp( - pow( u / ( 0.62 * sqrt( max( 1.0 - t, 0.0 ) ) + 0.05 ), 2.0 ) * 1.8 ) * pow( 1.0 - t, 0.9 ) * smoothstep( 0.0, 0.10, t );
        vec3 c = vec3( 0.16, 0.46, 1.00 ) * rim * 0.85 + vec3( 0.035, 0.085, 0.62 ) * mantle * 0.55 + vec3( 0.16, 0.05, 0.40 ) * mantle * t * 0.35;
        gl_FragColor = vec4( c * selfGain * ( 0.75 + 0.25 * vL ), 1.0 );
      }`,
  });
  const mesh = new THREE.Mesh(strip, mat); mesh.name = 'burnerFlames'; mesh.frustumCulled = false; mesh.userData.noPick = true; mesh.renderOrder = 4; mesh.visible = false;
  return { mesh, set(i, v) { uni.level.value[i] = v; mesh.visible = uni.level.value.some((q) => q > 0.02); }, tick(t) { uni.time.value = t; } };
}
