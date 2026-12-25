// Dometic S4-style hinged windows (top-hung, push-out on friction stays) with
// the integrated cassette: flyscreen pulls DOWN from the top rail, flat canvas
// heat-shield shade pulls UP from the bottom rail; when they meet they clip
// together (any split, e.g. half & half). Plus the cab-thru slider.
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { frameGeometry, roundedRectShape, cylinderBetween, rbox, mergeGeometries } from '../../core/geom.js';
import { RoundedBoxGeometry } from '../../core/geomfast.js';
import { addStay } from '../../core/stays.js';
import { Actuator, ease, seg } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { addCut, onWall, labelPlane } from './util.js';
import { markDynamic } from './merge.js';

const WALL_T = CAMPER.wallThickness;
const cream = () => mat('windowFrameCream');

function acrylicMat() {
  // tinted double acrylic — slightly see-through, mirror-like from outside
  return new THREE.MeshPhysicalMaterial({
    name: 'acrylicPane', color: 0x1d2022, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.62,
    clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide,
  });
}
const meshMat = () => new THREE.MeshStandardMaterial({ color: 0xd9cfb6, roughness: 0.9, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
/** Roller shade (3082; user: flat canvas with a heat shield): plain woven cloth, pale toward the room, aluminium-coated toward the glass. It unrolls from the sill. */
const TILE = 0.032;
let weaveTex = null;
function weave() {
  if (weaveTex) return weaveTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), im = g.createImageData(128, 128);
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { // 32 threads each way, over and under
    const over = ((x >> 2) + (y >> 2)) & 1, t = over ? (y & 3) : (x & 3), v = 243 - (t === 0 || t === 3 ? 13 : 0) - over * 5, k = (y * 128 + x) * 4;
    im.data[k] = v; im.data[k + 1] = v - 2; im.data[k + 2] = v - 6; im.data[k + 3] = 255;
  }
  g.putImageData(im, 0, 0); weaveTex = new THREE.CanvasTexture(c); weaveTex.colorSpace = THREE.SRGBColorSpace; weaveTex.wrapS = weaveTex.wrapT = THREE.RepeatWrapping; weaveTex.anisotropy = 8;
  return weaveTex;
}
class RollerShade {
  constructor(width, cabin) {
    this.w = width; this.mesh = new THREE.Group(); this.mesh.name = 'rollerShade';
    const cloth = cabin(new THREE.MeshStandardMaterial({ name: 'shadeCanvas', color: 0xded9cd, map: weave(), roughness: 0.94 }));
    const shield = new THREE.MeshStandardMaterial({ name: 'shadeHeatShield', color: 0xb4b8bb, roughness: 0.42, metalness: 0.7 });
    this.front = new THREE.Mesh(new THREE.PlaneGeometry(width, 1).rotateY(Math.PI), cloth); this.back = new THREE.Mesh(new THREE.PlaneGeometry(width, 1), shield);
    this.front.position.z = -0.0004; this.back.position.z = 0.0004;
    for (const m of [this.front, this.back]) { m.castShadow = m.receiveShadow = true; this.mesh.add(m); }
    this.set(0);
  }
  /** h = how far it is pulled up; the weave travels with the rail */
  set(h) {
    for (const m of [this.front, this.back]) { m.scale.y = Math.max(0.001, h); m.position.y = h / 2; }
    const uv = this.front.geometry.attributes.uv, p = this.front.geometry.attributes.position;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / TILE, p.getY(i) > 0 ? 0 : -h / TILE);
    uv.needsUpdate = true;
  }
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

  const gel = mat('gelcoat');
  // --- exterior surround: smooth white molded flange, opening nearly square-cornered (photos 2824, 5683) ---
  const flange = new THREE.Mesh(frameGeometry(W + 0.07, H + 0.07, 0.035, 0.018, { r: 0.045, rIn: 0.02 }), mat('hatchPlastic'));
  flange.position.z = 0.006; flange.name = 'windowFlange.' + id; flange.castShadow = true; flange.receiveShadow = true;
  root.add(flange);
  // reveal (hole jamb) so the wall thickness is closed
  const depthIn = Math.abs(root.position.z) - CAMPER.interior.zRight; // outer surface → inner wall face here
  const dark = new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.55 });
  const reveal = new THREE.Mesh(frameGeometry(W + 0.012, H + 0.012, 0.02, 0.019, { r: 0.026, rIn: 0.03 }), dark);
  reveal.position.z = -0.0062; root.add(reveal);
  // the step from the pane's size down to the smaller opening inside: a dark plate behind the sash
  const off = [((IN.x[0] + IN.x[1]) / 2 - a) * sideZ, (IN.y[0] + IN.y[1]) / 2 - yc];
  { const sh = roundedRectShape(W + 0.008, H + 0.008, 0.026), hp = roundedRectShape(w + 0.002, h + 0.002, 0.018, { path: true, cx: off[0], cy: off[1] }); sh.holes.push(hp);
    const m = new THREE.Mesh(new THREE.ShapeGeometry(sh, 6), dark); m.name = 'windowStep.' + id; m.position.z = -0.0245; m.receiveShadow = true; root.add(m); }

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
  const border = new THREE.Mesh(frameGeometry(sashW - 0.002, sashH - 0.002, 0.02, 0.022, { r: 0.045, rIn: 0.03 }), new THREE.MeshStandardMaterial({ color: 0x101010, roughness: 0.42 }));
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
  const trimMat = cabin(cream()), railMat = cabin(new THREE.MeshStandardMaterial({ color: 0x9da1a5, roughness: 0.60, metalness: 0.10 }), { name: 'blindRail' }), gripMat = cabin(new THREE.MeshStandardMaterial({ color: 0x8d9398, roughness: 0.62 }), { name: 'blindGrip' });
  const cab = id.startsWith('cabover'), ow = w + (cab ? 0.110 : 0.128), oh = h + 0.114, bv = 0.004;      // border 6.4 cm at the sides, 5.5 over the bed (3077, 3079)
  const fShape = roundedRectShape(ow - 2 * bv, oh - 2 * bv, 0.026);
  fShape.holes.push(roundedRectShape(w - 0.016 + 2 * bv, h - 0.016 + 2 * bv, 0.016, { path: true }));
  const fGeo = new THREE.ExtrudeGeometry(fShape, { depth: 0.009, bevelEnabled: true, bevelThickness: bv, bevelSize: bv, bevelSegments: 2, curveSegments: 8 });
  fGeo.translate(0, 0, -0.006);
  const frame = new THREE.Mesh(fGeo, trimMat);
  frame.name = 'windowInnerFrame.' + id; frame.castShadow = frame.receiveShadow = true; inner.add(frame);
  const liner = new THREE.Mesh(frameGeometry(w + 0.004, h + 0.004, 0.008, depthIn - 0.02, { r: 0.022, rIn: 0.02 }), trimMat);
  liner.position.z = (depthIn - 0.02) / 2 + 0.002; inner.add(liner);
  const caps = []; // screw caps along the middle of the trim
  { const cx = (ow + w) / 4 + 0.002, cy = (oh + h) / 4 + 0.002, nx = Math.max(2, Math.round((2 * cx) / 0.15)), ny = Math.max(2, Math.round((2 * cy) / 0.15));
    for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) caps.push([-cx + (2 * cx * i) / nx, s * cy]);
    for (let i = 1; i < ny; i++) for (const s of [-1, 1]) caps.push([s * cx, -cy + (2 * cy * i) / ny]); }
  const capG = new THREE.CylinderGeometry(0.0042, 0.0046, 0.0012, 14); capG.rotateX(-Math.PI / 2); // flat: domes glint as dots
  if (!cab) for (const [cx, cy] of caps) { const c = new THREE.Mesh(capG, trimMat); c.position.set(cx, cy, -0.0098); inner.add(c); }
  else { // over the bed: 12 mm caps with a pressed ring, where 3079 shows them: four below, three up either side; the frame's upper edge is behind the valance. Same plastic, only its shape draws the ring (user)
    const ring = new THREE.LatheGeometry([[0.0076, 0], [0.0068, 0.0009], [0.0061, 0.0009], [0.0055, 0.0001], [0.0049, 0.0006], [0, 0.0008]].map(([r, y]) => new THREE.Vector2(r, y)), 18).rotateX(-Math.PI / 2).toNonIndexed(), at = [...[-0.269, -0.075, 0.072, 0.267].map((x) => [-sideZ * x, -oh / 2 + 0.020]), ...[0.082, 0.178, 0.372].flatMap((y) => [-1, 1].map((s2) => [s2 * (ow / 2 - 0.019), -oh / 2 + y]))];
    const m = new THREE.Mesh(mergeGeometries(at.map(([x, y]) => ring.clone().translate(x, y, -0.0100))), trimMat); m.name = 'windowCaps.' + id; m.receiveShadow = true; inner.add(m); }
  // slim cassettes at head and sill, inside the opening
  const bar = (yy, hh, m) => { const g = rbox(w - 0.012, hh, 0.02, m, { r: 0.0035 }); g.position.set(0, yy, 0.01); g.castShadow = true; inner.add(g); return g; };
  bar(h / 2 - 0.011, 0.016, trimMat);
  bar(-h / 2 + 0.011, 0.016, railMat);
  const openH = h - 0.042; // travel between the cassettes
  const top = h / 2 - 0.022, bottom = -h / 2 + 0.022;

  // flyscreen (pulls down)
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.01, 1), meshMat());
  scr.position.z = 0.014;
  scr.renderOrder = 3;
  inner.add(scr);
  // rails: a long extrusion with a raised rib along its middle, softened edges (3113)
  const railG = (hh, d, rib, len = w - 0.018) => { const s = new THREE.Shape([[0, -hh / 2], [d * 0.72, -hh / 2], [d, -hh / 2 + d * 0.22], [d, -rib], [d + 0.0016, -rib + 0.0012], [d + 0.0016, rib - 0.0012], [d, rib], [d, hh / 2 - d * 0.22], [d * 0.72, hh / 2], [0, hh / 2]].map(([a, b]) => new THREE.Vector2(a, b)));
    const g = new THREE.ExtrudeGeometry(s, { depth: len, bevelEnabled: false }); g.translate(0, 0, -len / 2); return g.rotateY(Math.PI / 2).translate(0, 0, d / 2); };
  const railMesh = (g) => { const m = new THREE.Mesh(g, railMat); m.castShadow = m.receiveShadow = true; return m; };
  const scrRail = railMesh(railG(0.0145, 0.010, 0.0028, w - 0.0118));      // its ends run in the frame's sides
  scrRail.position.z = 0.0145;
  inner.add(scrRail);
  // the clip (3113, 3114): on the screen's rail a broad tongue that tips out over the seam, on the shade's rail a tray between two upright wings
  const put = (g, to, x, y, z, rx = 0) => { g.position.set(x, y, z); g.rotation.x = rx; g.castShadow = true; to.add(g); return g; };
  put(rbox(0.050, 0.0170, 0.0060, gripMat, { r: 0.0028 }), scrRail, 0, 0.0005, -0.0090, 0.42); put(rbox(0.053, 0.0050, 0.0075, gripMat, { r: 0.0022 }), scrRail, 0, -0.0068, -0.0130);

  // shade (pulls up)
  const shadeCloth = new RollerShade(w - 0.0075, cabin);
  shadeCloth.mesh.position.set(0, bottom, 0.0025);
  inner.add(shadeCloth.mesh);
  const shRail = railMesh(railG(0.0145, 0.012, 0.0036));
  shRail.position.z = 0.0025;
  inner.add(shRail);
  put(rbox(0.080, 0.0065, 0.0050, gripMat, { r: 0.0015 }), shRail, 0, 0.0005, -0.0085);
  for (const x of [-0.0385, 0.0385]) put(rbox(0.0062, 0.0175, 0.0135, gripMat, { r: 0.0026 }), shRail, x, 0.0005, -0.0120);
  put(rbox(0.044, 0.0110, 0.0050, gripMat, { r: 0.0020 }), shRail, 0, 0.0010, -0.0105); put(rbox(0.050, 0.0048, 0.0110, gripMat, { r: 0.0021 }), shRail, 0, -0.0072, -0.0125);

  // latches on the sash's bottom edge, inside (photos 3110–3112): EXIT = 3 red levers, else 2 black
  const latchMat = spec.exit ? new THREE.MeshStandardMaterial({ color: 0xb3241e, roughness: 0.45 }) : mat('plasticBlack');
  const latches = [];
  if (cab) {      // over the bed one single black lever in the middle, 8.5 cm long, pointing to the right as one looks out; its catch sits behind it, a little higher (3079, 3088, 3089)
    const y = -sashH + 0.034 + IN.y[0] - spec.y[0], black = mat('plasticBlack'), s = new THREE.Shape(); s.moveTo(0.0085, -0.0105); s.lineTo(0.0095, 0.0045); s.quadraticCurveTo(0.0080, 0.0100, 0, 0.0100); s.lineTo(-0.0660, 0.0062); s.quadraticCurveTo(-0.0720, 0.0050, -0.0715, -0.0010); s.lineTo(-0.0700, -0.0050); s.quadraticCurveTo(-0.0690, -0.0075, -0.0640, -0.0070); s.lineTo(-0.0140, -0.0060); s.quadraticCurveTo(-0.0080, -0.0060, -0.0070, -0.0130); s.lineTo(0.0060, -0.0130); s.quadraticCurveTo(0.0082, -0.0130, 0.0085, -0.0105);
    const base = new THREE.Mesh(mergeGeometries([new RoundedBoxGeometry(0.040, 0.0150, 0.0100, 2, 0.003).translate(0.030, y + 0.0165, -0.0170), new THREE.CylinderGeometry(0.0095, 0.0105, 0.0140, 20).rotateX(Math.PI / 2).translate(0.025, y, -0.0180)].map((g) => g.index ? g.toNonIndexed() : g)), black); base.name = 'windowCatch'; base.castShadow = true; sash.add(base);
    const lever = new THREE.Group(); lever.position.set(0.025, y, -0.0250); const arm = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 0.0040, bevelEnabled: true, bevelThickness: 0.0014, bevelSize: 0.0014, bevelOffset: -0.0014, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, -0.0055), latchMat); arm.castShadow = true;
    lever.add(arm); sash.add(lever); latches.push({ lever, arm, side: 1 });
  } else for (const lx of spec.exit ? [-w / 2 + 0.05, 0, w / 2 - 0.05] : [-w / 2 + 0.06, w / 2 - 0.06]) {
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.022, 0.008), mat('plasticBlack'));
    base.position.set(lx, -sashH + 0.03 + IN.y[0] - spec.y[0], -0.016);
    sash.add(base);
    const lever = new THREE.Group();
    lever.position.set(lx, -sashH + 0.03 + IN.y[0] - spec.y[0], -0.0235);
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.013, 0.007), latchMat);
    arm.position.x = 0.022;
    const knob = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.026, 0.009), latchMat);
    knob.position.set(0.048, -0.0105, 0);
    lever.add(arm, knob);
    sash.add(lever);
    latches.push({ lever, arm, side: lx === 0 ? 1 : Math.sign(lx) });
  }
  if (spec.exit) {
    const exitLbl = labelPlane(0.12, 0.035, (g, W, H) => {
      g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
      g.strokeStyle = '#c8161d'; g.lineWidth = H * 0.08; g.strokeRect(H * 0.06, H * 0.06, W - H * 0.12, H - H * 0.12);
      g.fillStyle = '#c8161d'; g.font = `bold ${H * 0.7}px Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EXIT', W / 2, H * 0.54);
    });
    exitLbl.rotation.y = Math.PI;
    exitLbl.position.set(0.1, -h / 2 - 0.028, -0.0112);
    inner.add(exitLbl);
  }

  // gas struts, one beside each jamb (3110–3112): the tube hangs on a black block high on the jamb, the rod ends beside the corner latch at the sash's lower edge.
  // Tube and rod keep their lengths, the rod slides (tests/stays.test.mjs). One instanced draw per part
  const maxAng = spec.exit ? 0.95 : 0.62;
  const stayMat = cabin(mat('plasticBlack'), { name: 'windowStay', roughness: 0.55 }), V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), AX = V(1, 0, 0), ONE = V(1, 1, 1), dir = V(0, 0, 0), _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), inn = 0.022;      // inn: how far the struts stand inside the jambs
  const zs = Math.max(-0.0225, 0.0085 - depthIn), lowY = -sashH + 0.044 + IN.y[0] - spec.y[0], stays = [-1, 1].map((s) => { const x = off[0] + s * (w / 2 - inn); return { s, a: V(x, off[1] + h * 0.36, zs), b: V(0, 0, 0), q: V(x, lowY, zs - 0.004) }; });      // zs: between the pane and the pulled-up shade
  const span = (s, ang) => dir.copy(s.b.copy(s.q).applyAxisAngle(AX, -ang).add(hinge.position)).sub(s.a).length();
  let short = 9, long = 0; for (let i = 0; i <= 12; i++) { const L = span(stays[0], maxAng * i / 12); short = Math.min(short, L); long = Math.max(long, L); }
  const tubeL = cab ? short - 0.066 : Math.min(0.2, short * 0.55), rodL = long - tubeL + 0.012;      // over the bed the tube is all one sees of the shut stay, down to the black boot on its foot
  const cyl = (r, y0, y1, n) => new THREE.CylinderGeometry(r, r, y1 - y0, n).translate(0, (y0 + y1) / 2, 0);
  // over the bed: a broad aluminium tube, 14 by 7 mm, with two grooves down its front (3079, 3083, 3088)
  const flatTube = () => { const s = new THREE.Shape([[-0.0070, 0.0022], [-0.0070, -0.0022], [-0.0056, -0.0035], [-0.0036, -0.0035], [-0.0030, -0.0025], [-0.0020, -0.0025], [-0.0014, -0.0035], [0.0014, -0.0035], [0.0020, -0.0025], [0.0030, -0.0025], [0.0036, -0.0035], [0.0056, -0.0035], [0.0070, -0.0022], [0.0070, 0.0022], [0.0056, 0.0035], [-0.0056, 0.0035]].map(([a, b]) => new THREE.Vector2(a, -b)).reverse()); return new THREE.ExtrudeGeometry(s, { depth: tubeL - 0.004, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, 0.004, 0); };
  const strutBody = new THREE.InstancedMesh(cab ? flatTube() : mergeGeometries([cyl(0.0045, 0, tubeL - 0.008, 14), cyl(0.0037, tubeL - 0.008, tubeL, 14)].map((g) => g.toNonIndexed())), cab ? cabin(new THREE.MeshStandardMaterial({ color: 0xa4a6a8, roughness: 0.42, metalness: 0.55 }), { name: 'stayTube' }) : mat('plasticBlack'), 2);
  // its rod, unseen while the window is shut, and on the rod's end the boot: a slim neck over a broader heel
  const boot = () => mergeGeometries([cyl(0.0024, -rodL, -0.03, 10), new RoundedBoxGeometry(0.0150, 0.0300, 0.0100, 2, 0.0025).translate(0, -0.0560, 0), new RoundedBoxGeometry(0.0205, 0.0500, 0.0135, 2, 0.0045).translate(0, -0.0190, 0)].map((g) => (g.index ? g.toNonIndexed() : g)));
  const strutRod = new THREE.InstancedMesh(cab ? boot() : cyl(0.0024, -rodL, 0, 12), stayMat, 2);
  for (const im of [strutBody, strutRod]) { im.castShadow = true; im.frustumCulled = false; root.add(im); }
  { // the blocks: on the jamb with a stud through the tube's end; on the pane, up against the corner latch
    const jamb = w / 2 - 0.0055, up = [], low = []; for (const s of stays) { up.push(new THREE.BoxGeometry(jamb - w / 2 + inn + 0.0058, 0.022, 0.0100).translate(off[0] + s.s * (jamb + w / 2 - inn - 0.0058) / 2, s.a.y, s.a.z)); low.push(new THREE.BoxGeometry(0.014, 0.018, -0.0155 - s.q.z + 0.0036).translate(s.q.x, s.q.y - 0.004, (-0.0155 + s.q.z - 0.0036) / 2)); if (cab) { up.push(new THREE.CylinderGeometry(0.0085, 0.0085, 0.0170, 16).rotateZ(Math.PI / 2).toNonIndexed().translate(s.a.x, s.a.y, s.a.z)); low.push(new THREE.BoxGeometry(0.0160, 0.0125, 0.0100).toNonIndexed().translate(s.q.x + s.s * 0.0150, s.q.y - 0.0070, s.q.z)); } }
    const one = (l) => mergeGeometries(l.map((g) => (g.index ? g.toNonIndexed() : g))), p = new THREE.Mesh(one(up), mat('plasticBlack')), q = new THREE.Mesh(one(low), mat('plasticBlack')); p.name = 'windowStayBlocks'; p.castShadow = q.castShadow = true; root.add(p); sash.add(q); }


  // --- actuators ---
  const state = { screen: 0, shade: 0 };
  const sashAct = new Actuator({
    duration: 2.2, ease: ease.linear,
    apply: (t) => {
      const latchT = seg(t, 0, 0.12), swing = ease.inOut(seg(t, 0.12, 1));
      for (const L of latches) L.lever.rotation.z = -L.side * latchT * Math.PI / 2;
      hinge.rotation.x = -swing * maxAng;
      stays.forEach((s, i) => { const L = span(s, swing * maxAng); _q.setFromUnitVectors(UP, dir.divideScalar(L)); strutBody.setMatrixAt(i, _m.compose(s.a, _q, ONE)); strutRod.setMatrixAt(i, _m.compose(s.b, _q, ONE)); });
      strutBody.instanceMatrix.needsUpdate = strutRod.instanceMatrix.needsUpdate = true;
    },
  });
  stays.forEach((s, i) => addStay({ name: `${id} ${s.s < 0 ? 'left' : 'right'}`, act: sashAct, space: root, a: s.a, b: s.b, foot: [off[0] + s.s * (w / 2 - 0.006), s.a.y, s.a.z], move: hinge, tip: [s.q.x, s.q.y, -0.016], tube: strutBody, rod: strutRod, i, radius: cab ? 0.0070 : 0.0045, own: [mat('plasticBlack').name, 'windowStay', 'stayTube'] }));
  markDynamic(hinge, scr, scrRail, shadeCloth.mesh, shRail, latches.map((L) => L.lever), strutBody, strutRod);
  const applyBlinds = () => {
    const sb = top - state.screen * openH; // screen bottom edge
    scr.scale.y = Math.max(0.001, top - sb);
    scr.position.y = (top + sb) / 2;
    scr.visible = state.screen > 0.002;
    scrRail.position.y = sb - 0.0075;
    const ph = state.shade * openH;
    shadeCloth.set(ph);
    shadeCloth.mesh.visible = state.shade > 0.012;
    shRail.position.y = bottom + ph + 0.0075;
  };
  (app.daylight ||= {})['win.' + id] = () => (1 - 0.94 * state.shade) * (1 - 0.2 * state.screen);
  const screenAct = new Actuator({ duration: 1.4, ease: ease.inOut, apply: (t) => { state.screen = t * 0.985; applyBlinds(); } });
  const shadeAct = new Actuator({ duration: 1.6, ease: ease.inOut, apply: (t) => { state.shade = t * 0.985; applyBlinds(); } });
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
  // inner trim ring (inside the camper) + outer flange
  const fi = new THREE.Mesh(frameGeometry(w + 0.08, h + 0.08, 0.05, 0.022, { r: 0.08, rIn: 0.05 }), rubber);
  fi.position.z = -WALL_T - 0.013; root.add(fi);
  const fo = new THREE.Mesh(frameGeometry(w + 0.08, h + 0.08, 0.05, 0.02, { r: 0.08, rIn: 0.05 }), rubber);
  fo.position.z = 0.008; root.add(fo);
  const pane = new THREE.Mesh(new THREE.ShapeGeometry(roundedRectShape(w + 0.03, h + 0.03, 0.055), 10), new THREE.MeshPhysicalMaterial({ name: 'frontWindowGlass', color: 0x20262a, roughness: 0.03, transparent: true, opacity: 0.38, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.3, depthWrite: false, side: THREE.DoubleSide }));
  pane.position.z = -0.004; pane.renderOrder = 2; pane.name = 'frontWindowPane'; root.add(pane);
  const reveal = new THREE.Mesh(frameGeometry(w + 0.01, h + 0.01, 0.006, WALL_T + 0.02, { r: 0.06, rIn: 0.055 }), rubber);
  reveal.position.z = -WALL_T / 2; root.add(reveal);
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
