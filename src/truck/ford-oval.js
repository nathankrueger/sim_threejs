// The Ford oval, the same everywhere on the truck: blue field, one pale line inside its edge, the script in silver. Lettering and proportions are traced from the owner's picture of the badge
// (message 668); how much of the chrome rim shows round the one in the grille comes from 9575. The two that are one colour on the real truck (print on the windshield, relief on the mud
// flaps) use the same lettering.
import * as THREE from 'three';

// outlines of the script: x, y steps in thousandths of the field's half width, from its middle, y up. "ord", F, the hole in the d, the little loop on the F's bar
const LINES = [
  '-115 -194 -22 0 -14 4 -10 6 -13 11 -16 26 -8 5 -6 1 -5 -2 -19 -20 -10 -7 -4 0 -4 2 -8 12 1 4 14 13 16 21 38 69 11 16 18 19 9 8 21 13 33 11 21 3 4 -1 3 -3 5 -10 -1 -4 -3 -4 -30 -15 -24 -18 -17 -19 -12 -21 -5 -17 -1 -11 2 -11 5 -17 7 -11 6 -5 11 -5 16 0 7 1 11 5 16 11 15 16 11 18 7 15 5 29 1 32 -6 17 0 8 2 4 7 6 11 7 8 0 7 -5 5 -12 2 -14 4 -13 2 -4 5 -1 6 3 18 21 17 15 24 15 18 7 17 3 11 -3 10 -9 6 -8 5 -15 7 -3 8 2 15 16 19 10 24 4 13 -4 11 -7 6 -5 3 -6 3 -9 -4 -17 -6 -12 -8 -8 -11 -7 -15 -1 -8 5 -4 7 -3 9 -6 5 -5 1 -6 0 -4 -3 -3 -5 -5 -27 1 -14 6 -10 5 -5 8 -3 9 -1 8 2 13 5 33 18 23 19 40 40 26 18 17 6 24 4 9 0 12 -3 13 -6 9 -6 12 -11 5 -8 4 -1 45 70 12 17 22 38 10 11 6 3 34 1 3 -2 1 -4 -10 -13 -23 -42 -114 -191 -1 -9 5 -14 3 -4 7 -3 9 2 12 3 16 10 20 18 40 42 5 1 5 -1 4 -4 1 -4 -27 -34 -29 -28 -30 -24 -27 -16 -19 -3 -17 4 -7 4 -7 6 -11 19 -9 3 -7 -2 -17 -15 -15 -9 -16 -6 -20 -1 -21 5 -11 6 -6 6 -12 21 -2 14 1 29 -4 6 -5 3 -6 -1 -16 -10 -12 -5 -13 -4 -13 0 -10 4 -8 6 -9 11 -7 14 -3 3 -5 1 -7 -2 -7 -10 -49 -83 -5 -7 -4 -2 -7 -1 -40 1 -2 2 1 3 8 11 73 117 6 11 2 15 -1 7 -8 7 -9 2 -6 -1 -11 -6 -34 -32 -34 -40 -44 -59 -16 -16 -17 -13 -12 -7 -15 -7',
  '-441 -193 -21 0 -14 1 -10 3 -23 11 -7 5 -13 12 -16 23 -11 24 -3 15 -1 18 5 25 6 15 11 18 18 18 14 11 19 11 21 7 12 -1 6 -3 4 -4 0 -5 -7 -15 -10 -10 -27 -20 -14 -18 -4 -16 2 -17 5 -14 10 -17 8 -6 12 -6 16 -3 17 1 14 2 17 6 30 18 15 11 19 17 27 30 29 35 36 49 1 6 -3 2 -27 -4 -18 -7 -28 -14 -3 1 -6 7 -1 3 1 2 3 1 4 -3 3 -1 3 3 -1 5 1 1 21 12 18 6 21 5 25 4 8 3 5 5 21 32 16 21 25 26 16 13 39 26 3 5 2 10 -1 4 -3 2 -17 4 -52 8 -62 3 -26 -1 -32 -5 -18 -5 -28 -12 -17 -11 -17 -17 -13 -20 -1 -10 1 -13 7 -14 8 -10 8 -4 9 -3 13 1 11 2 19 11 41 42 5 3 4 -1 3 -3 0 -4 -4 -13 -12 -21 -12 -16 -15 -16 -20 -16 -10 -6 -14 -6 -20 -6 -20 -1 -11 2 -15 6 -14 12 -11 16 -6 14 -2 19 1 16 6 19 11 18 17 20 25 20 36 17 20 7 20 6 31 5 45 3 61 -2 187 -27 69 -6 49 -1 60 0 55 7 39 6 8 -2 3 -6 -2 -5 -12 -17 -12 -10 -16 -10 -14 -7 -18 -5 -24 -6 -22 -1 -52 1 -42 6 -27 6 -119 31 -7 0 -7 -15 -21 -13 -21 -17 -28 -30 -28 -38 -7 -11 -1 -3 2 -5 5 -1 64 9 3 4 0 14 2 10 10 16 6 6 12 7 9 2 10 -2 12 -7 5 -6 1 -5 -3 -14 -4 -11 -11 -12 -12 -8 -2 -4 1 -6 6 -8 8 -6 0 -3 -2 -4 -6 -3 -7 1 -12 7 -14 13 -6 1 -69 -6 -24 -6 -11 -15 -37 -64 -23 -35 -39 -51 -23 -26 -19 -17 -28 -19 -21 -8 -20 -6',
  '328 -150 17 5 18 11 36 41 10 17 1 12 -5 9 3 20 -1 14 -3 4 -8 6 -7 2 -6 0 -15 -3 -14 -10 -14 -12 -24 -30 -13 -23 -4 -13 -2 -9 0 -13 2 -9 5 -9 4 -6 10 -4',
  '-71 92 5 2 6 7 3 8 0 6 -1 4 -4 4 -6 3 -6 0 -6 -2 -4 -4 -4 -7 0 -6 5 -13 5 -2',
];
const loops = LINES.map((s) => { const q = s.split(' ').map(Number), out = []; let x = 0, y = 0; for (let i = 0; i < q.length; i += 2) out.push([(x += q[i]) / 1000, (y += q[i + 1]) / 1000]); return out; });
/** the field's height as a share of its width; the pale line: half sizes of its outer edge and its width, in half widths of the field */
export const OVAL = 0.3835, LINE = { a: 0.9487, b: 0.3365, w: 0.0217 };

