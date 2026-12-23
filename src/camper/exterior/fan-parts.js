// Parts of the roof fans (fans.js puts them together): moulded plates, the insect screen, the rotor with its smoked
// blades, vent frame, lid and printed decals. Measured off 3067 (MaxxFan) and 3073 (bath vent) after taking the
// perspective out; part names follow Airxcel's own drawing: garnish ring, control plate, round screen, screen fingers,
// 3-wing knob, vent frame, lifter arms.
//
// Local frame: origin on the ceiling at the middle of the opening, +X forward, +Y up, +Z passenger side.
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { mergeGeometries } from '../../core/geom.js';

const TAU = Math.PI * 2;

// ------------------------------------------------------------------------------------------------ geometry
/** Rounded rectangle in XZ, 4 (arc + side) points; every ring made with the same arc and side stacks. */
export function rrect(hx, hz, r, y, { arc = 7, side = 7, cx = 0, cz = 0 } = {}) {
  const P = [], C = [[hx - r, hz - r, 0], [-hx + r, hz - r, 1], [-hx + r, -hz + r, 2], [hx - r, -hz + r, 3]];
  C.forEach(([x, z, k], i) => {
    for (let j = 0; j <= arc; j++) { const a = (k + j / arc) * Math.PI / 2; P.push([cx + x + Math.cos(a) * r, y, cz + z + Math.sin(a) * r]); }
    const n = C[(i + 1) % 4], a = P[P.length - 1], e = (k + 1) * Math.PI / 2, b = [cx + n[0] + Math.cos(e) * r, y, cz + n[1] + Math.sin(e) * r];
    for (let j = 1; j < side; j++) P.push([a[0] + (b[0] - a[0]) * j / side, y, a[2] + (b[2] - a[2]) * j / side]);
  });
  return P;
}
/** The circle that lies opposite an rrect ring, point by point (for a round hole in a square plate). */
export const circleLike = (ring, R, y, cx = 0, cz = 0) => ring.map(([x, , z]) => { const l = Math.hypot(x - cx, z - cz); return [cx + (x - cx) / l * R, y, cz + (z - cz) / l * R]; });
/** Skin over closed rings; `out` = the way the face between ring `at` and `at + 1` looks. Edges sharper than `crease` stay sharp. */
export function skin(rings, out, { at = 0, crease = 0.6 } = {}) {
  const M = rings[0].length, pos = [], q = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], sum = new THREE.Vector3();
  const tri = (a, b, c, s) => { const [A, B, C] = q; A.fromArray(a); B.fromArray(b).sub(A); C.fromArray(c).sub(A); B.cross(C); if (B.length() < 1e-11) return; if (s) sum.add(B); pos.push(...a, ...b, ...c); };
  for (let j = 0; j < rings.length - 1; j++) for (let i = 0; i < M; i++) { const k = (i + 1) % M, a = rings[j][i], b = rings[j + 1][i], c = rings[j][k], d = rings[j + 1][k]; tri(a, b, c, j === at); tri(c, b, d, j === at); }
  if (sum.dot(new THREE.Vector3(...out)) < 0) for (let i = 0; i < pos.length; i += 9) for (let c = 0; c < 3; c++) { const t = pos[i + 3 + c]; pos[i + 3 + c] = pos[i + 6 + c]; pos[i + 6 + c] = t; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  return toCreasedNormals(g.scale(1000, 1000, 1000), crease).scale(0.001, 0.001, 0.001);     // three matches corners on a 1 cm grid, so work in millimetres
}
/** Lathe from [r, y] pairs, wound so that it faces `outward` at pair `at`; sharp profile corners stay sharp. */
export function turn(prof, { seg = 72, at = 0, out = 1, crease = 0.6 } = {}) {
  const rings = prof.map(([r, y]) => Array.from({ length: seg }, (_, i) => [Math.cos(i / seg * TAU) * r, y, Math.sin(i / seg * TAU) * r]));
  const [a, b] = [prof[at], prof[at + 1]], n = [b[1] - a[1], a[0] - b[0]];    // profile normal; checked on one slice below
  const g = skin(rings, [0, 1, 0], { at, crease }), P = g.attributes.position, N = g.attributes.normal;
  // orientation: compare a vertex normal on that band with the wanted side
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = Math.sign(n[0] * out) || 0, sy = Math.sign(n[1] * out) || 0; let score = 0;
  for (let i = 0; i < P.count; i += 3) { const r = (Math.hypot(P.getX(i), P.getZ(i)) + Math.hypot(P.getX(i + 1), P.getZ(i + 1)) + Math.hypot(P.getX(i + 2), P.getZ(i + 2))) / 3, y = (P.getY(i) + P.getY(i + 1) + P.getY(i + 2)) / 3; if (Math.abs(r - mid[0]) > Math.abs(a[0] - b[0]) / 2 + 1e-5 || Math.abs(y - mid[1]) > Math.abs(a[1] - b[1]) / 2 + 1e-5) continue; const l = Math.hypot(P.getX(i), P.getZ(i)) || 1; score += (N.getX(i) * P.getX(i) + N.getZ(i) * P.getZ(i)) / l * s + N.getY(i) * sy; }
  return score < 0 ? flip(g) : g;
}
/** Turn a non-indexed geometry inside out (winding and normals). */
export function flip(g) {
  for (const n of ['position', 'normal']) { const a = g.attributes[n].array; for (let i = 0; i < a.length; i += 9) for (let c = 0; c < 3; c++) { const t = a[i + 3 + c]; a[i + 3 + c] = a[i + 6 + c]; a[i + 6 + c] = t; } }
  const N = g.attributes.normal.array; for (let i = 0; i < N.length; i++) N[i] = -N[i];
  return g;
}
const bare = (g) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); n.morphAttributes = {}; return n; };
export const join = (list) => mergeGeometries(list.map(bare));
/** Split by which way the faces look: [looking up, everything else]. */
export function splitUp(g, t = 0.35) {
  g = bare(g); const P = g.attributes.position.array, N = g.attributes.normal.array, o = [[[], []], [[], []]];
  for (let i = 0; i < P.length; i += 9) { const k = (N[i + 1] + N[i + 4] + N[i + 7]) / 3 > t ? 0 : 1; for (let j = i; j < i + 9; j++) { o[k][0].push(P[j]); o[k][1].push(N[j]); } }
  return o.map(([p, n]) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return q; });
}
/** Shape extruded downward from y = 0 (shape x, y -> world x, -z … seen from below it is not mirrored), bevelled all round. */
export function slab(shape, d, bev = 0.0015, { seg = 3, curve = 12 } = {}) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: Math.max(1e-4, d - 2 * bev), bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: seg, curveSegments: curve });
  g.rotateX(Math.PI / 2); g.translate(0, -bev, 0); return bare(g);
}

