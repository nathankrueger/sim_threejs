// Front clip: fenders, hood (opens), grille, headlights, front bumper, badges.
import * as THREE from 'three';
import { D, hoodTopY, sideS, SIDE, ghZ } from './dims.js';
import { TM, f350StripMat, lariatMat, powerstrokeBadgeMat } from './mats.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { keys, loft, stations, patch, mirrorZ, archSE } from './loft.js';
import { buildFrontFace } from './front-face.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export function buildFront(root) {
  const out = { lamps: {} };
  const paint = TM.paint();

  // ------------------------------------------------------------------ fenders
  // Hood/fender line: 56" at the cowl falling to 53" at the leading edge (photo 6810)
  const HX0 = D.hoodRearX, HY0 = D.hoodRearY;
  const fTop = (x) => (x >= HX0 ? hoodTopY(x) - 0.008 : hoodTopY(HX0) - 0.008 - (HX0 - x) * 0.25);   // fender shoulder follows the hood edge
  const fW = keys([[D.fenderRearX, D.cabHalfW], [4.0, D.cabHalfW + 0.003], [4.9, D.cabHalfW + 0.004], [5.15, 0.997], [5.27, 0.985]]);
  const FA = D.frontArch;                    // traced from Ford's drawing (IMG_5419)
  out.frontArch = FA;
  const fBot = (x) => {
    const base = x < 4.1 ? D.rockerY + 0.02 : x > 4.95 ? D.bumperTopY + 0.01 : 0.66;
    return archSE(x, D.frontAxleX, FA.a, FA.top, base, 2.4);
  };
  // Fender side uses the shared body-side section (dims.sideS) so the shoulder
  // crease (yS) and lower crease (yL) run unbroken into the doors; fixed row
  // counts per segment put each crease on one vertex row at every station.
  const XR = D.fenderRearX, RR = 0.0035;                       // rolled rear edge at the door shut line
  const fenderSection = (x) => {
    const yt = fTop(x), w = fW(x), yb = fBot(x), r = 0.06;
    const roll = x < XR + RR ? RR - Math.sqrt(Math.max(0, RR * RR - (RR - (x - XR)) * (RR - (x - XR)))) : 0;
    const ys = yt - 0.005 - r;
    const zs = (y) => w + sideS(y) - roll;
    const z1 = zs(ys) - r;
    const pts = [];
    for (let i = 0; i <= 5; i++) { const z = 0.842 + (z1 - 0.842) * (i / 5); pts.push([yt - 0.005 * (i / 5), Math.min(z, z1)]); }
    for (let i = 1; i <= 10; i++) { const a = Math.PI / 2 - (i / 10) * (Math.PI / 2); pts.push([yt - 0.005 - r + Math.sin(a) * r, z1 + Math.cos(a) * r]); }
    // side: [ys → yS] [yS → max(yL, yb)] [→ yb]; clustered toward the creases
    const yS = Math.min(SIDE.yS, ys - 0.002), yM = Math.max(SIDE.yL, yb);
    const seg = (a, b, n, first) => { for (let i = first ? 1 : 1; i <= n; i++) { const t = i / n, tc = t - (0.8 * Math.sin(2 * Math.PI * t)) / (2 * Math.PI); const y = a + (b - a) * tc; pts.push([y, zs(y)]); } };
    seg(ys, yS, 10); seg(yS, Math.min(yS, yM), 28); seg(Math.min(yS, yM), yb, 12);
    return pts;
  };
  const xs = stations(D.fenderRearX, 5.27, 0.01, [XR + 0.0004, XR + 0.0012, XR + 0.0022, XR + 0.0035, XR + 0.006]);
  const fenderGeoR = loft(xs, fenderSection, { uvScale: 1, flip: true });
  const fenderR = new THREE.Mesh(fenderGeoR, paint);
  const fenderL = new THREE.Mesh(mirrorZ(fenderGeoR), paint);
  fenderR.name = 'fenderR'; fenderL.name = 'fenderL';
  for (const m of [fenderR, fenderL]) { m.castShadow = m.receiveShadow = true; root.add(m); }

  // Fender liners following the boxy arch (only above the arch — nothing hangs below) + aprons
  const linerMat = TM.linerBlack().clone(); linerMat.side = THREE.DoubleSide;
  for (const s of [1, -1]) {
    const geo = patch((u, v) => {
      const x = D.frontAxleX - FA.a + 2 * FA.a * u;
      return [x, archSE(x, D.frontAxleX, FA.a - 0.012, FA.top - 0.012, 0.6, 2.4), s * (0.66 + 0.33 * v)];
    }, 40, 2, { flip: s > 0 });
    root.add(new THREE.Mesh(geo, linerMat));
    const apron = new THREE.Mesh(new THREE.BoxGeometry(1.45, 0.5, 0.02), TM.underbody());
    apron.position.set(4.55, 1.08, s * 0.72);
    root.add(apron);
  }

  // hood-to-fender gutters (the fender's inner flange under the shut line)
  for (const s of [1, -1]) {
    root.add(new THREE.Mesh(patch((u, v) => { const x = HX0 + u * (5.3 - HX0); return [x, hoodTopY(x) - 0.03, s * (0.815 + 0.045 * v)]; }, 30, 1), TM.texBlackDS()));
    // front closure of the hood/fender shut line + downturned hood side flange
    for (const bx of [5.28, 5.05, 4.8, 4.55, 4.3, 4.05]) { // seals inside the shut line every ~25 cm
      const top = bx > D.hoodLeadX - 0.04 ? D.hoodFrontY : hoodTopY(bx);
      const blk = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.13, 0.054), TM.texBlackDS());
      blk.name = 'hoodSeal'; blk.position.set(bx, top - 0.085, s * 0.835); root.add(blk);   // top 2 cm under the hood edge
    }
    const fl = new THREE.Mesh(patch((u, v) => { const x = HX0 + u * (5.3 - HX0); return [x, hoodTopY(x) - 0.018 - 0.05 * v, s * 0.826]; }, 30, 1), TM.texBlackDS());
    fl.name = 'hoodFlange'; root.add(fl);   // under the lowered hood edge, never above it
    // cowl side: body colour panel in the greenhouse plane between the fender's rear
    // top, the A-pillar base and the front door's sail (replaces a boxy wedge)
    const ws = D.windshield, kA = (ws.bx - ws.tx) / (ws.ty - ws.by), XA0 = ws.bx - 0.075;
    const cs = new THREE.Mesh(patch((u, v) => {
      const x = XR + 0.0005 + u * (ws.bx + 0.06 - XR);
      const yTop = x <= XA0 ? ws.by + (XA0 - x) / kA : ws.by + 0.02;
      const y0 = fTop(x) - 0.03, y = y0 + (yTop - y0) * v;
      return [x, y, s * (ghZ(y) - 0.003)];
    }, 24, 8, { flip: s < 0 }), paint);
    cs.name = 'cowlSide'; root.add(cs);
    const cf = new THREE.Mesh(patch((u, v) => { const y = fTop(ws.bx + 0.06) - 0.03 + v * (ws.by + 0.02 - fTop(ws.bx + 0.06) + 0.03); return [ws.bx + 0.06, y, s * (0.842 + u * (ghZ(y) - 0.003 - 0.842))]; }, 4, 6, { flip: s > 0 }), paint);
    cf.name = 'cowlSideFront'; root.add(cf);   // closes the cowl corner between hood gutter and cowl side
    // fender rear return flange (behind the shut line)
    const ret = new THREE.Mesh(patch((u, v) => { const p = fenderSection(XR)[Math.round(u * (fenderSection(XR).length - 1))]; return [XR, p[0], s * (p[1] - 0.025 * v)]; }, fenderSection(XR).length - 1, 1, { flip: s > 0 }), paint);
    ret.name = 'fenderReturn'; root.add(ret);
  }

  // ---------------------------------------------------------------------- hood
  const hoodProfile = [
    [HX0, HY0], [4.266, hoodTopY(4.266)], [4.6, hoodTopY(4.6)], [4.824, hoodTopY(4.824)], [5.1, hoodTopY(5.1)], [5.25, hoodTopY(5.25)],
    [D.hoodLeadX, D.hoodFrontY], [5.322, D.hoodFrontY - 0.01], [5.336, D.hoodFrontY - 0.022], [5.345, D.hoodFrontY - 0.032], [5.349, D.grilleTop],
  ];
  const plen = [0]; for (let i = 1; i < hoodProfile.length; i++) plen.push(plen[i - 1] + Math.hypot(hoodProfile[i][0] - hoodProfile[i - 1][0], hoodProfile[i][1] - hoodProfile[i - 1][1]));
  const total = plen[plen.length - 1];
  const along = (u) => {
    const d = u * total;
    for (let i = 1; i < plen.length; i++) if (d <= plen[i]) { const t = (d - plen[i - 1]) / (plen[i] - plen[i - 1]); return [hoodProfile[i - 1][0] + (hoodProfile[i][0] - hoodProfile[i - 1][0]) * t, hoodProfile[i - 1][1] + (hoodProfile[i][1] - hoodProfile[i - 1][1]) * t]; }
    return hoodProfile[hoodProfile.length - 1];
  };
  const hoodY = (x) => hoodTopY(x);
  const hoodPivot = new THREE.Group();
  hoodPivot.position.set(HX0, HY0, 0);
  root.add(hoodPivot);
  /** Hood surface (pivot-relative) at profile parameter u (0 cowl → 1 lip bottom) and z. */
  const hoodSurf = (u, z) => {
    const [x, y] = along(Math.min(1, Math.max(0, u)));
    const az = Math.abs(z);
    const onTop = x < D.hoodLeadX - 0.01 ? 1 : Math.max(0, 1 - (x - D.hoodLeadX + 0.01) / 0.04);
    const dome = 0.024 * (1 - ss(0.395, 0.445, az)) * ss(HX0 + 0.04, HX0 + 0.3, x) * onTop;   // raised power dome with crisp side creases (photo 2772)
    const edge = -0.01 * ss(0.74, 0.83, az) * onTop;
    return [x - HX0, y + dome + edge - HY0, z];
  };
  const hoodGeo = patch((u, v) => hoodSurf(u, (v - 0.5) * 2 * D.hoodHalfW), 200, 120, { flip: true });
  const hood = new THREE.Mesh(hoodGeo, paint);
  hood.castShadow = hood.receiveShadow = true;
  hoodPivot.add(hood);
  const underTilt = new THREE.Group(); underTilt.rotation.z = Math.atan2(D.hoodFrontY - HY0, D.hoodLeadX - HX0); hoodPivot.add(underTilt);
  const under = new THREE.Mesh(new THREE.PlaneGeometry(1.45, 1.6), TM.texBlack());
  under.rotation.x = Math.PI / 2; under.position.set(0.74, -0.03, 0);
  underTilt.add(under);
  // HO heat-extractor vents near the hood's front corners (photos 2772/6271): recessed dark grilles
  // "SUPER DUTY" in raised body-colour letters across the hood's nose (photo 9575):
  // blocky italic letters extruded 3 mm and bent onto the curved lip surface.
  {
    const iLead = hoodProfile.findIndex((p) => p[0] === D.hoodLeadX);
    const dMid = (plen[iLead] + total) / 2, H = 0.04, LW = 0.074, ADV = 0.088, SP = 0.05;
    const letters = superDutyShapes();
    const geos = []; let pen = 0;
    for (const ch of 'SUPER DUTY') {
      if (ch === ' ') { pen += SP; continue; }
      const gq = new THREE.ExtrudeGeometry(letters[ch], { depth: 0.003, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0006, bevelSegments: 1, curveSegments: 2 });
      gq.scale(LW, H, 1); gq.translate(pen, 0, 0); geos.push(gq); pen += ADV;
    }
    const W = pen - (ADV - LW);
    const merged = mergeGeometries(geos.map((q) => { q.deleteAttribute('uv'); return q; }));
    const pos = merged.attributes.position, du = 1e-4, dz = 1e-4;
    for (let i = 0; i < pos.count; i++) {
      const xl = pos.getX(i) - W / 2, yl = pos.getY(i) - H / 2, zl = pos.getZ(i);
      const xs = xl + 0.22 * (yl + H / 2) - 0.22 * H / 2;          // italic lean
      const zw = -xs, u = (dMid - yl) / total;
      const P = hoodSurf(u, zw), Pu = hoodSurf(u + du, zw), Pz = hoodSurf(u, zw + dz);
      const a = new THREE.Vector3(Pu[0] - P[0], Pu[1] - P[1], Pu[2] - P[2]), b = new THREE.Vector3(Pz[0] - P[0], Pz[1] - P[1], Pz[2] - P[2]);
      const N = b.cross(a).normalize();
      const h = zl - 0.001;                                         // base 1 mm inside the skin (no coplanar faces)
      pos.setXYZ(i, P[0] + N.x * h, P[1] + N.y * h, P[2] + N.z * h);
    }
    merged.computeVertexNormals();
    const sdl = new THREE.Mesh(merged, paint); sdl.name = 'hoodSuperDutyLetters'; hoodPivot.add(sdl);
  }
  out.hoodPivot = hoodPivot;
  out.hood = hood;
  out.hoodRestY = HY0;

  // ------------------------------------------ grille, headlamps, bumper (photo 9575)
  buildFrontFace(root, out);
  // caps closing the fenders' front ends above the chrome mask (outboard of the hood)
  // (the closure face follows the chrome mask's wrap so nothing shows through the corner)
  const maskX = (z) => 5.338 - (0.075 * Math.pow(ss(0.80, 1.0, Math.abs(z)), 1.4) + 0.008 * z * z);
  for (const s of [1, -1]) {
    const fcap = new THREE.Mesh(patch((u, v) => { const z = s * (0.83 + 0.165 * u), y = 1.30 + v * (fTop(5.27) + 0.004 - 1.30); return [maskX(z) - 0.012, y, z]; }, 12, 4, { flip: s < 0 }), paint);
    fcap.name = 'fenderFrontCap'; root.add(fcap);
    const top = new THREE.Mesh(patch((u, v) => { const z = s * (0.83 + 0.165 * u), x = 5.262 + v * (maskX(z) - 0.012 - 5.262); return [x, fTop(5.27) + 0.004 - 0.006 * v, z]; }, 12, 3, { flip: s > 0 }), paint);
    top.name = 'fenderFrontCapTop'; root.add(top);
  }

  // ----------------------------------------------------------------- badges
  for (const s of [1, -1]) {
    // fender vent with chrome F-350 strip (photo 0230 / 1957) — curved to sit on the
    // fender's section (sideS), never a flat box half sunk into the paint
    const fz = (x, y) => fW(x) + sideS(y);
    const onFender = (x0, x1, y0, y1, lift, bulge, mat, name, nu = 6, nv = 40) => {
      const m = new THREE.Mesh(patch((u, v) => { const x = x0 + (x1 - x0) * u, y = y0 + (y1 - y0) * v; return [x, y, s * (fz(x, y) + lift + bulge * Math.sin(Math.PI * u))]; }, nu, nv, { flip: s < 0 }), mat);
      m.name = name; root.add(m); return m;
    };
    onFender(3.8275, 3.9125, 0.97, 1.33, 0.003, 0.002, TM.gloss(), 'fenderVent');
    for (let i = 0; i < 6; i++) {
      const y = 1.02 + i * 0.05;
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.012, 0.006), TM.satinBlack());
      slat.name = 'fenderVentSlat'; slat.position.set(3.855, y, s * (fz(3.855, y) + 0.0075)); root.add(slat);
    }
    onFender(3.90, 3.93, 0.95, 1.35, 0.0045, 0.003, TM.chrome(), 'fenderF350Strip');
    const label = new THREE.Mesh(new THREE.PlaneGeometry(0.026, 0.13), f350StripMat());
    label.name = 'f350Label'; label.position.set(3.915, 1.15, s * (fz(3.915, 1.15) + 0.0105)); if (s < 0) label.rotation.y = Math.PI; root.add(label);
    const ly = 1.39, lslope = (sideS(ly + 0.01) - sideS(ly - 0.01)) / 0.02;   // LARIAT script on the tumblehome above the vent
    const lariat = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.022), lariatMat());
    lariat.name = 'lariatBadge'; lariat.position.set(3.91, ly, s * (fz(3.91, ly) + 0.003));
    lariat.rotation.x = s * Math.atan(lslope); if (s < 0) lariat.rotation.y = Math.PI; root.add(lariat);
  }
  out.badgePS = powerstrokeBadgeMat();
  return out;
}

