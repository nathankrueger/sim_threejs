// Soft shadow in corners and under things (three's GTAO), the same picture for about half the work.
//   three works out which way the surface faces from the depth picture (9 reads) again for every one of the 12 neighbours it smooths over. Here that is
//   done once per pixel and kept in a picture of its own. And positions come from the two numbers of the lens that matter instead of whole matrices.
//   The search for corners reads the depth at 24 places all over the picture for every pixel. From a depth buffer that is slow (its memory is packed for the
//   test it was made for); from a plain picture of the same numbers it takes less than half the time, copying included.
//   The last step also does what used to be a pass of its own: no NaN or infinite pixels, and the white balance.
import * as THREE from 'three';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { GTAOShader } from 'three/addons/shaders/GTAOShader.js';

const put = (s, a, b) => { if (!s.includes(a)) throw new Error('ao.js: three.js has changed: ' + a.slice(0, 60)); return s.replace(a, b); };
const VIEW = /vec3 getViewPosition\([^{]*\{[\s\S]*?\n\t\t\}/, FAST = `vec3 getViewPosition( const in vec2 screenPosition, const in float depth ) {
	vec3 n = vec3( screenPosition, depth ) * 2.0 - 1.0; float w = cameraProjectionMatrixInverse[ 2 ][ 3 ] * n.z + cameraProjectionMatrixInverse[ 3 ][ 3 ];
	return vec3( cameraProjectionMatrixInverse[ 0 ][ 0 ] * n.x, cameraProjectionMatrixInverse[ 1 ][ 1 ] * n.y, -1.0 ) / w;
}`;
/** three's own check: a bit-level test the driver cannot optimise away. NaN → 0, infinite → 30000 */
export const CLEAN = `float fixv(float x) { uint b = floatBitsToUint(x);
	if ((b & 0x7f800000u) == 0x7f800000u) return ((b & 0x007fffffu) != 0u || (b & 0x80000000u) != 0u) ? 0.0 : 3.0e4;
	return clamp(x, 0.0, 3.0e4); }
vec3 develop(vec3 c, vec4 wb) { c *= wb.rgb; float l = dot(c, vec3(0.2126, 0.7152, 0.0722)); return c * (1.0 + wb.w / (l + wb.w + 1.0e-7)); }`;      // white balance, and up to twice the light in the shadows

export class AmbientPass extends GTAOPass {
  constructor(scene, camera, w, h, { depthTexture, whiteBalance, canFloat = false }) {
    super(scene, camera, w, h, { depthTexture });
    this.normalTarget = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
    const quad = { depthTest: false, depthWrite: false, blending: THREE.NoBlending, vertexShader: GTAOShader.vertexShader }, g = this.gtaoMaterial, p = this.pdMaterial;
    for (const m of [g, p]) { if (!VIEW.test(m.fragmentShader)) throw new Error('ao.js: three.js has changed'); m.fragmentShader = m.fragmentShader.replace(VIEW, FAST); m.defines.NORMAL_VECTOR_TYPE = 2; m.uniforms.tNormal.value = this.normalTarget.texture; m.needsUpdate = true; }
    g.fragmentShader = put(g.fragmentShader, 'vec4 sampleClipPos = cameraProjectionMatrix * vec4(sampleViewPos, 1.);\n\t\t\tvec2 sampleUv = sampleClipPos.xy / sampleClipPos.w * 0.5 + 0.5;',
      'vec2 sampleUv = vec2( cameraProjectionMatrix[ 0 ][ 0 ], cameraProjectionMatrix[ 1 ][ 1 ] ) * sampleViewPos.xy / - sampleViewPos.z * 0.5 + 0.5;');
    this.plainDepth = canFloat ? new THREE.WebGLRenderTarget(w, h, { type: THREE.FloatType, format: THREE.RedFormat, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }) : null;
    this.copyMat = new THREE.ShaderMaterial({ ...quad, uniforms: { tDepth: { value: depthTexture } }, fragmentShader: 'uniform highp sampler2D tDepth; void main() { gl_FragColor = vec4( texelFetch( tDepth, ivec2( gl_FragCoord.xy ), 0 ).r ); }' });
    const head = g.fragmentShader.slice(0, g.fragmentShader.indexOf('void main()'));
    this.normalMat = new THREE.ShaderMaterial({ ...quad, defines: { ...g.defines, NORMAL_VECTOR_TYPE: 0 }, uniforms: { tDepth: { value: depthTexture }, cameraProjectionMatrixInverse: g.uniforms.cameraProjectionMatrixInverse }, fragmentShader: head + 'void main() { gl_FragColor = vec4( computeNormalFromDepth( vUv ), 1.0 ); }' });
    this.lastMat = new THREE.ShaderMaterial({ ...quad, uniforms: { tDiffuse: { value: null }, tAO: { value: this.pdRenderTarget.texture }, intensity: { value: 1 }, wb: { value: whiteBalance } },
      fragmentShader: `varying vec2 vUv; uniform sampler2D tDiffuse, tAO; uniform float intensity; uniform vec4 wb;\n${CLEAN}
        void main() { vec4 c = texture2D( tDiffuse, vUv ); gl_FragColor = vec4( develop( vec3( fixv( c.r ), fixv( c.g ), fixv( c.b ) ), wb ) * mix( vec3( 1.0 ), texture2D( tAO, vUv ).rgb, intensity ), 1.0 ); }` });
    this.lastMat.uniforms.wb.value = whiteBalance; this.lastMat.uniforms.tAO.value = this.pdRenderTarget.texture;
  }
  /** the depth of the picture that is being worked on (it changes between two buffers) */
  set depth(t) { this.depthTexture = this.copyMat.uniforms.tDepth.value = t; const q = this.plainDepth?.texture || t; this.gtaoMaterial.uniforms.tDepth.value = this.pdMaterial.uniforms.tDepth.value = this.normalMat.uniforms.tDepth.value = q; }
  render(renderer, writeBuffer, readBuffer) {
    const u = this.gtaoMaterial.uniforms, c = this.camera; u.cameraNear.value = c.near; u.cameraFar.value = c.far; u.cameraProjectionMatrix.value.copy(c.projectionMatrix); u.cameraProjectionMatrixInverse.value.copy(c.projectionMatrixInverse); u.cameraWorldMatrix.value.copy(c.matrixWorld);
    this.pdMaterial.uniforms.cameraProjectionMatrixInverse.value.copy(c.projectionMatrixInverse);
    if (this.plainDepth) this._renderPass(renderer, this.copyMat, this.plainDepth);
    this._renderPass(renderer, this.normalMat, this.normalTarget);
    this._renderPass(renderer, this.gtaoMaterial, this.gtaoRenderTarget, 0xffffff, 1.0);
    this._renderPass(renderer, this.pdMaterial, this.pdRenderTarget, 0xffffff, 1.0);
    this.lastMat.uniforms.tDiffuse.value = readBuffer.texture; this.lastMat.uniforms.intensity.value = this.blendIntensity;
    this._renderPass(renderer, this.lastMat, this.renderToScreen ? null : writeBuffer);
  }
  setSize(w, h) { super.setSize(w, h); this.normalTarget?.setSize(w, h); this.plainDepth?.setSize(w, h); }
  dispose() { super.dispose(); this.normalTarget.dispose(); this.plainDepth?.dispose(); this.copyMat.dispose(); this.normalMat.dispose(); this.lastMat.dispose(); }
}
