// Porch lamp, one product in two places: beside the entry door (5813, 5911, 5597) and under the passenger side's rear
// speaker (1370, 9458). A black wedge that stands out further at the top than at the bottom, so its lens looks down; a clear
// ribbed lens bowed at both ends; behind it, right of the middle, a white lamp board. Origin on the wall, +z out.
//   measured: 148 x 89 mm at the wall, 135 x 82 mm in front, 40 mm deep at the top and 18 at the bottom (1370), 11 ribs,
//   the pale bead round the base, the little catch in the middle of the underside.
//   inferred: what the lamp board looks like up close; no screws show in any photo (they are under the lens).
import * as THREE from 'three';
import { createLight } from '../../core/lights.js';
import { moulded, rrect } from '../../core/moulded.js';
import { markDynamic } from './merge.js';

const W = 0.148, H = 0.089, TX = 0.912, TY = 0.92, MID = 0.029, TILT = 0.275, RIBS = 11, OPEN = 0.0016, LAMP = [0.0125, -0.0070, 0.042, 0.042];   // lamp board: x, y, w, h
const front = (y) => MID + y * TILT;                                                                                            // depth of the rim at height y
/** p = [x, y] at the wall, f = 0 wall … 1 rim. */
const wedge = (x, y, f) => { const Y = y * (1 - (1 - TY) * f); return [x * (1 - (1 - TX) * f), Y, f * front(Y)]; };

let kit = null;
function parts() {
  if (kit) return kit;
  const cv = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
  const tex = (c, srgb) => { const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t; };
  const PW = 512, PH = 352, [ca, a] = cv(PW, PH), [cn, n] = cv(PW, PH), [ce, e] = cv(PW, PH), p = PH / RIBS;
  let s = 11; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  // ribs: each is a half-round bar of clear plastic. Its upper side gathers the sky, its foot shows as a dark line, in between you look through
  const A = a.createImageData(PW, PH), N = n.createImageData(PW, PH), g1 = Array.from({ length: RIBS }, () => [0.8 + rnd() * 0.4, rnd() * 6.3, rnd() * 6.3]);
  for (let y = 0; y < PH; y++) {
    const k = Math.floor(y / p), v = (y / p - k) * 2 - 1, [amp, f1, f2] = g1[k], sky = Math.exp(-(((v + 0.38) / 0.30) ** 2)), low = Math.exp(-(((v - 0.52) / 0.16) ** 2)) * 0.45, foot = Math.exp(-(((Math.abs(v) - 1) / 0.24) ** 2));
    for (let x = 0; x < PW; x++) {
      const i = (y * PW + x) * 4, u = x / PW, w = amp * (0.90 + 0.20 * Math.sin(u * 11 + f1) + 0.14 * Math.sin(u * 27 + f2)) * (1 + 0.35 * Math.exp(-(((Math.abs(u - 0.5) - 0.36) / 0.05) ** 2))), hi = Math.min(1, (sky + low) * w), al = Math.min(0.96, 0.30 + hi * 0.54 + foot * 0.62), c = 255 * (0.10 + hi * 0.86) / (0.20 + hi + foot * 0.9) + 14;
      A.data[i] = c * 0.985; A.data[i + 1] = c; A.data[i + 2] = Math.min(255, c * 1.015); A.data[i + 3] = al * 255;
      const ny = -v * 0.62; N.data[i] = 128; N.data[i + 1] = 128 + ny * 127; N.data[i + 2] = 128 + Math.sqrt(1 - ny * ny) * 127; N.data[i + 3] = 255;
    }
  }
  a.putImageData(A, 0, 0); n.putImageData(N, 0, 0);
  // lit: the ribs smear the lamp sideways, brightest over the board, falling off toward the ends
  const lx = PW * (0.5 + LAMP[0] / (W * TX * 0.9)), ly = PH * (0.5 - LAMP[1] / (H * TY * 0.83)), E = e.createImageData(PW, PH);
  for (let y = 0; y < PH; y++) for (let x = 0; x < PW; x++) {
    const v = (y / p) % 1 * 2 - 1, dx = (x - lx) / PW, dy = (y - ly) / PH, core = Math.exp(-((dx / 0.16) ** 4) - (dy / 0.34) ** 4), wide = Math.exp(-((dx / 0.42) ** 2) - (dy / 0.6) ** 2), rib = 0.38 + 0.62 * Math.cos(v * 1.35) ** 2, i = (y * PW + x) * 4, k = Math.min(1, (0.12 + 0.36 * wide + 0.62 * core) * rib);
    E.data[i] = 255 * k; E.data[i + 1] = 255 * k * (0.965 + 0.03 * core); E.data[i + 2] = 255 * k * (0.90 + 0.09 * core); E.data[i + 3] = 255;
  }
  e.putImageData(E, 0, 0);
  // lamp board: white, two rows of LEDs, already softened the way the ribs show it
  const [cb, b] = cv(160, 136), [cg, g] = cv(160, 136); b.fillStyle = '#aab3ba'; b.fillRect(0, 0, 160, 136); g.fillStyle = '#5a5a5a'; g.fillRect(0, 0, 160, 136); b.filter = g.filter = 'blur(5px)';
  b.fillStyle = '#e4e9ee'; b.fillRect(26, 8, 126, 120); for (let j = 0; j < 2; j++) for (let i = 0; i < 3; i++) { const x = 44 + i * 42, y = 40 + j * 56; b.fillStyle = '#ddd8b4'; b.fillRect(x - 13, y - 11, 26, 22); g.fillStyle = '#ffffff'; g.fillRect(x - 17, y - 15, 34, 30); }

  const housing = moulded(rrect(W, H, 0.0105, { n: 7 }), [[0, 0], [0.55, 0], [0.93, 0], [0.975, 0.0005], [1, 0.0018]], [1, 1], { hole: rrect(0.1345, 0.0745, 0.0055, { cy: OPEN, n: 4 }), well: [[0.975, 0.0004], [0.30, 0.0030]], floor: true, crease: 0.5, warp: wedge });
  const lens = new THREE.PlaneGeometry(2, 2, 48, 10), P = lens.attributes.position, hw = 0.1342 / 2, hh = 0.0742 / 2;
  for (let i = 0; i < P.count; i++) {
    const u = Math.sign(P.getX(i)) * Math.abs(P.getX(i)) ** 0.75, v = P.getY(i), q = wedge(u * hw, OPEN + v * hh, 1), t = Math.max(0, (Math.abs(u) - 0.62) / 0.38), swell = (1 - t * t * (1.6 - 0.6 * t)) * (1 - 0.8 * Math.abs(v) ** 14);   // flat in the middle, falling back over the outer fifth at each end (5911)
    P.setXYZ(i, q[0], q[1], q[2] - 0.0024 + 0.0098 * swell); lens.attributes.uv.setXY(i, (u + 1) / 2, (v + 1) / 2);
  }
  lens.computeVertexNormals();
  const bead = moulded(rrect(W + 0.0070, H + 0.0068, 0.013, { cy: 0.0020, n: 7 }), [[0, 0], [0.0016, 0.0004], [0.0028, 0.0016], [0.0032, 0.0030]], [1, 1], { crease: 1 });
  const catchG = moulded(rrect(0.0115, 0.0085, 0.0016, { n: 3 }), [[0, 0], [0.0022, 0.0004], [0.0028, 0.0012]], [1, 1]).rotateX(Math.PI / 2 - 0.12).translate(0, -H / 2 * TY + 0.0004, 0.0128);
  kit = { housing, lens, bead, catchG, map: tex(ca, true), normal: tex(cn), glow: tex(ce, true), board: tex(cb, true), leds: tex(cg, true), black: new THREE.MeshStandardMaterial({ color: 0x1a1b1c, roughness: 0.48 }), seal: new THREE.MeshStandardMaterial({ color: 0xcfccc2, roughness: 0.55 }) };
  return kit;
}

