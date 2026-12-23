// Soft shadows for the camper's ceiling lamps (3096: the faucet and the paper roll shade the wall behind them).
// three's own point-light shadows would need a cube map and a texture unit per lamp. These lamps all shine down from
// the ceiling, so each gets one wide downward view (150°) in a tile of a single shared depth map, redrawn only when
// something in the rig moves or the lamp is switched on. The lamp loop in lightzones.js asks lzLampShadow().
import * as THREE from 'three';
import { getLight } from './lights.js';
import { CAMPER, ZONES } from '../layout.js';

const IDS = ['int.ceiling1', 'int.ceiling2', 'int.ceiling3', 'int.ceiling4', 'int.kitchenUnder', 'int.dinetteUnder', 'int.bath', 'int.caboverL', 'int.cabover'];
const GRID = 3, TILE = 1024, HALF = 75 * Math.PI / 180, T = Math.tan(HALF), NEAR = 0.035, FAR = 2.7, LAYER = 7;
export const LAMP_SLOTS = 48;                       // point lights the shader can look up

export const lampUniforms = {
  lzLampMap: { value: null },
  lzLampOn: { value: 0 },
  lzLampTile: { value: new Float32Array(LAMP_SLOTS).fill(-1) },          // tile of point light i, −1 = casts none
  lzLampPos: { value: IDS.map(() => new THREE.Vector3(0, -100, 0)) },    // rig space
};

/** GLSL: how much of point light i reaches this spot (needs lzWorldToRig, lzBathMin/Max) */
export const LAMP_GLSL = /* glsl */`
uniform highp sampler2DShadow lzLampMap;
uniform float lzLampOn;
uniform float lzLampTile[ ${LAMP_SLOTS} ];
uniform vec3 lzLampPos[ ${IDS.length} ];
bool lzInBath( vec3 p ) { return all( greaterThan( p, lzBathMin ) ) && all( lessThan( p, lzBathMax ) ); }
float lzLampShadow( int i, vec3 w, vec3 n ) {
  if ( lzLampOn < 0.5 || i >= ${LAMP_SLOTS} ) return 1.0;
  int k = int( lzLampTile[ i ] ); if ( k < 0 ) return 1.0;
  vec3 p = ( lzWorldToRig * vec4( w, 1.0 ) ).xyz, l = lzLampPos[ k ], q = p - l;
  float d = - q.y, far = length( q );
  float room = lzInBath( p ) == lzInBath( l ) ? 1.0 : 0.0;                          // above the lamp's view the bath walls still count
  if ( d < ${NEAR.toFixed(3)} ) return room;
  q = p + mat3( lzWorldToRig ) * n * ( 0.004 + 0.010 * far ) - l; d = max( - q.y, ${NEAR.toFixed(3)} );   // step off the surface: no self-shadow stripes
  vec2 c = vec2( q.x, - q.z ) / ( d * ${T.toFixed(5)} );
  float e = max( abs( c.x ), abs( c.y ) ); if ( e > 0.985 ) return room;
  float z = ${(FAR / (FAR - NEAR)).toFixed(6)} - ${(FAR * NEAR / (FAR - NEAR)).toFixed(6)} / d;
  vec2 o = vec2( float( k % ${GRID} ), float( k / ${GRID} ) ), uv = c * 0.5 + 0.5;
  float r = clamp( 0.020 / d, 0.006, 0.030 ), s = 0.0;                              // the lens is wide: soft edges
  for ( int j = 0; j < 12; j ++ ) {
    float a = float( j ) * 2.39996 + 0.6, m = r * sqrt( ( float( j ) + 0.5 ) / 12.0 );
    vec2 t = clamp( uv + vec2( cos( a ), sin( a ) ) * m * 0.5, vec2( 0.0015 ), vec2( 0.9985 ) );
    s += texture( lzLampMap, vec3( ( o + t ) / ${GRID.toFixed(1)}, z ) );
  }
  return mix( s / 12.0, room, smoothstep( 0.90, 0.985, e ) );
}
`;

