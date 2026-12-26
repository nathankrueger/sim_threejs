// The two cabinets at the foot of the bed: the cubby under the TV on the passenger's side (3080, 3083, 3088 to 3090), the closet on the driver's (3081, 3085). In the cubby's end sits a round speaker.
import * as THREE from 'three';
import { matTiled } from '../../../core/materials.js';
import { K, lmat, woodDark, makeRun, faceFrame, flamePanel, hollowBox, hingedDoor, tipDoor, slab, mergeAt, ceilWall } from '../kit.js';
import { CEIL } from '../../../layout.js';
import { E, P, zW, zIn, mTop, CLOSET_X, CUBBY_X, CUBBY_TOP, LEDGE_Z, TV_BOX, place } from './common.js';

// cubby under the TV (passenger, 3083, 3089, 3090): stands above the mattress,
// drop-front: hinged at its bottom edge, opens toward the bed and rests just ABOVE the bedding, almost flat (the pull is
// underneath then) — user, repeatedly. Cable tray on top, papered side with a round speaker facing the nose
export function buildCubby(ctx) {
  const { root } = ctx, wp = matTiled('wallpaper', 1, 1);
  const bx = TV_BOX.x + 0.001, tvRun = makeRun(root, '-z', zIn);      // the cubby starts at the front of the TV's box
  const tvx = [-CUBBY_X + 0.071, -bx - 0.022], cb0 = mTop + 0.140, cb1 = P + 0.458, topY = CUBBY_TOP, tvDepth = zW - zIn - 0.004;
  flamePanel(faceFrame(tvRun, -CUBBY_X, -bx, P, topY, [[tvx[0], tvx[1], cb0, cb1]], { material: woodDark() })).name = 'tvCubbyFace';
  hollowBox(tvRun, tvx[0], tvx[1], P + 0.004, cb1, tvDepth);              // the inside goes down to the bed base, well below the door (user)
  slab(root, [CUBBY_X - 0.012, P, zIn + 0.0195], [CUBBY_X, topY, zW - 0.003], wp, { tile: 0.9 }).name = 'tvCubbySide';
  // its top is one dark board, 31 mm thick, 2 cm further out than the face, with a rounded lip along the end toward the nose only (3090, 3080, 3088)
  slab(root, [bx, topY, zIn - 0.021], [CUBBY_X + 0.008, topY + 0.031, zW - 0.003], woodDark(), { grain: 'x', r: 0.003 }).name = 'tvCubbyTop';
  slab(root, [CUBBY_X - 0.017, topY + 0.026, zIn - 0.020], [CUBBY_X + 0.008, topY + 0.056, zW - 0.003], woodDark(), { grain: 'z', r: 0.0095 }).name = 'tvCubbyLip';
  tipDoor({ run: tvRun, x0: tvx[0] - 0.009, x1: tvx[1] + 0.009, y0: cb0 - 0.009, y1: cb1 + 0.006, id: 'bed.tvCabinet', label: 'Cubby under the TV (drop-front)', group: 'Bed', maxAngle: THREE.MathUtils.degToRad(84), over: 0.009, catches: true, onPose: (e) => ctx.tvStrapLift?.(e), pull: {} });      // hinges along its foot, a roller catch in either upper corner (3080)
  ctx.tvCubbyTop = topY + 0.031;
  // the round speaker in the cubby's end (3079, 3083, 3088), and the same black round a second time in the ledge's face just ahead of the cubby, half behind the bedding
  // (3083, 3080, 3090; what it is cannot be seen, only that it looks alike, and only this side of the bed is on a photo)
  { const sp = new THREE.Group(), g = speakerGeo(), mesh = speakerMesh(), at = [[[CUBBY_X + 0.0006, 2.597, 0.9585], Math.PI / 2], [[2.003, 2.380, LEDGE_Z - 0.0006], Math.PI]]; sp.position.set(...at[0][0]); sp.userData.static = true; root.add(sp); ctx.bedSpeaker = sp;
    for (const [q, m, name] of [[mergeAt([[g.ring, [0, 0, 0]], [g.cone, [0, 0, 0]]]), mesh, 'speaker'], [g.screws, lmat('pull'), 'speakerScrews']]) place(root, mergeAt(at.map(([p, ry]) => [q, p, [0, ry, 0]])), m, name).castShadow = false; }
}

