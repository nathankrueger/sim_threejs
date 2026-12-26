// What lies under and around the grate (3098–3100, 7879): black porcelain pan with a pressed floor and a raised dome round every burner hole,
// the galvanised box below, the slotted vent rail behind, louvres along the front and back ledges. Range frame: +x right, +z to the aisle.
import * as THREE from 'three';
import { openness, GRATE } from './grate.js';
import { edgesLikeFront, outline, Solid, rolled, rect } from './outline.js';
import { COVER } from './cooktop-cover.js';
import { FRAME } from './range-dims.js';
import { lmat, meshBox, boxGeo, mergeAt } from '../kit.js';

const HOLE_R = 0.047, LIP = 0.018, FOOT_R = 0.0645, UNDER = -0.025;            // burner hole, its height over the floor, where the dome meets the floor, floor of the box below
const X = [1, 0], UP = [0, 1];
const circle = (x, z, r, n = 56) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); return [x + r * c, z + r * s, c, s]; });

/** Burner hole with the round notch for the igniter on its right (3099), grown by o. */
function keyhole(b, o = 0) {
  const R = HOLE_R, r = 0.0075, c = 0.0435, x = (R * R - r * r + c * c) / (2 * c), a = Math.acos(x / R), e = Math.atan2(R * Math.sin(a), x - c), O = [];
  for (let i = 0; i <= 52; i++) { const t = a + (2 * Math.PI - 2 * a) * i / 52, u = Math.cos(t), v = Math.sin(t); O.push([b.x + (R + o) * u, b.z + (R + o) * v, u, v]); }
  for (let i = 0; i <= 14; i++) { const t = -e + 2 * e * i / 14, u = Math.cos(t), v = Math.sin(t); O.push([b.x + c + (r + o) * u, b.z + (r + o) * v, u, v]); }
  return O;
}
/** Porcelain pan. hole: opening of the frame { x, z0, z1 }, pan: floor height, back: z of the grate's back edge. */
export function buildPan(g, { hole, pan, burners, back }) {
  const enamel = new THREE.MeshPhysicalMaterial({ name: 'panEnamel', color: 0x0c0c0d, roughness: 0.22, specularIntensity: 0.35, clearcoat: 0.06, clearcoatRoughness: 0.14, aoMap: openness() }), uv = (x, y, z) => [x / GRATE.W + 0.5, (z - back) / GRATE.D];
  const S = new Solid(uv), x = hole.x - 0.0012, z0 = hole.z0 + 0.0012, z1 = hole.z1 - 0.0012, ledge = pan + 0.012, tub = outline(rect(-x, z0, x, z1, 0.002)), rec = outline(rect(-0.215, back + 0.002, 0.215, back + 0.345, 0.02));
  S.wall(tub, [[0, ledge, ...X], [0, -0.019, ...X]], true).face(tub, [rec], 0, ledge);
  // pressed floor, 12 mm deep, and a dome round every burner hole that ends in a rolled rim
  S.wall(rec, [[0, ledge, ...UP], [-0.0014, ledge - 0.0005, 0.38, 0.92], [-0.0024, ledge - 0.0016, 0.71, 0.71], [-0.003, ledge - 0.003, 0.96, 0.27], [-0.0044, pan + 0.0036, 0.96, 0.27], [-0.0054, pan + 0.0016, 0.71, 0.71], [-0.007, pan + 0.0004, 0.38, 0.92], [-0.009, pan, ...UP]], true);
  S.face(rec, burners.map((b) => circle(b.x, b.z, FOOT_R)), 0.009, pan);
  const under = new Solid(), floor = new Solid(uv);
  for (const b of burners) {
    S.wall(circle(b.x, b.z, FOOT_R), [[-0.009, 0, ...UP], [-0.0065, 0.0006, 0.4, 0.92], [-0.0045, 0.0026, 0.8, 0.6], [-0.0025, 0.0072, 0.93, 0.37], [-0.0005, 0.0112, 0.8, 0.6], [0.0025, 0.0138, 0.45, 0.89], [0.007, 0.0158, 0.28, 0.96], [0.0105, LIP, ...UP]].map(([o, y, c, s]) => [o, pan + y, c, s]), false);
    S.face(circle(b.x, b.z, FOOT_R - 0.0105), [keyhole(b, 0.0015)], 0, pan + LIP);
    S.wall(keyhole(b), [[0, LIP - 0.004, ...X], [0, LIP, ...X], [0.0003, LIP + 0.0007, 0.6, 0.8], [0.0008, LIP + 0.0009, ...UP], [0.0012, LIP + 0.0006, -0.6, 0.8], [0.0015, LIP, -0.6, 0.8]].map(([o, y, c, s]) => [o, pan + y, c, s]), true);
    const c = circle(b.x, b.z, 0.0555, 40); under.wall(c, [[0, pan + UNDER, ...X], [0, pan + LIP - 0.003, ...X]], true); floor.face(c, [], 0, pan + UNDER + 0.0006);
  }
  const add = (s, m, name) => { const o = new THREE.Mesh(s.geometry(), m); o.name = name; o.receiveShadow = true; g.add(o); return o; };
  add(S, enamel, 'cooktopPan'); add(under, lmat('black'), 'burnerBox'); add(floor, new THREE.MeshStandardMaterial({ name: 'burnerBoxFloor', color: 0x8a9094, roughness: 0.5, aoMap: enamel.aoMap }), 'burnerBoxFloor');
  for (const b of burners) for (const a of [0.5, 2.6, 4.7]) { const m = meshBox(0.014, 0.003, 0.040, lmat('black'), [b.x + Math.sin(a) * 0.034, pan + UNDER + 0.006, b.z + Math.cos(a) * 0.034], { cast: false }); m.rotation.y = a; g.add(m); }   // arms that carry the burner
}

