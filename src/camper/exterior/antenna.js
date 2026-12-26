// The TV antenna on the roof, a Winegard RayZar Automatic: a flat drum with an upright wall, a sloping ring that carries the raised lettering and a level top with a clear edge (owner;
// the maker's picture, _assets/ref_rayzar_automatic.png), on a deep grey bowl. Heights from 9458, place, ribs and feet from 5614 and 6251 (read in both, 1 pixel apart). Three bracket feet:
// the driver's stands on a white block, because the roof falls away there, the rear one goes down to the roof; the third is out of sight in every photo, placed after the other two (inferred).
// Metres; origin on the roof under the middle, y off the roof, x forward.
import * as THREE from 'three';
import { mat } from '../../core/materials.js';
import { rbox, mergeGeometries } from '../../core/geom.js';
import { lieOnRoof } from './roof-bed.js';

const LIFT = -0.014, SEG = 96, V = (r, y) => new THREE.Vector2(r, y), up = (P) => P.map(([r, y]) => V(r, y + LIFT));      // the drum is written down over a bowl of 8 cm, as in the maker's picture; on this roof the lip stands 7 cm over it (5614)
/** the lip begins on the bowl; wall, sloping ring and top as [radius, height] from the lip upward; a bend of 3 mm at each of the two edges */
const RING = { r0: 0.1945, y0: 0.1835, r1: 0.1575, y1: 0.2215 }, WALL = [[0.1980, 0.112], [0.1978, 0.116], [0.1968, 0.176], [0.1962, 0.1805], [RING.r0, RING.y0]];
const crown = (r) => 0.2245 + 0.0055 * (1 - (r / 0.153) ** 2), TOP = [[0.1555, 0.2234], [0.1530, 0.2245], ...[0.135, 0.09, 0.045, 0].map((r) => [r, crown(r)])];
const LIP = [[0.1862, 0.0820], [0.2020, 0.0822], [0.2045, 0.0838], [0.2052, 0.0870], [0.2052, 0.1055], [0.2044, 0.1088], [0.2022, 0.1105], [0.1990, 0.1110]], BOWL = [[0, 0.028], [0.105, 0.028], [0.130, 0.0315], [0.150, 0.0400], [0.168, 0.0530], [0.181, 0.0680], [0.1890, 0.0860]];
const RIBS = [164, 254, 344, 74], FEET = [146, 262, 24];                          // degrees from the front toward the passenger's side

const deg = Math.PI / 180;
/** Four soft upright ribs on the wall, each ending in a screw hole on the lip. */
function drum() {
  const g = new THREE.LatheGeometry(up([...LIP, ...WALL, [RING.r1, RING.y1], ...TOP]), SEG), P = g.attributes.position, S = THREE.MathUtils.smoothstep;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), z = P.getZ(i), y = P.getY(i) - LIFT, r = Math.hypot(x, z); if (y < 0.1105 || r < 0.185) continue;
    const a = Math.atan2(z, x), off = Math.min(...RIBS.map((q) => Math.abs(Math.atan2(Math.sin(a - q * deg), Math.cos(a - q * deg))))) * r, k = 1 + 0.0042 * S(0.021 - off, 0, 0.009) * S(y, 0.1105, 0.1130) * (1 - S(y, 0.1830, 0.1960)) / r; P.setX(i, x * k); P.setZ(i, z * k);
  }
  g.computeVertexNormals(); { const N = g.attributes.normal, m = P.count / (SEG + 1); for (let j = 0; j < m; j++) { const b = SEG * m + j, v = new THREE.Vector3(N.getX(j) + N.getX(b), N.getY(j) + N.getY(b), N.getZ(j) + N.getZ(b)).normalize(); N.setXYZ(j, ...v); N.setXYZ(b, ...v); } }      // the lathe's own joint
  return g;
}
/** Raised white-on-white lettering on the sloping ring: only its relief shows. The maker's name over the rear foot (5614), the model's on the other side (the maker's picture; which way it looks here is inferred). */
function lettering(white) {
  const W = 1024, ROW = 80, words = [['WINEGARD', 132, 0.170], ['RAYZAR AUTOMATIC', -48, 0.300]], c = document.createElement('canvas'), m = document.createElement('canvas'); c.width = m.width = W; c.height = m.height = ROW * 2; const g = c.getContext('2d'), k = m.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, ROW * 2); g.filter = 'blur(1.5px)'; g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `bold ${ROW * 0.80}px "DejaVu Sans Condensed", "Arial Narrow", Arial, sans-serif`;
  words.forEach(([t, , wide], i) => g.fillText(t, W / 2, ROW * (i + 0.53), W * 0.96 * wide / 0.300));
  k.fillStyle = '#000'; k.fillRect(0, 0, W, ROW * 2); k.filter = 'blur(6px)'; k.drawImage(c, 0, 0); k.filter = 'none'; k.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) k.drawImage(m, 0, 0);
  const bump = new THREE.CanvasTexture(c), mask = new THREE.CanvasTexture(m); bump.anisotropy = 8;
  const slope = Math.hypot(RING.r0 - RING.r1, RING.y1 - RING.y0), high = 0.0235, mid = 0.52, patch = words.map(([, at], i) => {
    const p = new THREE.PlaneGeometry(1, 1, 40, 2), P = p.attributes.position, uv = p.attributes.uv;
    for (let j = 0; j < P.count; j++) { const t = mid + P.getY(j) * high / slope, r = RING.r0 + (RING.r1 - RING.r0) * t, y = RING.y0 + (RING.y1 - RING.y0) * t + LIFT, a = at * deg - P.getX(j) * 0.300 / 0.176; P.setXYZ(j, Math.cos(a) * (r + 0.0005), y + 0.0005, Math.sin(a) * (r + 0.0005)); uv.setY(j, (uv.getY(j) + 1 - i) / 2); }
    p.computeVertexNormals(); return p; });
  const o = new THREE.Mesh(mergeGeometries(patch), new THREE.MeshStandardMaterial({ color: white.color, roughness: white.roughness, bumpMap: bump, bumpScale: 1.4, alphaMap: mask, alphaTest: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  o.name = 'rayzarEmboss'; o.receiveShadow = true; return o;
}
/** One foot, reaching out along +x: two gussets with a recessed floor between them, moulded on the bowl (5614, the maker's picture). */
const bracket = () => { const s = new THREE.Shape([[0.160, 0.052], [0.184, 0.068], [0.199, 0.064], [0.235, 0.045], [0.235, 0.028], [0.206, 0.024], [0.152, 0.024]].map(([r, y]) => V(r, y)));
  return mergeGeometries([...[-0.0230, 0.0190].map((z) => new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false }).translate(0, 0, z)), new THREE.BoxGeometry(0.066, 0.004, 0.040).rotateZ(-0.26).translate(0.202, 0.0400, 0)].map((g) => (g.index ? g.toNonIndexed() : g))); };
