// Phones paint their pictures small. The rig paints some 350 pictures of itself (labels, dials, prints, cloth), many of them 2048 pixels wide for things a few centimetres long. A phone shrank them
// afterwards, but until then all of them lay in its memory at full size, 300 MB at once: more than an older phone lets a page have, and it closed the page (owner's mother, 2026-12-24).
// Here a canvas that is too big gets the size it will end up with at once, and everything painted on it is scaled to match. Whoever paints does not notice: the canvas says its old size, and
// pictures taken from it or laid onto it, blurs and single pixels are converted. Lettering drawn at its final size is sharper than lettering shrunk afterwards.
// `canvas.full = true` before its context is asked for: leave this one alone (screens that are painted again and again).
//   paintSmall(px)   from now on no canvas gets more pixels than this (0: off)       paintedAll()   the rig stands: every canvas says its true size again, the graphics chip has to know
const P = typeof CanvasRenderingContext2D !== 'undefined' ? CanvasRenderingContext2D.prototype : null, C = typeof HTMLCanvasElement !== 'undefined' ? HTMLCanvasElement.prototype : null; let limit = 0; const open = new Set();
const small = new WeakMap(), own = (k) => Object.getOwnPropertyDescriptor(C, k), pot = (n) => (n & (n - 1)) === 0;
/** true size in pixels */
export const trueSize = (c) => (small.has(c) ? [own('width').get.call(c), own('height').get.call(c)] : [c.width, c.height]);
export const paintSmall = (px) => { limit = P && C ? px : 0; if (limit) hook(); };
export function painted(c) { if (open.delete(c)) { delete c.width; delete c.height; } }      // this one is finished
export function paintedAll() { limit = 0; for (const c of open) { delete c.width; delete c.height; } open.clear(); }

let hooked = false;
function hook() {
  if (hooked) return; hooked = true; const get = C.getContext, seen = new WeakSet(), draw = P.drawImage, pattern = P.createPattern;
  C.getContext = function (kind, o) { const g = get.call(this, kind, o); if (kind !== '2d' || !g || !limit || seen.has(this)) return g; seen.add(this); if (this.width * this.height > limit * 1.02 && !this.full) shrink(this, g); return g; };
  // a small canvas laid onto another: it counts with the size it says it has
  P.drawImage = function (i, ...a) { const q = small.get(i); if (!q) return draw.call(this, i, ...a); const [W, H, x, y] = q; return a.length === 2 ? draw.call(this, i, a[0], a[1], W, H) : a.length === 4 ? draw.call(this, i, ...a) : draw.call(this, i, a[0] * x, a[1] * y, a[2] * x, a[3] * y, a[4], a[5], a[6], a[7]); };
  P.createPattern = function (i, how) { const t = pattern.call(this, i, how), q = small.get(i); if (q && t) t.setTransform(new DOMMatrix([1 / q[2], 0, 0, 1 / q[3], 0, 0])); return t; };
}
function shrink(c, g) {
  const W = c.width, H = c.height, k = Math.sqrt(limit / (W * H)), to = (n) => (pot(n) ? 2 ** Math.floor(Math.log2(Math.max(4, n * k * 1.2))) : Math.max(4, Math.round(n * k))), w = to(W), h = to(H), x = w / W, y = h / H, m = Math.sqrt(x * y);      // (the sizes of slim.js)
  own('width').set.call(c, w); own('height').set.call(c, h); g.scale(x, y); small.set(c, [W, H, x, y]); open.add(c);
  for (const [n, v] of [['width', W], ['height', H]]) Object.defineProperty(c, n, { configurable: true, get: () => v, set(q) { delete c.width; delete c.height; small.delete(c); open.delete(c); c[n] = q; } });      // given another size: an ordinary canvas from then on
  // what counts in pixels of the canvas, not in those of the drawing
  for (const n of ['shadowBlur', 'shadowOffsetX', 'shadowOffsetY']) { const d = Object.getOwnPropertyDescriptor(P, n); Object.defineProperty(g, n, { configurable: true, get() { return d.get.call(g) / m; }, set(v) { d.set.call(g, v * m); } }); }
  { const d = Object.getOwnPropertyDescriptor(P, 'filter'); if (d) Object.defineProperty(g, 'filter', { configurable: true, get() { return d.get.call(g); }, set(v) { d.set.call(g, String(v).replace(/blur\(([\d.]+)px\)/g, (_, r) => `blur(${r * m}px)`)); } }); }
  const aside = (a, b) => { const t = document.createElement('canvas'); t.full = true; own('width').set.call(t, a); own('height').set.call(t, b); return [t, t.getContext('2d')]; };
  g.getImageData = (a, b, u, v, ...o) => { const [t, q] = aside(u, v); q.drawImage(c, a, b, u, v, 0, 0, u, v); return q.getImageData(0, 0, u, v, ...o); };
  g.putImageData = (d, a, b) => { const [t, q] = aside(d.width, d.height); q.putImageData(d, 0, 0); g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'copy'; g.globalAlpha = 1; g.shadowColor = 'transparent'; g.beginPath(); g.rect(a * x, b * y, d.width * x, d.height * y); g.clip(); P.drawImage.call(g, t, a * x, b * y, d.width * x, d.height * y); g.restore(); };
}
