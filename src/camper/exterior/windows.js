// Dometic S4-style hinged windows (top-hung, push-out on friction stays) with
// the integrated cassette: flyscreen pulls DOWN from the top rail, flat canvas
// heat-shield shade pulls UP from the bottom rail; when they meet they clip
// together (any split, e.g. half & half). Plus the cab-thru slider.
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { frameGeometry, roundedRectShape, rbox, mergeGeometries } from '../../core/geom.js';
import { addStay } from '../../core/stays.js';
import { Actuator, ease, seg } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { darkGlass } from '../../core/mirrors.js';
import { addCut, onWall, labelPlane } from './util.js';
import { markDynamic } from './merge.js';
import { ringSweep } from './hatch-parts.js';

const WALL_T = CAMPER.wallThickness;
const cream = () => mat('windowFrameCream');

function acrylicMat() {
  // tinted double acrylic — slightly see-through, mirror-like from outside
  return new THREE.MeshPhysicalMaterial({
    name: 'acrylicPane', color: 0x1d2022, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.62,
    clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide,
  });
}
/** Flyscreen (3113, 3114): a square mesh of dark threads, 0.25 mm every 1.4 mm. Its smaller pictures fade into an even veil of the same darkness: no pattern, no dots from afar. One for all windows. */
const MESH = 0.0014; let _mesh = null;
function meshMat() {
  if (_mesh) return _mesh; const n = 64, k = 16, d = new Uint8Array(n * n * 4), th = (i) => { const q = Math.abs((i % k) + 0.5 - k / 2); return Math.max(0, Math.min(1, 1.95 - q)); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = th(x), b = th(y); d.set([255, 255, 255, 255 * (1 - (1 - a) * (1 - b))], (y * n + x) * 4); }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true;
  return (_mesh = new THREE.MeshStandardMaterial({ name: 'flyscreen', color: 0x35322d, map: t, roughness: 0.9, transparent: true, side: THREE.DoubleSide, depthWrite: false }));
}
/** Roller shade (3082; user: flat canvas with a heat shield): plain woven cloth, pale toward the room, aluminium-coated toward the glass. It unrolls from the sill. */
const TILE = 0.064, TUCK = 0.0070;
let weaveTex = null;
function weave() {
  if (weaveTex) return weaveTex;
  // 64 threads each way, over and under; no thread is as thick as the next and each swells and thins on its way, which reads as fine linen streaks from an arm's length (3096, 3100, 2817)
  const N = 256, T = 64, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d'), im = g.createImageData(N, N); let q = 9; const rnd = () => { q = (q * 1664525 + 1013904223) >>> 0; return q / 4294967296; };
  const threads = () => Array.from({ length: T }, () => ({ k: (rnd() ** 2) * (rnd() < 0.5 ? -9 : 9), p: rnd() * 6.283, f: 1 + (rnd() * 2 | 0) })), warp = threads(), weft = threads(), tone = (t, along) => t.k * (0.55 + 0.45 * Math.sin(along / N * 6.283 * t.f + t.p));
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const over = ((x >> 2) + (y >> 2)) & 1, t = over ? (y & 3) : (x & 3), v = 243 - (t === 0 || t === 3 ? 13 : 0) - over * 5 + (over ? 1 : 0.35) * tone(weft[y >> 2], x) + (over ? 0.15 : 0.40) * tone(warp[x >> 2], y), k = (y * N + x) * 4;
    im.data[k] = v; im.data[k + 1] = v - 2; im.data[k + 2] = v - 6; im.data[k + 3] = 255;
  }
  g.putImageData(im, 0, 0); weaveTex = new THREE.CanvasTexture(c); weaveTex.colorSpace = THREE.SRGBColorSpace; weaveTex.wrapS = weaveTex.wrapT = THREE.RepeatWrapping; weaveTex.anisotropy = 8;
  return weaveTex;
}
class RollerShade {
  constructor(width, cabin) {
    this.w = width; this.mesh = new THREE.Group(); this.mesh.name = 'rollerShade';
    const cloth = cabin(new THREE.MeshStandardMaterial({ name: 'shadeCanvas', color: 0xc2bdab, map: weave(), roughness: 0.94 }));
    const shield = new THREE.MeshStandardMaterial({ name: 'shadeHeatShield', color: 0xb4b8bb, roughness: 0.42, metalness: 0.7 });
    this.front = new THREE.Mesh(new THREE.PlaneGeometry(width, 1).rotateY(Math.PI), cloth); this.back = new THREE.Mesh(new THREE.PlaneGeometry(width, 1), shield);
    this.front.position.z = -0.0004; this.back.position.z = 0.0004;
    this.front.userData.noBatch = true;      // its weave moves with the rail: the batch kept that of the rolled-up cloth and stretched 7 mm of it over the whole window, in broad bands (owner, 764)
    for (const m of [this.front, this.back]) { m.castShadow = m.receiveShadow = true; this.mesh.add(m); }
    this.set(0);
  }
  /** h = how far it is pulled up; the weave travels with the rail. Below it goes on behind the trim's edge: where it ended just above, one looked past it in a slit thinner than a pixel, a dashed line */
  set(up) {
    const h = up + TUCK; for (const m of [this.front, this.back]) { m.scale.y = Math.max(0.001, h); m.position.y = h / 2 - TUCK; }
    const uv = this.front.geometry.attributes.uv, p = this.front.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / TILE, p.getY(i) > 0 ? 0 : -h / TILE);
    uv.needsUpdate = true;
  }
}

