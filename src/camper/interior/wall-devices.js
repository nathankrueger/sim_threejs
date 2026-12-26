// The four devices on the bath's front wall, facing the dinette (3066 and 3065 straight on, 5576 and 2340 in the room):
// Northern Lite clock, MaxxAir fan remote in its holder, KIB Micro-Monitor, Coleman-Mach thermostat.
//
// Every face was squared up from 3066 and measured in millimetres; the numbers below are those millimetres, x from the
// left edge and y down from the top edge of the face. Scale: the wall from its aisle edge to the outer wall is 4.97
// clock widths long in 3065, which makes the clock 205 mm wide. Print, icons and button colours of a device are one
// texture (mipmaps, anisotropy) laid flat over its body and its buttons, so nothing fine is geometry.
// Depths are not in any photo; they are judged from the shadows and the visible flanks.
import * as THREE from 'three';
import { registerInteractable, flash } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { sys, level, has12V } from '../../core/systems.js';
import { mergeGeometries } from '../../core/geom.js';
import { arcs, rrect, inset, poly, moulded, edge } from '../../core/moulded.js';
import { trueSize } from '../../core/smallcanvas.js';
import { K } from './kit.js';
import { deviceOn } from './bath/index.js';
import * as PRINT from './wall-device-prints.js';
import { caps, lite } from '../exterior/decal-paths.js';

const mm = 0.001, SANS = 'Arial, "Liberation Sans", Helvetica, sans-serif';

/** Canvas in face millimetres. */
function sheet(w, h, ppm, base, { srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = Math.round(w * ppm); c.height = Math.round(h * ppm); const g = c.getContext('2d'); g.scale(c.width / w, c.height / h); g.fillStyle = base; g.fillRect(0, 0, w, h);
  const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return { g, t };
}
const text = (g, s, x, y, cap, color, { font = SANS, weight = '', align = 'center', sx = 1, spacing = 0 } = {}) => { g.save(); g.translate(x, y); g.scale(sx, 1); g.fillStyle = color; g.font = `${weight} ${(cap / 0.716 * 10).toFixed(2)}px ${font}`; g.scale(0.1, 0.1); g.letterSpacing = `${spacing * 10}px`; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(s, 0, cap * 5); g.restore(); }; // y = middle of the capitals; drawn at 10x so small sizes are not rounded
const trace = (g, polys, f = (x, y) => [x, y]) => { g.beginPath(); for (const q of polys) { for (let i = 0; i < q.length; i += 2) g[i ? 'lineTo' : 'moveTo'](...f(q[i], q[i + 1])); g.closePath(); } };
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };

// ---------- seven-segment digits: a b c d e f g, slanted, mitred with hairline gaps ----------
const SEG = { 0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd', 6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', S: 'afgcd', A: 'abcefg', F: 'aefg', ' ': '' };
function digit(g, ch, x, y, w, h, t, { slant = 0.055, gap = 0.45 } = {}) { // x, y = middle; w, h over all
  const a = w / 2, b = h / 2, k = gap * 0.7, m = t / 2, c = t * 0.36, e = t * 0.14, P = { // corners cut off by c, bulging out by e; neighbours meet on the mitre, a gap apart
    a: [[-a + c + k, -b], [a - c - k, -b], [a - e - k, -b + e], [a - t - k, -b + t], [-a + t + k, -b + t], [-a + e + k, -b + e]], d: [[-a + t + k, b - t], [a - t - k, b - t], [a - e - k, b - e], [a - c - k, b], [-a + c + k, b], [-a + e + k, b - e]],
    f: [[-a, -b + c + k], [-a + e, -b + e + k], [-a + t, -b + t + k], [-a + t, -m - k * 0.5], [-a + t * 0.45, -k], [-a, -k * 1.6]], e: [[-a, k * 1.6], [-a + t * 0.45, k], [-a + t, m + k * 0.5], [-a + t, b - t - k], [-a + e, b - e - k], [-a, b - c - k]],
    b: [[a, -b + c + k], [a - e, -b + e + k], [a - t, -b + t + k], [a - t, -m - k * 0.5], [a - t * 0.45, -k], [a, -k * 1.6]], c: [[a, k * 1.6], [a - t * 0.45, k], [a - t, m + k * 0.5], [a - t, b - t - k], [a - e, b - e - k], [a, b - c - k]],
    g: [[-a + t * 0.5 + k, 0], [-a + t + k, -m], [a - t - k, -m], [a - t * 0.5 - k, 0], [a - t - k, m], [-a + t + k, m]],
  };
  g.beginPath(); for (const n of SEG[ch] ?? '') P[n].forEach(([u, v], i) => g[i ? 'lineTo' : 'moveTo'](x + u - v * slant, y + v)); g.fill();
}

let sent = false;      // has a display sent a field in this picture? then the next one waits for the next picture (clock and thermostat read the same temperature and changed together)
/**
 * Part of a display anew: painted on a small canvas (with a margin, for the shadows of its neighbours) and put into the picture on the chip in its place. s: the sheet, w x h millimetres;
 * paint(g, now, box, blur): paints what lies in the box, blur in pixels of its canvas. Whole, the clock took a third of a second, in which the picture stood still, each time the room got a tenth of a
 * degree colder: every stroke's shadow was blurred by itself, and 1200 x 740 pixels were sent (2026-12-26; tests/rest.test.mjs)
 */
function renewer(app, s, sw, sh, paint) {
  const small = () => { const c = document.createElement('canvas'); c.full = true; return c.getContext('2d', { willReadFrequently: true }); }, wide = small(), cut = small(), patch = new THREE.Texture(cut.canvas), at = new THREE.Vector2(), M = 14;
  return (now, box) => {
    const [W, H] = trueSize(s.g.canvas), kx = W / sw, ky = H / sh, [x, y, w, h] = [box[0] * kx, box[1] * ky, box[2] * kx, box[3] * ky].map(Math.round), a = wide.canvas, b = cut.canvas;
    a.width = w + 2 * M; a.height = h + 2 * M; wide.setTransform(kx, 0, 0, ky, M - x, M - y); paint(wide, now, [(x - M) / kx, (y - M) / ky, a.width / kx, a.height / ky], 3 * kx / 8);
    b.width = w; b.height = h; cut.drawImage(a, -M, -M); s.g.drawImage(b, x / kx, y / ky, w / kx, h / ky);
    app.renderer.copyTextureToTexture(patch, s.t, null, at.set(x, H - y - h)); s.t.source.version++;      // (the number tells still.js that the picture is another one)
  };
}

