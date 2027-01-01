// Daylight inside the exterior compartments. The boxes behind the hatch doors sit within the cabin's light zone, so
// they used to be lit as "indoors": pitch black, with a hard edge where the zone ends. Whatever is in such a box is
// really lit by the sky and the ground through its open door. This computes just that: the solid angle of the opening
// as seen from each point (area-light formula, Lambert 1760 with the clipped-sphere horizon of Heitz 2016) times the
// baked outdoor light in front of it, plus a little bounce off the lining. The result fades softly toward the back.
import * as THREE from 'three';
import { rng } from '../../core/noise.js';
import { put, BOX, BOXES } from '../../core/shaderdata.js';

// Its numbers travel in the shared data picture, one row per box (core/shaderdata.js).
const N = BOXES, U = { hbN: { value: 0 } }, lampOf = Array.from({ length: N }, () => new THREE.Vector4());
const GLSL = /* glsl */`
uniform int hbN;
#define hbRow( i, c ) lzRow( ${BOX} + i, c )
vec3 hbTo( int i, vec3 p ) { return vec3( dot( hbRow( i, 0 ), vec4( p, 1.0 ) ), dot( hbRow( i, 1 ), vec4( p, 1.0 ) ), dot( hbRow( i, 2 ), vec4( p, 1.0 ) ) ); }        // rig → opening frame (x right, y up, z out)
vec3 hbDir( int i, vec3 d ) { return vec3( dot( hbRow( i, 0 ).xyz, d ), dot( hbRow( i, 1 ).xyz, d ), dot( hbRow( i, 2 ).xyz, d ) ); }
vec3 hbEdge( vec3 a, vec3 b ) { float t = acos( clamp( dot( a, b ), -0.9999, 0.9999 ) ); return cross( a, b ) * ( t / max( sin( t ), 1e-3 ) ); }
vec3 hbIrradiance( vec3 w, vec3 n ) {
  mat3 R = mat3( lzWorldToRig );
  vec3 p = ( lzWorldToRig * vec4( w, 1.0 ) ).xyz, nr = R * n, open = giIrradiance( w, n, 0 );
  for ( int i = 0; i < hbN; i ++ ) {
    vec3 q = hbTo( i, p );
    if ( any( lessThan( q, hbRow( i, 3 ).xyz ) ) || any( greaterThan( q, hbRow( i, 4 ).xyz ) ) ) continue;
    vec4 rect = hbRow( i, 5 ), lamp = hbRow( i, 7 ); vec2 h = rect.xy; float z = max( - q.z, 0.004 );
    vec3 a = normalize( vec3( - h.x - q.x, - h.y - q.y, z ) ), b = normalize( vec3( h.x - q.x, - h.y - q.y, z ) );
    vec3 c = normalize( vec3( h.x - q.x, h.y - q.y, z ) ), d = normalize( vec3( - h.x - q.x, h.y - q.y, z ) );
    vec3 F = ( hbEdge( a, b ) + hbEdge( b, c ) + hbEdge( c, d ) + hbEdge( d, a ) ) * 0.1591549;
    float l = min( length( F ), 1.0 ), f = max( ( l * l + dot( F, hbDir( i, nr ) ) ) / ( l + 1.0 ), 0.0 );
    vec3 g = F / max( l, 1e-4 ), dir = hbRow( i, 0 ).xyz * g.x + hbRow( i, 1 ).xyz * g.y + hbRow( i, 2 ).xyz * g.z;
    vec3 E = giIrradiance( transpose( R ) * ( hbRow( i, 6 ).xyz - lzWorldToRig[ 3 ].xyz ), transpose( R ) * dir, 0 ); E = mix( E, vec3( dot( E, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 0.65 );      // a small dark box shows its own colours, not the forest floor's (2701, 3129)
    return mix( E * ( f + rect.z * ( lamp.w > 0.5 ? 1.0 - 0.65 * l : 0.25 + 0.75 * l ) ) + lamp.rgb * ( 0.8 + 0.2 * nr.y ), open, smoothstep( 0.0, 0.08, q.z ) );
  }
  return open;
}
float hbGloss( vec3 w, vec3 r ) {
  vec3 p = ( lzWorldToRig * vec4( w, 1.0 ) ).xyz;
  for ( int i = 0; i < hbN; i ++ ) {
    vec3 q = hbTo( i, p );
    if ( any( lessThan( q, hbRow( i, 3 ).xyz ) ) || any( greaterThan( q, hbRow( i, 4 ).xyz ) ) ) continue;
    if ( hbRow( i, 7 ).w < 0.5 || q.z > 0.0 ) return 1.0;
    vec3 d = hbDir( i, mat3( lzWorldToRig ) * r );
    vec2 e = abs( q.xy + d.xy * ( - q.z / max( d.z, 0.02 ) ) ) - hbRow( i, 5 ).xy;
    return mix( 1.0, 0.1, smoothstep( -0.05, 0.12, max( e.x, e.y ) ) );
  }
  return 1.0;
}
#define lzZoneW( w ) 0
#define giIrradiance( w, n, z ) hbIrradiance( w, n )
`;