/** Latch lever (3110, 3112), lying: tip to the right, its hook down, as seen from the room (z toward the viewer), the pivot at the origin; `m` = -1: mirrored. The hook's end is bent back toward the glass. */
function leverGeometry(m) {
  const s = new THREE.Shape(), P = (x, y) => [m * x * 0.01, y * 0.01]; s.moveTo(...P(-0.62, -1.60)); s.lineTo(...P(-0.62, -0.80)); s.quadraticCurveTo(...P(-0.66, -0.45), ...P(-0.88, -0.15)); s.quadraticCurveTo(...P(-1.12, 0.86), ...P(0.10, 1.06)); s.lineTo(...P(3.2, 1.14)); s.quadraticCurveTo(...P(4.6, 1.10), ...P(5.45, 0.98));
  s.quadraticCurveTo(...P(6.24, 0.82), ...P(6.24, 0.30)); s.quadraticCurveTo(...P(6.22, -0.26), ...P(5.35, -0.36)); s.quadraticCurveTo(...P(3.3, -0.44), ...P(1.75, -0.28)); s.quadraticCurveTo(...P(0.72, -0.24), ...P(0.68, -0.95)); s.lineTo(...P(0.68, -1.60)); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.0031, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelOffset: -0.0012, bevelSegments: 2, curveSegments: 6 }).translate(0, 0, 0.0012), end = rbox(0.0130, 0.0125, 0.0042, null, { r: 0.0010 }).geometry.clone().translate(m * 0.0003, -0.0205, -0.0014);
  return mergeGeometries([g, end].map((q) => { q = q.index ? q.toNonIndexed() : q; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; }));
}

/**
 * Build one S4 window. spec: { wall, x:[x0,x1], y:[y0,y1], inner:{x,y}, exit }: x and y the dark pane outside,
 * inner the opening of the cream frame in the cabin, which is smaller and not quite in its middle.
 * Returns the controller.
 */
