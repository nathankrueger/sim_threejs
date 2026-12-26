// Tanks, pump, heaters and battery (core/systems.js) by themselves, no browser: hours of camp life in a second.
import test from 'node:test'; import assert from 'node:assert/strict'; import { sys, tickSystems, requestWater, stopWater, setLoad, has12V, level } from '../src/core/systems.js';
const DT = 1 / 60, fresh = structuredClone({ ...sys, _water: null, _amps: null, _lp: null });
const reset = () => { for (const k of ['_water', '_amps', '_lp']) sys[k].clear(); const { _water, _amps, _lp, ...rest } = structuredClone(fresh); Object.assign(sys, rest); tickSystems(0); };
/** runs so many seconds; returns how often `what()` changed, and its values at the end of each second */
const run = (secs, what = () => 0) => { let was = what(), changes = 0; for (let i = 0; i < secs / DT; i++) { tickSystems(DT); const now = what(); if (now !== was) { changes++; was = now; } } return changes; };

test('the furnace heats up to the set temperature and then comes on now and then, not at every picture', () => {
  reset(); sys.thermostat.mode = 'heat'; sys.thermostat.setF = 68; run(5); assert.ok(sys.furnaceRunning, 'cold room: it runs'); run(300);
  assert.ok(sys.cabinF > 67.5 && sys.cabinF < 69, `${sys.cabinF} °F`); const n = run(300, () => sys.furnaceRunning);
  assert.ok(n >= 4 && n <= 60, `${n} times on or off in five minutes`); assert.ok(sys.cabinF > 67.5 && sys.cabinF < 69, `${sys.cabinF} °F`);
  sys.thermostat.mode = 'off'; tickSystems(DT); assert.equal(sys.furnaceRunning, false);
});
test('the air conditioner cools, stops, and needs 120 V', () => {
  reset(); sys.thermostat.mode = 'cool'; sys.thermostat.setF = 62; run(1); assert.equal(sys.acRunning, false, 'no shore power'); sys.shorePower = true; run(1); assert.ok(sys.acRunning);
  assert.ok(run(300, () => sys.acRunning) <= 3); assert.equal(sys.acRunning, false); assert.ok(sys.cabinF <= 61.6);
});
test('the water heater heats once and lets the water cool down before it lights again', () => {
  reset(); sys.waterHeater.gas = true; run(1); assert.ok(sys.waterHeater.burning); run(120); assert.equal(sys.waterHeater.burning, false); assert.ok(sys.waterHeater.tempF > 130);
  assert.equal(run(60, () => sys.waterHeater.burning), 0, 'no flame for the next minute'); sys.waterHeater.gas = false; sys.waterHeater.electric = sys.shorePower = true; sys.waterHeater.tempF = 100; const t = sys.waterHeater.tempF; run(10); assert.ok(sys.waterHeater.tempF > t + 5, 'electric'); assert.equal(sys.waterHeater.burning, false);
  sys.waterHeater.tempF = 119; sys.waterHeater.gas = true; run(1); assert.ok(sys.waterHeater.burning, 'cooled down: it lights'); sys.batteryDisconnect = true; run(1); assert.equal(sys.waterHeater.burning, false, 'no 12 V, no igniter');
});
test('the pump keeps the lines up, runs in short bursts at an open tap, and stops with an empty tank', () => {
  reset(); assert.equal(requestWater('tap', 1.8), 0, 'pump off'); sys.pumpOn = true; run(4); assert.equal(sys.pumpRunning, false); assert.ok(sys.pressure > 0.99);
  assert.equal(requestWater('tap', 1.8), 1); const n = run(20, () => sys.pumpRunning); assert.ok(n >= 20 && n <= 80, `${n} times on or off in 20 s`);
  const before = sys.fresh; run(60, () => { requestWater('tap', 1.8); return 0; }); assert.ok(Math.abs(before - sys.fresh - 1.8) < 0.05, `${before - sys.fresh} gallons in a minute`); sys.fresh = 0.04; run(1); assert.equal(sys.pumpRunning, false); assert.equal(requestWater('tap', 1.8), 0); stopWater('tap');
});
test('what is drawn runs into its tank, and nothing goes over the brim or below empty', () => {
  reset(); sys.cityWater = true; for (let i = 0; i < 40 * 60 * 10; i++) { requestWater('tap', 6, { drain: 'grey' }); tickSystems(DT * 6); } assert.equal(level('grey'), 1); assert.equal(sys.fresh, fresh.fresh, 'city water leaves the tank alone');
  sys.batteryDisconnect = false; sys.battery.soc = 0.021; setLoad('all', 400); for (let i = 0; i < 3600; i++) tickSystems(1, { sunElevation: 0 }); assert.ok(sys.battery.soc >= 0 && sys.battery.soc <= 0.03, `${sys.battery.soc}`); assert.equal(has12V(), sys.battery.soc > 0.02);
  for (const v of [sys.fresh, sys.grey, sys.black, sys.cabinF, sys.waterHeater.tempF, sys.battery.volts, sys.battery.amps]) assert.ok(Number.isFinite(v));
});
