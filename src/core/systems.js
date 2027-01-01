// RV systems simulation — the single source of truth for tanks, water, power,
// propane and climate. Appliance modules READ and CALL into this; the monitor
// panel and HUD display it. Ticked every frame from app.js.
import { CAPACITY } from '../layout.js';

const listeners = new Set();

export const sys = {
  // Tanks (gallons)
  fresh: 30, grey: 9, black: 4,
  // Water
  pumpOn: false,
  cityWater: false,
  pumpRunning: false,            // the demand pump is turning right now
  pressure: 0,                   // in the lines, 1 = the pump's cut-off (55 psi)
  waterHeater: { gas: false, electric: false, tempF: 58, burning: false },
  // Power
  battery: { soc: 0.91, capacityAh: CAPACITY.batteryAh, volts: 13.3, amps: 0 },
  shorePower: false,
  generatorRunning: false,
  onRoad: false, cordToGenerator: false,      // out on Skyland there is no hookup: the cord goes to the Honda, and without it the Honda feeds nothing (owner, 2026-12-31)
  batteryDisconnect: false,      // red key switch by the door (5603): true = disconnected
  solarWatts: 0,
  // Propane (fraction full per 20 lb cylinder)
  propane: { a: 0.72, b: 1.0, valveA: true, valveB: true, active: 'a' },
  // Climate
  thermostat: { mode: 'off', setF: 70, fan: 'auto' }, // mode: off|cool|heat|fan
  cabinF: 64, outsideF: 58,
  acRunning: false, furnaceRunning: false,
  // Draws registered by appliances this frame (gallons/min, amps, BTU/h)
  _water: new Map(), _amps: new Map(), _lp: new Map(),
};

export function onSystems(fn) { listeners.add(fn); return () => listeners.delete(fn); }

/** Is 12V house power available (battery connected and not dead)? */
export function has12V() { return !sys.batteryDisconnect && sys.battery.soc > 0.02; }
/** Is 120V available (shore or generator)? */
export function has120V() { return sys.shorePower || (sys.generatorRunning && (!sys.onRoad || sys.cordToGenerator)); }
export function hasPropane() {
  const p = sys.propane;
  return (p.valveA && p.a > 0.001) || (p.valveB && p.b > 0.001);
}

/**
 * Request water flow from a fixture. Returns the fraction of requested flow
 * actually available (0 if pump off / tank empty / no 12V).
 *   id: fixture id, gpm: requested gallons/min, hotFrac: 0..1 hot mix, drain: 'grey'|'black'
 */
export function requestWater(id, gpm, { hotFrac = 0, drain = 'grey' } = {}) {
  if (gpm <= 0) { sys._water.delete(id); return 0; }
  const supply = sys.cityWater || (sys.pumpOn && has12V() && sys.fresh > 0.05);
  if (!supply) { sys._water.delete(id); return 0; }
  sys._water.set(id, { gpm, hotFrac, drain });
  return 1;
}
export function stopWater(id) { sys._water.delete(id); }
/** Water temperature (°F) delivered at a given hot fraction. */
export function waterTempF(hotFrac) { return 55 + (sys.waterHeater.tempF - 55) * hotFrac; }
/** One-off dump into a tank (toilet flush etc.). */
export function addToTank(tank, gal) { sys[tank] = Math.min(CAPACITY[tank + 'Gal'], sys[tank] + gal); }
export function useFresh(gal) { if (!sys.cityWater) sys.fresh = Math.max(0, sys.fresh - gal); }

/** Register a continuous 12V load in amps (0 to remove). */
export function setLoad(id, amps) { if (amps > 0) sys._amps.set(id, amps); else sys._amps.delete(id); }
/** Register a propane burner in BTU/h (0 to remove). */
export function setPropaneDraw(id, btu) { if (btu > 0) sys._lp.set(id, btu); else sys._lp.delete(id); }

/** Dump tanks (plumbing bay valves). */
export function dumpTank(tank, open, dt) {
  if (!open) return;
  sys[tank] = Math.max(0, sys[tank] - dt * (tank === 'black' ? 0.6 : 0.4)); // gal/s
}

/**
 * A thermostat: starts when it is needed, goes on until there is some to spare, and rests until it is needed again. Without the gap between the two the furnace went on and off at every picture once
 * the room was warm: its blower never stopped and its burner never lit again; and the water heater's flame flashed up for one picture every second.
 */
const calls = (running, needed, enough) => (running ? !enough : needed);
const HOT = 138, COOLED = 120;      // °F, water heater: burner off, burner on again (the lower one is inferred)

