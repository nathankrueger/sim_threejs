// The part of trees.mjs that runs in Chrome. Lays whole boughs out of hundreds of photographed twigs, draws every kind of tree from eight sides with them, and paints the plants of the ground. (One twig stretched
// over two metres of bough looked like a plastic fern: owner, 2026-12-31.)
import * as THREE from 'three';
import { BOUGHS, KINDS, treeShape } from '/src/drive/world/treeshape.js';

const load = (src) => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', { willReadFrequently: true })]; };
let seed = 11; const R = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }, span = (a, b) => a + (b - a) * R();
/** colour runs on under the edge of every outline, or the smaller copies of the picture get dark rims */
function bleed(g, w, h, rounds = 24) {
  const im = g.getImageData(0, 0, w, h), d = im.data, solid = new Uint8Array(w * h); let edge = []; for (let i = 0; i < w * h; i++) solid[i] = d[i * 4 + 3] > 40 ? 1 : 0; for (let i = 0; i < w * h; i++) if (!solid[i]) edge.push(i);
  for (let r = 0; r < rounds && edge.length; r++) { const next = [], rest = []; for (const i of edge) { const x = i % w, y = (i / w) | 0; let n = 0, a = 0, b = 0, c = 0; for (const [u, v] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + u, Y = y + v; if (X < 0 || Y < 0 || X >= w || Y >= h) continue; const j = Y * w + X; if (!solid[j]) continue; n++; a += d[j * 4]; b += d[j * 4 + 1]; c += d[j * 4 + 2]; } if (n) next.push([i, a / n, b / n, c / n]); else rest.push(i); } for (const [i, a, b, c] of next) { solid[i] = 1; d[i * 4] = a; d[i * 4 + 1] = b; d[i * 4 + 2] = c; } edge = rest; }
  g.putImageData(im, 0, 0);
}
/** a picture in other colours: f(light 0…1, r, g, b) → [r, g, b], 0…255 */
const recolour = (img, w, h, f) => { const [c, g] = canvas(w, h); g.drawImage(img, 0, 0, w, h); const im = g.getImageData(0, 0, w, h), d = im.data; for (let i = 0; i < d.length; i += 4) { const l = (0.35 * d[i] + 0.5 * d[i + 1] + 0.15 * d[i + 2]) / 255; [d[i], d[i + 1], d[i + 2]] = f(l, d[i], d[i + 1], d[i + 2]); } g.putImageData(im, 0, 0); return c; };
const mixed = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

/** one bough, 512 × 1024, its stem's foot in the middle of the lower edge. twig: pictures of one twig in several shades, dark first */
function bough(g, x0, twig, { shoots, reach, size, lean, tuft = 0, stem = '#4a3b2c', layers = 3 }) {
  const X = x0 + 256, Y = 1018, top = 14, bend = span(-14, 14), mid = (t) => [X + bend * Math.sin(t * 3) + 5 * Math.sin(t * 11), Y - (Y - top) * t], line = (a, b, w) => { g.strokeStyle = stem; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(...a); g.quadraticCurveTo((a[0] + b[0]) / 2 + span(-6, 6), (a[1] + b[1]) / 2 + 8, ...b); g.stroke(); };
  const stamps = []; for (let i = 0; i < shoots; i++) {
    const t = 0.05 + 0.93 * (i / shoots) ** 0.9, s = i % 2 ? 1 : -1, len = reach(t) * span(0.72, 1.12), a = s * span(lean[0], lean[1]) * (1 - 0.35 * t), p = mid(t), e = [p[0] + Math.sin(a) * len, p[1] - Math.cos(a) * len]; line(p, e, Math.max(1.2, 4 * (1 - t))); const n = Math.max(1, Math.round(len / (size * 0.27)));
    for (let k = 0; k <= n; k++) { const q = (k + 0.4) / (n + 0.4); if (tuft && q < tuft) continue; for (const o of [-1, 1, 0]) { if (o === 0 && k < n) continue; stamps.push([p[0] + (e[0] - p[0]) * q, p[1] + (e[1] - p[1]) * q, a + o * span(0.45, 0.95), size * span(0.75, 1.15) * (1 - 0.25 * q), R()]); } }
  }
  for (let k = 0; k < 14; k++) { const t = 0.12 + k / 16; const p = mid(t); stamps.push([p[0], p[1], span(-0.5, 0.5), size * span(0.8, 1.1), R()]); } line(mid(0), mid(0.9), 7); stamps.push([...mid(0.93), 0, size, 1]);
  for (let l = 0; l < layers; l++) for (const [x, y, a, z, r] of stamps) { if (Math.min(layers - 1, Math.floor(r * layers)) !== l) continue; const im = twig[Math.min(twig.length - 1, l)]; g.save(); g.beginPath(); g.rect(x0, 0, 512, 1024); g.clip(); g.translate(x, y); g.rotate(a + span(-0.12, 0.12)); g.scale(R() < 0.5 ? -1 : 1, 1); g.drawImage(im, -z * 0.5, -z, z, z); g.restore(); }
}