/** Reflections inside a box that asked for it (ownGloss): the outdoors only shows where the mirrored ray leaves through the opening. */
const GLOSS = /* glsl */`
#ifdef USE_ENVMAP
vec3 hbRadiance( const in vec3 v, const in vec3 n, const in float rough ) {
  vec3 d = transformDirectionByInverseViewMatrix( normalize( mix( reflect( - v, n ), n, pow4( rough ) ) ), viewMatrix );
  vec3 c = getIBLRadiance( v, n, rough ) * hbGloss( lzFragWorld, d ); return mix( c, vec3( dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ) ), 0.85 );      // black pipes and bare metal mirror neutral streaks, not brown ones
}
#define getIBLRadiance hbRadiance
#endif
`;

/** Tell the shader about a compartment: `root` = frame at the centre of the opening, box = its inside in that frame. */
export function registerBox(app, root, w, h, box, bounce = 0.05, ownGloss = false) {
  const i = U.hbN.value; if (i >= N) { console.warn('hatch light: too many boxes'); return -1; }
  app.camper.updateMatrixWorld(true);
  const m = new THREE.Matrix4().copy(app.camper.matrixWorld).invert().multiply(root.matrixWorld);
  const e = m.clone().invert().elements, at = new THREE.Vector3(0, 0, 0.12).applyMatrix4(m), r = BOX + i; for (let k = 0; k < 3; k++) put(r, k, e[k], e[k + 4], e[k + 8], e[k + 12]);
  put(r, 3, box.x0 - 0.03, box.y0 - 0.03, -box.depth - 0.03); put(r, 4, box.x1 + 0.03, box.y1 + 0.03, 0.09); put(r, 5, w / 2, h / 2, bounce); put(r, 6, at.x, at.y, at.z);
  lampOf[i].w = ownGloss ? 1 : 0; put(r, 7, 0, 0, 0, lampOf[i].w); U.hbN.value = i + 1;      // 7: light of the box's own lamp thrown back by its walls; w: 1 = gloss only mirrors the outdoors where the opening is, and the bounce counts most at the back
  return i;
}
/** Light of a lamp inside box i after its first bounce, the same everywhere in the box (linear r, g, b; 0 = lamp off). */
export function boxFill(i, r, g, b) { if (i >= 0) { put(BOX + i, 7, r, g, b, lampOf[i].w); } }

const wrapped = new Map();
/** The same material, lit through the opening of the compartment it is in (outside: ordinary outdoor light). */
export function boxMat(base) {
  if (base.userData.hatchBox) return base;
  let m = wrapped.get(base.uuid);
  if (m) return m;
  m = base.clone(); m.name = base.name; m.userData = { hatchBox: true };
  const own = base.onBeforeCompile, ownKey = base.customProgramCacheKey();
  m.onBeforeCompile = (sh, r) => {
    own.call(m, sh, r);
    if (!m.userData.lzPatched) return;                         // ?nolz: no zones, no baked light, nothing to correct
    Object.assign(sh.uniforms, U);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n' + GLSL)
      .replace('#include <envmap_physical_pars_fragment>', '#include <envmap_physical_pars_fragment>\n' + GLOSS);   // the include itself must stay: lightzones.js, which runs after this, puts its own version there
  };
  m.customProgramCacheKey = () => 'hatchbox' + (m.userData.lzPatched ? 1 : 0) + ownKey;
  wrapped.set(base.uuid, m);
  return m;
}

