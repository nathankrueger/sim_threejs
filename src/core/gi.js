// Baked global illumination. scripts/gi/bake.mjs path-traces light bouncing through the real rig
// into three irradiance volumes (outside, camper, truck cab); each probe stores an L1 spherical-
// harmonic irradiance per light "basis" (photo day, plain sky, and every lamp on its own).
// At runtime the active bases are summed on the CPU whenever a lamp or the time of day changes,
// uploaded as one 3D texture, and sampled per pixel by the patch in lightzones.js in place of the
// un-occluded environment light. Without public/gi/gi.json the app falls back to the old look.
import * as THREE from 'three';
import { giUnpack } from './packed.js';
import { CAMPER, TRUCK, ZONES } from '../layout.js';
import { getLight } from './lights.js';

/** probe grids in rig space; zone ids match lightzones.js (0 outside, 1 camper, 2 cab) */
export function giVolumes() {
  const I = CAMPER.interior, C = CAMPER, T = TRUCK;
  const grid = (zone, name, a, b, cell) => ({ zone, name, min: a, cell, dims: a.map((v, i) => Math.ceil((b[i] - v) / cell) + 1) });
  return [
    grid(0, 'outside', [-4.2, 0.06, -2.3], [6.6, 4.1, 2.3], 0.24),
    grid(1, 'camper', [I.xRear + 0.02, C.floorY + 0.03, I.zLeft + 0.02], [C.noseProfile.tip.x - 0.05, C.ceilingY - 0.02, I.zRight - 0.02], 0.13),
    grid(2, 'cab', [T.cabBackX + 0.08, T.rideHeight.cabFloor + 0.04, -0.93], [T.windshieldBase.x, T.roofY - 0.06, 0.93], 0.12),
  ];
}
export function giZone(app, p) { return app.zoneOf(p); }   // provided by installLightZones

// Daylight indoors is physically ~1-2 % of outdoors (small, tinted windows). Part of that gap is
// closed here and the rest by auto-exposure (lightzones.js), like a phone camera would.
const LIFT = { 0: 0.32, 1: 0.45, 2: 0.45 };   // shadow lift per zone, 0 = none (see combine)
const DAYLIGHT = { 0: 1, 1: 30, 2: 5 };      // 30: with the oak as dark as it is, half as much daylight is left in the cabin as with the pale wood before (16); the picture stays as bright, and the eye has no longer way to go at the door
const BOUNCE = { 0: 1, 1: 2.4, 2: 1 }, BATH = 1.4;        // by lamplight a phone also lifts the ceiling and the walls in the shade, which only get light thrown back by floor and furniture (5576, 3085, 2796); the bath is white all round and bright enough (3073, 3074)

export const giUniforms = {
  giOn: { value: 0 },
  giTex: { value: null },
  giMin: { value: [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()] },
  giInv: { value: [1, 1, 1] },                                                          // 1 / cell
  giDim: { value: [new THREE.Vector3(1, 1, 1), new THREE.Vector3(1, 1, 1), new THREE.Vector3(1, 1, 1)] },
  giSlab: { value: [0, 0, 0] },                                                         // first z slice of each volume
  giSize: { value: new THREE.Vector3(1, 1, 1) },
};

/** GLSL: vec3 giIrradiance(worldPos, worldNormal, zone) — uses lzWorldToRig from lightzones.js */
export const GI_GLSL = /* glsl */`
uniform float giOn;
uniform highp sampler3D giTex;
uniform vec3 giMin[ 3 ];
uniform float giInv[ 3 ];
uniform vec3 giDim[ 3 ];
uniform float giSlab[ 3 ];
uniform vec3 giSize;
vec3 giIrradiance( vec3 w, vec3 n, int zone ) {
  vec3 p = ( lzWorldToRig * vec4( w, 1.0 ) ).xyz, nr = mat3( lzWorldToRig ) * n, mn, dim; float inv, slab;
  if ( zone == 1 ) { mn = giMin[ 1 ]; dim = giDim[ 1 ]; inv = giInv[ 1 ]; slab = giSlab[ 1 ]; }
  else if ( zone == 2 ) { mn = giMin[ 2 ]; dim = giDim[ 2 ]; inv = giInv[ 2 ]; slab = giSlab[ 2 ]; }
  else { mn = giMin[ 0 ]; dim = giDim[ 0 ]; inv = giInv[ 0 ]; slab = giSlab[ 0 ]; }
  vec3 g = clamp( ( p - mn ) * inv + nr * 0.55, vec3( 0.0 ), dim - 1.0 ) + 0.5;         // pushed off the surface: no light through walls
  vec3 e; vec3 sz = 1.0 / giSize;
  for ( int c = 0; c < 3; c ++ ) {
    vec4 s = texture( giTex, vec3( g.x, g.y, g.z + slab + float( c ) * dim.z ) * sz );
    float r0 = max( s.x, 1e-6 ); vec3 r1 = s.yzw * 0.5; float l = min( length( r1 ), r0 * 0.98 );
    float q = 0.5 + 0.5 * dot( normalize( r1 + 1e-9 ), nr ), k = l / r0, a = ( 1.0 - k ) / ( 1.0 + k );
    e[ c ] = r0 * ( a + ( 1.0 - a ) * ( 2.0 + 2.0 * k ) * pow( max( q, 1e-4 ), 1.0 + 2.0 * k ) );   // Geomerics non-linear L1
  }
  return e;
}
`;

