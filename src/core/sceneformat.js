// The numbers of the pictures the scene is drawn into. Four samples a pixel of four half-precision numbers are 32 bytes for every pixel, written and read again in every picture, and that
// was half of the time the scene took. Red, green and blue packed into 4 bytes hold the same range of brightness, rounded to 1/128 of the value (blue to 1/64): less than one of the 255 steps
// of the screen. Nothing reads the opacity of the finished scene. 3 of 25 ms a picture.
import * as THREE from 'three';

let packed = null;
/** options for new THREE.WebGLRenderTarget */
export function sceneFormat(renderer) {
  packed ??= renderer.extensions.has('EXT_color_buffer_float') && !new URLSearchParams(location.search).has('nopack');
  return packed ? { type: THREE.UnsignedInt101111Type, format: THREE.RGBFormat } : { type: THREE.HalfFloatType };
}
/** a target three's own classes have made */
export function likeScene(renderer, rt) { Object.assign(rt.texture, sceneFormat(renderer)); return rt; }
