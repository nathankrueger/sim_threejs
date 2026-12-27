// The still picture at the screen's full resolution. While you move, the picture is drawn with fewer pixels than the screen has (half as many each way on a phone, three quarters on a MacBook), because
// the chip has 16 to 30 ms for it and nobody reads small print in motion. The moment you hold still there is time: the view is drawn once more in tiles, each as large as the usual picture but covering
// only a part of the screen, pixel for pixel, one tile a frame; put together on a second canvas over the first one they are faded in. The first movement takes it away again (user, iPhone: "the
// phone is low res now, is there a way to have it higher res?").
// Nothing changes for the moving picture: no larger buffers, no extra step. The tiles overlap, for what is worked out from neighbouring pixels (soft corner shadows, glow) needs some of its surroundings;
// only the middle of each is kept. A device whose resolution was lowered (governor.js) gets its full resolution at rest as well.
// Which frames are free for it is known from still.js: nothing that could be seen has changed for a few frames. A clock that goes on in view keeps the sharp picture and has its tiles redrawn.
// ?sharp: also in tests   ?nosharp: never
import { attempt } from './attempt.js';
import { unwarp } from './lens.js';

const CALM = 6, EDGE = 0.09, MOST = 8.4e6;

/** Where the tiles of a W × H picture lie when each is w × h: the place of each and which part of it is kept. The outermost are flush with the picture's edge */
export function tiles(W, H, w, h, edge = EDGE) {
  const cut = (N, n) => { const m = Math.round(n * edge), k = N <= n ? 1 : Math.max(2, Math.ceil((N - 2 * m) / (n - 2 * m))), at = Array.from({ length: k }, (_, i) => (k < 2 ? 0 : Math.round((i * (N - n)) / (k - 1)))); return at.map((x, i) => ({ x, from: i ? Math.round((at[i - 1] + n + x) / 2) : 0, to: i < k - 1 ? Math.round((x + n + at[i + 1]) / 2) : N })); };
  const X = cut(W, w), Y = cut(H, h), mid = (a) => Math.hypot((a.x.from + a.x.to) / 2 - W / 2, (a.y.from + a.y.to) / 2 - H / 2); return Y.flatMap((y) => X.map((x) => ({ x, y }))).sort((a, b) => mid(a) - mid(b)).map(({ x, y }) => ({ x: x.x, y: y.x, l: x.from, t: y.from, w: x.to - x.from, h: y.to - y.from }));
}

