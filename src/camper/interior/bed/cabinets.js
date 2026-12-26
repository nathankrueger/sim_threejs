// The two cabinets at the foot of the bed: the cubby under the TV on the passenger's side (3080, 3083, 3088 to 3090), the closet on the driver's (3081, 3085). In the cubby's end sits a round speaker.
import * as THREE from 'three';
import { matTiled } from '../../../core/materials.js';
import { K, lmat, boxGeo, makeRun, faceFrame, flamePanel, hollowBox, hingedDoor, tipDoor, slab, mergeAt, ceilWall } from '../kit.js';
import { CEIL } from '../../../layout.js';
import { E, P, zW, zIn, CLOSET_X, CLOSET_Z, CUBBY_X, CUBBY_TOP, LEDGE_Z, TV_BOX, ledgeOak, place } from './common.js';

// cubby under the TV (passenger, 3083, 3089, 3090): stands above the mattress,
// drop-front: hinged at its bottom edge, opens toward the bed and rests just ABOVE the bedding, almost flat (the pull is
// underneath then) — user, repeatedly. Cable tray on top, papered side with a round speaker facing the nose
export function buildCubby(ctx) {
  const { root } = ctx, wp = matTiled('wallpaper', 1, 1);
  const bx = TV_BOX.x + 0.001, tvRun = makeRun(root, '-z', zIn);      // the cubby starts at the front of the TV's box
  const tvx = [-CUBBY_X + 0.071, -bx - 0.022], cb0 = 2.434, cb1 = 2.664, topY = CUBBY_TOP, tvDepth = zW - zIn - 0.004;
  flamePanel(faceFrame(tvRun, -CUBBY_X, -bx, P, topY, [[tvx[0], tvx[1], cb0, cb1]], { material: ledgeOak() })).name = 'tvCubbyFace';
  hollowBox(tvRun, tvx[0], tvx[1], P + 0.004, cb1, tvDepth);              // the inside goes down to the bed base, well below the door (user)
  slab(root, [CUBBY_X - 0.012, P, zIn + 0.0195], [CUBBY_X, topY, zW - 0.003], wp, { tile: 0.9 }).name = 'tvCubbySide';
  // its top is one dark board, 29 mm thick, 2 cm further out than the face, with a rounded lip along the end toward the nose only (3090, 3080, 3088)
  slab(root, [bx, topY, zIn - 0.021], [CUBBY_X + 0.008, topY + 0.029, zW - 0.003], ledgeOak(), { grain: 'x', r: 0.003 }).name = 'tvCubbyTop';
  slab(root, [CUBBY_X - 0.017, topY + 0.024, zIn - 0.020], [CUBBY_X + 0.008, topY + 0.054, zW - 0.003], ledgeOak(), { grain: 'z', r: 0.0095 }).name = 'tvCubbyLip';
  tipDoor({ run: tvRun, x0: tvx[0] - 0.009, x1: tvx[1] + 0.009, y0: cb0 - 0.009, y1: cb1 + 0.006, id: 'bed.tvCabinet', label: 'Cubby under the TV (drop-front)', group: 'Bed', maxAngle: THREE.MathUtils.degToRad(78), over: 0.009, catches: true, onPose: (e) => ctx.tvStrapLift?.(e), pull: {} });      // hinges along its foot, a roller catch in either upper corner (3080)
  ctx.tvCubbyTop = topY + 0.029;
  // the round speaker in the cubby's end (3079, 3083, 3088), and the same black round a second time in the ledge's face just ahead of the cubby, half behind the bedding
  // (3083, 3080, 3090; what it is cannot be seen, only that it looks alike, and only this side of the bed is on a photo)
  { const sp = new THREE.Group(), g = speakerGeo(), mesh = speakerMesh(), at = [[[CUBBY_X + 0.0006, 2.597, 0.9585], Math.PI / 2], [[2.003, 2.380, LEDGE_Z - 0.0006], Math.PI]]; sp.position.set(...at[0][0]); sp.userData.static = true; root.add(sp); ctx.bedSpeaker = sp;
    for (const [q, m, name] of [[mergeAt([[g.ring, [0, 0, 0]], [g.cone, [0, 0, 0]]]), mesh, 'speaker'], [g.screws, lmat('pull'), 'speakerScrews']]) place(root, mergeAt(at.map(([p, ry]) => [q, p, [0, ry, 0]])), m, name).castShadow = false; }
}

