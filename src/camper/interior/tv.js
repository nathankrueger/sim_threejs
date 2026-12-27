// ~24" Jensen LED TV on a double-jointed arm, bolted to the wood box beside the bed opening. Measured over seven photos at once (3084 to 3090; the arm's places agree within 2 mm):
// a black steel plate with six pan-head screws, a pull rod and a spring knob, two 1" square tubes of 13.3 and 20.1 cm one over the other, a moulded bracket on the back of the TV, a
// locking pin with a webbing strap by the elbow. Stowed (3090) both tubes lie flat along the box, elbow toward the opening, screen toward the bed. The set's back, its cables and the
// streaming stick: tv-back.js. Left out: the red and black wires, chargers and the white adapter that lie loose on the cubby.
import * as THREE from 'three';
import { mat } from '../../core/materials.js';
import { Actuator, ease, lerp } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { playSfx, noiseLoop, toneLoop } from '../../core/audio.js';
import { has12V, setLoad } from '../../core/systems.js';
import { K, lmat, boxGeo, mergeAt, lcd } from './kit.js';
import { roundedRectShape } from '../../core/geom.js';
import { faces, tvBackGeo, printMat, stickGeo, STICK, Cable, ropeSkin, braidMat, CLAMP, HDMI2, BACK_DECK } from './tv-back.js';

const D2R = Math.PI / 180;
// a0, a1: directions of the two tubes, psi: where the screen faces (0 = the nose, 90° = the driver's side). `opening` and `bed` as they stand in the photos
const POSES = {
  stowed:  { a0: 90 * D2R, a1: -90 * D2R, psi: 0, tilt: 0, label: 'Stowed flat against the box' },
  opening: { a0: 66.5 * D2R, a1: 100.6 * D2R, psi: 129.5 * D2R, tilt: -0.02, label: 'In the bed opening (facing the aisle)' },   // 3085, 3086, 3087
  inside:  { a0: 55 * D2R, a1: 30 * D2R, psi: 109 * D2R, tilt: -0.02, label: 'In the bed opening, inside the drape' },      // where it goes when the drape is drawn (inferred)
  bed:     { a0: -10.5 * D2R, a1: 10.5 * D2R, psi: 45 * D2R, tilt: -0.015, label: 'Out, angled at the bed' },             // 3088, 3089
};

