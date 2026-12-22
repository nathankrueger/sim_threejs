// Exposure meter that looks at the picture, like a phone camera: every few frames the HDR image (before
// exposure) is squeezed to 24×16, its brightness written as 8-bit log2 (works on every phone), and read
// back without stalling the GPU. `value` = centre-weighted log-average luminance.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const W = 24, H = 16, LO = -10, SPAN = 20;          // log2 range covered by a byte

export class ViewMeterPass extends Pass {
  constructor(every = 6) {
    super();
    this.needsSwap = false; this.every = every; this.n = 0; this.pending = false; this.value = null;
    this.rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
    this.buf = new Uint8Array(W * H * 4);
    this.mat = new THREE.ShaderMaterial({
      uniforms: { tDiffuse: { value: null } }, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
      fragmentShader: `uniform sampler2D tDiffuse; varying vec2 vUv;
        void main() { float s = 0.0;
          for ( int j = 0; j < 4; j ++ ) for ( int i = 0; i < 4; i ++ ) {
            vec2 o = ( ( vec2( float( i ), float( j ) ) + 0.5 ) / 4.0 - 0.5 ) / vec2( ${W}.0, ${H}.0 );
            vec3 c = clamp( texture2D( tDiffuse, vUv + o ).rgb, vec3( 0.0 ), vec3( 1.0e3 ) );
            s += log2( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) + 1.0e-3 ); }
          gl_FragColor = vec4( vec3( clamp( ( s / 16.0 - ( ${LO}.0 ) ) / ${SPAN}.0, 0.0, 1.0 ) ), 1.0 ); }`,
    });
    this.quad = new FullScreenQuad(this.mat);
    this.weights = Array.from({ length: W * H }, (_, i) => { const x = ((i % W) + 0.5) / W * 2 - 1, y = (Math.floor(i / W) + 0.5) / H * 2 - 1; return Math.exp(-1.1 * (x * x + y * y)); });
  }
  render(renderer, writeBuffer, readBuffer) {
    if (this.pending || this.n++ % this.every) return;
    this.mat.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.rt); this.quad.render(renderer);
    this.pending = true;
    renderer.readRenderTargetPixelsAsync(this.rt, 0, 0, W, H, this.buf).then(() => {
      let s = 0, k = 0; for (let i = 0; i < W * H; i++) { const w = this.weights[i]; s += w * (this.buf[i * 4] / 255 * SPAN + LO); k += w; }
      this.value = 2 ** (s / k); this.pending = false;
    }, () => { this.enabled = false; });           // no readback on this device: keep the room's base exposure
  }
  dispose() { this.rt.dispose(); this.mat.dispose(); this.quad.dispose(); }
}
