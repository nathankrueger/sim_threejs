// What is this very device's graphics chip busy with? Apple's chips do not tell how long a step takes, and they work in another way than the computer the simulator is made on, so what helps here may
// not help there. The page finds out by itself, at a moment when nobody notices: when the picture has stood still for eight seconds (still.js: nothing is drawn then) the same scene is drawn a few
// times in several ways, not on the screen but into the buffers beside it, two seconds in all. The first touch ends it. Once per version and room, and only for a server that keeps the log
// (report.js; scripts/serve.py --reports): never on a page shared with others.
//   picture   everything, as always (the very picture that is on the screen)         scene    the scene alone, four samples a pixel
//   half      the same on a quarter of the area: what is saved is the price of pixels      dot    on 16 × 9 pixels: what is left is the price of shapes, and of moving the four samples about
//   one       the scene with one sample a pixel                                       oneDot   and on 16 × 9 pixels: the price of the shapes alone       empty    nothing drawn at all: the buffers' own price
//   whole     the scene without patches (patches.js): more triangles in fewer pieces
// Then the main shader alone, part by part (shadercost.js).
import * as THREE from 'three';
import { tell, heard } from './report.js';
import { attempt } from './attempt.js';
import { allLights } from './lights.js';

const DRAWS = 6, KEY = 'measured';
export function quietly(app, { now = false } = {}) {
  const st = app.still, r = app.renderer, gl = r.getContext(), c = app.composer; if (!st || !(app.quality === 'high' || (app.quality === 'mobile' && !attempt.level)) || (navigator.webdriver && !now)) return; const phone = app.quality === 'mobile'; let calm = 0, busy = false, stop = false;
  for (const e of ['pointerdown', 'pointermove', 'wheel', 'keydown', 'touchstart']) addEventListener(e, () => { stop = true; calm = 0; }, { passive: true, capture: true });
  const room = () => app.zoneOf?.(app.camera.getWorldPosition(new THREE.Vector3())) ?? 0, done = () => { try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { return []; } }, name = () => `${window.__build} ${room()}`;
  /** ms per drawing: until the chip has finished all of them, without holding up the page */
  const time = async (draw) => { draw(); await settled(); const t = performance.now(); for (let i = 0; i < DRAWS; i++) draw(); await settled(); return (performance.now() - t) / DRAWS; };
  const settled = async () => { const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); for (let i = 0; i < 2000 && gl.clientWaitSync(s, 0, 0) === gl.TIMEOUT_EXPIRED; i++) await new Promise((k) => setTimeout(k, 0)); gl.deleteSync(s); };
  // nothing else may take notice: the light meter does not look, the governor does not judge, also not the first pictures afterwards
  const begin = () => { busy = true; stop = false; st.hold = true; app.measuring = true; if (app.viewMeter) app.viewMeter.paused = true; }, end = () => { if (app.viewMeter) app.viewMeter.paused = false; st.hold = false; st.again?.(); busy = false; setTimeout(() => { if (!busy) app.measuring = false; }, 2000); };
  const measure = async () => {
    begin(); const pass = c.passes[0], four = c.readBuffer, W = four.width, H = four.height, one = phone ? null : new THREE.WebGLRenderTarget(W, H, { format: four.texture.format, type: four.texture.type, internalFormat: four.texture.internalFormat, samples: 0, depthTexture: new THREE.DepthTexture(W, H) }), none = new THREE.Scene(), ms = {};
    const into = (t, k) => () => { t.viewport.set(0, 0, k ? Math.round(k > 1 ? k : W * k) : W, k ? Math.round(k > 1 ? k * 9 / 16 : H * k) : H); pass.render(r, c.writeBuffer, t, 0, false); t.viewport.set(0, 0, W, H); };
    const picture = () => { app.mainDepth = c.readBuffer.depthTexture; if (app.gtao && app.gtao.depthTexture !== app.mainDepth) app.gtao.depth = app.mainDepth; c.render(0); };      // as in app.js
    const ways = { picture, scene: into(four), half: into(four, 0.5), dot: into(four, 16), ...(one ? { one: into(one), oneDot: into(one, 16) } : {}), whole: () => { const B = app.batch, f = B.fine; B.fine = false; try { into(four)(); } finally { B.fine = f; } }, empty: () => { r.setRenderTarget(four); r.clear(); r.render(none, app.camera); }, scene2: into(four) };
    const target = r.getRenderTarget(); try { for (const [w, draw] of Object.entries(ways)) { if (stop || !st.hold) break; ms[w] = +(await time(draw)).toFixed(2); await new Promise((k) => setTimeout(k, 30)); } } finally { r.setRenderTarget(target); one?.depthTexture.dispose(); one?.dispose(); end(); }
    if (Object.keys(ms).length < Object.keys(ways).length) return null;
    const I = r.info, mine = I.autoReset; I.autoReset = false; const a = [I.render.calls, I.render.triangles], sent = app.batch?.order.sent; picture(); I.autoReset = mine; return { ms, lamps: allLights().filter((l) => l.on).length, pieces: app.batch?.order.sent - sent, room: room(), hour: +app.timeOfDay.toFixed(2), pixels: [W, H, four.samples], calls: I.render.calls - a[0], ktris: Math.round((I.render.triangles - a[1]) / 1e3), at: app.camera.getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2)) };
  };
  /** Do fewer triangles (lod.js) help this chip? Both ways in random order, a dozen times each: in turns, the one that comes after the lighter picture finds a chip that has slowed its clock down.
   *  Seven percent quicker: kept, and from the next visit on made right away (localStorage.thin) */
  const thinner = async () => {
    begin(); const B = app.batch, pass = c.passes[0], four = c.readBuffer, T = { full: [], thin: [] }, target = r.getRenderTarget(), mid = (l) => +l.sort((x, y) => x - y)[l.length >> 1].toFixed(2);
    try { for (let i = 0; i < 24 && !stop && st.hold; i++) { const thin = T.full.length >= 12 || (T.thin.length < 12 && Math.random() < 0.5); B.lod = thin; T[thin ? 'thin' : 'full'].push(await time(() => pass.render(r, c.writeBuffer, four, 0, false))); await new Promise((k) => setTimeout(k, 15)); } } finally { r.setRenderTarget(target); B.lod = true; end(); }
    if (T.full.length + T.thin.length < 24) return null; const ms = { full: mid(T.full), thin: mid(T.thin) }, better = ms.thin < ms.full * 0.93; B.lod = better; try { if (better) localStorage.setItem('thin', '1'); else localStorage.removeItem('thin'); } catch { /* private window */ } return { ...ms, better, room: room(), at: app.camera.getWorldPosition(new THREE.Vector3()).toArray().map((v) => +v.toFixed(2)) };
  };
  if (now === 'shader') return import('./shadercost.js').then((m) => m.shaderCost(app)); if (now) return measure();
  const clock = setInterval(async () => {
    calm = st.resting && document.visibilityState === 'visible' && heard() ? calm + 1 : 0; if (busy || calm < 4) return; const d = done(), keep = (n) => localStorage.setItem(KEY, JSON.stringify(done().filter((q) => q.startsWith(window.__build)).concat(n))), thin = window.__build + ' thin', shader = window.__build + ' shader', B = app.batch;
    try {
      if (!d.includes(name())) { calm = 0; const m = await measure(); if (m) { keep(name()); tell(app, 'measure', { measure: m }); } }
      else if (!d.includes(shader)) { calm = 0; begin(); try { const { shaderCost } = await import('./shadercost.js'), m = await shaderCost(app, () => stop); if (m) { keep(shader); tell(app, 'measure shader', { measure: m }); } } finally { end(); } }
      else if (!d.includes(thin) && B?.sorted) { if (!B.slimming) B.slim(); else if (B.thin) { calm = 0; const m = await thinner(); if (m) { keep(thin); tell(app, 'measure thin', { measure: m }); } } }
    } catch (e) { clearInterval(clock); console.warn('[measure]', e.message); }
  }, 2000);
}
