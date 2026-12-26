// The cooktop's cover (3098 and 6178 shut, 3099 half folded, 3100 and 2817 up): two panes of smoke-grey glass, about half the light goes through each. The rear one is held by a
// black steel plate as wide as the opening, whose two arms run back beside the slotted rail to a sprung pin in either corner. So it lies in front of the slots when
// shut and stands behind them when up. The front one carries a black bar along its front edge. The panes are joined by two small black hinges whose leaves are bolted to their undersides.
import * as THREE from 'three';
import { lmat, boxGeo, mergeAt } from '../kit.js';
import { edgesLikeFront, outline, Solid } from './outline.js';

/** pin in the range's frame (y from the counter top); z of the panes' edges when shut; half their width; glass thickness */
export const COVER = { pin: [-0.0110, -0.4625], z: [-0.4030, -0.2155, -0.2103, -0.0305], half: 0.2465, th: 0.0040, armX: [0.2310, 0.2455] };
/** black bar along the front pane's front edge: an angle that closes the frame's front while the cover is shut, 38 mm deep and 25 high, its front leaning out by `lean` toward the lower edge (3098, 3101, 6178). Folded over it stands up in front of the slotted rail and hides it (3099) */
const BAR = { half: 0.2500, front: 0.0075, h: 0.0250, t: 0.0015, lean: 0.0030 };

