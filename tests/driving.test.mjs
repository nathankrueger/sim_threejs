// The physics of driving, crashing and taking the camper off, as plain numbers (no browser). What is held to: the owner's own figures (13,000 lb in all, 4,750 of it the camper, 500 hp, 1,200 lb-ft), Ford's axle
// weights, and what a rig like this does on a road: it dives, squats and leans, but not wildly; it stands still when it stands; it falls over when it should and not before.
import test from 'node:test';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import { Cage, camperCage, truckCage } from '../src/drive/crush.js';
import { Loose } from '../src/drive/debris.js';
import { Timber, bears } from '../src/drive/felling.js';
import { KIND } from '../src/drive/ground.js';
import { ONTYRE, Vehicle } from '../src/drive/vehicle.js';

const MPH = 0.44704, LB = 0.45359237 * 9.80665, DEG = 180 / Math.PI, between = (v, a, b, what) => assert.ok(v >= a && v <= b, `${what}: ${v.toFixed(2)}, should be ${a} to ${b}`);
const flat = (mu = 1, grade = 0, kind = null) => (x, z, o) => { const s = Math.atan(grade); return Object.assign(o, { h: x * grade, nx: -Math.sin(s), ny: Math.cos(s), nz: 0, mu, rough: 0, roll: 0.011, soft: 0 }, kind && KIND[kind] ? { mu: KIND[kind].mu, roll: KIND[kind].roll, soft: KIND[kind].soft, kind } : {}); };
const inp = (o) => ({ throttle: 0, brake: 0, steer: 0, gear: 'P', drive: '2H', traction: true, exhaustBrake: true, mode: 'Normal', ...o }), run = (v, secs, f, dt = 1 / 60) => { for (let t = 0; t < secs; t += dt) v.step(dt, f(t)); };
const rolling = (mph, ground = flat()) => { const v = new Vehicle(ground).place(0, 0, 0); run(v, 0.5, () => inp()); v.v[0] = mph * MPH; v.wheels.spin.fill(mph * MPH / 0.39); v.asleep = false; return v; };

test('it weighs what it weighs, and stands still', () => {
  const v = new Vehicle(flat()).place(0, 0, 0); run(v, 4, () => inp()); const front = v.tyres[0].load + v.tyres[1].load, all = v.tyres.reduce((s, t) => s + t.load, 0);
  between(all / LB, 12850, 13150, 'pounds on the ground'); between(front / LB, 4700, 5150, 'pounds on the front axle'); assert.ok(v.asleep, 'the sums do not come to rest'); between(Math.hypot(...v.p) * 1000, 0, 3, 'mm it has moved'); void ONTYRE;
});
test('it pulls, brakes and leans like a loaded one-ton truck', () => {
  let v = new Vehicle(flat()).place(0, 0, 0); v.power.start(); run(v, 1, () => inp({ gear: 'D', brake: 1 })); let sixty = 0, squat = 0; run(v, 20, (t) => { if (!sixty && v.speed > 60 * MPH) sixty = t; squat = Math.max(squat, v.pitch * DEG); return inp({ gear: 'D', throttle: 1 }); });
  between(sixty, 8, 12, 'seconds to 60 mph'); between(squat, 0.4, 3.5, 'degrees it squats');
  v = rolling(60); const x = v.p[0]; let dive = 0, t = 0; while (v.speed > 0.1 && t < 12) { v.step(1 / 60, inp({ gear: 'N', brake: 1 })); t += 1 / 60; dive = Math.min(dive, v.pitch * DEG); } between((v.p[0] - x) * 3.281, 130, 210, 'feet from 60 mph to a stop'); between(-dive, 0.5, 4, 'degrees it dives');
  v = new Vehicle(flat()).place(0, 0, 0); v.power.start(); run(v, 20, () => inp({ gear: 'D', throttle: Math.max(0, Math.min(1, (45 * MPH - v.speed) * 0.4 + 0.1)) })); let lean = 0, g = 0, n = 0; run(v, 8, (s) => { if (s > 5) { lean += v.roll * DEG; g += v.acc[2] / 9.81; n++; } return inp({ gear: 'D', steer: 0.055, throttle: Math.max(0, Math.min(1, (45 * MPH - v.speed) * 0.4 + 0.1)) }); }); between(Math.abs(lean / n / (g / n) * 0.3), 2, 6, 'degrees it leans at 0.3 g');
});
test('it falls over when it should: slowly tilted at about 31 degrees with the camper, 47 without', () => {
  for (const [off, lo, hi] of [[false, 27, 35], [true, 41, 53]]) { let a = 0; const g = (x, z, o) => { const s = a / DEG; return Object.assign(o, { h: z * Math.tan(s), nx: 0, ny: Math.cos(s), nz: -Math.sin(s), mu: 1.6, rough: 0, roll: 0.01, soft: 0 }); }, v = new Vehicle(g); if (off) { v.untie(); v.camper.on = false; } v.place(0, 0, 0); let over = 0; for (let t = 0; t < 80 && !over; t += 1 / 60) { a = Math.min(60, t * 0.8); v.asleep = false; v.step(1 / 60, inp({ park: true })); if (Math.abs(v.roll * DEG) > a + 22) over = a; } between(over, lo, hi, off ? 'empty truck' : 'with the camper'); }
});
test('the tyres know what they stand on', () => { // (a comment once swallowed this line: gravel had the grip of dry asphalt, and there were no tracks)
  const v = new Vehicle(flat(1, 0, 'gravel')).place(0, 0, 0); run(v, 1, () => inp()); for (const t of v.tyres) { assert.equal(t.kind, 'gravel'); assert.equal(t.mu, KIND.gravel.mu); assert.ok(t.on); assert.ok(Math.hypot(t.x - v.p[0], t.z - v.p[2]) < 6); }
});
test('the camper comes off on its legs, and its weight is on them', () => {
  const v = new Vehicle(flat()).place(0, 0, 0); run(v, 1, () => inp()); v.untie(); const c = v.camper; c.feet = [[1.525, -1.152], [1.525, 1.152], [-2.17, -1.142], [-2.17, 1.1165]]; c.legs = [0.02, 0.02, 0.02, 0.02]; run(v, 8, () => { c.run.fill(0.03); return inp(); }); c.run.fill(0); run(v, 3, () => inp());
  between(c.load.reduce((s, f) => s + f, 0) / LB, 4700, 4800, 'pounds on the four jacks'); assert.ok(v.lifted() > 0.05, `only ${(v.lifted() * 100).toFixed(1)} cm above the bed`); assert.equal(v.tie(), false, 'it can be tied down in mid-air');
});

