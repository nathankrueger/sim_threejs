// Walking rules on small hand-made worlds (no browser; milliseconds).
import test from 'node:test';
import assert from 'node:assert/strict';
import { stepWalker, WALK } from '../src/core/walker.js';

const box = (x0, y0, z0, x1, y1, z1, o) => ({ min: { x: x0, y: y0, z: z0 }, max: { x: x1, y: y1, z: z1 }, walkable: false, solid: false, climb: false, ...o });
const ground = box(-100, -1, -100, 100, 0, 100, { walkable: true });
const FLOOR = 1.305, DECK = 0.899;   // the real rig: a 0.406 m rise from rear deck to camper floor
const deck = box(-3, 0.81, -1, 0, DECK, 1, { walkable: true }), floor = box(0, 1.245, -1, 5, FLOOR, 1, { walkable: true });
const start = (x, y, z = 0) => ({ x, y, z, vy: 0, eyeNow: WALK.eye, lag: 0 });
const walk = (s, vx, vz, world, secs, dt, each) => { for (let t = 0; t < secs; t += dt) { stepWalker(s, vx * dt, vz * dt, world, dt); each?.(s); } return s; };

for (const dt of [1 / 120, 1 / 60, 1 / 30, 0.05, 0.25]) for (const v of [1, 3, 6]) {
  test(`steps from the deck up onto the camper floor (${(1 / dt).toFixed(0)} fps, ${v} m/s)`, () => {
    const s = walk(start(-1, DECK), v, 0, { boxes: [ground, deck, floor] }, 4 / v, dt, (q) => assert.ok(q.x < 0 || q.y >= FLOOR - 1e-6, `below the floor at x=${q.x.toFixed(2)}, feet ${q.y.toFixed(2)}`));
    assert.ok(s.x > 0.5); assert.equal(+s.y.toFixed(3), FLOOR);
  });
}
test('a floor too high to step onto blocks you instead of letting you walk in under it', () => {
  const s = walk(start(-1, 0), 6, 0, { boxes: [ground, floor] }, 2, 0.05);
  assert.ok(s.x <= 0, `got under the floor: x=${s.x}`); assert.equal(s.y, 0);
});
test('you slide along a floor edge you cannot climb', () => {
  const s = walk(start(-0.5, 0, -0.8), 3, 3, { boxes: [ground, floor] }, 0.4, 1 / 60);
  assert.ok(s.x <= 0 && s.z > 0.2);
});
test('no tunnelling through a 4 cm wall at a run and 4 fps', () => {
  const s = walk(start(-1, 0), 6, 0, { boxes: [ground, box(0, 0, -5, 0.04, 3, 5, { solid: true })] }, 2, 0.25);
  assert.ok(s.x <= -WALK.radius + 1e-6, `x=${s.x}`);
});
test('cabin floor is a hard limit even with no floor collider at all', () => {
  const world = { boxes: [ground], floorAt: (x) => (x > 0 ? FLOOR : -Infinity) };
  walk(start(1, FLOOR), 3, 0, world, 2, 0.05, (s) => assert.ok(s.y >= FLOOR));
  walk(start(1, 0.2), 0, 0, world, 0.1, 0.05, (s) => assert.ok(s.y >= FLOOR));   // even if something put you below it
});
test('falling lands exactly on the surface below', () => {
  const s = walk(start(-2.9, DECK), -3, 0, { boxes: [ground, deck] }, 2, 0.05); assert.equal(s.y, 0);
});
test('the camera glides up a step instead of jumping', () => {
  const s = start(-0.02, DECK); stepWalker(s, 0.05, 0, { boxes: [ground, deck, floor] }, 1 / 60);
  assert.equal(s.y, FLOOR); assert.ok(s.lag > 0.25, `lag ${s.lag}`);
  walk(s, 0, 0, { boxes: [ground, deck, floor] }, 1, 1 / 60); assert.equal(s.lag, 0);
});
test('climbs a waist-high "climb" surface but not an ordinary one', () => {
  const hi = (climb) => ({ boxes: [ground, box(1, 0, -1, 3, 1.05, 1, { walkable: true, solid: true, climb })] });
  assert.equal(walk(start(0, 0), 3, 0, hi(true), 0.8, 1 / 60).y, 1.05); assert.ok(walk(start(0, 0), 3, 0, hi(false), 0.8, 1 / 60).x < 1);
});
test('climbs over the wall in front of a climbable bed, without a gap to fall into', () => {
  const world = { boxes: [ground, box(0.99, 0, -1, 1.03, 0.85, 1, { solid: true }), box(0.98, 0.9, -1, 3, 1.05, 1, { walkable: true, solid: true, climb: true })] };
  const s = walk(start(0, 0), 3, 0, world, 0.8, 1 / 60); assert.equal(s.y, 1.05); assert.ok(s.x > 1.5);
});
test('an ordinary wall next to nothing climbable still blocks', () => {
  assert.ok(walk(start(0, 0), 3, 0, { boxes: [ground, box(1, 0, -1, 1.04, 0.85, 1, { solid: true })] }, 0.8, 1 / 60).x < 1);
});
test('squeezed between furniture and a thin wall you stay inside', () => {
  const S = { solid: true }, boxes = [ground, box(-3, 0, -1.02, 3, 3, -0.98, S), box(0.68, 0, -1, 1.3, 0.8, 0, S), box(-0.1, 0.7, -1, 0.67, 0.75, 0, S), box(-1, 0, -1, -0.45, 0.8, 0, S)];
  let seed = 3; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, s = start(-0.27, 0, -0.5);
  for (let i = 0; i < 20000; i++) { const a = rnd() * 6.283; for (let k = 0; k < 4; k++) stepWalker(s, Math.cos(a) * 0.3, Math.sin(a) * 0.3, { boxes }, 0.05); assert.ok(s.z > -0.98 || Math.abs(s.x) > 3, `through the wall at ${s.x.toFixed(2)}, ${s.z.toFixed(2)}`); if (Math.hypot(s.x, s.z) > 2) { s.x = -0.27; s.z = -0.5; } }
});
test('low furniture is stood on, never sunk into', () => {
  const world = { boxes: [ground, box(-2, 0, -1, 1, 0.28, 1, { walkable: true }), box(1, 0, -1, 2, 0.58, 1, { solid: true })] }, s = start(0, 0.28);
  walk(s, 3, 0, world, 0.5, 1 / 60, (q) => assert.ok(q.x < 1 || q.y >= 0.58, `sank into it at x=${q.x.toFixed(2)}, feet ${q.y.toFixed(2)}`)); assert.equal(s.y, 0.58);
});
test('your head never goes through a sloping wall, standing, kneeling or crouched, at any speed', () => {
  // a bed under a roof that comes down to it at x = 2: 45 degrees
  const topAt = (x) => 2 - x, bed = box(-3, -0.5, -1, 4, 0, 1, { walkable: true });
  for (const crouch of [false, true]) for (const dt of [1 / 120, 1 / 30, 0.25]) for (const v of [0.5, 3, 6]) {
    const world = { boxes: [bed], topAt, eyeAt: (x) => { const up = Math.min(WALK.eye, Math.max(WALK.low, topAt(x))); return crouch ? Math.max(WALK.low, up * 0.6) : up; } };
    const s = walk(start(-1, 0), v, 0, world, 8 / v, dt, (q) => assert.ok(q.y + q.eyeNow - q.lag <= topAt(q.x) + 1e-6, `head ${(q.y + q.eyeNow - q.lag).toFixed(2)} above the roof ${topAt(q.x).toFixed(2)} at x=${q.x.toFixed(2)}`));
    assert.ok(s.x > 1.4 && s.x <= 2 - WALK.low + 1e-6, `ended at x=${s.x.toFixed(2)}`);
  }
});

