// What carries and connects the two cylinders in photo 5965: white steel pan on ball-bearing slides, retaining tabs,
// threaded rod with hold-down bar and wing nut, two-stage auto-changeover regulator (Fairview) with its pigtails and
// the low-pressure hose. Frame: x forward, y up from the pan, z out of the door.
import * as THREE from 'three';
import { mat } from '../../core/materials.js';
import { rbox, mergeGeometries, roundedRectShape } from '../../core/geom.js';
import { labelPlane } from './util.js';
import { ringSweep } from './hatch-parts.js';
import { boxMat, spangleMat } from './hatch-light.js';

const mesh = (g, m, name) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; if (name) o.name = name; return o; };
const V2 = (a) => a.map((p) => new THREE.Vector2(...p)), V3 = (a) => a.map((p) => new THREE.Vector3(...p));
const lat = (p, s = 28) => new THREE.LatheGeometry(V2(p), s);
const joined = (list) => mergeGeometries(list.map((q) => { const f = q.index ? q.toNonIndexed() : q; f.deleteAttribute('uv'); return f; }));
const std = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
export const hoseTube = (P, q, seg = 40, rad = 10) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(V3(P), false, 'centripetal'), seg, q, rad);

const powder = () => mat('plasticWhite'), zinc = () => mat('trimAluminum');

/** White pan for two cylinders in line: rounded ends concentric with them, rolled rim, tabs that hold the foot rings, raised boss for the rod. z1 / z2 = axes. */
export function pan(z1, z2) {
  const g = new THREE.Group(), q = 0.1455, L = Math.abs(z2 - z1) + 2 * q, zm = (z1 + z2) / 2, W = powder(), lay = (geo) => geo.rotateX(-Math.PI / 2).translate(0, 0, zm);
  const rim = ringSweep(2 * q, L, q - 1e-4, [[-0.034, 0], [-0.012, 0], [-0.0052, 0.0014], [-0.0026, 0.0052], [-0.0016, 0.0145], [-0.0004, 0.0166], [0.0016, 0.0170], [0.0028, 0.0158], [0.0026, 0.0142], [0.0008, 0.0134], [0, 0.0110], [0, -0.0040], [-0.0022, -0.0062], [-0.034, -0.0064]], 22);
  const floor = new THREE.ShapeGeometry(roundedRectShape(2 * q - 0.0675, L - 0.0675, q - 0.0341), 22), under = floor.clone().rotateX(Math.PI).translate(0, 0, -0.0064); floor.deleteAttribute('uv'); under.deleteAttribute('uv'); rim.deleteAttribute('uv');
  g.add(mesh(lay(rim), W, 'lpPan'), mesh(lay(floor), W), mesh(lay(under), W));
  const tab = new THREE.Shape(V2([[-0.021, 0], [0.021, 0], [0.013, 0.027], [-0.013, 0.027]]));
  const tabs = []; for (const z of [z1, z2]) for (const a of [38, 142, 218, 322]) tabs.push(new THREE.ExtrudeGeometry(tab, { depth: 0.0022, bevelEnabled: true, bevelSize: 0.0006, bevelThickness: 0.0006, bevelSegments: 1 }).rotateX(0.10).translate(0, -0.001, 0.1055).rotateY(a * Math.PI / 180).translate(0, 0, z));
  g.add(mesh(joined(tabs), W));
  // red lettering on the front rim ("LOCK … IN TR…" is all the photo shows)
  const t = labelPlane(0.17, 0.019, (c, w, h) => { c.fillStyle = '#b0202a'; c.textAlign = 'center'; c.font = `bold ${h * 0.47}px "Arial Narrow", Arial, sans-serif`; c.fillText('LOCK TRAY SECURELY', w / 2, h * 0.43); c.fillText('IN TRAVEL POSITION', w / 2, h * 0.93); }, { pxPerM: 4000 });
  t.geometry = new THREE.CylinderGeometry(q + 0.0006, q + 0.0006, 0.0150, 30, 1, true, -0.585, 1.17); t.position.set(0, 0.0030, z2); g.add(t);
  return g;
}

