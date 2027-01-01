// One tyre's grip: how hard it pushes along and across the road for how it slips (Pacejka's magic formula, both directions shared out by the slip's direction), and how long it takes to build that up. No page, no three.
//   grip(out, slip, slant, load, mu)      out[0] forward, out[1] sideways, in newtons. slip and slant are the built-up ones (`follow` below), so a standing tyre holds the truck like a spring
import { TYRE as T } from './spec.js';

const C = 1.52, tan1 = Math.tan(Math.PI / (2 * C));                                    // so that the curve's top lies at 1
/** share of the full grip at `r` = slip over the slip with the most grip; past the top it falls to `slide` */
export const curve = (r) => (r <= 1 ? Math.sin(C * Math.atan(tan1 * r)) : 1 - (1 - T.slide) * Math.min(1, (r - 1) / 4) * (2 - Math.min(1, (r - 1) / 4)));

export function grip(out, slip, slant, load, mu) {
  if (load <= 0) { out[0] = out[1] = 0; return 0; }
  const a = slip / T.peakX, b = slant / T.peakY, r = Math.hypot(a, b); if (r < 1e-9) { out[0] = out[1] = 0; return 0; }
  const hold = curve(r) * mu * load * Math.max(0.55, 1 - T.fade * (load / T.rated - 1)); out[0] = a / r * hold * T.gripX; out[1] = b / r * hold * T.gripY; return r;
}

/** The slip builds up over the first third to half a metre of rolling (the carcass gives way first). `v`: speed of rolling, `slide`: how fast the tread is dragged; returns the new built-up slip. */
export const follow = (s, v, slide, length, h) => { const k = Math.abs(v) / length; return (s - h * slide / length) / (1 + h * k); };
