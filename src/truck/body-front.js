// Front clip: fenders, hood (opens), grille, headlights, front bumper, badges.
import * as THREE from 'three';
import { lattice } from './sculpt.js';
import { pause } from '../core/pace.js';
import { D, sideS, fenderZ, SIDE, BAND, CR, HOOD, NOSE, frontBow, noseX, shutZ, topSkin } from './dims.js';
import { turnedEdge, geometryOf } from './bedside.js';
import { UM } from './underbody.js';
import { TM } from './mats.js';
import { fenderVent, ventOpening } from './badges.js';
import { keys, loft, stations, patch, archSE } from './loft.js';
import { buildHood, sheet, gridNormals, GAP, EDGE_R } from './hood.js';
import { buildFrontFace, lampOutline } from './front-face.js';

const ss = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export async function buildFront(root) {
  const out = { lamps: {} };
  const paint = TM.paintOut();

  // ------------------------------------------------------------------ fenders
  const fW0 = keys([[D.fenderRearX, 1.0], [4.0, 1.003], [4.9, 1.004]]);
  const fW = (x) => fW0(x) - 0.057 * Math.max(0, (x - 4.45) / 0.59) ** 2.2;                 // ahead of the wheel the side draws in to the lamp
  const FA = D.frontArch;                    // traced from Ford's drawing (IMG_5419)
  out.frontArch = FA;
  // Wheel opening, and round it a flat upright band of even width; at the band's outer edge the fender turns out to meet it in one crisp line (6271, 9458, 6810)
  const AN = 2.4, BW = 0.095, half = (x) => (x > D.frontAxleX ? [0.50, 0.58] : [FA.a, D.rockerY + 0.02]), arch = (x, d) => { const [a, b] = half(x); return archSE(x, D.frontAxleX, a + d, FA.top + d, b, AN); };
  const fBot = (x) => (x > D.frontAxleX ? Math.max(0.771, arch(x, 0)) : arch(x, 0));
  // Fender side uses the shared body-side section (dims.sideS) so the shoulder
  // crease (yS) and lower crease (yL) run unbroken into the doors; fixed row
  // counts per segment put each crease on one vertex row at every station.
  const XR = D.fenderRearX, RR = 0.0035;                       // rolled rear edge at the door shut line
  const flare = (x, y) => {
    const [a, b] = half(x), dx = Math.abs(x - D.frontAxleX), dy = Math.max(0, y - b), F = (d) => ((dx / (a + d)) ** AN + (dy / (FA.top + d - b)) ** AN) ** (1 / AN), f = F(0), t = (f - 1) / (f - F(BW)) - 1;      // 0 at the band's outer edge
    return 0.020 * (t <= 0 ? 1 : Math.max(0, 1 - t * BW / 0.14) ** 2.2) * (x > D.frontAxleX ? 1 : ss(0.812, 0.850, y));                                                                  // behind the wheel it ends on the body's crease (0230)
  };
  // side: rows follow the band's edge down to the crease, then the crease, the low step and the bottom edge; where the opening is higher they close up on it
  const LINE = SIDE.yL + BAND.h(4), CREST = [LINE + BAND.cove, LINE + BAND.cove * 0.6, LINE + BAND.cove * 0.3, LINE, LINE - 0.005, SIDE.yL + BAND.w, SIDE.yL, SIDE.yL - BAND.w];
  const below = (pts, x, yS, yb, zs) => {
    const lo = x > D.frontAxleX ? yb : Math.max(yb, CREST[0] + 0.002); let p = yS; const to = (y, n) => { const q = Math.min(p, Math.max(yb, y)); for (let i = 1; i <= n; i++) { const v = p + (q - p) * i / n; pts.push([v, zs(v)]); } p = q; };
    const near = (d) => Math.max(lo, arch(x, d));
    to(near(BW + 0.006), 27); to(near(BW + 0.002), 2); to(near(BW), 1); to(near(BW - 0.002), 1); to(near(BW - 0.006), 1); to(lo, 4);
    for (const y of CREST) to(y, 1); to(CR.rows[5], 6); for (let i = 4; i >= 0; i--) to(CR.rows[i], 1); to(yb, 3); return pts;
  };
  // top: three points down into the gap, the hood's own surface on to the shelf's crease (HOOD.rim), then one curve over the shoulder to the side: steep at the
  // A-pillar's foot, broad over the wheel (1957, 2772). Beside the door it takes the door's own section.
  const fenderSection = (x) => {
    const w = fW(x), yb = fBot(x), z0 = HOOD.shut.z(x) + GAP / 2, zR = HOOD.rim.z(x), keep = ss(4.2, 4.7, x), yS = 1.130, top = (z) => topSkin(x, z), roll = x < XR + RR ? RR - Math.sqrt(Math.max(0, RR * RR - (RR - (x - XR)) * (RR - (x - XR)))) : 0;
    const zs = (y) => fenderZ(x, y, w) + (y < SIDE.yL ? keep * (sideS(SIDE.yL) - sideS(y)) : 0) + flare(x, y) - roll, za = z0 + EDGE_R, ya = top(za), sl = (ya - top(za + 0.002)) / 0.002, q45 = EDGE_R * (1 - Math.SQRT1_2);
    const pts = [[ya - 0.0170, z0], [ya - EDGE_R + EDGE_R * sl, z0], [ya - q45 + (EDGE_R - q45) * sl, z0 + q45]], c = 0.007 + 0.009 * ss(4.2, 4.9, x), zc = Math.max(za + 0.004, zR - c);
    for (let i = 0; i <= 12; i++) { const z = za + (zc - za) * (i / 12); pts.push([top(z), z]); }
    const yR = top(zR), th = 1.32 - 0.67 * ss(4.05, 4.60, x), d = [yS, zs(yS)], p1 = [yR - Math.sin(th) * c, zR + Math.cos(th) * c], h1 = 0.055 + 0.015 * ss(4.0, 4.6, x), h2 = 0.42 * (yR - yS), dz = (zs(yS + 0.002) - zs(yS - 0.002)) / 0.004;
    for (let i = 1; i <= 8; i++) { const t = i / 8, u = 1 - t; pts.push([0, 1].map((k) => u * u * pts[15][k] + 2 * u * t * [yR, zR][k] + t * t * p1[k])); }     // the crease itself, 7 to 16 mm either side
    const b = [p1[0] - Math.sin(th) * h1, p1[1] + Math.cos(th) * h1], e = [d[0] + h2, d[1] + h2 * dz], door = 1 - ss(XR - 0.05, 4.05, x);
    for (let i = 1; i <= 26; i++) { const t = i / 26, u = 1 - t, q = [0, 1].map((k) => u * u * u * p1[k] + 3 * u * u * t * b[k] + 3 * u * t * t * e[k] + t * t * t * d[k]); { const g = zs(q[0]) - q[1] + 0.02; q[1] += (0.5 * (g + Math.sqrt(g * g + 0.006 ** 2)) - 0.02) * door * ss(0, 0.25, t); } pts.push(q); }
    return below(pts, x, yS, yb, zs);
  };
  const XE = 4.86, NE = 48, stns = stations(D.fenderRearX, XE, 0.01, [...Array.from({ length: 80 }, (_, i) => 3.767 + i * 0.0042), ...[0.008, 0.018, 0.03, 0.045, 0.06, 0.08, 0.10].map((d) => D.frontAxleX - FA.a * (1 - (d / (FA.top - D.rockerY - 0.02)) ** AN) ** (1 / AN)), XR + 0.0004, XR + 0.0012, XR + 0.0022, XR + 0.0035, XR + 0.006]);
  const xs = [...stns, ...Array.from({ length: NE }, (_, i) => XE + 0.001 * (i + 1))];
  const fenderGeoR = loft(xs, (x) => fenderSection(Math.min(x, XE)), { uvScale: 1, flip: true, materialFn: (x, i, y) => (x < 3.90 && ventOpening(x, y) ? -1 : 0) });   // open behind the fender vent
  { // the front end: every line of the skin runs on to the nose, turns over its edge and ends 5 mm outside the lamp
    const front = fenderFront(fenderSection, XE, NE), p = fenderGeoR.attributes.position, uv = fenderGeoR.attributes.uv, C = front[0].length, base = stns.length * C;
    front.forEach((r, i) => r.forEach((q, k) => { const v = base + i * C + k; p.setXYZ(v, q[0], q[1], q[2]); uv.setX(v, q[0]); })); gridNormals(fenderGeoR, xs.length, C);
  }
  const fenderR = new THREE.Mesh(fenderGeoR, paint);
  const fenderGeoL = fenderGeoR.clone().scale(1, 1, -1); { const a = fenderGeoL.index.array; for (let i = 0; i < a.length; i += 3) { const t = a[i + 1]; a[i + 1] = a[i + 2]; a[i + 2] = t; } }
  const fenderL = new THREE.Mesh(fenderGeoL, paint);
  fenderR.name = 'fenderR'; fenderL.name = 'fenderL';
  for (const m of [fenderR, fenderL]) { m.castShadow = m.receiveShadow = true; root.add(m); }

  // rolled edge and return along the bottom and round the opening
  { const path = [...stns, ...Array.from({ length: 24 }, (_, i) => XE + (4.9435 - XE) * (i + 1) / 24)].map((x) => [x, fBot(x)]), roll = { pos: [], nor: [], idx: [] }, under = { pos: [], nor: [], idx: [] }; path[0][0] += 0.0005; turnedEdge(path, (x, y) => fenderZ(x, y, fW(x)) + (y < SIDE.yL ? ss(4.2, 4.7, x) * (sideS(SIDE.yL) - sideS(y)) : 0) + flare(x, y), roll, under, 0.006, 0.030);
    const R = geometryOf(roll), U = geometryOf(under); for (const s of [1, -1]) for (const [g, m, n] of [[R, paint, 'fenderEdge'], [U, UM.tub(), 'fenderEdgeUnder']]) { const o = new THREE.Mesh(g, m); o.name = n; o.scale.z = s; o.receiveShadow = true; root.add(o); } }

  // Fender liners following the boxy arch (only above the arch — nothing hangs below) + aprons
  const linerMat = UM.tub();
  for (const s of [1, -1]) {
    const geo = patch((u, v) => {
      const x = D.frontAxleX + (u < 0.5 ? FA.a : 0.488) * (2 * u - 1), y = Math.max(0, archSE(x, D.frontAxleX, u > 0.5 ? 0.489 : FA.a - 0.012, FA.top - 0.012, 0.6, 2.4));
      return [x, y, s * (0.66 + (Math.min(0.99, u > 0.5 && y < 0.79 ? 0.895 : fenderZ(x, y, fW(x)) - 0.010) - 0.66) * v)];
    }, 40, 2, { flip: s > 0 });
    root.add(new THREE.Mesh(geo, linerMat));
    // inner wall, stopping behind the lamps; open behind the wheel's middle, where the coil spring and the shock stand (0230)
    // only up to the liner: above it the bay reaches out over the wheel, its battery, air box and bottles stand there (engine-bay*.js closes that space)
    for (const [x0, x1, y0] of [[3.946, 4.140, 0.830], [4.140, 4.580, 1.010], [4.580, 5.065, 0.830]]) {
      const apron = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 1.040 - y0, 0.02), TM.underbody());
      apron.name = 'fenderApron'; apron.position.set((x0 + x1) / 2, (1.040 + y0) / 2, s * 0.70); root.add(apron);
    }
  }

  // under the hood/fender shut line: a dark gutter that follows it to the cowl and down the nose
  const seam = new THREE.MeshBasicMaterial({ name: 'seamBlack', color: 0x020203, side: THREE.DoubleSide });       // nothing down there catches the light
  for (const s of [1, -1]) {
    const line = []; for (let x = 3.985; x < 5.045; x += 0.01) line.push([x, HOOD.shut.y(x), HOOD.shut.z(x), 0]);
    for (let i = 0; i <= 8; i++) { const y = 1.320 - i * 0.0085, z = shutZ(y); line.push([noseX(y) - frontBow(z), y, z, 1]); }
    const at = ([x, y, z, k], dz, d) => [x - d * (0.15 + 0.80 * k), Math.min(y - d * (1 - 0.72 * k), k ? 9 : topSkin(x, z + dz) - 0.010 - 0.4 * (d - 0.0165) + (d < 0.01 ? 0.0002 : 0)), s * (z + dz)];
    const gut = new THREE.Mesh(sheet(line.map((p) => [at(p, 0.016, 0.0165), at(p, -0.030, 0.0165), at(p, -0.030, 0.062)])), seam); gut.name = 'hoodGutter'; root.add(gut);
    const fill = new THREE.Mesh(sheet(line.map((p) => [at(p, GAP / 2 + 0.0004, 0.0065), at(p, -GAP / 2 + 0.0005, 0.0065)])), seam); fill.name = 'hoodGapFill'; root.add(fill);      // closes the gap 6 mm down, on the fender's side
    // closes the fender's lower edge between wheel opening and lamp
    const low = []; for (let i = 0; i <= 16; i++) { const x = 4.944 + 0.088 * (i / 16), z = fenderZ(x, 0.771, fW(x)) + flare(x, 0.771); low.push([[x, 0.7705, s * (z - 0.0004)], [x, 0.7725, s * (z - 0.10)]]); }
    const lo = new THREE.Mesh(sheet(low), linerMat); lo.name = 'fenderFrontUnder'; root.add(lo);
    // fender rear return flange (behind the shut line)
    const sec = fenderSection(XR), ret = new THREE.Mesh(patch((u, v) => { const p = sec[Math.round(u * (sec.length - 1))]; return [XR, p[0], s * (p[1] - 0.025 * v)]; }, sec.length - 1, 1, { flip: s > 0 }), paint);
    ret.name = 'fenderReturn'; root.add(ret);
  }

  // ---------------------------------------------------------------------- hood
  await pause(); buildHood(root, out, paint);

  // ------------------------------------------ grille, headlamps, bumper (photo 9575)
  await pause(); buildFrontFace(root, out); await pause();
  // ----------------------------------------------------------------- badges
  // the moulding is stiff: it bridges the body's crease in one gentle curve instead of folding over it (9458, 6271)
  // the vent sits on the fender as built (its shoulder rounds over above 1.13 m), read off the same section
  const secs = new Map(), skinAt = (x, y) => { const X = Math.max(XR + 0.004, x), key = Math.round(X * 2e4); let S = secs.get(key); if (!S) secs.set(key, S = fenderSection(X)); for (let i = S.length - 1; i > 0; i--) { const [a, p] = S[i], [b, q] = S[i - 1]; if (a <= y && b > y) return p + (q - p) * (y - a) / (b - a); } return fenderZ(X, y, fW(X)); };
  const smoothZ = lattice((x, y) => { let a = 0; for (let k = -8; k <= 8; k++) a += skinAt(x, y + k * 0.0056); return a / 17 + 0.0018; }, 0.004);      // asked for a million times: worked out on a 4 mm lattice, smooth in between
  for (const s of [1, -1]) {
    const side = new THREE.Group(); side.name = 'fenderBadges_' + (s > 0 ? 'R' : 'L'); if (s < 0) side.scale.z = -1; root.add(side);
    for (const [g, m, n] of fenderVent((x, y) => [x, y, smoothZ(x, y)], s < 0)) { const o = new THREE.Mesh(g, m); o.name = n; o.castShadow = o.receiveShadow = true; side.add(o); }
  }
  return out;
}

