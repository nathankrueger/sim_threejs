// One shader for (nearly) everything. three.js writes a shader of its own for every combination of features a material has: with a picture or without, with
// bumps, glowing, … The rig had 114 of them, all the same text but for a few lines, and compiling them was two thirds of the wait at the
// start and what made a laptop hot (user: "nearly crashed the laptop"). Here every material gets every one of the common features, those it does not have
// are switched off by a number, and the materials that are left differing in nothing else share one program.
//
//   the switch      `if` on a number that is the same for the whole surface: the chip skips the part, no picture is read, nothing is worked out
//   the stand-in    a material without, say, a relief picture gets a white picture of one pixel, only so that three writes the lines for it
//   the exception   a coat of gloss stays a kind of its own: a chip keeps room for its second layer on every surface that might have one, switched on or not, and
//                   the kitchen took 25 ms a frame instead of 20
//   the same image  a feature that is off is skipped, not multiplied by one, so nothing changes in the picture (scripts/lossless.mjs, ?noone)
//
// Materials with features only a few have (sheen, cut-outs, brushed metal, their own lines in the shader) keep a program of their own, but share the rest too.
import * as THREE from 'three';

const C = THREE.ShaderChunk, MAPS = ['map', 'normalMap', 'bumpMap', 'roughnessMap', 'emissiveMap', 'aoMap'];
// Where a surface's pictures lie: three works out a pair of numbers per picture for every corner and has the chip carry all six across the surface. Three to four
// milliseconds a frame when nearly nothing has six pictures (scripts/frametime.mjs). One pair is carried, and each picture's own is made from it where it is read.
const UV = { map: ['USE_MAP', 'vMapUv', 'oneA.x'], normalMap: ['USE_NORMALMAP', 'vNormalMapUv', 'oneA.y'], bumpMap: ['USE_BUMPMAP', 'vBumpMapUv', 'oneA.z'], roughnessMap: ['USE_ROUGHNESSMAP', 'vRoughnessMapUv', 'oneA.w'], emissiveMap: ['USE_EMISSIVEMAP', 'vEmissiveMapUv', 'oneB.x'], aoMap: ['USE_AOMAP', 'vAoMapUv', 'oneB.y'] };
const without = (chunk) => Object.values(UV).reduce((q, [def]) => { const r = new RegExp(`#ifdef ${def}\\b[^#]*#endif`); if (!r.test(q)) throw new Error('oneshader.js: the layout of ' + def + ' has changed'); return q.replace(r, ''); }, C[chunk]);
const uvIn = () => 'varying vec2 vOneUv;\n' + Object.entries(UV).map(([k, [, v]]) => `uniform mat3 ${k}Transform;\nvec2 ${v} = vec2( 0.0 );`).join('\n') + '\n' + without('uv_pars_fragment');
const uvMake = Object.entries(UV).map(([k, [, v, on]]) => `if ( ${on} > 0.5 ) ${v} = ( ${k}Transform * vec3( vOneUv, 1.0 ) ).xy;`).join('\n') + '\n';
const OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).has('noone');
let white = null, on = false; const missing = new Set();
const blank = () => { if (white) return white; white = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); white.name = 'blank'; white.needsUpdate = true; return white; };

/** can this material take part? (brushed metal and mapped gloss need the slope of the picture even without a relief) */
const fits = (m) => m.isMeshStandardMaterial && !m.wireframe && !m.flatShading && !(m.anisotropy > 0) && !(m.transmission > 0) && !(m.iridescence > 0) && !m.clearcoatNormalMap && !m.clearcoatMap && !m.clearcoatRoughnessMap && !m.lightMap && !m.displacementMap
  && !m.userData.alone && MAPS.every((k) => !m[k] || !m[k].channel) && (!m.normalMap || m.normalMapType === THREE.TangentSpaceNormalMap && m.normalMap.format !== THREE.RGFormat);

/** After everything is built, before the first shader is made. Nothing is looked up again: the materials keep their version. */
export function shareShaders(app) {
  if (OFF) return; on = true; const all = new Set(), bare = new Set(); let n = 0;
  app.scene.traverse((o) => { for (const m of [].concat(o.material || [])) { all.add(m); if (o.geometry && !o.geometry.attributes.normal) bare.add(m); } });
  for (const m of all) if (!bare.has(m) && one(m)) n++;
  console.info(`[one] ${n} of ${all.size} materials share their shaders`);
}
/** A shape without places for pictures (uv) is another layout of the corners, and Apple's chips finish every shader once more for it, 0.1 to 0.2 s each: a dozen of the big ones. All such
 *  shapes get one common buffer full of zeros, as long as the longest of them needs; their shaders read no picture. */
