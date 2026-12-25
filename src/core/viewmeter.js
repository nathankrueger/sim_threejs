// Exposure meter that looks at the picture, like a phone camera: every few frames the HDR image (before
// exposure) is squeezed to 24×16, its brightness written as 8-bit log2 (works on every phone), and its
// centre-weighted mean fetched without holding up the page (asyncnumber.js). `value` = centre-weighted log-average luminance.
import * as THREE from 'three';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
import { AsyncNumber } from './asyncnumber.js';

const W = 24, H = 16, LO = -10, SPAN = 20;          // log2 range covered by a byte

export class ViewMeterPass extends Pass {
  constructor(every = 4) {
    super();
    this.needsSwap = false; this.every = every; this.n = 0; this.value = null; this.bright = null;      // bright: only an eighth of the picture is brighter than this
    this.rt = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false });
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
  }
  render(renderer, writeBuffer, readBuffer) { if (this.paused) return;      // measure.js
    const meter = this.meter ||= new AsyncNumber(renderer, `uniform sampler2D small; uniform float part;
      float over(float t) { float s = 0.0, k = 0.0; for ( int y = 0; y < ${H}; y ++ ) for ( int x = 0; x < ${W}; x ++ ) { k += 1.0; s += step( t, texelFetch( small, ivec2( x, y ), 0 ).r ); } return s / k; }
      float value() { if ( part > 0.0 ) { float a = 0.0, b = 1.0; for ( int i = 0; i < 9; i ++ ) { float m = ( a + b ) * 0.5; if ( over( m ) > part ) a = m; else b = m; } return a; }
        float s = 0.0, k = 0.0; for ( int y = 0; y < ${H}; y ++ ) for ( int x = 0; x < ${W}; x ++ ) {
        vec2 p = ( vec2( float( x ), float( y ) ) + 0.5 ) / vec2( ${W}.0, ${H}.0 ) * 2.0 - 1.0; float w = exp( -1.1 * dot( p, p ) ); s += w * texelFetch( small, ivec2( x, y ), 0 ).r; k += w; } return s / k; }`, { small: { value: this.rt.texture }, part: { value: 0 } });
    meter.poll(); if (meter.asked || this.n++ % this.every) return;
    this.mat.uniforms.tDiffuse.value = readBuffer.texture;
    renderer.setRenderTarget(this.rt); this.quad.render(renderer);
    const hi = (this.turn = !this.turn); meter.uniforms.part.value = hi ? 0.125 : 0;                        // the two numbers take turns
    meter.ask((x) => { this[hi ? 'bright' : 'value'] = 2 ** (x * SPAN + LO); });
  }
  dispose() { this.rt.dispose(); this.mat.dispose(); this.quad.dispose(); }
}
