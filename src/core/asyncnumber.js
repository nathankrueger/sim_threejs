// A number from the graphics chip without waiting for it. Every way of reading pixels back (also the "asynchronous" ones) makes the page stand still
// until the chip has worked off all it was given, a frame or two. The answer to "was anything drawn?" comes back without that. So the number is drawn
// bit by bit: 14 or 16 single pixels, each only there if its bit is set, each with a question around it. The answers arrive a frame or two later.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

export class AsyncNumber {
  /** glsl: declarations and `float value()`; lo…hi: the range it can have */
  constructor(renderer, glsl, uniforms, { lo = 0, hi = 1, bits = 14 } = {}) {
    Object.assign(this, { renderer, lo, hi, bits, max: 2 ** bits - 1, asked: null }); this.gl = renderer.getContext(); this.q = Array.from({ length: bits }, () => this.gl.createQuery());
    this.rt = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.mat = new THREE.ShaderMaterial({ uniforms: { ...uniforms, bit: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'void main() { gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: `uniform int bit;\n${glsl}\nvoid main() { int n = int( clamp( ( value() - ( ${lo.toFixed(4)} ) ) / ${(hi - lo).toFixed(4)}, 0.0, 1.0 ) * ${this.max.toFixed(1)} + 0.5 ); if ( ( ( n >> bit ) & 1 ) == 0 ) discard; gl_FragColor = vec4( 1.0 ); }` });
    this.quad = new FullScreenQuad(this.mat); this.uniforms = this.mat.uniforms;
  }
  /** asks; `then` gets the number, from poll() */
  ask(then) {
    const { gl, renderer: r } = this; if (this.asked) return false; const was = r.getRenderTarget(), face = r.getActiveCubeFace(), mip = r.getActiveMipmapLevel(), clear = r.autoClear; r.autoClear = false; r.setRenderTarget(this.rt);
    for (let k = 0; k < this.bits; k++) { this.uniforms.bit.value = k; gl.beginQuery(gl.ANY_SAMPLES_PASSED, this.q[k]); this.quad.render(r); gl.endQuery(gl.ANY_SAMPLES_PASSED); }
    r.setRenderTarget(was, face, mip); r.autoClear = clear; this.asked = then; return true;
  }
  /** once a frame: has the answer come? */
  poll() {
    const { gl } = this; if (!this.asked || !gl.getQueryParameter(this.q[this.bits - 1], gl.QUERY_RESULT_AVAILABLE)) return;
    let n = 0; for (let k = 0; k < this.bits; k++) if (gl.getQueryParameter(this.q[k], gl.QUERY_RESULT)) n |= 1 << k;
    const then = this.asked; this.asked = null; then(this.lo + n / this.max * (this.hi - this.lo));
  }
}