const ROUND = 0.0090;              // corners of the panes
const SHUT = 0.60, UP = 0.40;      // clear, hardly tinted glass: the holes of the grate stay black and its edges show (3098). What lies under the shut glass is seen through it twice: the light goes in and comes out again. A raised pane is passed once
/** top = height of the shut glass. Returns { rear, handles, pose }: what one can take hold of, and pose(fold, raise), each 0 to 1, folds the front pane back over the rear one and stands both up */
export function buildCover(g, top) {
  const { pin: [py, pz], z: [a0, a1, b0, b1], half: X, th, armX } = COVER, up = top - py, zm = (a1 + b0) / 2, AX = 0.0029, black = lmat('black');       // AX: the hinge's axis over the glass, so that the folded panes lie 6 mm apart, bolt heads between them
  const glass = new THREE.MeshPhysicalMaterial({ name: 'cooktopGlass', color: 0x0b0c0c, roughness: 0.04, transparent: true, opacity: SHUT, specularIntensity: 1, clearcoat: 0, depthWrite: false });
  const rear = new THREE.Group(); rear.name = 'cooktopCover'; rear.position.set(0, py, pz); g.add(rear); const mid = new THREE.Group(); mid.position.set(0, up + AX, zm - pz); rear.add(mid);
  // a pane: its two faces, corners rounded by 9 mm, and round it the ground edge that catches the light: a fine grey-green line (3098, 3100)
  const rimM = new THREE.MeshStandardMaterial({ name: 'cooktopGlassEdge', color: 0x4b4f4d, roughness: 0.35 }), pane = (to, z0, z1, y, square = 0) => {
    const O = outline([[-X, z0, square ? 0 : ROUND], [X, z0, square ? 0 : ROUND], [X, z1, ROUND], [-X, z1, ROUND]], Math.PI / 12), m = new THREE.Mesh(new Solid().face(O, [], 0, y).face(O, [], 0, y - th, -1).geometry(), glass), e = new THREE.Mesh(new Solid().wall(O, [[0, y - th + 0.0004, 1, 0], [0, y - 0.0004, 1, 0]], false).geometry(), rimM);
    e.name = 'cooktopGlassEdge'; e.userData.noPick = true; to.add(m, e); return m; };
  const panes = [pane(rear, a0 - pz, a1 - pz, up, 1), pane(mid, b0 - zm, b1 - zm, -AX)];
  const box = (x0, x1, y0, y1, z0, z1) => [new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]];
  // plate over the glass's rear edge, under it a second one with bevelled ends; arms of folded sheet
  const w0 = -0.4345 - pz, w1 = a0 - pz + 0.0004, T = new THREE.Shape([[-0.2100, w0], [0.2100, w0], [0.1880, w1 + 0.0050], [-0.1880, w1 + 0.0050]].map((q) => new THREE.Vector2(...q))), under = new THREE.ExtrudeGeometry(T, { depth: 0.0012, bevelEnabled: false }).rotateX(Math.PI / 2);      // (x, z), thickness downward
  const parts = [box(-X, X, up - 0.0016, up, w0, w1), box(-X, X, up - th, up - 0.0016, w0, w0 + 0.0016), [under, [0, up - th, 0]]];
  for (const s of [-1, 1]) { const [p, q] = armX.map((v) => s * v), lo = Math.min(p, q), hi = Math.max(p, q); parts.push(box(lo, hi, up - 0.0016, up, -0.0270, w0), box(lo, lo + 0.0012, -0.0045, up - 0.0016, -0.0050, w0 + 0.0016), box(hi - 0.0012, hi, -0.0045, up - 0.0016, -0.0050, w0 + 0.0016), [new THREE.CylinderGeometry(0.0016, 0.0016, hi - lo + 0.0030, 10).rotateZ(Math.PI / 2), [(lo + hi) / 2, 0, 0]]); }
  for (const s of [-1, 1]) parts.push([boxGeo(0.0270, 0.0100, 0.0210, { r: 0.0014, tile: 1 }), [s * 0.2380, up - 0.0042, -0.0285]]);      // behind either pin a cap fills the corner beside the slotted rail (3098)
  const hexa = new THREE.CylinderGeometry(0.0048, 0.0048, 0.0022, 6), head = new THREE.LatheGeometry([[0.0067, 0], [0.0065, 0.0012], [0.0046, 0.0023], [0, 0.0026]].map((q) => new THREE.Vector2(...q)), 20);
  // leaf 47 x 25 mm under a pane's corner, rounded where it ends on the glass; nut below, round bolt head above
  const leaf = (s, dir, y) => { const x0 = s * (X - 0.0265), L = 0.0245, sh = new THREE.Shape(), h = 0.0235, r = 0.0075; sh.moveTo(-h, 0); sh.lineTo(h, 0); sh.lineTo(h, L - r); sh.quadraticCurveTo(h, L, h - r, L); sh.lineTo(-h + r, L); sh.quadraticCurveTo(-h, L, -h, L - r); sh.closePath();
    const q = new THREE.ExtrudeGeometry(sh, { depth: 0.0011, bevelEnabled: false, curveSegments: 6 }); if (dir > 0) q.rotateX(Math.PI / 2); else q.rotateX(-Math.PI / 2).translate(0, -0.0011, 0); const z = dir * 0.0145; return [[q, [x0, y - th, 0]], [hexa, [x0, y - th - 0.0020, z]], [head, [x0, y, z]]]; };
  const barrel = (s, k) => [new THREE.CylinderGeometry(0.0026, 0.0026, 0.0140, 14).rotateZ(Math.PI / 2), [s * (X - 0.0265) + k * 0.0155, 0, 0]], link = (s, k, dir) => box(s * (X - 0.0265) + k * 0.0155 - 0.0070, s * (X - 0.0265) + k * 0.0155 + 0.0070, -AX - th - 0.0011, 0, dir > 0 ? 0.0010 : -0.0022, dir > 0 ? 0.0022 : -0.0010);
  const at = ([q, p]) => [q, [p[0], p[1] + up + AX, p[2] + zm - pz]], add = (to, list, name) => { const m = new THREE.Mesh(mergeAt(list), black); m.name = name; m.castShadow = m.receiveShadow = true; to.add(m); return m; };
  add(rear, [...parts, ...[-1, 1].flatMap((s) => [...leaf(s, -1, -AX), barrel(s, -1), barrel(s, 1), link(s, -1, -1), link(s, 1, -1)].map(at))], 'cooktopCoverPlate');
  const bar = (() => { const { half, front, h, t, lean } = BAR, y = -AX, z0 = b1 - zm, z1 = front - zm, c = 0.0007, side = new THREE.Shape([[z0 - 0.0060, y - th - t], [z0 - 0.0060, y - th - 0.0002], [z0, y - th - 0.0002], [z0, y], [z1 - c, y], [z1, y - c], [z1 + lean, y - h + c], [z1 + lean - 0.0004, y - h], [z1 + lean - t, y - h], [z1 - t, y - th - t]].map((q) => new THREE.Vector2(...q)));      // a lip under the glass, the flat top, the turned-down front
    return edgesLikeFront(new THREE.ExtrudeGeometry(side, { depth: 2 * half, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(half, 0, 0), true); })();
  const front = add(mid, [...[-1, 1].flatMap((s) => [...leaf(s, 1, -AX), barrel(s, 0), link(s, 0, 1)]), [bar]], 'cooktopCoverHinge');
  let print = null;
  { // white print near the front edge of the front pane (3098): four lines in the middle, a hot-surface sign in the left corner. It is on the pane's underside: bright and mirrored when the pane is folded over (3099), dim behind both panes when they stand (3100)
    const c = document.createElement('canvas'); c.width = 1500; c.height = 190; const q = c.getContext('2d'), ink = '#e6e8e9', T = (t, x, y, px, w) => { q.font = `${px > 26 ? 700 : 600} ${px}px "DIN Alternate", "Bahnschrift", Arial, sans-serif`; q.save(); q.translate(x, y); q.scale(w / q.measureText(t).width, 1); q.fillText(t, 0, 0); q.restore(); }; q.fillStyle = q.strokeStyle = ink; q.textAlign = 'center'; q.textBaseline = 'middle';
    T('WARNING', 625, 26, 40, 215); T('DO NOT PLACE PANS ONTO GLASS SURFACE.', 625, 76, 32, 735); T('RAISE COVER INTO FULL OPEN POSITION BEFORE OPERATING BURNERS.', 625, 121, 32, 1210); T('LET COOKTOP COOL BEFORE CLOSING GLASS COVER.', 625, 166, 32, 890);
    q.lineWidth = 7; q.lineJoin = 'round'; q.beginPath(); q.moveTo(1385, 8); q.lineTo(1452, 112); q.lineTo(1318, 112); q.closePath(); q.stroke(); q.lineWidth = 6; for (const x of [1363, 1385, 1407]) { q.beginPath(); q.moveTo(x, 98); q.bezierCurveTo(x - 13, 84, x + 13, 74, x, 58); q.stroke(); }
    T('CAUTION', 1385, 133, 34, 165); T('HOT SURFACE', 1385, 159, 23, 158); T('SAFETY GLASS', 1385, 180, 23, 158);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const k = 0.1960 / 1250, cut = (u0, u1, x, z, flip) => { const p = new THREE.PlaneGeometry((u1 - u0) * k, 190 * k).rotateX(-Math.PI / 2), uv = p.attributes.uv; for (let i = 0; i < 4; i++) uv.setX(i, (u0 + uv.getX(i) * (u1 - u0)) / 1500); if (flip) { p.index.array.reverse(); p.attributes.normal.array.fill(0); for (let i = 0; i < 4; i++) p.attributes.normal.setY(i, -1); } return [p, [x, 0, z]]; };
    const zt = b1 - zm - 0.0343, m = new THREE.Mesh(mergeAt([false, true].flatMap((f) => [cut(0, 1250, 0, zt, f), cut(1290, 1480, -X + 0.0235, zt, f)])), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.position.y = -AX - th - 0.0002; m.userData.noPick = true; m.name = 'cooktopPrint'; mid.add(m); print = m; }
  // clear things are drawn from the back to the front, as seen from the aisle: shut, the print lies under its pane; folded, on top of both; standing, behind both
  const pose = (fold, raise) => { mid.rotation.x = -Math.PI * fold; rear.rotation.x = -Math.PI / 2 * raise; glass.opacity = SHUT + (UP - SHUT) * raise;
    const [p, front, back] = fold < 0.5 ? [1, 2, 2] : raise < 0.35 ? [4, 3, 2] : [1, 2, 3]; print.renderOrder = p; panes[1].renderOrder = front; panes[0].renderOrder = back; };
  pose(0, 0); return { rear, handles: [...panes, front], pose };
}