/**
 * Front end of the right fender: rows of points ahead of the last plain station XE. Each point k of the section travels forward
 * along its own line to where that meets the nose (noseX), rounds over, and runs down or in to the lamp's outline 5 mm away.
 */
function fenderFront(section, XE, NE) {
  const N0 = section(XE).length, TOP = 3, limX = (y, z) => noseX(Math.max(1.208, y)) - frontBow(z);
  const cache = new Map(), sec = (x) => { const k = Math.round(x * 1e5); if (!cache.has(k)) cache.set(k, section(x)); return cache.get(k); };
  const meet = Array.from({ length: N0 }, (_, k) => { let x = 5.05; for (let i = 0; i < 24; i++) { const [y, z] = sec(x)[k]; x = 0.4 * x + 0.6 * limX(y, z); } const [y, z] = sec(x)[k]; return [x, y, z]; });
  // where each line ends on the lamp's outline: the side at its own height, the top and the corner in proportion
  const L = lampOutline(0.005), yC = 1.165, iC = L.findIndex((p, i) => i > 4 && p[1] < yC), len = (P) => { const s = [0]; for (let i = 1; i < P.length; i++) s.push(s[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); return s; };
  const start = L.findIndex((p) => p[0] > shutZ(NOSE.lampTop) + GAP / 2), top = [[shutZ(NOSE.lampTop) + GAP / 2, L[start][1]], ...L.slice(start, iC)], sT = len(top), side = L.slice(iC - 1).filter((p) => p[1] > 0.803);
  const M = meet.slice(TOP), kC = M.findIndex((p) => p[1] < yC), sM = len(M.slice(0, kC + 1).map((p) => [p[2], p[1]]));
  const onTop = (f) => { const s = f * sT[sT.length - 1]; let i = 1; while (i < sT.length - 1 && sT[i] < s) i++; const t = (s - sT[i - 1]) / (sT[i] - sT[i - 1] || 1); return [0, 1].map((q) => top[i - 1][q] + (top[i][q] - top[i - 1][q]) * t); };
  const atY = (y) => { let i = 1; while (i < side.length - 1 && side[i][1] > y) i++; const t = Math.max(0, (side[i - 1][1] - y) / (side[i - 1][1] - side[i][1])); return [side[i - 1][0] + (side[i][0] - side[i - 1][0]) * t, y]; };
  const end = M.map((p, i) => { const e = i < kC ? onTop(sM[i] / sM[kC]) : atY(p[1]); return [limX(e[1], e[0]) - 0.0012, e[1], e[0]]; });
  const nA = 18, nB = 18, nC = NE - nA - nB - 4, mix = (a, b, t) => a.map((v, q) => v + (b[q] - v) * t);
  const path = M.map((Q, i) => {
    const E = end[i], k = i + TOP, dE = Math.hypot(...Q.map((v, q) => E[q] - v)), cs = i < kC ? ss(0.45, 1, sM[i] / sM[kC]) : 1, r = 0.022 + 0.063 * cs, rows = [], S = (x) => { const [y, z] = sec(x)[k]; return [x, y, z]; };
    const xa = Q[0] - r; for (let j = 1; j <= nA; j++) rows.push(S(XE + (xa - XE) * (j / nA)));
    const b = mix(Q, E, Math.min(1, 0.022 / (dE || 1)) * (1 - cs) + 0.985 * cs); for (let j = 1; j <= nB; j++) { const t = j / nB, p = S(xa + (Q[0] - xa) * (2 * t - t * t)); rows.push(p.map((v, q) => v + t * t * (b[q] - Q[q]))); }
    for (let j = 1; j <= nC; j++) rows.push(mix(b, E, j / nC));
    const e0 = end[Math.max(0, i - 1)], e1 = end[Math.min(end.length - 1, i + 1)], tz = e1[2] - e0[2], ty = e1[1] - e0[1], l = Math.hypot(tz, ty) || 1, nz = ty / l, ny = -tz / l;   // toward the lamp
    for (const [dx, d] of [[-0.0009, 0.0014], [-0.0030, 0.0021], [-0.012, 0.0021], [-0.030, 0.0021]]) rows.push([E[0] + dx, E[1] + ny * d, E[2] + nz * d]);
    return rows;
  });
  // the edge at the shut line: turned down into the gap all the way
  const lead = path[0], lip = [[0.0170, EDGE_R], [EDGE_R, EDGE_R], [EDGE_R * 0.293, EDGE_R * 0.707]];
  const turned = lip.map(([d, dz]) => lead.map((p, j) => { const q = lead[Math.max(0, j - 1)], r = lead[Math.min(NE - 1, j + 1)], tx = r[0] - q[0], ty = r[1] - q[1], l = Math.hypot(tx, ty) || 1, k = j > NE - 5 ? 0 : 1; return [p[0] + (ty / l) * d * k, p[1] - (tx / l) * d * k, p[2] - dz]; }));
  const col = [...turned, ...path]; return Array.from({ length: NE }, (_, j) => col.map((c) => c[j]));
}