/** plants of the ground, eight pictures of 256 × 256 side by side: dry bunch grass, green grass, both mixed with seed heads, low brush (green, turning red), a weed in flower, a twiggy bare bush, clover-like low green */
function plants(leaf) {
  const [c, g] = canvas(2048, 256), blade = (x, h, w, lean, col, head) => { const y = 250, tx = x + lean * h, ty = y - h, cx = x + lean * h * 0.25, cy = y - h * 0.62; g.fillStyle = col; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(cx - w * 0.6, cy, tx, ty); g.quadraticCurveTo(cx + w * 0.8, cy, x + w, y); g.fill(); if (head) { g.strokeStyle = head; g.lineWidth = 3; g.beginPath(); g.moveTo(tx, ty + 2); g.lineTo(tx + lean * 14, ty - 17); g.stroke(); } };
  const grass = (o, n, cols, hi, heads) => { for (let i = 0; i < n; i++) { const e = (i / n), x = o + 128 + (R() + R() + R() - 1.5) * 62, k = Math.min(3, Math.floor(e * 4)), base = cols[Math.floor(R() * cols.length)], f = 0.45 + 0.55 * e, s = base.map((v) => Math.round(v * f * span(0.85, 1.1))); blade(x, hi * span(0.45, 1) * (0.7 + 0.3 * (k / 3)), span(1.4, 2.9), span(-0.42, 0.42) + (x - o - 128) / 260, `rgb(${s})`, heads && R() < heads ? `rgb(${s.map((v) => Math.min(255, v * 1.15))})` : null); } };
  const dry = [[176, 152, 104], [158, 134, 86], [190, 170, 124], [140, 122, 78]], wet = [[92, 112, 52], [78, 98, 44], [112, 124, 62], [126, 122, 66]];
  grass(0, 230, dry, 215, 0.22); grass(256, 240, wet, 200, 0.05); grass(512, 230, [...dry, ...wet], 225, 0.16);
  const bush = (o, cols, n, spread, hi, size) => { for (let i = 0; i < 26; i++) { const a = span(-0.9, 0.9), L = hi * span(0.5, 1); g.strokeStyle = 'rgb(74,60,46)'; g.lineWidth = span(1, 2.6); g.beginPath(); g.moveTo(o + 128 + a * 14, 252); g.quadraticCurveTo(o + 128 + a * spread * 0.4, 252 - L * 0.6, o + 128 + a * spread, 252 - L); g.stroke(); } for (let i = 0; i < n; i++) { const e = i / n, a = span(-1, 1), r = Math.sqrt(R()), x = o + 128 + a * r * spread, y = 246 - hi * (0.12 + 0.88 * Math.sqrt(Math.max(0, 1 - (a * r) ** 2)) * R()), col = cols[Math.floor(R() * cols.length)], f = 0.42 + 0.62 * e * (0.6 + 0.4 * (250 - y) / hi), z = size * span(0.7, 1.3); g.save(); g.translate(x, y); g.rotate(span(0, 6.3)); g.fillStyle = `rgb(${col.map((v) => Math.round(v * f))})`; g.beginPath(); g.ellipse(0, 0, z, z * 0.52, 0, 0, 7); g.fill(); g.restore(); } };
  bush(768, [[96, 118, 52], [84, 104, 46], [118, 132, 64], [106, 118, 58]], 760, 112, 185, 6.5); bush(1024, [[134, 84, 44], [116, 98, 50], [148, 66, 40], [98, 104, 50]], 720, 108, 165, 6.0);
  grass(1280, 90, wet, 150, 0); for (let i = 0; i < 9; i++) { const x = 1280 + 128 + span(-70, 70), h = span(120, 205); blade(x, h, 1.7, span(-0.1, 0.1), 'rgb(92,104,54)'); for (let k = 0; k < 26; k++) { g.fillStyle = ['#8d5f8e', '#a4749c', '#7c5180'][k % 3]; g.beginPath(); g.arc(x + span(-6, 6), 250 - h + k * 2.4 - 6, span(1.6, 3.2), 0, 7); g.fill(); } }
  bush(1536, [[122, 108, 84], [98, 84, 64]], 60, 110, 175, 3); bush(1792, [[82, 108, 48], [98, 122, 58], [70, 94, 42]], 620, 118, 70, 6.5); void leaf; bleed(g, 2048, 256, 8); return c;
}

