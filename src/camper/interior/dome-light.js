// The twin-lens dome light that hangs everywhere in the camper: its shape and the pictures of its lenses. Where they hang, and their light: lights.js.
import * as THREE from 'three';

const clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;

// ---------------------------------------------------------------- twin-lens dome light (every fixture in the camper: 3076, 3079, 3073, 3093, 2338; unlit 6178)
/**
 * One white pillow: a low plinth, a clear checkered lens over each half, and between them a white strip, narrow in the
 * middle and flared at both edges, that follows the pillow's curve and carries the push button on its crest.
 * Long axis along x, hangs down from y = 0. Returns { base (with strip and button), lenses: [a, b], button }.
 */
export function twinDome(L = 0.27, W = 0.114) {
  const r = W / 2, hs = L / 2 - r, RIM = 0.0095, H = 0.0205, INSET = 0.0036, k = r - INSET, LIP = 0.0013;
  const inside = (x, z) => Math.hypot(Math.max(0, Math.abs(x) - hs), z);                                    // distance from the pillow's spine
  const loaf = (x, z) => { const q = clamp(1 - inside(x, z) / k, 0, 1); return H * Math.pow(1 - Math.pow(1 - q, 2.3), 1 / 2.05); };
  const strip = (z) => 0.0068 + 0.0062 * Math.pow(Math.min(1, Math.abs(z) / k), 2.2);                       // half the white strip's width
  const build = (pos, idx) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(pos.reduce((o, _, i) => { if (i % 3 === 0) o.push(pos[i] / L + 0.5, pos[i + 2] / W + 0.5); return o; }, []), 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };

  // plinth and the white pillow, sunk 3 mm under the lenses so that nowhere the two run through each other (their edges showed black teeth: 3079, 3088): stadium rings from the ceiling in to the spine
  const outline = []; for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 + i / 24 * Math.PI; outline.push([hs, Math.cos(a), Math.sin(a)]); } for (const x of [0.5, 0.17, 0, -0.17, -0.5]) outline.push([hs * x, 0, 1]); for (let i = 0; i <= 24; i++) { const a = Math.PI / 2 + i / 24 * Math.PI; outline.push([-hs, Math.cos(a), Math.sin(a)]); } for (const x of [-0.5, -0.17, 0, 0.17, 0.5]) outline.push([hs * x, 0, -1]);
  const rings = [[r, 0], [r, -RIM + 0.0022], [r - 0.0007, -RIM + 0.0008], [r - 0.0020, -RIM], [k - 0.0012, -RIM - 0.0001]]; for (let i = 1; i <= 14; i++) { const d = k * (1 - Math.cos(i / 14 * Math.PI / 2)); rings.push([k - d, null]); }
  const pos = [], idx = [], n = outline.length;
  rings.forEach(([d, y], j) => { for (const [cx, c, s] of outline) { const x = cx + c * d, z = s * d; pos.push(x, y ?? -RIM - loaf(x, z) + (Math.abs(x) > hs * 0.18 ? 0.0030 : 0.0004), z); } if (j) for (let i = 0; i < n; i++) { const a = (j - 1) * n + i, b = (j - 1) * n + (i + 1) % n, c = j * n + i, e = j * n + (i + 1) % n; idx.push(a, b, c, b, e, c); } });
  const base = build(pos, idx);

  // a lens: rounded where the strip meets the rim, a small rolled edge all round, sides down to the plinth
  const lens = (sg) => {
    const zs = [], NZ = 30, off = [0, 0.0003, 0.0008, LIP], NX = 26, P = [], I = [];
    for (let i = 0; i <= NZ; i++) zs.push(-Math.cos(i / NZ * Math.PI) * (k - LIP)); const Z = [...off.slice(0, 3).map((o) => -k + o), ...zs, ...off.slice(0, 3).reverse().map((o) => k - o)], R = 0.0075;
    const xi = (z) => { const c = Math.max(0, Math.abs(z) - (k - R)); return strip(z) + R - Math.sqrt(Math.max(0, R * R - c * c)); }, xo = (z) => hs + Math.sqrt(Math.max(0, k * k - z * z));
    const rows = Z.length, cols = NX + 1 + 6;
    for (const z of Z) {
      const a = xi(z), b = Math.max(xo(z), a + 0.004), xs = [...off.slice(0, 3).map((o) => a + o)]; for (let i = 0; i <= NX; i++) xs.push(lerp(a + LIP, b - LIP, 0.5 - 0.5 * Math.cos(i / NX * Math.PI) * 0.55 + 0.45 * (i / NX - 0.5))); xs.push(...off.slice(0, 3).reverse().map((o) => b - o));
      for (const x of xs) { const e = clamp(Math.min(k - inside(x, z), x - a) / LIP, 0, 1), y = -RIM - loaf(x, z) - LIP * Math.sqrt(1 - (1 - e) * (1 - e)); P.push(sg * x, y, z); }
    }
    const at = (i, j) => i * cols + j, tri = (a, b, c) => (sg > 0 ? I.push(a, b, c) : I.push(a, c, b));
    for (let i = 0; i + 1 < rows; i++) for (let j = 0; j + 1 < cols; j++) { tri(at(i, j), at(i, j + 1), at(i + 1, j)); tri(at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)); }
    const edge = []; for (let i = 0; i < rows; i++) edge.push(at(i, 0)); for (let j = 1; j < cols; j++) edge.push(at(rows - 1, j)); for (let i = rows - 2; i >= 0; i--) edge.push(at(i, cols - 1)); for (let j = cols - 2; j > 0; j--) edge.push(at(0, j));
    const q0 = P.length / 3; for (const e of edge) { const [x, y, z] = [P[e * 3], P[e * 3 + 1], P[e * 3 + 2]]; P.push(x, y, z, x, Math.min(-RIM + 0.0002, y + 0.0032), z); }
    edge.forEach((_, i) => { const a = q0 + 2 * i, b = q0 + 2 * ((i + 1) % edge.length); tri(a, b, a + 1); tri(b, b + 1, a + 1); });
    return build(P, I);
  };
  // push button: a collar on the crest and a dished cap
  const top = -RIM - H, button = new THREE.LatheGeometry([[0.0079, 0.0012], [0.0079, -0.0006], [0.0072, -0.0013], [0.0062, -0.0013], [0.0060, -0.0008], [0.0058, -0.0034], [0.0052, -0.0042], [0.0040, -0.0040], [0, -0.0033]].reverse().map(([x, y]) => new THREE.Vector2(x, y)), 32);
  button.translate(0, top, 0); return { base, lenses: [lens(-1), lens(1)], button };
}