function buildS4(app, group, id, label, spec) {
  const a = (spec.x[0] + spec.x[1]) / 2;
  const W = spec.x[1] - spec.x[0], H = spec.y[1] - spec.y[0], IN = spec.inner, w = IN.x[1] - IN.x[0], h = IN.y[1] - IN.y[0];      // capitals: outside
  const yc = (spec.y[0] + spec.y[1]) / 2;
  const root = onWall(spec.wall, a, yc, 0);
  root.name = 'window.' + id;
  group.add(root);
  const sideZ = spec.wall === 'right' ? 1 : -1;
  // hole through outer + inner skins
  addCut('win.' + id, [a, yc, sideZ * (CAMPER.halfWidth - WALL_T / 2)], [W / 2 + 0.005, H / 2 + 0.005, 0.07], 0.07, 2);

  // --- exterior surround: smooth white moulded trim 3.8 cm wide, nearly square inside, rounded off all the way down to the wall outside (2824, 5683, 9458): a sharp outer edge drew a dashed line under the window ---
  const flange = new THREE.Mesh(ringSweep(W, H, 0.012, [[0, -0.0120], [0, 0.0062], [0.0014, 0.0086], [0.0045, 0.0100], [0.0290, 0.0090], [0.0335, 0.0070], [0.0365, 0.0036], [0.0380, -0.0030]], 8, 0.8), mat('hatchPlastic')); flange.name = 'windowFlange.' + id; flange.castShadow = true; flange.receiveShadow = true;
  root.add(flange);
  // reveal (hole jamb) so the wall thickness is closed
  const depthIn = Math.abs(root.position.z) - CAMPER.interior.zRight; // outer surface → inner wall face here
  const dark = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.55, side: THREE.DoubleSide });      // seen from the room, too: through the slot beside the blinds
  const greyFrame = new THREE.MeshStandardMaterial({ color: 0x35373a, roughness: 0.6 });      // the grey frame behind the pane's rounded corners (9458, 2824)
  const reveal = new THREE.Mesh(frameGeometry(W + 0.012, H + 0.012, 0.02, 0.019, { r: 0.026, rIn: 0.03 }), greyFrame);
  reveal.position.z = -0.0062; root.add(reveal);
  // the step from the pane's size down to the smaller opening inside: a dark plate behind the sash. The white jamb covers its edge: the slot of 4 mm the blinds run in (3112, 3110) came and went in dashes
  const off = [((IN.x[0] + IN.x[1]) / 2 - a) * sideZ, (IN.y[0] + IN.y[1]) / 2 - yc];
  { const sh = roundedRectShape(W + 0.008, H + 0.008, 0.026), hp = roundedRectShape(w + 0.004, h + 0.004, 0.018, { path: true, cx: off[0], cy: off[1] }); sh.holes.push(hp);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 6), dark); m.name = 'windowStep.' + id; m.position.z = Math.max(0.0130, depthIn - 0.0214) - depthIn; m.receiveShadow = true; root.add(m); }

  // --- sash (top-hung) ---
  const hinge = new THREE.Group();
  hinge.position.set(0, H / 2 - 0.012, 0.004);
  root.add(hinge);
  const sash = new THREE.Group();
  hinge.add(sash);
  const sashW = W - 0.022, sashH = H - 0.024;
  const paneShape = roundedRectShape(sashW, sashH, 0.045);
  const paneGeo = new THREE.ExtrudeGeometry(paneShape, { depth: 0.024, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 2, curveSegments: 10 });
  paneGeo.translate(0, -sashH / 2, -0.012);
  const pane = new THREE.Mesh(paneGeo, acrylicMat());
  pane.renderOrder = 2;
  sash.add(pane);
  // the pane is clear to its edge, only a thin black gasket runs round it (3110, 3112, 5683)
  const border = new THREE.Mesh(frameGeometry(sashW - 0.001, sashH - 0.001, 0.0045, 0.005, { r: 0.045, rIn: 0.0405 }), new THREE.MeshStandardMaterial({ color: 0x101010, roughness: 0.42 }));
  border.position.set(0, -sashH / 2, -0.002);
  border.castShadow = true;
  sash.add(border);
  // hinge rail cover (top)
  const rail = new THREE.Mesh(new THREE.BoxGeometry(W - 0.006, 0.014, 0.022), mat('plasticBlack'));
  rail.position.set(0, H / 2 - 0.006, 0.01);
  root.add(rail);

  // --- interior cassette frame ---
  const inner = new THREE.Group();
  inner.position.set(off[0], off[1], -depthIn);
  inner.quaternion.copy(root.userData.plumb); // the cabin wall is vertical, the shell leans
  root.add(inner);
  // flat cream trim: ~65 mm wide, 10 mm proud, small chamfer, screw caps every ~150 mm
  // (photos 6178, 3110, 3112). The blind cassettes hide inside the wall depth.
  // everything on the room side of the glass: matte silver-grey rails (3113, 3112) and black stays, no bright metal (it broke up into dots),
  // and no direct sun on parts this thin (the shadow map is too coarse for them)
  const cabin = (m, o = {}) => { const c = m.clone(); Object.assign(c, o); c.userData = { ...m.userData, noSun: true, lzPatched: false }; return c; };
  const trimMat = cabin(cream()), railMat = cabin(new THREE.MeshStandardMaterial({ color: 0x92938f, roughness: 0.60, metalness: 0.10 }), { name: 'blindRail' });
  // the trim's opening is the measured one, its border 5.8 cm wide at the sides (3079: 5.8; 3110 and 3112: 5.5 to 6), 5.7 above and below. Over the bed 3 mm less: the open lids of the ledges just touch it (tests/swing)
  const ow = w + (id.startsWith('cabover') ? 0.110 : 0.116), oh = h + 0.114, bv = 0.004, plain = (g) => { const q = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k); return q; };
  const fShape = roundedRectShape(ow - 2 * bv, oh - 2 * bv, 0.018);
  fShape.holes.push(roundedRectShape(w + 2 * bv, h + 2 * bv, 0.016, { path: true }));
  const fGeo = new THREE.ExtrudeGeometry(fShape, { depth: 0.009, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 2, curveSegments: 8 });
  fGeo.translate(0, 0, -0.006);
  // white jamb behind the blinds and the levers' hooks, up to the pane: a little narrower than the trim's opening, its corners rounded by 4 cm (3110, 3112, 3079); before it the wall's thickness, white too
  const jambX = w / 2 - 0.0120, jf = Math.max(0.0122, depthIn - 0.0222), ext = (S, z0, z1) => new THREE.ExtrudeGeometry(S, { depth: z1 - z0, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, z0);
  const jS = roundedRectShape(w + 0.0060, h + 0.0060, 0.012), rS = roundedRectShape(w + 0.0120, h + 0.0120, 0.020); jS.holes.push(roundedRectShape(2 * jambX, h - 0.0300, 0.040, { path: true, cy: 0.0090 })); rS.holes.push(roundedRectShape(w + 0.0006, h + 0.0006, 0.016, { path: true }));
  const jamb = ext(jS, jf, depthIn - 0.0126), wallEdge = ext(rS, 0.0040, jf + 0.0003);      // the two meet: a dark slit between them came and went from pixel to pixel (6178)
  // screw caps, 1.45 cm from the lower edge, 1.7 from the sides: exit window as in 3110 and 3112, the others as in 3079 (the kitchen's window is of the same size). What the valances hide is left out; the kitchen's has none, and its upper row is like the lower (3096)
  const caps = [], cy = 0.0145 - oh / 2, cx = ow / 2 - 0.0170;
  for (const x of spec.exit ? [-0.442, -0.232, -0.026, 0.233, 0.440] : [-0.276, -0.075, 0.075, 0.276]) { caps.push([-x, cy]); if (id === 'kitchen') caps.push([-x, -cy]); }
  for (const y of spec.exit ? [0.078, 0.337] : [0.078, 0.178, 0.378]) for (const s of [-1, 1]) caps.push([s * cx, y - oh / 2]);
  const capG = new THREE.CylinderGeometry(0.0047, 0.0059, 0.0007, 24).rotateX(-Math.PI / 2);      // flat discs with a broad soft edge: domes and sharp edges glint as dots
  const frame = new THREE.Mesh(mergeGeometries([fGeo, jamb, wallEdge, ...caps.map(([x, y]) => capG.clone().translate(x, y, -0.0103))].map(plain)), trimMat);
  frame.name = 'windowInnerFrame.' + id; frame.castShadow = frame.receiveShadow = true; inner.add(frame);
  // slim cassette at the head, inside the opening; at the sill the shade's own rail lies on the trim (3110, 3112)
  // It fills the opening from the trim's edge down to the screen's rail: slits of 3 mm above and below it broke up into dashes (6178)
  const bed = id.startsWith('cabover'), up = bed ? 0.009 : 0;      // over the bed the valance hides cassette and stowed screen: from the pillows one sees the tip of the clip, no rail (3079, 3083, 3088)
  { const g = rbox(w + 0.006, 0.0252, 0.014, trimMat, { r: 0.0035 }); g.position.set(0, h / 2 - 0.0096 + up, 0.0030); g.castShadow = true; inner.add(g); }
  const openH = h - 0.0215 + up, travel = openH - 0.0290; // between the cassette and the sill; the cloth's way: less the two rails, which lie on each other wherever they meet (3113)
  const top = h / 2 - 0.022 + up, bottom = -h / 2 - 0.0005;      // the shade's rail sits on the trim: 2.5 mm above it the gap showed as a row of dark dots (5576)

  // flyscreen (pulls down)
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.006, 1), meshMat());
  scr.position.z = 0.0005;      // screen and shade never lie over each other, so they run in one plane, close behind the trim
  scr.renderOrder = 3;
  inner.add(scr);
  // rails: a long extrusion with a raised rib along its middle, softened edges (3113)
  const railG = (hh, d, rib, len = w - 0.018) => { const s = new THREE.Shape([[0, -hh / 2], [d * 0.72, -hh / 2], [d, -hh / 2 + d * 0.22], [d, -rib], [d + 0.0016, -rib + 0.0012], [d + 0.0016, rib - 0.0012], [d, rib], [d, hh / 2 - d * 0.22], [d * 0.72, hh / 2], [0, hh / 2]].map(([a, b]) => new THREE.Vector2(a, b)));
    const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); return g.rotateY(Math.PI / 2).translate(0, 0, d / 2); };
  const railMesh = (list, name) => { const m = new THREE.Mesh(mergeGeometries(list.map(plain)), railMat); m.castShadow = m.receiveShadow = true; m.name = name; return m; };
  // the clip (3110, 3113, 3114), of the same grey as the rails: on the screen's rail a broad domed tongue that tips out over the seam, on the shade's rail a tray with a lip between two upright wings
  const piece = (bw, bh, bd, x, y, z, rx = 0) => { const q = rbox(bw, bh, bd, null, { r: Math.min(bw, bh, bd) * 0.42 }).geometry.clone(); if (rx) q.rotateX(rx); return q.translate(x, y, z); };
  const dome = (() => { const s = new THREE.Shape(); s.moveTo(-0.0235, -0.0070); s.lineTo(0.0235, -0.0070); s.lineTo(0.0215, 0.0030); s.quadraticCurveTo(0, 0.0160, -0.0215, 0.0030); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.0024, bevelEnabled: true, bevelThickness: 0.0014, bevelSize: 0.0014, bevelOffset: -0.0014, bevelSegments: 2, curveSegments: 12 }).translate(0, 0, -0.0012).rotateX(0.42).translate(0, 0.0010, -0.0095); })();
  const scrRail = railMesh([railG(0.0145, 0.010, 0.0028, w + 0.0008), dome, piece(0.050, 0.0045, 0.0085, 0, -0.0062, -0.0110)], 'screenRail');      // its ends run in the frame's sides
  scrRail.position.z = -0.0005;
  inner.add(scrRail);

  // shade (pulls up)
  const shadeCloth = new RollerShade(w + 0.006, cabin);      // both run in the frame's sides: 2 mm short of them, they left a dark dashed line (3096)
  shadeCloth.mesh.position.set(0, bottom, -0.0010);
  inner.add(shadeCloth.mesh);
  const shRail = railMesh([railG(0.0145, 0.012, 0.0036, w - 0.026), piece(0.092, 0.0065, 0.0045, 0, -0.0010, -0.0080), ...[-0.0440, 0.0440].map((x) => piece(0.0062, 0.0215, 0.0130, x, -0.0015, -0.0115)), piece(0.052, 0.0175, 0.0046, 0, -0.0045, -0.0092), piece(0.041, 0.0070, 0.0030, 0, -0.0010, -0.0118), piece(0.050, 0.0046, 0.0105, 0, -0.0132, -0.0125)], 'shadeRail');
  shRail.position.z = -0.0010;
  { const ends = new THREE.Mesh(mergeGeometries([-1, 1].map((s) => plain(piece(0.0130, 0.0150, 0.0135, s * (w / 2 - 0.0061), 0, -0.0004)))), trimMat); ends.receiveShadow = true; shRail.add(ends); }      // white end pieces, a centimetre long (3110, 3112)
  inner.add(shRail);

  // three latches at every window (3110, 3111, 3112, 1488; black ones in 6178 and 3079): on the glass a black plate with two screws, on it a round post with the lever's dark pin. Shut, the two corner levers stand
  // upright with the hook before the jamb, the middle one lies flat with its tip to the viewer's right; open, each is turned by 90 degrees. The exit's levers are a dull brick red
  const blackIn = cabin(mat('plasticBlack')), latchMat = spec.exit ? cabin(new THREE.MeshStandardMaterial({ color: 0x561b16, roughness: 0.52 }), { name: 'latchRed' }) : blackIn, sill = off[1] - h / 2 - (H / 2 - 0.012), LZ = -0.0272, latches = [], black = [], CORNER = 0.0400;
  const onGlass = (g, x, y, z) => black.push(plain(g).translate(x, y, z));
  for (const k of [-1, 0, 1]) {      // k: 1 the viewer's left corner, 0 the middle, -1 the right one
    const lx = k ? off[0] + k * (w / 2 - CORNER) : off[0] + 0.0220, ly = sill + (k ? 0.0620 : 0.0370), lever = new THREE.Group(), arm = new THREE.Mesh(leverGeometry(k > 0 ? -1 : 1), latchMat), rest = k ? -k * Math.PI / 2 : 0;
    arm.castShadow = arm.receiveShadow = true; lever.add(arm); lever.position.set(lx, ly, LZ); lever.rotation.set(0, Math.PI, rest); sash.add(lever);
    latches.push({ lever, arm, rest, turn: k ? -k : 1 });      // the middle one turns its tip up (owner, 778)
    const [pw, ph] = k ? [0.0200, bed ? 0.0760 : 0.0500] : [0.0500, 0.0200], py = ly + (k ? (bed ? 0.0210 : 0.0060) : 0.0030);
    onGlass(rbox(pw, ph, 0.0045, null, { r: 0.0021 }).geometry.clone(), lx, py, -0.0180); onGlass(new THREE.CylinderGeometry(0.0070, 0.0078, 0.0110, 20).rotateX(-Math.PI / 2), lx, ly, -0.0220); onGlass(new THREE.CylinderGeometry(0.0033, 0.0036, 0.0076, 16).rotateX(-Math.PI / 2), lx, ly, -0.0296);
    for (const q of [-1, 1]) onGlass(new THREE.CylinderGeometry(0.0021, 0.0026, 0.0010, 12).rotateX(-Math.PI / 2), lx + (k ? 0 : q * 0.0165), py + (k ? q * 0.0165 : 0), -0.0206);
  }
  if (spec.exit) { // very heavy capitals that fill the red frame, on a white sticker close under the blind's rail (3113). Drawn as shapes: no phone lacks the font
    const exitLbl = labelPlane(0.112, 0.040, (g, W, H) => {
      const u = W / 11.2, R = (x, y, a, b) => g.fillRect(x * u, y * u, a * u, b * u); g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, W, H); g.fillStyle = '#b2331f';
      R(0.25, 0.25, 10.7, 0.27); R(0.25, 3.48, 10.7, 0.27); R(0.25, 0.25, 0.27, 3.5); R(10.68, 0.25, 0.27, 3.5);
      const y = 0.75, h2 = 2.5; R(1.10, y, 1.02, h2); for (const [q, l] of [[0, 2.46], [0.95, 2.22], [1.86, 2.46]]) R(1.10, y + q, l, q === 0.95 ? 0.60 : 0.64);                         // E
      const X = (a) => { g.beginPath(); a.forEach(([p, q], i) => (i ? g.lineTo((3.84 + p) * u, (y + q) * u) : g.moveTo((3.84 + p) * u, (y + q) * u))); g.closePath(); g.fill(); }; X([[0, 0], [1.16, 0], [2.92, h2], [1.76, h2]]); X([[1.72, 0], [2.86, 0], [1.14, h2], [0, h2]]);      // X
      R(7.03, y, 0.86, h2); R(8.08, y, 2.02, 0.66); R(8.72, y, 0.78, h2);                                                                                                   // I T
    }, { pxPerM: 4000 });
    exitLbl.rotation.y = Math.PI;
    exitLbl.position.set(0.117, -h / 2 - 0.0252, -0.0106);
    inner.add(exitLbl);
  }

  // gas struts, one beside each jamb (3110-3112): a thick clear tube, drawn as dark smooth plastic: with what stands behind and in it, it looks a third as light as the frame (3079, 3083, 3109), hangs on a black elbow high on the jamb; a black collar at its lower
  // end; the pale thin rod ends at the corner latch's plate. Tube and rod keep their lengths, the rod slides (tests/stays.test.mjs). One instanced draw per part
  const maxAng = spec.exit ? 0.95 : 0.62;
  const stayMat = cabin(new THREE.MeshStandardMaterial({ color: 0x3f3d3a, roughness: 0.34 }), { name: 'windowStay' }), V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), AX = V(1, 0, 0), ONE = V(1, 1, 1), dir = V(0, 0, 0), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), inn = 0.0380;      // inn: how far the struts stand inside the trim's opening
  // over the bed they are read in 3079 and 3089: elbow at y 2.920, tube 12 mm thick and 17.2 cm long, down to the black corner latch: shut, no rod shows
  const ROSE = 0.0078, zs = -0.0225, lowY = sill + 0.0620 + (bed ? 0.0500 : 0.0270), stays = [-1, 1].map((s) => { const x = off[0] + s * (w / 2 - inn); return { s, a: V(x, off[1] + (bed ? 0.1150 : h * 0.36), zs), b: V(0, 0, 0), q: V(x, lowY, -0.0232) }; });      // zs: between the pane and the pulled-up shade
  // the wall leans, the shade hangs upright: high up on a tall window the two come so close that the elbows stood out through the cloth (owner). There they move toward the pane, as far as it takes
  for (const s of stays) { const free = s.a.clone().sub(inner.position).applyQuaternion(inner.quaternion.clone().invert()).z - ROSE + 0.0014; s.a.z += Math.min(0.0022, Math.max(0, 0.0006 - free)); }
  const span = (s, ang) => dir.copy(s.b.copy(s.q).applyAxisAngle(AX, -ang).add(hinge.position)).sub(s.a).length();
  let short = 9, long = 0; for (let i = 0; i <= 12; i++) { const L = span(stays[0], maxAng * i / 12); short = Math.min(short, L); long = Math.max(long, L); }
  const tubeL = bed ? 0.1720 : Math.min(0.2, short * 0.55), thick = bed ? 0.0060 : 0.0070, rodL = long - tubeL + 0.012;
  const cyl = (r, y0, y1, n) => new THREE.CylinderGeometry(r, r, y1 - y0, n).translate(0, (y0 + y1) / 2, 0);
  const strutBody = new THREE.InstancedMesh(cyl(thick, 0, tubeL, 18), stayMat, 2), strutRod = new THREE.InstancedMesh(cyl(0.0030, -rodL, 0, 12), stayMat, 2), strutRing = new THREE.InstancedMesh(cyl(thick + 0.0004, tubeL - 0.0070, tubeL + 0.0004, 18), blackIn, 2);
  for (const im of [strutBody, strutRod, strutRing]) { im.castShadow = true; im.frustumCulled = false; root.add(im); }
  { // the elbows on the jamb, and a lug on each corner latch's plate that the rod ends in
    const up = []; for (const s of stays) { const foot = off[0] + s.s * jambX, len = Math.abs(foot - s.a.x) + 0.0080, tube = new THREE.CylinderGeometry(0.0070, 0.0070, len, 18).rotateZ(Math.PI / 2).translate(foot - s.s * len / 2, s.a.y, s.a.z), rose = new THREE.CylinderGeometry(ROSE, ROSE, 0.0040, 20).rotateZ(Math.PI / 2).translate(foot - s.s * 0.0020, s.a.y, s.a.z); up.push(plain(tube), plain(rose)); onGlass(rbox(0.0110, 0.0100, 0.0100, null, { r: 0.0020 }).geometry.clone(), s.q.x, s.q.y - 0.0020, -0.0205); }
    const p = new THREE.Mesh(mergeGeometries(up), blackIn), q = new THREE.Mesh(mergeGeometries(black), blackIn); p.name = 'windowStayBlocks'; q.name = 'windowLatchPlates'; p.castShadow = q.castShadow = q.receiveShadow = true; root.add(p); sash.add(q); }

  // --- actuators ---
  const state = { screen: 0, shade: 0 };
  const sashAct = new Actuator({
    duration: 2.2, ease: ease.linear,
    apply: (t) => {
      const latchT = seg(t, 0, 0.12), swing = ease.inOut(seg(t, 0.12, 1));
      for (const L of latches) L.lever.rotation.z = L.rest + L.turn * latchT * Math.PI / 2;
      hinge.rotation.x = -swing * maxAng;
      stays.forEach((s, i) => { const L = span(s, swing * maxAng); _q.setFromUnitVectors(UP, dir.divideScalar(L)); strutBody.setMatrixAt(i, _m.compose(s.a, _q, ONE)); strutRing.setMatrixAt(i, _m); strutRod.setMatrixAt(i, _m.compose(s.b, _q, ONE)); });
      strutBody.instanceMatrix.needsUpdate = strutRing.instanceMatrix.needsUpdate = strutRod.instanceMatrix.needsUpdate = true;
    },
  });
  stays.forEach((s, i) => addStay({ name: `${id} ${s.s < 0 ? 'left' : 'right'}`, act: sashAct, space: root, a: s.a, b: s.b, foot: [off[0] + s.s * jambX, s.a.y, s.a.z], move: hinge, tip: [s.q.x, s.q.y, -0.016], tube: strutBody, rod: strutRod, i, radius: 0.0032, own: [mat('plasticBlack').name, 'windowStay'] }));
  markDynamic(hinge, scr, scrRail, shadeCloth.mesh, shRail, latches.map((L) => L.lever), strutBody, strutRod, strutRing);
  const applyBlinds = () => {
    const sb = top - state.screen * travel; // screen bottom edge
    scr.scale.y = Math.max(0.001, top - sb);
    scr.position.y = (top + sb) / 2; { const uv = scr.geometry.attributes.uv, p = scr.geometry.attributes.position, k = 1 / (4 * MESH); for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) * k, p.getY(i) > 0 ? (top - sb) * k : 0); uv.needsUpdate = true; }      // the mesh hangs from its rail
    scr.visible = state.screen > 0.002;
    scrRail.position.y = sb - 0.00725;
    const ph = state.shade * travel;
    shadeCloth.set(ph);
    shadeCloth.mesh.visible = state.shade > 0.012;
    shRail.position.y = bottom + ph + 0.00725;
  };
  (app.daylight ||= {})['win.' + id] = () => (1 - 0.94 * state.shade) * (1 - 0.2 * state.screen);
  const screenAct = new Actuator({ duration: 1.4, ease: ease.inOut, apply: (t) => { state.screen = t; applyBlinds(); } });
  const shadeAct = new Actuator({ duration: 1.6, ease: ease.inOut, apply: (t) => { state.shade = t; applyBlinds(); } });
  const setScreen = (t) => { screenAct.set(t); if (shadeAct.target + t > 1) shadeAct.set(1 - t); };
  const setShade = (t) => { shadeAct.set(t); if (screenAct.target + t > 1) screenAct.set(1 - t); };
  applyBlinds();

  const ctl = {
    id, label, sashAct, screenAct, shadeAct,
    toggleSash() { playSfx('latch', root, { zone: 'any' }); sashAct.toggle(); },
    screen(t) { playSfx('drawer', inner, { zone: 'camper', volume: 0.4 }); setScreen(t); },
    shade(t) { playSfx('drawer', inner, { zone: 'camper', volume: 0.4 }); setShade(t); },
    halfHalf() { playSfx('drawer', inner, { zone: 'camper', volume: 0.4 }); screenAct.set(0.5); shadeAct.set(0.5); },
  };
  const blindState = () => {
    const s = screenAct.target, b = shadeAct.target;
    if (s > 0.95) return 'screen';
    if (b > 0.95) return 'shade';
    if (s > 0.05 && b > 0.05) return `${Math.round(b * 100)}% shade / ${Math.round(s * 100)}% screen`;
    if (s > 0.05) return `screen ${Math.round(s * 100)}%`;
    if (b > 0.05) return `shade ${Math.round(b * 100)}%`;
    return 'open';
  };
  registerInteractable([pane, border, ...latches.map((l) => l.arm)], {
    id: 'window.' + id, label: `${label} window`, group: 'Windows',
    action: () => ctl.toggleSash(),
    state: () => `${sashAct.target > 0.5 ? 'Open' : 'Closed'} · ${blindState()}`,
    verb: () => (sashAct.target > 0.5 ? 'Close & latch' : 'Unlatch & push open'),
    extra: [
      { label: 'Screen', action: () => ctl.screen(screenAct.target > 0.5 ? 0 : 1) },
      { label: 'Shade', action: () => ctl.shade(shadeAct.target > 0.5 ? 0 : 1) },
      { label: '½ + ½', action: () => ctl.halfHalf() },
    ],
  });
  registerInteractable([scr, scrRail], {
    id: `window.${id}.screen`, label: `${label} flyscreen`, group: 'Windows',
    action: () => ctl.screen(screenAct.target > 0.5 ? 0 : 1),
    state: () => `${Math.round(screenAct.target * 100)}% down`,
    verb: () => (screenAct.target > 0.5 ? 'Roll screen up' : 'Pull screen down'),
    extra: [{ label: 'Half', action: () => ctl.screen(0.5) }],
  });
  registerInteractable([shadeCloth.front, shadeCloth.back, shRail, ...shRail.children], {
    id: `window.${id}.shade`, label: `${label} heat-shield shade`, group: 'Windows',
    action: () => ctl.shade(shadeAct.target > 0.5 ? 0 : 1),
    state: () => `${Math.round(shadeAct.target * 100)}% up`,
    verb: () => (shadeAct.target > 0.5 ? 'Lower shade' : 'Raise shade'),
    extra: [{ label: 'Half', action: () => ctl.shade(0.5) }],
  });
  return ctl;
}