export async function make(twigs) {
  const [pine, aspen] = await Promise.all(twigs.map(load)), needles = (dark, light) => [0.55, 0.78, 1].map((k) => recolour(pine, 256, 256, (l) => mixed(dark, light, Math.min(1, l * 1.55)).map((v) => v * k))), leaves = [0.55, 0.8, 1].map((k) => recolour(aspen, 256, 256, (l) => mixed([38, 52, 22], [142, 158, 78], Math.min(1, l * 1.25)).map((v) => v * k)));
  const [tw, tg] = canvas(512 * BOUGHS, 1024), sp = needles([20, 28, 20], [98, 112, 74]), pi = needles([26, 32, 18], [124, 130, 72]);
  bough(tg, 0, sp, { shoots: 46, reach: (t) => 250 * (1 - t) ** 0.62 * Math.min(1, 0.45 + t * 3), size: 92, lean: [0.75, 1.15] });
  bough(tg, 512, pi, { shoots: 26, reach: (t) => 235 * (1 - t) ** 0.45 * Math.min(1, 0.4 + t * 2), size: 118, lean: [0.55, 0.95], tuft: 0.40, stem: '#6b5138' });
  bough(tg, 1024, leaves, { shoots: 24, reach: (t) => 235 * (1 - t) ** 0.5 * Math.min(1, 0.45 + t * 2), size: 104, lean: [0.5, 0.95], tuft: 0.18, stem: '#77705c' });
  bough(tg, 1536, [canvas(4, 4)[0]], { shoots: 26, reach: (t) => 210 * (1 - t) ** 0.6 * span(0.3, 1), size: 60, lean: [0.6, 1.1], stem: '#6f665b' });
  bleed(tg, 512 * BOUGHS, 1024, 12); const tex = new THREE.CanvasTexture(tw); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  const VIEWS = 8, CW = 176, CH = 432, W = VIEWS * CW, H = KINDS.length * CH, S = 4, r = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true }); r.setPixelRatio(1); r.setSize(CW * S, CH * S); r.setClearColor(0, 0);
  const mat = (face) => new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: { value: tex }, bark: { value: new THREE.Vector3() }, which: { value: 0 } },
    vertexShader: 'attribute float shade; varying vec2 u; varying vec3 n; varying float s; void main() { u = uv; n = normalize( mat3( modelMatrix ) * normal ); s = shade; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
    fragmentShader: `varying vec2 u; varying vec3 n; varying float s; uniform sampler2D t; uniform vec3 bark; uniform float which; void main() { vec3 c; if ( u.x < - 0.5 ) c = bark * ( 0.6 + 0.7 * fract( sin( floor( u.y * 9.0 ) * 91.7 + floor( u.x * 21.0 ) * 47.3 ) * 437.5 ) ); else { vec4 q = texture2D( t, vec2( ( clamp( u.x, 0.01, 0.99 ) + which ) / ${BOUGHS.toFixed(1)}, clamp( u.y, 0.004, 0.996 ) ) ); if ( q.a < 0.4 ) discard; c = q.rgb; } ${face ? 'gl_FragColor = vec4( n * 0.5 + 0.5, 1.0 );' : 'gl_FragColor = vec4( pow( c * ( 0.22 + 0.78 * s ), vec3( 1.0 / 2.2 ) ), 1.0 );'} }` });
  const colour = mat(false), facing = mat(true), scene = new THREE.Scene(), [cc, cg] = canvas(W, H), [nc, ng] = canvas(W, H), info = []; for (const g of [cg, ng]) { g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'; } ng.fillStyle = 'rgb(128,200,128)'; ng.fillRect(0, 0, W, H);
  KINDS.forEach((K, k) => {
    const T = treeShape(k), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(T.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(T.nrm, 3)); g.setAttribute('uv', new THREE.BufferAttribute(T.uv, 2)); g.setAttribute('shade', new THREE.BufferAttribute(T.shade, 1)); g.setIndex(new THREE.BufferAttribute(T.index, 1));
    const m = new THREE.Mesh(g, colour), h = T.height, w = Math.max(T.radius * 2.04, h * CW / CH * 0.3), cam = new THREE.OrthographicCamera(-w / 2, w / 2, h, 0, 0.1, 100); cam.position.set(0, 0, 50); scene.add(m); for (const q of [colour, facing]) { q.uniforms.bark.value.set(...K.bark); q.uniforms.which.value = K.bough; }
    for (let v = 0; v < VIEWS; v++) { m.rotation.y = -v / VIEWS * Math.PI * 2; m.updateMatrixWorld(true); m.material = colour; r.render(scene, cam); cg.drawImage(r.domElement, v * CW, k * CH, CW, CH); m.material = facing; r.render(scene, cam); ng.drawImage(r.domElement, v * CW, k * CH, CW, CH); }
    scene.remove(m); info.push({ name: K.name, height: h, width: w, tris: T.index.length / 3 });
  });
  bleed(cg, W, H, 8); const url = (c) => c.toDataURL('image/png'); return { twigs: url(tw), trees_c: url(cc), trees_n: url(nc), grass: url(plants(aspen)), info: { views: VIEWS, kinds: info } };
}