export function buildTV(ctx) {
  const { app, root } = ctx;
  const G = 'Media';
  const L1 = 0.133, L2 = 0.201, B = ctx.tvBox, TU = 0.0254, GAP = 0.0024, END = 0.0145;      // 1" tube; it ends 14.5 mm past its bolts
  const J0 = new THREE.Vector3(B.x + 0.0443, K.PLAT + 0.77, B.z + 0.0535);
  const black = lmat('black'), dark = new THREE.MeshStandardMaterial({ name: 'tvSteel', color: 0x17181a, roughness: 0.46, metalness: 0.35 }), zinc = new THREE.MeshStandardMaterial({ name: 'tvBolt', color: 0x9a9c9e, roughness: 0.42, metalness: 0.7 });
  const cyl = (r, h, m, n = 20) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, n), m), put = (to, o, x, y, z) => { o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  const cg = (r, h, n = 16) => new THREE.CylinderGeometry(r, r, h, n), lot = (to, list, m, name = '') => { const q = put(to, new THREE.Mesh(mergeAt(list), m), 0, 0, 0); q.name = name; return q; }, HP = Math.PI / 2;
  /** bolt standing upright through a joint: hex head and washer on top, washer, nut and thread end below */
  const bolt = (x, z, yt, yb) => [[cg(0.0083, 0.0062, 6), [x, yt + 0.0046, z]], [cg(0.0110, 0.0015, 24), [x, yt + 0.0008, z]], [cg(0.0110, 0.0015, 24), [x, yb - 0.0008, z]], [cg(0.0083, 0.0088, 6), [x, yb - 0.0059, z]], [cg(0.0047, 0.0060, 12), [x, yb - 0.0132, z]]];
  /** spring knob that locks a slide: black knob, nut (lies along z, pointing to +z) */
  const knob = (x, y, z, s = 1) => [[[cg(0.0055, 0.0170), [x, y, z + s * 0.0175], [HP, 0, 0]]], [[cg(0.0068, 0.0055, 6), [x, y, z + s * 0.0050], [HP, 0, 0]], [cg(0.0040, 0.0090, 12), [x, y, z + s * 0.0045], [HP, 0, 0]]]];

  // plate on the box: 21.6 x 12.5 cm, softened corners, its lower edge bent outward; it reaches 1.7 cm past the box's corner (3086, 3087). Six screws, a hole at the top half behind the
  // slide, and a rod with a ball that stands straight out at its far edge
  const base = new THREE.Group(); base.position.copy(J0); root.add(base); let plate, slideNut;
  const px = B.x - J0.x, pw = 0.216, ph = 0.125, pz = B.z + 0.0885, py = J0.y - 0.0085;
  { const ps = roundedRectShape(pw, ph, 0.009); ps.holes.push(new THREE.Path().absarc(pz - (B.z + 0.0600), 0.0465, 0.0085, 0, Math.PI * 2, true));
    const pg = new THREE.ExtrudeGeometry(ps, { depth: 0.0026, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelSegments: 2, curveSegments: 6 }).rotateY(Math.PI / 2);
    plate = put(root, new THREE.Mesh(pg, dark), B.x + 0.0006, py, pz); plate.name = 'tvPlate'; }
  put(root, new THREE.Mesh(boxGeo(0.0070, 0.0024, pw - 0.02, { r: 0.0011 }), dark), B.x + 0.0045, py - ph / 2 + 0.0010, pz);
  { const X = B.x + 0.0036, sc = [], ball = [[new THREE.SphereGeometry(0.0072, 18, 12), [B.x + 0.0643, J0.y - 0.0037, B.z + 0.1850]]];
    for (const [y, z] of [[0.0325, 0.1700], [0.0325, 0.1060], [0.0355, 0.0120], [-0.0440, 0.1690], [-0.0435, 0.1030], [-0.0430, 0.0090]]) sc.push([new THREE.SphereGeometry(0.0052, 14, 6).scale(0.5, 1, 1), [X, J0.y + y, B.z + z]]);
    sc.push([cg(0.0062, 0.0070, 6), [X + 0.0030, J0.y - 0.0042, B.z + 0.1832], [0, 0, HP]], [cg(0.0024, 0.0560, 12), [X + 0.0300, J0.y - 0.0040, B.z + 0.1841], [0, 0, HP]]);
    const [kb, kn] = knob(B.x + 0.0135, J0.y + 0.0160, B.z + 0.0800); lot(root, [...sc, ...kn], zinc, 'tvScrews'); lot(root, [...ball, ...kb], black, 'tvKnobs'); }
  // hinge at the wall: a slide 5.4 cm wide and 9 cm high on the plate, in it a tongue that carries the upright barrel of the first joint. The first tube lies on the barrel (3084): every
  // part of the arm touches the next one (tests/joints.test.mjs)
  const BAR = 0.0365, t0 = -TU / 2;
  /** the tongue: two upright cheeks beside the barrel, a web to it; seen from the aisle the outer cheek hides the barrel (3084, 3089). `s`: which way its slide lies */
  const tongue = (s, y = 0) => [...[-0.0335, -0.0475].map((z) => [boxGeo(0.0345, 0.0330, 0.0028), [s * 0.0065, t0 - 0.0180 + y, z]]), [boxGeo(0.0100, 0.0320, 0.0260), [0, t0 - 0.0180 + y, -0.0210]], [boxGeo(0.0340, 0.0028, 0.0150), [s * 0.0065, t0 - 0.0040 + y, -0.0405]]];
  lot(base, [[boxGeo(0.0186, 0.0900, 0.0540, { r: 0.0012 }), [px + 0.0032 + 0.0093, 0.0040, -0.0005]], [cg(0.0092, BAR, 24), [0, t0 - 0.0015 - BAR / 2, 0]],
    [boxGeo(-px - 0.0225, 0.0330, 0.0620), [(px - 0.0225) / 2, t0 - 0.0180, -0.0180]], ...tongue(-1)], dark, 'tvHinge');
  lot(base, [...bolt(0, 0, TU / 2, t0 - 0.0015 - BAR), [cg(0.0110, 0.0015, 24), [0, t0 - 0.00075, 0]]], zinc, 'tvBolts');
  // square tubes: hollow, seen into at their ends (3090, 3084). Lit like the rest: an unlit black shone grey at night, when the eye is wide open
  const hollow = new THREE.MeshStandardMaterial({ name: 'tubeDark', color: 0x040404, roughness: 1 });
  const tube = (to, len, y, more = [], holes = []) => { const g = lot(to, [[boxGeo(len + 2 * END, TU, TU, { r: 0.0022 }), [len / 2, y, 0]], ...more], dark, 'tvTube'); lot(to, [1, -1].map((s) => [new THREE.PlaneGeometry(TU - 0.0055, TU - 0.0055).rotateY(s * HP), [s > 0 ? len + END + 0.0003 : -END - 0.0003, y, 0]]).concat(holes), hollow).castShadow = false; return g; };
  const PIN = { x: L1 - 0.028, draw: 0.030 }, UP = TU + GAP, ring = (r, h) => cg(r, h, 24);
  const arm1 = new THREE.Group(); base.add(arm1); const t1 = tube(arm1, L1, 0, [[ring(0.0075, 0.0012), [PIN.x, TU / 2 + 0.0005, 0]], [ring(0.0082, 0.0016), [PIN.x, -TU / 2 - 0.0007, 0]]]);
  const elbow = new THREE.Group(); elbow.position.set(L1, 0, 0); arm1.add(elbow);
  const arm2 = new THREE.Group(); elbow.add(arm2); const t2 = tube(arm2, L2, UP, [[ring(0.0062, 0.0030), [0.028, UP - TU / 2 - 0.0010, 0]]], [[ring(0.0042, 0.0004), [0.056, UP + TU / 2 + 0.0002, 0]]]);       // the bush the pin goes into (3086); a zinc eye in the tube's top (3087)
  lot(arm2, [...bolt(0, 0, UP + TU / 2, -TU / 2), [ring(0.0112, GAP), [0, TU / 2 + GAP / 2, 0]], [new THREE.TorusGeometry(0.0050, 0.0011, 6, 24).rotateX(HP), [0.056, UP + TU / 2, 0]]], zinc, 'tvBolts');
  // locking pin: 2.8 cm from the elbow a pin with a round head stands upright through the lower tube and into the one above it, so the folded arm cannot move on the
  // road. A wire ring under it carries the webbing strap by a brass eyelet; you pull the strap down to draw the pin (3084, 3086; user)
  const pin = new THREE.Group(); pin.name = 'tvPin'; pin.position.x = PIN.x; arm1.add(pin);
  lot(pin, [[cg(0.0034, TU + 0.020), [0, 0.0040, 0]], [cg(0.0042, 0.0060), [0, -TU / 2 - 0.0045, 0]], [new THREE.TorusGeometry(0.0095, 0.0009, 8, 32).rotateY(1.25), [0.0008, -TU / 2 - 0.0155, 0.001]]], zinc); lot(pin, [[new THREE.SphereGeometry(0.0048, 16, 10), [0, TU / 2 + 0.0125, 0]], [cg(0.0062, 0.0055, 18), [0, TU / 2 + 0.0040, 0]]], black);
  // the strap hangs far down in front of the cubby's door, to 2.535 m (3088 and 3089, measured with their cameras: 43 cm from the eyelet's middle; in 3090 it reaches the duvet): straight down from the eyelet, or, with the arm out over the cubby, first across its top and over the edge
  const LEN = 0.415, eyelet = put(pin, new THREE.Mesh(new THREE.TorusGeometry(0.0066, 0.0021, 12, 28), mat('brass')), 0, -TU / 2 - 0.0250, 0.0022), sg = new THREE.PlaneGeometry(1, 1, 2, 26), strap = put(root, new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ name: 'tvStrap', color: 0x141416, roughness: 0.95, side: THREE.DoubleSide })), 0, 0, 0);
  eyelet.name = 'tvEyelet'; strap.name = 'tvStrap'; strap.userData.noMerge = strap.userData.noBatch = true; sg.attributes.position.setUsage(THREE.DynamicDrawUsage); sg.attributes.normal.setUsage(THREE.DynamicDrawUsage);
  let drawn = 0, lifted = 0; const S0 = new THREE.Vector3(), S1 = new THREE.Vector3(), hang = () => {
    const a = arm1.rotation.y, top = ctx.tvCubbyRim + 0.004, ze = B.z - 0.0265, E = S0.set(J0.x + Math.cos(a) * PIN.x, J0.y - TU / 2 - 0.0200 - PIN.draw * drawn, J0.z - Math.sin(a) * PIN.x), over = E.z > ze, d1 = over ? Math.hypot(E.z - ze, E.y - top) : 0, full = LEN - d1;
    const rest = Math.min(full, lerp(full, Math.max(0.02, (over ? top : E.y) - top + 0.010), lifted)), q = sg.attributes.position;      // the opening door pushes the lower end up
    for (let r = 0; r < 27; r++) { const s = r / 26, l = s * (d1 + rest), k = d1 ? Math.min(1, l / d1) : 1, down = Math.max(0, l - d1), v = down / LEN;
      S1.set(E.x + 0.006 * s, over ? E.y + (top - E.y) * k - 0.030 * k * (1 - k) - down : E.y - down, over ? E.z + (ze - E.z) * k : E.z).z -= (0.005 * Math.sin(v * 6) + 0.002) * Math.min(1, down * 30) + (over ? 0.040 * Math.min(1, down / 0.07) : 0);      // over the edge it lies on the door's pull (3089)
     
      const w = 0.0098 * (l < 0.016 ? 0.62 + l * 24 : 1), t = over ? 0.25 * (1 - k) : 0.75 * Math.sin(s * 3.4) * Math.sign(Math.sin(a) + 0.5); for (let c = 0; c < 3; c++) q.setXYZ(r * 3 + c, S1.x + (c - 1) * w * Math.cos(t), S1.y, S1.z + (c - 1) * w * Math.sin(t)); }
    q.needsUpdate = true; sg.computeVertexNormals(); sg.computeBoundingBox(); sg.computeBoundingSphere(); }, pinSet = (t) => { drawn = t; pin.position.y = -PIN.draw * t; hang(); };
  ctx.tvStrapLift = (e) => { lifted = Math.min(1, e * 6); hang(); };
  // TV end: the second tube lies on the barrel; beside it a slide with its own spring knob, screwed to a moulded bracket that lies flat on the set's back: two wings, 200 x 100 mm holes at
  // their corners, ribs towards them, four screws in the 100 x 100 pattern (3086)
  const head = new THREE.Group(); head.position.set(L2, UP, 0); arm2.add(head);
  lot(head, [...bolt(0, 0, TU / 2, t0 - 0.0015 - BAR), [ring(0.0112, 0.0015), [0, t0 - 0.00075, 0]]], zinc, 'tvBolts');
  const ROLL = 0.033, tilt = new THREE.Group(); tilt.position.y = -0.0340; tilt.rotation.order = 'ZYX'; tilt.rotation.x = ROLL; head.add(tilt);      // the set hangs 2 degrees out of level (3084 to 3089)
  const XO = 0.0855, BACK = XO + BACK_DECK, YO = -0.0358, ZO = -0.0335, bz = ZO - 0.016, by = 0.0364 + YO;      // the set's front, its back, its middle; the bracket's middle
  lot(head, [[cg(0.0092, BAR, 24), [0, t0 - 0.0015 - BAR / 2, 0]]], dark);
  { const w = bz + 0.004, y = 0.0195, d = BACK - 0.0055, h = 0.0440, parts = [[boxGeo(0.0030, h + 0.012, 0.0560), [d - 0.0015, y, w]], ...[-1, 1].map((s) => [boxGeo(0.0210, h, 0.0030), [d - 0.0115, y, w + s * 0.0255]])];
    parts.push([boxGeo(0.0110, 0.0330, 0.0500), [d - 0.0060, 0.0340 + t0 - 0.0180, w + 0.0010]], ...tongue(1, 0.0340));
    lot(tilt, parts, dark, 'tvSlide'); const [kb, kn] = knob(d - 0.0170, y + 0.0060, w - 0.0270, -1); lot(tilt, kb, black, 'tvKnobs'); slideNut = kn; }
  { const a = 0.1100, b = 0.0595, c = 0.0300, k = 0.0190, R = 0.0095, s = new THREE.Shape(); s.moveTo(-a + R, -b); s.lineTo(-c - 0.006, -b); s.bezierCurveTo(-c + 0.004, -b, -c + 0.002, -b + k, -c + 0.016, -b + k); s.lineTo(c - 0.016, -b + k); s.bezierCurveTo(c - 0.002, -b + k, c - 0.004, -b, c + 0.006, -b); s.lineTo(a - R, -b); s.quadraticCurveTo(a, -b, a, -b + R); s.lineTo(a, b - R); s.quadraticCurveTo(a, b, a - R, b);
    s.lineTo(c + 0.006, b); s.bezierCurveTo(c - 0.004, b, c - 0.002, b - k, c - 0.016, b - k); s.lineTo(-c + 0.016, b - k); s.bezierCurveTo(-c + 0.002, b - k, -c + 0.004, b, -c - 0.006, b); s.lineTo(-a + R, b); s.quadraticCurveTo(-a, b, -a, b - R); s.lineTo(-a, -b + R); s.quadraticCurveTo(-a, -b, -a + R, -b);
    for (const [y, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) s.holes.push(new THREE.Path().absarc(z * 0.100, y * 0.050, 0.0036, 0, HP * 4, true), new THREE.Path().absarc(z * 0.034, y * 0.031, 0.0026, 0, HP * 4, true), new THREE.Path().absarc(z * 0.075, y * 0.0375, 0.0026, 0, HP * 4, true));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.0034, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelOffset: -0.0008, bevelSegments: 1, curveSegments: 4 }).rotateY(HP).translate(-0.0043, 0, 0), T = [[g, [0, 0, 0]]], X = -0.0062, boss = new THREE.TorusGeometry(0.0062, 0.0014, 5, 14).rotateY(HP);      // its middle is this mesh's own origin; x 0 = the set's back
    for (const y of [-1, 1]) for (const z of [-1, 1]) { T.push([boss, [-0.0052, y * 0.050, z * 0.100]]); const L = Math.hypot(0.060, 0.036); for (const o of [-0.0040, 0.0040]) T.push([boxGeo(0.0032, 0.0014, L), [X, y * (0.030 + o * 0.8), z * (0.062 - o * 0.6)], [-y * z * Math.atan2(0.036, 0.060), 0, 0]]); }
    for (const z of [-0.1065, -0.0880, 0.0880, 0.1065]) T.push([boxGeo(0.0030, 0.0800, 0.0013), [X, 0, z]]); for (let i = 0; i < 7; i++) for (const z of [-1, 1]) T.push([boxGeo(0.0010, 0.0560, 0.0010), [-0.0055, 0.004, z * (0.0905 + i * 0.0022)]]);
    const v = put(tilt, new THREE.Mesh(mergeAt(T), dark), BACK, by, bz); v.name = 'tvBracket';
    const sc = []; for (const y of [-0.050, 0.050]) for (const z of [-0.050, 0.050]) sc.push([cg(0.0058, 0.0012, 20), [BACK - 0.0050, by + y, bz + z], [0, 0, HP]], [cg(0.0040, 0.0040, 18), [BACK - 0.0072, by + y, bz + z], [0, 0, HP]]); lot(tilt, [...sc, ...slideNut], zinc, 'tvScrews'); }
  // TV: thin gloss front frame; behind it the housing (tv-back.js). The group's origin lies 9.5 mm behind the front
  const tv = new THREE.Group(); tv.position.set(XO - 0.0095, YO, ZO); tilt.add(tv);
  const W = 0.545, H = 0.330;
  // gloss frame, 1.4 cm at the sides, 2.7 below where the badge sits; a fine raised edge round the screen catches the light; a small button at the lower right (3088, 3085)
  const SW = W - 0.029, SH = H - 0.039, sY = 0.0075, loop = (o, x) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([y, z]) => [x, sY + y * (SH / 2 + o), z * (SW / 2 + o)]);
  // the edge is one mitred ring of two slopes: as four small rounded bars it broke up into bright specks
  const slope = (A, B, inward) => [0, 1, 2, 3].map((i) => { const j = (i + 1) % 4, my = (A[i][1] + A[j][1]) / 2 - sY, mz = (A[i][2] + A[j][2]) / 2, k = inward ? -1 : 1, up = Math.abs(my) > Math.abs(mz) * SH / SW; return [[1, up ? k * Math.sign(my) : 0, up ? 0 : k * Math.sign(mz)], [A[i], A[j], B[j], B[i]]]; });
  // seen along them, its narrow sides and rounded edges mirrored the lit wall in a line thinner than a pixel: a row of white dashes along the top (from the aisle, 3085). So the frame is satin without a
  // coat of gloss, whose edge-on reflections would be as bright as the wall, and its rounded front edge is shaded like the front
  const frame = boxGeo(0.0120, H, W, { r: 0.0045 }), fn = frame.attributes.normal; for (let t = 0; t < fn.count; t += 3) if (Math.max(...[t, t + 1, t + 2].map((i) => fn.getX(i))) > 0.02) for (let i = t; i < t + 3; i++) { const x = Math.max(0.6, fn.getX(i)), y = fn.getY(i) * 0.1, z = fn.getZ(i) * 0.1, l = Math.hypot(x, y, z); fn.setXYZ(i, x / l, y / l, z / l); }
  const body = new THREE.Mesh(mergeAt([[frame, [0.0030, 0, 0]], [faces([...slope(loop(0.0040, 0.0088), loop(0.0029, 0.0104), false), ...slope(loop(0.0029, 0.0104), loop(-0.0004, 0.0093), true)]), [0, 0, 0]], [boxGeo(0.0020, 0.0060, 0.0080), [0.0092, -H / 2 + 0.0125, -W / 2 + 0.036]]]), new THREE.MeshPhysicalMaterial({ name: 'tvFrame', color: 0x0c0c0d, roughness: 0.42, specularIntensity: 0.35 }));
  body.castShadow = true;
  tv.add(body);
  const back = new THREE.Group(), stick = new THREE.Group(), fine = [], cable = new THREE.MeshStandardMaterial({ name: 'tvBay', color: 0x0a0a0b, roughness: 0.55 }); back.position.x = 0.0095; tv.add(back); back.add(stick);
  { const G2 = tvBackGeo(W, H), S = stickGeo(), silver = new THREE.MeshStandardMaterial({ name: 'tvPorts', color: 0x8b8d8f, roughness: 0.55, metalness: 0.3 }), add = (to, g, m, name, only) => { const o = put(to, new THREE.Mesh(g, m), 0, 0, 0); o.name = name; if (only) fine.push(o); return o; };
    add(back, G2.shell, new THREE.MeshStandardMaterial({ name: 'tvBack', color: 0x121314, roughness: 0.72 }), 'tvBack'); add(back, G2.dark, cable, 'tvCables'); add(back, G2.metal, silver, 'tvPorts', 1); add(back, G2.bolt, zinc, 'tvScrews', 1); add(back, G2.print, printMat(), 'tvPrint', 1).castShadow = false;
    stick.position.set(...STICK.at); stick.rotation.order = 'ZYX'; stick.rotation.y = -STICK.turn; add(stick, S.dark, dark, 'tvStick'); add(stick, S.mark, cable, 'tvStickMark', 1); add(stick, S.metal, silver, 'tvStickPort', 1); for (const o of back.children) o.userData.noPick = true; for (const o of stick.children) o.userData.noPick = true; }
  const scr = lcd(SW, SH, 512, 300, { glow: 0.9 });
  scr.mesh.rotation.y = Math.PI / 2;
  scr.mesh.position.set(0.0095, sY, 0);
  tv.add(scr.mesh);
  // the maker's oval: white ring and letters on black (3085, 3088). Nothing glows while the TV is off
  { const c = document.createElement('canvas'); c.width = 256; c.height = 96; const g = c.getContext('2d'); g.fillStyle = '#d8d8d4'; g.beginPath(); g.ellipse(128, 48, 122, 44, 0, 0, 7); g.fill(); g.fillStyle = '#0a0a0b'; g.beginPath(); g.ellipse(128, 48, 113, 36, 0, 0, 7); g.fill();
    g.fillStyle = '#dededa'; g.font = '700 47px "Times New Roman", Georgia, serif'; g.textAlign = 'center'; g.save(); g.translate(128, 64); g.scale(172 / g.measureText('JENSEN').width, 1); g.fillText('JENSEN', 0, 0); g.restore(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.040, 0.0150).rotateY(Math.PI / 2), new THREE.MeshStandardMaterial({ name: 'tvBadge', map: t, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.position.set(0.0094, -H / 2 + 0.0132, 0); m.userData.noPick = true; tv.add(m); }

  // ---- pose blending
  const cur = { ...POSES.stowed };                                       // starts stowed (user)
  let from = { ...cur }, to = { ...cur }, poseName = 'stowed';
  // ---- the cables that hang between the set and the cubby (3086, 3087, 3084): the bundle of three from the nylon clamp to the corner behind the box, and the pale braided HDMI cable to the coil on the
  // cubby's top. How they lie with the TV in the opening is measured in 3086; turned to the bed it follows 3084 and 3089, behind the stowed TV it is inferred
  const top = ctx.tvCubbyTop, lip = ctx.tvCubbyRim, X1 = 1.934, X0 = X1 - 0.0150, Z0 = B.z - 0.019, q = new THREE.Vector3(), now = { x: 0, z: 0, c: 1, s: 0, ct: 1, st: 0 }, V3 = (a) => new THREE.Vector3(...a);
  const aim = (p) => { now.x = J0.x + L1 * Math.cos(p.a0) + L2 * Math.cos(p.a1); now.z = J0.z - L1 * Math.sin(p.a0) - L2 * Math.sin(p.a1); now.c = Math.cos(p.psi); now.s = Math.sin(p.psi); now.ct = Math.cos(p.tilt); now.st = Math.sin(p.tilt); }, Y0 = J0.y + UP - 0.0340, RC = Math.cos(ROLL), RS = Math.sin(ROLL);
  /** a place on the set → the camper, and back */
  const out = (v, [x, y, z]) => { x += XO; y += YO; z += ZO; { const y1 = y * RC - z * RS; z = y * RS + z * RC; y = y1; } const u = x * now.ct - y * now.st, h = x * now.st + y * now.ct; return v.set(u * now.c + z * now.s + now.x, h + Y0, -u * now.s + z * now.c + now.z); };
  const into = (v, p) => { const a = p.x - now.x, c = p.z - now.z, u = a * now.c - c * now.s, h = p.y - Y0, y = h * now.ct - u * now.st, z = a * now.s + c * now.c; return v.set(u * now.ct + h * now.st - XO, y * RC + z * RS - YO, z * RC - y * RS - ZO); };
  const keepOut = (r, near) => (p, i) => {
    if (p.z > Z0 - r && p.x < X1 + r) { const h = p.x > X0 - r || p.z < Z0 + 0.0105 + r ? lip : top, dy = h + r - p.y, dz = p.z - (Z0 - r), dx = X1 + r - p.x; if (dy > 0) { if (dy <= dz && dy <= dx) p.y += dy; else if (dz < dx) p.z -= dz; else p.x += dx; } }
    if (p.x < B.x + 0.004 + r && p.z > B.z - r) { if (p.x > B.x - 0.030) p.x = B.x + 0.004 + r; else p.z = B.z - r; } else if (p.x < K.bedEdgeX + 0.004 + r && p.z > K.bedOpenZ[1] - r) p.x = K.bedEdgeX + 0.004 + r;
    p.z = Math.min(p.z, K.zR - 0.004 - r);
    if (i > near) { into(q, p); if (Math.abs(q.z) < 0.276 + r && q.y > -0.170 - r && q.y < 0.172 && q.x < 0.03) { const dx = q.x - (q.z > 0.255 && q.y < -0.085 ? -0.074 : -0.046) + r, dy = q.y + 0.170 + r; if (dx > 0) { if (dy < dx && dy < 0.035) p.y -= dy; else { p.x -= dx * now.c; p.z += dx * now.s; } } } } };
  const COIL = { x: 1.735, z: 0.908, rx: 0.112, rz: 0.098 }, coilAt = (v, w) => { const t = (2.8 - w) / (2 * Math.PI), k = 1 - 0.135 * t; return v.set(COIL.x + COIL.rx * k * Math.cos(w) + 0.006 * Math.sin(2.3 * t), top + 0.0037, COIL.z + COIL.rz * k * Math.sin(w) - 0.005 * Math.sin(1.7 * t)); };
  const ya = top + 0.0094, yb = top + 0.0037, endB = [coilAt(new THREE.Vector3(), 2.98), coilAt(new THREE.Vector3(), 2.8)], endA = [[1.468, top + 0.0150, K.zR - 0.030], [1.456, top + 0.0096, K.zR - 0.006]].map(V3);
  // places the two cables go through between their fixed ends, in the camper; `slack`: which of them give way, and where to, until the cable has its length
  const WAYS = {
    opening: { a: [[1.450, 2.7760, 0.586], [1.450, 2.7770, 0.637], [1.455, 2.7850, 0.709], [1.455, 2.7930, 0.816], [1.470, 2.7850, 0.930], [1.482, 2.7680, 1.030]], sa: [[4, [1, 0, 0]], [3, [0.5, 0, 0]]],
      b: [[1.692, 2.8630, 0.350], [1.712, 2.8118, 0.3805], [1.725, 2.7720, 0.4300], [1.712, 2.7400, 0.5080], [1.680, 2.7362, 0.5960], [1.655, 2.7382, 0.6710], [1.640, 2.7440, 0.7420], [1.630, yb, 0.8300]], sb: [[1, [0.6, 0, 0]], [2, [1, 0, 0]], [3, [0.9, 0, 0]], [4, [0.5, 0, 0]]] },
    inside: { a: [[1.660, 2.7850, 0.655], [1.625, 2.7680, 0.740], [1.590, ya, 0.820], [1.572, ya, 0.900], [1.562, ya, 0.990], [1.520, ya, 1.085]], sa: [[3, [-1, 0, 0]], [4, [-1, 0, 0]], [5, [-0.3, 0, 0]]],
      b: [[1.938, 2.9080, 0.517], [1.952, 2.8550, 0.535], [1.945, 2.7900, 0.570], [1.905, 2.7450, 0.615], [1.850, 2.7330, 0.660], [1.785, 2.7360, 0.700], [1.715, 2.7420, 0.742], [1.648, yb, 0.815]], sb: [[3, [0.5, 0, 0.4]], [4, [0.6, 0, 0.6]], [5, [0.4, 0, 0.3]]] },
    bed: { a: [[1.740, 2.7780, 0.745], [1.690, 2.7690, 0.770], [1.622, ya, 0.803], [1.580, ya, 0.900], [1.570, ya, 1.000], [1.525, ya, 1.085]], sa: [[3, [-1, 0, 0]], [4, [-1, 0, 0]], [2, [-0.3, 0, -0.3]]],
      b: [[2.022, 2.9080, 0.968], [2.040, 2.8600, 0.966], [2.044, 2.8000, 0.944], [2.022, 2.7480, 0.882], [1.970, 2.7260, 0.810], [1.895, 2.7200, 0.745], [1.805, 2.7260, 0.722], [1.715, 2.7420, 0.745], [1.648, yb, 0.815]], sb: [[4, [0.1, -0.1, -0.4]], [5, [0.1, -0.1, -0.5]], [6, [0, 0, -0.2]]] },
    stowed: { a: [[1.535, 2.7600, 0.803], [1.572, ya, 0.850], [1.578, ya, 0.950], [1.612, ya, 1.055], [1.690, ya, 1.120], [1.590, ya, 1.152]], sa: [[4, [1, 0, 0]], [3, [0.3, 0, 0]]],
      b: [[1.506, 2.8900, 1.142], [1.494, 2.8150, 1.128], [1.487, yb, 1.050], [1.472, yb, 0.950], [1.468, yb, 0.862], [1.498, yb, 0.800], [1.560, yb, 0.782], [1.606, yb, 0.845]], sb: [[2, [-0.3, 0, 0.4]], [3, [-0.6, 0, 0]], [4, [-0.5, 0, 0]]] },
  };
  const bundle = new Cable(34, 0.675), braid = new Cable(52, 0.835), keepA = keepOut(0.0092, 3), keepB = keepOut(0.0037, 5);
  const seen = (c) => ({ w: c.map((v) => v.clone()), l: c.map((v) => into(new THREE.Vector3(), v)) }), lies = {};
  for (const [k, w] of Object.entries(WAYS)) { aim(POSES[k]); const dir = ([i, d]) => [i + 2, V3(d)], a0 = out(new THREE.Vector3(), CLAMP), a1 = out(new THREE.Vector3(), [CLAMP[0], CLAMP[1] - 0.002, CLAMP[2] - 0.016]), b0 = out(new THREE.Vector3(), HDMI2.from), b1 = out(new THREE.Vector3(), [HDMI2.from[0] - 0.001, HDMI2.from[1] - 0.001, HDMI2.from[2] + 0.018]);
    const lay = (c, pts, slack, keep) => { const s = c.shape(pts, slack.map(dir)); s.forEach((v, i) => { if (i > 3 && i < c.n - 3) keep(v, i); }); return seen(s); };
    lies[k] = { a: lay(bundle, [a0, a1, ...w.a.map(V3), ...endA], w.sa, keepA), b: lay(braid, [b0, b1, ...w.b.map(V3), ...endB], w.sb, keepB) }; }
  const skinA = ropeSkin(34, [[0.0036, -0.0036, -0.0040], [0.0034, 0.0036, -0.0042], [0.0014, -0.0012, 0.0018], [0.0014, 0.0014, 0.0018]], 7, 0, { twist: 0.11, ties: [6, 14, 21] }), skinB = ropeSkin(52, [[0.0034, 0, 0]], 8, 0.0050), woven = braidMat();
  const cables = [[skinA.g, cable, 'tvBundle'], [skinB.g, woven, 'tvBraid']].map(([g, m, name]) => { const o = put(root, new THREE.Mesh(g, m), 0, 0, 0); o.name = name; o.userData.noPick = o.userData.noMerge = o.userData.noBatch = true; return o; });
  { const P = Array.from({ length: 110 }, (_, i) => coilAt(new THREE.Vector3(), 2.8 - i * 0.148)), s = ropeSkin(110, [[0.0034, 0, 0]], 6, 0.0050); s.pose({ p: P, seg: P[40].distanceTo(P[41]) }); const c = put(root, new THREE.Mesh(s.g, woven), 0, 0, 0); c.name = 'tvBraidCoil'; c.userData.noPick = true;
    const e = P[109], d = e.clone().sub(P[108]).normalize(), h = put(root, new THREE.Mesh(boxGeo(0.0250, 0.0110, 0.0180, { r: 0.0022 }), black), e.x + d.x * 0.012, top + 0.0058, e.z + d.z * 0.012); h.rotation.y = Math.atan2(-d.z, d.x); h.name = 'tvBraidPlug'; h.userData.noPick = true; }
  let was = lies.stowed; const follow = (p, t = 1) => { aim(p); const g = lies[poseName]; bundle.blend(was.a, g.a, t, out, keepA); braid.blend(was.b, g.b, t, out, keepB, bundle); skinA.pose(bundle); skinB.pose(braid); };
  const applyPose = (p, t) => {
    arm1.rotation.y = p.a0; hang();
    arm2.rotation.y = p.a1 - p.a0;
    head.rotation.y = p.psi - p.a1;
    tilt.rotation.z = p.tilt; follow(p, t);
    // the stick hangs lower than the cubby's lip: on its way across, the lip pushes it up from behind
    out(q, STICK.at); const w = q.z > Z0 - 0.02 ? Math.min(1, Math.max(0, 1 - (Math.abs(q.x - 1.9215) - 0.0265) / 0.040)) : 0; stick.rotation.z = -0.78 * w * w * (3 - 2 * w);
  };
  applyPose(cur);
  const move = new Actuator({
    duration: 1.9, ease: ease.inOutCubic,
    apply: (t) => {
      // all three joints together: on every way between the positions nothing then comes closer than 9 mm to the wall, the box, its lever or the arm itself
      for (const k of ['a0', 'a1', 'psi', 'tilt']) cur[k] = lerp(from[k], to[k], t);
      applyPose(cur, t);
    },
    onArrive: (t) => { playSfx('click', tv, { zone: 'camper', volume: 0.4 }); if (t && pinAct) pinAct.set(0); },      // the pin goes back into its hole (3084)
  });
  // the pin: folded away, the arm stays put until you have pulled it
  const pinAct = new Actuator({ duration: 0.35, ease: ease.inOut, apply: pinSet, onStart: () => playSfx('click', pin, { zone: 'camper', volume: 0.5 }) });
  const locked = () => poseName === 'stowed' && !move.moving && pinAct.target < 0.5;
  registerInteractable([strap, ...pin.children.filter((o) => o.isMesh)], {
    id: 'tv.pin', label: 'TV locking pin', group: G,
    action: () => { if (poseName !== 'stowed') { flash('The pin locks the arm only when the TV is folded away'); return; } pinAct.toggle(); },
    state: () => (poseName !== 'stowed' ? 'Resting in the arm' : pinAct.target > 0.5 ? 'Pulled: the TV can swing out' : 'In: the TV is locked'), verb: () => (pinAct.target > 0.5 ? 'Push back in' : 'Pull down'),
  });
  const goPose = (name, dur = 1.9) => {
    if (name === 'opening' && ctx.drapeAct?.target > 0.5) name = 'inside';
    if (name === poseName && !move.moving) return;
    if (locked()) { flash('Pull the strap under the arm first: its pin locks the TV'); playSfx('thunk', tv, { zone: 'camper', volume: 0.25 }); return; }
    if (name === 'stowed') pinAct.set(1);                                  // out of the way while the arm folds over it
    from = { ...cur }; to = { ...POSES[name] }; poseName = name; was = { a: seen(bundle.p), b: seen(braid.p) }; move.duration = dur;
    move.set(0, { instant: true }); move.set(1);
    playSfx('drawer', tv, { zone: 'camper', volume: 0.3 });
  };
  registerInteractable([plate, t1, t2, body], {
    id: 'tv.arm', label: 'TV swing arm', group: G,
    action: () => goPose(poseName === 'stowed' ? 'opening' : 'stowed'),
    state: () => POSES[poseName].label + (move.moving ? ' (moving)' : locked() ? ' · locked by its pin' : ''),
    verb: () => (poseName === 'stowed' ? 'Swing out' : 'Stow against the box'),
    extra: [{ label: 'Stow', action: () => goPose('stowed') }, { label: 'In opening', action: () => goPose('opening') }, { label: 'Face bed', action: () => goPose('bed') }],
  });

  // ---- power / screen content / sound
  const st = { on: false, ch: 0, boot: 0 };
  const channels = ['Montana Outdoors', 'Weather', 'Trail Cam'];
  const pad = toneLoop({ type: 'sine', frequency: 196, gain: 0.04, object: tv, zone: 'camper', refDistance: 0.8 });
  const pad2 = toneLoop({ type: 'sine', frequency: 247, gain: 0.03, object: tv, zone: 'camper', refDistance: 0.8 });
  const wind = noiseLoop({ type: 'pink', filters: [{ type: 'bandpass', frequency: 600, Q: 0.4 }], gain: 0.12, object: tv, zone: 'camper', refDistance: 0.8 });
  const power = (on) => {
    if (on && !has12V()) { flash('No 12V power'); return; }
    st.on = on; st.boot = on ? 2.2 : 0;
    playSfx('beep', tv, { zone: 'camper', volume: 0.3 });
  };
  app.devices.tv = { power, isOn: () => st.on };
  registerInteractable([scr.mesh], {
    id: 'tv.power', label: 'TV power', group: G,
    action: () => power(!st.on),
    state: () => (st.on ? `On · ${channels[st.ch]}` : 'Off'),
    verb: () => (st.on ? 'Turn off' : 'Turn on'),
    extra: [{ label: 'Ch +', action: () => { if (st.on) st.ch = (st.ch + 1) % channels.length; } }],
  });

  const g = scr.ctx, w = scr.canvas.width, h = scr.canvas.height;
  let acc = 0; const eye = new THREE.Vector3();
  app.onUpdate((dt, t) => {
    if (poseName === 'opening' && ctx.drapeAct?.target > 0.5) goPose('inside', 0.9);      // the drape is being drawn: out of its way
    // folded against the box the sockets, screws and signs of the back can only be seen from behind the set, close by
    const near = poseName !== 'stowed' || move.moving || app.explode?.active || (root.worldToLocal(eye.copy(app.camera.position)).x < J0.x + XO && Math.hypot(eye.x - J0.x, eye.y - J0.y, eye.z - J0.z) < 2.2); for (const o of fine) o.visible = near;
    if (st.on && !has12V()) st.on = false;
    scr.mat.emissiveIntensity = st.on ? 0.9 : 0;
    setLoad('tv', st.on ? 2.5 : 0);
    const vol = st.on && st.boot <= 0 ? 1 : 0;
    pad.setLevel(vol * (0.6 + 0.4 * Math.sin(t * 0.3))); pad2.setLevel(vol * (0.5 + 0.5 * Math.sin(t * 0.21 + 1)));
    pad.setFreq([196, 220, 174.6, 196][Math.floor(t / 4) % 4]); pad2.setFreq([247, 277, 220, 294][Math.floor(t / 4) % 4]);
    wind.setLevel(vol * (st.ch === 0 ? 0.8 : 0.2));
    if (!st.on) return;
    st.boot -= dt;
    acc += dt;
    if (acc < 1 / 15) return;
    acc = 0;
    if (st.boot > 0) {
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      g.fillStyle = `rgba(220,230,240,${Math.min(1, (2.2 - st.boot) * 1.2)})`; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.fillText('JENSEN', w / 2, h / 2 + 18);
      scr.update(); return;
    }
    drawChannel(g, w, h, st.ch, t, channels[st.ch]);
    scr.update();
  });
  return { goPose, power, pose: () => poseName };
}

function drawChannel(g, w, h, ch, t, name) {
  if (ch === 1) { // weather map
    g.fillStyle = '#123a6b'; g.fillRect(0, 0, w, h);
    g.fillStyle = '#2c6e3f'; g.beginPath(); g.moveTo(40, 60); g.lineTo(470, 40); g.lineTo(480, 250); g.lineTo(60, 270); g.fill();
    for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(120,220,120,${0.25 + 0.15 * Math.sin(t + i)})`; g.beginPath(); g.ellipse(150 + i * 50 + Math.sin(t * 0.5 + i) * 20, 120 + (i % 3) * 40, 60, 30, 0.3, 0, 7); g.fill(); }
    g.fillStyle = '#fff'; g.font = 'bold 22px sans-serif'; g.textAlign = 'left'; g.fillText('BOZEMAN  58°', 20, 290 - 12); g.fillText('WEST YELLOWSTONE  41°', 250, 290 - 12);
  } else if (ch === 2) { // trail cam: dim night-vision forest
    g.fillStyle = '#101810'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { const x = (i * 41 + 13) % w; g.fillStyle = `rgba(90,130,90,${0.4 + (i % 3) * 0.15})`; g.fillRect(x, 0, 10 + (i % 4) * 6, h); }
    const ex = (t * 30) % (w + 100) - 50; g.fillStyle = 'rgba(200,230,200,0.85)'; g.beginPath(); g.ellipse(ex, 210, 34, 18, 0, 0, 7); g.fill(); g.fillRect(ex + 22, 180, 8, 22);
    g.fillStyle = '#9f9'; g.font = '16px monospace'; g.textAlign = 'left'; g.fillText(`CAM 2  ${new Date().toLocaleTimeString()}`, 12, 22);
  } else { // mountain scenery with parallax + clouds
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, '#4f86c6'); sky.addColorStop(1, '#bcd4e8'); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4; i++) { const cx = ((t * (6 + i * 3) + i * 160) % (w + 200)) - 100; g.fillStyle = 'rgba(255,255,255,0.8)'; g.beginPath(); g.ellipse(cx, 50 + i * 18, 60, 16, 0, 0, 7); g.fill(); }
    const ridge = (yb, amp, col, sp, f) => { g.fillStyle = col; g.beginPath(); g.moveTo(0, h); for (let x = 0; x <= w; x += 8) g.lineTo(x, yb - amp * (0.5 + 0.5 * Math.sin((x + t * sp) * f) * Math.sin((x + t * sp) * f * 2.3 + 1))); g.lineTo(w, h); g.fill(); };
    ridge(170, 90, '#7a8ea6', 4, 0.012); ridge(205, 60, '#3f5f45', 10, 0.02); ridge(250, 40, '#24402a', 22, 0.035);
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.font = 'bold 16px sans-serif'; g.textAlign = 'left'; g.fillText(name.toUpperCase(), 14, h - 14);
  }
}