// Closet on the driver side inside the bed opening (3081, 3085). Its side toward the front wall stands 8 cm off it: in that slot the drape parks. Behind the slot the closet reaches to the front wall:
// inside one sees the camper's own walls and ceiling, with a moulding over a joint in the side wall 13 cm below the opening, and the papered bed base as its floor. No shelves (user).
export function buildCloset({ root }) {
  const x0 = E + 0.078, x1 = CLOSET_X, z = CLOSET_Z, zs = z + 0.0195, wood = ledgeOak(), wp = matTiled('wallpaper', 1, 1), top = 3.250;      // x0: its side at the slot; zs: |z| where its sides begin, behind the face
  const run = makeRun(root, '+z', -z), hole = [1.468, 1.836, 2.655, 3.220];
  const face = flamePanel(faceFrame(run, x0, x1, P, top, [hole], { material: wood })); face.name = 'closetFace';
  { // it runs right up to the ceiling and follows its slope (3081, 3085; user)
    const p = face.geometry.attributes.position; for (let i = 0; i < p.count; i++) if (p.getY(i) + face.position.y > top - 0.004) p.setY(i, p.getY(i) + K.ceil(p.getX(i), z) + 0.003 - top);
    p.needsUpdate = true; face.geometry.computeBoundingBox(); face.geometry.computeBoundingSphere(); }
  const slot = 0.862, t = 0.012, side = (a, b, m, o) => ceilWall(root, [a[0], P, -b[1]], [b[0], -a[1]], m, o);                       // sides given as [x, |z|] of two corners; slot: |z| of its end, 3 cm past the parked drape (inferred)
  side([x0, zs], [x0 + t, slot + t], wood, { tile: 0.6 }).name = 'closetBack'; side([E, slot], [x0 + t, slot + t], wood, { tile: 0.6 }).name = 'closetBack';
  side([x0 + t, zs], [x0 + t + 0.001, slot + t + 0.001], wp).name = 'closetPaper'; side([E, slot + t], [x0 + t + 0.001, slot + t + 0.001], wp).name = 'closetPaper';
  side([x1 - 0.014, zs - 0.0040], [x1 - 0.0006, zW - 0.003], wp).name = 'closetSide';      // its end sits inside the wood: flush with it, it shone past the edge as a dotted line. Papered like the walls, up to the edge of the wood face (user; so is the cubby's side opposite: 3083, 3088)
  const bead = lmat('jointBead');
  place(root, mergeAt([[boxGeo(x1 - E - 0.014, 0.0105, 0.0050, { r: 0.0018, tile: 0.5 }), [(E + x1 - 0.014) / 2, 2.536, -zW + 0.0022]], [boxGeo(0.0095, 2.531 - P, 0.0030, { tile: 0.5 }), [E + 0.0060, (P + 2.531) / 2, -zW + 0.0012]]]), bead, 'closetMoulding').castShadow = false;
  { // the pale bead where face and side meet the ceiling (3081, 3085; user)
    const h = 0.0075, bar = (len, x, q, along, tilt) => { const m = slab(root, [x - (along ? len / 2 : h / 2), 0, q - (along ? h / 2 : len / 2)], [x + (along ? len / 2 : h / 2), h, q + (along ? h / 2 : len / 2)], bead, { r: 0.002, cast: false }); m.position.y = K.ceil(x, q) - h / 2 + 0.001; m.rotation[along ? 'z' : 'x'] = tilt; m.name = 'ceilingBead'; };
    bar(x1 - x0, (x0 + x1) / 2, -z + h / 2, true, Math.atan((K.ceil(x1, z) - K.ceil(x0, z)) / (x1 - x0))); bar(zW - z + h, x1 + h / 2, -(zW + z - h) / 2, false, -Math.atan(CEIL.side)); }
  { // a ribbed black corner piece behind the upper edge of the opening, pointing down (3081; what it holds is not to be seen)
    const s = new THREE.Shape([[-0.0085, 0.022], [-0.0085, 0], [-0.0015, -0.0310], [0.0015, -0.0310], [0.0085, 0], [0.0085, 0.022]].map((q) => new THREE.Vector2(...q))), rib = (a) => [new THREE.BoxGeometry(0.0014, 0.0300, 0.0120), [a * 0.0040, -0.0120, 0.0100], [-0.10, 0, a * -0.15]];
    place(root, mergeAt([[new THREE.ExtrudeGeometry(s, { depth: 0.0040, bevelEnabled: false }), [0, 0, 0]], rib(-1), rib(1)]), lmat('black'), 'closetCorner').position.set(1.692, hole[3], -zs - 0.0130); }
  hingedDoor({ run, x0: hole[0] - 0.010, x1: hole[1] + 0.010, y0: hole[2] - 0.010, y1: hole[3] + 0.010, hinge: 'right', over: 0.010, catches: 'side', id: 'bed.closet', label: 'Cabover closet (driver side)', group: 'Bed', pull: { vertical: true } });
}

/** The round black speaker: a glossy flange 2 cm wide with four sunk screws (three can be counted in 3079) round a domed grille of perforated metal. Faces +z. */
function speakerGeo() {
  const V = (r, y) => new THREE.Vector2(r, y), turn = (p, n) => new THREE.LatheGeometry(p.map(([r, y]) => V(r, y)), n).rotateX(Math.PI / 2);
  const ring = turn([[0.0530, 0.0006], [0.0532, 0.0030], [0.0545, 0.0042], [0.0700, 0.0046], [0.0728, 0.0036], [0.0740, 0.0014], [0.0740, 0]].reverse(), 44), cone = turn([[0, 0.0104], [0.0170, 0.0099], [0.0330, 0.0080], [0.0450, 0.0052], [0.0533, 0.0022]].reverse(), 32), uv = cone.attributes.uv, P = cone.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getX(i) / 0.0168, P.getY(i) / 0.0168); { const u = ring.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.5, 0.5); }      // the flange takes one dark dot of the sheet's picture
  const head = turn([[0, 0.0012], [0.0010, 0.0003], [0.0024, 0.0010], [0.0036, 0.0006], [0.0038, 0]].reverse(), 12); return { ring, cone, screws: mergeAt([0.18, 0.68, 1.18, 1.68].map((a) => [head, [Math.cos(a * Math.PI) * 0.0630, Math.sin(a * Math.PI) * 0.0630, 0.0043]])) };
}
/** its perforated sheet: staggered round holes 2.1 mm apart, a picture that turns even grey-black with distance */
function speakerMesh() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'); g.fillStyle = '#151617'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#040404'; for (let j = 0; j < 9; j++) for (let i = -1; i < 9; i++) { g.beginPath(); g.arc((i + (j % 2 ? 0.5 : 0)) * 16, j * 16, 5.2, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ name: 'speakerMesh', color: 0x6a6a6a, map: t, roughness: 0.72 });
}