/** the script alone, for a picture w wide that is as wide as the field */
export function drawFordScript(g, w, h, color = '#ffffff') {
  const k = w / 2, X = (p) => w / 2 + p[0] * k, Y = (p) => h / 2 - p[1] * k; g.fillStyle = color; g.beginPath(); for (const L of loops) { L.forEach((p, i) => (i ? g.lineTo(X(p), Y(p)) : g.moveTo(X(p), Y(p)))); g.closePath(); } g.fill('evenodd');
}
/** the whole badge without its rim; `letters` false where they stand up as metal of their own */
export function drawFordOval(g, w, h, { letters = true } = {}) {
  const k = w / 2, el = (a, b) => { g.beginPath(); g.ellipse(w / 2, h / 2, a * k, b * k, 0, 0, 7); }, blue = g.createLinearGradient(0, 0, 0, h); blue.addColorStop(0, '#222b66'); blue.addColorStop(1, '#171d47');
  g.fillStyle = blue; if (letters) { el(1, OVAL); g.fill(); } else g.fillRect(0, 0, w, h);      // (under raised letters the field is a solid part: blue to the corners, so no dark seam shows at its edge from afar)
  g.lineWidth = LINE.w * k; g.strokeStyle = '#dfe0e2'; el(LINE.a - LINE.w / 2, LINE.b - LINE.w / 2); g.stroke();
  if (!letters) return; g.save(); g.translate(-0.006 * k, 0.004 * k); drawFordScript(g, w, h, '#0c1030'); g.restore();      // the letters stand up a little: a dark line on their left and below
  const s = g.createLinearGradient(0, h * 0.2, 0, h * 0.8); s.addColorStop(0, '#f0f0f1'); s.addColorStop(1, '#cfd0d3'); drawFordScript(g, w, h, s);
}
/** the script as metal: flat faces with a bevelled edge, `height` above the field. to(x, y, z) lays it on the badge (x, y in half widths of the field, z in metres above it) */
export function fordLetters(to, { height = 0.0012, edge = 0.0055, back = 0.0006 } = {}) {
  const outer = [[loops[0], loops[2]], [loops[1], loops[3]]], shapes = outer.map(([o, hole]) => { const s = new THREE.Shape(o.map((p) => new THREE.Vector2(...p))); s.holes.push(new THREE.Path(hole.map((p) => new THREE.Vector2(...p)))); return s; });
  const g = new THREE.ExtrudeGeometry(shapes, { depth: 1, bevelEnabled: true, bevelThickness: 1, bevelSize: edge, bevelOffset: -edge, bevelSegments: 1, curveSegments: 1 }), p = g.attributes.position;      // z: -1 … 0 the foot, 1 the edge, 2 the face
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setXYZ(i, ...to(p.getX(i), p.getY(i), z < 0.5 ? -back : z < 1.5 ? height * 0.62 : height)); }
  g.deleteAttribute('uv'); g.computeVertexNormals(); return g;
}