/** Glow of a small display or lamp at a fixed look, however far the eye has opened for a dim room. */
const glow = (app, k) => k / Math.max(0.05, app.renderer.toneMappingExposure);
const plastic = (map, roughness, o = {}) => new THREE.MeshStandardMaterial({ map, roughness, ...o });
const mesh = (g, m, cast = true) => { const o = new THREE.Mesh(g, m); o.castShadow = cast; o.receiveShadow = true; o.userData.noMerge = true; return o; };

export function buildWallDevices(ctx) {
  const { root } = ctx, x = K.bathX1 + 0.0002, top = K.CEIL - 0.079;   // the clock hangs 79 mm under the ceiling, 57 mm in from the wall's aisle edge (5576, 3065)
  const mount = (name, y, z, k) => { const g = new THREE.Group(); g.name = name; g.userData.static = true; g.position.set(x, y, z); g.rotation.y = Math.PI / 2; g.scale.setScalar(k); root.add(g); return g; };      // k: they were drawn from 3066 at a slightly too large scale; sizes and middles here from 3065 (docs/MEASURES.md)
  const cy = top - 0.0755, cz = -0.350;
  clock(ctx, mount('wallClock', cy - 0.0078, cz - 0.002, 0.915));
  fanRemote(ctx, mount('fanRemote', cy - 0.2365, cz + 0.061, 0.890));
  microMonitor(ctx, mount('microMonitor', cy - 0.2182, cz - 0.0635, 0.960));
  thermostat(ctx, mount('thermostat', cy - 0.2534, cz - 0.292, 0.950));
}