/** The wet bath is a tiny white gloss room: light bounces around in it until it is even. The 13 cm probe grid is too coarse for
 *  that and leaves stains, so its probes are averaged with their neighbours inside the room, and mostly lose their colour. */
function evenOut(v, acc) {
  const I = CAMPER.interior, lo = [I.xRear, CAMPER.floorY, I.zLeft], hi = [ZONES.wetBath.x[1], CAMPER.ceilingY, -0.30], [nx, ny, nz] = v.dims;
  const a = lo.map((q, k) => Math.max(0, Math.ceil((q - v.min[k]) / v.cell - 0.3))), b = hi.map((q, k) => Math.min(v.dims[k] - 1, Math.floor((q - v.min[k]) / v.cell + 0.3))), at = (x, y, z) => 12 * (x + nx * (y + ny * z));
  for (let pass = 0; pass < 5; pass++) {
    const src = acc.slice();
    for (let z = a[2]; z <= b[2]; z++) for (let y = a[1]; y <= b[1]; y++) for (let x = a[0]; x <= b[0]; x++) {
      const o = at(x, y, z); for (let k = 0; k < 12; k++) { let sum = 2 * src[o + k], w = 2; for (const [dx, dy, dz] of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]) { const X = x + dx, Y = y + dy, Z = z + dz; if (X < a[0] || Y < a[1] || Z < a[2] || X > b[0] || Y > b[1] || Z > b[2]) continue; sum += src[at(X, Y, Z) + k]; w++; } acc[o + k] = sum / w; }
      if (pass === 4) for (let k = 0; k < 4; k++) { const m = 0.2126 * acc[o + k] + 0.7152 * acc[o + 4 + k] + 0.0722 * acc[o + 8 + k]; for (let c = 0; c < 12; c += 4) acc[o + c + k] = m + (acc[o + c + k] - m) * 0.35; }
    }
  }
}

/** Furniture that has moved since the bake: below its old height, inside its footprint, use the light from just above it. */
function liftShadow(v, acc, q) {
  const [nx, ny, nz] = v.dims, c = (w, k, up) => (up ? Math.floor : Math.ceil)((w - v.min[k]) / v.cell), at = (x, y, z) => 12 * (x + nx * (y + ny * z)), y1 = Math.min(ny - 1, Math.ceil((q.y[1] - v.min[1]) / v.cell));
  for (let z = Math.max(0, c(q.z[0], 2)); z <= Math.min(nz - 1, c(q.z[1], 2, 1)); z++) for (let x = Math.max(0, c(q.x[0], 0)); x <= Math.min(nx - 1, c(q.x[1], 0, 1)); x++) for (let y = Math.max(0, c(q.y[0], 1)); y < y1; y++) for (let k = 0; k < 12; k++) acc[at(x, y, z) + k] = acc[at(x, y1, z) + k] * 0.94;
}

/**
 * An open truck door lets the daylight straight in; the bake has them all shut. Each doorway below the glass is a few patches that shine as bright as
 * what stands beside the truck, `d` = [x0, x1, y0, y1, side, how far open]; seats and console take their share, and part of it bounces round the cab.
 */