test('next to something the head cannot be in, the camera comes to rest and stays there (no shaking)', () => {
  for (const [a, b] of [[0.10, 0.52], [0.95, 1.30], [1.45, 3.00]]) for (const dt of [1 / 144, 1 / 60, 1 / 30, 0.05]) {      // solid between heights a and b over the floor
    const solid = (y, r) => y + r > a && y - r < b, head = { near: (x, y, z, r) => solid(y, r), clear: (x, y, z, r, lo, hi) => { for (let d = 0; d < 3; d += 0.01) { if (y - d >= lo && y - d <= hi && !solid(y - d, r)) return y - d; if (y + d >= lo && y + d <= hi && !solid(y + d, r)) return y + d; } return null; } };
    const s = { x: 0, y: 0, z: 0, vy: 0, eyeNow: 1.62, lag: 0 }, floor = { min: { x: -5, y: -1, z: -5 }, max: { x: 5, y: 0, z: 5 }, walkable: true, solid: false }, world = { boxes: [floor], head, eyeAt: () => 0.45 + 0.6 * (a > 0.5) }, ys = [];
    for (let i = 0; i < 400; i++) { stepWalker(s, 0, 0, world, dt); if (i >= 300) ys.push(s.y + s.eyeNow - s.lag); }
    assert.ok(Math.max(...ys) - Math.min(...ys) < 1e-6, `shakes by ${(Math.max(...ys) - Math.min(...ys)).toFixed(4)} m (solid ${a}..${b}, dt ${dt.toFixed(3)})`); assert.ok(!solid(ys.at(-1), 0.1), `rests inside the solid at ${ys.at(-1)}`);
  }
});

