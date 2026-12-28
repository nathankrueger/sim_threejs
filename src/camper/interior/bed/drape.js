// The privacy drape across the bed's opening (3119 to 3121, 3081) and the rail on the bed's side of the wall that it runs in (2802, 3080).
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Actuator, ease } from '../../../core/anim.js';
import { registerInteractable } from '../../../core/interact.js';
import { playSfx } from '../../../core/audio.js';
import { toCreasedNormals } from '../../../core/geomfast.js';
import { K, wood, slab, mergeAt } from '../kit.js';
import { vnoise } from '../soft.js';
import { E, CLOSET_Z, TV_BOX } from './common.js';

const oz0 = -0.699, oz1 = 0.661, oT = 3.280;          // behind the wood of the opening: where the drape starts and ends, the middle of its track (2802, 3081)

// bed side of the wall above the opening (2802): a wood rail with its screw holes, the drape's ivory track along its lower edge, one short
// post from the rail up to the ceiling, three screws in the wallpaper. All placed by
// working out where 2802 was taken from: post 48 mm wide on the driver side of the middle, holes every 35 cm, rail 30 mm above a 25 mm track
export function buildDrapeRail({ root }) {
  const ivory = new THREE.MeshPhysicalMaterial({ name: 'trackIvory', color: 0xe2ddcf, roughness: 0.42, specularIntensity: 0.6 }), za = -CLOSET_Z - 0.001, zb = TV_BOX.z - 0.002, yR = oT + 0.0185, yT = yR + 0.030;
  slab(root, [E - 0.003, yR, za], [E + 0.0190, yT, zb], wood(), { grain: 'z', r: 0.002 }).name = 'drapeRail';
  slab(root, [E - 0.003, yT - 0.002, -0.159], [E + 0.0185, K.ceil(E, 0.135) + 0.004, -0.111], wood(), { grain: 'y', r: 0.0015 }).name = 'headerPost';
  const tr = new THREE.Shape([[0, 0.0185], [0.021, 0.0185], [0.021, 0.0155], [0.0245, 0.0142], [0.0245, -0.0050], [0.0215, -0.0065], [0.0215, 0.0030], [0.0145, 0.0030], [0.0145, -0.0055], [0, -0.0055]].map(([x, y]) => new THREE.Vector2(x, y)));
  const tg = new THREE.ExtrudeGeometry(tr, { depth: zb - za - 0.0025, bevelEnabled: false }), tm = new THREE.Mesh(tg, ivory); tm.name = 'drapeTrack'; tm.position.set(E + 0.0010, oT, za + 0.0005); tm.castShadow = tm.receiveShadow = true; root.add(tm);
  // sunk screws: a shallow brown hole, shaded at the top, with a dull screw at the bottom; small round-head screws in the wallpaper, no brighter than the paper
  const hc = document.createElement('canvas'); hc.width = hc.height = 64; const hq = hc.getContext('2d'), lg = hq.createLinearGradient(0, 0, 0, 64);
  lg.addColorStop(0, '#2c221a'); lg.addColorStop(0.45, '#4a3b2f'); lg.addColorStop(1, '#7d6a58'); hq.fillStyle = lg; hq.fillRect(0, 0, 64, 64); hq.fillStyle = '#5d554c'; hq.beginPath(); hq.arc(34, 38, 13, 0, 7); hq.fill(); hq.strokeStyle = '#30281f'; hq.lineWidth = 4; hq.beginPath(); hq.moveTo(28, 44); hq.lineTo(40, 32); hq.stroke();
  const ht = new THREE.CanvasTexture(hc); ht.colorSpace = THREE.SRGBColorSpace;
  const hole = new THREE.CircleGeometry(0.0043, 20).rotateY(Math.PI / 2), head = new THREE.SphereGeometry(0.0028, 14, 8).scale(0.42, 1, 1), hz = [-0.700, -0.354, -0.006, 0.349, 0.696], sz = [0.040, 0.274, 0.475];
  root.add(new THREE.Mesh(mergeAt(hz.map((z) => [hole, [E + 0.0194, yR + 0.016, z]])), new THREE.MeshStandardMaterial({ name: 'screwHole', map: ht, roughness: 0.9 })));
  root.add(new THREE.Mesh(mergeAt(sz.map((z) => [head, [E + 0.0004, yT + 0.006, z]])), new THREE.MeshStandardMaterial({ name: 'wallScrew', color: 0x8a857b, roughness: 0.5, metalness: 0.4 })));
}