function doorLight(v, acc, out, d) {
  const [x0, x1, y0, y1, side, k] = d, [nx, ny, nz] = v.dims, N = v.np, O = out.dims, at = (q, i) => Math.min(O[i] - 1, Math.max(0, Math.round((q - out.min[i]) / out.cell))), L = [0, 0, 0];
  for (const y of [0.9, 1.3, 1.7]) { const o = 12 * (at((x0 + x1) / 2, 0) + O[0] * (at(y, 1) + O[1] * at(side * 1.45, 2))); for (let c = 0; c < 3; c++) L[c] += Math.max(0, out.acc[o + c * 4] + side * out.acc[o + c * 4 + 3]) / 3 / Math.PI; }      // light arriving at the doorway
  const P = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) P.push([x0 + (x1 - x0) * (i + 0.5) / 4, y0 + (y1 - y0) * (j + 0.5) / 3, side * 0.93]); const dA = (x1 - x0) * (y1 - y0) / 12 * k, front = (x0 + x1) / 2 > 2.58, S = new Float32Array(N * 4); let sum = 0;
  for (let z = 0, i = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i += 4) {
    const X = v.min[0] + x * v.cell, Y = v.min[1] + y * v.cell, Z = v.min[2] + z * v.cell, w = (Y < 1.16 && Z * side < 0.14 ? 0.3 : 1) * (front ? (X < 2.42 ? 0.45 : 1) : X > 2.62 ? 0.4 : 1);
    for (const p of P) { const a = p[0] - X, b = p[1] - Y, c = p[2] - Z, r2 = a * a + b * b + c * c + 0.02, r = Math.sqrt(r2), om = w * dA * Math.max(0, c * side) / r / r2 / 4; S[i] += om; S[i + 1] += 2 * om * a / r; S[i + 2] += 2 * om * b / r; S[i + 3] += 2 * om * c / r; } sum += S[i];
  }
  const bounce = 0.4 * sum / N; for (let i = 0; i < N; i++) for (let c = 0; c < 3; c++) { acc[i * 12 + c * 4] += (S[i * 4] + bounce) * L[c]; for (let q = 1; q < 4; q++) acc[i * 12 + c * 4 + q] += S[i * 4 + q] * L[c]; }
}

