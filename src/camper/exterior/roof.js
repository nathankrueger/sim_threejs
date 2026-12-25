// Roof hardware: 3×200 W solar panels on Z-brackets with cabling, Winegard
// RayZar Automatic TV antenna, fridge roof vent, plumbing vent caps,
// solar cable entry gland. Placement from photos 5614 / 6251 / 2772.
import * as THREE from 'three';
import { OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, lathe, tube, mergeGeometries } from '../../core/geom.js';
import { roofYAt, roofSlopeAt, roofTiltAt } from './shell.js';
import { lieOnRoof } from './roof-bed.js';
import { roundQuad, ringLoft, sealant, hwMat } from './util.js';
import { openRing, turn } from './fan-parts.js';

/** Set on the roof at (x, z), leaning with it: on the shoulders outward. */
const place = (obj, x, z, lift = 0) => { obj.position.set(x, roofYAt(x, z) + lift, z); obj.rotation.set(roofTiltAt(x, z), 0, roofSlopeAt(x, z)); return obj; };
const box = (w, h, d, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y, z); return g; };
/** the same in the frames' metal: its picture (across the height of the extrusion) shows on side `face` only (0 to 5: +x, -x, +y, -y, +z, -z), the rest is plain */
const bar = (w, h, d, x, y, z, face = -1) => { const g = box(w, h, d, x, y, z), u = g.attributes.uv; for (let i = 0; i < u.count; i++) if (i >> 2 !== face) u.setXY(i, 0.5, 0.95); return g; };
/** outer wall of a panel's frame, bottom to top: two grooves (6251, 5614). As geometry they were rows of dots from the ground, as a picture they fade evenly */
function grooves() {
  const n = 64, d = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { const v = (i + 0.5) / n, k = [0.355, 0.645].reduce((a, c) => a + Math.exp(-(((v - c) / 0.030) ** 2)), 0); d.fill(255 * (1 - 0.55 * Math.min(1, k)), i * 4, i * 4 + 4); d[i * 4 + 3] = 255; }
  const t = new THREE.DataTexture(d, 1, n); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
/** clear-anodised extrusion: satin, so it stays silver instead of mirroring the ground */
const anodised = () => hwMat('anodised', () => new THREE.MeshStandardMaterial({ color: 0xdde0e2, map: grooves(), metalness: 0.15, roughness: 0.42 }));

// 36-cell panel, 4 x 9 cells of 156 mm with five busbars (5614, 6251 at full size). 1 px = 1 mm.
const PL = 1.47, PW = 0.67, PT = 0.035;
let cellTex = null;
function solarTexture() {
  if (cellTex) return cellTex;
  const S = 2, c = document.createElement('canvas'); c.width = 650 * S; c.height = 1450 * S;
  const g = c.getContext('2d'); g.scale(S, S);
  g.fillStyle = '#9aa2ad'; g.fillRect(0, 0, 650, 1450);                       // backsheet between the cells
  const cell = 156, gap = 3, x0 = (650 - 4 * cell - 3 * gap) / 2, y0 = (1450 - 9 * cell - 8 * gap) / 2; let sd = 7; const R = () => (sd = (sd * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 4; i++) for (let j = 0; j < 9; j++) {
    const x = x0 + i * (cell + gap), y = y0 + j * (cell + gap);
    g.save(); g.beginPath(); g.rect(x, y, cell, cell); g.clip();
    g.fillStyle = '#070b17'; g.fillRect(x, y, cell, cell);
    for (let k = 0; k < 26; k++) { const cx = x + R() * cell, cy = y + R() * cell, r = 12 + R() * 34; g.fillStyle = `rgba(${14 + R() * 10 | 0},${20 + R() * 12 | 0},${38 + R() * 18 | 0},0.16)`; g.beginPath(); for (let q = 0; q < 6; q++) { const a = q * 1.047 + R() * 0.7; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8); } g.fill(); }   // polycrystalline grains, barely visible
    g.fillStyle = '#7f8a9a'; for (let k = 0; k < 5; k++) g.fillRect(x + cell * (k + 0.5) / 5 - 0.6, y, 1.2, cell);
    g.restore();
  }
  cellTex = new THREE.CanvasTexture(c); cellTex.colorSpace = THREE.SRGBColorSpace; cellTex.anisotropy = 16;
  return cellTex;
}

/** feet: [[across, along], …] in panel coordinates, on the edges where the photos show them; each gets its sealant blob */
function solarPanel(longAlongX, at, feet, tilt = 0, pitch = 0) {
  const g = new THREE.Group(), L = PL, W = PW, T = PT;
  const cells = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.02, L - 0.02), hwMat('solarGlass', () => new THREE.MeshPhysicalMaterial({ map: solarTexture(), roughness: 0.45, specularIntensity: 0.4, clearcoat: 1, clearcoatRoughness: 0.03 })));
  cells.rotation.x = -Math.PI / 2; cells.position.y = T / 2 - 0.0006;      // all but flush: the frame's inner edge, any deeper, was a dashed white line from the ground
  g.add(cells);
  // frame: a lip round the glass, its outer wall with two grooves (6251)
  const parts = [];
  for (const s of [-1, 1]) {
    parts.push(bar(0.011, T, L, s * (W / 2 - 0.0055), 0, 0, s > 0 ? 0 : 1), bar(W - 0.022, T, 0.011, 0, 0, s * (L / 2 - 0.0055), s > 0 ? 4 : 5));
  }
  const frame = new THREE.Mesh(mergeGeometries(parts), anodised()); frame.name = 'solarFrame'; g.add(frame);
  const back = new THREE.Mesh(new THREE.BoxGeometry(W - 0.02, 0.002, L - 0.02), new THREE.MeshStandardMaterial({ color: 0xe8e8e8 }));
  back.position.y = T / 2 - 0.006; g.add(back);
  if (longAlongX) g.rotation.y = Math.PI / 2;
  const toPanel = new THREE.Matrix4().makeTranslation(at).multiply(new THREE.Matrix4().makeRotationZ(pitch)).multiply(new THREE.Matrix4().makeRotationX(tilt)).multiply(new THREE.Matrix4().makeRotationY(g.rotation.y)).invert();
  feet.forEach(([px, pz], k) => {   // Z-bracket: up the frame and down to the roof with the panel; its foot, the sealant on it and the bolts lie on the roof, however the panel leans
    const ex = Math.abs(px) > W / 2 ? Math.sign(px) : 0, ez = ex ? 0 : Math.sign(pz), ax = ex ? ex * W / 2 : px, az = ez ? ez * L / 2 : pz;
    const rig = (d) => { const x = ax + ex * d, z = az + ez * d; return longAlongX ? [at.x + z, at.z - x] : [at.x + x, at.z + z]; }, [wx, wz] = rig(0.003), foot = (roofYAt(wx, wz) - at.y - Math.tan(pitch) * (wx - at.x) + Math.tan(tilt) * (wz - at.z)) * Math.cos(tilt) - 0.002;
    g.add(new THREE.Mesh(bar(ex ? 0.004 : 0.05, T / 2 - foot, ez ? 0.004 : 0.05, ax + ex * 0.003, (T / 2 + foot) / 2, az + ez * 0.003), anodised()));
    const pad = place(new THREE.Group(), ...rig(0.036)), ox = longAlongX ? ez : ex, oz = longAlongX ? -ex : ez;      // ox, oz: away from the panel, on the roof
    pad.add(new THREE.Mesh(bar(0.05, 0.004, 0.05, -ox * 0.009, 0.0025, -oz * 0.009), anodised()));
    const blob = sealant(0, 0, 0, 0.044, { seed: 3 + k * 1.7 + at.x, screws: 0, h: 0.011 }); blob.scale.set(oz ? 1.25 : 0.9, 1, ox ? 1.25 : 0.9); pad.add(blob);
    for (const o of [-0.013, 0.013]) { const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.005, 6), mat('steelGalv')); bolt.position.set(oz ? o : 0, 0.012, ox ? o : 0); pad.add(bolt); }
    lieOnRoof(pad); pad.applyMatrix4(toPanel); g.add(pad);
  });
  const jb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.12), mat('plasticBlack'));
  jb.position.set(0, T / 2 - 0.0165, L / 2 - 0.2); g.add(jb);      // stuck to the panel's back
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