/** the drape itself with its control; ctx.drapeAct: tv.js keeps the TV out of its way */
export function buildDrape(ctx) {
  const { root } = ctx, trackY = oT - 0.002;
  const drape = accordion(root, { x: E + 0.018, yTop: trackY - 0.0015, yBot: 2.614, zFace: -CLOSET_Z, zFull: oz1 + 0.056, trim: oz0 });      // closes past the trim, onto the strip of wall; parks behind the left trim, against the closet's face (3081); from the room only the edge of its post shows (3085)
  const drapeAct = new Actuator({ duration: 1.6, ease: ease.inOutCubic, value: 0, apply: (t) => drape.pose(t), onStart: () => playSfx('whoosh', drape.mesh, { zone: 'camper', volume: 0.25 }), onArrive: (t) => { if (t) playSfx('latch', drape.mesh, { zone: 'camper', volume: 0.4 }); } });
  registerInteractable([drape.mesh, drape.stack, drape.stile, ...drape.straps], { id: 'bed.drape', label: 'Bedroom privacy drape', group: 'Bed', action: () => { drapeAct.toggle(); }, state: () => (drapeAct.target > 0.5 ? 'Closed' : 'Open (stowed left)'), verb: () => (drapeAct.target > 0.5 ? 'Open' : 'Pull closed') });
  return (ctx.drapeAct = drapeAct);
}

/**
 * Pleated blind: crisp zig-zag folds (unshared vertices). It ends a hand's breadth over the bed (3119 to 3121). Its leading edge is a cream post of two rounded profiles with a groove between
 * them, the front one a little longer, with three latch holes and the maker's sticker round its edge; brass eyelets sit in the folds along the top; a strap of clear film with a brass snap,
 * fixed behind the driver-side trim, lies over the folds, and round the whole stack when it is parked (3121, 3081).
 */
