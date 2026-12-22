// Roof hardware: 3×200 W solar panels on Z-brackets with cabling, Winegard
// RayZar Automatic TV antenna, fridge roof vent, plumbing vent caps,
// solar cable entry gland. Placement from photos 5614 / 6251 / 2772.
import * as THREE from 'three';
import { CAMPER, OPENINGS, xr } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, lathe, tube } from '../../core/geom.js';
import { roofYAt, roofSlopeAt } from './shell.js';

let cellTex = null;
function solarTexture() {
  if (cellTex) return cellTex;
  const c = document.createElement('canvas'); c.width = 512; c.height = 1024;
  const g = c.getContext('2d');
  // white backsheet shows as thin lines between the cells and as small
  // diamonds where four chamfered mono-cell corners meet
  g.fillStyle = '#c9ced5'; g.fillRect(0, 0, 512, 1024);
  const cols = 6, rows = 12, gap = 3, ch = 3.5;
  const cw = 512 / cols, chh = 1024 / rows;
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const x = i * cw + gap / 2, y = j * chh + gap / 2, w = cw - gap, h = chh - gap;
    const gr = g.createLinearGradient(x, y, x + w, y + h);
    gr.addColorStop(0, '#142c58'); gr.addColorStop(1, '#0b1832');
    g.fillStyle = gr;
    g.beginPath(); g.moveTo(x + ch, y); g.lineTo(x + w - ch, y); g.lineTo(x + w, y + ch); g.lineTo(x + w, y + h - ch); g.lineTo(x + w - ch, y + h);
    g.lineTo(x + ch, y + h); g.lineTo(x, y + h - ch); g.lineTo(x, y + ch); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(185,195,210,0.22)'; g.lineWidth = 1;
    for (let k = 1; k < 4; k++) { g.beginPath(); g.moveTo(x + w * k / 4, y); g.lineTo(x + w * k / 4, y + h); g.stroke(); }
  }
  cellTex = new THREE.CanvasTexture(c); cellTex.colorSpace = THREE.SRGBColorSpace; cellTex.anisotropy = 8;
  return cellTex;
}

function solarPanel(longAlongX, at) {
  const g = new THREE.Group();
  const L = 1.47, W = 0.67, T = 0.035;
  const cells = new THREE.Mesh(new THREE.PlaneGeometry(W - 0.02, L - 0.02), new THREE.MeshPhysicalMaterial({ map: solarTexture(), roughness: 0.12, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03, envMapIntensity: 1.3 }));
  cells.rotation.x = -Math.PI / 2;
  cells.position.y = T / 2 + 0.003;
  g.add(cells);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(W, T, L), mat('trimAluminum'));
  g.add(frame);
  const back = new THREE.Mesh(new THREE.BoxGeometry(W - 0.03, 0.002, L - 0.03), new THREE.MeshStandardMaterial({ color: 0xe8e8e8 }));
  back.position.y = -T / 2 - 0.004; g.add(back);
  // Z-brackets: each foot reaches down to the roof under it (plateau or side shelf)
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const px = sx * (W / 2 - 0.05), pz = sz * (L / 2 - 0.1);
    const wx = at.x + (longAlongX ? pz : px), wz = at.z + (longAlongX ? -px : pz);
    const len = Math.max(0.03, at.y - T / 2 - roofYAt(wx, wz));
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.04, len + 0.004, 0.03), mat('trimAluminum'));
    b.position.set(px, -T / 2 - len / 2 + 0.002, pz); g.add(b);
    const foot = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.006, 0.05), mat('trimAluminum'));
    foot.position.set(px, -T / 2 - len + 0.004, pz); g.add(foot);
  }
  // junction box
  const jb = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.02, 0.12), mat('plasticBlack'));
  jb.position.set(0, -T / 2 - 0.012, L / 2 - 0.2); g.add(jb);
  if (longAlongX) g.rotation.y = Math.PI / 2;
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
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
  const g = new THREE.Group(); g.name = 'tvAntenna';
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
  }
  g.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = o.name !== 'rayzarEmboss'; } });
  return g;
}

