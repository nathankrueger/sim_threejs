// The maker's name as it stands on the hood and on the radio (6178, 4465): wide thin capitals, the F made of three strokes, the upper bar of each R cut loose from its stem.
/** The F alone, the maker's sign on the knob panel and on every knob (3101, 6178): three bars, each shorter than the one above it, their right ends cut at a slant. 1.27 × h wide */
export function fMark(g, x, y, h) {
  const poly = (...p) => { g.beginPath(); p.forEach(([a, b], i) => (i ? g.lineTo(x + a * h, y + b * h) : g.moveTo(x + a * h, y + b * h))); g.closePath(); g.fill(); };
  poly([0.08, 0], [1.27, 0], [1.12, 0.17], [0.05, 0.17]); poly([0.05, 0.40], [1.02, 0.40], [0.88, 0.57], [0.03, 0.57]); poly([0.02, 0.81], [0.46, 0.81], [0.32, 1], [0, 1]);
}
/** Draws it with its upper left corner at x, y; h = height of the letters. Returns its width: 9 × h. */
export function furrion(g, x, y, h, color) {
  g.save(); g.translate(x, y); g.scale(h, h); g.strokeStyle = g.fillStyle = color; g.lineWidth = 0.17; g.lineCap = 'butt'; g.lineJoin = 'round'; const e = 0.085; fMark(g, 0, 0, 1);
  const line = (f) => { g.beginPath(); f(); g.stroke(); }; let o = 1.42; line(() => { g.moveTo(o + e, 0); g.lineTo(o + e, 0.56); g.quadraticCurveTo(o + e, 1 - e, o + 0.46, 1 - e); g.lineTo(o + 0.80, 1 - e); g.quadraticCurveTo(o + 1.17, 1 - e, o + 1.17, 0.56); g.lineTo(o + 1.17, 0); });
  for (o of [2.92, 4.42]) { line(() => { g.moveTo(o + 0.10, e); g.lineTo(o + 0.92, e); g.quadraticCurveTo(o + 1.17, e, o + 1.17, 0.34); g.quadraticCurveTo(o + 1.17, 0.60, o + 0.92, 0.60); g.lineTo(o + e, 0.60); g.lineTo(o + e, 1); }); line(() => { g.moveTo(o + 0.66, 0.60); g.lineTo(o + 1.20, 1); }); }
  line(() => { g.moveTo(6.02, 0); g.lineTo(6.02, 1); });
  line(() => { g.roundRect(6.36, e, 1.12, 1 - 2 * e, 0.38); });
  line(() => { g.moveTo(7.83, 1); g.lineTo(7.83, 0.10); g.lineTo(8.90, 0.90); g.lineTo(8.90, 0); }); g.restore(); return 9 * h;
}