// closet on the driver side inside the bed opening (3081, 3085)
// it stands 8 cm off the wall: in that slot the drape parks, its whole side in sight from the pillows (3081)
export function buildCloset({ root }) {
  const wp = matTiled('wallpaper', 1, 1);
  const clRun = makeRun(root, '+z', -zIn), clTop = 3.250, clx0 = E + 0.078;
  ceilWall(root, [clx0, P, -zW + 0.003], [clx0 + 0.012, -zIn - 0.0195], woodDark(), { tile: 0.6 }).name = 'closetBack';
  const clx = [1.482, CLOSET_X - 0.026], cl0 = 2.655, cl1 = 3.222, clDepth = zW - zIn - 0.004;
  const face = flamePanel(faceFrame(clRun, clx0, CLOSET_X, P, clTop, [[clx[0], clx[1], cl0, cl1]], { material: woodDark() })); face.name = 'closetFace';
  // it runs right up to the ceiling and follows its slope, with the pale bead along the joint (3081, 3085; user)
  const upTo = (m, wx) => { const p = m.geometry.attributes.position, u = m.geometry.attributes.uv, y = m.position.y; for (let i = 0; i < p.count; i++) if (p.getY(i) + y > clTop - 0.004) { const d = K.ceil(wx(p.getX(i)), zIn) + 0.003 - clTop; p.setY(i, p.getY(i) + d); } p.needsUpdate = true; m.geometry.computeBoundingBox(); m.geometry.computeBoundingSphere(); };
  upTo(face, (x) => x);
  hollowBox(clRun, clx[0], clx[1], P + 0.004, cl1, clDepth, { mat: wp, cap: (z) => K.ceil(clx[1], zIn - z) - 0.006 });   // one open space, no shelves; its floor is the bed base, well below the opening (user)
  ceilWall(root, [CLOSET_X - 0.014, P, -zW + 0.003], [CLOSET_X, -zIn - 0.0195], wp).name = 'closetSide';      // papered like the walls, up to the edge of the wood face (user; so is the cubby's side opposite: 3083, 3088)
  { const b = lmat('jointBead'), h = 0.0075, bar = (len, x, z, along, tilt) => { const m = slab(root, [x - (along ? len / 2 : h / 2), 0, z - (along ? h / 2 : len / 2)], [x + (along ? len / 2 : h / 2), h, z + (along ? h / 2 : len / 2)], b, { r: 0.002, cast: false }); m.position.y = K.ceil(x, z) - h / 2 + 0.001; if (along) m.rotation.z = tilt; else m.rotation.x = tilt; m.name = 'ceilingBead'; };
    bar(CLOSET_X - clx0, (clx0 + CLOSET_X) / 2, -zIn + h / 2, true, Math.atan((K.ceil(CLOSET_X, zIn) - K.ceil(clx0, zIn)) / (CLOSET_X - clx0))); bar(zW - zIn + h, CLOSET_X + h / 2, -(zW + zIn - h) / 2, false, -Math.atan(CEIL.side)); }
  hingedDoor({ run: clRun, x0: clx[0] - 0.010, x1: clx[1] + 0.010, y0: cl0 - 0.010, y1: cl1 + 0.010, hinge: 'right', over: 0.010, catches: 'side', id: 'bed.closet', label: 'Cabover closet (driver side)', group: 'Bed', pull: { vertical: true } });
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
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return new THREE.MeshStandardMaterial({ name: 'speakerMesh', map: t, roughness: 0.40 });
}