test('a door that swings through you makes you step aside, smoothly, and never sends you to the floor', () => {
  // a 32 cm wide cabinet door, 25 cm off the floor, hinged at (0, 0.34) on the side of a 70 cm aisle, opens by 100 degrees in 0.9 s
  const wall = (z0, z1) => box(-3, 0, z0, 3, 2.5, z1, { solid: true }), floor = box(-3, -1, -2, 3, 0, 2, { walkable: true });
  for (const dt of [1 / 120, 1 / 60, 1 / 30]) for (const [x0, z0] of [[0.05, 0.12], [0.12, 0.05], [0.2, 0.14], [0.28, 0.1], [0.15, 0.16], [-0.05, 0.05]]) {
    let ang = 0; const door = (x, y, z, r) => { if (y + r < 0.25 || y - r > 2.2) return false; const c = Math.cos(ang), s = Math.sin(ang), dx = x, dz = 0.34 - z, u = Math.min(0.32, Math.max(0, dx * c + dz * s)), v = -dx * s + dz * c; return Math.hypot(dx * c + dz * s - u, Math.max(0, Math.abs(v) - 0.01)) < r; };
    const head = { near: door, nearFixed: () => false, clear: (x, y, z, r, lo, hi) => { for (let d = 0; d < 3; d += 0.01) { if (y - d >= lo && y - d <= hi && !door(x, y - d, z, r)) return y - d; if (y + d <= hi && !door(x, y + d, z, r)) return y + d; } return null; } };
    const s = { x: x0, y: 0, z: z0, vy: 0, eyeNow: WALK.eye, lag: 0 }, world = { boxes: [floor, wall(0.36, 0.5), wall(-0.5, -0.36)], head }; let px = s.x, pz = s.z;
    for (let t = 0; t < 1.6; t += dt) { ang = Math.min(1, t / 0.9) * 1.745; stepWalker(s, 0, 0, world, dt); const h = s.y + s.eyeNow - s.lag;
      assert.ok(h > WALK.eye - 0.26, `ducked to ${h.toFixed(2)} m at t=${t.toFixed(2)} from (${x0}, ${z0})`); assert.ok(Math.hypot(s.x - px, s.z - pz) <= 2.6 * dt + 0.011, `jumped ${Math.hypot(s.x - px, s.z - pz).toFixed(3)} m in a frame`); px = s.x; pz = s.z; }
    assert.ok(!door(s.x, s.y + s.eyeNow - s.lag, s.z, 0.08), `head ends inside the door from (${x0}, ${z0})`); assert.ok(Math.hypot(s.x - x0, s.z - z0) < 0.6, 'pushed much too far');
  }
});