/** Put a porch lamp on `w` (an onWall frame) and register it as fixture `id`. */
export function porchLight(w, { id, label, target }) {
  const k = parts(), m = (g, mt, cast = true) => { const o = new THREE.Mesh(g, mt); o.castShadow = cast; o.receiveShadow = true; w.add(o); return o; };
  m(k.bead, k.seal, false); const housing = m(k.housing, k.black); m(k.catchG, k.black, false);
  const boardM = markDynamic(new THREE.MeshStandardMaterial({ map: k.board, roughness: 0.5, emissive: 0xfff0d6, emissiveMap: k.leds, emissiveIntensity: 0 }));
  const board = m(new THREE.PlaneGeometry(LAMP[2], LAMP[3]), boardM, false); board.position.set(LAMP[0], LAMP[1], front(LAMP[1]) * 0.30 + 0.0035); board.rotation.x = -Math.atan(TILT) * 0.35;
  // clear plastic: see-through between the ribs, its shine from the sky; keeps its own material so that it stays clear when the lamp is off
  const lens = m(k.lens, new THREE.MeshPhysicalMaterial({ map: k.map, transparent: true, depthWrite: false, normalMap: k.normal, roughness: 0.12, envMapIntensity: 1.2, emissive: 0xfff0d6, emissiveMap: k.glow, emissiveIntensity: 0 }), false); lens.renderOrder = 2;
  const own = lens.material, fx = createLight({ id, label, group: 'Lights', parent: w, position: [0, -0.03, 0.06], kind: 'spot', color: 0xfff0d6, intensity: 8, distance: 10, angle: 1.0, penumbra: 0.7, target, lenses: [lens], clickTargets: [lens, housing], lensGlow: 4 });
  lens.material = fx.lensMat = own; markDynamic(own, lens);
  const set = fx.set.bind(fx); fx.set = (v) => { set(v); boardM.emissiveIntensity = own.emissiveIntensity * 1.5; return fx; };
  fx.set(fx.on); return fx;
}
