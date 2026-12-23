// V and Esc with real key presses: V only frees or takes the mouse; it never moves you or turns your head (user, 2026-12-23).
import test from 'node:test';
import assert from 'node:assert/strict';
import { openRig } from './rig.mjs';

test('V lets go of the mouse and takes it again, and you stay put', { timeout: 100000 }, async (t) => {
  const rig = await openRig(); t.after(() => rig.close()); const { page } = rig, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  await page.evaluate(() => { const a = window.__app; a.setView('kitchen' in a ? 'kitchen' : 'camperKitchen'); a.setMode('walk', { pos: [-0.6, 2.93, 0.1], target: [1, 2.8, 0.1] }); a.walk.feet = 1.31; });
  const st = () => page.evaluate(() => { const a = window.__app, c = a.camera.position; return { mode: a.mode, locked: !!document.pointerLockElement, x: +c.x.toFixed(2), z: +c.z.toFixed(2), yaw: +a.walk.yaw.toFixed(3), pitch: +a.walk.pitch.toFixed(3) }; });
  const until = async (want, ms = 4000) => { const t0 = Date.now(); let s = await st(); while (s.locked !== want && Date.now() - t0 < ms) { await wait(60); s = await st(); } return s; };
  const a = await st(), same = (s, what) => assert.deepEqual([s.mode, s.x, s.z, s.yaw, s.pitch], ['walk', a.x, a.z, a.yaw, a.pitch], what);
  await page.mouse.move(400, 300);
  await page.keyboard.press('v'); let s = await until(true); assert.ok(s.locked, 'V takes the mouse'); same(s, 'first V');
  await page.keyboard.press('v'); s = await until(false); assert.ok(!s.locked, 'V lets it go'); same(s, 'second V');
  await page.keyboard.press('v'); s = await until(true); assert.ok(s.locked, 'and takes it again'); same(s, 'third V');
  await page.evaluate(() => document.exitPointerLock()); s = await until(false); same(s, 'after Esc');
  await page.keyboard.press('v'); s = await until(true); assert.ok(s.locked, 'one V after Esc is enough'); same(s, 'V after Esc');
  await page.keyboard.press('v'); await until(false);
  await page.evaluate(() => { const app = window.__app; app.toggleWalk(); }); s = await st(); assert.equal(s.mode, 'orbit'); await page.keyboard.press('v'); s = await until(true); same(s, 'V from the orbit view goes back to where you stood');
  await page.keyboard.press('v'); await until(false);
  await page.evaluate(() => { const r = document.createElement('input'); r.type = 'range'; r.id = 'tod-probe'; document.body.append(r); r.focus(); });       // the time slider keeps the focus after a drag
  await page.keyboard.press('v'); s = await until(true); assert.ok(s.locked, 'V works while a slider has the focus'); same(s, 'V with a slider focused');
  assert.deepEqual(rig.errors, []);
});