// ---- outside (user, iPhone, 2026-12-24: "shouldn't happen": his head was inside the propane bottle on its pulled-out tray)
const free = (inside) => (x, y, z, r, lo, hi) => { for (let d = 0; d < 3; d += 0.01) { if (y - d >= lo && y - d <= hi && !inside(x, y - d, z, r)) return y - d; if (y + d <= hi && !inside(x, y + d, z, r)) return y + d; } return null; };
/** something that moves: a box, with the head room and the body room it leaves */
const part = (x0, y0, z0, x1, y1, z1) => { const near = (x, y, z, r) => Math.hypot(Math.max(x0 - x, x - x1, 0), Math.max(y0 - y, y - y1, 0), Math.max(z0 - z, z - z1, 0)) < r; return { near, nearFixed: () => false, clear: free(near), body: (x, a, b, z, r) => { for (let y = a; y <= b + 1e-9; y += 0.05) if (near(x, y, z, r)) return true; return false; } }; };
test('a tray that is out, a mirror: nobody gets into it or jumps through it, at any speed and rate of pictures', () => {
  for (const [y0, y1] of [[1.6, 2.1], [1.38, 1.69], [0.6, 1.2]]) for (const dt of [1 / 60, 0.05, 0.25]) for (const v of [3, 6]) for (const z of [-0.2, 0, 0.13]) {
    const head = part(1, y0, -0.25, 1.35, y1, 0.25), world = { boxes: [ground], head }; let least = 9;
    walk(start(0, 0, z), v, 0, world, 3 / v, dt, (s) => { const h = s.y + s.eyeNow - s.lag; assert.ok(!head.near(s.x, h, s.z, 0.1), `head in it at ${s.x.toFixed(2)}, ${h.toFixed(2)}, ${s.z.toFixed(2)}`); assert.ok(!head.body(s.x, s.y + WALK.stepUp, h, s.z, 0.1), 'body in it'); assert.ok(h > WALK.eye - 0.25, `ducked to ${h.toFixed(2)}`); least = Math.min(least, Math.abs(s.x - 1)); });
  }
});
test('put into something, you stand beside it at once; pushed by something, never faster than 7 m/s', () => {
  const head = part(1, 1.6, -0.25, 1.35, 2.1, 0.25), s = start(1.2, 0, 0); stepWalker(s, 0, 0, { boxes: [ground], head, fresh: true }, 1 / 60); assert.ok(!head.near(s.x, s.y + s.eyeNow, s.z, WALK.head)); assert.ok(Math.hypot(s.x - 1.2, s.z) < 0.6);
  const q = start(1.2, 0, 0); for (let i = 0; i < 40; i++) { const x = q.x, z = q.z; stepWalker(q, 0, 0, { boxes: [ground], head }, 1 / 60); assert.ok(Math.hypot(q.x - x, q.z - z) * 60 < 7); } assert.ok(!head.near(q.x, q.y + q.eyeNow, q.z, WALK.head));
});
test('nobody crouches in under the cabin', () => {
  const world = { boxes: [ground, box(0, 1.25, -1, 5, FLOOR, 1, { walkable: true })], floorAt: (x) => (x > 0 ? FLOOR : -Infinity), eyeAt: () => 0.6 };
  const s = { ...start(-1, 0), eyeNow: 0.6 }; walk(s, 3, 0, world, 2, 1 / 60); assert.ok(s.x <= 0 && s.y === 0, `x ${s.x.toFixed(2)}, feet ${s.y.toFixed(2)}`);
});
// Over the threshold rule 8 begins: beside an open screen door the shoulders are too near at once, the head is not. He is moved aside, and the head must not come nearer on the way (running, it came to 9 cm).
test('stepping aside for the body never takes the head nearer to the part', () => {
  let tried = 0; for (const dt of [1 / 120, 1 / 60, 1 / 30, 0.05]) for (const v of [3, 6]) for (const deg of [-150, -120, -90, -60, -30, 0, 30, 60, 90, 120, 150, 180]) for (const [x, z] of [[0.1, -0.112], [0.3, -0.108], [0.55, -0.115], [0.70, 0.02], [0.68, -0.07]]) {
    const head = part(0, 0.2, 0, 0.6, 2.2, 0.026), s = start(x, 0, z), a = deg * Math.PI / 180; if (head.near(s.x, WALK.eye, s.z, WALK.head)) continue; tried++; s.trail = [];
    for (let i = 0; i < 0.5 / dt; i++) stepWalker(s, Math.cos(a) * v * dt, Math.sin(a) * v * dt, { boxes: [ground], head }, dt);
    for (const [px, py, pz] of s.trail) assert.ok(!head.near(px, py, pz, WALK.head - 0.003), `from ${x}, ${z}, ${deg} degrees at ${v} m/s, ${Math.round(1 / dt)} pictures a second: the head at ${px.toFixed(3)}, ${pz.toFixed(3)}`);
  }
  assert.ok(tried > 300);
});