// =====================================================================================
function clock({ app }, ck) {
  const W = 205, H = 159, size = [W * mm, H * mm], X = (v) => (v - W / 2) * mm, Y = (v) => (H / 2 - v) * mm, D = 0.027;
  const { g, t } = sheet(W, H, 9, '#17181a');
  // wordmark: dark letters with a white outline and a white drop shadow toward lower left; the feather rises off the i
  const WORD = 'NORTHERN', ADV = [0, 0.101, 0.176, 0.271, 0.341, 0.433, 0.517, 0.609], q = 57.5 / 0.932, f = (u, v) => [75.6 + u * q, 16.6 - v * q * 1.42], all = [...WORD].flatMap((ch, i) => caps[ch].map((p) => p.map((c, j) => (j % 2 ? c * 0.0905 : ADV[i] + c * 0.0905)))).concat(lite.map((p) => p.map((c, j) => (j % 2 ? c * 0.0905 : 0.722 + c * 0.0905))));
  g.lineJoin = 'round'; g.fillStyle = g.strokeStyle = '#eceae6'; g.lineWidth = 0.62;
  for (let k = 0; k <= 5; k++) { trace(g, all, (u, v) => { const [a, b] = f(u, v); return [a - k * 0.1, b + k * 0.16]; }); g.fill('evenodd'); g.stroke(); }
  trace(g, all, f); g.fillStyle = '#17181a'; g.fill('evenodd');
  text(g, 'northern-lite.com', 104.5, 20.7, 2.35, '#dddbd6');
  [['SET', 45], ['ALARM', 75.5], ['UP', 105.5], ['DOWN', 134.8], ['SNZ/L', 163.8]].forEach(([s, u]) => text(g, s, u, 142.7, 3.55, '#d6d5d1'));
  const body = mesh(moulded(rrect(size[0], size[1], 0.0195, { n: 12 }), edge(D, 0.0042, 5), size, { hole: rrect(0.150, 0.0925, 0.0016, { cx: X(103.5), cy: Y(72.75), n: 3 }), well: [[D - 0.0008, 0.0004], [D - 0.0042, 0.0009]] }), plastic(t, 0.46)); ck.add(body);
  // five satin silver keys in one trough
  const trough = mesh(moulded(rrect(0.1492, 0.0088, 0.0044, { n: 6 }), [[D - 0.002, 0], [D + 0.0001, 0]], [1, 1], { at: [X(103.5), Y(132.5), 0] }), new THREE.MeshStandardMaterial({ color: 0x060607, roughness: 0.8 }), false); ck.add(trough);
  const cuts = [29.6, 60, 90.3, 120, 149.2, 177.4], keyR = 0.0036;
  const keys = cuts.slice(0, 5).map((a, i) => { const b = cuts[i + 1], w = (b - a - 0.35) * mm, h = 0.0072, e = 0.0004, c = [i === 0 ? keyR : e, i === 4 ? keyR : e], o = (n) => { const hx = w / 2 - n, hy = h / 2 - n, l = Math.max(1e-4, c[0] - n), r = Math.max(1e-4, c[1] - n); return arcs([[hx - r, hy - r, r, 0], [l - hx, hy - l, l, Math.PI / 2], [l - hx, l - hy, l, Math.PI], [hx - r, r - hy, r, Math.PI * 1.5]], 6); }; return moulded(o, [[0, 0], [0.0016, 0], [0.0024, 0.0005], [0.0030, 0.0014], [0.0032, 0.0024]], [1, 1], { at: [X((a + b) / 2), Y(132.5), D - 0.0008], crease: 0.9 }); });
  const silver = mesh(mergeGeometries(keys), new THREE.MeshStandardMaterial({ color: 0xb4b2ad, metalness: 0.35, roughness: 0.42 }), false); ck.add(silver);

  // reflective LCD: olive film lit by the room only, dark segments with their soft shadow on the film behind
  const s = sheet(150, 92.5, 8, '#85836a'), L = s.g, scr = mesh(new THREE.PlaneGeometry(0.1486, 0.0911), new THREE.MeshPhysicalMaterial({ map: s.t, roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.14 }), false); s.t.userData.live = true;
  scr.position.set(X(103.5), Y(72.75), D - 0.0041); ck.add(scr);
  const U = (v) => v - 28.5, V = (v) => v - 26.5;
  // everything on the display that ever changes, and where it stands with its shadow: left, top, width, height in millimetres
  const FIELDS = [[6.5, 4, 27.5, 53], [33.5, 4, 27.5, 53], [66.5, 4, 27.5, 53], [92.7, 4, 27.5, 53], [121.5, 37.5, 22, 20], [11, 12.5, 12, 7.5], [95.5, 66.5, 44.5, 24]];
  const reads = () => { const [h, m] = clockStr(app, true).split(':'); return [...h.padStart(2, ' '), ...m, String(Math.floor((app.timeOfDay * 86400) % 60)).padStart(2, '0'), app.timeOfDay % 1 >= 0.5 ? 'PM' : 'AM', sys.cabinF.toFixed(1).padStart(4, ' ')]; };
  const segs = (g, ink, [h1, h2, m1, m2, sec, ap, F]) => {
    g.fillStyle = g.strokeStyle = ink; const big = (c, u) => digit(g, c, U(u), V(56.7), 21.6, 48.6, 6.3, { gap: 0.7 }), sm = (c, u) => digit(g, c, U(u), V(104), 8.6, 20, 1.9, { gap: 0.55 });
    big(h1, 48.4); big(h2, 75.4); big(m1, 108.4); big(m2, 134.6);
    for (const [u, v] of [[92.5, 50.9], [91.6, 62.4]]) { g.beginPath(); g.arc(U(u), V(v), 2.05, 0, 7); g.fill(); }
    digit(g, sec[0], U(155.6), V(73.6), 7.2, 16.6, 1.7); digit(g, sec[1], U(165.2), V(73.6), 7.2, 16.6, 1.7);
    text(g, ap, U(45.2), V(42.7), 3.1, ink, { weight: 'bold' });
    [['DATE', 46.3], ['MONTH', 70.6], ['DAY', 104.8], ['TEMP', 148.2]].forEach(([w, u]) => text(g, w, U(u), V(89), 2.7, ink));
    sm('1', 40.2); sm('9', 50.6); g.fillRect(U(57.2), V(103.1), 4.6, 1.7); sm('1', 63.6); sm('2', 74.4);                                     // the day the photo was taken, as before
    g.fillRect(U(82.9), V(93), 0.55, 21); g.fillRect(U(125.7), V(93), 0.55, 21);
    sm('S', 92.4); sm('A', 104.4); g.fillRect(U(113.6), V(94), 7, 1.9); g.beginPath(); g.moveTo(U(117.4), V(96.6)); g.lineTo(U(116.1), V(96.6)); g.lineTo(U(115.4), V(103.6)); g.lineTo(U(116.6), V(103.6)); g.closePath(); g.fill(); g.fillRect(U(115.2), V(104.6), 1.2, 7.6);
    F.replace('.', '').split('').forEach((c, i, A) => sm(c, 161.4 - (A.length - 1 - i) * 10.7)); g.beginPath(); g.arc(U(155.3), V(113.6), 1.1, 0, 7); g.fill();
    g.lineWidth = 0.6; g.beginPath(); g.arc(U(169), V(101.4), 1.25, 0, 7); g.stroke(); digit(g, 'F', U(172.4), V(108.3), 3.6, 9.6, 1.0, { gap: 0.3 });
  };
  /**
   * The display, or the part of it that lies on the canvas of `g` (box: which, in millimetres; blur: in its pixels). From the front to the back: the digits, then under them their shadow, the same
   * shape once more, blurred as a whole and in one go, then the film.
   */
  const paint = (g, now, [x, y, w, h], blur) => {
    const under = (f) => { g.save(); g.globalCompositeOperation = 'destination-over'; f(); g.restore(); };
    g.clearRect(x, y, w, h); segs(g, '#232a27', now);
    under(() => { g.globalAlpha = 0.34; g.filter = `blur(${blur}px)`; g.drawImage(g.canvas, x + 0.55, y + 0.75, w, h); });
    under(() => { const q = g.createLinearGradient(0, 0, 150, 40); q.addColorStop(0, '#77755f'); q.addColorStop(1, '#68684e'); g.fillStyle = q; g.fillRect(0, 0, 150, 92.5); });
    const e = (x0, y0, x1, y1, a) => { const k = g.createLinearGradient(x0, y0, x1, y1); k.addColorStop(0, `rgba(12,12,8,${a})`); k.addColorStop(1, 'rgba(12,12,8,0)'); g.fillStyle = k; g.fillRect(0, 0, 150, 92.5); }; e(0, 0, 0, 3.4, 0.62); e(0, 0, 3.6, 0, 0.5); e(150, 0, 148.6, 0, 0.3);   // the frame's own shadow
  };
  registerInteractable([body, scr, silver], { id: 'dinette.clock', label: 'Northern Lite clock', group: 'Dinette', action: () => playSfx('beep', ck, { zone: 'camper', volume: 0.2 }), state: () => `${clockStr(app)} · ${(Math.round(sys.cabinF * 10) / 10).toFixed(1)}°F`, verb: () => 'Snooze / light' });
  const renew = renewer(app, s, 150, 92.5, paint);
  let acc = 0, now = reads(); const shown = [...now], due = []; paint(L, now, [0, 0, 150, 92.5], 3); s.t.needsUpdate = true;
  app.onUpdate((dt) => { // five times a second it is looked at what it should show; of what has changed one field is renewed in every picture
    sent = false; if ((acc += dt) > 0.2) { acc = 0; now = reads(); now.forEach((v, i) => { if (v !== shown[i] && !due.includes(i)) due.push(i); }); }
    if (due.length) { const i = due.shift(); if (shown[i] !== now[i]) { shown[i] = now[i]; renew(now, FIELDS[i]); sent = true; } }
  });
}

