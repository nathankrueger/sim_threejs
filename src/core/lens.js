// The camera's lens: how much of the world fits on the screen, zoom, and the fisheye of very wide views. The fisheye is written down twice, side by side here: as the shader that bends the picture
// (`fisheyePass`) and as the sum that finds the place under the mouse (`unwarp`). Both must bend alike.
//   fisheyePass()      the step of the picture (postchain.js)
//   fitLens(app)       app._applyFov(): after every change of the window, the zoom or the kind of view
//   unwarp(app, x, y)  for pointing (input.js) and the sharp still picture (sharp.js)
//   setZoom, tellZoom  wheel, pinch (input.js)
import * as THREE from 'three';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';

// Fisheye: when zoomed far out (pinch / wheel in walk & seat views) the wide rectilinear
// image is re-mapped equidistantly (centre larger, edges compressed) like a GoPro lens
export function fisheyePass() {
  const pass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, strength: { value: 0 }, tanV: { value: 0.5 }, aspect: { value: 1 }, part: { value: new THREE.Vector4(0, 0, 1, 1) }, from: { value: new THREE.Vector4(0, 0, 1, 1) } },      // part: which part of the screen is drawn (middle, half size); from: which part of the picture under it there is (sharp.js)
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    // the middle of the picture is stretched here: read it with a sharp (Catmull-Rom) filter, kept inside the range of the pixels around it
    fragmentShader: `uniform sampler2D tDiffuse; uniform float strength, tanV, aspect; uniform vec4 part, from; varying vec2 vUv;
      vec4 sharp( vec2 uv ) {
        vec2 sz = vec2( textureSize( tDiffuse, 0 ) ), p = uv * sz, c = floor( p - 0.5 ) + 0.5, f = p - c;
        vec2 w0 = f * ( -0.5 + f * ( 1.0 - 0.5 * f ) ), w1 = 1.0 + f * f * ( -2.5 + 1.5 * f ), w2 = f * ( 0.5 + f * ( 2.0 - 1.5 * f ) ), w3 = f * f * ( -0.5 + 0.5 * f ), w12 = w1 + w2;
        vec2 t0 = ( c - 1.0 ) / sz, t3 = ( c + 2.0 ) / sz, t12 = ( c + w2 / w12 ) / sz;
        vec4 q = texture2D( tDiffuse, vec2( t12.x, t0.y ) ) * w12.x * w0.y + texture2D( tDiffuse, vec2( t0.x, t12.y ) ) * w0.x * w12.y + texture2D( tDiffuse, t12 ) * w12.x * w12.y + texture2D( tDiffuse, vec2( t3.x, t12.y ) ) * w3.x * w12.y + texture2D( tDiffuse, vec2( t12.x, t3.y ) ) * w12.x * w3.y;
        q /= w12.x * w0.y + w0.x * w12.y + w12.x * w12.y + w3.x * w12.y + w12.x * w3.y;
        ivec2 i = ivec2( c ), m = ivec2( sz ) - 1; vec4 a = texelFetch( tDiffuse, clamp( i, ivec2( 0 ), m ), 0 ), b = texelFetch( tDiffuse, clamp( i + ivec2( 1, 0 ), ivec2( 0 ), m ), 0 ), d = texelFetch( tDiffuse, clamp( i + ivec2( 0, 1 ), ivec2( 0 ), m ), 0 ), e = texelFetch( tDiffuse, clamp( i + ivec2( 1 ), ivec2( 0 ), m ), 0 );
        return clamp( q, min( min( a, b ), min( d, e ) ), max( max( a, b ), max( d, e ) ) );
      }
      void main() {
        vec2 p = part.xy + ( vUv * 2.0 - 1.0 ) * part.zw; float r = length(vec2(p.x * aspect, p.y)) * tanV;
        float rc = tanV * sqrt(1.0 + aspect * aspect), thc = atan(rc);
        float f = r > 1e-5 ? tan(r / rc * thc) / r : thc / rc;
        gl_FragColor = sharp( 0.5 + 0.5 * ( p * mix(1.0, f, strength) - from.xy ) / from.zw ); }`,
  });
  pass.enabled = false; return pass;
}

/** Field of view: 55° tall on landscape screens; on portrait phones at least ~70° across
 *  (otherwise you see a narrow slice). `zoom` narrows/widens it; very wide gets the fisheye. */
export function fitLens(app) {
  const a = app.camera.aspect, R = THREE.MathUtils.degToRad, D = THREE.MathUtils.radToDeg;
  const base = a >= 1 ? R(55) : Math.min(R(105), 2 * Math.atan(Math.tan(R(35)) / a));
  const v = Math.min(R(150), 2 * Math.atan(Math.tan(base / 2) / (app.mode === 'chase' ? 1 : app.zoom)));      // behind the truck the wheel changes the distance (drive/drive.js)
  // the nearest thing drawn lies 7 cm ahead of the eye, but in the corners of a wide picture that is 12 cm away, more than the walker keeps clear of things (10.5 cm): bring it nearer there, so that no surface is ever cut open
  app.camera.near = Math.min(0.07, 0.1025 / Math.hypot(1, Math.tan(v / 2), Math.tan(v / 2) * a));
  app.camera.fov = D(v); app.camera.updateProjectionMatrix();
  const widest = Math.max(v, 2 * Math.atan(Math.tan(v / 2) * a));
  const s = app.mode === 'orbit' ? 0 : THREE.MathUtils.smoothstep(D(widest), 100, 145);
  if (app.fisheye) { const u = app.fisheye.uniforms; u.strength.value = s; u.tanV.value = Math.tan(v / 2); u.aspect.value = a; app.fisheye.enabled = s > 0.001;
    // the fisheye magnifies the middle up to 2×, so the picture under it is drawn finer (in steps, once the zoom rests; at most about 9 megapixels)
    const rc = Math.tan(v / 2) * Math.hypot(1, a), mid = 1 / (1 + (Math.atan(rc) / rc - 1) * s), w = app.container.clientWidth, h = app.container.clientHeight, room = Math.sqrt(9e6 / Math.max(1, w * h * app._pr * app._pr));
    const want = s > 0.001 && app.quality !== 'mobile' && !app.lite ? Math.max(1, Math.round(Math.min(mid, 1.8, room) * 5) / 5) : 1; clearTimeout(app._boostT);
    if (want !== (app._boost || 1)) app._boostT = setTimeout(() => { app._boost = want; app.composer.setPixelRatio(app._pr * want); }, 220); }
}

export function setZoom(app, z) { app.zoom = THREE.MathUtils.clamp(z, 0.45, 3.5); fitLens(app); }
/** tells the page how far in the picture is zoomed: 1 = as the view started */
export function tellZoom(app) { app.onZoom?.(app.mode === 'orbit' ? (app._homeDist || 1) / Math.max(0.01, app.camera.position.distanceTo(app.orbit.target)) : app.zoom); }

/** screen NDC -> the NDC the camera rendered there (undoes the fisheye for picking) */
export function unwarp(app, x, y) {
  const u = app.fisheye?.enabled ? app.fisheye.uniforms : null;
  if (!u) return [x, y];
  const a = u.aspect.value, tv = u.tanV.value, r = Math.hypot(x * a, y) * tv, rc = tv * Math.hypot(1, a), thc = Math.atan(rc);
  const f = r > 1e-5 ? Math.tan((r / rc) * thc) / r : thc / rc, k = 1 + (f - 1) * u.strength.value;
  return [x * k, y * k];
}
