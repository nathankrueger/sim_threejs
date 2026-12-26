// Walk into the REAL camper: the built rig with its real colliders, in headless Chrome (~20 s).
// Hundreds of imperfect approaches at phone-to-desktop frame rates, walking and running.
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

test('walking into the real camper', { timeout: 170000 }, async (t) => {
  const rig = await openRig();
  t.after(() => rig.close());
  const run = (fn, arg) => rig.page.evaluate(fn, arg);
  await run(async () => {
    const app = window.__app, { getInteractable, activate, allInteractables } = await import('/src/core/interact.js'), { tickActuators } = await import('/src/core/anim.js'), L = await import('/src/layout.js');
    const C = L.CAMPER, I = C.interior, w = app.walk, settle = () => { for (let i = 0; i < 400; i++) tickActuators(0.02); app.root.updateMatrixWorld(true); };       // as the next drawn frame would
    const T = (window.T = { app, C, I, w, L, settle, get: getInteractable, activate, ids: () => allInteractables().map((e) => e.id) });
    T.set = (id, re) => { for (let i = 0; i < 4 && getInteractable(id) && !re.test(String(getInteractable(id).state?.())); i++) { activate(id); settle(); } return String(getInteractable(id)?.state?.()); };
    T.inside = (p) => p.x > I.xRear && p.x < I.xFront && Math.abs(p.z) < I.zRight;
    T.walk = ({ from, to, joy = { x: 0, y: -1 }, secs = 3.5, dt = 1 / 60 }) => { // returns where it ended and the first time feet were below the floor inside
      app.setMode('walk', { pos: [from[0], from[1] + w.eye, from[2]], target: [to[0], from[1] + w.eye, to[1]] }); w.feet = from[1]; w.joy = joy; let below = null, low = 9;
      for (let s = 0; s < secs; s += dt) { app._updateWalk(dt); const p = app.camera.position; if (T.inside(p)) { low = Math.min(low, p.y); if (!below && w.feet < C.floorY - 0.001) below = [p.x, w.feet, p.z].map((v) => +v.toFixed(2)); } }
      w.joy = null; const p = app.camera.position; return { x: +p.x.toFixed(2), z: +p.z.toFixed(2), feet: +w.feet.toFixed(3), below, low };
    };
    let seed = 11; T.rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; settle();
  });

  await t.test('closed door stops you on the deck', async () => {
    const r = await run(() => { T.set('door.entry', /^closed/i); return { ...T.walk({ from: [-2.6, 0.9, 0.07], to: [5, 0.07] }), rear: T.I.xRear }; });
    assert.ok(r.x < r.rear, `walked through the closed door to x=${r.x}`);
  });
  await t.test('the two doors latch together: shut they only open as a pair, open the screen can be shut alone, and to shut both it must latch to the main door first (user, 2026-12-23)', async () => {
    const r = await run(async () => {
      const { activate, getInteractable } = await import('/src/core/interact.js'), { tickActuators } = await import('/src/core/anim.js'), wait = (s) => { for (let i = 0; i < s * 50; i++) tickActuators(0.02); }, st = () => ['door.entry', 'door.screen'].map((id) => (/^open/i.test(getInteractable(id).state()) ? 'open' : 'shut')).join(' '), out = [st()];
      const go = (id, s = 2.5) => { activate(id); wait(s); out.push(st()); };
      go('door.screen'); go('door.entry'); go('door.entry'); go('door.screen'); go('door.entry'); go('door.screen'); go('door.entry'); return out;
    });
    assert.deepEqual(r, ['shut shut', 'open open', 'shut shut', 'open open', 'open shut', 'open shut', 'open open', 'shut shut']);
  });
  await t.test('door and screen open', async () => {
    const s = await run(() => [T.set('door.entry', /^open/i), T.set('door.screen', /^open/i)]); assert.match(s[0], /open/i); assert.match(s[1], /open/i);
  });
  const fuzz = ({ n, deck }) => run(({ n, deck }) => {
    const d = T.L.OPENINGS.entryDoor.z, out = { n, below: [], stuck: [] };
    for (let k = 0; k < n; k++) {
      const dt = [1 / 60, 1 / 30, 0.05][k % 3], fast = k % 4 === 0, z = deck ? d[0] + 0.2 + T.rnd() * (d[1] - d[0] - 0.4) : 0.07 + (T.rnd() - 0.5) * 0.3, aim = (T.rnd() - 0.5) * 0.25;
      const from = deck ? [-2.65, 0.9, z] : [-4.4, 0, z], r = T.walk({ from, to: [5, z], joy: { x: aim, y: -1, run: fast }, dt }), tag = JSON.stringify({ z: +z.toFixed(2), aim: +aim.toFixed(2), dt: +dt.toFixed(3), fast, end: r });
      if (r.below) out.below.push(tag); if (r.x < T.I.xRear + 0.2) out.stuck.push(tag);
    }
    return out;
  }, { n, deck });
  await t.test('300 approaches from the deck: always in, never below the floor', async () => {
    const r = await fuzz({ n: 300, deck: true }); assert.deepEqual(r.below.slice(0, 3), []); assert.deepEqual(r.stuck.slice(0, 3), []);
  });
  await t.test('300 approaches from the ground up the stairs: never below the floor, at least 97% get in', async () => {
    const r = await fuzz({ n: 300, deck: false }); assert.deepEqual(r.below.slice(0, 3), []); assert.ok(r.stuck.length <= 9, `${r.stuck.length} stuck, e.g. ${r.stuck[0]}`);
  });
  await t.test('still works with the small removable step put away', async () => {
    const id = await run(() => T.ids().find((i) => /third.?step/i.test(i))); assert.ok(id, 'the loose step has another name now: this would test nothing');
    await run((id) => { T.activate(id); T.settle(); }, id); const r = await fuzz({ n: 120, deck: true }); await run((id) => { T.activate(id); T.settle(); }, id);
    assert.deepEqual(r.below.slice(0, 3), []); assert.deepEqual(r.stuck.slice(0, 3), []);
  });
  await t.test('C crouches, C again stands up, and neither moves your feet', async () => {
    const r = await run(() => {
      const { app, w, C } = T, tick = (n) => { for (let i = 0; i < n; i++) app._updateWalk(1 / 60); }, key = () => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyC' })), eye = () => +(app.camera.position.y - w.feet).toFixed(2);
      app.setMode('walk', { pos: [-0.9, C.floorY + w.eye, 0.12], target: [1, C.floorY + w.eye, 0.12] }); w.feet = C.floorY; w.joy = null; tick(60); const up = eye(); key(); tick(90); const down = eye(), feet = w.feet; key(); tick(90); return { up, down, again: eye(), feet, floor: C.floorY };
    });
    assert.ok(r.down < 1.05 && r.down > 0.8, `crouched eye height ${r.down}`); assert.ok(r.up > 1.5 && Math.abs(r.again - r.up) < 0.03, `standing ${r.up}, after ${r.again}`); assert.ok(Math.abs(r.feet - r.floor) < 0.02, `feet at ${r.feet}`);
  });
  await t.test('on the bed your head stays inside the camper, right up to the nose, and C lies you down', async () => {
    const r = await run(async () => {
      const { app, w, C, I, L } = T, THREE = app.camera.position.constructor, mTop = C.bedPlatformY + L.ZONES.mattress.thickness, bad = [], ray = new (await import('/tests/three.mjs')).Raycaster(), o = new THREE(2.0, mTop + 0.45, 0), d = new THREE(), shell = []; let far = -9, lowest = 9, highest = 0;
      app.root.traverse((m) => { if (m.isMesh && /^(ceiling|nose|innerWall|camperShell)/.test(m.name)) shell.push(m); });
      for (let k = 0; k < 160 && bad.length < 5; k++) {
        const crouch = k % 3 === 0, dt = [1 / 60, 1 / 30, 0.05, 0.2][k % 4], a = k < 50 ? (T.rnd() - 0.5) * 0.9 : T.rnd() * 6.283;
        { const x = 1.7 + T.rnd() * 0.9; app.setMode('walk', { pos: [x, mTop + 0.45, (T.rnd() - 0.5) * 0.8], target: [3, mTop + 0.45, 0] }); w.feet = mTop; w.eyeNow = 0.45; w.lag = 0; }   // every run starts on the bed
        w.crouch = crouch; w.yaw = Math.atan2(-Math.cos(a), -Math.sin(a)); w.joy = { x: 0, y: -1, run: k % 5 === 0 };
        for (let s = 0; s < 1.6; s += dt) {
          app._updateWalk(dt); const p = app.camera.position; if (p.x < 1.45) continue; const wall = 2.5 + (3.262 - p.x) / 0.8435, sq = (wall - p.y) * 0.645;                       // felt slope at the head of the bed, square distance to it
          far = Math.max(far, p.x); if (crouch) lowest = Math.min(lowest, p.y - w.feet); else highest = Math.max(highest, p.y - w.feet);
          let hit = false; if (s + dt >= 1.6) { d.copy(p).sub(o); const dist = d.length(); ray.set(o, d.normalize()); ray.far = dist; hit = dist > 0.05 && ray.intersectObjects(shell, false).length > 0; }     // at the end of each walk: nothing between the middle of the bed and your eyes
          if (sq < 0.08 || hit || app.zoneOf(p) !== 1) { bad.push({ p: p.toArray().map((v) => +v.toFixed(2)), sq: +sq.toFixed(3), hit: !!hit, zone: app.zoneOf(p), crouch, dt }); break; }
        }
      }
      w.joy = null; w.crouch = false; return { bad, far: +far.toFixed(2), lowest: +lowest.toFixed(2), highest: +highest.toFixed(2), shell: shell.length };
    });
    assert.deepEqual(r.bad, []); assert.ok(r.shell > 3, `only ${r.shell} shell parts checked`); assert.ok(r.far > 2.8, `could not get near the nose: x=${r.far}`); assert.ok(r.lowest < r.highest - 0.12, `crouched ${r.lowest}, kneeling ${r.highest}`);
  });
  await t.test('wandering anywhere inside for minutes never drops you below the floor or out through a wall', async () => {
    const r = await run(() => { const bad = []; T.app.setMode('walk', { pos: [-1.6, T.C.floorY + T.w.eye, 0.1], target: [5, 2.9, 0.1] }); T.w.feet = T.C.floorY; T.set('door.entry', /^closed/i);
      for (let i = 0; i < 9000; i++) { if (i % 25 === 0) { T.w.yaw = T.rnd() * 6.283; T.w.joy = { x: 0, y: -1, run: T.rnd() < 0.3 }; } T.app._updateWalk([1 / 60, 0.05][i & 1]); const p = T.app.camera.position; if ((T.w.feet < T.C.floorY - 0.001 || p.x < T.I.xRear || Math.abs(p.z) > T.I.zRight || p.x > T.C.noseTipX) && bad.length < 3) bad.push([p.x, T.w.feet, p.z].map((v) => +v.toFixed(2))); }
      T.w.joy = null; return bad; });
    assert.deepEqual(r, []);
  });
  await t.test('your head is never inside anything drawn: aisle, bench, under the bed header, on the pillows, standing or crouched', async () => {
    const r = await run(async () => {
      const { app, w, C, I, L } = T, THREE = await import('/tests/three.mjs'), ray = new THREE.Raycaster(), bad = [], mTop = C.bedPlatformY + L.ZONES.mattress.thickness, dirs = [];
      for (const x of [-1, 0, 1]) for (const y of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || y || z) dirs.push(new THREE.Vector3(x, y, z).normalize());
      const parts = []; app.root.updateMatrixWorld(true); app.parts.camperInterior.group.traverse((m) => { if (m.isMesh && !m.isInstancedMesh && !m.userData.noPick) parts.push(m); });
      const sides = new Map(); for (const m of parts) for (const mt of [m.material].flat()) if (mt && !sides.has(mt)) { sides.set(mt, mt.side); mt.side = THREE.DoubleSide; }
      const starts = [[-1.2, C.floorY, 0.12], [0.55, C.wingFloorY + 0.006, 0.15], [1.7, mTop, 0.0], [2.3, mTop, 0.3], [2.4, mTop, -0.35]]; let checks = 0, least = 9, t0 = performance.now();
      for (let k = 0; k < 60 && bad.length < 6 && performance.now() - t0 < 40000; k++) {
        const s0 = starts[k % starts.length]; app.setMode('walk', { pos: [s0[0], s0[1] + (s0[1] > 2 ? 0.45 : w.eye), s0[2]], target: [3, 2.6, 0] }); w.feet = s0[1]; if (s0[1] > 2) w.eyeNow = 0.45; w.crouch = k % 3 === 0;
        const a = T.rnd() * 6.283; for (let i = 0; i < 130; i++) {
          if (i % 30 === 0) { w.yaw = i ? T.rnd() * 6.283 : a; w.joy = { x: 0, y: -1, run: k % 4 === 0 }; } app._updateWalk([1 / 60, 1 / 30, 0.05][k % 3]);
          if (i < 12 || i % 13) continue; const p = app.camera.position; if (p.x < I.xRear + 0.1) break; checks++;
          for (const d of dirs) { ray.set(p, d); ray.far = 0.3; ray.near = 0; const h = ray.intersectObjects(parts, false).find((q) => q.object.visible); if (h) { least = Math.min(least, h.distance); if (h.distance < 0.05) { bad.push({ at: p.toArray().map((v) => +v.toFixed(2)), feet: +w.feet.toFixed(2), crouch: w.crouch, near: +h.distance.toFixed(3), what: h.object.name || h.object.parent?.name }); break; } } }
        }
      }
      // standing still anywhere on the bed, also with your nose in the pillows: the camera must not move at all
      let shake = 0; for (const x of [2.55, 2.65, 2.75, 2.85]) for (const z of [-0.5, -0.32, 0, 0.33, 0.5]) for (const c of [false, true]) { app.setMode('walk', { pos: [x, mTop + 0.5, z], target: [3.2, mTop + 0.4, z] }); w.feet = mTop; w.eyeNow = 0.5; w.crouch = c; w.joy = null; for (let i = 0; i < 90; i++) app._updateWalk(1 / 60); let lo = 9, hi = -9; for (let i = 0; i < 40; i++) { app._updateWalk(1 / 60); lo = Math.min(lo, app.camera.position.y); hi = Math.max(hi, app.camera.position.y); } shake = Math.max(shake, hi - lo); }
      for (const [m, v] of sides) m.side = v; w.joy = null; w.crouch = false; return { shake, bad, checks, least: +least.toFixed(3), ms: app._heads?.ms, movers: app._heads?.movers.length };
    });
    assert.ok(r.shake < 0.0005, `camera shakes by ${r.shake} m while standing still on the bed`); assert.deepEqual(r.bad, []); assert.ok(r.checks > 150, `only ${r.checks} positions checked`); console.log(`   head: ${r.checks} positions, nearest surface ${r.least} m, map ${Math.round(r.ms)} ms, ${r.movers} moving parts`);
  });
  await t.test('standing still or crouching next to open doors the camera does not move (recording of 2026-12-23: wardrobe door open)', async () => {
    const r = await run(() => {
      const { app, w, C, I } = T, ids = ['entry.wardrobeL', 'entry.wardrobeR', 'entry.pantryUpper', 'kitchen.fridgeDoor', 'kitchen.freezerDoor', 'kitchen.upperMid', 'kitchen.upperHood', 'dinette.upper1', 'dinette.upper2', 'bath.door', 'bath.spicePantry'], bad = []; let worst = 0, n = 0;
      for (const id of ids) if (T.get(id)) T.set(id, /open/i); app.root.updateMatrixWorld(true);
      for (let k = 0; k < 110; k++) {
        const x = I.xRear + 0.25 + T.rnd() * 3.0, z = -0.20 + T.rnd() * 0.62, crouch = k % 2 === 1, dt = [1 / 120, 1 / 60, 1 / 30][k % 3];
        app.setMode('walk', { pos: [x, C.floorY + w.eye, z], target: [x - 0.6, C.floorY + 1.1, 0.5] }); w.feet = C.floorY; w.crouch = crouch; w.joy = null; for (let q = 0; q < 2.4; q += dt) app._updateWalk(dt);
        const a = app.camera.position.clone(); let d = 0; for (let i = 0; i < 40; i++) { app._updateWalk(dt); d = Math.max(d, a.distanceTo(app.camera.position)); } n++; worst = Math.max(worst, d); if (d > 0.0005) bad.push({ x: +a.x.toFixed(2), y: +a.y.toFixed(2), z: +a.z.toFixed(2), crouch, moves: +d.toFixed(4) });
      }
      for (const id of ids) if (T.get(id)) T.set(id, /closed|up|down/i); w.crouch = false; return { bad: bad.slice(0, 6), count: bad.length, n, worst };
    });
    assert.deepEqual(r.bad, [], `${r.count} of ${r.n} spots move, worst ${r.worst}`);
  });
  await t.test('down the aisle and up onto the bed, then back out the door to the ground', async () => {
    const r = await run(() => { T.set('door.entry', /^open/i); T.set('door.screen', /^open/i); const z = 0.15, bed = T.walk({ from: [-1.9, T.C.floorY, z], to: [5, z], secs: 6 }), out = T.walk({ from: [-1.2, T.C.floorY, 0.1], to: [-9, 0.07], secs: 4 }); return { bed, out, bedY: T.C.bedPlatformY }; });
    assert.ok(r.bed.feet >= r.bedY - 0.01, `did not reach the bed: ${JSON.stringify(r.bed)}`); assert.equal(r.bed.below, null); assert.ok(r.out.x < -3 && r.out.feet < 0.3, `did not get back outside: ${JSON.stringify(r.out)}`);
  });
  assert.deepEqual(rig.errors, []);
});
