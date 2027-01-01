// The eye. Going from the sun into a dim room, a camera opens up: here the exposure follows the light where you stand, corrected by the picture itself (viewmeter.js), and settles as a phone's does;
// with it go the view through the windows, which is held back (lzOutGain), the white balance, the lift of the shadows (ao.js) and the glow. roomprobes.js makes one and calls look() for every picture.
//   makeEye(app, { measure, measureSoon })    the two ways of asking how bright a cube picture is: at once, or a frame or two later
//   look(dt, here)     here: the probe of the room you are in, or null outdoors
//   settled            nothing changes any more: the picture may rest (still.js)
// Photos named here decide how bright a place looks; tests/exposure.test.mjs walks in through the door.
import * as THREE from 'three';
import { CAMPER } from '../layout.js';
import { lzOutGain, lzReflCap, selfGain, signalGain } from './outgain.js';
import { zoneUniforms } from './zones.js';

const { clamp, smoothstep } = THREE.MathUtils, { exp, log, max, min } = Math;
const HOLD = 1.5;                                                    // outside stays about this many times its normal brightness, through the panes and through an open door alike
const DOOR = new THREE.Vector3(CAMPER.interior.xRear, CAMPER.floorY + 1.2, 0.07);

export function makeEye(app, { measure, measureSoon }) {
  const r = app.renderer, at = new THREE.Vector3(), ahead = new THREE.Vector3();
  let adapt = 1, settled = false, base = r.toneMappingExposure, written = null, outLum = 0, outEnv = null, cabSide = 0;      // outLum: how bright the light outside is, measured on outEnv; cabSide: 1 beside an open truck door, looking in
  const byLamplight = () => app.photoEnv?.active === false;

  /** The exposure for a room (1 camper, 2 cab). Its typical level sets the base; the picture itself corrects it: a white ceiling by the skylight closes the iris, a dark corner opens it a little, so
   *  that a dim room still looks dim. seen: how bright the picture is */
  const forRoom = (zone, seen, bath) => {
    const level = clamp((app.exposureK?.[zone] ?? (zone === 1 ? 1.9 : 1.3)) / Math.pow(app.gi.level(zone) + 0.012, 0.86), 0.6, 26);
    // By lamplight a phone keeps the evening mood: darker than by day (3094, 3103). The all-white bath is metered on its own: its walls stay below white (3073–3075), and by day the eye opens up
    // further there than the bright cabin's level would allow. The cab is mostly black: metered to mid grey its dash turned blue-grey, so it aims lower (0111, 1527, 7874).
    const grey = zone === 2 ? 0.065 : byLamplight() ? (bath ? 0.075 : 0.13) : 0.22 * (zone === 1 ? app.gi.shade?.(1) ?? 1 : 1) ** 0.4;
    let k = seen == null ? 1 : clamp(Math.pow(grey / max(1e-4, seen * level), 0.85), 0.05, bath ? 4 : app.photoEnv?.active ? 2.2 : 1.5);
    // a lit white room behind a dark doorway (the bath seen from the aisle, 3074): the dark wood around it must not burn it out, the brightest eighth of the picture stays below white
    // (the more so, the darker the rest); in the cabin itself (5576, 3085) this hardly ever takes hold
    const bright = app.viewMeter?.bright;
    if (zone === 1 && byLamplight() && bright) { const c = clamp(Math.log2(bright / max(1e-4, seen)) - 1.4, 0, 1); k = min(k, max(0.05, (1.15 - 0.57 * c) / (bright * level))); }
    return level * k;
  };

  /** outdoors, 0 to 1: how much of what you look at is the cab, through one of its open doors */
  const intoCab = () => {
    let cab = 0; app.camera.getWorldDirection(ahead).transformDirection(app.truck.matrixWorld.clone().invert()); app.truck.worldToLocal(at.copy(app.camera.position));
    for (const [x0, x1, , , side, open] of app.cabDoorways?.() ?? []) {
      if (side * at.z <= 0) continue;
      const X = (x0 + x1) / 2 - at.x, Y = 1.25 - at.y, Z = side * 0.6 - at.z, away = Math.hypot(max(x0 - at.x, 0, at.x - x1), max(0, side * at.z - 0.95));
      cab = max(cab, open * (1 - smoothstep(away, 0.6, 2.8)) * smoothstep((X * ahead.x + Y * ahead.y + Z * ahead.z) / Math.hypot(X, Y, Z), 0.35, 0.80));
    }
    return cab;
  };

  /** Outdoors: as the dark doorway fills the view, open up before stepping in, so nothing jumps at the threshold. In parts of the usual exposure b0 */
  const outdoors = (seen, b0) => {
    const w = smoothstep(log((byLamplight() ? 0.10 : 0.20) * outLum) - log(max(1e-5, seen)), 0, log(5));
    // only near the entry door does "dark" mean "about to go in"; a black grille or an open cubby may brighten the picture a little, no more
    const door = 1 - smoothstep(at.distanceTo(DOOR), 2.6, 4.2), open = w > 0 ? exp(log(max(b0, forRoom(1, seen, false)) / b0) * w) : 1;
    const shade = clamp(Math.sqrt(0.10 / max(1e-4, seen * b0)), 1, 1.45);          // close to the camper's shady side the picture is lifted; ordinary outdoor views stay as they are (exposure test)
    const target = byLamplight() ? min(open, 1.5) + max(0, open - 1.5) * door : max(shade, min(open, shade) + max(0, open - shade) * door);
    // the same beside an open truck door: the eye settles on the dark cab, not on the woods beyond it (7874, 5490)
    cabSide = intoCab(); return cabSide > 0 ? max(target, exp(log(max(b0, forRoom(2, seen, false)) / b0) * 0.75 * cabSide)) : target;
  };

  /** how far the exposure wants to be from its usual value */
  const wanted = (here) => {
    if (!app.gi) return here && here.captures ? clamp(Math.pow((outLum + 1e-4) / (here.lum + 1e-4), 0.55), 0.6, 3.5) : 1;      // without the baked light: from the room's reflections
    const zone = app.zoneOf(app.camera.position), seen = app.viewMeter?.value, b0 = max(0.05, base), lo = zoneUniforms.lzBathMin.value, hi = zoneUniforms.lzBathMax.value;
    app.camper.worldToLocal(at.copy(app.camera.position));
    if (zone) return forRoom(zone, seen, zone === 1 && at.x < hi.x && at.z < hi.z && at.x > lo.x) / b0;
    return seen != null && outLum > 0 ? outdoors(seen, b0) : 1;
  };

  /** auto white balance: takes out most of the tint the room's own surfaces give the light; and how far the shadows are lifted */
  const balance = (dt) => {
    const zone = app.zoneOf(app.camera.position), [red, , blue] = zone ? app.gi.tint(zone) : [1, 1, 1], much = zone === 1 ? (byLamplight() ? 0.45 : 0.8) : zone === 2 ? 0.15 : 0;      // by lamplight whites stay white and the paper keeps its cream (3085, 3096)
    const gr = Math.pow(clamp(1 / red, 0.55, 1.6), much), gb = Math.pow(clamp(1 / blue, 0.6, 2.2), much), n = 1 / (0.2126 * gr + 0.7152 + 0.0722 * gb), step = 1 - exp(-dt / 0.5), w = app.whiteBalance;
    if (Math.abs(gr * n - w.x) + Math.abs(n - w.y) + Math.abs(gb * n - w.z) > 0.0015) { w.x += (gr * n - w.x) * step; w.y += (n - w.y) * step; w.z += (gb * n - w.z) * step; }
    // the film curve sinks everything dark into black, a phone does the opposite: indoors the shadows are lifted (ao.js), in units of what is exposed to mid grey
    const lift = (zone === 1 ? 0.045 : (zone === 2 ? 0.010 : 0.022 * cabSide)) / max(0.05, written || 1);      // the cab's black leather and trim keep their form, as in 5488 and 7874
    if (Math.abs(lift - w.w) > lift * 0.01 + 1e-6) w.w += (lift - w.w) * step;      // arrived: stays put, so the picture can rest (still.js)
  };

  const look = (dt, here) => {
    const env = app.scene.environment;
    if (env && env !== outEnv) { outEnv = env; const k = app.scene.environmentIntensity; if (!outLum) outLum = measure(env) * k; else measureSoon(env, (x) => { outLum = x * k; }); }
    let target = wanted(here);
    if (!Number.isFinite(target)) target = adapt; if (!Number.isFinite(adapt)) adapt = 1;      // a bad reading must never black out the picture
    // arrived: stays put until the light really changes (a quarter of one step of 255), so a still picture can rest (still.js)
    const off = Math.abs(target - adapt);
    if (off > adapt * (settled ? 0.002 : 0.0004)) { settled = false; adapt += (target - adapt) * (1 - exp(-dt / (off < adapt * 0.008 ? 0.08 : 0.4))); } else settled = true;      // (the last percent, which nobody sees, goes quickly: until it is done the page cannot rest)
    lzOutGain.value = min(1, HOLD / adapt);
    if (app.gi && app.whiteBalance) balance(dt);
    if (r.toneMappingExposure !== written) base = r.toneMappingExposure;   // someone else set a new base exposure
    written = base * adapt; r.toneMappingExposure = written;
    signalGain.value = 1 / max(0.05, written * lzOutGain.value); lzReflCap.value = 1.4 / max(0.05, written); selfGain.value = (app.photoEnv?.active ? 0.30 : 1) / max(0.05, written);
    // glow is computed before exposure: scale it back when the camera has opened up for a dim room, or every lamp turns to fog
    if (app.bloom) app.bloom.strength = 0.2 / Math.pow(max(1, written / 0.74), 0.9);
  };
  return { look, get settled() { return settled; }, get adapt() { return adapt; }, get outLum() { return outLum; } };
}