/** Its plate with a round end, three screws under a smear of clear sealant that runs down to the roof round it (`lift`: from its rim up to the plate); y: its underside. */
const plate = (y) => { const s = new THREE.Shape(); s.moveTo(0.234, -0.0215); s.lineTo(0.258, -0.0215); s.absarc(0.258, 0, 0.0215, -Math.PI / 2, Math.PI / 2, false); s.lineTo(0.234, 0.0215); s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.004, bevelEnabled: false, curveSegments: 12 }).rotateX(-Math.PI / 2).translate(0, y, 0); };
const smear = (y, k = 1, lift = 0) => { const g = new THREE.SphereGeometry(1, 20, 5, 0, Math.PI * 2, 0, Math.PI / 2), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = Math.atan2(P.getZ(i), P.getX(i)), f = k * (1 + 0.07 * Math.sin(3 * a + 1) + 0.05 * Math.sin(5 * a)); P.setXYZ(i, 0.257 + P.getX(i) * 0.031 * f, y + P.getY(i) * 0.0045 + lift * THREE.MathUtils.smoothstep(P.getY(i), 0, 0.62), P.getZ(i) * 0.030 * f); } g.computeVertexNormals(); return g; };

/** Stands at (x, z) of its parent; `place` sets it on the roof, leaning with it. Everything that touches the roof is bent to it here. */
export function rayzar(place) {
  const g = place(new THREE.Group()); g.name = 'tvAntenna'; const std = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness }), white = std(0xefefea, 0.42), grey = std(0x6d7276, 0.5), clear = std(0xd9dad5, 0.28), screw = std(0xb8bbbd, 0.35, 0.7);
  const put = (geo, m, name, to = g) => { const o = new THREE.Mesh(geo, m); o.name = name; o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  put(drum(), white, 'rayzarCover'); g.add(lettering(white)); put(new THREE.LatheGeometry(up(BOWL), SEG), grey, 'rayzarBase');
  put(mergeGeometries(RIBS.map((a) => new THREE.CylinderGeometry(0.0042, 0.0042, 0.0010, 10).translate(Math.cos(a * deg) * 0.2003, 0.1112 + LIFT, Math.sin(a * deg) * 0.2003))), mat('plasticBlack'), 'rayzarHoles');
  FEET.forEach((a, k) => {
    const f = new THREE.Group(), onBlock = k === 1, y = onBlock ? 0.0435 : 0.0008; f.rotation.y = -a * deg; g.add(f); put(bracket(), grey, 'rayzarBracket', f);
    const parts = [put(plate(y), mat('trimAluminum'), 'rayzarFoot', f), put(onBlock ? smear(y + 0.0036, 0.62) : smear(0.0004, 1, 0.0036), clear, 'rayzarSealant', f), put(mergeGeometries([[0.244, 0.011], [0.244, -0.011], [0.268, 0]].map(([r, z]) => new THREE.SphereGeometry(0.0042, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(r, y + 0.0070, z))), screw, 'rayzarScrews', f)];
    if (!onBlock) { put(new THREE.BoxGeometry(0.0030, 0.0340, 0.0390).translate(0.2355, 0.0190, 0), mat('trimAluminum'), 'rayzarStrap', f).userData.foot = true; for (const p of parts) p.userData.foot = true; return; }
    const block = rbox(0.0460, 0.0670, 0.0460, mat('plasticWhite'), { r: 0.0060, seg: 2 }); block.position.set(0.2570, 0.0100, 0); block.name = 'rayzarBlock'; f.add(block); put(smear(0), clear, 'rayzarSealant', f).userData.foot = true;
  });
  return lieOnRoof(g, { full: 0.012, none: 0.030, only: (o) => o.userData.foot });
}