/** drives into one trunk of radius r and tells how it went */
const ram = (r, mph, off = 0) => {
  const ground = flat(1, 0, 'gravel'), v = rolling(mph, ground); let gone = false; const T = new Timber({ around: (x, z, q, f) => { if (!gone && Math.hypot(12 - x, off - z) < q) f(12, 0, off, r / 0.19, 0, 1, 0.5, 0, 0); }, ground, take: () => { gone = true; } }); let worst = 0; v.solid = (F, Q) => T.solid(v, F, Q);
  run(v, 5, () => { T.gather(v); T.step(1 / 60, v); for (const t of T.list) worst = Math.max(worst, t.deep || 0); return inp({ gear: 'N' }); }); return { v, t: T.list[0], deep: worst, past: v.p[0] + 5.45 - 12 };
};
test('trees: a stout trunk stops it, a thin one snaps, and nothing goes through the cab', () => {
  assert.ok(bears(0.19) > bears(0.10) * 4, 'thickness hardly matters'); let q = ram(0.19, 10); assert.equal(q.t.state, 'stand'); between(Math.abs(q.v.speed), 0, 1, 'speed after a 38 cm trunk at 10 mph'); assert.ok(q.past < 0.5, 'it went through');
  q = ram(0.06, 30); assert.equal(q.t.state, 'log', 'a 12 cm trunk withstood 30 mph'); assert.ok(q.v.speed > 8, 'a thin tree stopped it');
  q = ram(0.19, 45); assert.equal(q.t.state, 'log', 'a 38 cm trunk withstood 45 mph'); for (const mph of [10, 25, 45, 65]) for (const r of [0.12, 0.19, 0.224]) { const w = ram(r, mph, 0.3); assert.ok(w.deep < 1.25, `${mph} mph into ${(r * 200).toFixed(0)} cm: ${w.deep.toFixed(2)} m deep, that is in the cab`); assert.ok([...w.v.p, ...w.v.q].every(Number.isFinite)); }
});
test('a felled tree comes to rest on the ground, not in it and not above it', () => { const q = ram(0.15, 40), t = q.t; assert.equal(t.state, 'log'); const g = flat(1, 0, 'gravel'), T = new Timber({ around() {}, ground: g }); T.list = [t]; for (let i = 0; i < 900; i++) T.step(1 / 60, null); assert.ok(t.asleep, 'it never comes to rest'); between(t.c[1], 0, 1.4, 'height of its middle'); });