/** Clear checkered lens over two LED pads: what it looks like off (colour), lit (glow), and its relief. Mapped over the whole fixture, 0.27 × 0.114 m (3079, 3073). */
let _lens = null;
export function lensTextures() {
  if (_lens) return _lens;
  const W = 1024, H = 432, px = W / 0.27, mk = () => { const c = document.createElement('canvas'); c.width = W; c.height = H; return [c, c.getContext('2d')]; }, [cc, c] = mk(), [ce, e] = mk(), [cb, b] = mk();
  c.fillStyle = '#d9dddd'; c.fillRect(0, 0, W, H); e.fillStyle = '#2e3234'; e.fillRect(0, 0, W, H); b.fillStyle = '#808080'; b.fillRect(0, 0, W, H);
  const pad = (g, cx, fn) => { g.save(); g.translate(cx, H / 2); fn(g); g.restore(); }, rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }, mm = px / 1000;
  for (const cx of [W * 0.245, W * 0.755]) {
    const dir = cx < W / 2 ? 1 : -1;
    pad(c, cx, (g) => { g.filter = 'blur(9px)'; g.fillStyle = 'rgba(172,177,177,0.38)'; rr(g, -21 * mm, -25 * mm, 42 * mm, 50 * mm, 12 * mm); g.fillStyle = 'rgba(232,232,220,0.45)'; rr(g, -14 * mm, -19 * mm, 28 * mm, 38 * mm, 3 * mm); g.fillStyle = 'rgba(176,176,158,0.40)'; for (let i = 0; i < 4; i++) rr(g, -10 * mm, (-16.5 + i * 9.4) * mm, 20 * mm, 5 * mm, 1 * mm); g.fillStyle = 'rgba(164,170,171,0.40)'; rr(g, dir > 0 ? 15 * mm : -27 * mm, -4 * mm, 12 * mm, 8 * mm, 1 * mm); g.filter = 'none'; });
    pad(e, cx, (g) => {
      const gr = g.createRadialGradient(0, 0, 8 * mm, 0, 0, 58 * mm); gr.addColorStop(0, 'rgba(150,154,155,1)'); gr.addColorStop(0.35, 'rgba(106,111,113,0.95)'); gr.addColorStop(0.65, 'rgba(71,76,78,0.8)'); gr.addColorStop(1, 'rgba(46,50,52,0)'); g.fillStyle = gr; g.fillRect(-W * 0.245, -H / 2, W * 0.49, H);
      g.filter = 'blur(4px)'; g.fillStyle = 'rgba(60,66,70,0.5)'; rr(g, -20 * mm, -25 * mm, 40 * mm, 50 * mm, 13 * mm); g.fillStyle = '#e2e7e8'; rr(g, -16 * mm, -21 * mm, 32 * mm, 42 * mm, 5 * mm); g.fillStyle = '#ffffff'; for (let i = 0; i < 4; i++) rr(g, -14 * mm, (-19 + i * 9.8) * mm, 28 * mm, 8 * mm, 3 * mm);
      g.fillStyle = 'rgba(200,206,208,0.8)'; rr(g, dir > 0 ? 17 * mm : -28 * mm, -4 * mm, 11 * mm, 8 * mm, 1 * mm); g.filter = 'none'; });
  }
  const s = 2.6 * mm; for (let j = 0; j * s < H; j++) for (let i = 0; i * s < W; i++) { const k = (i + j) % 2; c.fillStyle = k ? 'rgba(255,255,255,0.10)' : 'rgba(70,80,84,0.10)'; c.fillRect(i * s, j * s, s, s); e.fillStyle = k ? 'rgba(255,255,255,0.10)' : 'rgba(0,0,0,0.20)'; e.fillRect(i * s, j * s, s, s); b.fillStyle = k ? '#a8a8a8' : '#5a5a5a'; b.fillRect(i * s, j * s, s, s); }
  // the relief ends 3 mm before the edge of the lens: a clear, plain border (3079)
  for (const [g, col] of [[c, '#dfe3e3'], [e, '#42474a'], [b, '#808080']]) for (const sg of [-1, 1]) { const r = (0.114 / 2 - 0.0036) * px, hs = (0.27 / 2 - 0.114 / 2) * px; g.save(); g.translate(W / 2, H / 2); g.scale(sg, 1); g.strokeStyle = col; g.lineWidth = 6 * mm; g.beginPath(); g.moveTo(7 * mm, -r * 0.6); g.lineTo(7 * mm, r * 0.6); g.quadraticCurveTo(9 * mm, r * 0.9, 13 * mm, r); g.lineTo(hs, r); g.arc(hs, 0, r, Math.PI / 2, -Math.PI / 2, true); g.lineTo(13 * mm, -r); g.quadraticCurveTo(9 * mm, -r * 0.9, 7 * mm, -r * 0.6); g.stroke(); g.restore(); }
  const t = (cv, srgb) => { const q = new THREE.CanvasTexture(cv); if (srgb) q.colorSpace = THREE.SRGBColorSpace; q.flipY = false; q.anisotropy = 8; return q; };
  _lens = { map: t(cc, true), glow: t(ce, true), bump: t(cb, false) }; return _lens;
}