// ------------------------------------------------------------------------------------------------ materials
/** Seen from below these parts belong to the cabin's light although they sit above its ceiling (see core/lightzones.js). */
const indoors = (m, name, extra) => { m.name = name; m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\n#define lzZoneW( w ) 1'); extra?.(sh); }; m.customProgramCacheKey = () => 'fan-in-' + (extra ? name : ''); m.userData.dyn = true; return m; };
export const insideMat = (name, o) => indoors(new THREE.MeshStandardMaterial(o), name);

/**
 * Insect screen: woven threads worked out per pixel as the share of the pixel they cover, so the cloth is sharp up close
 * and an even grey from afar, without shimmer or moiré.
 */
export function screenMat({ pitch = 0.0017, wire = 0.00044, color = 0x23221f } = {}) {
  return indoors(new THREE.MeshStandardMaterial({ color, roughness: 0.75, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 'fanScreen', (sh) => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vWeave;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWeave = position.xz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec2 vWeave;
float threads( float x, float w ) {
  float f = max( length( vec2( dFdx( x ), dFdy( x ) ) ) * 1.25, 1e-4 ), a = x - 0.5 * f, b = x + 0.5 * f;
  float s = ( floor( b ) * w + min( fract( b ), w ) - floor( a ) * w - min( fract( a ), w ) ) / f;
  return mix( clamp( s, 0.0, 1.0 ), w, smoothstep( 0.28, 0.65, f ) );
}`).replace('#include <color_fragment>', `#include <color_fragment>
{ vec2 q = vWeave / ${pitch.toFixed(5)}; float w = ${(wire / pitch).toFixed(4)}; diffuseColor.a *= 1.0 - ( 1.0 - threads( q.x, w ) ) * ( 1.0 - threads( q.y, w ) ); }`);
  });
}

/**
 * Light through the smoked lid, seen from below: one pass filters what is behind it (multiplies), one adds the glow of
 * the dusty plastic itself. `uni.k` is how much the lid lets through, `uni.glow` how bright the plastic shines.
 */
export function lidMats(uni, tint, { rear = 1, steps = 0 } = {}) {
  const vert = 'varying vec3 vN; varying vec3 vV; varying vec3 vP; varying float vUp; varying float vSee; void main() { vUp = normal.y; vP = position; vSee = step( cameraPosition.y, ( modelMatrix * vec4( position, 1.0 ) ).y ); vec4 p = modelViewMatrix * vec4( position, 1.0 ); vN = normalMatrix * normal; vV = - p.xyz; gl_Position = projectionMatrix * p; }';
  const head = 'varying vec3 vN; varying vec3 vV; varying vec3 vP; varying float vUp; varying float vSee; uniform vec3 tint;', path = 'float c = abs( dot( normalize( vN ), normalize( vV ) ) ), len = 1.0 / max( c, 0.22 );';
  const o = { uniforms: { k: uni.k, glow: uni.glow, tint: { value: new THREE.Color().fromArray(tint) } }, vertexShader: vert, transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.CustomBlending, toneMapped: false, fog: false, opacity: 0.3 };        // opacity is not used by the shader; it tells core/zfight.js that this skin may lie on another
  const filter = new THREE.ShaderMaterial({ ...o, name: 'fanLidFilter', blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, fragmentShader: `${head} uniform float k; void main() { ${path} gl_FragColor = vec4( k * pow( tint, vec3( 0.6 + 0.4 * len ) ), 1.0 ); }` });
  // the rear half stands against the bright horizon and shines about twice as strongly as the top over the front half; moulded steps cross it as thin dark lines (3067, 3076)
  const glow = new THREE.ShaderMaterial({ ...o, name: 'fanLidGlow', blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, fragmentShader: `${head} uniform float glow;
float groove( float x, float at, float w ) { float f = fwidth( x ) + w; return w / f * exp( - pow( ( x - at ) / f, 2.0 ) ); }
void main() { ${path}
  float x = vP.x, g = vSee * mix( 1.0, REAR, 1.0 - smoothstep( - 0.105, - 0.035, x ) ) * mix( 1.15, 1.0, smoothstep( 0.45, 0.95, vUp ) );
  float s = 0.55 * groove( x, - 0.128, 0.0015 ) + 0.55 * groove( x, - 0.139, 0.0015 ) + 0.65 * groove( x, - 0.1495, 0.0015 ) + 0.65 * groove( x, - 0.158, 0.0017 ) + 0.42 * groove( x, - 0.094, 0.0050 ) + 0.40 * groove( x, - 0.113, 0.0042 );
  g *= 1.0 - s * STEPS; g *= 0.94 + 0.06 * sin( vP.z * 31.0 + 0.7 ) * sin( vP.x * 23.0 );
  gl_FragColor = vec4( glow * g * tint * pow( tint, vec3( 0.25 * ( len - 1.0 ) ) ), 1.0 ); }`.replace('REAR', rear.toFixed(2)).replace('STEPS', steps.toFixed(2)) });
  filter.userData.dyn = glow.userData.dyn = true;
  return { filter, glow };
}

// ------------------------------------------------------------------------------------------------ rotor
/**
 * Moulded fan wheel: twisted, cambered, slightly swept blades between a clear hub bowl and the ring round their tips.
 * Returns { group, meshes, blur(b) }: b = 0 shows the blades, 1 the even disc they turn into at speed.
 */
export function buildRotor({ sweep = 0.10, R = 0.1465, hub = 0.050, n = 10, y = 0.024, ring = [0.004, 0.033], bowl = [0.012, 0.040], body, edge, dark, blurMat }) {
  const NS = 12, NC = 6, pos = [], idx = [], eB = [[], []], P = (s, c) => {
    const r = hub - 0.001 + (R - hub + 0.0015) * s, pitch = 0.86 - 0.42 * Math.pow(s, 0.75), ch = 0.030 + 0.012 * s - 0.004 * s * s, t = sweep * s * s - 0.02 * s, w = c * ch * Math.cos(pitch), up = -c * ch * Math.sin(pitch) + 0.085 * ch * (1 - 4 * c * c);
    return (a) => { const th = a + t + w / r; return [Math.cos(th) * r, y + up, Math.sin(th) * r]; };
  };
  for (let b = 0; b < n; b++) {
    const a = b / n * TAU, o = pos.length / 3;
    for (let i = 0; i <= NS; i++) for (let j = 0; j <= NC; j++) pos.push(...P(i / NS, j / NC - 0.5)(a));
    for (let i = 0; i < NS; i++) for (let j = 0; j < NC; j++) { const p = o + i * (NC + 1) + j, q = p + NC + 1; idx.push(p, p + 1, q, q, p + 1, q + 1); }
    // the two edges, 1.3 mm thick, catch the light on one side and stay dark on the other
    [[-0.5, -0.535], [0.5, 0.535]].forEach(([c0, c1], k) => { for (let i = 0; i < NS; i++) { const A = P(i / NS, c0)(a), B = P(i / NS, c1)(a), C = P((i + 1) / NS, c0)(a), D = P((i + 1) / NS, c1)(a); eB[k].push(...A, ...B, ...C, ...C, ...B, ...D); } });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const strip = (a) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); q.computeVertexNormals(); return q; };
  const [r0, r1] = ring, [h0, h1] = bowl;
  const rim = turn([[R, r1], [R - 0.0004, (r0 + r1) / 2], [R, r0 + 0.002], [R + 0.0014, r0], [R + 0.0030, r0 + 0.0006], [R + 0.0032, r0 + 0.003], [R + 0.0018, (r0 + r1) / 2], [R + 0.0018, r1], [R, r1]], { seg: 80 });
  const cup = turn([[hub, h1], [hub, h0 + 0.006], [hub - 0.0015, h0 + 0.002], [hub - 0.006, h0], [0.014, h0 - 0.0005], [0.0125, h0 - 0.004], [0.0005, h0 - 0.004]], { seg: 48, out: -1 });
  const ribs = Array.from({ length: n }, (_, i) => new THREE.BoxGeometry(hub - 0.018, 0.006, 0.0011).translate(0.0155 + (hub - 0.018) / 2, h0 + 0.0045, 0).rotateY(i / n * TAU + 0.12));
  const lip = turn([[hub + 0.0006, h1], [hub + 0.0014, h1 + 0.0006], [hub + 0.0014, h0 + 0.0065], [hub + 0.0006, h0 + 0.006]], { seg: 48, crease: 3, out: -1 });
  const group = new THREE.Group(), put = (geo, m, name, ro) => { const q = new THREE.Mesh(geo, m); q.name = name; q.castShadow = false; q.receiveShadow = true; q.renderOrder = ro; group.add(q); return q; };
  const faces = put(join([g]), body, 'fanBlades', 4), light = put(strip(eB[0]), edge, 'fanBladeEdge', 5), shade = put(strip(eB[1]), dark, 'fanBladeEdge', 5);
  const wheel = put(join([rim, cup]), body.clone(), 'fanWheel', 4); wheel.material.onBeforeCompile = body.onBeforeCompile; wheel.material.customProgramCacheKey = body.customProgramCacheKey; wheel.material.userData.dyn = true;
  const lines = put(join([...ribs, lip]), dark.clone(), 'fanHubRibs', 5); lines.material.opacity *= 0.62; lines.material.onBeforeCompile = dark.onBeforeCompile; lines.material.customProgramCacheKey = dark.customProgramCacheKey; lines.material.userData.dyn = true;
  const disc = put(new THREE.RingGeometry(hub, R, 72, 1).rotateX(Math.PI / 2).translate(0, y, 0), blurMat, 'fanBlur', 4); disc.visible = false;
  for (const q of [disc]) q.userData.dyn = true;
  const o0 = [faces, light, shade].map((q) => q.material.opacity), oB = blurMat.opacity;
  return { group, meshes: [faces, light, shade, wheel, lines, disc], mats: { body, edge, dark, wheel: wheel.material, lines: lines.material, blurMat }, blur: (b) => { [faces, light, shade].forEach((q, i) => { q.material.opacity = o0[i] * (1 - b * (i ? 1 : 0.86)); q.visible = !i || b < 0.98; }); blurMat.opacity = oB * b; disc.visible = b > 0.01; } };
}

// ------------------------------------------------------------------------------------------------ vent frame
/** Deck of the vent frame: a plate with three openings, so that three arms reach in to the motor ring. Shape in (x, -z). */
export function deckShape({ half, r, mouth, ring, arm, angles, fil = 0.012 }) {
  const s = new THREE.Shape(), a = [[half - r, half - r, 0], [-half + r, half - r, 1], [-half + r, -half + r, 2], [half - r, -half + r, 3]];
  a.forEach(([x, y, k], i) => { if (!i) s.moveTo(x + r, y); else s.lineTo(x + Math.cos(k * Math.PI / 2) * r, y + Math.sin(k * Math.PI / 2) * r); s.absarc(x, y, r, k * Math.PI / 2, (k + 1) * Math.PI / 2, false); });
  const A = [...angles].sort((p, q) => p - q), pt = (R, t) => [Math.cos(t) * R, Math.sin(t) * R], mix = (p, q, t) => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t];
  A.forEach((t0, i) => {
    const t1 = i + 1 < A.length ? A[i + 1] : A[0] + TAU, di = Math.asin(arm / 2 / ring), dO = Math.asin(arm / 2 / mouth), fi = fil * 0.6 / ring, fo = fil / mouth, L = mouth - ring, p = new THREE.Path();
    const a0 = pt(ring, t0 + di), a1 = pt(mouth, t0 + dO), b1 = pt(mouth, t1 - dO), b0 = pt(ring, t1 - di);
    p.moveTo(...mix(a0, a1, fil * 0.6 / L)); p.lineTo(...mix(a0, a1, 1 - fil / L)); p.quadraticCurveTo(...a1, ...pt(mouth, t0 + dO + fo));
    for (let k = 1; k <= 24; k++) p.lineTo(...pt(mouth, t0 + dO + fo + (t1 - t0 - 2 * dO - 2 * fo) * k / 24));
    p.quadraticCurveTo(...b1, ...mix(b1, b0, fil / L)); p.lineTo(...mix(b1, b0, 1 - fil * 0.6 / L)); p.quadraticCurveTo(...b0, ...pt(ring, t1 - di - fi));
    for (let k = 1; k <= 10; k++) p.lineTo(...pt(ring, t1 - di - fi - (t1 - t0 - 2 * di - 2 * fi) * k / 10));
    p.quadraticCurveTo(...a0, ...mix(a0, a1, fil * 0.6 / L)); s.holes.push(p);
  });
  return s;
}

/** Lap sealant from util.js without the lid it has over the middle: the opening stays open. */
export function openRing(mesh, r = 0.05) {
  const g = mesh.geometry, P = g.attributes.position, N = g.attributes.normal, p = [], n = [];
  for (let i = 0; i < P.count; i += 3) { if ([0, 1, 2].some((k) => Math.hypot(P.getX(i + k), P.getZ(i + k)) < r)) continue; for (let k = i; k < i + 3; k++) { p.push(P.getX(k), P.getY(k), P.getZ(k)); n.push(N.getX(k), N.getY(k), N.getZ(k)); } }
  const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); mesh.geometry = q; return mesh;
}

/** Knob with three wings (MaxxFan) or two (bath vent), hanging down from y = 0. */
export function wingKnob({ n = 3, bar = 0, R = 0.030, tip = 0.0062, waist = 0.006, h = 0.016, cham = 0.004 }) {
  const s = new THREE.Shape(), at = (r, w, a) => [Math.cos(a) * r - Math.sin(a) * w, Math.sin(a) * r + Math.cos(a) * w];
  if (bar) { // two straight tapers from the middle, `bar` = half its width there
    const e = R - cham, w = tip - cham * 0.75; s.moveTo(e, -tip); s.lineTo(R, -w); s.lineTo(R, w); s.lineTo(e, tip); s.lineTo(0.008, bar - 0.0012); s.quadraticCurveTo(0, bar + 0.0008, -0.008, bar - 0.0012); s.lineTo(-e, tip); s.lineTo(-R, w); s.lineTo(-R, -w); s.lineTo(-e, -tip); s.lineTo(-0.008, -bar + 0.0012); s.quadraticCurveTo(0, -bar - 0.0008, 0.008, -bar + 0.0012);
    return slab(s, h, 0.0016, { curve: 8 });
  }
  for (let k = 0; k <= n; k++) {
    const a = k / n * TAU, b = a - Math.PI / n;
    if (!k) { s.moveTo(...at(R - cham, -tip, a)); } else s.quadraticCurveTo(Math.cos(b) * waist, Math.sin(b) * waist, ...at(R - cham, -tip, a));
    if (k < n) { s.lineTo(...at(R, -tip + cham * 0.75, a)); s.lineTo(...at(R, tip - cham * 0.75, a)); s.lineTo(...at(R - cham, tip, a)); }
  }
  return slab(s, h, 0.0016, { curve: 10 });
}
