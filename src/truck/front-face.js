// 2023+ Super Duty Lariat front face (photo 9575): one continuous bright-chrome
// "mask" that frames the grille AND both headlamps, a gloss-black 3D honeycomb
// insert with staggered chrome dashes, the big Ford oval, black inner lamp bezels
// with a mesh slot, LED "C-clamp" headlamps (an E opening toward the grille, two
// reflector/projector pockets, amber side marker), and the multi-faceted chrome
// bumper with a stepped centre, black centre opening + tow hooks, rectangular LED
// fogs in black pockets, parking sensors and a black lower air dam.
// World frame: +X forward, +Y up, +Z passenger side.
import * as THREE from 'three';
import { D } from './dims.js';
import { TM, fordOvalMat, plateMat } from './mats.js';
import { patch } from './loft.js';
import { roundedRectShape, frameGeometry } from '../core/geom.js';
import { slab, roundedBoxGeo } from './body-cab.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const once = new Map();
const mats = {
  honey: () => once.get('honey') || once.set('honey', new THREE.MeshStandardMaterial({ color: 0x080809, roughness: 0.42, metalness: 0.1, envMapIntensity: 0.35 })).get('honey'),
  recess: () => once.get('recess') || once.set('recess', new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9 })).get('recess'),
  guide: () => once.get('guide') || once.set('guide', new THREE.MeshPhysicalMaterial({ color: 0xdfe4ea, roughness: 0.25, transmission: 0, clearcoat: 1 })).get('guide'),
  reflDS: () => once.get('reflDS') || once.set('reflDS', (() => { const m = TM.reflector().clone(); m.side = THREE.DoubleSide; return m; })()).get('reflDS'),
  sensor: () => once.get('sensor') || once.set('sensor', new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.35, metalness: 0.4 })).get('sensor'),
  slotMesh: () => {
    if (once.get('slot')) return once.get('slot');
    const c = document.createElement('canvas'); c.width = 64; c.height = 64; const g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#000';
    for (let y = 0; y < 2; y++) for (let x = 0; x < 2; x++) { g.beginPath(); const cx = 16 + x * 32 + (y % 2) * 16, cy = 16 + y * 32; g.moveTo(cx, cy - 11); g.lineTo(cx + 11, cy); g.lineTo(cx, cy + 11); g.lineTo(cx - 11, cy); g.closePath(); g.fill(); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 18);
    return once.set('slot', new THREE.MeshStandardMaterial({ color: 0x111112, roughness: 0.4, metalness: 0.4, alphaMap: t, alphaTest: 0.5, side: THREE.DoubleSide })).get('slot');
  },
};