/** Fridge roof vent (5614, 6251, 9458, 1370): long low cover on a flared skirt, ends sloping down to two screws each, a flat racetrack on top; along both sides a groove under an overhanging lip, in it eleven dark slots with thin bridges. */
function fridgeVent() {
  const g = new THREE.Group(); g.name = 'fridgeRoofVent';
  const fall = (x) => 1 - 0.58 * THREE.MathUtils.smoothstep(Math.abs(x), 0.215, 0.335);
  const lv = [[0.350, 0.138, 0.085, 0], [0.350, 0.138, 0.085, 0.006], [0.343, 0.130, 0.085, 0.016], [0.332, 0.119, 0.085, 0.040], [0.328, 0.115, 0.083, 0.0485], [0.327, 0.114, 0.083, 0.0495, 0.009], [0.326, 0.113, 0.083, 0.0615, 0.009], [0.3255, 0.1125, 0.083, 0.0622, -0.0015],
    [0.324, 0.1105, 0.082, 0.0660], [0.318, 0.104, 0.080, 0.0740], [0.302, 0.090, 0.074, 0.0850], [0.280, 0.076, 0.068, 0.0912], [0.262, 0.069, 0.066, 0.0925]];      // the last number: how far the groove is let in
  const rings = lv.map(([hx, hz, r, y, cut = 0]) => roundQuad(-hx, hx, hz, hz, r, r, { arc: 8, side: 22, end: 4 }).map(([x, z]) => [x, y < 0.02 ? y : 0.016 + (y - 0.016) * fall(x), z * (1 - cut / hz * (1 - THREE.MathUtils.smoothstep(Math.abs(x), 0.205, 0.245)))]));
  rings.push(roundQuad(-0.225, 0.225, 0.064, 0.064, 0.063, 0.063, { arc: 8, side: 22, end: 4 }).map(([x, z]) => [x, 0.0925, z]));
  rings.push(roundQuad(-0.221, 0.221, 0.060, 0.060, 0.059, 0.059, { arc: 8, side: 22, end: 4 }).map(([x, z]) => [x, 0.0895, z]));
  g.add(new THREE.Mesh(ringLoft(rings, { crown: 0.001, capSteps: 2 }), mat('plasticWhite')));
  const dark = hwMat('ventSlot', () => new THREE.MeshStandardMaterial({ color: 0x17181a, roughness: 0.85 })), slots = [];
  for (const s of [-1, 1]) for (let i = 0; i < 11; i++) slots.push(box(0.0350, 0.0105, 0.002, (i - 5) * 0.0390, 0.0555, s * 0.1044));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const d = new THREE.CylinderGeometry(0.0055, 0.0055, 0.002, 12).toNonIndexed(); d.rotateZ(sx * -0.45); d.translate(sx * 0.296, 0.0565, sz * 0.052); slots.push(d); }
  g.add(new THREE.Mesh(mergeGeometries(slots.map((q) => (q.index ? q.toNonIndexed() : q))), dark));
  const seal = sealant(0, 0, 0, 0.030, { seed: 5, screws: 0, h: 0.004 }); seal.position.set(-0.338, 0.0004, -0.045); seal.scale.set(1, 1, 2.4); g.add(seal);      // no ring of sealant, only some smeared under the rear end (5614)
  return g;
}