/** Black top frame with the slotted vent rail at the back (32 slots, 3098), its lip, the louvres in the ledges and the cover's springs; in front the low ledge the cover's bar stands on. */
export function buildFrame(g, { hole, back }) {
  const { half, rail, back: z0, seam, front, top, h, ledge, ledgeZ } = FRAME, low = top - h, S = new Solid(), r = 0.0011, nx = 0.2175, nd = 0.0460, black = lmat('black'), pale = new THREE.MeshStandardMaterial({ name: 'louvreMetal', color: 0x7b868c, metalness: 0.3, roughness: 0.5 });
  const spring = new THREE.MeshStandardMaterial({ name: 'coverSpring', color: 0x77787a, metalness: 0.85, roughness: 0.4 }), hz = hole.z0, H = [];
  const O = outline([[-half, z0, 0.002], [half, z0, 0.002], [half, seam, 0.0011], [hole.x, seam, 0.0011], [hole.x, hz - nd, 0.002], [nx, hz - nd, 0.002], [nx, hz, 0.0015], [-nx, hz, 0.0015], [-nx, hz - nd, 0.002], [-hole.x, hz - nd, 0.002], [-hole.x, seam, 0.0011], [-half, seam, 0.0011]]);
  for (let i = 0; i < 32; i++) { const x = (i - 15.5) * 0.0127; H.push(outline(rect(x - 0.0028, hz - 0.0345, x + 0.0028, hz - 0.0065, 0.00275), Math.PI / 6)); }
  S.wall(O, rolled(low, top, r, 0, 3), false); for (const q of H) S.wall(q, rolled(low, top, r, 0, 2), true); S.face(O, H, r, top).face(O, H, 0, low, -1);
  const f = new THREE.Mesh(S.geometry(), black); f.name = 'cooktopFrame'; f.castShadow = f.receiveShadow = true; g.add(f);
  { const len = front - seam - 0.0003, m = new THREE.Mesh(mergeAt([...[-1, 1].map((q) => [edgesLikeFront(boxGeo(rail, h, len, { r: 0.0007, tile: 1 }), true), [q * (half - rail / 2), top - h / 2, front - len / 2]]), [edgesLikeFront(boxGeo(2 * hole.x + 0.0010, 0.0060, ledgeZ - hole.z1 + 0.0020, { tile: 1 })), [0, ledge - 0.0030, (ledgeZ + hole.z1 - 0.0020) / 2]]]), black);
    m.name = 'cooktopFrameFront'; m.castShadow = m.receiveShadow = true; g.add(m); }      // blocks at the rails' ends, and the ledge
  const box = (w, h, d, m, p, o = {}) => { const b = meshBox(w, h, d, m, p, { cast: false, ...o }); g.add(b); return b; };
  box(2 * nx - 0.002, 0.005, 0.005, black, [0, top - 0.003, hz + 0.0008], { r: 0.0022 });                                        // rolled lip of the rail
  box(2 * hole.x - 0.004, 0.003, 0.057, lmat('black'), [0, -0.0245, hz - 0.0300]);                                         // dark duct under the slots, its ends closed up to the frame
  for (const s of [-1, 1]) box(0.003, 0.0055, 0.057, lmat('black'), [s * (hole.x - 0.0035), -0.0225, hz - 0.0300]);
  for (const s of [-1, 1]) {
    box(0.095, 0.002, 0.012, pale, [s * 0.0975, -0.0224, hz - 0.0125]); box(0.090, 0.006, 0.001, pale, [s * 0.0965, -0.0085, hz - 0.0002]);          // bare duct metal behind the slots and in the two long openings below the lip
    const [py, pz] = COVER.pin, x = s * (COVER.armX[0] + COVER.armX[1]) / 2, tab = box(0.0105, 0.0010, 0.0150, spring, [x, py - 0.0040, pz + 0.0105]); tab.rotation.x = 0.5;                        // steel tab and spring round the pin of the cover, in the corner beside the rail (3100)
    const c = [], hook = (y0, z0, y1, z1, q) => { const d = Math.hypot(y1 - y0, z1 - z0); c.push([new THREE.CylinderGeometry(0.0006, 0.0006, d, 6).rotateX(Math.atan2(z1 - z0, y1 - y0)), [x + q * 0.0045, (y0 + y1) / 2, (z0 + z1) / 2]]); }; for (let i = 0; i < 7; i++) c.push([new THREE.TorusGeometry(0.0030, 0.0006, 5, 14).rotateY(Math.PI / 2), [x + (i - 3) * 0.0014, py, pz]]); for (const q of [-1, 1]) hook(py, pz - 0.003, py + 0.004, pz - 0.020, q); g.add(new THREE.Mesh(mergeAt(c), spring));
  }
  // ledges behind and in front of the grate with their rows of louvres: slits, black in black, hardly to be seen (3098, 3099). In grey they looked like two white dashed lines
  const dash = (z, o) => { for (let i = 0; i < 18; i++) box(0.0165, 0.0006, 0.0009, lmat('blackMatte'), [(i - 8.5) * 0.0262 + o, -0.0168, z]); };
  { const z0 = hz + 0.0017; box(2 * hole.x - 0.006, 0.002, back - z0, black, [0, -0.018, (z0 + back) / 2]); } dash(back - 0.0055, 0);
  box(2 * hole.x - 0.006, 0.002, 0.017, black, [0, -0.018, hole.z1 - 0.0100]); dash(hole.z1 - 0.0062, 0); dash(hole.z1 - 0.0034, 0.0131);
}