/** Grid surface with per-row functions; rows/cols given explicitly; skip(zMid, yMid) drops quads. */
function grid(zs, rows, f, { skip = null, flip = false } = {}) {
  const nu = zs.length, nv = rows.length, pos = new Float32Array(nu * nv * 3);
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const p = f(zs[i], rows[j](zs[i])); pos.set(p, (j * nu + i) * 3); }
  const idx = [];
  for (let j = 0; j < nv - 1; j++) for (let i = 0; i < nu - 1; i++) {
    const zm = (zs[i] + zs[i + 1]) / 2, ym = (rows[j](zm) + rows[j + 1](zm)) / 2;
    if (skip && skip(zm, ym)) continue;
    const a = j * nu + i, b = a + 1, c = a + nu + 1, d = a + nu;
    if (flip) idx.push(a, d, b, b, d, c); else idx.push(a, b, d, b, c, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
const sortedUnique = (a) => [...new Set(a.map((v) => +v.toFixed(5)))].sort((p, q) => p - q);

export function buildFrontFace(root, out) {
  const chrome = TM.chrome(), chromeDS = TM.chromeDS(), gloss = TM.gloss(), texBlack = TM.texBlackDS();
  const g = new THREE.Group(); g.name = 'frontFace'; root.add(g);
  out.lamps.low = []; out.lamps.high = []; out.lamps.drl = []; out.lamps.turnF = []; out.lamps.fog = [];

  // ============================================================ CHROME MASK
  // One rounded-rect ring around grille + both lamps (outer z ±0.995, y 0.80–1.345),
  // rounded cross-section ~3.5 cm proud of the insert, curving back at the corners.
  const MY = (0.80 + 1.345) / 2;
  const outer = { a: 0.995, b: (1.345 - 0.80) / 2, r: 0.075 }, inner = { a: 0.935, b: (1.268 - 0.848) / 2, r: 0.04, cy: (1.268 + 0.848) / 2 };   // heavy top bar (~7.7 cm), lower bar ~4.8 cm (9575)
  const rr = ({ a, b, r }, t, cy = MY) => {      // t ∈ [0,1) around a rounded rectangle, matched segment-by-segment
    const segs = [[0.30, 'top'], [0.05, 'c1'], [0.10, 'right'], [0.05, 'c2'], [0.30, 'bottom'], [0.05, 'c3'], [0.10, 'left'], [0.05, 'c4']];
    let acc = 0;
    for (const [len, k] of segs) {
      if (t <= acc + len + 1e-9) {
        const u = (t - acc) / len;
        switch (k) {
          case 'top': return [-(a - r) + 2 * (a - r) * u, cy + b];
          case 'c1': { const q = Math.PI / 2 - u * Math.PI / 2; return [a - r + r * Math.cos(q), cy + b - r + r * Math.sin(q)]; }
          case 'right': return [a, cy + (b - r) - 2 * (b - r) * u];
          case 'c2': { const q = -u * Math.PI / 2; return [a - r + r * Math.cos(q), cy - b + r + r * Math.sin(q)]; }
          case 'bottom': return [(a - r) - 2 * (a - r) * u, cy - b];
          case 'c3': { const q = -Math.PI / 2 - u * Math.PI / 2; return [-a + r + r * Math.cos(q), cy - b + r + r * Math.sin(q)]; }
          case 'left': return [-a, cy - (b - r) + 2 * (b - r) * u];
          default: { const q = Math.PI - u * Math.PI / 2; return [-a + r + r * Math.cos(q), cy + b - r + r * Math.sin(q)]; }
        }
      }
      acc += len;
    }
    return [-(a - r), cy + b];
  };
  const X0 = 5.334;
  const wrapF = (z) => 0.075 * Math.pow(ss(0.80, 1.0, Math.abs(z)), 1.4) + 0.008 * z * z;
  const ts = [];
  const segN = [120, 10, 24, 10, 120, 10, 24, 10], segL = [0.30, 0.05, 0.10, 0.05, 0.30, 0.05, 0.10, 0.05];
  { let acc = 0; segN.forEach((n, k) => { for (let i = 0; i < n; i++) ts.push(acc + (segL[k] * i) / n); acc += segL[k]; }); ts.push(1); }
  // across the band: inner wall (back), rounded face, outer wall (back)
  const vs = [[-0.04, 0], [-0.012, 0], [0, 0.004], [0.04, 0.02], [0.1, 0.03], [0.25, 0.036], [0.5, 0.038], [0.75, 0.036], [0.9, 0.03], [0.96, 0.02], [1, 0.004], [1.012, 0], [1.04, 0]];
  const mpos = new Float32Array(ts.length * vs.length * 3);
  ts.forEach((t, i) => {
    const pi = rr(inner, t, inner.cy), po = rr(outer, t);
    vs.forEach(([v, h], j) => {
      const vv = Math.min(1, Math.max(0, v)), back = v < 0 ? -v : v > 1 ? v - 1 : 0;
      const z = pi[0] + (po[0] - pi[0]) * vv, y = pi[1] + (po[1] - pi[1]) * vv;
      mpos.set([X0 + h - back * 0.9 - wrapF(z), y, z], (j * ts.length + i) * 3);
    });
  });
  const midx = [];
  for (let j = 0; j < vs.length - 1; j++) for (let i = 0; i < ts.length - 1; i++) { const a = j * ts.length + i, b = a + 1, c = a + ts.length + 1, d = a + ts.length; midx.push(a, d, b, b, d, c); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('position', new THREE.BufferAttribute(mpos, 3)); mg.setIndex(midx); mg.computeVertexNormals();
  const mask = new THREE.Mesh(mg, chromeDS); mask.name = 'grilleMask'; mask.castShadow = true; g.add(mask);

  // ======================================================== HONEYCOMB INSERT
  const IW = 0.505, IY0 = 0.84, IY1 = 1.276, YC = 1.058;
  const recess = new THREE.Mesh(new THREE.BoxGeometry(0.02, IY1 - IY0, 2 * IW + 0.03), mats.recess()); recess.name = 'grilleRecess';
  recess.position.set(5.255, (IY0 + IY1) / 2, 0); g.add(recess);
  const rad = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.42, 1.0), new THREE.MeshStandardMaterial({ color: 0x1b1c1d, roughness: 0.55, metalness: 0.5 }));
  rad.name = 'radiatorCore'; rad.position.set(5.275, YC, 0); g.add(rad);
  const cw = 0.0725, ch = 0.06, hw = cw * 4 / 3;            // elongated hexes (≈1.6:1), columns staggered half a pitch
  const edges = new Map(), cells = [];
  for (let k = -7; k <= 7; k++) for (let j = -5; j <= 5; j++) {
    const cz = k * cw, cy = YC + (j + (Math.abs(k) % 2 ? 0.5 : 0)) * ch;
    if (Math.abs(cz) > IW + 0.06 || cy < IY0 - 0.05 || cy > IY1 + 0.05) continue;
    cells.push([cz, cy]);
    const P = [[cz - hw / 2, cy], [cz - hw / 4, cy + ch / 2], [cz + hw / 4, cy + ch / 2], [cz + hw / 2, cy], [cz + hw / 4, cy - ch / 2], [cz - hw / 4, cy - ch / 2]];
    for (let e = 0; e < 6; e++) {
      const p = P[e], q = P[(e + 1) % 6];
      const key = [p, q].map((v) => v.map((n) => Math.round(n * 1e4)).join(',')).sort().join('|');
      if (!edges.has(key)) edges.set(key, [p, q, e]);
    }
  }
  const keep = [...edges.values()].filter(([p, q]) => { const mz = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; return Math.abs(mz) < IW + 0.02 && my > IY0 - 0.02 && my < IY1 + 0.02; });
  const strip = new THREE.BoxGeometry(1, 0.006, 0.026);       // x: length (mapped to the edge), y: in-plane width, z: depth
  const honey = new THREE.InstancedMesh(strip, mats.honey(), keep.length); honey.name = 'grilleHoneycomb';
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), e3 = new THREE.Euler(), s3 = new THREE.Vector3(), p3 = new THREE.Vector3();
  keep.forEach(([p, q, e], i) => {
    const dz = q[0] - p[0], dy = q[1] - p[1], len = Math.hypot(dz, dy);
    // strip local frame: x along the edge (in the z-y plane), z = depth (world -x); tilt about the edge for angular facets
    const ang = Math.atan2(dy, -dz);
    e3.set(0, 0, 0); q4.setFromEuler(e3);
    const base = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0));     // local z → world x
    const rot = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), ang);
    const tilt = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), (e % 2 ? 1 : -1) * 0.0);
    q4.copy(base).multiply(rot).multiply(tilt);
    p3.set(5.311 - 0.012 * (p[0] * p[0] + q[0] * q[0]) / 2, (p[1] + q[1]) / 2, (p[0] + q[0]) / 2);
    s3.set(len + 0.006, 1, 1);
    m4.compose(p3, q4, s3); honey.setMatrixAt(i, m4);
  });
  honey.castShadow = true; g.add(honey);
  // chrome dashes at the cell centres (skip under the oval)
  // chrome dashes: 3 columns per side (0.145 m pitch), 5 rows; only above/below the oval in the inner columns (9575)
  const dashPos = [];
  for (const z of [-0.3625, -0.2175, -0.0725, 0.0725, 0.2175, 0.3625]) for (let j = -2; j <= 2; j++) if (Math.abs(z) > 0.2 || Math.abs(j) === 2) dashPos.push([z, YC + j * 0.06]);
  const dashes = new THREE.InstancedMesh(roundedBoxGeo(0.009, 0.05, 0.012, 0.0045), chrome, dashPos.length); dashes.name = 'grilleDashes';
  dashPos.forEach(([z, y], i) => { m4.compose(p3.set(5.333 - 0.012 * z * z, y, z), q4.setFromEuler(e3.set(Math.PI / 2, 0, 0)), s3.set(1, 1, 1)); dashes.setMatrixAt(i, m4); });
  g.add(dashes);
  // Ford oval (≈1/4 of the grille width) on a dark mount, chrome rim
  const mountGeo = new THREE.CylinderGeometry(0.15, 0.15, 0.03, 64); mountGeo.rotateZ(Math.PI / 2); mountGeo.scale(1, 0.41, 1);
  const ovalMount = new THREE.Mesh(mountGeo, mats.recess()); ovalMount.name = 'ovalMount'; ovalMount.position.set(5.345, YC, 0); g.add(ovalMount);
  const oval = new THREE.Mesh(new THREE.CircleGeometry(0.148, 64), fordOvalMat()); oval.name = 'fordOval';
  oval.scale.set(1, 0.41, 1); oval.rotation.y = Math.PI / 2; oval.position.set(5.3625, YC, 0); g.add(oval);
  const rimPts = []; for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2; rimPts.push(new THREE.Vector3(0, Math.sin(a) * 0.152 * 0.41, Math.cos(a) * 0.152)); }
  const rim = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(rimPts, true), 96, 0.0095, 12, true), chrome); rim.name = 'fordOvalRim';
  rim.position.set(5.358, YC, 0); g.add(rim);

  // ================================================= INNER BEZELS + HEADLAMPS
  for (const s of [1, -1]) {
    const L = new THREE.Group(); L.name = s > 0 ? 'headlampR' : 'headlampL'; if (s < 0) L.scale.z = -1; g.add(L);   // right-side convention
    const face = (x) => { const f = new THREE.Group(); f.rotation.y = Math.PI / 2; f.position.x = x; L.add(f); return f; }; // local x = -z
    // inner bezel: gloss-black panel with a vertical fine-mesh slot
    const bz = face(5.338);
    const bs = roundedRectShape(0.113, 0.42, 0.022, { cx: -0.5615, cy: 1.072 });
    bs.holes.push(roundedRectShape(0.042, 0.28, 0.012, { cx: -0.558, cy: 1.072, path: true }));
    const bezel = slab(bs, 0.024, 0.004, gloss, 2); bezel.name = 'lampInnerBezel'; bz.add(bezel);
    const slotM = new THREE.Mesh(new THREE.PlaneGeometry(0.046, 0.284), mats.slotMesh()); slotM.name = 'bezelSlotMesh';
    slotM.rotation.y = Math.PI / 2; slotM.position.set(5.322, 1.072, 0.558); L.add(slotM);
    const slotBack = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.29), mats.recess()); slotBack.rotation.y = Math.PI / 2; slotBack.position.set(5.30, 1.072, 0.558); L.add(slotBack);
    // housing (black, deep) + chrome reflector backs in the two pockets
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.43, 0.31), TM.housingBlack()); housing.name = 'headlampHousing';
    housing.position.set(5.24, 1.072, 0.778); L.add(housing);
    const refl = TM.reflector();
    const reflDS = mats.reflDS();
    for (const [y0, y1] of [[1.092, 1.224], [0.894, 1.032]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.004, y1 - y0, 0.27), refl); b.name = 'lampReflectorBack';
      b.position.set(5.274, (y0 + y1) / 2, 0.765); L.add(b);
    }
    // "C-clamp" LED light guide: an E opening toward the grille (outboard spine + 3 bars)
    const bars = [[0.866, 0.922, 0.858, 1.262], [0.632, 0.922, 1.224, 1.262], [0.62, 0.922, 1.032, 1.092], [0.646, 0.922, 0.858, 0.894]];   // spine, top, thick middle, bottom
    bars.forEach(([z0, z1, y0, y1], i) => {
      const c = new THREE.Mesh(roundedBoxGeo(0.03, y1 - y0, z1 - z0, 0.008), chrome); c.name = 'drlBarChrome';
      c.position.set(5.30, (y0 + y1) / 2, (z0 + z1) / 2); L.add(c);
      const gd = new THREE.Mesh(roundedBoxGeo(0.006, y1 - y0 - 0.009, z1 - z0 - 0.009, 0.0025), mats.guide()); gd.name = 'drlGuide';
      gd.position.set(5.3165, (y0 + y1) / 2, (z0 + z1) / 2); L.add(gd);
      out.lamps.drl.push(gd);
      void i;
    });
    // upper pocket: LED low-beam reflector module — three chrome bowls with dark emitters
    // upper pocket: wide LED projector — chrome reflector bowl with a clear lens bar
    for (const [zc, w] of [[0.75, 0.23]]) {                             // one wide chrome reflector (no round dots)
      const bowl = new THREE.Mesh(new THREE.SphereGeometry(0.05, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), reflDS); bowl.name = 'lowBeamBowl';
      bowl.scale.set(0.9, 0.45, w / 0.1); bowl.rotation.z = Math.PI / 2; bowl.position.set(5.276, 1.158, zc); L.add(bowl);
    }
    const em = new THREE.Mesh(roundedBoxGeo(0.005, 0.014, 0.2, 0.004), null); em.name = 'lowBeamLED';   // LED emitter strip above the bowls
    em.position.set(5.3, 1.212, 0.745); L.add(em); out.lamps.low.push(em);
    // lower pocket: rectangular high-beam projector (chrome bezel + dark lens)
    const pj = new THREE.Mesh(frameGeometry(0.17, 0.095, 0.016, 0.022, { r: 0.016 }), refl); pj.name = 'highBeamBezel';
    pj.rotation.y = Math.PI / 2; pj.position.set(5.292, 0.963, 0.775); L.add(pj);
    const hb = new THREE.Mesh(new THREE.SphereGeometry(0.042, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), reflDS); hb.name = 'highBeamBowl';
    hb.scale.set(1.05, 0.5, 1.6); hb.rotation.z = Math.PI / 2; hb.position.set(5.274, 0.963, 0.775); L.add(hb);
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.014, 0.12), null); hl.name = 'highBeamLED';
    hl.position.set(5.297, 1.012, 0.775); L.add(hl); out.lamps.high.push(hl);
    // amber side marker / turn strip wrapping the outboard corner
    const am = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.006), null); am.name = 'sideMarkerAmber';
    am.position.set(5.282, 1.06, 1.0); L.add(am); out.lamps.turnF.push(am);
    // clear outer lens over the lamp
    const lens = new THREE.Mesh(patch((u, v) => { const z = 0.626 + u * 0.306, y = 0.848 + v * 0.42; return [5.338 - 0.02 * u * u, y, z]; }, 10, 6, { flip: true }), TM.lensClear());
    lens.name = 'headlampLens'; L.add(lens);
  }

  // ============================================================ FRONT BUMPER
  const wrapB = (z) => 0.17 * Math.pow(ss(0.72, 1.03, Math.abs(z)), 1.6);
  const prof = [[0.795, 5.392], [0.790, 5.418], [0.782, 5.432], [0.770, 5.440], [0.745, 5.446], [0.72, 5.446], [0.71, 5.441], [0.704, 5.432], [0.70, 5.418], [0.694, 5.413], [0.60, 5.417], [0.56, 5.420], [0.53, 5.418], [0.51, 5.412], [0.50, 5.401], [0.49, 5.392], [0.476, 5.384], [0.466, 5.37]];
  const xProf = (y) => { for (let i = 1; i < prof.length; i++) if (y >= prof[i][0]) { const [y0, x0] = prof[i - 1], [y1, x1] = prof[i]; return x1 + (x0 - x1) * (y - y1) / (y0 - y1); } return prof[prof.length - 1][1]; };
  const yBot = (z) => { const a = Math.abs(z); return a < 0.2 ? 0.468 : a < 0.26 ? 0.468 + 0.062 * ss(0.2, 0.26, a) : a < 0.58 ? 0.53 : 0.53 - 0.03 * ss(0.58, 0.62, a); };   // stepped-down centre under the plate
  const zs = sortedUnique([...Array.from({ length: 104 }, (_, i) => -1.03 + (2.06 * i) / 103), ...[0.2, 0.23, 0.26, 0.58, 0.6, 0.62, 0.64, 0.93].flatMap((v) => [v, -v])]);
  const fixedY = [0.795, 0.79, 0.782, 0.77, 0.758, 0.745, 0.732, 0.72, 0.71, 0.704, 0.70, 0.694, 0.68, 0.665, 0.645, 0.625, 0.60, 0.575, 0.56, 0.545, 0.535];
  const rows = [...fixedY.map((y) => () => y), ...[0.25, 0.5, 0.75, 1].map((k) => (z) => 0.535 + (yBot(z) - 0.535) * k)];
  const inOpening = (z, y) => Math.abs(z) < 0.58 && y > 0.575 && y < 0.694;
  const inFog = (z, y) => Math.abs(z) > 0.64 && Math.abs(z) < 0.93 && y > 0.535 && y < 0.665;
  const bumper = new THREE.Mesh(grid(zs, rows, (z, y) => [xProf(y) - wrapB(z), y, z], { skip: (z, y) => inOpening(z, y) || inFog(z, y), flip: true }), chromeDS);
  bumper.name = 'frontBumperChrome'; bumper.castShadow = true; g.add(bumper);
  for (const s of [1, -1]) {   // end caps close the chrome profile behind the wheel-side corners
    const pts = [...fixedY, 0.52, 0.50].map((y) => new THREE.Vector2(xProf(y) - wrapB(1.03), y));
    pts.push(new THREE.Vector2(5.255, 0.50), new THREE.Vector2(5.255, 0.795));
    const cap = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)), chromeDS); cap.name = 'bumperEndCap';
    cap.position.z = s * 1.03; g.add(cap);
  }
  // openings: black walls going back + recessed backs
  const wallStrip = (pts, name) => { const m = new THREE.Mesh(pts, texBlack); m.name = name; g.add(m); return m; };
  const xF = (z, y) => xProf(y) - wrapB(z);
  // centre opening (tow hooks visible behind)
  for (const [y, n] of [[0.694, 'top'], [0.575, 'bottom']]) wallStrip(patch((u, v) => { const z = -0.58 + 1.16 * u; return [xF(z, y) - 0.05 * v, y, z]; }, 30, 1), 'openingWall_' + n);
  for (const s of [1, -1]) wallStrip(patch((u, v) => { const y = 0.575 + 0.119 * u; return [xF(0.58, y) - 0.05 * v, y, s * 0.58]; }, 4, 1), 'openingWall_side');
  const oBack = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.125, 1.17), texBlack); oBack.name = 'openingBack';
  oBack.position.set(5.36, 0.6345, 0); g.add(oBack);
  for (const s of [1, -1]) {
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.011, 10, 24, Math.PI * 1.35), gloss); hook.name = 'towHook';
    hook.position.set(5.39, 0.628, s * 0.42); hook.rotation.y = Math.PI / 2; hook.rotation.z = -Math.PI / 2 - 0.2; g.add(hook);
    const hb = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.05, 0.035), gloss); hb.name = 'towHookMount'; hb.position.set(5.372, 0.628, s * 0.42); g.add(hb);
  }
  // fog pockets: black walls + back, rectangular LED fog module inside
  for (const s of [1, -1]) {
    const zA = 0.64, zB = 0.93;
    for (const [y, n] of [[0.665, 'top'], [0.535, 'bottom']]) wallStrip(patch((u, v) => { const z = s * (zA + (zB - zA) * u); return [xF(z, y) - 0.035 * v, y, z]; }, 16, 1), 'fogWall_' + n);
    for (const z of [zA, zB]) wallStrip(patch((u, v) => { const y = 0.535 + 0.13 * u; return [xF(z, y) - 0.035 * v, y, s * z]; }, 4, 1), 'fogWall_side');
    const back = new THREE.Mesh(patch((u, v) => { const z = s * (zA + (zB - zA) * u), y = 0.535 + 0.13 * v; return [xF(z, y) - 0.035, y, z]; }, 16, 4, { flip: s < 0 }), texBlack);
    back.name = 'fogPocketBack'; g.add(back);
    const fz = 0.74, wz = (wrapB(fz + 0.01) - wrapB(fz - 0.01)) / 0.02;
    const fogHousing = new THREE.Mesh(roundedBoxGeo(0.014, 0.05, 0.12, 0.006), refl()); fogHousing.name = 'fogHousing';
    fogHousing.rotation.y = -s * Math.atan(wz); fogHousing.position.set(xF(fz, 0.60) - 0.03, 0.60, s * fz); g.add(fogHousing);
    const fog = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.026, 0.085), null); fog.name = 'fogLens';
    fog.rotation.y = -s * Math.atan(wz); fog.position.set(xF(fz, 0.60) - 0.021, 0.60, s * fz); g.add(fog); out.lamps.fog.push(fog);
  }
  function refl() { return TM.reflector(); }
  // black textured cap over the bumper top, up under the chrome mask
  const capTop = new THREE.Mesh(patch((u, v) => { const z = -1.0 + 2.0 * u; return [xProf(0.795) - wrapB(z) - (0.10 + 0.012 * v) * v * 1.0 - 0.003, 0.795 + 0.004 * v, z]; }, 80, 3, { flip: false }), texBlack);
  capTop.name = 'bumperTopCap'; g.add(capTop);
  // black lower air dam with a centre intake slot
  const dam = [[0, 5.40], [0.02, 5.408], [0.05, 5.412], [0.075, 5.405], [0.09, 5.39], [0.1, 5.36], [0.104, 5.25]];
  const damG = patch((u, v) => {
    const z = -0.99 + 1.98 * u, top = yBot(z) - 0.004, k = v * (dam.length - 1), i0 = Math.floor(k), i1 = Math.min(dam.length - 1, i0 + 1), t = k - i0;
    const dy = dam[i0][0] + (dam[i1][0] - dam[i0][0]) * t, x = dam[i0][1] + (dam[i1][1] - dam[i0][1]) * t;
    return [x - wrapB(z) * 0.95, Math.max(0.42, top - dy * (top - 0.42) / 0.104), z];
  }, 90, 12, { flip: true });
  const airDam = new THREE.Mesh(damG, texBlack); airDam.name = 'airDam'; g.add(airDam);
  const intake = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 0.026), TM.grilleMesh()); intake.name = 'airDamIntake';
  intake.rotation.y = Math.PI / 2; intake.position.set(5.4135, 0.452, 0); g.add(intake);
  // licence plate on the stepped centre + black frame
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.305, 0.152), plateMat()); plate.name = 'frontPlate';
  plate.rotation.y = Math.PI / 2; plate.position.set(5.429, 0.56, 0); g.add(plate);
  const pf = new THREE.Mesh(frameGeometry(0.318, 0.165, 0.01, 0.008, { r: 0.008 }), gloss); pf.name = 'frontPlateFrame';
  pf.rotation.y = Math.PI / 2; pf.position.set(5.427, 0.56, 0); g.add(pf);
  // parking sensors on the chrome
  for (const [z, y] of [[0.3, 0.557], [0.5, 0.557], [0.8, 0.52]]) for (const s of [1, -1]) {
    const zz = s * z, slope = (wrapB(zz + 0.01) - wrapB(zz - 0.01)) / 0.02;
    const sen = new THREE.Mesh(new THREE.CylinderGeometry(0.0105, 0.0105, 0.008, 20), mats.sensor()); sen.name = 'parkSensor';
    sen.rotation.z = Math.PI / 2; sen.rotation.y = -Math.atan(slope); sen.position.set(xF(zz, y) + 0.001, y, zz); g.add(sen);
  }
  return g;
}