/** Plumbing vent: pipe collar, a gap for the air, and a stepped cap. Its flange is out of sight under grey sealant, only the heads of its rivets show as bumps; all of that
 * runs with the roof, at the driver's rear corner over the rounded edge (5614 at full size, 6251). */
function ventCap(seed) {
  const g = new THREE.Group(), white = mat('plasticWhite');
  for (const p of [[[0.049, 0], [0.048, 0.010], [0.046, 0.030], [0.040, 0.0301], [0.0399, 0.044]], [[0.030, 0.040], [0.052, 0.0401], [0.0535, 0.043], [0.0534, 0.060], [0.050, 0.063], [0.049, 0.074], [0.046, 0.077], [0.0004, 0.079]]]) {
    const m = new THREE.Mesh(turn(p, { seg: 40 }), white); m.receiveShadow = true; g.add(m); }      // edges stay edges: shaded as one round body, triangles showed on it
  g.add(openRing(sealant(0.096, 0.096, 0.048, 0.032, { seed, screws: 9, h: 0.006, wave: 0.07 }), 0.02));
  return g;
}

/**
 * Winegard RayZar Automatic: low white moulded cover (rounded top edge,
 * slightly crowned top with "RAYZAR AUTOMATIC" in white-on-white relief,
 * four shallow vertical ribs), a narrow lip ring with four screws, a grey
 * bowl tapering to the roof and four grey strap feet with gusset rib, bolt,
 * round-ended pad with three screws and a white sealant bead. Ø0.38 at the
 * lip, 0.165 tall; local +Y up, feet on the diagonals.
 */
