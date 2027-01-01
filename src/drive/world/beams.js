// After dark: every lamp that burns on the outside of the rig lights the road, the trees and the dust (light.js, wLamps). The rig's own lamps are three's lights and reach only what the rig is made of.
//   shineOn(app, anchor, eye)     every frame while it is dark; dark(): by day, when they add nothing one could see (and cost nothing)
// The headlamps are worked out as real ones are built: a low beam is brightest just under a cut-off a little below the horizon (a little higher on the right, the American pattern) and gets weaker towards
// the ground in front, so that the road is lit evenly from the bumper to where it fades; the high beam is a narrow far spot on top of it; the fogs are wide, flat and short. Their strengths are inferred:
// 20,000 candela at the hot spot of the two low beams together, 60,000 for the high ones, which is what such lamps give.
import * as THREE from 'three';
import { allLights, getLight } from '../../core/lights.js';
import { light, LAMPS } from './light.js';

const V = () => new THREE.Vector3(), p = V(), d = V(), r = V(), q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
const OUTSIDE = /^(truck\.(puddle|reverse)|ext\.(porch|awningLed))/, CONE = 0, LOW = 1, HIGH = 2, FOG = 3, WHITE = [0.95, 0.98, 1.04];
let n = 0;
/** at, along: on the screen's side; c: strength and colour; kind, cosines of the cone's outer and inner edge, reach */
function put(anchor, eye, at, along, c, kind, outer, inner, reach) {
  if (n >= LAMPS) return; const U = light; U.wLampP.value[n].copy(at).applyMatrix4(anchor).sub(eye); d.copy(along).normalize().transformDirection(anchor); U.wLampD.value[n].copy(d); r.crossVectors(d, UP.set(0, 1, 0).applyQuaternion(q).transformDirection(anchor)).normalize(); U.wLampR.value[n].copy(r);
  U.wLampC.value[n].set(...c); U.wLampK.value[n].set(kind, outer, inner, reach); n++;
}
export function shineOn(app, anchor, eye) {
  n = 0; const T = app.truck, C = app.camper, ahead = V(), S = app.drive?.wreck; T.getWorldQuaternion(q); const torn = S?.names?.length ? (k) => k?.userData.broken : () => false;
  // the headlamps look one per cent downwards
  for (const k of ['L', 'R']) {
    const low = getLight('truck.low' + k); if (!low?.on || !low.light || torn(low.light)) continue; low.light.getWorldPosition(p); ahead.set(1, -0.010, 0).applyQuaternion(q);
    put(anchor, eye, p, ahead, WHITE.map((c) => c * 170), LOW, 0, 0, 260); if (getLight('truck.high' + k)?.on) put(anchor, eye, p, ahead.set(1, -0.002, 0).applyQuaternion(q), WHITE.map((c) => c * 520), HIGH, 0, 0, 600);
    const fog = getLight('truck.fog'); if (fog?.on && fog.at) put(anchor, eye, p.copy(fog.at[k]).applyMatrix4(T.matrixWorld), ahead.set(1, -0.02, 0).applyQuaternion(q), [26, 25, 23], FOG, 0, 0, 60);
  }
  // red behind: the camper's tail lamps, or the truck's when it is not on it; the brakes five times as bright. All of them as one, drawn back a little, which spreads it as wide as the row of them does
  const tail = getLight('truck.tail'), brake = getLight('truck.brake'); if (tail?.on || brake?.on) { const on = app.camperOff ? T : C; on.getWorldQuaternion(q); p.set(app.camperOff ? -0.75 : -1.55, 1.75, 0).applyMatrix4(on.matrixWorld); const k = (tail?.on ? 0.10 : 0) + (brake?.on ? 0.42 : 0); put(anchor, eye, p, ahead.set(-1, -0.05, 0).applyQuaternion(q), [k, k * 0.030, k * 0.012], CONE, -0.25, 1.0, 16); T.getWorldQuaternion(q); }
  for (const fx of allLights()) {
    const l = fx.light; if (!fx.on || !l || !OUTSIDE.test(fx.id) || l.intensity < 0.01) continue; l.getWorldPosition(p); const k = l.intensity / Math.PI, c = [l.color.r * k, l.color.g * k, l.color.b * k];
    if (fx.id === 'truck.reverse') { p.add(ahead.set(1.3, 0.75, 0).applyQuaternion(q)); put(anchor, eye, p, ahead.set(-1, -0.10, 0).applyQuaternion(q), c.map((x) => x * 2.6), CONE, 0.05, 1.0, 26); continue; }      // drawn back like the red ones
    if (l.isSpotLight) { l.target.getWorldPosition(ahead).sub(p); put(anchor, eye, p, ahead, c, CONE, Math.cos(l.angle), Math.cos(l.angle * (1 - l.penumbra)), l.distance); }
  }
  light.wLampN.value = n;
}
export const dark = () => { light.wLampN.value = 0; };