/** Front window of the lower box, facing the cab's back glass: a plain fixed pane in a black rubber frame
 *  (3105, 3107, 8450). There is NO pass-through and no boot between camper and cab (user, 2026-12-22). */
function buildCabThru(app, group) {
  const s = OPENINGS.windows.cabThru;
  const w = s.z[1] - s.z[0], h = s.y[1] - s.y[0];
  const zc = (s.z[0] + s.z[1]) / 2, yc = (s.y[0] + s.y[1]) / 2;
  const root = onWall('front', zc, yc, 0);
  root.name = 'cabThru';
  group.add(root);
  addCut('win.cabThru', [CAMPER.frontWallX - WALL_T / 2, yc, zc], [0.07, h / 2 + 0.003, w / 2 + 0.003], 0.05, 0);      // its corners no rounder than the frame's: the white wall looked out in them as a bright sickle
  const rubber = new THREE.MeshStandardMaterial({ color: 0x121212, roughness: 0.85 });
  // outer flange; the frame in the room is built with the step (interior/bed/cabwindow.js)
  const fo = new THREE.Mesh(frameGeometry(w + 0.08, h + 0.08, 0.05, 0.02, { r: 0.08, rIn: 0.05 }), rubber);
  fo.position.z = 0.008; root.add(fo);
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(roundedRectShape(w + 0.03, h + 0.03, 0.055), 10), new THREE.MeshPhysicalMaterial({ name: 'frontWindowGlass', color: 0x20262a, roughness: 0.03, transparent: true, opacity: 0.38, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.3, depthWrite: false, side: THREE.DoubleSide }));
  pane.position.z = -0.004; pane.renderOrder = 2; pane.name = 'frontWindowPane'; root.add(pane);
  const reveal = new THREE.Mesh(frameGeometry(w + 0.01, h + 0.01, 0.0054, WALL_T + 0.02, { r: 0.06, rIn: 0.0556 }), rubber);
  reveal.position.z = -WALL_T / 2; root.add(reveal);
  // from the room the pane is a dark mirror: behind it is only the dark gap to the truck's cab, before it the step's floor and the curtains (3105, 3107). The same glass as the fridge's doors, drawn only from close by
  if (!app.lite) { const glass = darkGlass(app, w + 0.004, h + 0.004, { maxDist: 1.7 }); glass.rotation.y = Math.PI; glass.position.z = -0.0090; glass.userData.noCast = true; markDynamic(glass); root.add(glass); }
  return {};
}

export function buildWindows(app, group) {
  const W = OPENINGS.windows;
  const out = {
    kitchen: buildS4(app, group, 'kitchen', 'Kitchen', W.kitchen),
    dinetteExit: buildS4(app, group, 'dinetteExit', 'Dinette (emergency exit)', W.dinetteExit),
    caboverRight: buildS4(app, group, 'caboverRight', 'Cabover passenger', W.caboverRight),
    caboverLeft: buildS4(app, group, 'caboverLeft', 'Cabover driver', W.caboverLeft),
    cabThru: buildCabThru(app, group),
  };
  return out;
}