let acc = 0, element = false;       // element: the water heater's electric one is on
export function tickSystems(dt, { sunElevation = 0.5 } = {}) {
  // ---- water ----
  let gpmTotal = 0, hot = 0;
  for (const [, w] of sys._water) {
    gpmTotal += w.gpm;
    hot += w.gpm * w.hotFrac;
    const g = (w.gpm * dt) / 60;
    if (!sys.cityWater) sys.fresh = Math.max(0, sys.fresh - g);
    if (CAPACITY[w.drain + 'Gal']) sys[w.drain] = Math.min(CAPACITY[w.drain + 'Gal'], sys[w.drain] + g);      // the outdoor shower drains onto the ground
  }
  // A demand pump: it runs until the lines are up to pressure, then a tap lets the pressure down and it kicks in again. With water flowing its switch
  // works in a narrow band: a third of a second of pumping (brr-brr), a longer pause, about once a second (user, 2026-12-23). With every
  // tap shut it runs when the switch is thrown, and then about once in half an hour, for what seeps back (user).
  const canPump = !sys.cityWater && sys.pumpOn && has12V() && sys.fresh > 0.05, LOW = gpmTotal > 0 ? 0.86 : 0.45;
  if (sys.pumpRunning ? !canPump || sys.pressure >= 1 : canPump && sys.pressure <= LOW) sys.pumpRunning = !sys.pumpRunning;
  sys.pressure += dt * ((sys.pumpRunning ? 0.66 : 0) - (gpmTotal > 0 ? 0.04 + 0.133 * gpmTotal : (1 - LOW) / 1800));
  sys.pressure = sys.cityWater ? 1 : Math.min(1, Math.max(0, sys.pressure));
  if (sys.fresh <= 0.05 && !sys.cityWater) sys._water.clear();

  // ---- water heater (6 gal): gas ~ 10,000 BTU, electric 1440 W ----
  const wh = sys.waterHeater;
  wh.burning = wh.gas && hasPropane() && has12V() && calls(wh.burning, wh.tempF < COOLED, wh.tempF >= HOT);
  element = wh.electric && has120V() && calls(element, wh.tempF < COOLED, wh.tempF >= HOT);
  const heatRate = (wh.burning ? 0.32 : 0) + (element ? 0.12 : 0); // °F per second (sped up for play)
  wh.tempF += heatRate * dt * 6;
  wh.tempF -= (hot / 60) * dt * 14;                        // drawing hot water cools the tank
  wh.tempF += (55 - wh.tempF) * 0.0004 * dt;               // standby loss
  wh.tempF = Math.min(140, Math.max(40, wh.tempF));
  if (wh.burning) setPropaneDraw('waterHeater', 10000); else setPropaneDraw('waterHeater', 0);

  // ---- climate ----
  const t = sys.thermostat;
  const power12 = has12V();
  sys.acRunning = power12 && has120V() && t.mode === 'cool' && calls(sys.acRunning, sys.cabinF > t.setF, sys.cabinF <= t.setF - 0.5);
  sys.furnaceRunning = power12 && hasPropane() && t.mode === 'heat' && calls(sys.furnaceRunning, sys.cabinF < t.setF, sys.cabinF >= t.setF + 0.5);
  const outside = sys.outsideF;
  sys.cabinF += (outside - sys.cabinF) * 0.002 * dt;              // envelope loss (R7 4-season)
  if (sys.acRunning) sys.cabinF -= 0.05 * dt;
  if (sys.furnaceRunning) { sys.cabinF += 0.08 * dt; setPropaneDraw('furnace', 20000); setLoad('furnaceBlower', 4.5); }
  else { setPropaneDraw('furnace', 0); setLoad('furnaceBlower', 0); }
  if (sys.pumpRunning) setLoad('pump', 6); else setLoad('pump', 0);

  // ---- propane ----
  let btu = 0; for (const [, b] of sys._lp) btu += b;
  const lbPerSec = (btu / 21548) / 3600 * 40; // 21,548 BTU/lb; ×40 time compression
  const p = sys.propane;
  if (p.active === 'a' && (!p.valveA || p.a <= 0)) p.active = 'b';
  if (p.active === 'b' && (!p.valveB || p.b <= 0) && p.valveA && p.a > 0) p.active = 'a';
  if (p.active === 'a') p.a = Math.max(0, p.a - lbPerSec * dt / 20); else p.b = Math.max(0, p.b - lbPerSec * dt / 20);

  // ---- battery ----
  let amps = 0; for (const [, a] of sys._amps) amps += a;
  if (!has12V()) amps = 0;
  sys.solarWatts = Math.max(0, Math.sin(Math.max(0, sunElevation)) * 520);
  const charge = sys.solarWatts / 13.6 + (has120V() ? 55 : 0);
  sys.battery.amps = charge - amps;
  sys.battery.soc = Math.min(1, Math.max(0, sys.battery.soc + (sys.battery.amps * dt * 8) / 3600 / sys.battery.capacityAh)); // ×8 time compression
  const soc = sys.battery.soc;
  sys.battery.volts = 12.8 + (soc - 0.5) * 0.9 + sys.battery.amps * 0.004;

  acc += dt;
  if (acc > 0.25) { acc = 0; for (const f of listeners) f(sys); }
}

/** Level as fraction 0..1 for display. */
export function level(tank) { return sys[tank] / CAPACITY[tank + 'Gal']; }
