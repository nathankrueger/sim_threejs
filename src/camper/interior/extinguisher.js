// Fire extinguisher in its bracket on the cabinet's side, beside the entry door (5603, 3123, 3093): white bottle 8.4 cm thick and 35 cm high up to the neck,
// metal valve with nozzle and round gauge, black carry handle and squeeze lever, pull pin with its ring and tag, black strap. On the label only what the
// photos show: grey print, reddish lines, a red panel with the steps 1, 2, 3, small blue signs; words that cannot be read are drawn as lines.
import * as THREE from 'three';
import { K, lmat, mergeAt } from './kit.js';
import { registerInteractable, flash } from '../../core/interact.js';

const V2 = (x, y) => new THREE.Vector2(x, y), boxGeometry = (w, h, d) => new THREE.BoxGeometry(w, h, d);
export function buildExtinguisher(root) {
  const fe = new THREE.Group(); fe.name = 'extinguisher'; fe.position.set(K.xR + 0.164, K.F + 0.074, K.KF - 0.050);      // it hangs, its foot 4 cm over the mat (3122 and 3069)
  root.add(fe);
  const steel = new THREE.MeshStandardMaterial({ color: 0xb9babb, metalness: 0.85, roughness: 0.38 }), add = (list, m, name) => { const o = new THREE.Mesh(mergeAt(list), m); o.name = name; o.castShadow = o.receiveShadow = true; fe.add(o); return o; };
  const R = 0.0420, body = new THREE.LatheGeometry([[0, 0.0040], [0.0330, 0.0040], [0.0360, 0], [0.0395, 0.0010], [0.0416, 0.0045], [R, 0.0100], [R, 0.2980], [0.0412, 0.3060], [0.0388, 0.3140], [0.0345, 0.3225], [0.0285, 0.3300], [0.0215, 0.3355], [0.0155, 0.3385], [0.0135, 0.3420], [0.0130, 0.3520], [0, 0.3520]].map(([r, y]) => V2(r, y)), 32);
  const can = new THREE.Mesh(body, new THREE.MeshPhysicalMaterial({ color: 0xf1f0ed, roughness: 0.28, clearcoat: 0.6 })); can.castShadow = can.receiveShadow = true; fe.add(can);
  const cyl = (r, l, seg = 16) => new THREE.CylinderGeometry(r, r, l, seg), rot = (g, x, y = 0, z = 0) => g.rotateX(x).rotateY(y).rotateZ(z), H = Math.PI / 2;
  // valve block on the neck, nozzle toward the aisle and a little down, gauge on a short stem toward the door
  const metal = add([[cyl(0.0165, 0.0060, 20), [0, 0.3550, 0]], [cyl(0.0110, 0.0300), [0, 0.3700, 0]], [rot(cyl(0.0070, 0.0380), 0, 0, H - 0.35), [0.0230, 0.3650, 0]], [rot(cyl(0.0080, 0.0060), 0, 0, H - 0.35), [0.0400, 0.3588, 0]],
    [rot(cyl(0.0075, 0.0200), H), [0, 0.3760, -0.0180]], [rot(new THREE.LatheGeometry([[0, 0.0050], [0.0160, 0.0050], [0.0185, 0.0035], [0.0190, 0], [0.0185, -0.0050], [0.0160, -0.0065], [0, -0.0065]].map(([r, y]) => V2(r, y)).reverse(), 24), -H), [0.0040, 0.3790, -0.0370]],
    [rot(cyl(0.0011, 0.0560, 8), H), [0.0060, 0.3965, 0.0020]], [new THREE.TorusGeometry(0.0110, 0.0009, 6, 22).rotateY(H), [0.0060, 0.3900, -0.0270]]], steel, 'extinguisherValve');
  const rod = (a, b, w, t) => { const A = V2(...a), B = V2(...b), g = boxGeometry(A.distanceTo(B) + t, t, w); g.rotateZ(Math.atan2(B.y - A.y, B.x - A.x)); return [g, [(A.x + B.x) / 2, (A.y + B.y) / 2, 0]]; };
  const black = add([rod([-0.0160, 0.3840], [0.0230, 0.4020], 0.0170, 0.0022), rod([0.0230, 0.4020], [0.0460, 0.4000], 0.0170, 0.0022), rod([-0.0160, 0.3850], [0.0140, 0.4200], 0.0150, 0.0022), rod([0.0140, 0.4200], [0.0400, 0.4340], 0.0210, 0.0024), rod([0.0400, 0.4340], [0.0480, 0.4320], 0.0260, 0.0026), [boxGeometry(0.0060, 0.0180, 0.0180), [-0.0150, 0.3800, 0]],
    // strap two thirds up with its buckle, back plate of the bracket and its arm under the neck
    [new THREE.CylinderGeometry(R + 0.0014, R + 0.0014, 0.0190, 32, 1, true), [0, 0.2360, 0]], [boxGeometry(0.0050, 0.0240, 0.0230).rotateY(0.62), [0.0375, 0.2350, -0.0262]],
    [boxGeometry(0.0560, 0.2100, 0.0050), [-0.0060, 0.2700, 0.0490]], [boxGeometry(0.0400, 0.0160, 0.0400), [-0.0080, 0.3620, 0.0300]], [boxGeometry(0.0300, 0.0190, 0.0100), [-0.0060, 0.2360, 0.0450]]], lmat('blackMatte'), 'extinguisherBlack');
  add([[boxGeometry(0.0110, 0.0300, 0.0008).rotateX(0.75), [0.0060, 0.3900, 0.0370]], [rot(cyl(0.0150, 0.0010, 22), H), [0.0040, 0.3790, -0.0438]]], lmat('whitePlastic'), 'extinguisherTag');
  const c = document.createElement('canvas'), W = c.width = 512, Q = c.height = 640, g = c.getContext('2d'); g.fillStyle = '#f1f0ed'; g.fillRect(0, 0, W, Q);
  let q = 7; const rnd = () => (q = (q * 16807) % 2147483647) / 2147483647, print = (x0, x1, y, h, col) => { g.fillStyle = col; for (let x = x0; x < x1 - 4;) { const w = Math.min(x1 - x, 6 + rnd() * 22); g.fillRect(x, y, w, h); x += w + 3; } };
  for (let y = 26, k = 0; y < 590; y += 9.2, k++) print(58, 236 - (k % 9 === 8 ? 90 : 0), y, 4.2, [8, 9, 21, 22, 23, 40, 41, 42, 59, 60, 61].includes(k) ? '#b0474a' : '#6d6e72');
  g.fillStyle = '#c3151d'; g.fillRect(250, 6, 250, 402); g.fillStyle = '#ffffff'; g.fillRect(262, 118, 226, 2); g.fillRect(262, 218, 226, 2); g.fillRect(262, 318, 226, 2);
  for (const [y, h] of [[26, 26], [66, 26]]) print(300, 470, y, h, '#ffffff'); g.fillStyle = '#ffffff'; g.font = '700 34px Arial, Helvetica, sans-serif'; ['1.', '2.', '3.'].forEach((t, k) => { g.fillStyle = '#ffffff'; g.fillText(t, 262, 154 + k * 100); for (let n = 0; n < 5; n++) print(300, 488 - (n === 4 ? 70 : 0), 134 + k * 100 + n * 16, 7, '#f7dcdc'); });
  for (let n = 0; n < 4; n++) print(300, 488, 424 + n * 10, 4, '#55565a'); g.fillStyle = '#2f6fb5'; for (const x of [268, 340, 412]) g.fillRect(x, 476, 58, 78); g.fillStyle = '#ffffff'; for (const x of [268, 340, 412]) { g.fillRect(x + 12, 492, 9, 46); g.fillRect(x + 27, 502, 20, 9); g.fillRect(x + 27, 520, 9, 18); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const lab = new THREE.Mesh(new THREE.CylinderGeometry(R + 0.0004, R + 0.0004, 0.1500, 28, 1, true, H - 0.92, 2.95), new THREE.MeshStandardMaterial({ name: 'extinguisherLabel', map: t, roughness: 0.35 })); lab.position.y = 0.1500; lab.receiveShadow = true; fe.add(lab);
  registerInteractable([can, lab, metal, black], { id: 'entry.extinguisher', label: 'Fire extinguisher', group: 'Entry', action: () => flash('Gauge in the green — charged'), state: () => 'Charged', verb: () => 'Check gauge' });
}