export function evenCorners(app) {
  if (OFF) return; const bare = []; let most = 0; app.scene.traverse((o) => { const A = o.geometry?.attributes; if (!o.isMesh || !A?.position || A.uv || ![].concat(o.material).some((m) => m?.isMeshStandardMaterial)) return; bare.push(o.geometry); most = Math.max(most, A.position.count); });
  if (!bare.length) return; const zero = new THREE.BufferAttribute(new Float32Array(most * 2), 2); zero.name = 'no uv'; for (const g of bare) g.setAttribute('uv', zero);
  console.info(`[one] ${bare.length} shapes share ${(most * 8 / 1e6).toFixed(1)} MB of empty picture places`);
}
/** materials that arrive later (lightzones.js finds them) */
export function shareLate(m, o) { if (on && !o?.isPoints && o?.geometry?.attributes.normal) one(m); }

function one(m) {
  if (!Object.hasOwn(m, 'userData') || !m.userData.lzPatched || m.userData.one || !fits(m)) return false;
  m.userData.one = MAPS.map((k) => (m[k] ? 1 : 0)); if (m.normalMap) m.userData.one[2] = 0;                                    // three takes the finer of the two
  for (const k of MAPS) m[k] ||= blank();
  if (m.alphaMap && !m.depthWrite && !(m.alphaTest > 0)) m._alphaTest = 1e-9; if (m.alphaTest > 0) m.alphaMap ||= blank();              // cut out by a picture or by a limit: one kind (not through three's setter, which would count as a change)
  if (m.side === THREE.BackSide) m.farSide = true;                                     // drawn from behind only: the number `ownSide`, as for panes (lightzones.js)
  if (!m.isMeshPhysicalMaterial) m.ior = 1.5;                                                    // three hands this number over for every material, and the plain kind has none
  m.defines = { STANDARD: '', PHYSICAL: '' }; return true;                                      // the plain kind is the physical one with its usual numbers
}

/** called while three writes the shader, after all other changes (lightzones.js); `ready`: the text has them already, only the numbers of this material are missing */
export function addSwitches(m, shader, ready = false) {
  const has = m.userData.one; if (!has) return;
  shader.uniforms.oneA = { value: new THREE.Vector4(has[0], has[1], has[2], has[3]) }; shader.uniforms.oneB = { value: new THREE.Vector2(has[4], has[5]) }; if (ready) return;
  shader.vertexShader = shader.vertexShader.replace('#include <uv_pars_vertex>', 'varying vec2 vOneUv;\n' + without('uv_pars_vertex')).replace('#include <uv_vertex>', 'vOneUv = uv;\n' + without('uv_vertex'));
  let f = shader.fragmentShader.replace('#include <uv_pars_fragment>', () => uvIn()).replace('void main() {', () => 'void main() {\n' + uvMake); const put = (a, b) => { if (!f.includes(a)) { if (!missing.has(a)) { missing.add(a); console.error(`[one] the shader has changed, no switch for: ${a.slice(0, 60)} (${m.name || m.type})`); } return; } f = f.replaceAll(a, () => b); };
  for (const k of ['map_fragment', 'normal_fragment_begin', 'normal_fragment_maps', 'roughnessmap_fragment', 'emissivemap_fragment', 'aomap_fragment', 'lights_physical_pars_fragment', 'lights_fragment_maps']) f = f.replace(`#include <${k}>`, () => C[k]);
  put('vec4 sampledDiffuseColor = texture2D( map, vMapUv );', 'vec4 sampledDiffuseColor = vec4( 1.0 ); if ( oneA.x > 0.5 ) sampledDiffuseColor = texture2D( map, vMapUv );');
  put('mat3 tbn = getTangentFrame(', 'mat3 tbn = mat3( 1.0 ); if ( oneA.y > 0.5 ) tbn = getTangentFrame(');
  put('vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;', 'if ( oneA.y > 0.5 ) {\n\tvec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;');
  put('normal = normalize( tbn * mapN );', 'normal = normalize( tbn * mapN );\n\t} else if ( oneA.z > 0.5 ) normal = perturbNormalArb( - vViewPosition, normal, dHdxy_fwd(), faceDirection );');
  put('vec4 texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );', 'vec4 texelRoughness = vec4( 1.0 ); if ( oneA.w > 0.5 ) texelRoughness = texture2D( roughnessMap, vRoughnessMapUv );');
  put('vec4 emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );', 'vec4 emissiveColor = vec4( 1.0 ); if ( oneB.x > 0.5 ) emissiveColor = texture2D( emissiveMap, vEmissiveMapUv );');
  put('float ambientOcclusion = ( texture2D( aoMap', 'if ( oneB.y > 0.5 ) {\n\tfloat ambientOcclusion = ( texture2D( aoMap');
  { const a = f.match(/reflectedLight\.indirectSpecular \*= computeSpecularOcclusion\([^;]*;\s*#endif/)?.[0] ?? 'computeSpecularOcclusion( … #endif'; put(a, a + '\n\t}'); }
  shader.fragmentShader = f.replace('uniform vec3 diffuse;', 'uniform vec3 diffuse;\nuniform vec4 oneA;      // picture, relief, bumps, roughness picture: there or not\nuniform vec2 oneB;      // glowing picture, painted shadow');
}