// Plain colours share ONE material: colour, roughness and metalness sit in a 128-texel palette and each mesh points its
// uv at its own texel, so the static contents of all boxes still merge into a handful of draw calls (merge.js keeps uv).
const PAL = 128, palRow = new Map(), palC = new Uint8Array(PAL * 4), palR = new Uint8Array(PAL * 4);
let palMat = {}, texC, texR;
function palette(side) {
  if (!texC) {
    texC = new THREE.DataTexture(palC, PAL, 1); texC.colorSpace = THREE.SRGBColorSpace; texR = new THREE.DataTexture(palR, PAL, 1);
    for (const t of [texC, texR]) { t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; }
  }
  return (palMat[side] ||= boxMat(Object.assign(new THREE.MeshStandardMaterial({ map: texC, roughnessMap: texR, metalnessMap: texR, roughness: 1, metalness: 1, side }), { name: 'hatchPalette' + side })));
}
function texel(m) {
  const k = [m.color.getHexString(), m.roughness.toFixed(2), m.metalness.toFixed(2)].join();
  let i = palRow.get(k);
  if (i === undefined) {
    i = palRow.size; if (i >= PAL) return -1;
    palRow.set(k, i); const c = m.color.getHex();
    palC.set([c >> 16, (c >> 8) & 255, c & 255, 255], i * 4); palR.set([255, Math.round(m.roughness * 255), Math.round(m.metalness * 255), 255], i * 4);
  }
  return i;
}
const MAPS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'alphaMap', 'bumpMap', 'emissiveMap', 'aoMap'];
const plain = (m) => m.type === 'MeshStandardMaterial' && !m.transparent && m.alphaTest === 0 && !m.vertexColors && !m.polygonOffset && MAPS.every((k) => !m[k]) && m.emissive.getHex() === 0 && m.onBeforeCompile === THREE.Material.prototype.onBeforeCompile;

/** Light everything under `o` through its compartment's opening. Materials that change at runtime (marked dyn, glowing) are left alone. */
export function relight(o) {
  o.traverse((q) => {
    const m = q.material;
    if (!q.isMesh || Array.isArray(m) || !m.isMeshStandardMaterial || m.userData.dyn || m.userData.hatchBox || m.emissive.getHex() !== 0) return;
    const i = plain(m) ? texel(m) : -1;
    if (i < 0) { q.material = boxMat(m); return; }
    q.geometry = q.geometry.clone();
    const n = q.geometry.attributes.position.count, uv = new Float32Array(n * 2).fill(0.5); for (let k = 0; k < n; k++) uv[k * 2] = (i + 0.5) / PAL;
    q.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); q.material = palette(m.side);
    texC.needsUpdate = texR.needsUpdate = true;
  });
  return o;
}

// ---------------------------------------------------------------------------
const canvasTex = (W, H, draw, srgb) => { const c = document.createElement('canvas'); c.width = W; c.height = H; draw(c.getContext('2d')); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };

let sheet = null;
/** Lining of the bays: black plastic sheet, a little shiny, with the dust and scuffs of use (3063, 2701, 5662). One tile = 1 m. */
export function linerMat() {
  if (sheet) return sheet;
  const map = canvasTex(1024, 1024, (g) => {
    const r = rng(7); g.fillStyle = '#606265'; g.fillRect(0, 0, 1024, 1024);
    const wrap = (x, y, R, f) => { for (const dx of [-1024, 0, 1024]) for (const dy of [-1024, 0, 1024]) if (x + dx > -R && x + dx < 1024 + R && y + dy > -R && y + dy < 1024 + R) f(x + dx, y + dy); };
    for (let i = 0; i < 90; i++) { const R = 60 + r() * 150, a = 0.02 + r() * 0.045, up = r() > 0.45; wrap(r() * 1024, r() * 1024, R, (x, y) => { const q = g.createRadialGradient(x, y, 0, x, y, R); q.addColorStop(0, up ? `rgba(150,146,136,${a})` : `rgba(0,0,0,${a * 2.4})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(x - R, y - R, 2 * R, 2 * R); }); }
    for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(190,185,172,${0.08 + r() * r() * 0.5})`; const s = 0.6 + r() * 1.1; g.fillRect(r() * 1024, r() * 1024, s, s); }
    g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const x = r() * 1024, y = r() * 1024, a = r() * 6.3, L = 14 + r() * 80; g.strokeStyle = `rgba(165,162,155,${0.07 + r() * 0.13})`; g.lineWidth = 0.6 + r() * 0.8; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * L * 0.5 + r() * 8, y + Math.sin(a) * L * 0.5, x + Math.cos(a) * L, y + Math.sin(a) * L); g.stroke(); }
  }, true);
  sheet = boxMat(Object.assign(new THREE.MeshStandardMaterial({ map, roughness: 0.56, side: THREE.DoubleSide }), { name: 'hatchLiner' }));
  return sheet;
}

let alu = null;
/** Bare rolled aluminium on the back of the louvred doors: bright, very faint rolling streaks, a few smudges (5662, 3129). One tile = 40 cm. */
export function bareAluMat() {
  if (alu) return alu;
  const map = canvasTex(512, 512, (g) => {
    const r = rng(11); g.fillStyle = '#e4e3df'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 140; i++) { const v = r() > 0.5 ? 255 : 150; g.fillStyle = `rgba(${v},${v},${v},${0.006 + r() * 0.010})`; g.fillRect(r() * 512, 0, 0.5 + r() * 0.8, 512); }
    for (let i = 0; i < 26; i++) { const x = r() * 512, y = r() * 512, R = 24 + r() * 60, d = r() > 0.5; for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) { const q = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, R); q.addColorStop(0, d ? 'rgba(104,104,102,0.09)' : 'rgba(255,255,255,0.08)'); q.addColorStop(1, 'rgba(128,128,128,0)'); g.fillStyle = q; g.fillRect(x + dx - R, y + dy - R, 2 * R, 2 * R); } }
  }, true);
  alu = Object.assign(new THREE.MeshStandardMaterial({ map, color: 0xf2efe6, metalness: 0.48, roughness: 0.32 }), { name: 'bareAluminium' });
  return alu;
}

let spangle = null;
/** Hot-dip galvanised sheet: bright, the flat crystals of the zinc hardly darker than one another, a few millimetres wide (5965, 3129). One tile = 6 cm. */
export function spangleMat() {
  if (spangle) return spangle;
  const map = canvasTex(128, 128, (g) => { const r = rng(19), N = 150, P = Array.from({ length: N }, () => [r() * 128, r() * 128, 226 + r() * 22]), im = g.createImageData(128, 128);
    for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { let a = 1e9, v = 0; for (const [px, py, c] of P) { let dx = Math.abs(px - x), dy = Math.abs(py - y); if (dx > 64) dx = 128 - dx; if (dy > 64) dy = 128 - dy; const d = dx * dx * 0.6 + dy * dy + dx * dy * 0.5; if (d < a) { a = d; v = c; } } im.data.set([v * 0.97, v * 0.99, v, 255], (y * 128 + x) * 4); } g.putImageData(im, 0, 0); }, true);
  return (spangle = boxMat(Object.assign(new THREE.MeshStandardMaterial({ map, metalness: 0.62, roughness: 0.34, side: THREE.DoubleSide }), { name: 'spangle' })));
}

let pebble = null;
let lumpy = null;
/** The same, coarser: the sheet across the battery door's back (5662) */
export const lumpyMat = () => (lumpy ||= Object.assign(pebbleMat().clone(), { name: 'hatchLumpy', bumpScale: 7 }));
/** White pebble-grained sheet on the back of the flat doors (3064). One tile = 6 cm. */
export function pebbleMat() {
  if (pebble) return pebble;
  const bump = canvasTex(256, 256, (g) => {
    const r = rng(3); g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) { const x = r() * 256, y = r() * 256, R = 2 + r() * 3.4, up = r() > 0.5; for (const dx of [-256, 0, 256]) for (const dy of [-256, 0, 256]) { const X = x + dx, Y = y + dy; if (X < -R || X > 256 + R || Y < -R || Y > 256 + R) continue; const q = g.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, up ? 'rgba(255,255,255,0.3)' : 'rgba(0,0,0,0.3)'); q.addColorStop(1, up ? 'rgba(255,255,255,0)' : 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(X - R, Y - R, 2 * R, 2 * R); } }
  });
  pebble = Object.assign(new THREE.MeshStandardMaterial({ color: 0xe9e8e4, roughness: 0.42, bumpMap: bump, bumpScale: 1.1 }), { name: 'hatchPebble' });
  return pebble;
}