test('metal: the nose folds round the trunk layer by layer, the cab stays a cab', () => {
  const c = truckCage(), o = [0, 0, 0]; for (let i = 1; i <= 20; i++) { c.trunk(5.45 - i * 0.035 + 0.19, 0.25, 0.19, [-1, 0, 0]); c.settle(6); } const x = (at, z = 0.25) => at + c.at(at, 0.9, z, o)[0]; assert.ok(c.at(5.4, 0.9, 0.25, o)[0] < -0.6, 'the front did not go back'); for (const [a, b] of [[5.4, 5.0], [5.0, 4.6], [4.6, 4.2]]) assert.ok(x(a) > x(b) + 0.03, 'metal turned inside out'); assert.ok(Math.abs(c.at(3.0, 1.0, 0.25, o)[0]) < 0.08, 'the cab caved in'); assert.ok(c.at(5.4, 0.9, -0.6, o)[0] < c.at(5.4, 0.9, -1.0, o)[0], 'the bumper does not pull its ends along'); c.reset(); assert.ok(Math.hypot(...c.at(5.4, 0.9, 0.25, o)) < 1e-9, 'reset leaves a dent');
  const k = camperCage(); k.plane(0.4, 3.2, 0, 0, -1, 0, 0.6, 1.2); k.settle(6); assert.ok(k.at(0.4, 3.45, 0, o)[1] < -0.1, 'the roof does not give way'); assert.ok(k instanceof Cage);
});
test('torn parts fall, hang by their mount if one holds, and lie still', () => {
  const g = flat(1, 0, 'gravel'), a = new Loose({ mass: 20, half: [0.9, 0.1, 0.1], at: [0, 1, 0], q: [0, 0, 0, 1], v: [6, 1, 0], w: [0, 2, 3] }); for (let i = 0; i < 900; i++) a.step(1 / 60, g, null); assert.ok(a.asleep); between(a.c[1], 0.02, 0.35, 'height'); assert.ok(a.c.every(Number.isFinite));
  const h = new Loose({ mass: 20, half: [0.1, 0.1, 0.9], at: [0, 1, 0], q: [0, 0, 0, 1], pin: { at: [0, 0, 0.8], hold: 5000 } }); h.hook = [0, 1, 0.8]; for (let i = 0; i < 300; i++) h.step(1 / 60, g, null); assert.ok(h.pin, 'its mount let go though nothing pulled'); const R = h.R, y = h.c[1] + R[5] * 0.8; between(y, 0.8, 1.05, 'height of the mount'); assert.ok(h.c[1] < 0.9, 'it does not hang down');
});

test('the stars stand where they do over Montana in July', { skip: fs.existsSync(new URL('../public/world/stars.bin', import.meta.url)) ? false : 'no public/world' }, async () => {
  const { Stars } = await import('../src/drive/world/stars.js'), { Vector3 } = await import('three'), S = new Stars(new Uint8Array(fs.readFileSync(new URL('../public/world/stars.bin', import.meta.url))), null), p = S.points.geometry.attributes.position, D = 180 / Math.PI;
  const at = (ra, de, f) => { const a = ra / 12 * Math.PI, d = de / D, v = new Vector3(Math.cos(d) * Math.cos(a), Math.cos(d) * Math.sin(a), Math.sin(d)); let best = -1, k = 0; for (let i = 0; i < p.count; i++) { const c = v.x * p.getX(i) + v.y * p.getY(i) + v.z * p.getZ(i); if (c > best) { best = c; k = i; } } assert.ok(best > 0.99999, 'no star there'); S.turn(f, 1, 1); const w = new Vector3().fromBufferAttribute(p, k).applyMatrix3(S.sky.value); return { high: Math.asin(w.y) * D, east: w.x, south: w.z, v: S.points.geometry.attributes.how.getW(k) }; };
  for (const f of [0, 0.2, 0.5, 0.8]) { const n = at(2.5303, 89.264, f); assert.ok(Math.abs(n.high - 48.3) < 1 && n.south < -0.6 && Math.abs(n.east) < 0.02, `the North Star at ${f}: ${n.high.toFixed(1)}° high`); }
  const vega = at(18.6156, 38.784, 0); assert.ok(vega.high > 72 && Math.abs(vega.v - 0.03) < 0.05, `Vega at midnight: ${vega.high.toFixed(0)}° high`);
  const arcturus = [at(14.261, 19.182, 21 / 24), at(14.261, 19.182, 1 / 24)]; assert.ok(arcturus[0].high > arcturus[1].high && arcturus[1].east < 0, 'the sky turns the wrong way round');
});

test('Reset finds its place clear: what was felled there is gone, what lies elsewhere stays', () => {
  const W = new Timber({ around: () => {}, ground: (x, z, o) => Object.assign(o, { h: 0, nx: 0, ny: 1, nz: 0 }), take: () => {} }), h = Math.SQRT1_2, log = (x, z, along) => ({ state: 'log', c: [x, 0.2, z], q: along ? [0, 0, -h, h] : [h, 0, 0, h], L: 18, mid: 6.8, r: 0.2, H: 18 });      // lying along x, or along z
  const across = log(0, 8, false), beside = log(3, 9, true), gone = log(30, 0, true), stump = { state: 'stand', x: 2, z: 1, H: 15, r: 0.2 }; W.list.push(across, beside, gone, stump); W.clearAt(0, 0, 5); assert.deepEqual(W.list, [beside, gone]);
});
