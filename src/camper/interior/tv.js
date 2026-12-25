// ~24" Jensen LED TV on a double-jointed arm, bolted to the wood box beside the bed opening (3086, 3087, 3089, 3090): a black steel plate with
// six pan-head screws and a pull rod, two square tubes stacked one over the other, a bracket plate on the back of the TV, and a locking pin with a webbing strap by
// the elbow. Stowed (3090) both tubes lie flat along the box, elbow toward the opening, screen toward the bed. The box stands proud of the wall,
// so in every pose the arm and the TV stay in front of the drape. Left out: the owner's cables and streaming stick.
import * as THREE from 'three';
import { mat } from '../../core/materials.js';
import { Actuator, ease, lerp } from '../../core/anim.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { playSfx, noiseLoop, toneLoop } from '../../core/audio.js';
import { has12V, setLoad } from '../../core/systems.js';
import { K, lmat, meshBox, boxGeo, mergeAt, lcd } from './kit.js';
import { ZONES } from '../../layout.js';
import { roundedRectShape } from '../../core/geom.js';

const D2R = Math.PI / 180;
// a0, a1: directions of the two tubes, psi: where the screen faces (0 = the nose, 90° = the driver's side). Worked out so that nothing comes closer
// than 12 mm to the box, the wall or the drape, on the way either
const POSES = {
  stowed:  { a0: 90 * D2R, a1: -90 * D2R, psi: 0, tilt: 0, label: 'Stowed flat against the box' },
  opening: { a0: 51.7 * D2R, a1: 84.7 * D2R, psi: 143 * D2R, tilt: 0, label: 'In the bed opening (facing the aisle)' },   // 3085, 3086
  bed:     { a0: -6.7 * D2R, a1: 88.6 * D2R, psi: 35 * D2R, tilt: -0.06, label: 'Out, angled at the bed' },               // 3087, 3089
};

