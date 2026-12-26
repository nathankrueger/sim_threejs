// The air conditioner's cover on the roof, Dometic's low one. Its outline was measured in 5546, 9458 and 5683, its edges in 5614 and 6251 (two cameras, 1 to 3 cm apart).
// At the rear it is a block with clear edges, 56 cm wide at the top and set 9 cm in from the skirt. Along each side runs a shoulder that rises toward the front, until block and shoulder are
// one round nose. Three rows of holes: the lowest on the side wall, the middle one on the shoulder (9458 shows its holes flattened), the upper one in the wall of the block.
// Origin: middle of the footprint, y = lower edge of the skirt, x forward.
import * as THREE from 'three';
import { mat } from '../../core/materials.js';
import { mergeGeometries } from '../../core/geom.js';
import { roundQuad, ringLoft, labelPlane } from './util.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const LONG = 1.07, REAR = -LONG / 2, along = (x) => clamp((x - REAR) / LONG, 0, 1);
/** half width of the skirt: a little narrower in front */
const half = (x) => 0.370 - 0.015 * along(x);
/** how far the section has turned from the rear one (block on a shoulder) into the front one (a plain round nose) */
const turned = (x) => smoothstep(along(x), 0.10, 0.80);
// Each ring of the skin: height at the rear, height in front; how far it has drawn in from the skirt at the rear face, at the sides behind, at the sides in front, at the front
const RINGS = [
  [0.000, 0.000, 0, 0, 0, 0], [0.024, 0.024, 0, 0, 0, 0], [0.030, 0.030, 0.004, 0.004, 0.004, 0.004], [0.033, 0.033, 0.013, 0.013, 0.013, 0.013],      // the skirt, a narrow ledge on it
  [0.040, 0.040, 0.016, 0.015, 0.016, 0.019], [0.076, 0.074, 0.019, 0.018, 0.022, 0.033], [0.112, 0.108, 0.025, 0.024, 0.034, 0.055], [0.140, 0.142, 0.032, 0.031, 0.050, 0.085],      // side wall
  [0.150, 0.164, 0.035, 0.036, 0.062, 0.112], [0.1575, 0.183, 0.0375, 0.049, 0.076, 0.140], [0.1645, 0.200, 0.040, 0.066, 0.090, 0.166], [0.172, 0.216, 0.043, 0.073, 0.104, 0.196],      // shoulder
  [0.196, 0.230, 0.052, 0.077, 0.118, 0.228], [0.224, 0.242, 0.063, 0.082, 0.133, 0.264], [0.243, 0.250, 0.071, 0.087, 0.149, 0.302], [0.2525, 0.2545, 0.079, 0.094, 0.164, 0.335], [0.2570, 0.2570, 0.090, 0.105, 0.180, 0.360], [0.2585, 0.2585, 0.104, 0.119, 0.196, 0.382],      // the block
  [0.2590, 0.2590, 0.120, 0.134, 0.210, 0.396],
];
const cornerR = (k) => lerp(0.075, 0.030, smoothstep(k, 5, 16));      // its rear corners: round below, tight at the top (6251)

function skin() {
  return ringLoft(RINGS.map(([hr, hf, rear, side, sideF, front], k) => {
    const x0 = REAR + rear, x1 = -REAR - front, w = (x) => half(x) - side;
    return roundQuad(x0, x1, w(x0), w(x1), cornerR(k), Math.min(0.085 + front * 0.36, (half(x1) - sideF) * 0.88), { arc: 6, side: 9, end: 2 }).map(([x, z]) => { const t = turned(x); return [x, lerp(hr, hf, t), z * (1 - (sideF - side) * t / w(x))]; });
  }), { crown: 0.010, capSteps: 4 });
}
/** The side of the cover at x and height y: its half width there, how fast it draws in with the height, and how far round the rear corner that is (0 to 1). */
function sideAt(x, y) {
  const t = turned(x), h = (k) => lerp(RINGS[k][0], RINGS[k][1], t), d = (k) => lerp(RINGS[k][3], RINGS[k][4], t); let k = 4; while (k < RINGS.length - 2 && h(k + 1) < y) k++;
  const f = (y - h(k)) / (h(k + 1) - h(k)), r = lerp(cornerR(k), cornerR(k + 1), f), e = Math.max(0, REAR + lerp(RINGS[k][2], RINGS[k + 1][2], f) + r - x) / r;
  return { w: half(x) - lerp(d(k), d(k + 1), f) - r * (1 - Math.sqrt(1 - e * e)), lean: (d(k + 1) - d(k)) / (h(k + 1) - h(k)), e };
}
/** The same for the rear face: how far in, and its lean. */
function rearAt(y) { let k = 4; while (RINGS[k + 1][0] < y) k++; const [a, b] = [RINGS[k], RINGS[k + 1]], lean = (b[2] - a[2]) / (b[0] - a[0]); return { x: REAR + a[2] + lean * (y - a[0]), lean }; }