function accordion(root, { x, yTop, yBot, zFace, zFull, trim }) {
  const H = yTop - yBot, N = 34, LEAN = 0.021, zStow = zFace + H * LEAN + 0.0006;      // LEAN: parked it hangs a little askew from its track, 14 mm at its lower end, which touches the closet: behind the trim the white post shows at the top and is gone lower down (3085)
  const g = new THREE.PlaneGeometry(1, H, N * 2, 1).toNonIndexed();
  g.rotateY(Math.PI / 2);
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ name: 'drapeCream', color: 0xece5d2, roughness: 0.85, side: THREE.DoubleSide })); mesh.material.userData.pleated = true;      // lampshadows.js
  mesh.castShadow = mesh.receiveShadow = true;
  // pushed together it is a stack of 34 folds in 6 cm (its white stile then stands 1 cm out of the trim: 3085, 3077): far too fine to be drawn fold by fold (every shadow edge across it broke up into dots, 3081). Then one smooth
  // body stands in for it, and the folds are a picture that fades with distance
  // (3081: no two folds lie alike, some gape)
  const D = 0.028, POST = 0.0505, PW = trim + 0.005 - POST - zStow, FW = 16, px = new Uint8Array(FW * N * 4); for (let i = 0; i < FW * N; i++) { const k = i / FW | 0, open = vnoise(k * 1.7, 3), v = 255 * (0.96 - 0.10 * vnoise(k * 2.3, 9) - (0.20 + 0.42 * Math.max(0, open - 0.55) / 0.45) * (1 - Math.sin((i % FW + 0.5) / FW * Math.PI) ** (0.35 + open))); px.set([v, v, v * 0.985, 255], i * 4); }
  const lines = new THREE.DataTexture(px, FW * N, 1); lines.colorSpace = THREE.SRGBColorSpace; lines.wrapS = THREE.RepeatWrapping; lines.minFilter = THREE.LinearMipmapLinearFilter; lines.magFilter = THREE.LinearFilter; lines.generateMipmaps = true; lines.anisotropy = 8; lines.needsUpdate = true;
  const pg = new THREE.BoxGeometry(D, H, PW), stack = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ name: 'drapeParked', color: 0xf4eddb, map: lines, roughness: 0.85 })); stack.castShadow = stack.receiveShadow = true; stack.position.set(x, (yTop + yBot) / 2, zStow + PW / 2);
  { const n = pg.attributes.normal, uv = pg.attributes.uv; for (let i = 0; i < uv.count; i++) if (Math.abs(n.getX(i)) < 0.5) uv.setX(i, 0.5 / N); }      // its ends take the middle of a fold
  const base = g.attributes.position.array.slice(); g.attributes.position.setUsage(THREE.DynamicDrawUsage);      // it moves corner by corner: weld.js must leave it alone, or every second pleat is missing and one sees through
  // the post, its middle at z = 0
  const ivory = new THREE.MeshStandardMaterial({ name: 'drapePost', color: 0xe9e3d4, roughness: 0.45 }), V2 = (a, b) => new THREE.Vector2(a, b), put = (geo, m, name) => { const q = new THREE.Mesh(geo, m); q.name = name; q.castShadow = q.receiveShadow = true; return q; };
  const half = (z0, z1, t, r0, r1) => { const s = new THREE.Shape(), h = t / 2; s.moveTo(-h + r0, z0); s.lineTo(h - r0, z0); s.quadraticCurveTo(h, z0, h, z0 + r0); s.lineTo(h, z1 - r1); s.quadraticCurveTo(h, z1, h - r1, z1); s.lineTo(-h + r1, z1); s.quadraticCurveTo(-h, z1, -h, z1 - r1); s.lineTo(-h, z0 + r0); s.quadraticCurveTo(-h, z0, -h + r0, z0); return s; };      // x across the post, z along the track
  const prof = (shape, y0, y1) => new THREE.ExtrudeGeometry(shape, { depth: y1 - y0, bevelEnabled: false, curveSegments: 6 }).rotateX(-Math.PI / 2).translate(0, y0, 0), mirror = (sh) => new THREE.Shape(sh.getPoints(6).map((p) => V2(p.x, -p.y)).reverse());
  const top = yTop + 0.003, stile = new THREE.Group(); stile.name = 'drapePost'; stile.userData.mergeKids = true; stile.position.set(x, 0, 0);
  stile.add(put(toCreasedNormals(mergeAt([[prof(mirror(half(-0.0250, -0.0058, 0.0250, 0.0040, 0.0060)), yBot - 0.004, top), [0, 0, 0]], [prof(mirror(half(-0.0038, 0.0250, 0.0280, 0.0070, 0.0110)), yBot - 0.018, top), [0, 0, 0]], [new THREE.BoxGeometry(0.0150, H, 0.0060), [0, (yTop + yBot) / 2, -0.0048]]]), 0.6), ivory, 'drapePostBody'));
  // holes: one near the top, three in a row 20 cm lower, seen from either side as flat dark rounds
  { const disc = (r) => new THREE.CircleGeometry(r, 16), at = [[0.0030, top - 0.014], [0.0021, 3.0775], [0.0030, 3.0635], [0.0021, 3.0495]];
    const holes = mergeAt(at.flatMap(([r, y]) => [-1, 1].map((s) => [disc(r), [s * 0.01415, y, 0.0125], [0, s * Math.PI / 2, 0]])));
    // the maker's sticker, 26 x 42 mm, goes from the bed's side round the front edge: a grey drawing over a flag that lies on its side, small print beside it (3081, 3121)
    const c = document.createElement('canvas'); c.width = 128; c.height = 208; const q = c.getContext('2d'), R = (col, x, y, w, h) => { q.fillStyle = col; q.fillRect(x, y, w, h); }; R('#d9d4c8', 0, 0, 128, 208);
    for (let i = 0; i < 46; i++) { const v = i / 45, w = 34 * Math.sin(Math.PI * v) ** 0.7; R(i % 3 ? '#8d8f8c' : '#b4b2a8', 66 - w * (0.35 + 0.4 * vnoise(i * 0.6, 1)) + v * 10, 18 + v * 66, w * (0.7 + 0.5 * vnoise(i * 0.5, 7)), 1.3); }
    for (let i = 0; i < 13; i++) R(i % 2 ? '#ddd6cb' : '#96474a', 50 + i * 4.3, 100, 4.3, 92); R('#3c4b88', 50 + 6 * 4.3, 100, 7 * 4.3, 40); for (let i = 0; i < 20; i++) R('#77746d', 111 + (i % 3), 104 + i * 4.3, 6 + (i * 5) % 6, 2); R('#55504a', 118, 198, 10, 10);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const curve = [0, 0.25, 0.5, 0.75, 1].map((q) => [0.0146 - 0.0112 * q * q, 0.0140 + 0.0116 * (1 - (1 - q) ** 2)]), line = [...curve.slice(1).map(([a, b]) => [-a, b]), ...curve.reverse(), [0.0146, 0.0040]], way = [0]; line.forEach(([a, b], i) => { if (i) way.push(way[i - 1] + Math.hypot(a - line[i - 1][0], b - line[i - 1][1])); });
    const pg2 = new THREE.PlaneGeometry(1, 0.042, line.length - 1, 1), P = pg2.attributes.position, U = pg2.attributes.uv;
    for (let i = 0; i < P.count; i++) { const k = i % line.length, [a, b] = line[k]; P.setXYZ(i, a, top - 0.050 + P.getY(i), b); U.setX(i, way[k] / way.at(-1)); } pg2.computeVertexNormals(); { const u = holes.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, 0.98, 0.02); }      // the holes take a dark dot in the picture's corner
    const st = put(mergeAt([[pg2, [0, 0, 0]], [holes, [0, 0, 0]]]), new THREE.MeshStandardMaterial({ name: 'drapeSticker', map: t, roughness: 0.5 }), 'drapeSticker'); st.castShadow = false; stile.add(st); }
  // eyelets: one shape, its rings go along with the folds
  const E1 = new THREE.TorusGeometry(0.0030, 0.0008, 5, 12).rotateY(Math.PI / 2).toNonIndexed(), EN = [3, 11, 19, 27, 35, 43, 51, 59], eg = mergeAt(EN.map(() => [E1, [0, 0, 0]])), eb = E1.attributes.position; eg.attributes.position.setUsage(THREE.DynamicDrawUsage);
  const eyes = put(eg, mat('brass'), 'drapeEyelets'); eyes.castShadow = false; eyes.userData.noPick = eyes.userData.noMerge = true;
  // strap: 17 mm of clear film; drawn, it lies on the folds of the room side; parked, it goes round the stack and ends flat on the closet's face, under a brass snap (3081)
  const film = new THREE.MeshStandardMaterial({ name: 'clearFilm', color: 0xf6f6f2, roughness: 0.18, transparent: true, opacity: 0.30, depthWrite: false, side: THREE.DoubleSide }), sy = 2.960;
  const ribbon = (pts, drop) => { const n = pts.length, pos = [], uv = [], ix = []; pts.forEach(([a, b], i) => { const y = sy - drop * i / (n - 1); pos.push(a, y - 0.0085, b, a, y + 0.0085, b); uv.push(i / n, 0, i / n, 1); if (i) { const k = i * 2; ix.push(k - 2, k, k - 1, k - 1, k, k + 1); } }); const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g2.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g2.setIndex(ix); g2.computeVertexNormals(); return g2; };
  const snap = new THREE.LatheGeometry([[0, 0.0044], [0.0030, 0.0043], [0.0052, 0.0036], [0.0064, 0.0022], [0.0064, 0.0012], [0.0050, 0.0006], [0.0050, 0]].reverse().map(([r, y]) => V2(r, y)), 20);
  const strap = (pts, drop, at, rot) => { const q = new THREE.Group(); q.userData.mergeKids = true; const f = put(ribbon(pts, drop), film, 'drapeStrap'); f.castShadow = false; f.renderOrder = 3; q.add(f, put(mergeAt([[snap, at, rot]]), mat('brass'), 'drapeSnap')); root.add(q); return q; };
  const xr = x - 0.0175, strapOpen = strap(Array.from({ length: 24 }, (_, i) => [xr + 0.0022 * Math.sin(i * 1.9), trim + 0.137 * i / 23]), 0.016, [xr - 0.0004, sy - 0.0150, trim + 0.131], [0, 0, Math.PI / 2]);
  const zc = zFace + 0.0005 + (yTop - sy + 0.014) * Math.sin(LEAN), z1 = zStow + PW + POST + 0.0012, a0 = x - 0.0160, a1 = x + 0.0160, strapParked = strap([[a0, z1 - 0.045], [a0, z1 - 0.011], [a0 + 0.004, z1 - 0.003], [a0 + 0.011, z1], [a1 - 0.011, z1], [a1 - 0.004, z1 - 0.003], [a1, z1 - 0.011], [a1, zc + 0.0030], [a1 + 0.0020, zc + 0.0006], [a1 + 0.0050, zc], [a1 + 0.0180, zc]], 0.014, [a1 + 0.0100, sy - 0.0135, zc + 0.0002], [Math.PI / 2, 0, 0]);
  const askew = (o, z, k) => { o.rotation.x = LEAN * k; o.position.z = z - yTop * Math.sin(LEAN * k); }; askew(strapParked, 0, 1); stack.rotation.x = LEAN; stack.position.z -= H / 2 * LEAN;
  root.add(mesh, stack, stile, eyes);
  const full = zFull - zStow - POST, pleat = full / N;
  function pose(t) {
    const pos = g.attributes.position; stack.visible = strapParked.visible = t < 0.01; mesh.visible = eyes.visible = !stack.visible; strapOpen.visible = t > 0.12;
    const width = PW + (full - PW) * t, seg = width / (N * 2);
    const depth = Math.min(0.03, Math.sqrt(Math.max(0, (pleat * 0.56) ** 2 - seg ** 2)) + 0.003);
    for (let i = 0; i < pos.count; i++) {
      const u = base[i * 3 + 2] + 0.5, y = base[i * 3 + 1], k = Math.round(u * N * 2);
      pos.setXYZ(i, x + (k % 2 ? depth : -depth) * 0.5, (yTop + yBot) / 2 + y, zStow + u * width);
    }
    pos.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox();
    // pale cloth: a fold in the shade gets light from its neighbour and through the weave, so in the photos it is only a little darker (3119 to 3121). Shaded by its true slant it was brown
    { const nor = g.attributes.normal; for (let i = 0; i < nor.count; i++) { const nx = nor.getX(i), nz = nor.getZ(i) * 0.42, l = Math.hypot(nx, nz) || 1; nor.setXYZ(i, nx / l, 0, nz / l); } }
    askew(stile, zStow + width + POST / 2, Math.max(0, 1 - 12 * t));
    { const q = eg.attributes.position, n = eb.count; EN.forEach((k, j) => { const z = zStow + (k + 0.5) / (N * 2) * width, e = (k % 2 ? 1 : -1) * 0.0016; for (let i = 0; i < n; i++) q.setXYZ(j * n + i, x + e + eb.getX(i), yTop - 0.017 + eb.getY(i), z + eb.getZ(i)); }); q.needsUpdate = true; eg.computeBoundingSphere(); eg.computeBoundingBox(); }
  }
  pose(0);
  return { mesh, stack, stile, straps: [strapOpen, strapParked], pose };
}