export function buildTV(ctx) {
  const { app, root } = ctx;
  const G = 'Media';
  const L1 = 0.275, L2 = 0.210, B = ctx.tvBox, TU = 0.032;
  const J0 = new THREE.Vector3(B.x + 0.030, K.PLAT + 0.77, 0.900);
  const black = lmat('black'), dark = new THREE.MeshStandardMaterial({ name: 'tvSteel', color: 0x17181a, roughness: 0.46, metalness: 0.35 }), zinc = new THREE.MeshStandardMaterial({ name: 'tvBolt', color: 0x9a9c9e, roughness: 0.42, metalness: 0.7 });
  const cyl = (r, h, m, n = 20) => new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, n), m), put = (to, o, x, y, z) => { o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; };
  /** bolt standing upright through a joint: hex head on top, nut and thread end below */
  const bolt = (to, x, z, yt, yb) => { put(to, cyl(0.0078, 0.0055, zinc, 6), x, yt + 0.0027, z); put(to, cyl(0.0105, 0.0014, zinc, 24), x, yt - 0.0002, z); put(to, cyl(0.0078, 0.0075, zinc, 6), x, yb - 0.0040, z); put(to, cyl(0.0040, 0.0070, zinc, 12), x, yb - 0.0105, z); };

  // plate on the box: 18 × 11.7 cm, softened corners, lower edge bent outward, six screws, a pull rod with a ball on its far side
  const base = new THREE.Group(); base.position.copy(J0); root.add(base);
  const px = B.x - J0.x, pw = 0.180, ph = 0.117;
  const pg = new THREE.ExtrudeGeometry(roundedRectShape(pw, ph, 0.010), { depth: 0.0026, bevelEnabled: true, bevelThickness: 0.0006, bevelSize: 0.0006, bevelSegments: 2, curveSegments: 6 }).rotateY(Math.PI / 2);
  const plate = put(root, new THREE.Mesh(pg, dark), B.x + 0.0006, J0.y - 0.010, J0.z + 0.003); plate.name = 'tvPlate';
  put(root, new THREE.Mesh(boxGeo(0.010, 0.0024, pw - 0.02, { r: 0.0011 }), dark), B.x + 0.0060, J0.y - 0.010 - ph / 2 + 0.0010, J0.z + 0.003);
  for (const y of [0.040, -0.034]) for (const z of [-0.068, 0.010, 0.066]) { const s = new THREE.Mesh(new THREE.SphereGeometry(0.0052, 18, 10).scale(0.5, 1, 1), zinc); put(root, s, B.x + 0.0036, J0.y - 0.010 + y, J0.z + 0.003 + z); }
  { const y = J0.y - 0.008, z0 = J0.z + 0.003 + 0.084; put(root, cyl(0.0052, 0.006, zinc, 6), B.x + 0.0075, y, z0).rotation.z = Math.PI / 2; const rod = put(root, cyl(0.0024, 0.040, zinc, 12), B.x + 0.0245, y + 0.006, z0 + 0.012); rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0.80, 0.22, 0.45).normalize()); put(root, new THREE.Mesh(new THREE.SphereGeometry(0.0072, 18, 12), black), B.x + 0.0415, y + 0.0105, z0 + 0.0215); }
  // hinge block: two lugs welded to the plate round the first pivot
  // the tube lies on the upper lug (3084): every part of the arm touches the next one (tests/joints.test.mjs)
  put(base, meshBox(-px + 0.004, 0.006, 0.026, dark), px / 2, -TU / 2 - 0.0030, 0); put(base, meshBox(-px + 0.004, 0.006, 0.026, dark), px / 2, -0.0640, 0); put(base, cyl(0.0125, 0.047, dark, 28), 0, -TU / 2 - 0.0235, 0); bolt(base, 0, 0, 0.0165, -0.0670);
  // square tubes: hollow, seen into at their free ends (3090). Lit like the rest: an unlit black shone grey at night, when the eye is wide open
  const hollow = new THREE.MeshStandardMaterial({ name: 'tubeDark', color: 0x040404, roughness: 1 });
  const tube = (to, len, y, open) => { const x0 = -0.018, x1 = len + 0.018, g = new THREE.Mesh(boxGeo(x1 - x0, TU, TU, { r: 0.0022 }), dark); put(to, g, (x0 + x1) / 2, y, 0); const e = new THREE.Mesh(new THREE.PlaneGeometry(TU - 0.006, TU - 0.006).rotateY(open * Math.PI / 2), hollow); put(to, e, open > 0 ? x1 + 0.0003 : x0 - 0.0003, y, 0); return g; };
  const arm1 = new THREE.Group(); base.add(arm1); const t1 = tube(arm1, L1, 0, 1);
  const elbow = new THREE.Group(); elbow.position.set(L1, 0, 0); arm1.add(elbow);
  const arm2 = new THREE.Group(); elbow.add(arm2); const t2 = tube(arm2, L2, TU + 0.002, -1); bolt(elbow, 0, 0, TU * 1.5 + 0.0025, -TU / 2 - 0.0005); put(elbow, cyl(0.0135, 0.002, zinc, 24), 0, TU / 2 + 0.001, 0);
  // locking pin: 5 cm from the elbow a pin stands upright through the lower tube and into the one above it, so the folded arm cannot move on the
  // road. A wire ring under it carries the webbing strap by a brass eyelet; you pull the strap down to draw the pin (3084, 3086; user)
  const PIN = { x: L1 - 0.050, draw: 0.046 }, pin = new THREE.Group(); pin.name = 'tvPin'; pin.position.x = PIN.x; arm1.add(pin);
  put(pin, cyl(0.0034, TU + 0.030, zinc, 16), 0, 0.0025, 0); put(pin, cyl(0.0046, 0.0040, black, 16), 0, TU / 2 + 0.0145, 0); put(pin, cyl(0.0058, 0.0035, zinc, 20), 0, -TU / 2 - 0.0030, 0); put(pin, cyl(0.0042, 0.0070, zinc, 16), 0, -TU / 2 - 0.0085, 0);
  put(arm1, cyl(0.0068, 0.0012, dark, 24), PIN.x, TU / 2 + 0.0004, 0); put(arm1, cyl(0.0068, 0.0012, dark, 24), PIN.x, -TU / 2 - 0.0004, 0);      // the holes' rims
  put(pin, new THREE.Mesh(new THREE.TorusGeometry(0.0100, 0.0009, 8, 32).rotateY(1.25), zinc), 0.0008, -TU / 2 - 0.0185, 0.001);
  const strapG = new THREE.Group(); strapG.position.y = -TU / 2 - 0.0225; pin.add(strapG); const LEN = 0.370, SHORT = 0.190; let strap;      // it hangs far down over the edge of the cubby in front of its door (3088, 3090)
  { const st = new THREE.PlaneGeometry(0.024, LEN, 2, 18), q = st.attributes.position; for (let i = 0; i < q.count; i++) { const v = (LEN / 2 - q.getY(i)) / LEN; q.setZ(i, 0.007 * Math.sin(v * 3.4) + 0.002 * Math.sin(v * 9)); const w = q.getX(i) * (v < 0.04 ? 0.62 + v * 9.5 : 1), a = 0.85 * Math.sin(v * 3.6); q.setX(i, w * Math.cos(a) + 0.006 * v * v); q.setZ(i, q.getZ(i) + w * Math.sin(a)); q.setY(i, -v * LEN); } st.computeVertexNormals();
    strap = put(strapG, new THREE.Mesh(st, new THREE.MeshStandardMaterial({ name: 'tvStrap', color: 0x141416, roughness: 0.95, side: THREE.DoubleSide })), 0, 0.0065, 0); strap.name = 'tvStrap';
    put(strapG, new THREE.Mesh(new THREE.TorusGeometry(0.0066, 0.0021, 12, 28), mat('brass')), 0, -0.0055, 0.0022).name = 'tvEyelet'; }
  // drawn, or with the arm over the cubby, the strap bunches up on what is below it; the cubby's door lifts it as it opens
  let drawn = 0, lifted = 0; const hang = () => { const z = J0.z - Math.sin(arm1.rotation.y) * PIN.x, over = Math.min(1, Math.max(0, (z - 0.700) / 0.050)); strap.scale.y = Math.min(1 - drawn * PIN.draw / LEN, lerp(1, SHORT / LEN, Math.max(over, lifted))) - 0.0001 * drawn; }, pinSet = (t) => { drawn = t; pin.position.y = -PIN.draw * t; hang(); };
  ctx.tvStrapLift = (e) => { lifted = Math.min(1, e * 6); hang(); };
  // TV end: pivot under the upper tube, tilt block, and a moulded plate that lies flat on the TV's back: four lobes with a hole each (100 mm apart), ribs towards them, four
  // screws in the inner pattern (75 mm). It holds the TV 3.5 cm above its middle (3086, 3090)
  const head = new THREE.Group(); head.position.set(L2, TU + 0.002, 0); arm2.add(head);
  put(head, cyl(0.0125, 0.052, dark, 28), 0, -TU / 2 - 0.0260, 0); bolt(head, 0, 0, TU / 2 + 0.0005, -0.0680);
  const tilt = new THREE.Group(); tilt.position.y = -0.0340; head.add(tilt);
  for (const z of [-0.012, 0.012]) put(tilt, meshBox(0.042, 0.040, 0.004, dark), 0.021, -0.006, z); { const kb = put(tilt, cyl(0.0062, 0.016, black, 16), 0.026, -0.006, 0.022); kb.rotation.x = Math.PI / 2; }
  const BACK = 0.0475;                                                     // plane of the TV's back, measured from the pivot
  { const a = 0.0600, c = 0.0210, k = 0.0150, s = new THREE.Shape(), R = 0.0085; s.moveTo(-a + R, -a); s.lineTo(-c - 0.004, -a); s.bezierCurveTo(-c + 0.004, -a, -c + 0.004, -a + k, 0, -a + k); s.bezierCurveTo(c - 0.004, -a + k, c - 0.004, -a, c + 0.004, -a); s.lineTo(a - R, -a); s.quadraticCurveTo(a, -a, a, -a + R); s.lineTo(a, a - R); s.quadraticCurveTo(a, a, a - R, a);
    s.lineTo(c + 0.004, a); s.bezierCurveTo(c - 0.004, a, c - 0.004, a - k, 0, a - k); s.bezierCurveTo(-c + 0.004, a - k, -c + 0.004, a, -c - 0.004, a); s.lineTo(-a + R, a); s.quadraticCurveTo(-a, a, -a, a - R); s.lineTo(-a, -a + R); s.quadraticCurveTo(-a, -a, -a + R, -a);
    for (const y of [-0.050, 0.050]) for (const z of [-0.050, 0.050]) s.holes.push(new THREE.Path().absarc(z, y, 0.0040, 0, Math.PI * 2, true));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.0044, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelOffset: -0.0008, bevelSegments: 2, curveSegments: 8 }).rotateY(Math.PI / 2).translate(BACK - 0.0052, 0, 0), rib = boxGeo(0.0030, 0.0016, 0.046);
    const v = put(tilt, new THREE.Mesh(mergeAt([[g, [0, 0, 0]], [boxGeo(0.0050, 0.046, 0.030, { r: 0.0012 }), [BACK - 0.0068, -0.004, 0]], ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([y, z]) => [rib, [BACK - 0.0065, y * 0.030, z * 0.030], [-y * z * Math.PI / 4, 0, 0]])]), dark), 0, 0, 0); v.name = 'tvBracket';
    for (const y of [-0.0375, 0.0375]) for (const z of [-0.0375, 0.0375]) { put(tilt, cyl(0.0058, 0.0010, zinc, 20), BACK - 0.0064, y, z).rotation.z = Math.PI / 2; put(tilt, new THREE.Mesh(new THREE.SphereGeometry(0.0042, 16, 8).scale(0.6, 1, 1), zinc), BACK - 0.0074, y, z); } }
  // TV: thin gloss front frame, raised matte housing behind it with a stepped bay for the connectors, slots along its top
  const tv = new THREE.Group(); tv.position.set(BACK + 0.0430, -0.035, 0); tilt.add(tv);
  const W = 0.556, H = 0.335;
  // gloss frame, 1.4 cm at the sides, 2.7 below where the badge sits; a fine raised edge round the screen catches the light; a small button at the lower right (3088, 3085)
  const SW = W - 0.029, SH = H - 0.039, sY = 0.0075, edge = (y, z, h, w) => [boxGeo(0.0024, h, w, { r: 0.0007 }), [0.0092, y, z]];
  const body = new THREE.Mesh(mergeAt([[boxGeo(0.018, H, W, { r: 0.0055 }), [0, 0, 0]], ...[-1, 1].flatMap((k) => [edge(sY + k * (SH / 2 + 0.0008), 0, 0.0018, SW + 0.0034), edge(sY, k * (SW / 2 + 0.0008), SH, 0.0018)]), [boxGeo(0.0020, 0.0060, 0.0080, { r: 0.0006 }), [0.0092, -H / 2 + 0.0125, -W / 2 + 0.036]]]), mat('plasticBlackGloss'));
  body.castShadow = true;
  tv.add(body);
  { const shell = new THREE.MeshStandardMaterial({ name: 'tvBack', color: 0x121314, roughness: 0.72 }), deep = new THREE.MeshStandardMaterial({ name: 'tvBay', color: 0x060607, roughness: 0.8 }), silver = new THREE.MeshStandardMaterial({ name: 'tvPorts', color: 0x8b8d8f, roughness: 0.55, metalness: 0.3 });
    const hw = W / 2 - 0.022, hh = H / 2 - 0.018, s = new THREE.Shape([[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([a, b]) => new THREE.Vector2(a, b)));      // x = world z, y up
    s.holes.push(new THREE.Path([[-hw + 0.030, -0.036], [-hw + 0.030, 0.118], [-hw + 0.098, 0.118], [-hw + 0.098, -0.036]].map(([a, b]) => new THREE.Vector2(a, b))), new THREE.Path([[-hw + 0.120, -hh + 0.022], [-hw + 0.120, -hh + 0.066], [hw - 0.110, -hh + 0.066], [hw - 0.110, -hh + 0.022]].map(([a, b]) => new THREE.Vector2(a, b))));
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.030, bevelEnabled: true, bevelThickness: 0.007, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 3 }).rotateY(-Math.PI / 2); g.translate(-0.006, 0, 0);     // local z of the shape → world -x (away from the screen)
    put(tv, new THREE.Mesh(g, shell), 0, 0, 0).name = 'tvBack'; put(tv, meshBox(0.003, H - 0.048, W - 0.056, deep, [0, 0, 0], { cast: false }), -0.0160, 0, 0);
    put(tv, meshBox(0.020, 0.146, 0.003, silver, [0, 0, 0], { cast: false }), -0.0270, 0.041, -hw + 0.097); for (const [y, h] of [[0.070, 0.016], [0.034, 0.012], [0.012, 0.012], [-0.012, 0.012]]) put(tv, meshBox(0.010, h, 0.0012, deep, [0, 0, 0], { cast: false }), -0.0280, y, -hw + 0.0950);
    for (const z of [-0.012, 0.004, 0.020]) put(tv, cyl(0.0032, 0.006, zinc, 14), -0.0260, -hh + 0.0650, z);
    const vc = document.createElement('canvas'); vc.width = 512; vc.height = 32; const q = vc.getContext('2d'); q.fillStyle = '#17181a'; q.fillRect(0, 0, 512, 32); q.fillStyle = '#030303'; for (let i = 0; i < 64; i++) q.fillRect(i * 8 + 2, 4, 3, 24); const vt = new THREE.CanvasTexture(vc); vt.anisotropy = 8; vt.colorSpace = THREE.SRGBColorSpace;
    put(tv, new THREE.Mesh(new THREE.PlaneGeometry(W * 0.62, 0.011).rotateY(-Math.PI / 2), new THREE.MeshStandardMaterial({ name: 'tvVents', map: vt, roughness: 0.8 })), -0.0433, hh - 0.020, 0); }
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
  const applyPose = (p) => {
    arm1.rotation.y = p.a0; hang();
    arm2.rotation.y = p.a1 - p.a0;
    head.rotation.y = p.psi - p.a1;
    tilt.rotation.z = p.tilt;
  };
  applyPose(cur);
  const move = new Actuator({
    duration: 1.9, ease: ease.inOutCubic,
    apply: (t) => {
      // swing arm1 first, then arm2/head catch up — reads like a hand pulling it out
      const a = Math.min(1, t * 1.25), b = Math.max(0, t * 1.25 - 0.25);
      cur.a0 = lerp(from.a0, to.a0, a); cur.a1 = lerp(from.a1, to.a1, b); cur.psi = lerp(from.psi, to.psi, b); cur.tilt = lerp(from.tilt, to.tilt, t);
      applyPose(cur);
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
  const goPose = (name) => {
    if (name === poseName && !move.moving) return;
    if (locked()) { flash('Pull the strap under the arm first: its pin locks the TV'); playSfx('thunk', tv, { zone: 'camper', volume: 0.25 }); return; }
    if (name === 'stowed') pinAct.set(1);                                  // out of the way while the arm folds over it
    from = { ...cur }; to = { ...POSES[name] }; poseName = name;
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
  let acc = 0;
  app.onUpdate((dt, t) => {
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