/** Dark discs laid on the skin: 13 or 14 in each row of the rear face, 13 to 16 along the rear half of both sides, where the last ones of a row get smaller. */
function holes() {
  const out = [], up = new THREE.Vector3(0, 0, 1), n = new THREE.Vector3(), q = new THREE.Quaternion();
  const hole = (x, y, z, r) => { n.normalize(); out.push(new THREE.CircleGeometry(r, 14).applyQuaternion(q.setFromUnitVectors(up, n)).translate(x + n.x * 0.0012, y + n.y * 0.0012, z + n.z * 0.0012)); };
  [[0.133, 13, 16, -0.450], [0.1595, 14, 15, -0.455], [0.190, 13, 13, -0.425]].forEach(([y, across, side, x0]) => {
    const R = rearAt(y); for (let c = 0; c < across; c++) { n.set(-1, R.lean, 0); hole(R.x, y, (c - (across - 1) / 2) * 0.0295, 0.0092); }
    for (let c = 0; c < side; c++) { const x = x0 + c * 0.0278, S = sideAt(x, y), r = 0.0086 * Math.min(1, 0.45 + 0.19 * (side - 1 - c)); for (const s of [-1, 1]) { n.set(0.02 - S.e, S.lean, s * Math.sqrt(1 - S.e * S.e)); hole(x, y, s * S.w, r); } }
  });
  return mergeGeometries(out);
}

/** The maker's mark, a roof and an arch, and the name (9458, 5683), on both sides and bent to the skin: a flat plate stood 2 mm off it, enough for a row of dark dots under the letters. */
function logos() {
  const WIDE = 0.175, HIGH = 0.030, X = 0.165, Y = 0.156;
  const { material: m, geometry } = labelPlane(WIDE, HIGH, (g, w, h) => {
    g.strokeStyle = g.fillStyle = '#0f1012'; g.lineCap = 'butt'; g.lineJoin = 'miter'; g.lineWidth = h * 0.17;
    g.beginPath(); g.moveTo(h * 0.06, h * 0.72); g.lineTo(h * 0.40, h * 0.30); g.lineTo(h * 0.62, h * 0.62); g.stroke();
    g.beginPath(); g.moveTo(h * 0.72, h * 0.24); g.quadraticCurveTo(h * 1.22, h * 0.42, h * 0.84, h * 0.80); g.stroke();
    g.font = `900 ${h * 0.84}px "Arial Black", Arial`; g.textBaseline = 'middle'; g.fillText('DOMETIC', h * 1.32, h * 0.53, w - h * 1.36); g.lineWidth = h * 0.055; g.strokeText('DOMETIC', h * 1.32, h * 0.53, w - h * 1.36);
  }, { pxPerM: 1800, pad: 0.018 });
  m.depthWrite = false;      // from afar its polygonOffset is worth a centimetre: the corner shadows drew a dashed line along its lower edge
  const c = geometry.attributes.uv, U = [c.getX(0), c.getX(1)], V = [c.getY(2), c.getY(0)];
  return [1, -1].map((s) => {
    const g = new THREE.PlaneGeometry(WIDE, HIGH, 10, 6), P = g.attributes.position, uv = g.attributes.uv;
    for (let i = 0; i < P.count; i++) { const x = X + s * P.getX(i), y = Y + P.getY(i); P.setXYZ(i, x, y, s * (sideAt(x, y).w + 0.0006)); uv.setXY(i, lerp(U[0], U[1], uv.getX(i)), lerp(V[0], V[1], uv.getY(i))); }
    g.computeVertexNormals(); const l = new THREE.Mesh(g, m); l.receiveShadow = true; l.name = 'acLogo'; return l;
  });
}

export function acCover() {
  const shroud = new THREE.Mesh(skin(), mat('plasticWhite')); shroud.castShadow = shroud.receiveShadow = true; shroud.name = 'acShroud';
  const grille = new THREE.Mesh(holes(), new THREE.MeshStandardMaterial({ color: 0x0a0b0c, roughness: 0.85 })); grille.name = 'acHoles';
  shroud.add(grille, ...logos()); return { shroud, grille, long: LONG };
}
