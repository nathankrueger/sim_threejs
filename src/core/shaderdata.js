// A small picture full of numbers that every lit surface reads: the lamps that are on, and the compartments.
// A shader may be handed only so many values: WebGL 2 promises 224, and many Android phones give no more. Our lists of 29 lamps, their lenses and 10 compartments took
// up to 427, so on such a phone nearly every material was refused and the rig was invisible (a friend's Android, 2026-12-23; scripts/limits.mjs checks
// it now). In a picture they cost nothing, and only the lamps that are on have to be looped over.
// One row per thing, 8 texels of 4 numbers wide:
//   lamps, rows 0 … (first the points, then the spots)    0 place (world), reach · 1 colour × brightness, decay · 2 half size of the lens (rig axes), its look
//                                                          (negative: dome lamp) · 3 zone, shadow tile, 1 = a lamp in a box with a door (fridge, freezer) · 4 direction (world) · 5 cos of cone and of its soft edge
//                                                          3.w = 1: rows of LEDs instead of a point; 4 first row, how many, the side of the rig they hang on (1 passenger, 2 rear)
//                                                          3.z = 1 (points only): 4 and 5 the box's corners (rig), their w the door's hinge x and z · 6 width and angle of the door
//   compartments, rows BOX …                               0–2 rig → opening frame · 3 min · 4 max · 5 half width, half height, bounce · 6 where its light is read · 7 its own lamp
//   LED strips, rows STRIP …                               0 one end (world), how much light each metre gives · 1 other end, how much of its light goes away from the wall rather than down (-1 … 1)
import * as THREE from 'three';

export const COLS = 8, LAMPS = 56, BOX = LAMPS, BOXES = 10, STRIP = BOX + BOXES, STRIPS = 7;
const ROWS = STRIP + STRIPS, data = new Float32Array(COLS * ROWS * 4), tex = new THREE.DataTexture(data, COLS, ROWS, THREE.RGBAFormat, THREE.FloatType);
tex.minFilter = tex.magFilter = THREE.NearestFilter; tex.generateMipmaps = false; tex.needsUpdate = true;
export const dataUniforms = { lzData: { value: tex }, lzLampN: { value: new THREE.Vector2(0, 0) } };
export const DATA_GLSL = /* glsl */`
uniform highp sampler2D lzData;
uniform vec2 lzLampN;                        // how many points and spots are on
#define lzRow( r, c ) texelFetch( lzData, ivec2( c, r ), 0 )
`;

/** Write one texel; the picture is sent again only when a number really changed. */
export function put(row, col, x, y = 0, z = 0, w = 0) {
  const o = (row * COLS + col) * 4, a = Math.fround(x), b = Math.fround(y), c = Math.fround(z), d = Math.fround(w);
  if (data[o] === a && data[o + 1] === b && data[o + 2] === c && data[o + 3] === d) return;
  data[o] = a; data[o + 1] = b; data[o + 2] = c; data[o + 3] = d; tex.needsUpdate = true;
}

const P = new THREE.Vector3(), T = new THREE.Vector3();
/** Before every picture: the lamps that are on. `zoneOf` tells which room a place is in. */
export function writeLamps(points, spots, zoneOf) {
  let n = 0; const shown = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };
  const lamp = (o, dir) => {
    const c = o.color, i = o.intensity, u = o.userData, h = u.lensHalf; if (!(i > 0) || n >= LAMPS || !shown(o) || (c.r + c.g + c.b) * i <= 0) return;
    P.setFromMatrixPosition(o.matrixWorld); put(n, 0, P.x, P.y, P.z, o.distance); put(n, 1, c.r * i, c.g * i, c.b * i, o.decay);
    const glow = u.lenses?.length ? u.lensGlow : 0; put(n, 2, h?.x ?? 0, h?.y ?? 0, h?.z ?? 0, u.soft ? -Math.max(glow, 0.01) : glow); put(n, 3, zoneOf(P), u.shadowTile ?? -1, u.cell ? 1 : 0, u.strips ? 1 : 0);
    if (u.cell) { const c = u.cell, [hx, hz, width] = c.hinge; put(n, 4, ...c.min, hx); put(n, 5, ...c.max, hz); put(n, 6, width, c.angle()); }
    if (u.strips) put(n, 4, ...u.strips); else if (dir) { T.setFromMatrixPosition(o.target.matrixWorld); P.sub(T).normalize(); put(n, 4, P.x, P.y, P.z); put(n, 5, Math.cos(o.angle), Math.cos(o.angle * (1 - o.penumbra))); }
    n++;
  };
  for (const o of points) lamp(o, false); const a = n; for (const o of spots) lamp(o, true);
  dataUniforms.lzLampN.value.set(a, n - a);
}