// =====================================================================================
function fanRemote({ app }, fr) {
  const W = 83, H = 175, size = [W * mm, H * mm], X = (v) => (v - W / 2) * mm, Y = (v) => (H / 2 - v) * mm, D = 0.025, lean = (y) => 41.3 - y * 0.02;   // the photo sees the lower half a little from the right
  const { g, t } = sheet(W, H, 10, '#17181a'), Cx = W / 2, U = (u, y) => u - lean(y) + Cx, GREY = '#7e8080', WHITE = '#e6e6e4';
  trace(g, PRINT.maxxair, (u, v) => [U(u, v), v]); g.fillStyle = WHITE; g.fill('evenodd'); trace(g, PRINT.airxcel, (u, v) => [U(u, v), v]); g.fill('evenodd');
  text(g, '®', U(56.8, 4), 4.2, 2.1, WHITE); text(g, '®', U(56.2, 128), 128.4, 2.1, WHITE); text(g, 'TM', U(34.4, 135), 135.9, 1.3, WHITE, { weight: 'bold' });
  text(g, 'FAN', U(21.9, 79), 79, 2.6, WHITE); text(g, 'ON/OFF', U(21.9, 82.8), 82.7, 2.6, WHITE);
  // buttons: [outline points in mm] → grey patch on the sheet and a raised key over it
  const tri = (cx, y0, y1, h) => (y1 > y0 ? [[cx, y0], [cx - h, y1], [cx + h, y1]] : [[cx, y0], [cx + h, y1], [cx - h, y1]]), ring = (cx, cy, r) => Array.from({ length: 28 }, (_, k) => [cx + Math.cos(k / 28 * 6.2832) * r, cy - Math.sin(k / 28 * 6.2832) * r]);
  const B = [{ c: ring(22.6, 68.1, 5.7) }, { p: tri(39.4, 74.6, 86.9, 7.2), r: 1.3 }, { p: tri(22.8, 102.9, 90.8, 7.2), r: 1.3 }, { c: ring(39.4, 95.7, 5.9) }, { p: tri(56.1, 89.2, 101, 7.2), r: 1.3 }, { p: tri(39.4, 117.4, 105.2, 7.2), r: 1.3 }, { b: [23.0, 111.2, 12.6, 7.8] }, { b: [56.2, 110.3, 12.2, 7.6] }];
  const off = Cx - lean(92), M = (p) => p.map(([u, v]) => [X(u + off), Y(v)]), outline = (b, grow) => (b.c ? inset(M(b.c)) : b.b ? rrect(b.b[2] * mm, b.b[3] * mm, 0.0021, { cx: X(b.b[0] + off), cy: Y(b.b[1]), n: 5 }) : poly(M(b.p), b.r * mm))(-grow * mm);
  const paint = (P) => { g.beginPath(); P.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a / mm + Cx, H / 2 - b / mm)); g.closePath(); g.fill(); };
  for (const b of B) { g.fillStyle = '#060607'; paint(outline(b, 0.65)); g.fillStyle = GREY; paint(outline(b, 0.15)); }
  g.save(); g.translate(off, 0); g.strokeStyle = g.fillStyle = '#ececea'; g.lineCap = 'round';
  g.lineWidth = 0.75; g.beginPath(); g.arc(22.6, 68.3, 3.0, -Math.PI * 0.36, Math.PI * 1.36); g.stroke(); g.lineCap = 'butt'; g.lineWidth = 0.85; g.beginPath(); g.moveTo(22.6, 64.6); g.lineTo(22.6, 68.5); g.stroke();
  const fan = (x, y, r) => { for (let k = 0; k < 4; k++) { g.save(); g.translate(x, y); g.rotate(k * Math.PI / 2 + 0.35); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(-r * 0.62, -r * 0.35, -r * 0.55, -r * 1.05, r * 0.12, -r); g.bezierCurveTo(r * 0.38, -r * 0.85, r * 0.05, -r * 0.45, 0, 0); g.fill(); g.restore(); } };
  fan(39.4, 82.2, 2.6); fan(39.4, 109.5, 1.95);
  g.fillRect(20.5, 94.6, 4.6, 0.8); g.fillRect(53.7, 95.8, 4.8, 0.85); g.fillRect(55.67, 93.8, 0.85, 4.85);
  text(g, 'AUTO', 39.4, 95.7, 2.05, '#ececea');
  g.lineWidth = 0.5; g.beginPath(); g.moveTo(20.0, 113.0); g.lineTo(25.4, 113.0); g.moveTo(20.0, 112.6); g.quadraticCurveTo(21.6, 109.4, 25.2, 109.2); g.lineTo(25.4, 112.6); g.stroke();                                    // lid icon
  g.lineWidth = 0.62; g.beginPath(); g.arc(56.2, 110.3, 1.85, 0.5, 2.7); g.stroke(); g.beginPath(); g.arc(56.2, 110.3, 1.85, 3.64, 5.85); g.stroke(); for (const a of [2.7, 5.85]) { g.save(); g.translate(56.2 + Math.cos(a) * 1.85, 110.3 + Math.sin(a) * 1.85); g.rotate(a + Math.PI); g.beginPath(); g.moveTo(-0.85, -0.1); g.lineTo(0.85, -0.1); g.lineTo(0, -1.2); g.closePath(); g.fill(); g.restore(); }   // air in / out
  g.restore();
  // remote: waisted handset (half widths by height, 3066), its lower end round inside the cup
  const HW = [[0.4, 37.8], [2, 39.6], [6, 40.1], [20, 39.8], [34, 38.8], [46, 37.2], [58, 35.4], [68, 34.7], [80, 34.9], [92, 35.9], [104, 37.0], [116, 37.6], [126, 37.8]];
  const half = (T, n) => new THREE.CatmullRomCurve3(T.map(([v, w]) => new THREE.Vector3(w, -v, 0)), false, 'centripetal').getPoints(n).map((p) => [p.x * mm, (H / 2 + p.y) * mm]);
  const bowl = (y0, y1, w, a, b, n) => Array.from({ length: n + 1 }, (_, k) => { const u = 1 - (1 - (k + 1) / (n + 1)) ** 1.8; return [w * mm * Math.max(0, 1 - u ** a) ** b, (H / 2 - y0 - (y1 - y0) * u) * mm]; });                 // round lower end: half width w at y0, closing at y1
  const both = (R) => inset([...R.map(([a, b]) => [-a, b]), ...R.slice(0, -1).reverse()]), hs = both([...half(HW, 48), ...bowl(128, 171, 37.8, 1.35, 0.5, 18)]);
  const wellO = poly([[X(17.2), Y(10.6)], [X(14.9), Y(58.6)], [X(68.1), Y(58.6)], [X(65.8), Y(10.6)]], 0.0036, 6), dark = plastic(t, 0.42);
  const body = mesh(moulded(hs, edge(D, 0.0036, 4, 0.004), size, { hole: wellO, well: [[D - 0.0006, 0.0008], [D - 0.0026, 0.0036]] }), dark); fr.add(body);
  // blank reflective screen with the one line across it, as in every photo; dark gasket around the glass
  const s = sheet(48, 45, 8, '#0b0b0c'), S = s.g; { const q = S.createLinearGradient(0, 0, 10, 45); q.addColorStop(0, '#7c7969'); q.addColorStop(1, '#8a8573'); S.fillStyle = q; rr(S, 4.1, 1.6, 39.8, 39.6, 1.6); S.fill(); S.fillStyle = '#4c4a3e'; S.fillRect(4.1, 11.4, 39.8, 0.55); S.fillStyle = 'rgba(20,20,14,0.35)'; S.fillRect(4.1, 1.6, 39.8, 0.8); S.fillRect(4.1, 1.6, 0.7, 39.6); } s.t.userData.live = true;
  const scr = mesh(new THREE.PlaneGeometry(0.048, 0.045), new THREE.MeshPhysicalMaterial({ map: s.t, roughness: 0.4, clearcoat: 0.8, clearcoatRoughness: 0.08 }), false); scr.position.set(0, Y(34.6), D - 0.0025); fr.add(scr);
  const keys = mesh(mergeGeometries(B.map((b) => moulded((i) => (i ? inset(outline(b, 0))(i) : outline(b, 0)), [[D - 0.0004, 0], [D + 0.0005, 0], [D + 0.0010, 0.0003], [D + 0.0012, 0.0008]], size, { crease: 0.9 }))), plastic(t, 0.55), false); fr.add(keys);
  // holder: back shell behind the waist, and a U-shaped cup whose lip stands just proud of the handset
  const cup = [[123.6, 40.5], [127, 41.1], [135, 41.1]], end = bowl(136, 175, 41.1, 1.35, 0.5, 26), outer = [...half(cup, 8), ...end], inner = [...half([[123.6, 31.4], [128, 31.2]], 3), ...bowl(128.5, 166.6, 31.1, 2.2, 0.5, 26)];
  const U2 = [...outer.map(([a, b]) => [-a, b]), ...outer.slice(0, -1).reverse(), ...inner, ...inner.slice(0, -1).reverse().map(([a, b]) => [-a, b])];
  const black = new THREE.MeshStandardMaterial({ color: 0x131415, roughness: 0.4 }), shellO = both([...half([[70, 30], [80, 36.5], [96, 39.6], [112, 40.8], [124, 40.9], [135, 41]], 30), ...end]);
  const holder = mesh(mergeGeometries([moulded(inset(U2), edge(D + 0.0022, 0.0013, 3), [1, 1]), moulded(shellO, edge(0.012, 0.002, 2), [1, 1])]), black); fr.add(holder);

  const dev = () => app.devices['fan.main'], call = (fn, arg) => { playSfx('beep', fr, { zone: 'camper', volume: 0.25 }); const d = dev(); if (!d) { flash('Roof fan not available yet'); return; } d[fn]?.(arg); };
  let spd = 1, lidOpen = false;
  registerInteractable([body, scr, keys, holder], {
    id: 'climate.fanRemote', label: 'MaxxAir fan remote (main roof fan)', group: 'Climate',
    action: () => call('toggle'), state: () => (dev() ? (deviceOn(dev()) ? 'On' : 'Off') : 'n/a'), verb: () => 'Fan on / off',
    extra: [{ label: 'Speed', action: () => { spd = (spd % 3) + 1; call('setSpeed', spd); } }, { label: 'Lid', action: () => { lidOpen = !lidOpen; call('setLid', lidOpen); } }],
  });
}