function rayzar() {
  const g = new THREE.Group(); g.name = 'tvAntenna'; g.scale.setScalar(1.17);      // 41 cm across, as in 9458 and 5614
  const white = new THREE.MeshStandardMaterial({ color: 0xefefea, roughness: 0.42 });
  const grey = new THREE.MeshStandardMaterial({ color: 0x8c9093, roughness: 0.5 });
  const footMat = new THREE.MeshStandardMaterial({ color: 0x9a9ea2, roughness: 0.45, metalness: 0.25 });
  const seal = new THREE.MeshStandardMaterial({ color: 0xf2f1ea, roughness: 0.35 });
  const SEG = 192;
  const V = (r, y) => new THREE.Vector2(r, y);
  // --- cover: wall → 24 mm round → crowned top ------------------------------
  const rT = 0.144, yT = 0.134, rr = 0.024, a84 = 84 * Math.PI / 180, crown = 0.007;
  const rE = rT + rr * Math.cos(a84), yTop = yT + rr * Math.sin(a84);
  const crownY = (r) => yTop + crown * (1 - (r / rE) ** 2);
  const prof = [V(0.172, 0.076), V(0.176, 0.078), V(0.1745, 0.09), V(0.172, 0.11), V(rT + rr, yT)];
  for (let i = 1; i <= 12; i++) { const a = (i / 12) * a84; prof.push(V(rT + rr * Math.cos(a), yT + rr * Math.sin(a))); }
  for (let i = 1; i <= 10; i++) { const r = rE * (1 - i / 10); prof.push(V(r, crownY(r))); }
  const coverGeo = new THREE.LatheGeometry(prof, SEG);
  // four shallow ribs at 0/90/180/270° (between the feet): pushed out along
  // the profile normal, fading out at the lip and a little way onto the top
  { const p = coverGeo.attributes.position, n = coverGeo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), r = Math.hypot(x, z);
      if (r < 1e-4) continue;
      const th = Math.atan2(z, x), q = Math.PI / 2;
      const d = Math.abs((((th % q) + q * 1.5) % q) - q / 2) * r; // m from the nearest rib centre
      const band = THREE.MathUtils.smoothstep(0.02 - d, 0, 0.006);
      const fade = THREE.MathUtils.smoothstep(y, 0.084, 0.095) * THREE.MathUtils.smoothstep(r, rE - 0.03, rE - 0.008);
      const k = 0.003 * band * fade;
      p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, z + n.getZ(i) * k);
    }
    coverGeo.computeVertexNormals(); }
  const cover = new THREE.Mesh(coverGeo, white); cover.name = 'rayzarCover'; g.add(cover);
  // embossed "RAYZAR AUTOMATIC": white-on-white relief via a bump map on a
  // patch that follows the crown (same colour, so only the relief reads)
  {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160;
    const x = c.getContext('2d');
    x.fillStyle = '#000'; x.fillRect(0, 0, 1024, 160);
    x.filter = 'blur(2px)'; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = 'bold 104px "DejaVu Sans Condensed", "Arial Narrow", Arial, sans-serif';
    if ('letterSpacing' in x) x.letterSpacing = '10px';
    x.fillText('RAYZAR AUTOMATIC', 512, 84, 980);
    const bump = new THREE.CanvasTexture(c); bump.anisotropy = 8;
    const m = document.createElement('canvas'); m.width = 1024; m.height = 160;
    const mx = m.getContext('2d'); mx.fillStyle = '#000'; mx.fillRect(0, 0, 1024, 160);
    mx.filter = 'blur(10px)'; mx.drawImage(c, 0, 0); mx.filter = 'none'; mx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) mx.drawImage(m, 0, 0);
    const mask = new THREE.CanvasTexture(m);
    const pg = new THREE.PlaneGeometry(0.25, 0.039, 64, 8);
    pg.rotateX(-Math.PI / 2); pg.rotateY(-Math.PI / 2); // reads along +Z, letter tops toward +X
    const pp = pg.attributes.position;
    for (let i = 0; i < pp.count; i++) { const px = pp.getX(i) - 0.012, pz = pp.getZ(i); pp.setXYZ(i, px, crownY(Math.hypot(px, pz)) + 0.0006, pz); }
    pg.computeVertexNormals();
    const emb = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ color: 0xefefea, roughness: 0.42, bumpMap: bump, bumpScale: 1.2, alphaMap: mask, alphaTest: 0.35, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    emb.name = 'rayzarEmboss'; g.add(emb);
  }
  // --- lip ring with four screws -------------------------------------------
  const lip = new THREE.Mesh(new THREE.LatheGeometry([V(0.17, 0.066), V(0.186, 0.066), V(0.1888, 0.0672), V(0.19, 0.07), V(0.19, 0.074), V(0.1888, 0.0768), V(0.186, 0.078), V(0.172, 0.078)], SEG), white);
  lip.name = 'rayzarLip'; g.add(lip);
  const screwGeo = new THREE.SphereGeometry(0.0034, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2); screwGeo.scale(1, 0.55, 1);
  const screwMat = new THREE.MeshStandardMaterial({ color: 0xb8bbbd, roughness: 0.35, metalness: 0.7 });
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; const sc = new THREE.Mesh(screwGeo, screwMat); sc.position.set(Math.cos(a) * 0.1815, 0.0779, Math.sin(a) * 0.1815); g.add(sc); }
  // --- grey bowl tapering to the roof --------------------------------------
  const bowl = new THREE.Mesh(new THREE.LatheGeometry([V(0, 0.008), V(0.11, 0.008), V(0.124, 0.0092), V(0.137, 0.0135), V(0.15, 0.022), V(0.16, 0.034), V(0.166, 0.047), V(0.1695, 0.06), V(0.171, 0.072)], SEG), grey);
  bowl.name = 'rayzarBase'; g.add(bowl);
  // --- four strap feet on the diagonals -------------------------------------
  const strapShape = new THREE.Shape([V(0.158, 0.056), V(0.166, 0.058), V(0.2165, 0.0042), V(0.224, 0.0042), V(0.224, 0.0006), V(0.2125, 0.0006), V(0.161, 0.052)]);
  const strapGeo = new THREE.ExtrudeGeometry(strapShape, { depth: 0.044, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 1 });
  strapGeo.translate(0, 0, -0.022);
  const ribShape = new THREE.Shape([V(0.163, 0.057), V(0.2155, 0.0044), V(0.226, 0.0044), V(0.226, 0.0075), V(0.172, 0.064), V(0.163, 0.064)]);
  const ribGeo = new THREE.ExtrudeGeometry(ribShape, { depth: 0.006, bevelEnabled: false }); ribGeo.translate(0, 0, -0.003);
  const bossGeo = new THREE.BoxGeometry(0.03, 0.032, 0.05);
  const padShape = new THREE.Shape();
  padShape.moveTo(0.212, -0.022); padShape.lineTo(0.262, -0.022); padShape.absarc(0.262, 0, 0.022, -Math.PI / 2, Math.PI / 2, false); padShape.lineTo(0.212, 0.022); padShape.closePath();
  const padGeo = new THREE.ExtrudeGeometry(padShape, { depth: 0.005, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0008, bevelSegments: 1, curveSegments: 16 });
  padGeo.rotateX(-Math.PI / 2); padGeo.translate(0, 0.0012, 0);
  const hexGeo = new THREE.CylinderGeometry(0.0068, 0.0068, 0.005, 6);
  const beadPts = [];
  { const r0 = 0.206, r1 = 0.262, hw = 0.0255, N = 40;
    beadPts.push(new THREE.Vector3(r0, 0.0018, hw), new THREE.Vector3((r0 + r1) / 2, 0.0018, hw));
    for (let i = 0; i <= N; i++) { const a = Math.PI / 2 - (i / N) * Math.PI; beadPts.push(new THREE.Vector3(r1 + Math.cos(a) * hw, 0.0018, Math.sin(a) * hw)); }
    beadPts.push(new THREE.Vector3((r0 + r1) / 2, 0.0018, -hw), new THREE.Vector3(r0, 0.0018, -hw), new THREE.Vector3(r0 - 0.004, 0.0018, 0)); }
  const beadGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(beadPts, true, 'centripetal'), 96, 0.0032, 8, true);
  beadGeo.scale(1, 0.7, 1);
  const sn = new THREE.Vector2(0.0538, 0.0495).normalize(); // strap top normal in (r, y)
  for (let k = 0; k < 4; k++) {
    const f = new THREE.Group(); f.rotation.y = Math.PI / 4 + k * Math.PI / 2; g.add(f);
    f.add(new THREE.Mesh(strapGeo, footMat), new THREE.Mesh(ribGeo, footMat), new THREE.Mesh(padGeo, footMat));
    const boss = new THREE.Mesh(bossGeo, grey); boss.position.set(0.156, 0.045, 0); f.add(boss);
    for (const hz of [0.013, -0.013]) {
      const hex = new THREE.Mesh(hexGeo, screwMat);
      hex.position.set(0.176 + sn.x * 0.004, 0.044 + sn.y * 0.004, hz); hex.rotation.z = -Math.atan2(sn.x, sn.y); f.add(hex);
    }
    for (const [r, z] of [[0.236, 0.011], [0.236, -0.011], [0.266, 0]]) { const sc = new THREE.Mesh(screwGeo, screwMat); sc.position.set(r, 0.0068, z); f.add(sc); } // on the pad top (1.4 mm above the strap)
    const bead = new THREE.Mesh(beadGeo, seal); bead.name = 'rayzarSealant'; f.add(bead);
    f.traverse((o) => { o.userData.foot = o.isMesh && o !== boss; });
  }
  g.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = o.name !== 'rayzarEmboss'; } });
  return g;
}