/** Blocky, chamfered Super Duty letterforms in a unit box (x 0..1, y 0..1). */
function superDutyShapes() {
  const tx = 0.15, ty = 0.2, c = 0.11, m = 0.5;
  const sh = (pts, holes = []) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y)))); return s; };
  const bowlHole = [[tx, 0.6], [1 - tx, 0.6], [1 - tx, 1 - ty], [tx, 1 - ty]];
  return {
    S: sh([[c, 1], [1, 1], [1, 1 - ty], [tx, 1 - ty], [tx, 0.6], [1 - c, 0.6], [1, 0.5], [1, c], [1 - c, 0], [0, 0], [0, ty], [1 - tx, ty], [1 - tx, 0.4], [c, 0.4], [0, 0.5], [0, 1 - c]]),
    U: sh([[0, 1], [0, c], [c, 0], [1 - c, 0], [1, c], [1, 1], [1 - tx, 1], [1 - tx, ty], [tx, ty], [tx, 1]]),
    P: sh([[0, 0], [0, 1], [1 - c, 1], [1, 1 - c], [1, 0.5], [1 - c, 0.4], [tx, 0.4], [tx, 0]], [bowlHole]),
    E: sh([[0, 0], [1, 0], [1, ty], [tx, ty], [tx, 0.4], [0.82, 0.4], [0.82, 0.6], [tx, 0.6], [tx, 1 - ty], [1, 1 - ty], [1, 1], [0, 1]]),
    R: sh([[0, 0], [0, 1], [1 - c, 1], [1, 1 - c], [1, 0.52], [0.93, 0.45], [1, 0.38], [1, 0], [1 - tx, 0], [1 - tx, 0.32], [1 - tx - 0.08, 0.4], [tx, 0.4], [tx, 0]], [bowlHole]),
    D: sh([[0, 0], [0, 1], [1 - c, 1], [1, 1 - c], [1, c], [1 - c, 0]], [[[tx, ty], [1 - tx, ty], [1 - tx, 1 - ty], [tx, 1 - ty]]]),
    T: sh([[0, 1], [1, 1], [1, 1 - ty], [m + tx / 2, 1 - ty], [m + tx / 2, 0], [m - tx / 2, 0], [m - tx / 2, 1 - ty], [0, 1 - ty]]),
    Y: sh([[0, 1], [tx, 1], [tx, 0.62], [1 - tx, 0.62], [1 - tx, 1], [1, 1], [1, 0.52], [1 - c, 0.42], [m + tx / 2, 0.42], [m + tx / 2, 0], [m - tx / 2, 0], [m - tx / 2, 0.42], [c, 0.42], [0, 0.52]]),
  };
}