/** Threaded rod between the cylinders (origin at its foot), zinc channel across both collars, wing nut of bent strap. half = half its length, bar = height of its underside. */
export function holdDown(half, bar) {
  const g = new THREE.Group(), y0 = 0.0005, top = 0.4465, M = std(0xb3ac93, 0.36, 0.85), thread = (a, b) => { const p = [[0.0046, a]]; for (let y = a; y < b; y += 0.0019) p.push([0.0040, y + 0.0002], [0.0050, y + 0.00095], [0.0050, y + 0.00115]); p.push([0.0040, b], [0, b + 0.0006]); return lat(p, 12); };
  g.add(mesh(joined([thread(0.010, 0.13), lat([[0.0047, 0.13], [0.0047, 0.386]], 12), thread(bar + 0.026, top)]), M, 'lpRod'));
  g.add(mesh(joined([lat([[0.040, y0], [0.034, 0.0035], [0.0165, 0.0110], [0.0125, 0.0115], [0.0115, 0.0185], [0.0050, 0.0190]], 4).rotateY(Math.PI / 4)]), powder()));
  // channel, open side down
  const s = new THREE.Shape(V2([[-0.0160, 0], [-0.0160, 0.0262], [0.0160, 0.0262], [0.0160, 0], [0.0138, 0], [0.0138, 0.0240], [-0.0138, 0.0240], [-0.0138, 0]]));
  const ch = mesh(new THREE.ExtrudeGeometry(s, { depth: 2 * half, bevelEnabled: false }), spangleMat(), 'lpBar'); { const P = ch.geometry.attributes.position, u = ch.geometry.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, P.getZ(i) / 0.06, (P.getX(i) + P.getY(i)) / 0.06); } ch.position.set(0, bar, -half); g.add(ch);
  const yb = bar + 0.0262, Z = std(0xcdd1d4, 0.36, 0.65), prof = V3([[0, 0.0060, -0.0660], [0, -0.0170, -0.0545], [0, -0.0345, -0.0385], [0, -0.0415, -0.0200], [0, -0.0420, 0], [0, -0.0415, 0.0200], [0, -0.0345, 0.0385], [0, -0.0170, 0.0545], [0, 0.0060, 0.0660]].map(([x, y, z]) => [x, y + yb + 0.0435, z]));
  const strip = new THREE.CatmullRomCurve3(prof, false, 'centripetal').getPoints(44), pos = [], idx = []; strip.forEach((p, i) => { const a = strip[Math.max(0, i - 1)], b = strip[Math.min(strip.length - 1, i + 1)], ty = b.y - a.y, tz = b.z - a.z, l = Math.hypot(ty, tz), ny = tz / l, nz = -ty / l, k = i / (strip.length - 1), w = 0.0068 + 0.0030 * Math.sin(k * Math.PI); for (const [sx, o] of [[-1, 0.0013], [1, 0.0013], [1, -0.0013], [-1, -0.0013]]) pos.push(sx * w, p.y + ny * o, p.z + nz * o); });
  for (let i = 0; i + 1 < strip.length; i++) for (let c = 0; c < 4; c++) { const a = i * 4 + c, b = i * 4 + (c + 1) % 4; idx.push(a, a + 4, b, b, a + 4, b + 4); } const e = (strip.length - 1) * 4; idx.push(0, 1, 2, 0, 2, 3, e, e + 2, e + 1, e, e + 3, e + 2);
  let sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx); sg = sg.toNonIndexed(); sg.computeVertexNormals();
  g.add(mesh(sg, Z), mesh(joined([new THREE.CylinderGeometry(0.0098, 0.0098, 0.0078, 6).translate(0, yb + 0.0066, 0), lat([[0.0050, yb], [0.0125, yb], [0.0125, yb + 0.0014], [0.0050, yb + 0.0014]], 24)]), Z));
  return g;
}