export function buildRoof(app, group) {
  const R = new THREE.Group(); R.name = 'roofHardware';
  group.add(R);
  const at = (obj, x, z, lift = 0) => {
    obj.position.set(x, roofYAt(x, z) + lift, z);
    obj.rotation.z = roofSlopeAt(x, z);
    R.add(obj);
    return obj;
  };
  // three 200 W panels at one common height just above the plateau
  const yP = roofYAt(0, 0) + 0.068;
  const panel = (long, x, z) => { const p = solarPanel(long, new THREE.Vector3(x, yP, z)); p.position.set(x, yP, z); R.add(p); return p; };
  const xA = OPENINGS.roof.ac.x;          // panels hug the AC as in photos 5614 / 6251
  const p1 = panel(false, xA - 0.88, -0.06);   // rear, transverse, right behind the AC shroud
  const p2 = panel(true, xA + 0.21, -0.79);    // driver side — same front/back edges as the passenger one
  const p3 = panel(true, xA + 0.21, 0.79);     // passenger side
  // cabling to entry gland near the AC
  const gland = rbox(0.12, 0.05, 0.1, mat('plasticWhite'), { r: 0.015 });
  at(gland, -0.72, 0.52, 0.025);
  const wire = new THREE.MeshStandardMaterial({ color: 0x0c0c0c, roughness: 0.6 });
  const y0 = roofYAt(-0.7) + 0.012;
  R.add(tube([[-0.98, y0 + 0.03, 0.55], [-0.85, y0, 0.56], [-0.72, y0 + 0.02, 0.52]], 0.005, wire));
  R.add(tube([[-0.3, y0 + 0.03, -0.55], [-0.5, y0, -0.45], [-0.72, y0 + 0.02, 0.48]], 0.005, wire));
  R.add(tube([[0.35, y0 + 0.03, 0.55], [-0.2, y0, 0.58], [-0.68, y0 + 0.02, 0.54]], 0.005, wire));
  // Winegard RayZar Automatic OTA antenna (_assets/ref_rayzar_automatic.png,
  // roof photos 5614 / 6251): on the roof just behind the Heki, centred.
  at(rayzar(), 1.10, -0.03, 0.0005);
  // fridge roof vent (long low hump along X, passenger side)
  const fv = OPENINGS.roof.fridgeVent;
  const vent = new THREE.Group();
  const prof = [[0, 0], [0.07, 0], [0.065, 0.05], [0.04, 0.08], [0, 0.085]];
  const half = lathe(prof.map(([r, y]) => [r, y]), mat('plasticWhite'), { segments: 24 });
  half.scale.set(1, 1, 1);
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.42, 6, 16), mat('plasticWhite'));
  body.rotation.z = Math.PI / 2; body.scale.set(1, 1, 0.9); body.position.y = 0.02;
  vent.add(body);
  for (let i = 0; i < 6; i++) { const slot = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.02, 0.1), new THREE.MeshStandardMaterial({ color: 0x9fa2a6 })); slot.position.set(-0.17 + i * 0.07, 0.07, 0); vent.add(slot); }
  at(vent, fv.x, fv.z, 0.0);
  // plumbing vent caps
  for (const [x, z] of [[xr(8), -0.98], [xr(46), -0.32], [xr(118), 0.98]]) {
    const cap = lathe([[0, 0], [0.04, 0], [0.04, 0.03], [0.05, 0.04], [0.045, 0.06], [0.02, 0.075], [0, 0.078]], mat('plasticWhite'), { segments: 20 });
    at(cap, x, z, -0.005);
  }
  R.traverse((o) => { if (o.isMesh && o.name !== 'rayzarEmboss') o.castShadow = true; });
  return { panels: [p1, p2, p3] };
}
