// Fire extinguisher in its bracket on the cabinet's side, beside the entry door. Places from 3122, 3069 and 3070 together (their rays miss each other by 1 to 4 mm): white
// bottle 7.6 cm thick, 30 cm to the neck; satin valve whose nozzle points forward and 30° into the aisle, a round gauge at a right angle to it, black levers that rise to the
// rear, a pale leaf and the pull pin's wire; ribbed black bracket, strap that hangs a little lower in front. The words on the red panel are as far as they can be
// read in 3069, the ends of the lines round the corner are filled in; the small grey print is drawn as lines.
import * as THREE from 'three';
import { K, lmat, mergeAt, boxGeo } from './kit.js';
import { registerInteractable, flash } from '../../core/interact.js';

const V2 = (x, y) => new THREE.Vector2(x, y), H = Math.PI / 2, W = 768, Q = 768, R = 0.0378;
export function buildExtinguisher(root) {
  const fe = new THREE.Group(); fe.name = 'extinguisher'; fe.position.set(-1.917, 1.456, K.KF - 0.0440); root.add(fe);      // it hangs just clear of the mat
  const add = (list, m, name, turn = 0) => { const o = new THREE.Mesh(mergeAt(list), m); o.name = name; o.rotation.y = turn; o.castShadow = o.receiveShadow = true; fe.add(o); return o; }, turnY = Math.PI / 6;
  const steel = new THREE.MeshStandardMaterial({ name: 'valveSteel', color: 0xbdbcb8, metalness: 0.8, roughness: 0.40 }), lathe = (p, n) => new THREE.LatheGeometry(p.map(([r, y]) => V2(r, y)), n), cyl = (r, l, n = 16) => new THREE.CylinderGeometry(r, r, l, n), box = (w, h, d, r = 0) => boxGeo(w, h, d, { r, tile: 1 });
  const can = add([[lathe([[0, 0.0030], [0.0290, 0.0030], [0.0320, 0], [0.0352, 0.0008], [0.0372, 0.0040], [R, 0.0095], [R, 0.2560], [0.0371, 0.2650], [0.0348, 0.2745], [0.0305, 0.2835], [0.0245, 0.2905], [0.0175, 0.2948], [0.0130, 0.2972], [0.0121, 0.3010], [0.0121, 0.3130]], 36), [0, 0, 0]]], new THREE.MeshPhysicalMaterial({ name: 'extinguisherPaint', color: 0xf1f0ed, roughness: 0.28, clearcoat: 0.6 }), 'extinguisherBottle');
  // valve in its own frame: +x is where the nozzle points, -z the gauge
  const metal = add([[lathe([[0.0120, 0.3125], [0.0142, 0.3135], [0.0146, 0.3165], [0.0140, 0.3190], [0.0098, 0.3200], [0.0098, 0.3390], [0.0085, 0.3405], [0, 0.3405]], 24), [0, 0, 0]],
    [cyl(0.0088, 0.0130, 6).rotateZ(H), [0.0170, 0.3295, 0]], [lathe([[0.0048, 0.0010], [0.0050, 0.0350], [0.0070, 0.0350], [0.0074, 0.0335], [0.0070, 0]].reverse(), 20).rotateZ(-H), [0.0215, 0.3292, 0]],
    [cyl(0.0062, 0.0170).rotateX(H), [0, 0.3265, -0.0130]], [cyl(0.0008, 0.0440, 7).rotateX(H), [-0.0060, 0.3442, 0]], [new THREE.TorusGeometry(0.0125, 0.0008, 6, 26).rotateY(H).rotateZ(0.5), [-0.0120, 0.3370, -0.0250]]], steel, 'extinguisherValve', turnY);
  // gauge: pale rim, printed face, a round clear cover (its shine is on the rim)
  const pale = add([[lathe([[0.0100, -0.0060], [0.0162, -0.0050], [0.0172, -0.0020], [0.0172, 0.0050], [0.0160, 0.0068], [0.0142, 0.0066], [0.0138, 0.0040]], 30).rotateX(-H), [0, 0.3224, -0.0270]],
    [box(0.0125, 0.0330, 0.0013, 0.0005).rotateX(0.62).rotateZ(0.62), [-0.0130, 0.3360, 0.0165]]], lmat('whitePlastic'), 'extinguisherTag', turnY);
  // levers: a strip bent along [x, y], w wide; the upper one ends in a broad thumb piece
  const strip = (p, w, t) => p.slice(1).map(([x, y, k = 1], i) => { const [a, b] = p[i], L = Math.hypot(x - a, y - b); return [box(L + t, t, w * k, 0.0006).rotateZ(Math.atan2(y - b, x - a)), [(a + x) / 2, (b + y) / 2, 0]]; });
  const lever = add([...strip([[0.0225, 0.3440], [-0.0020, 0.3580], [-0.0250, 0.3600, 1.15], [-0.0430, 0.3560, 1.6]], 0.0150, 0.0024), ...strip([[0.0215, 0.3385], [0, 0.3440], [-0.0290, 0.3435]], 0.0130, 0.0022), [box(0.0065, 0.0130, 0.0165, 0.0012), [0.0215, 0.3440, 0]], [box(0.0150, 0.0100, 0.0150, 0.0010), [0.0040, 0.3440, 0]]], lmat('black'), 'extinguisherLevers', turnY - 0.26);
  const strap = new THREE.CylinderGeometry(R + 0.0016, R + 0.0016, 0.0200, 36, 1, true).rotateZ(-0.105), a = 0.62;
  add([[strap, [0, 0.1960, 0]], [box(0.0060, 0.0215, 0.0300, 0.0014).rotateY(a), [Math.cos(a) * (R + 0.0035), 0.1960, -Math.sin(a) * (R + 0.0035)]],
    // the bracket on the wood: back plate, a ledge under the neck with fine ribs, two short arms to the strap
    [box(0.0600, 0.1450, 0.0050, 0.0010), [-0.0110, 0.2370, 0.0410]], [box(0.0600, 0.0070, 0.0240, 0.0010), [-0.0110, 0.3060, 0.0300]], ...[0, 1, 2, 3, 4].map((i) => [box(0.0014, 0.0030, 0.0220), [0.0135 - i * 0.0100, 0.3105, 0.0300]]), [box(0.0460, 0.0200, 0.0080), [-0.0080, 0.1960, 0.0390]]], lmat('blackMatte'), 'extinguisherBlack');

  const c = document.createElement('canvas'); c.width = W; c.height = Q; const g = c.getContext('2d'), LW = 640; g.fillStyle = '#f1f0ed'; g.fillRect(0, 0, W, Q);
  let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, print = (x0, x1, y, h, col) => { g.fillStyle = col; for (let x = x0; x < x1 - 4;) { const w = Math.min(x1 - x, 5 + rnd() * 20); g.fillRect(x, y, w, h); x += w + 3; } };
  for (let y = 34, k = 0; y < 700; y += 8.2, k++) print(14, 214 - ([9, 20, 33, 47, 60, 70].includes(k) ? 90 : 0), y, 3.6, (k > 5 && k < 9) || (k > 44 && k < 48) || k > 64 ? '#b0565a' : '#77787c');
  const say = (s, x, y, cap, wide, align = 'left') => { g.save(); g.font = `700 ${(cap / 0.716).toFixed(1)}px Arial, Helvetica, sans-serif`; g.textAlign = align; g.translate(x, y); if (wide) g.scale(Math.min(1.15, wide / g.measureText(s).width), 1); g.fillText(s, 0, 0); g.restore(); };
  g.fillStyle = '#b81a1f'; g.fillRect(230, 0, 352, 528); g.fillStyle = '#7e0f14'; for (const y of [104, 200, 346]) g.fillRect(230, y, 352, 2.5);
  g.fillStyle = '#f3efec'; say('INSTRUCTIONS', 412, 50, 28, 270, 'center'); say("MODE D'EMPLOI", 408, 92, 28, 310, 'center'); [['1.', 142], ['2.', 238], ['3.', 384]].forEach(([s, y]) => say(s, 240, y, 27)); g.fillStyle = '#efd9d6';
  [[128, ['PULL PIN. HOLD UNIT UPRIGHT.', 'TIRER SUR LA GOUPILLE.', "TENIR L'APPAREIL À LA VERTICALE."]], [224, ['AIM AT BASE OF FIRE. STAND', '2 METERS (6 FEET).', 'VISER LA BASE DU FEU.', 'SE TENIR À 1,8 MÈTRE (6 PI)', 'DE DISTANCE.']], [370, ['DEPRESS AND SQUEEZE.', 'SWEEP SIDE TO SIDE.', 'ENFONCER ET COMPRIMER.', 'PULVÉRISER PAR MOUVEMENTS', 'LATÉRAUX.']]].forEach(([y, l]) => l.forEach((s, i) => say(s, 284, y + 8 + i * 21.5, 12.5, Math.min(290, s.length * 9.6))));
  g.strokeStyle = '#2a2a2c'; g.lineWidth = 3; g.beginPath(); g.moveTo(268, 548); g.lineTo(256, 570); g.lineTo(280, 570); g.closePath(); g.stroke(); g.strokeRect(428, 550, 18, 18); for (let i = 0; i < 4; i++) { print(292, 400 - i * 14, 546 + i * 7, 3.4, '#4a4b4f'); print(456, 556, 546 + i * 7, 3.4, '#4a4b4f'); }
  // blue signs: bin and flames, spilled liquid · the maker's name
  for (const x of [256, 428]) { g.fillStyle = '#2766a8'; g.beginPath(); g.roundRect(x, 596, 98, 88, 8); g.fill(); } g.fillStyle = '#e9eef3'; g.beginPath(); g.moveTo(274, 632); g.lineTo(310, 632); g.lineTo(305, 674); g.lineTo(280, 674); g.fill(); g.beginPath(); g.ellipse(296, 618, 22, 9, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(320, 674); g.quadraticCurveTo(312, 640, 330, 618); g.quadraticCurveTo(334, 640, 344, 634); g.quadraticCurveTo(350, 660, 342, 674); g.fill(); g.beginPath(); g.moveTo(444, 672); g.lineTo(468, 616); g.lineTo(500, 628); g.lineTo(492, 660); g.quadraticCurveTo(470, 678, 444, 672); g.fill();
  g.fillStyle = '#232326'; g.save(); g.translate(326, 730); g.rotate(Math.PI / 4); g.fillRect(-15, -15, 30, 30); g.restore(); g.fillStyle = '#f1f0ed'; g.fillRect(321, 720, 10, 20); g.fillStyle = '#232326'; say('FIRST ALERT', 354, 738, 15);
  // the gauge's face stands beside the label on the same picture
  { const x = 704, y = 64; g.fillStyle = '#e9dfe0'; g.fillRect(LW, 0, 128, 128); g.lineWidth = 9; for (const [col, a0, a1] of [['#c23b3b', 2.5, 3.9], ['#3d9a57', 3.9, 5.3], ['#c23b3b', 5.3, 6.9]]) { g.strokeStyle = col; g.beginPath(); g.arc(x, y, 40, a0, a1); g.stroke(); } g.strokeStyle = '#3a3236'; g.lineWidth = 4; g.beginPath(); g.moveTo(x + 5, y + 14); g.lineTo(x - 9, y - 32); g.stroke(); g.fillStyle = '#6e6468'; g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); print(676, 732, 92, 4, '#5a5054'); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const wrap = new THREE.CylinderGeometry(R + 0.0003, R + 0.0003, 0.1360, 32, 1, true, H - 0.105, 2.967), dial = new THREE.CircleGeometry(0.0142, 26), px = (geo, x0, y0, w, h) => { const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, (x0 + uv.getX(i) * w) / W, 1 - (y0 + (1 - uv.getY(i)) * h) / Q); return geo; };
  px(wrap, 0, 0, LW, Q); px(dial, LW + 8, 8, 112, 112); dial.rotateY(Math.PI).translate(0, 0.3224, -0.0325).rotateY(turnY);
  const lab = add([[wrap, [0, 0.1190, 0]], [dial, [0, 0, 0]]], new THREE.MeshStandardMaterial({ name: 'extinguisherLabel', map: t, roughness: 0.35 }), 'extinguisherLabel'); lab.castShadow = false;
  registerInteractable([can, lab, metal, lever, pale], { id: 'entry.extinguisher', label: 'Fire extinguisher', group: 'Entry', action: () => flash('Gauge in the green — charged'), state: () => 'Charged', verb: () => 'Check gauge' });
}