/** now: also in tests; tell: writes into the log of visits (report.js) */
export function installSharp(app, now = false, tell = null) {
  const P = new URLSearchParams(location.search), st = app.still, r = app.renderer, el = r.domElement, gl = r.getContext(), comp = app.composer; if (!st || P.has('nosharp') || attempt.level || (navigator.webdriver && !P.has('sharp') && !now)) return null;
  const top = document.createElement('canvas'), g = top.getContext('2d', { alpha: false }); if (!g) return null; top.className = 'sharp'; top.setAttribute('aria-hidden', 'true'); top.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;pointer-events:none;visibility:hidden;opacity:0'; el.after(top);
  let plan = null, k = 0, on = false, turn = 0, began = 0, ticked = -1e9, plays = 0, size = '', kept = null, keptAt = null;
  const S = { done: false, busy: false, tiles: 0, shown: 0, on: () => on, scale: 1 };
  const hide = () => { if (on) { on = false; top.style.transition = 'none'; top.style.opacity = '0'; top.style.visibility = 'hidden'; } k = 0; S.done = S.busy = false; };
  const show = () => { if (on) return; on = true; S.shown++; top.style.visibility = 'visible'; top.style.transition = 'opacity .14s linear'; top.style.opacity = '1'; if (S.shown === 1) tell?.(app, 'sharp', { sharp: { ms: Math.round(performance.now() - began), tiles: S.tiles, from: [plan.w, plan.h], to: [plan.W, plan.H] } }); };      // (how long it takes on a real device: for the log of visits)
  /** the picture under it is put aside and brought back: the tiles are drawn onto the same canvas, and nobody may see one */
  const blit = (from, to) => { r.state.setScissorTest(false); r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, from); r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, to); gl.blitFramebuffer(0, 0, el.width, el.height, 0, 0, el.width, el.height, gl.COLOR_BUFFER_BIT, gl.NEAREST); r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null); r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null); };
  const room = () => { const now = `${el.width}x${el.height}`; if (keptAt === now) return; if (kept) { gl.deleteFramebuffer(kept.f); gl.deleteRenderbuffer(kept.b); } const b = gl.createRenderbuffer(), f = gl.createFramebuffer(); gl.bindRenderbuffer(gl.RENDERBUFFER, b); gl.renderbufferStorage(gl.RENDERBUFFER, gl.RGBA8, el.width, el.height); gl.bindRenderbuffer(gl.RENDERBUFFER, null); r.state.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, b); r.state.bindFramebuffer(gl.FRAMEBUFFER, null); kept = { f, b }; keptAt = now; };
  const layout = () => {
    const cw = app.container.clientWidth, ch = app.container.clientHeight, n = Math.min(3, devicePixelRatio, Math.sqrt(MOST / (cw * ch))), W = Math.round(cw * n), H = Math.round(ch * n), b = comp.readBuffer, w = Math.floor(b.width), h = Math.floor(b.height), now = [W, H, w, h].join(); if (now === size) return; size = now; k = 0;
    plan = W * H > w * h * 1.05 ? tiles(W, H, w, h) : null; S.tiles = plan ? plan.length : 0; S.scale = H / h; if (plan) Object.assign(plan, { W, H, w, h });
  };
  /** the camera looks at the part of the view that this tile needs; returns how many pixels high the whole view would be at this scale. Through the fisheye (wide views; a phone held upright always has a
   *  little of it) a part of the screen shows another part of the picture under it: that one is drawn, and the fisheye is told both */
  const fish = app.fisheye?.uniforms, aim = (c, q, W, H, w, h) => {
    if (!app.fisheye?.enabled) { c.setViewOffset(W, H, q.x, q.y, w, h); return H; }
    const x0 = q.x / W * 2 - 1, x1 = (q.x + w) / W * 2 - 1, y0 = 1 - (q.y + h) / H * 2, y1 = 1 - q.y / H * 2, B = [9, -9, 9, -9]; for (let i = 0; i <= 12; i++) for (let j = 0; j <= 12; j++) { const [a, b] = unwarp(app, x0 + (x1 - x0) * i / 12, y0 + (y1 - y0) * j / 12); B[0] = Math.min(B[0], a); B[1] = Math.max(B[1], a); B[2] = Math.min(B[2], b); B[3] = Math.max(B[3], b); }
    const mx = (B[1] - B[0]) * 0.004 + 4 / W, my = (B[3] - B[2]) * 0.004 + 4 / H; B[0] -= mx; B[1] += mx; B[2] -= my; B[3] += my; const FW = w / ((B[1] - B[0]) / 2), FH = h / ((B[3] - B[2]) / 2); c.setViewOffset(FW, FH, (B[0] + 1) / 2 * FW, (1 - B[3]) / 2 * FH, w, h);
    fish.part.value.set((x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2); fish.from.value.set((B[0] + B[1]) / 2, (B[2] + B[3]) / 2, (B[1] - B[0]) / 2, (B[3] - B[2]) / 2); return FH;
  };
  const draw = (q) => {
    const c = app.camera, aspect = c.aspect, cull = app.detailCull, was = cull?.k, pr = r.getPixelRatio(), m = app.viewMeter, paused = m?.paused, { W, H, w, h } = plan;
    room(); blit(null, kept.f); const full = aim(c, q, W, H, w, h); c.aspect = aspect; c.updateProjectionMatrix(); if (cull) cull.k *= full / el.height; if (m) m.paused = true; r.setViewport(0, 0, (w + 0.01) / pr, (h + 0.01) / pr);      // (cull.k counts pixels of the canvas)
    try { comp.render(0); if (top.width !== W || top.height !== H) { top.width = W; top.height = H; } g.drawImage(el, q.l - q.x, el.height - h + q.t - q.y, q.w, q.h, q.l, q.t, q.w, q.h); }
    finally { r.setViewport(0, 0, app.container.clientWidth, app.container.clientHeight); if (m) m.paused = paused; if (cull) cull.k = was; if (fish) { fish.part.value.set(0, 0, 1, 1); fish.from.value.set(0, 0, 1, 1); } c.clearViewOffset(); c.aspect = aspect; c.updateProjectionMatrix(); r.setRenderTarget(null); blit(kept.f, null); }
  };
  return (app.sharp = Object.assign(S, {
    hide, top, remove() { hide(); top.remove(); app.sharp = null; },
    /** once a frame, after still.js has looked: true if this frame went into a tile and needs no other picture. rests: the last picture may stay */
    step(rests) {
      const why = st.now, clock = /^picture/.test(why); if ((why && !clock) || document.hidden) { hide(); return false; } if (app.measuring || st.hold) return false;      // measure.js draws beside the screen: what is there stays
      // a clock's next minute: the sharp picture stays, its tiles are drawn again. Pictures that follow each other quickly are a television: while it plays there is no sharp picture, only the usual one whenever it changes
      const t = performance.now(); if (clock) { if (t - ticked < 1600) { plays = t + 2500; hide(); } ticked = t; k = 0; S.done = S.busy = false; return false; } if (t < plays) return false;
      if (st.calm < CALM) return false; layout(); if (!plan) return false; if (app.gtao && !app.gtao.off && !app.gtao.fits(app.camera)) return false;      // the tiles take their corner shadows from the usual picture (ao.js): one of those first
      if (S.done) { if (rests) return false; k = turn++ % plan.length; draw(plan[k]); return true; }      // the one picture a second that is drawn at rest in any case: one of the tiles, in turn
      S.busy = true; if (!k) began = performance.now(); draw(plan[k++]); if (k >= plan.length) { S.done = true; S.busy = false; show(); } return true;
    },
  }));
}