// =====================================================================================
const tankWord = (f) => (f > 0.83 ? 'F' : f > 0.5 ? '2/3' : f > 0.17 ? '1/3' : 'E');
const batteryWord = () => { const s = sys.battery.soc; return s > 0.8 ? 'C (charged)' : s > 0.55 ? 'G (good)' : s > 0.3 ? 'F (fair)' : 'L (low)'; };

function microMonitor(ctx, km) {
  const { app } = ctx, W = 75, H = 123.5, size = [W * mm, H * mm], X = (v) => (v - W / 2) * mm, Y = (v) => (H / 2 - v) * mm, D = 0.021;
  const { g, t } = sheet(W, H, 12, '#626364'), INK = '#d3d3d1', RED = '#b02b27', it = (s, x, y, cap, c, o = {}) => text(g, s, x, y, cap, c, { weight: 'italic bold', ...o });
  // grey case; black face with a printed overlay above, grained plastic below, a groove between the two
  g.fillStyle = '#0a0a0b'; rr(g, 4.4, 4.8, 66.2, 115.4, 5); g.fill(); g.fillStyle = '#161718'; rr(g, 5.4, 5.8, 64.2, 90.4, 3.2); g.fill(); rr(g, 5.9, 99.4, 63.4, 19.8, 2.6); g.fill();
  { let r = 7; const rnd = () => ((r = (r * 16807) % 2147483647) / 2147483647); g.save(); rr(g, 5.9, 99.4, 63.4, 19.8, 2.6); g.clip(); for (let i = 0; i < 2600; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(70,72,74,0.22)' : 'rgba(0,0,0,0.35)'; g.fillRect(5.9 + rnd() * 63.4, 99.4 + rnd() * 19.8, 0.35, 0.3); } g.restore(); }
  g.strokeStyle = 'rgba(120,122,124,0.35)'; g.lineWidth = 0.22; rr(g, 5.4, 5.8, 64.2, 90.4, 3.2); g.stroke(); rr(g, 5.9, 99.4, 63.4, 19.8, 2.6); g.stroke();
  g.fillStyle = '#0a0a0b'; g.fillRect(2.2, 45, 3, 12);                                                                                                                                             // latch slot in the left flank
  it('TANKS', 25.3, 26.8, 2.15, INK); it('BATTERY', 25.1, 62.4, 2.15, RED, { sx: 1.05 });
  [['F', 'C', 32], ['2/3', 'G', 40.3], ['1/3', 'F', 48.7], ['E', 'L', 57]].forEach(([a, b, y]) => { it(a, 21.5, y, 2.15, INK); it(b, 28.8, y, 2.0, RED); });
  it('FLT', 14.9, 78.7, 2.25, INK); it('3-WAY', 24.1, 78.7, 2.25, INK); it('PMP', 22.8, 81.6, 2.25, INK);
  it('3-WAY PUMP FUNCTIONALITY NOT', 28.8, 88.8, 1.5, INK, { sx: 0.98 }); it('AVAILABLE ON ALL MODELS', 28.8, 91.2, 1.5, INK, { sx: 0.98 });
  text(g, 'KIB', 60, 88.8, 2.35, '#e8e8e6', { weight: '900', sx: 1.28 }); g.strokeStyle = '#a3231f'; g.lineWidth = 0.55; g.beginPath(); g.arc(59.6, 91.8, 6.6, -Math.PI * 0.5, -Math.PI * 0.06); g.stroke(); g.lineWidth = 0.35; g.beginPath(); g.arc(58.6, 92.2, 6.4, -Math.PI * 0.42, -Math.PI * 0.1); g.stroke();
  g.fillStyle = '#e4e4e2'; trace(g, PRINT.micro); g.fill('evenodd'); [...'PUMP'].forEach((c, i) => text(g, c, 67.2, 102.2 + i * 3.75, 1.75, INK, { weight: 'bold' }));
  const names = ['GRAY', 'BLACK', 'FRESH', 'BATTERY'], KY = [33.6, 44.7, 55.8, 66.7], KX = 49.3;
  names.forEach((n, i) => { // oval keys: pale rim, pressed-in darker middle, the word in it
    g.fillStyle = '#050506'; rr(g, KX - 9, KY[i] - 5.5, 18, 11, 5.4); g.fill(); g.fillStyle = '#c6c7c8'; rr(g, KX - 8.5, KY[i] - 5, 17, 10, 5); g.fill();
    const q = g.createLinearGradient(0, KY[i] - 3.4, 0, KY[i] + 3.4); q.addColorStop(0, '#85888b'); q.addColorStop(0.45, '#a2a5a7'); q.addColorStop(1, '#b9bbbd'); g.fillStyle = q; rr(g, KX - 6.7, KY[i] - 3.3, 13.4, 6.6, 3.3); g.fill(); text(g, n, KX, KY[i], 2.15, '#17181a', { weight: 'bold', sx: 0.92 });
  });
  const body = mesh(moulded(rrect(size[0], size[1], 0.0088, { n: 6 }), [[0, 0], [D - 0.0050, 0.0004], [D - 0.0022, 0.0022], [D - 0.0004, 0.0036], [D, 0.0046]], size, { crease: 0.35 }), plastic(t, 0.5)); km.add(body);
  const kbtn = names.map((_, i) => { const m = mesh(moulded(rrect(0.0166, 0.0096, 0.0048, { cx: X(KX), cy: Y(KY[i]), n: 7 }), [[D - 0.0004, 0], [D + 0.0009, 0], [D + 0.0015, 0.0004], [D + 0.0017, 0.0010], [D + 0.0014, 0.0017]], size, { crease: 1.2 }), plastic(t, 0.42), false); km.add(m); return m; });
  // LEDs: small clear domes, dark until they light
  const led = (x, y, c) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.00135, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.55), new THREE.MeshStandardMaterial({ color: 0x4a4b4d, roughness: 0.25, emissive: c, emissiveIntensity: 0 })); m.position.set(X(x), Y(y), D); m.userData.noMerge = true; km.add(m); return m; };
  const leds = [0x30ff50, 0x30ff50, 0xffc020, 0xff3020].map((c, i) => led(14.1, [32, 40.3, 48.7, 57][i], c)); led(14.1, 73.8, 0xff3020); const pmpLed = led(21.5, 73.8, 0x30ff50);

  // lighted WATER PUMP rocker: clear red window over a lamp, in a black snap-in frame
  const pump = new THREE.Group(); pump.position.set(X(54.4), Y(109.4), D); km.add(pump);
  const frame = mesh(moulded(rrect(0.0232, 0.0172, 0.0010, { n: 3 }), edge(0.0016, 0.0006, 2, -0.0006), [1, 1], { hole: rrect(0.0170, 0.0126, 0.0006, { n: 2 }), well: [[-0.0003, 0.0001]] }), new THREE.MeshStandardMaterial({ color: 0x0e0e0f, roughness: 0.45 }), false); pump.add(frame);
  const q = sheet(16.8, 12.4, 12, '#a81408'), p = q.g; { const a = p.createLinearGradient(0, 0, 16.8, 0); [[0, '#ff5a1c'], [0.13, '#ff6a24'], [0.15, '#8a1206'], [0.18, '#d92a10'], [0.42, '#a81a0c'], [0.5, '#e23a18'], [0.62, '#e03014'], [0.86, '#b01c0c'], [0.9, '#7e0f06'], [1, '#c02410']].forEach(([s, c]) => a.addColorStop(s, c)); p.fillStyle = a; p.fillRect(0, 0, 16.8, 12.4); const b = p.createLinearGradient(0, 0, 0, 12.4); b.addColorStop(0, 'rgba(40,0,0,0.65)'); b.addColorStop(0.2, 'rgba(40,0,0,0)'); b.addColorStop(0.8, 'rgba(40,0,0,0)'); b.addColorStop(1, 'rgba(40,0,0,0.7)'); p.fillStyle = b; p.fillRect(0, 0, 16.8, 12.4); }
  const pumpRk = mesh(moulded(rrect(0.0166, 0.0122, 0.0007, { n: 3 }), [[-0.001, 0], [0.0024, 0.0002], [0.0033, 0.0012]], [0.0168, 0.0124], { crease: 0.4 }), new THREE.MeshPhysicalMaterial({ map: q.t, color: 0x9a8a88, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0xffffff, emissiveMap: q.t, emissiveIntensity: 0 }), false); pump.add(pumpRk);

  const mon = { show: null, until: 0 }; ctx.monitor = mon;
  const keyOf = { GRAY: 'grey', BLACK: 'black', FRESH: 'fresh', BATTERY: 'battery' };
  names.forEach((n, i) => {
    const k = keyOf[n];
    registerInteractable(kbtn[i], {
      id: `water.monitor.${k}`, label: `KIB monitor — ${n}`, group: k === 'battery' ? 'Power' : 'Water',
      action: () => { mon.show = k; mon.until = app.time + 4; playSfx('click', km, { zone: 'camper', volume: 0.4 }); },
      state: () => (k === 'battery' ? `${batteryWord()} · ${sys.battery.volts.toFixed(1)} V (${Math.round(sys.battery.soc * 100)}%)` : `${tankWord(level(k))} (${sys[k].toFixed(1)} gal)`),
      verb: () => 'Press to check',
      enabled: () => (has12V() ? true : 'Monitor is dead — no 12V (battery disconnect?)'),
    });
  });
  registerInteractable(pump, {
    id: 'water.pump', label: 'Water pump switch (red rocker)', group: 'Water',
    action: () => { sys.pumpOn = !sys.pumpOn; playSfx('switch', km, { zone: 'camper' }); },
    state: () => (!sys.pumpOn ? 'Off' : sys.pumpRunning ? 'On · running' : has12V() ? 'On · pressurized' : 'On — no 12V'),
    verb: () => (sys.pumpOn ? 'Turn pump off' : 'Turn pump on'),
  });
  app.onUpdate(() => {
    const on = has12V();
    pumpRk.rotation.y = sys.pumpOn ? 0.13 : -0.13;                                                                       // lies on its side: rocks left and right
    pumpRk.material.emissiveIntensity = sys.pumpOn && on ? glow(app, 1.1) : 0;
    pmpLed.material.emissiveIntensity = sys.pumpRunning ? glow(app, 0.9) : 0;
    let lit = [0, 0, 0, 0];
    if (on && mon.show && app.time < mon.until) {
      if (mon.show === 'battery') { const sc = sys.battery.soc; lit = [sc > 0.8, sc > 0.55 && sc <= 0.8, sc > 0.3 && sc <= 0.55, sc <= 0.3].map(Number); }
      else { const f = level(mon.show); lit = [f > 0.83, f > 0.5, f > 0.17, 1].map(Number); }
    }
    leds.forEach((l, i) => { l.material.emissiveIntensity = lit[i] ? glow(app, 0.9) : 0; });
  });
}

