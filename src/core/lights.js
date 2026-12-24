// Switchable light fixtures. IMPORTANT: real THREE lights are created once and
// never added/removed or hidden — "off" is intensity 0 — so toggling never
// triggers a shader recompile. Lens meshes get their own emissive material so
// each fixture glows independently (bloom picks up the emissive).
import * as THREE from 'three';
import { registerInteractable, changed } from './interact.js';
import { emissiveMat } from './materials.js';
import { signalGain } from './outgain.js';

const fixtures = new Map();
/** Lamps indoors, as the picture sees them: by day the eye is set for daylight, and the same lamp adds far less to the room (user). 1 at night. */
let lampDay = 1;
const INDOORS = /^(int\.|truck\.(dome|map)|ext\.awningLed)/;                    // the awnings' strips count as well: by day one hardly sees that they are on
export const lampDaylight = () => lampDay;
export function setLampDaylight(k) { if (Math.abs(k - lampDay) < 0.004) return; lampDay = k; for (const f of fixtures.values()) if (INDOORS.test(f.id)) f.set(f.on); }
let realLightCount = 0;
const MAX_REAL_LIGHTS = 40; // budget guard (forward renderer cost)

/**
 * Create a switchable light.
 * @param {object} o
 *  id, label, group          registry info (group defaults to 'Lights')
 *  parent                    Object3D to attach the light to
 *  position [x,y,z]          light position in parent space
 *  kind 'point'|'spot'|'none' — 'none' = emissive-only (marker lamps)
 *  color, intensity, distance, decay, angle, penumbra, target [x,y,z] (spot)
 *  lenses                    Mesh[] whose material becomes this fixture's emissive lens
 *  lensColor, lensGlow       emissive color & intensity when on
 *  clickTargets              Object3D[] clickable to toggle (defaults to lenses)
 *  register                  false to skip HUD/click registration (e.g. brake lights driven by code)
 *  on                        initial state
 *  soft                      wide lens facing down: little light goes up, no hot spot right beside it (lightzones.js, tracer.c)
 *  signal                    signal lamp outside: lensGlow is how bright the lens looks on the picture, whatever the exposure (tickSignals)
 *  halves                    two lenses, one push button: off, one lens, both, off … (user). [x, y, z]: middle of the first lens, where the light sits then
 *  stowed                    () => true while the lamp is packed away and dark although it is switched on (awnings: setDim)
 *  castShadow                (spot only, use sparingly)
 */
export function createLight(o) {
  const {
    id, label = id, group = 'Lights', parent, position = [0, 0, 0], kind = 'point',
    color = 0xfff1dc, intensity = 3, distance = 6, decay = 2, angle = Math.PI / 3, penumbra = 0.6,
    target = null, lenses = [], lensColor = color, lensGlow = 2.5, clickTargets = null,
    register = true, on = false, castShadow = false, lensBase = null, soft = false, signal = false, halves = null, stowed = null,
  } = o;
  let light = null;
  if (kind !== 'none') {
    if (realLightCount >= MAX_REAL_LIGHTS) console.warn(`[lights] budget exceeded creating ${id}; making it emissive-only`);
    else {
      realLightCount++;
      if (kind === 'spot') {
        light = new THREE.SpotLight(color, 0, distance, angle, penumbra, decay);
        const t = new THREE.Object3D();
        t.position.set(...(target || [position[0], position[1] - 1, position[2]]));
        parent.add(t);
        light.target = t;
        if (castShadow) { light.castShadow = true; light.shadow.mapSize.set(1024, 1024); light.shadow.bias = -0.0004; }
      } else {
        light = new THREE.PointLight(color, 0, distance, decay);
      }
      light.position.set(...position);
      light.userData.fixtureId = id; light.userData.soft = soft; light.userData.lenses = lenses; light.userData.lensGlow = lensGlow;
      parent.add(light);
    }
  }
  const lensMat = emissiveMat(lensColor, { base: lensBase ?? 0xf4f2ec });
  for (const l of lenses) l.material = lensMat;
  const lensMat2 = halves ? emissiveMat(lensColor, { base: lensBase ?? 0xf4f2ec }) : null, both = new THREE.Vector3(...position); if (halves) lenses[1].material = lensMat2;

  const fx = {
    id, label, light, lensMat, lensMat2, signal, on: false, intensity, lensGlow, dim: 1, most: halves ? 2 : 1, level: 0,        // level: how many lenses are lit
    set(v) { return this.setLevel(v ? (this.on ? this.level : this.most) : 0); },
    setLevel(n) {
      const was = this.level;
      this.level = n; this.on = n > 0;
      if (halves && was !== n && n) { // one lens: half the light, from the middle of that lens, and a mirror image half as long
        const u = this.light?.userData; if (this.light) this.light.position.set(...(n === 1 ? halves : [both.x, both.y, both.z]));
        if (u?.lensHalf) { const f = (u.lensBoth ||= u.lensHalf.clone()), h = u.lensHalf = f.clone(); if (n === 1) h[f.x > f.z ? 'x' : 'z'] *= 0.47; } if (u) u.jumped = true;
      }
      const k = this.on ? this.dim * n / this.most : 0;
      if (this.light) this.light.intensity = this.intensity * k * (INDOORS.test(this.id) ? lampDay : 1);
      const glow = this.lensGlow * (this.on ? this.dim : 0) * (INDOORS.test(this.id) ? Math.sqrt(lampDay) : this.signal ? signalGain.value : 1);
      this.lensMat.emissiveIntensity = glow; if (this.lensMat2) this.lensMat2.emissiveIntensity = n === 2 ? glow : 0;
      if (was !== n) changed(); // only notify the UI on real state changes
      return this;
    },
    toggle() { return this.setLevel((this.level + 1) % (this.most + 1)); },
    setDim(d) { this.dim = d; return this.set(this.on); },
  };
  fixtures.set(id, fx);
  fx.set(on);

  const targets = clickTargets || lenses;
  if (register && targets.length) {
    registerInteractable(targets, {
      id, label, group,
      action: () => fx.toggle(),
      state: () => (!fx.on ? 'Off' : stowed?.() ? 'On, dark while the awning is in' : !halves ? 'On' : fx.level === 1 ? 'One light on' : 'Both lights on'),
      verb: () => (!halves ? (fx.on ? 'Turn off' : 'Turn on') : ['One light on', 'Both lights on', 'Turn off'][fx.level]),
    });
  }
  return fx;
}

let lastGain = 1;
/** every frame: signal lamps follow the exposure */
export function tickSignals() {
  if (Math.abs(signalGain.value / lastGain - 1) < 0.01) return;
  lastGain = signalGain.value;
  for (const f of fixtures.values()) if (f.signal && f.on) f.lensMat.emissiveIntensity = f.lensGlow * f.dim * lastGain;
}

export function getLight(id) { return fixtures.get(id); }
export function allLights() { return [...fixtures.values()]; }
export function setAllLights(prefix, on) {
  for (const f of fixtures.values()) if (f.id.startsWith(prefix)) f.set(on);
}
export function realLightsUsed() { return realLightCount; }