/** `D`: what core/download.js is fetching. The daylight comes first and is all the first picture needs; the lamps' bounced light is added when it is there (app.gi.full). */
export async function installGI(app, D) {
  const [meta, open] = await Promise.all([D.giMeta, D.giOpen]);
  const { fromHalfFloat, toHalfFloat } = THREE.DataUtils;
  const W = Math.max(...meta.volumes.map((v) => v.dims[0])), H = Math.max(...meta.volumes.map((v) => v.dims[1])), depth = meta.volumes.reduce((s, v) => s + v.dims[2] * 3, 0);
  const data = new Uint16Array(W * H * depth * 4), tex = new THREE.Data3DTexture(data, W, H, depth);
  tex.format = THREE.RGBAFormat; tex.type = THREE.HalfFloatType; tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.unpackAlignment = 1;
  let slab = 0;
  const vols = meta.volumes.map((v) => {
    const np = v.dims[0] * v.dims[1] * v.dims[2], r = { ...v, np, basesF: v.bases.map(() => null), typ: v.bases.map(() => 0), meter: 0, slab, weights: null }; slab += v.dims[2] * 3;
    const z = v.zone; giUniforms.giMin.value[z].fromArray(v.min); giUniforms.giInv.value[z] = 1 / v.cell; giUniforms.giDim.value[z].fromArray(v.dims); giUniforms.giSlab.value[z] = r.slab;
    return r;
  });
  const add = ({ volume, basis, half }) => {
    const v = vols[volume], f = new Float32Array(half.length); for (let i = 0; i < f.length; i++) f[i] = fromHalfFloat(half[i]); v.basesF[basis] = f;
    let m = 0; for (let i = 0; i < f.length; i += 12) m += Math.log(1e-4 + Math.max(0, 0.2126 * f[i] + 0.7152 * f[i + 4] + 0.0722 * f[i + 8])); v.typ[basis] = Math.exp(m / v.np);      // typical (geometric-mean) level, for metering
  };
  for (const q of giUnpack(meta, 'open', open)) add(q);
  giUniforms.giTex.value = tex; giUniforms.giSize.value.set(W, H, depth);

  let lift = null, doors = [];
  const combine = (v, wt) => { // wt: per basis [r,g,b]
    const acc = new Float32Array(v.np * 12), logMean = () => { let m = 0; for (let i = 0; i < acc.length; i += 12) m += Math.log(1e-4 + Math.max(0, 0.2126 * acc[i] + 0.7152 * acc[i + 4] + 0.0722 * acc[i + 8])); return Math.exp(m / v.np); };
    const put = (f, [r, g, bl]) => { if (!f || Math.abs(r) + Math.abs(g) + Math.abs(bl) < 1e-5) return; for (let i = 0; i < acc.length; i += 12) { for (let k = 0; k < 4; k++) { acc[i + k] += f[i + k] * r; acc[i + 4 + k] += f[i + 4 + k] * g; acc[i + 8 + k] += f[i + 8 + k] * bl; } } };
    put(v.basesF[0], wt[0]); put(v.basesF[1], wt[1]); const open = logMean();
    v.bases.forEach((id, b) => { if (id.includes('@')) put(v.basesF[b], wt[b]); });                    // daylight held back by closed shades (weights below zero)
    if (v.zone === 2) for (const d of doors) doorLight(v, acc, vols[0], d);
    for (let i = 0; i < acc.length; i += 4) if (acc[i] < 0) acc[i] = acc[i + 1] = acc[i + 2] = acc[i + 3] = 0;
    const shaded = logMean(); v.shade = Math.min(1, shaded / open); v.day = open * v.shade ** 0.45;        // the eye makes up for part of what a closed shade takes, not for all of it
    v.bases.forEach((id, b) => { if (b > 1 && !id.includes('@')) put(v.basesF[b], wt[b]); });
    // room brightness as a photographer meters it: the typical spot (geometric mean), not the few by the windows
    v.acc = acc; { let m = 0; for (let i = 0; i < acc.length; i += 12) m += Math.log(0.002 + Math.max(0, 0.2126 * acc[i] + 0.7152 * acc[i + 4] + 0.0722 * acc[i + 8])); v.mean = Math.exp(m / v.np); }
    { // phone-camera look: pull the range in toward the room's typical level (lift dark corners, calm the window side)
      const p = LIFT[v.zone]; if (p) for (let i = 0; i < acc.length; i += 12) { const e = 0.2126 * acc[i] + 0.7152 * acc[i + 4] + 0.0722 * acc[i + 8], k = Math.min(6, Math.max(0.45, Math.pow((e + 0.15 * v.mean + 1e-4) / (v.mean + 1e-4), -p))); for (let j = 0; j < 12; j++) acc[i + j] *= k; }
    }
    if (v.zone) {   // green forest light on white linen, blue sky light on a black dash: a phone's white balance takes most of it out, also locally
      const sat = v.zone === 1 ? 0.62 : 0.25; for (let i = 0; i < acc.length; i += 12) for (let k = 0; k < 4; k++) { const m = 0.2126 * acc[i + k] + 0.7152 * acc[i + 4 + k] + 0.0722 * acc[i + 8 + k]; for (let c = 0; c < 12; c += 4) acc[i + c + k] = m + (acc[i + c + k] - m) * sat; }
      if (v.zone === 1) { evenOut(v, acc); if (lift) liftShadow(v, acc, lift); }
    }
    const [nx, ny, nz] = v.dims; let i = 0;
    for (let z = 0; z < nz; z++) for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++, i += 12) for (let c = 0; c < 3; c++) { const o = 4 * (x + W * (y + H * (v.slab + c * nz + z))); for (let k = 0; k < 4; k++) data[o + k] = toHalfFloat(acc[i + c * 4 + k]); }
    tex.needsUpdate = true;
  };
  // dusk/night: mean radiance of the procedural sky (1×1 readback, only when the sky changes) + hemisphere light
  const r = app.renderer, sky = new THREE.Color(); let skyEnv = null, sig = '';
  const mRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.FloatType }), mCam = new THREE.Camera(), mScene = new THREE.Scene(), px = new Float32Array(4);
  const mMat = new THREE.ShaderMaterial({ uniforms: { env: { value: null } }, depthTest: false, depthWrite: false, vertexShader: 'void main(){ gl_Position = vec4( position.xy, 0.0, 1.0 ); }',
    fragmentShader: 'uniform samplerCube env; void main(){ vec3 s = vec3( 0.0 ); for ( int i = 0; i < 24; i ++ ) { float f = ( float( i ) + 0.5 ) / 24.0, a = 2.399963 * float( i ), q = sqrt( 1.0 - f * f ); s += textureLod( env, vec3( q * cos( a ), f, q * sin( a ) ), 4.0 ).rgb; } gl_FragColor = vec4( s / 24.0, 1.0 ); }' });
  const mq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mMat); mq.frustumCulled = false; mScene.add(mq);
  const readSky = () => {
    const e = app.scene.environment; if (!e || e === skyEnv) return; skyEnv = e; mMat.uniforms.env.value = e;
    const prev = r.getRenderTarget(); r.setRenderTarget(mRT); r.render(mScene, mCam); r.readRenderTargetPixels(mRT, 0, 0, 1, 1, px); r.setRenderTarget(prev);
    if (![0, 1, 2].every((i) => Number.isFinite(px[i]))) px.fill(0.01);
    const k = app.scene.environmentIntensity, h = app.hemi; sky.setRGB(px[0] * k + h.color.r * h.intensity / Math.PI, px[1] * k + h.color.g * h.intensity / Math.PI, px[2] * k + h.color.b * h.intensity / Math.PI);
  };
  const update = () => {
    const day = !!app.photoEnv?.active;
    if (!day) readSky(); else skyEnv = null;
    lift = app.giLift?.() ?? null;
    doors = app.cabDoorways?.() ?? []; const open = doors.join();
    let s = `${day}|${sky.getHexString()}|${app.timeOfDay.toFixed(3)}|${lift ? 1 : 0}|${open}`;
    const wts = vols.map((v) => v.bases.map((id, b) => { const dl = DAYLIGHT[v.zone]; if (id.includes('@')) { const [kind, hole] = id.split('@'), q = (kind === 'day') === day ? -dl * Math.round(24 * (1 - (app.daylight?.[hole]?.() ?? 1))) / 24 : 0; return day ? [q, q, q] : [q * sky.r, q * sky.g, q * sky.b]; } if (b === 0) return day ? [dl, dl, dl] : [0, 0, 0]; if (b === 1) return day ? [0, 0, 0] : [sky.r * dl, sky.g * dl, sky.b * dl]; const L = getLight(id)?.light, k = L ? L.intensity / v.ref[b] * (id === 'int.bath' ? BATH : BOUNCE[v.zone]) : 0; return [k, k, k]; }));
    s += wts.map((w) => w.map((x) => x[0].toFixed(3)).join()).join('|');
    if (s === sig) return; sig = s;
    vols.forEach((v, i) => {
      const k = JSON.stringify(wts[i]) + (v.zone === 1 && lift ? 'L' : '') + (v.zone === 2 && open ? open + JSON.stringify(wts[0]) : ''); if (k === v.weights) return; v.weights = k; combine(v, wts[i]);
      { let r = 0, g = 0, b = 0; for (let j = 0; j < v.acc.length; j += 12) { const q = 1 / (1e-3 + v.acc[j] + v.acc[j + 4] + v.acc[j + 8]); r += v.acc[j] * q; g += v.acc[j + 4] * q; b += v.acc[j + 8] * q; } v.tint = [r / g, 1, b / g]; }   // typical colour of the light in the room
      v.meter = v.typ.reduce((m, t2, b) => (b < 2 || v.bases[b].includes('@') ? m : m + t2 * (wts[i][b][0] + wts[i][b][1] + wts[i][b][2]) / 3 * 45 * (v.zone === 1 ? 1.35 / BOUNCE[1] : 1)), v.day);   // lamps: the bake holds only their bounced light; what the eye meters is mostly the direct part
    });
  };
  update(); giUniforms.giOn.value = 1;
  app.onUpdate(update);
  const lp = new THREE.Vector3();
  /** mean irradiance (luminance) of the baked light around a world position */
  const irradianceAt = (p, zone = app.zoneOf(p)) => {
    const v = vols.find((q) => q.zone === zone); if (!v?.acc) return 0;
    app.root.worldToLocal(lp.copy(p)); const q = [lp.x, lp.y, lp.z].map((c, i) => Math.min(v.dims[i] - 1, Math.max(0, Math.round((c - v.min[i]) / v.cell)))), i = 12 * (q[0] + v.dims[0] * (q[1] + v.dims[1] * q[2]));
    return 0.2126 * v.acc[i] + 0.7152 * v.acc[i + 4] + 0.0722 * v.acc[i + 8];
  };
  const level = (zone) => vols.find((q) => q.zone === zone)?.meter ?? 0;   // what a camera would meter in that room
  const tint = (zone) => vols.find((q) => q.zone === zone)?.tint ?? [1, 1, 1];
  const shade = (zone) => vols.find((q) => q.zone === zone)?.shade ?? 1;          // daylight left by the shades, 1 = all open
  app.gi = { vols, tex, update, irradianceAt, level, tint, shade };
  app.gi.full = D.giRest.then(async (bytes) => {      // one lamp per breath, so the picture keeps moving
    for (const q of giUnpack(meta, 'rest', bytes)) { add(q); await new Promise((r) => setTimeout(r)); }
    for (const v of vols) v.weights = null; sig = ''; update();
  });
  console.info(`[gi] ${vols.map((v) => `${v.name} ${v.dims.join('x')} (${v.bases.length} bases)`).join(', ')}`);
  return app.gi;
}