export function buildRoof(app, group) {
  const R = new THREE.Group(); R.name = 'roofHardware';
  group.add(R);
  const at = (obj, x, z, lift = 0) => { R.add(place(obj, x, z, lift)); return obj; };
  // the deck between the AC and the panels is smooth: the light stripes there in 5614 are sun between the panels, not ribs (user)
  // three 200 W panels: one level across the gable behind the AC, two long ones beside it that hang down toward the outside (5546, 2824, 9458, 1518)
  const Q = OPENINGS.roof.panels, S = Q.side, zS = (S.inner[0] + S.outer[0]) / 2, yS = (S.inner[1] + S.outer[1]) / 2, lean = Math.atan2(S.inner[1] - S.outer[1], S.outer[0] - S.inner[0]);
  const panel = (long, x, z, feet, y, tilt = 0, pitch = 0) => { const p = solarPanel(long, new THREE.Vector3(x, y, z), feet, tilt, pitch), turn = (a, b, c, w) => p.quaternion.premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(a, b, c), w)); p.position.set(x, y, z); turn(1, 0, 0, tilt); turn(0, 0, 1, pitch); R.add(p); return p; };
  const xA = OPENINGS.roof.ac.shroudX, e = PW / 2 + 0.03, l = PL / 2 + 0.03;          // panels hug the AC as in photos 5614 / 6251
  const xR0 = Q.cross.x;
  const p1 = panel(false, xR0, -0.01, [[-e, -0.56], [-e, 0.52], [e, -0.56], [e, 0.30]], Q.cross.y);      // rear, transverse; the cables run in the gap behind the AC
  const p2 = panel(true, S.x, -zS, [[-e, 0.62], [-e, -0.60]], yS, -lean, S.pitch);                         // driver side: feet on the inboard edge
  const p3 = panel(true, S.x, zS, [[e, 0.62], [e, -0.60]], yS, lean, S.pitch);                            // passenger side
  // cabling behind the AC (6251): black leads with their plugs tied together, a red/black pair on to the passenger panel and the vent
  const blk = hwMat('wireBlack', () => new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.6 })), red = hwMat('wireRed', () => new THREE.MeshStandardMaterial({ color: 0x8e1512, roughness: 0.55 }));
  const xg = (xA - 0.555 + xR0 + PW / 2) / 2;                       // in the gap, near the panel
  const W3 = (pts, m, r = 0.0042) => {      // [x, height above the roof, z]: laid along the roof point by point, down its step too
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), n = Math.ceil(c.getLength() / 0.012), P = c.getSpacedPoints(n);
    R.add(tube(P.map(({ x, y, z }) => [x, roofYAt(x, z) + Math.max(0, y) + (r - 0.0004) / Math.cos(Math.atan((roofYAt(x, z + 0.004) - roofYAt(x, z - 0.004)) / 0.008)), z]), r, m, { segments: n * 2, radial: 6 })); };
  W3([[xg + 0.10, 0.005, -0.58], [xg + 0.07, 0.010, -0.51], [xg + 0.01, 0, -0.36], [xg - 0.005, 0.004, -0.18], [xg, 0.010, -0.02]], blk);
  W3([[xg - 0.24, 0.024, -0.47], [xg - 0.18, 0.012, -0.42], [xg - 0.10, 0, -0.33], [xg - 0.035, 0, -0.24], [xg + 0.012, 0, -0.14], [xg + 0.008, 0.008, 0.02]], blk);      // down from the rear panel's underside, out in a bow to the clip (6251)
  W3([[xg - 0.24, 0.024, -0.41], [xg - 0.18, 0.012, -0.36], [xg - 0.09, 0, -0.27], [xg - 0.030, 0, -0.20], [xg + 0.020, 0.006, -0.10], [xg + 0.004, 0.016, 0.04]], blk);
  for (const [dx, dy, dz] of [[-0.008, 0.010, 0.03], [0.010, 0.011, 0.05], [0.000, 0.0244, 0.04], [-0.006, 0.010, 0.14], [0.012, 0.011, 0.16]]) { at(new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.085, 10).rotateX(Math.PI / 2), blk), xg + dx, dz, dy - 0.0018); }
  W3([[xg, 0.012, 0.18], [xg + 0.012, 0.003, 0.30], [xg + 0.03, 0.002, 0.44], [xg + 0.05, 0.006, 0.60], [xg - 0.02, 0, 0.74], [xg - 0.10, 0, 0.88], [xg - 0.19, 0, 0.94]], blk);
  W3([[xg + 0.008, 0.012, 0.18], [xg + 0.022, 0.003, 0.30], [xg + 0.04, 0.002, 0.44], [xg + 0.062, 0.006, 0.60], [xg - 0.008, 0, 0.74], [xg - 0.09, 0, 0.89], [xg - 0.19, 0, 0.96]], red);
  for (const [dx, dz] of [[0.004, -0.17], [0.026, 0.37]]) { at(rbox(0.030, 0.012, 0.018, mat('plasticWhite'), { r: 0.003 }), xg + dx, dz, 0.0055); }   // stick-on cable clips
  // Winegard RayZar Automatic OTA antenna (_assets/ref_rayzar_automatic.png,
  // roof photos 5614 / 6251): on the roof just behind the Heki, centred.
  const A = OPENINGS.roof.antenna; lieOnRoof(at(rayzar(), A.x, A.z, 0.0005), { full: 0.010, none: 0.068, only: (o) => o.userData.foot });      // the dish stands level on the ridge, its feet reach down to the roof on both sides (6251)
  // antenna lead: white, into a capped gland beside the base (6251)
  { const dx = A.x - 1.10, dz = A.z + 0.03, ax = 0.93 + dx, az = -0.27 + dz, gl = lathe([[0.022, 0], [0.020, 0.006], [0.012, 0.010], [0.012, 0.034], [0.015, 0.036], [0.015, 0.046], [0, 0.048]], mat('plasticWhite'), { segments: 18 }); at(gl, ax, az, 0);
    const P = (x, h, z) => [x + dx, roofYAt(x + dx, z + dz) + h, z + dz]; R.add(tube([P(0.99, 0.03, -0.14), P(0.95, 0.004, -0.13), P(0.90, 0.003, -0.18), P(0.89, 0.004, -0.24), P(0.93, 0.012, -0.27)], 0.003, mat('plasticWhite'), { segments: 32, radial: 6 })); }
  const fv = OPENINGS.roof.fridgeVent; lieOnRoof(at(fridgeVent(), fv.x, fv.z, 0), { full: 0.006 });
  // plumbing vents: driver rear corner, beside the rear panel's driver end, and off the passenger panel's front corner (5614)
  OPENINGS.roof.vents.forEach(([x, z], i) => lieOnRoof(at(ventCap(2 + i * 3), x, z)));
  R.traverse((o) => { if (o.isMesh && o.name !== 'rayzarEmboss') o.castShadow = true; });
  return { panels: [p1, p2, p3] };
}