// =====================================================================================
function thermostat({ app }, th) {
  const W = 68, H = 106, size = [W * mm, H * mm], X = (v) => (v - W / 2) * mm, Y = (v) => (H / 2 - v) * mm, D = 0.024, o = -4.7;   // photo x → face x: 3066 also sees the left flank
  const { g, t } = sheet(W, H, 12, '#141517'); g.fillStyle = '#9a9b9c'; trace(g, PRINT.coleman, (u, v) => [u + o, v]); g.fill('evenodd'); text(g, 'An AIRXCEL Brand', 57.7 + o, 12.8, 1.15, '#8c8d8e', { align: 'right' });
  const cx = 39 + o, ky = 78, dish = (r) => rrect(r * 2, r * 2, r, { cx: X(cx), cy: Y(ky), n: 16 });
  const bodyM = plastic(t, 0.46), body = mesh(moulded(rrect(size[0], size[1], 0.0205, { n: 12, bow: 0.006 }), [[0, 0.0026], [0.004, 0.0009], [0.010, 0], [0.0165, 0.0010], [0.0205, 0.0026], [0.0230, 0.0050], [D, 0.0085]], size, { hole: dish(0.0232), well: [[D - 0.0006, 0.0005], [D - 0.0030, 0.0030], [D - 0.0042, 0.0062]], floor: true, crease: 0.42 }), bodyM); th.add(body);
  // display under black glass, just let into the face
  const s = sheet(43.6, 34, 16, '#000'), L = s.g, tl = mesh(moulded(rrect(0.0436, 0.034, 0.0008, { n: 2 }), [[D - 0.001, 0], [D + 0.00025, 0]], [0.0436, 0.034]), new THREE.MeshPhysicalMaterial({ color: 0x050507, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.04, emissive: 0xffffff, emissiveMap: s.t, emissiveIntensity: 0.6 }), false); tl.position.set(X(38.6 + o), Y(33.4), 0); th.add(tl); s.t.userData.live = true;
  // knob: shallow cylinder with a turned edge and a polished finger dimple
  const tdial = new THREE.Group(); tdial.position.set(X(cx), Y(ky), D - 0.0043); th.add(tdial);
  const R = 0.0150, knobM = new THREE.MeshStandardMaterial({ color: 0x131416, roughness: 0.42 }), knob = mesh(moulded(rrect(R * 2, R * 2, R, { n: 18 }), [[0, 0], [0.0105, 0.0003], [0.0117, 0.0006], [0.0124, 0.0014], [0.0126, 0.0024]], [1, 1], { hole: rrect(0.0072, 0.0072, 0.0036, { cx: 0.0094, cy: -0.0012, n: 7 }), well: [[0.0122, 0.0004], [0.0114, 0.0011], [0.0108, 0.0021], [0.0106, 0.0032]], floor: true, crease: 0.45 }), knobM); tdial.add(knob);
  const gloss = mesh(new THREE.SphereGeometry(0.0060, 18, 6, 0, Math.PI * 2, 0, 0.62).rotateX(-Math.PI / 2).translate(0.0094, -0.0012, 0.0169), new THREE.MeshPhysicalMaterial({ color: 0x0c0c0d, roughness: 0.08, clearcoat: 1, side: THREE.BackSide }), false); tdial.add(gloss);
  const MODES = ['off', 'cool', 'heat', 'fan'], name = { off: 'Off', cool: 'Cool', heat: 'Heat', fan: 'Fan' };
  registerInteractable([body, tl, knob], {
    id: 'climate.thermostat', label: 'Thermostat (Coleman-Mach)', group: 'Climate',
    action: () => { const c = sys.thermostat; c.mode = MODES[(MODES.indexOf(c.mode) + 1) % MODES.length]; playSfx('click', th, { zone: 'camper', volume: 0.4 }); },
    state: () => { const c = sys.thermostat; return `${c.mode.toUpperCase()} · set ${c.setF}°F · room ${Math.round(sys.cabinF)}°F${sys.acRunning ? ' · AC running' : ''}${sys.furnaceRunning ? ' · furnace running' : ''}`; },
    verb: () => 'Press knob: mode',
    enabled: () => (has12V() ? true : 'Thermostat is dark — no 12V'),
    extra: [{ label: 'Temp +', action: () => { sys.thermostat.setF = Math.min(85, sys.thermostat.setF + 1); tdial.rotation.z -= 0.25; } }, { label: 'Temp −', action: () => { sys.thermostat.setF = Math.max(50, sys.thermostat.setF - 1); tdial.rotation.z += 0.25; } }],
  });
  const BLUE = '#6f8cff', U = (v) => v - 16.8, V = (v) => v - 16.4;
  const reads = () => { const c = sys.thermostat, on = has12V(); return { mode: c.mode, F: String(c.mode === 'off' ? Math.round(sys.cabinF) : c.setF), on, run: !!(sys.acRunning || sys.furnaceRunning) }; };      // the room's temperature only where it shows it
  const paint = (L, { mode, F, on, run }) => {
    L.fillStyle = '#000'; L.fillRect(0, 0, 43.6, 34);
    if (on) {
      text(L, mode === 'off' ? 'ROOM TEMPERATURE' : 'SET TEMPERATURE', U(37.2), V(21.2), 1.5, BLUE, { sx: 0.92 });
      L.fillStyle = BLUE; [...F].forEach((d, i) => digit(L, d, U(33.0 + i * 9.4), V(31.4), 7.6, 17, 1.45, { slant: 0.02, gap: 0.3 })); text(L, '°F', U(47.6), V(23.8), 1.7, BLUE);
      L.strokeStyle = BLUE; L.lineWidth = 0.28; const tab = (a, b) => { L.beginPath(); L.moveTo(U(a), V(48.2)); L.lineTo(U(a), V(44.4)); L.quadraticCurveTo(U(a), V(43.4), U(a + 1), V(43.4)); L.lineTo(U(b - 1), V(43.4)); L.quadraticCurveTo(U(b), V(43.4), U(b), V(44.4)); L.lineTo(U(b), V(48.2)); L.stroke(); }; tab(17.6, 41.2); tab(41.9, 57.5);
      L.lineWidth = 0.34; for (let k = 0; k < 3; k++) { L.beginPath(); L.moveTo(U(19.0), V(44.6 + k * 0.75)); L.bezierCurveTo(U(19.9), V(44.0 + k * 0.75), U(20.4), V(45.6 + k * 0.75), U(21.4), V(45.0 + k * 0.75)); L.stroke(); }
      for (let k = 0; k < 4; k++) { L.save(); L.translate(U(43.9), V(45.3)); L.rotate(k * Math.PI / 2 + 0.4); L.beginPath(); L.ellipse(0.1, -0.75, 0.42, 0.62, 0.3, 0, 7); L.fill(); L.restore(); }
      text(L, 'MODE', U(20.0), V(47.7), 0.95, BLUE, { weight: 'bold' }); text(L, 'FAN', U(43.6), V(47.7), 0.95, BLUE, { weight: 'bold' });
      text(L, name[mode], U(22.9), V(47.0), 2.1, BLUE, { align: 'left', sx: 0.9 }); text(L, run ? 'On' : 'Off', U(45.7), V(47.0), 2.1, BLUE, { align: 'left', sx: 0.9 });
    }
  };
  const renew = renewer(app, s, 43.6, 34, paint), DIGITS = [11.5, 5.5, 19.5, 19]; let tacc = 1, shown = {};
  app.onUpdate((dt) => {
    tl.material.emissiveIntensity = has12V() ? glow(app, 0.85) : 0; tacc += dt; if (tacc < 0.25) return; tacc = 0;
    const now = reads(), other = Object.keys(now).filter((k) => now[k] !== shown[k]); if (!other.length) return; if (sent) { tacc = 1; return; } shown = now;
    if (other.join() === 'F' && now.F.length === 2) renew(now, DIGITS); else { paint(L, now); s.t.needsUpdate = true; }      // a key was pressed: all of it
  });
}

function clockStr(app, short = false) {
  const f = app.timeOfDay % 1, h = Math.floor(f * 24), m = Math.floor((f * 24 - h) * 60);
  const hh = ((h + 11) % 12) + 1;
  return short ? `${hh}:${String(m).padStart(2, '0')}` : `${hh}:${String(m).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}