export function installLampShadows(app) {
  const r = app.renderer, lamps = IDS.map((id) => getLight(id)).map((f, i) => f?.light && { f, i, dirty: true, on: false }).filter(Boolean);
  if (!lamps.length) return null;
  const depth = new THREE.DepthTexture(GRID * TILE, GRID * TILE, THREE.UnsignedIntType); depth.compareFunction = THREE.LessEqualCompare; depth.minFilter = depth.magFilter = THREE.LinearFilter;
  const rt = new THREE.WebGLRenderTarget(GRID * TILE, GRID * TILE, { format: THREE.RedFormat, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthTexture: depth });
  { const prev = r.getRenderTarget(); r.setRenderTarget(rt); r.clear(true, true, false); r.setRenderTarget(prev); rt.scissorTest = true; }   // must exist before the first material samples it
  const cam = new THREE.PerspectiveCamera(HALF * 360 / Math.PI, 1, NEAR, FAR); cam.layers.set(LAYER);
  const ink = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1.5, polygonOffsetUnits: 6 });
  lampUniforms.lzLampMap.value = depth;

  // casters: opaque things in the cabin; fixtures that hold a lamp must not shade it
  const I = CAMPER.interior, box = new THREE.Box3(new THREE.Vector3(I.xRear - 0.1, CAMPER.floorY - 0.1, I.zLeft - 0.08), new THREE.Vector3(CAMPER.noseTipX, CAMPER.ceilingY + 0.02, I.zRight + 0.08)), b = new THREE.Box3(), m = new THREE.Matrix4();
  const mark = () => {
    const inv = m.copy(app.root.matrixWorld).invert().clone();
    // only the interior's own parts: the outer shell's boxes have their openings cut in their shaders and would lid the aisle
    (app.root.getObjectByName('camperInterior') || app.root).traverse((o) => {
      if (!o.isMesh || !o.castShadow) return; const mt = Array.isArray(o.material) ? o.material[0] : o.material; if (!mt || mt.transparent) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); b.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld).applyMatrix4(inv);
      const c = b.getCenter(new THREE.Vector3()); if (box.containsPoint(c)) o.layers.enable(LAYER);
    });
  };
  // which slot of three's point light array each lamp sits in (scene order, as the renderer collects them)
  const slots = () => { const t = lampUniforms.lzLampTile.value.fill(-1); let n = 0; app.scene.traverseVisible((o) => { if (!o.isPointLight) return; const k = lamps.find((q) => q.f.light === o); if (k && n < LAMP_SLOTS) t[n] = k.i; n++; }); };
  const p = new THREE.Vector3(), q = new THREE.Quaternion();
  const draw = (k) => {
    k.f.light.getWorldPosition(p); cam.position.copy(p); app.root.getWorldQuaternion(q);
    cam.quaternion.copy(q).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2)); cam.updateMatrixWorld(true);
    app.root.worldToLocal(lampUniforms.lzLampPos.value[k.i].copy(p));
    const x = (k.i % GRID) * TILE, y = Math.floor(k.i / GRID) * TILE; rt.viewport.set(x, y, TILE, TILE); rt.scissor.set(x, y, TILE, TILE);
    const s = app.scene, bg = s.background, om = s.overrideMaterial, prev = r.getRenderTarget(), ac = r.autoClear, sm = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate;
    lampUniforms.lzLampMap.value = null;            // never read the map while drawing into it
    s.background = null; s.overrideMaterial = ink; r.autoClear = true; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false;
    try { r.setRenderTarget(rt); r.render(s, cam); } finally { s.background = bg; s.overrideMaterial = om; r.setRenderTarget(prev); r.autoClear = ac; r.shadowMap.autoUpdate = sm; r.shadowMap.needsUpdate = nu; lampUniforms.lzLampMap.value = depth; }
    k.dirty = false;
  };
  app.root.updateMatrixWorld(true); mark(); slots(); lampUniforms.lzLampOn.value = 1;
  let clock = 0, wasMoving = false, turn = 0;
  app.onUpdate((dt) => {
    clock += dt; if (clock > 2) { clock = 0; mark(); slots(); }
    const moving = app.moving > 0; if (moving || wasMoving) for (const k of lamps) k.dirty = true; wasMoving = moving;   // one more round once things have settled
    let drawn = 0;
    for (const k of lamps) { const on = k.f.light.intensity > 0; if (on && !k.on) { draw(k); drawn++; } k.on = on; }        // just switched on: this very frame
    if (!drawn) for (let n = 0; n < lamps.length; n++) { const k = lamps[(turn + n) % lamps.length]; if (k.on && k.dirty) { draw(k); turn = (turn + n + 1) % lamps.length; break; } }   // otherwise one tile per frame
  });
  return { rt, lamps, slots };
}