/** Ball-bearing slide on one side: rail on the wall, middle member, member on the pan (its outer face stamped MARATHON). s = -1 rear side, x = wall. */
export function slide(x, s, y0, z0, len) {
  const M = std(0xd3d8da, 0.28, 0.55), D = std(0x484b4d, 0.34, 0.60), edge = std(0xe2e6e7, 0.24, 0.55), black = mat('plasticBlack'), H = 0.035;
  const chan = (off, h, lip, m, L) => { const q = new THREE.Shape(V2([[0, 0], [0, h], [lip, h], [lip, h - 0.0016], [0.0012, h - 0.0016], [0.0012, 0.0016], [lip, 0.0016], [lip, 0]])), g = new THREE.ExtrudeGeometry(q, { depth: L, bevelEnabled: false }).translate(off, y0 + (H - h) / 2, z0); if (s > 0) { g.scale(-1, 1, 1); const p = g.attributes; for (const a of [p.position, p.normal, p.uv]) for (let i = 0; i < a.count; i += 3) for (let c = 0; c < a.itemSize; c++) { const v = a.getComponent(i + 1, c); a.setComponent(i + 1, c, a.getComponent(i + 2, c)); a.setComponent(i + 2, c, v); } } const o = mesh(g, m); o.position.x = x; return o; };
  const fixed = chan(0.0005, H, 0.0045, M, len), mid = new THREE.Group(), run = new THREE.Group();
  mid.add(chan(0.0030, H - 0.0056, 0.0042, M, len - 0.03));
  const outer = chan(0.0112, H, -0.0044, D, len - 0.012); run.add(outer);                                        // opens toward the wall, web against the pan
  const web = x - s * 0.0100;                                                                                   // its visible face
  const st = labelPlane(len - 0.03, H - 0.006, (c, w, h) => {
    const k = w / (len - 0.03), slot = (u, a, b) => { c.fillStyle = '#e9ebec'; c.beginPath(); c.roundRect(u * k - a * k / 2, h / 2 - b * k / 2, a * k, b * k, Math.min(a, b) * k / 2); c.fill(); };
    for (const u of [0.035, 0.175, 0.315]) { slot(u, 0.0095, 0.0050); slot(u + 0.0155, 0.0050, 0.0125); c.fillStyle = '#a9aeb1'; c.beginPath(); c.arc((u + 0.029) * k, h / 2, 0.0052 * k, 0, 7); c.fill(); c.fillStyle = '#33373a'; c.beginPath(); c.arc((u + 0.029) * k, h / 2, 0.0023 * k, 0, 7); c.fill(); }
    slot(len - 0.075, 0.0095, 0.0060); slot(len - 0.060, 0.0050, 0.0125); slot(len - 0.047, 0.0048, 0.0048);
    c.save(); c.translate((len - 0.135) * k, h / 2); c.rotate(Math.PI); c.font = `bold ${0.0105 * k}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; for (const [o, col] of [[-1.3, 'rgba(12,13,14,0.80)'], [1.3, 'rgba(208,212,214,0.80)'], [0, '#4c4f51']]) { c.fillStyle = c.strokeStyle = col; c.fillText('MARATHON', o, o); c.lineWidth = 0.0014 * k; for (const q of [0, 1, 2]) { c.beginPath(); c.moveTo((-0.0395 + q * 0.0030) * k + o, 0.0035 * k + o); c.lineTo((-0.0375 + q * 0.0030) * k + o, -0.0035 * k + o); c.stroke(); } } c.restore();                      // stamped: only its edges catch light; upside down on this side
  }, { pxPerM: 2600 });
  st.rotation.y = s < 0 ? -Math.PI / 2 : Math.PI / 2; st.position.set(web + s * 0.0004, y0 + H / 2, z0 + (len - 0.012) / 2); run.add(st);
  run.add(mesh(joined([-1, 1].map((e) => new THREE.BoxGeometry(0.0022, 0.0030, len - 0.013).translate(web + s * 0.0009, y0 + H / 2 + e * (H / 2 - 0.0014), z0 + (len - 0.012) / 2))), edge));     // bright rolled edges
  mid.add(mesh(joined([0.10, 0.21, 0.42, 0.53].map((u) => new THREE.BoxGeometry(0.0004, 0.0130, 0.030).translate(x - s * 0.0029, y0 + H / 2, z0 + u))), mat('plasticBlack')));                             // punched windows
  { const zE = z0 + len - 0.030, X = (d) => x - s * d; mid.add(mesh(joined([-1, 1].flatMap((e) => [new THREE.BoxGeometry(0.0085, 0.0075, 0.0130).translate(X(0.0075), y0 + H / 2 + e * 0.0110, zE - 0.0060), new THREE.BoxGeometry(0.0030, 0.0035, 0.0040).translate(X(0.0110), y0 + H / 2 + e * 0.0060, zE + 0.0020)])), black));      // two black stops at its end and, behind them, a few balls in their cage (5965)
    mid.add(mesh(joined([-1, 1].flatMap((e) => Array.from({ length: 7 }, (_, i) => new THREE.SphereGeometry(0.0021, 8, 6).translate(X(0.0082), y0 + H / 2 + e * 0.0125, zE - 0.0200 - i * 0.0075)))), edge)); }
  const cage = mesh(joined([-1, 1].map((e) => new THREE.BoxGeometry(0.0030, 0.0042, 0.10).translate(x - s * 0.0068, y0 + H / 2 + e * 0.0125, z0 + len - 0.09))), mat('plasticBlack')); mid.add(cage);
  return { fixed, mid, run };
}

/**
 * Regulator, standing in the gap between the cylinders with its face to the rear (−x). Origin = pan level on the line of the axes, midway.
 * The lever on the first stage points at the cylinder in service; the window shows its flag.
 */
export function regulator() {
  const g = new THREE.Group(), X1 = -0.104, cast = std(0xa3a7ab, 0.42, 0.35), brass = mat('brass'), black = mat('plasticBlack');
  const seat = (geo, x, y, z = 0) => geo.translate(x, y, z), side = (geo, s) => geo.rotateX(s * Math.PI / 2);     // lathes along ±z
  const face = (geo) => geo.rotateZ(Math.PI / 2);                                                                 // lathe axis → −x
  // first stage: bowl with the two inlets, crimped rim, bonnet
  const bowl = [seat(lat([[0, 0.358], [0.0170, 0.358], [0.0205, 0.362], [0.0225, 0.372], [0.0265, 0.3835], [0.0325, 0.3865], [0.0338, 0.3890], [0.0338, 0.3950], [0.0318, 0.3980], [0.0235, 0.4000], [0.0212, 0.4030], [0.0206, 0.4245], [0.0190, 0.4262], [0, 0.4262]], 44), X1, 0),
    ...[-1, 1].flatMap((s) => [seat(side(lat([[0.0092, 0.012], [0.0092, 0.024], [0.0112, 0.027], [0.0112, 0.0480], [0.0100, 0.0490], [0, 0.0490]]), s), X1, 0.3740), seat(new THREE.CylinderGeometry(0.0052, 0.0060, 0.020, 12), X1 - 0.010, 0.3540, s * 0.0125)]),
    seat(face(lat([[0.0162, 0.004], [0.0162, 0.0235], [0.0150, 0.0250], [0.0128, 0.0250], [0.0128, 0.0232], [0, 0.0232]], 32)), X1, 0.4130)];
  // second stage: ribbed crimp round a flat cone, vent neck pointing down, outlet boss
  const rib = lat([[0, -0.0150], [0.0300, -0.0150], [0.0440, -0.0085], [0.0466, -0.0060], [0.0474, -0.0030], [0.0474, 0.0030], [0.0460, 0.0052], [0.0428, 0.0060]], 232); { const p = rib.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), q = Math.hypot(x, z); if (q > 0.0455) { const k = 1 + 0.008 * Math.cos(Math.atan2(z, x) * 58); p.setX(i, x * k); p.setZ(i, z * k); } } rib.computeVertexNormals(); }
  const X2 = -0.1215, Y2 = 0.3030;
  bowl.push(seat(face(rib), X2, Y2), seat(face(lat([[0.0175, 0.0105], [0.0165, 0.0190], [0, 0.0190]], 30)), X2, Y2), seat(lat([[0.0118, -0.0440], [0.0136, -0.0440], [0.0136, -0.0330], [0.0112, -0.0290], [0.0106, -0.0145]], 26), X2 - 0.0165, Y2), seat(lat([[0, -0.0660], [0.0150, -0.0660], [0.0158, -0.0640], [0.0158, -0.0480], [0.0140, -0.0440], [0.0140, -0.0360]], 30), X2 + 0.004, Y2), seat(new THREE.BoxGeometry(0.018, 0.020, 0.026), X2 + 0.004, Y2 + 0.050));
  const body = mesh(joined(bowl), cast, 'lpRegulator'); g.add(body);
  g.add(mesh(seat(new THREE.CircleGeometry(0.0117, 22).rotateX(Math.PI / 2), X2 - 0.0165, Y2 - 0.0438), std(0x0a0a0a, 0.9)));
  // its cone carries the cast lettering
  const cone = face(lat([[0.0430, 0.0060], [0.0400, 0.0066], [0.0180, 0.0108], [0.0170, 0.0110]], 72)); { const p = cone.attributes.position, uv = cone.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5 + p.getZ(i) / 0.088, 0.5 + p.getY(i) / 0.088); }
  const cv = document.createElement('canvas'); cv.width = cv.height = 768; const c = cv.getContext('2d'); c.fillStyle = '#a3a7ab'; c.fillRect(0, 0, 768, 768); c.translate(384, 384);
  const arc = (txt, q, a0, px) => { c.font = `600 ${px}px Arial, sans-serif`; let a = a0; for (const ch of txt) { const w = c.measureText(ch).width; for (const [o, col] of [[1.6, 'rgba(70,74,78,0.75)'], [-0.8, 'rgba(226,229,231,0.9)']]) { c.save(); c.rotate(a + w / 2 / q); c.fillStyle = col; c.textAlign = 'center'; c.fillText(ch, o, -q + o); c.restore(); } a += (w + px * 0.1) / q; } };
  arc('FOR PROPANE USE • REGULATOR TO BE INSTALLED ONLY OUTDOORS WITH VENT POINTING DOWN •', 318, -2.35, 25); arc('OR VENT OPERATING UNDER A PROTECTIVE COVER', 276, -1.5, 25);
  c.save(); c.translate(150, 214); c.rotate(-0.55); for (const [o, col] of [[1.6, 'rgba(70,74,78,0.8)'], [0, 'rgba(226,229,231,0.95)']]) { c.strokeStyle = c.fillStyle = col; c.lineWidth = 3; c.beginPath(); c.ellipse(o, o, 74, 30, 0, 0, 7); c.stroke(); c.font = 'italic bold 32px Georgia, serif'; c.textAlign = 'center'; c.fillText('Fairview', o, 10 + o); } c.restore();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const dial = mesh(seat(cone, X2, Y2), boxMat(Object.assign(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42, metalness: 0.35 }), { name: 'lpRegulatorFace' }))); g.add(dial);
  const knurl = Array.from({ length: 30 }, (_, i) => new THREE.BoxGeometry(0.0012, 0.0078, 0.0013).translate(0.0158, 0.0226, 0).rotateY(i / 30 * 2 * Math.PI));
  const cap = mesh(seat(face(joined([lat([[0, 0.0178], [0.0150, 0.0178], [0.0157, 0.0186], [0.0157, 0.0264], [0.0150, 0.0274], [0.0134, 0.0276], [0.0128, 0.0266], [0, 0.0266]], 40), ...knurl])), X2, Y2), black); g.add(cap);
  { const oval = new THREE.Mesh(new THREE.TorusGeometry(0.0062, 0.0004, 6, 30), black); oval.scale.set(1, 0.42, 1); oval.rotation.set(0, -Math.PI / 2, 0); oval.position.set(X2 - 0.0266, Y2, 0); g.add(oval); }
  // window: black dial with two flags, glass ring
  const win = mesh(seat(new THREE.CircleGeometry(0.0126, 28).rotateY(-Math.PI / 2), X1 - 0.0236, 0.4130), std(0x121314, 0.35)); g.add(win);
  const flagMat = boxMat(new THREE.MeshStandardMaterial({ color: 0x20a040, roughness: 0.35 })); flagMat.userData.dyn = true;
  const flag = mesh(joined([0.35, 0.35 + Math.PI].map((a) => new THREE.CircleGeometry(0.0112, 10, a + 1.6, 0.9))).rotateY(-Math.PI / 2).translate(X1 - 0.0239, 0.4130, 0), flagMat, 'lpFlag'); g.add(flag);
  // lever that picks the cylinder in service
  const knob = new THREE.Group(); knob.position.set(X1, 0.4262, 0); g.add(knob);
  knob.add(mesh(joined([lat([[0, 0], [0.0198, 0], [0.0202, 0.0016], [0.0202, 0.0070], [0.0180, 0.0098], [0.0120, 0.0106], [0, 0.0106]], 32), rbox(0.0070, 0.0062, 0.034, black, { r: 0.0015 }).geometry.translate(0, 0.0050, 0.034), rbox(0.0125, 0.0070, 0.017, black, { r: 0.0026 }).geometry.translate(0, 0.0046, 0.052)]), black));
  // inlets: brass swivels and the ferrules of the pigtails; outlet: brass nipple, zinc swivel nut, crimped sleeve
  const hx = (q, a, b) => new THREE.CylinderGeometry(q, q, b - a, 6).translate(0, (a + b) / 2, 0);
  g.add(mesh(joined([-1, 1].flatMap((s) => [hx(0.0104, 0.0488, 0.0600), hx(0.0082, 0.0600, 0.0688)].map((q) => seat(side(q, s), X1, 0.3740)))), brass));
  g.add(mesh(joined([-1, 1].map((s) => seat(side(lat([[0, 0.0686], [0.0074, 0.0686], [0.0078, 0.0700], [0.0078, 0.0880], [0.0068, 0.0893], [0, 0.0893]], 18), s), X1, 0.3740))), mat('stainlessDark')));
  const xo = X2 + 0.004; g.add(mesh(joined([hx(0.0112, -0.0745, -0.0655), hx(0.0098, -0.0800, -0.0740)].map((q) => seat(q, xo, Y2))), brass));
  g.add(mesh(joined([seat(hx(0.0132, -0.0980, -0.0795), xo, Y2), seat(lat([[0.0104, -0.1450], [0.0118, -0.1440], [0.0118, -0.1180], [0.0134, -0.1130], [0.0140, -0.1070], [0.0126, -0.1010], [0.0106, -0.0975]], 26), xo, Y2)]), zinc()));
  // bracket to the rod
  g.add(mesh(joined([rbox(0.088, 0.0026, 0.030, brass, { r: 0.0008 }).geometry.translate(-0.044, 0.3835, 0), new THREE.CylinderGeometry(0.0085, 0.0085, 0.0055, 6).translate(0, 0.3790, 0)]), zinc()));
  return { g, body, knob, cap, dial, flag, window: win, inlet: [X1, 0.3740, 0.0885], outlet: [xo, Y2 - 0.1440, 0] };
}
