// The Suburban water heater behind its door on the driver's side, from 3061 (shut) and 3062 (open): a painted sheet-metal door on a wire bail, let down it hangs from
// its lower edge; behind it a deep-drawn galvanised pan with the burner under its folded cover, gas valve, reset buttons, relief valve, drain plug. All positions
// were read off the two photos with their solved cameras; how deep each part stands in the pan is judged by eye.
// Frame: middle of the opening on the wall, x to the right as seen from outside (toward the rear), y up, z out.
import * as THREE from 'three';
import { OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { noiseLoop, playSfx } from '../../core/audio.js';
import { sys } from '../../core/systems.js';
import { roundedRectShape, rbox } from '../../core/geom.js';
import { buildHatch } from './hatch.js';
import { labelPlane } from './util.js';
import { markDynamic } from './merge.js';
import { relight, boxMat, bareAluMat } from './hatch-light.js';
import { ringSweep, sealantRing, joined, pressedText } from './hatch-parts.js';
import { skinOf, toned, satin, bandV, louvreV, PLAIN } from './hatch-skin.js';
import { Kit, stand, turned, rod, slab, pipe, route, wire } from './plumbing-parts.js';

const std = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
const at = (x, y, z, rz = 0) => new THREE.Matrix4().makeTranslation(x, y, z).multiply(new THREE.Matrix4().makeRotationZ(rz));
const plate = (pts, d, holes = []) => { const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); s.holes = holes.map(([x, y, r]) => new THREE.Path().absarc(x, y, r, 0, Math.PI * 2, true)); return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 14 }); };
const OUT = [0, 0, 1], ARIAL = 'Arial, "Helvetica Neue", Helvetica, sans-serif', NARROW = '"Arial Narrow", "Liberation Sans Narrow", ' + ARIAL;
const mesh = (g, m, name) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; if (name) o.name = name; return o; };
const ZB = -0.056;                                                                 // bottom of the pan

/** CAUTION / ATTENTION, white with two yellow bars: on the heater's pan (3062) and on the back of the fridge (3129) */
export function gasCaution(w) {
  return labelPlane(w, w * 0.59, (g, W, H) => {
    g.fillStyle = '#e9e8e2'; g.beginPath(); g.roundRect(0, 0, W, H, H * 0.05); g.fill(); g.textAlign = 'center';
    [['CAUTION', 0, ['Shut off gas supply before', 'disconnecting appliance.']], ['ATTENTION', 0.5, ['Couper le gaz avant de', 'déconnecter l’appareil.']]].forEach(([t, y, lines]) => { g.fillStyle = '#e3c81e'; g.fillRect(W * 0.01, H * (y + 0.015), W * 0.98, H * 0.19); g.fillStyle = '#191a1a'; g.font = `600 ${H * 0.185}px ${ARIAL}`; g.fillText('⚠ ' + t, W / 2, H * (y + 0.176), W * 0.9); g.font = `600 ${H * 0.108}px ${ARIAL}`; lines.forEach((l, i) => g.fillText(l, W / 2, H * (y + 0.312 + i * 0.125), W * 0.92)); });
  }, { pxPerM: 6000 });
}

/** The instruction plate on the back of the door, as far as it can be read in 3062. */
const instructions = () => labelPlane(0.306, 0.126, (g, W, H) => {
  const T = (t, x, y, s, { a = 'left', b = '', c = '#16181a', w, f = ARIAL } = {}) => { g.fillStyle = c; g.textAlign = a; g.font = `${b} ${s * H}px ${f}`; g.fillText(t, x * W, y * H, w && w * W); };
  g.fillStyle = '#989ca0'; g.beginPath(); g.roundRect(0, 0, W, H, [H * 0.24, H * 0.24, 2, 2]); g.fill();
  T('FOR YOUR SAFETY DO NOT USE GASOLINE OR OTHER FLAMMABLE, COMBUSTIBLE,', 0.5, 0.075, 0.052, { a: 'center', b: 'bold', w: 0.66 }); T('OR CORROSIVE VAPORS AND LIQUIDS IN THE VICINITY OF THIS OR ANY OTHER APPLIANCE.', 0.5, 0.128, 0.052, { a: 'center', b: 'bold', w: 0.73 });
  T('FOR LIGHTING, OPERATING, AND SHUT DOWN INSTRUCTIONS, REFER TO THE OWNER’S MANUAL.', 0.5, 0.174, 0.042, { a: 'center', w: 0.63 }); T('POUR L’ALLUMAGE, L’UTILISATION ET L’EXTINCTION DE L’APPAREIL, VEUILLEZ VOUS REFERER AU MODE D’EMPLOI.', 0.5, 0.216, 0.042, { a: 'center', w: 0.67 });
  g.strokeStyle = '#2a2c2e'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, H * 0.125); g.lineTo(W * 0.13, H * 0.125); g.moveTo(0, H * 0.232); g.lineTo(W, H * 0.232); g.moveTo(W * 0.345, H * 0.232); g.lineTo(W * 0.345, H * 0.885); g.moveTo(W * 0.515, H * 0.232); g.lineTo(W * 0.515, H * 0.885); g.moveTo(0, H * 0.885); g.lineTo(W, H * 0.885); g.stroke();
  const col = (x, w, y, s, lines) => lines.forEach((l, i) => T(l.replace('*', ''), x + (l[0] === '*' ? 0 : 0.012), y + i * s * 1.12, s, { b: l[0] === '*' ? 'bold' : '', w: w - (l[0] === '*' ? 0 : 0.012), f: NARROW }));      // no line runs over the rule beside it, whatever font the device has (user)
  col(0.018, 0.320, 0.272, 0.034, ['*LIGHTING AND SHUTDOWN INSTRUCTIONS FOR "P/PR" MODELS', '1.  PLACE RE-IGNITOR CONTROL IN "OFF" POSITION. (PR MODEL ONLY)', '2.  TURN GAS KNOB TO "OFF" POSITION.  WAIT 5 MINUTES.', '3.  TURN GAS KNOB TO "PILOT" POSITION, PRESS "RESET" BUTTON AND LIGHT PILOT.', '     (PR MODEL - TURN RE-IGNITOR CONTROL TO "ON" POSITION)', '4.  HOLD DOWN "RESET" BUTTON FOR APPROXIMATELY ONE MINUTE OR UNTIL THE', '     PILOT REMAINS LIT.  TURN GAS KNOB TO "ON" POSITION.', '5.  TURN TEMPERATURE SELECTOR TO DESIRED POSITION.', '6.  IF PILOT GOES OUT, REPEAT STEPS 1 THRU 5.', '7.  TO SHUT DOWN, TURN GAS KNOB TO "OFF" POSITION.', '*INSTRUCTIONS POUR L’ALLUMAGE ET L’EXTINCTION DES MODELES "P/PR"', '1.  METTRE LE BOUTON DE COMMANDE DU RALLUMEUR EN POSITION (OFF)', '2.  METTRE LE ROBINET DE GAZ EN POSITION "OFF" EN ATTENDRE 5 MINUTES.', '3.  TOURNER LE ROBINET DE GAZ EN POSITION "PILOT", APPUYER SUR LE BOUTON', '4.  MAINTENIR LE BOUTON "RESET" ENFONCE PENDANT UNE MINUTE', '5.  TOURNER LE SELECTEUR DE TEMPERATURE SUR LA POSITION DESIREE.', '6.  SI LA VEILLEUSE S’ETEINT, RECOMMENCER LES ETAPES 1 A 5.']);
  col(0.527, 0.46, 0.272, 0.034, ['*LIGHTING AND SHUTDOWN INSTRUCTIONS FOR "D" MODELS', '1.  TURN OFF ALL ELECTRICAL POWER AND THE GAS SUPPLY TO THE APPLIANCE.  WAIT 5 MINUTES', '     FOR THE GAS TO CLEAR.', '2.  TURN ON GAS SUPPLY TO THE APPLIANCE.', '3.  TURN ELECTRICAL SWITCH TO "ON" POSITION.', '4.  SHOULD BURNER FLAME FAIL TO IGNITE, TURN SWITCH TO "OFF" POSITION, THEN BACK TO "ON"', '5.  TO SHUTDOWN WATER HEATER, TURN ELECTRICAL SWITCH TO "OFF"', '*INSTRUCTIONS POUR L’ALLUMAGE ET L’EXTINCTION DES MODELES "D"', '1.  COUPER L’ELECTRICITE ET LE GAZ, ATTENDRE 5 MINUTES POUR QUE LE GAZ S’EVACUE.', '2.  TOURNER LE ROBINET DE GAZ EN POSITION (ON).', '3.  METTRE LE COMMUTATEUR ELECTRIQUE EN POSITION (ON)']);
  col(0.527, 0.33, 0.720, 0.034, ['*WARNING!  FAILURE TO COMPLY WITH THESE INSTRUCTIONS', '*                ANNUAL OPERATION OF T&P RELIEF VALVE', '*TO AVOID PERSONAL INJURY FROM CONTACT WITH HOT WATER', '*OPERATING TEST LEVER. TURN THE WATER HEATER "OFF"']);
  g.strokeRect(W * 0.878, H * 0.70, W * 0.095, H * 0.165); g.strokeRect(W * 0.918, H * 0.735, W * 0.030, H * 0.10); T('T&P VALVE', 0.925, 0.688, 0.028, { a: 'center', b: 'bold' }); T('194207', 0.985, 0.215, 0.046, { a: 'right' });
  g.fillStyle = '#b3202a'; g.fillRect(W * 0.352, H * 0.262, W * 0.046, H * 0.078); g.fillStyle = '#e8e8e6'; g.font = `bold ${H * 0.075}px ${ARIAL}`; g.textAlign = 'center'; g.fillText('S', W * 0.375, H * 0.328, W * 0.03); T('Suburban', 0.400, 0.330, 0.090, { b: 'bold', f: '"Times New Roman", "Liberation Serif", serif', w: 0.110 });
  const C = (t, y, s, c, b = 'bold') => T(t, 0.430, y, s, { a: 'center', b, c, w: 0.155 }); C('SUBURBAN® ADVANTAGE™', 0.408, 0.040); C('WATER HEATER', 0.450, 0.040); C('6-gallon Hot Water Storage Tank', 0.492, 0.034, undefined, ''); C('12% MORE HOT', 0.550, 0.048, '#ad2028'); C('WATER PRODUCTION*', 0.596, 0.048, '#ad2028');
  T('Suburban:', 0.352, 0.648, 0.034, { b: 'bold', w: 0.064 }); g.fillStyle = '#b3202a'; g.fillRect(W * 0.420, H * 0.620, W * 0.088, H * 0.036); T('Competition:', 0.352, 0.698, 0.034, { b: 'bold', w: 0.064 }); g.fillStyle = '#1b1c1e'; g.fillRect(W * 0.420, H * 0.670, W * 0.058, H * 0.036); T('20.0', 0.424, 0.650, 0.034, { b: 'bold', c: '#eee' }); T('17.8', 0.424, 0.700, 0.034, { b: 'bold', c: '#eee' });
  C('9-MINUTES', 0.748, 0.044, '#ad2028'); C('FASTER HOT WATER', 0.788, 0.044, '#ad2028'); C('RECOVERY TIME*', 0.828, 0.044, '#ad2028'); T('Suburban: 20.3-MINUTES', 0.372, 0.866, 0.030, { b: 'bold', w: 0.134 });
  T('WARNING! HOT WATER CAN PRODUCE 3RD DEGREE BURNS IN 6 SECONDS AT 140°F (60°C). THERMOSTATS WERE FACTORY SET AT 130°F (54°C) OR LESS FOR "D" MODELS AND 120°F (48.9°C) OR LESS FOR "P" MODELS.', 0.018, 0.928, 0.033, { w: 0.965, f: NARROW }); T('VENT AND AIR INTAKE TERMINAL BUILT IN.', 0.985, 0.975, 0.034, { a: 'right', b: 'bold', f: NARROW });
}, { pxPerM: 5200 });

/** The white sticker under it: the relief valve has to be looked at again every three years. Its heading can be read, the lines below are grey text. */
const reinspection = () => labelPlane(0.101, 0.064, (g, W, H) => {
  g.fillStyle = '#d9d8d2'; g.beginPath(); g.roundRect(0, 0, W, H, H * 0.04); g.fill(); g.fillStyle = '#2a2b2c'; g.textAlign = 'center'; g.font = `bold ${H * 0.05}px ${ARIAL}`; g.fillText('REINSPECTION OF T&P RELIEF VALVE:', W * 0.5, H * 0.085, W * 0.5); g.textAlign = 'left';
  ['WARNING: The Temperature and Pressure Relief Valves should be inspected AT LEAST', 'ONCE EVERY THREE YEARS, AND replaced, if necessary, by your dealer or a qualified', 'service technician to ensure that the product has not been affected by corrosive water', 'conditions and to ensure that the valve has not been altered or tampered with.', 'Do not attempt to conduct an inspection on your own. Contact your', 'WARNING: FAILURE TO REINSPECT THE T&P RELIEF VALVE AS DIRECTED COULD', 'RESULT IN UNSAFE TEMPERATURE OR PRESSURE BUILD-UP WHICH CAN RESULT IN', 'SERIOUS INJURY OR DEATH AND/OR SEVERE PROPERTY DAMAGE.', 'If discharge occurs, YOU SHOULD CALL YOUR DEALER OR A QUALIFIED SERVICE', 'TECHNICIAN and have them evaluate the system in order to determine the cause of', 'discharge and correct the cause immediately. SEE', 'WATER HEATER INSTRUCTION MANUAL FOR ADDITIONAL INFORMATION REGARDING', 'THE TEMPERATURE AND PRESSURE RELIEF VALVE.', 'To ensure proper operation any replacement of the T&P relief valve MUST be by', 'your dealer or a qualified service technician in accordance with these instructions.', '                                                              MADE IN CHINA'].forEach((l, i) => { g.font = `${/^[A-Z :&-]{12}|WARN/.test(l) ? 'bold' : ''} ${H * 0.043}px ${ARIAL}`; g.fillText(l, W * 0.045, H * (0.142 + i * 0.054), W * 0.91); });
  g.strokeStyle = '#2a2b2c'; g.lineWidth = 2; g.strokeRect(W * 0.03, H * 0.535, W * 0.94, H * 0.27);
}, { pxPerM: 5200 });

/** Welded wire mesh, 23 by 16 cells, as a picture with real holes: it turns an even grey with distance. over = how far its cut ends stick out above and below. */
const wireMesh = (over) => { const w = 0.1815, h = 0.1310, o = labelPlane(w, h + 2 * over, (g, W, H) => { const k = W / w, px = W / 23, r = 0.00085 * k, e = over * k; g.clearRect(0, 0, W, H);
  const line = (x0, y0, x1, y1, c, l) => { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  for (let j = 0; j <= 16; j++) { const y = e + (H - 2 * e) * (j + 0.3) / 16.6; line(0, y, W, y, '#868a87', 2 * r); line(0, y - r * 0.35, W, y - r * 0.35, '#d3d7d3', r * 0.9); }
  for (let i = 0; i <= 23; i++) { const x = Math.min(W - r, Math.max(r, i * px)); line(x, 0, x, H, '#8f9390', 2 * r); line(x - r * 0.3, 0, x - r * 0.3, H, '#dcdfdb', r * 0.9); } }, { pxPerM: 2900 }); o.material.alphaTest = 0.02; return o; };

export function waterHeater(app, group) {
  // tones against the wall beside them: door 0.75 to 0.85 and of the same hue (8489, 5683), the pan's rim a third, its bottom and the burner's cover a fifth (3062)
  const s = OPENINGS.compartments.waterHeater, paint = skinOf(0xd4d2cb), white = std(0xe4e3de, 0.42), galv = boxMat(Object.assign(new THREE.MeshStandardMaterial({ map: bareAluMat().map, color: 0xa9abaa, metalness: 0.45, roughness: 0.36, side: THREE.DoubleSide }), { name: 'galvanised' }));
  const HX = 0.1830, HY = 0.1310, hx = 0.0605, hy = 0.0968;                            // the hole with the mesh: size and middle in the door
  let clicks = null, poseBail = null;
  const H = buildHatch(app, group, s, { id: 'waterHeater', label: 'Water heater door (Suburban)', hinge: 'bottom', depth: 0.10, r: 0.05, cutDepth: 0.075, noLiner: true, openAngle: 3.08, onMove: (t) => poseBail?.(t), bounce: 0.42, duration: 1.1,
    own: { cut: [0.350, 0.352, 0.052], light: [0.42, 0.42], pivot: [0, -0.1925, 0.0142], build: ({ root, door, back }) => {
      // ---- the door: one sheet with its edge rolled back, five louvres and two lines of lettering pressed out of it
      const W = 0.3920, h = 0.3880, cy = -0.0025, r = 0.054, zf = 0.0118, hole = (x, y, w, hh) => new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([a, b]) => new THREE.Vector2(x + a * w / 2, y + b * hh / 2)));
      const y1 = (i) => 0.1110 - i * 0.01975 - cy, sheet = (z, inset, cut) => { const f = roundedRectShape(W - 2 * inset, h - 2 * inset, r - inset); f.holes.push(hole(hx, hy, HX, HY), new THREE.Path([[0.0013, 0.0060], [0.0013, 0.0024], [0.0030, 0.0014], [0.0030, -0.0014], [0.0013, -0.0024], [0.0013, -0.0060], [-0.0013, -0.0060], [-0.0013, -0.0024], [-0.0030, -0.0014], [-0.0030, 0.0014], [-0.0013, 0.0024], [-0.0013, 0.0060]].map(([a, b]) => new THREE.Vector2(a - 0.0605, b + 0.1560)))); if (cut) for (let i = 0; i < 5; i++) f.holes.push(new THREE.Path([[-0.1656, 0], [-0.1578, 0.0145], [-0.0710, 0.0145], [-0.0632, 0]].map(([a, b]) => new THREE.Vector2(a, y1(i) + b)))); return new THREE.ShapeGeometry(f, 10).translate(0, 0, z); };
      const louvre = (i, k) => { // from a slanted top to a straight lip; k = 1 outside, -1 the hollow seen from behind
        const yl = y1(i), x0 = -0.1656, x1 = -0.0632, up = 0.0145, d = k > 0 ? 0.0068 : 0.0062, sl = 0.0078, z = k > 0 ? zf + 0.0001 : zf - 0.0010, P = [[x0, yl, z], [x1, yl, z], [x1 - sl, yl + up, z], [x0 + sl, yl + up, z], [x0 + 0.0022, yl, z + d], [x1 - 0.0022, yl, z + d]], F = [[4, 5, 2], [4, 2, 3], [0, 4, 3], [5, 1, 2], [0, 1, 5], [0, 5, 4]], pos = [], uv = [];
        F.forEach((f, n) => (k > 0 ? f : [f[0], f[2], f[1]]).forEach((q) => { pos.push(...P[q]); uv.push(0.5, n > 3 ? louvreV(0.96) : PLAIN); })); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g; };
      const shade = (i) => { const g = new THREE.PlaneGeometry(0.1010, 0.0032).translate(-0.1144, y1(i) - 0.0017, zf + 0.00015), u = g.attributes.uv; for (let q = 0; q < u.count; q++) u.setY(q, bandV(u.getY(q) > 0.5 ? -0.0019 : 0.0013)); return g; };      // the slot under each lip: a dark line, soft toward the sheet (3061)
      const flipped = (g) => { const i = g.index; for (let q = 0; q < i.count; q += 3) { const a = i.getX(q + 1); i.setX(q + 1, i.getX(q + 2)); i.setX(q + 2, a); } const n = g.attributes.normal; for (let q = 0; q < n.count; q++) n.setXYZ(q, -n.getX(q), -n.getY(q), -n.getZ(q)); return g; };
      const D = new THREE.Group(), B = new THREE.Group(); D.position.y = B.position.y = cy; door.add(D); back.add(B);
      const front = mesh(satin(joined([ringSweep(W, h, r, [[-0.0095, zf], [-0.0042, zf - 0.0002], [-0.0014, zf - 0.0012], [0, zf - 0.0036], [0, zf - 0.0102], [-0.0010, zf - 0.0108]], 9, 0.8), toned(sheet(zf, 0.0095)), ...[0, 1, 2, 3, 4].flatMap((i) => [louvre(i, 1), shade(i)])])), paint, 'hatchDoor.waterHeater'); D.add(front);
      B.add(mesh(satin(joined([toned(flipped(sheet(zf - 0.0010, 0.0095, true))), ringSweep(W, h, r, [[-0.0010, zf - 0.0108], [-0.0018, zf - 0.0055], [-0.0032, zf - 0.0030], [-0.0060, zf - 0.0014], [-0.0095, zf - 0.0010]], 9, 0.8), ...[0, 1, 2, 3, 4].map((i) => louvre(i, -1))])), paint));
      const grid = wireMesh(0.0004); grid.position.set(hx, hy, zf - 0.0006); D.add(grid);
      const grid2 = wireMesh(0.0140); grid2.position.set(hx, hy, zf - 0.0022); grid2.rotation.set(0, Math.PI, 0); B.add(grid2);
      const hot = pressedText('HOT', 0.0150, 0.0060), dont = pressedText('DO NOT BLOCK ANY OPENINGS', 0.0920, 0.0052); hot.position.set(0.0598, 0.1745, zf + 0.0002); dont.position.set(-0.1146, 0.0090, zf + 0.0002); D.add(hot, dont);
      // finger ring on its stem through the slot, between two dimples
      const ringS = new THREE.Shape(); ringS.moveTo(-0.0050, 0.0068); ringS.lineTo(0.0050, 0.0068); ringS.lineTo(0.0086, -0.0060); ringS.absarc(0, -0.0060, 0.0090, 0, Math.PI, true); ringS.closePath(); ringS.holes.push(new THREE.Path().absarc(0, -0.0070, 0.0050, 0, Math.PI * 2, true), new THREE.Path([[-0.0034, 0.0014], [-0.0034, 0.0040], [0.0034, 0.0040], [0.0034, 0.0014]].map((p) => new THREE.Vector2(...p))));
      const pull = mesh(new THREE.ExtrudeGeometry(ringS, { depth: 0.0011, bevelEnabled: true, bevelThickness: 0.0005, bevelSize: 0.0005, bevelSegments: 1, curveSegments: 12 }).rotateX(0.10).translate(-0.0612, 0.1430, zf + 0.0022), white);
      const stem = mesh(new THREE.BoxGeometry(0.0022, 0.0110, 0.0040).translate(-0.0607, 0.1515, zf + 0.0006), mat('steelGalv')), dimples = mesh(joined([-0.0069, 0.0069].map((x) => new THREE.SphereGeometry(0.0022, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.5).translate(-0.0607 + x, 0.1568, zf))), white); D.add(pull, stem, dimples);
      // back: plate, sticker (they stand upright when the door hangs), the clips of the bail
      const up = (o, x, y) => { o.rotation.set(0, Math.PI, Math.PI); o.position.set(x, y - cy, zf - 0.0014); B.add(o); }; const ins = instructions(), re = reinspection(); up(ins, -0.0040, -0.1320); up(re, -0.1130, -0.0030);
      B.add(mesh(joined([-0.1360, 0.1375].map((x) => new THREE.CylinderGeometry(0.0034, 0.0034, 0.0240, 10).rotateZ(Math.PI / 2).translate(x, -h / 2 + 0.0085, zf - 0.0048))), white));
      root.add(sealantRing(0.3789, 0.3814, 0.0722, { seed: 4, band: 0.0030 })); root.children.at(-1).position.set(-0.0080, 0.0025, 0);      // along the edge of the pan's flange
      return (clicks = [front, grid, pull, ...B.children]);
    } } });

  // ---------------------------------------------------------------- behind it. `seen`: shows through the mesh even with the door shut
  const seen = new THREE.Group(); seen.name = 'hatchBox.waterHeaterSeen'; markDynamic(seen); H.root.add(seen); const T = H.tub; T.position.z = 0; T.quaternion.identity();
  const PX = -0.0080, PY = 0.0025, PW = 0.3265, PH = 0.3290, PR = 0.046, uvs = (g, k = 0.4) => { const p = g.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) { uv[i * 2] = (p.getX(i) + p.getZ(i) * 0.7) / k; uv[i * 2 + 1] = (p.getY(i) + p.getZ(i)) / k; } g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return g; };
  { // pan and flange, drawn from one sheet; the bottom is dented a little round the holes
    const bot = new THREE.ShapeGeometry(roundedRectShape(PW - 0.050, PH - 0.050, PR - 0.0250), 10).translate(0, 0, ZB);
    seen.add(mesh(uvs(joined([bot, ringSweep(PW, PH, PR, [[-0.0250, ZB], [-0.0150, ZB + 0.0016], [-0.0085, ZB + 0.0075], [-0.0060, ZB + 0.0170], [-0.0030, -0.0120], [-0.0008, -0.0040], [0.0030, 0.0002], [0.0085, 0.0014], [0.0255, 0.0014], [0.0262, 0.0008], [0.0262, -0.0010]], 9, 0.9)])).translate(PX, PY, 0), galv, 'heaterPan')); }
  const K = new Kit(), S = new Kit(), steel = std(0x9ea3a5, 0.40, 0.55), dull = std(0x9a9d9b, 0.44, 0.50), dark = std(0x141516, 0.62), tarnish = std(0x6e6a5e, 0.52, 0.45), screwAt = (k, x, y, z, rr = 0.0042) => { k.add(steel, turned([[0, 0.0020], [rr * 0.55, 0.0018], [rr, 0.0006], [rr, 0]].reverse(), 14), stand([x, y, z], OUT)); k.add(dark, new THREE.BoxGeometry(rr * 0.6, rr * 0.6, 0.0003), [x, y, z + 0.0020]); };
  for (const [x, y] of [[-0.130, 0.187], [-0.0118, 0.187], [0.1062, 0.188], [-0.1945, 0.1165], [-0.1910, -0.0020], [-0.1850, -0.1185], [0.1745, 0.1210], [0.1755, 0.0028], [0.1762, -0.1145]].map(([x, y]) => [THREE.MathUtils.clamp(x, -0.1810, 0.1650), Math.min(y, 0.1800)])) screwAt(K, x, y, 0.0013);
  // folded burner cover under its open hood; a second sheet with two screws lies along the joint
  const flat = (x0, x1, y0, y1, z, t = 0.001) => new THREE.BoxGeometry(x1 - x0, y1 - y0, t).translate((x0 + x1) / 2, (y0 + y1) / 2, z);
  S.add(dull, joined([flat(-0.0052, 0.1228, -0.0520, 0.0835, -0.0125), new THREE.BoxGeometry(0.128, 0.0262, 0.001).rotateX(-0.42).translate(0.0588, 0.0955, -0.0180), ...[-0.0047, 0.1223].map((x) => new THREE.BoxGeometry(0.001, 0.1355, 0.0432).translate(x, 0.0158, -0.0346)), new THREE.BoxGeometry(0.128, 0.001, 0.0080).translate(0.0588, -0.0520, -0.0095)]));
  S.add(dull, joined([flat(0.0626, 0.0766, -0.0470, 0.0790, -0.0116, 0.0008), new THREE.BoxGeometry(0.0007, 0.1500, 0.0040).translate(0.0768, 0.0260, -0.0098)]));
  screwAt(S, 0.0690, 0.0662, -0.0112, 0.0040); screwAt(S, 0.0690, -0.0332, -0.0112, 0.0040);
  S.add(tarnish, joined([new THREE.BoxGeometry(0.1400, 0.001, 0.0460).rotateX(0.05).translate(0.0560, 0.1405, -0.0320), new THREE.BoxGeometry(0.001, 0.1150, 0.0440).translate(-0.0140, 0.0835, -0.0320), new THREE.BoxGeometry(0.001, 0.1130, 0.0440).translate(0.1280, 0.0835, -0.0320)]));
  // catch for the finger ring, riveted to a strip under the pan's upper edge
  S.add(steel, joined([flat(-0.0808, -0.0530, 0.1442, 0.1656, -0.0070), flat(-0.0530, -0.0200, 0.1480, 0.1653, -0.0078), flat(-0.0202, 0.0166, 0.1507, 0.1616, -0.0092)])); S.add(white, new THREE.TorusGeometry(0.0072, 0.0020, 8, 22).rotateY(Math.PI / 2 - 0.45), [-0.0692, 0.1590, 0.0020]); screwAt(S, -0.0027, 0.1562, -0.0086, 0.0036); for (const x of [-0.0404, -0.0253]) S.add(steel, rod(0.0030, 0.0016, 10), stand([x, 0.1550, -0.0074], OUT));
  const cover = S.build(seen, 'heaterCover');
  // reset buttons under a rubber cover, element cover, drain plug in its ribbed ring
  const black = std(0x191a1b, 0.58);
  { const c = new THREE.ExtrudeGeometry(roundedRectShape(0.0990, 0.0830, 0.007), { depth: 0.0060, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2, curveSegments: 5 }).translate(-0.0660, 0.0462, ZB); K.add(black, c); for (const [x, y] of [[-0.0926, 0.0600], [-0.0437, 0.0614]]) K.add(black, turned([[0.0128, 0], [0.0128, 0.0008], [0.0118, 0.0014], [0.0106, 0.0006], [0.0098, 0.0010], [0, 0.0012]], 24), stand([x, y, ZB + 0.0080], OUT)); K.add(black, new THREE.ExtrudeGeometry(roundedRectShape(0.0860, 0.0420, 0.004), { depth: 0.0006, bevelEnabled: false }), [-0.0670, 0.0610, ZB + 0.0078]); }
  K.add(black, turned([[0.0268, 0], [0.0268, 0.0050], [0.0240, 0.0066], [0, 0.0068]], 32), stand([-0.0655, -0.1050, ZB], OUT)); K.add(black, rod(0.0062, 0.0050, 14), stand([-0.0590, -0.1330, ZB], OUT)); screwAt(K, -0.0590, -0.1330, ZB + 0.005, 0.0034);
  K.add(dull, turned([[0.0250, 0], [0.0250, 0.0014], [0.0212, 0.0022], [0.0200, 0.0004]], 32), stand([-0.0020, -0.1208, ZB], OUT)); K.add(black, turned([[0.0175, 0], [0.0175, 0.0046], [0.0135, 0.0054], [0.0135, 0.0100], [0.0112, 0.0112], [0, 0.0108]], 24), stand([-0.0020, -0.1208, ZB], OUT)); for (let i = 0; i < 12; i++) K.add(black, new THREE.BoxGeometry(0.0022, 0.0050, 0.0040).translate(0, 0.0192, 0).rotateZ(i / 12 * Math.PI * 2), [-0.0020, -0.1208, ZB + 0.0024]); K.add(black, rod(0.0088, 0.0046, 6), stand([-0.0020, -0.1208, ZB + 0.0100], OUT));
  // burner hole under the cover; tube with its air slot, the mixer at its foot
  K.add(dark, new THREE.CircleGeometry(0.0560, 32), [0.0640, -0.0420, ZB + 0.0008]); K.add(dull, new THREE.TorusGeometry(0.0565, 0.0016, 6, 40), [0.0640, -0.0420, ZB + 0.0006]);
  K.add(steel, pipe(route([[-0.0700, -0.0665, -0.0220], [-0.0007, -0.0755, -0.0220], [0.0640, -0.0810, -0.0240], [0.0800, -0.0600, -0.0520]], 0.030, 6), 0.0112, 18)); K.add(steel, turned([[0.0098, 0], [0.0122, 0.0010], [0.0122, 0.0230], [0.0112, 0.0300]], 20), stand([-0.0980, -0.0628, -0.0220], [1, -0.13, 0])); K.add(dark, new THREE.CylinderGeometry(0.01235, 0.01235, 0.0130, 14, 1, true, 0.15, 1.15).rotateX(0), stand([-0.0800, -0.0650, -0.0220], [1, -0.13, 0], -0.2));
  K.add(dull, turned([[0.0128, 0], [0.0128, 0.0052], [0.0100, 0.0054], [0.0085, 0.0180]], 20), stand([-0.1025, -0.0624, -0.0220], [-1, 0.12, 0])); K.add(dull, turned([[0.0155, 0], [0.0155, 0.0070], [0.0130, 0.0074], [0.0130, 0.0240]], 22), stand([-0.1640, -0.0570, -0.0240], [1, -0.12, 0])); K.add(dull, slab(0.0110, 0.0060, 0.0150, 0.003), stand([-0.1180, -0.0755, -0.0200], OUT));
  // gas valve: cast body, brass elbow in black sealing tape, the slanted bracket that carries it
  K.add(std(0x7b7f80, 0.46, 0.30), joined([slab(0.0300, 0.0200, 0.0180, 0.002).translate(0, -0.0180, 0), slab(0.0250, 0.0260, 0.0150, 0.003).translate(0.0010, -0.0430, 0), slab(0.0060, 0.0200, 0.0190, 0.001).translate(-0.0070, -0.0400, 0.001)]), at(-0.1300, 0.0030, -0.0300, 0.05));
  K.add(dark, turned([[0.0100, 0], [0.0190, 0.002], [0.0205, 0.012], [0.0175, 0.022], [0.0120, 0.027], [0, 0.028]], 18), stand([-0.1430, 0.0370, ZB + 0.002], [0.12, -0.08, 1])); K.add(mat('brass'), joined([pipe(route([[-0.1330, 0.0270, -0.0330], [-0.1290, 0.0230, -0.0230], [-0.1265, 0.0040, -0.0240]], 0.008, 5), 0.0060, 12), rod(0.0098, 0.0060, 6).applyMatrix4(stand([-0.1345, 0.0290, -0.0350], [0.3, -0.2, 1]))]));
  K.add(mat('plasticWhite'), rod(0.0068, 0.0040, 12), stand([-0.1262, 0.0030, -0.0240], [0.05, 1, 0]));
  { const br = plate([[-0.0965, -0.0018], [-0.0760, -0.0012], [-0.0760, -0.0480], [-0.1044, -0.0517], [-0.1381, -0.0801], [-0.1409, -0.0900], [-0.1612, -0.0918], [-0.1595, -0.0634], [-0.1231, -0.0257]], 0.0014, [[-0.1335, -0.0396, 0.0012]]); K.add(steel, br, [0, 0, -0.0170]); K.add(steel, plate([[-0.0680, -0.0002], [-0.0515, -0.0002], [-0.0520, -0.0450], [-0.0680, -0.0465]], 0.0014), [0, 0, -0.0330]); K.add(steel, new THREE.BoxGeometry(0.0180, 0.0460, 0.0014).rotateY(1.10).translate(-0.0720, -0.0240, -0.0240)); }
  for (const [x, y, z] of [[-0.0582, -0.0093, -0.0314], [-0.0605, -0.0366, -0.0314], [-0.1335, -0.0396, -0.0154], [-0.1576, -0.0744, -0.0154], [-0.1090, 0.0317, ZB + 0.001], [0.1355, 0.1100, ZB + 0.001]]) screwAt(K, x, y, z, 0.0036);
  // tabs that hold the pan, igniter boot and leads, the two holes they leave by
  for (const [x, y] of [[-0.1480, -0.1010], [0.1330, -0.0980]]) { K.add(steel, slab(0.0130, 0.0010, 0.0380, 0.001, 0.0002), stand([x, y, -0.0390], OUT)); screwAt(K, x, y, -0.0380, 0.0036); K.add(steel, new THREE.BoxGeometry(0.0010, 0.0380, -0.0385 - ZB).translate(x + Math.sign(x) * 0.0060, y, (ZB - 0.0385) / 2)); }      // each folded down to the pan (the fold is inferred)
  K.add(dark, slab(0.0125, 0.0012, 0.0650, 0.0006, 0.0002), stand([0.1335, -0.0100, -0.0460], OUT)); screwAt(K, 0.1335, -0.0100, -0.0446, 0.0036); K.add(dark, new THREE.BoxGeometry(0.0010, 0.0640, -0.0455 - ZB).translate(0.1392, -0.0100, (ZB - 0.0455) / 2));
  K.add(std(0x212223, 0.55), pipe(route([[0.0870, -0.0600, -0.0230], [0.0900, -0.0760, -0.0210], [0.0985, -0.1060, -0.0260]], 0.03, 5), (q, all) => 0.0082 - 0.0018 * q / all, 14)); wire(K, std(0xa8452c, 0.5), [[0.0985, -0.1060, -0.0260], [0.1030, -0.1180, -0.0330], [0.1110, -0.1250, -0.0460], [0.1150, -0.1265, ZB]], 0.0021, 20);
  wire(K, std(0x151515, 0.5), [[-0.1275, -0.0360, -0.0130], [-0.1150, -0.0260, -0.0080], [-0.1052, -0.0046, -0.0120], [-0.0900, 0.0120, -0.0160], [-0.0885, 0.0190, -0.0230], [-0.0980, 0.0170, -0.0320], [-0.1130, 0.0250, -0.0430]], 0.0017, 30); wire(K, tarnish, [[-0.1420, -0.0870, -0.0190], [-0.1380, -0.1010, -0.0300], [-0.1310, -0.1220, -0.0480], [-0.1290, -0.1300, ZB]], 0.0012, 16);
  for (const [x, y] of [[-0.1290, -0.1300], [0.1155, -0.1270]]) K.add(dark, new THREE.CircleGeometry(0.0058, 18), [x, y, ZB + 0.0006]);
  // wire bail the door hangs on: a 3 mm wire behind two screws, its ends in the clips on the door. It turns out and slides down behind the screws as the door comes away
  { const BL = 0.0264, AZ = 0.0050, bail = markDynamic(new THREE.Group()), q = new Kit(); q.add(steel, pipe(route([[-0.1440, -BL, 0], [-0.1330, -BL, 0], [-0.1330, 0, 0], [0.1230, 0, 0], [0.1230, -BL, 0], [0.1340, -BL, 0]], 0.0045, 4), 0.0014, 8)); q.build(bail, 'heaterBail'); T.add(bail);
    poseBail = (t) => { const c = Math.cos(t * 3.08), n = Math.sin(t * 3.08), y = 0.0045 * c + 0.0072 * n - 0.1925, d = 0.0045 * n - 0.0072 * c + 0.0142 - AZ; bail.position.set(0, y + Math.sqrt(BL * BL - d * d), AZ); bail.rotation.x = -Math.asin(d / BL); }; poseBail(0); }      // y, d: where the door's clips are
  for (const x of [-0.1195, 0.1090]) { K.add(steel, turned([[0.0080, 0], [0.0080, 0.0008], [0.0040, 0.0010]], 20), stand([x, -0.1790, 0.0010], OUT)); screwAt(K, x, -0.1790, 0.0018); }
  K.build(T, 'heaterParts');
  { const c = gasCaution(0.0722); c.position.set(-0.1080, 0.1212, ZB + 0.0008); T.add(c); const t = labelPlane(0.070, 0.0115, (g, W, Hh) => { g.textAlign = 'center'; g.font = `600 ${Hh * 0.86}px ${ARIAL}`; const o = Hh * 0.05; for (const [d, q] of [[-o, 'rgba(150,152,154,0.55)'], [o, 'rgba(0,0,0,0.8)']]) { g.fillStyle = q; g.fillText('PUSH TO RESET', W / 2 + d, Hh * 0.8 + d, W * 0.97); } g.fillStyle = '#1b1c1d'; g.fillText('PUSH TO RESET', W / 2, Hh * 0.8, W * 0.97); }, { pxPerM: 7000 }); t.position.set(-0.0673, 0.0375, ZB + 0.0088); T.add(t); }
  // relief valve: brass body pointing up and out, blue tag, flat steel lever
  const prv = markDynamic(new THREE.Group()); prv.position.set(-0.0350, 0.1130, ZB); T.add(prv); const lever = markDynamic(new THREE.Group());
  { const k = new Kit(), d = [-0.32, 0.30, 0.90]; k.add(dark, new THREE.CircleGeometry(0.0240, 28), [0.0010, -0.0020, 0.0006]); k.add(mat('brass'), turned([[0.0130, 0], [0.0130, 0.0100], [0.0155, 0.0110], [0.0155, 0.0200], [0.0130, 0.0215], [0.0118, 0.0330], [0.0140, 0.0345], [0.0140, 0.0390], [0, 0.0392]], 24), stand([0.0020, -0.0010, 0], d)); k.build(prv, 'reliefValve');
    const tip = new THREE.Vector3(...d).normalize().multiplyScalar(0.0396).add(new THREE.Vector3(0.0020, -0.0010, 0)), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(...d).normalize());
    const tag = labelPlane(0.0320, 0.0320, (g, W) => { g.fillStyle = '#2d5a9c'; g.beginPath(); g.arc(W / 2, W / 2, W * 0.495, 0, 7); g.fill(); g.fillStyle = '#c9d4e4'; g.font = `600 ${W * 0.088}px ${ARIAL}`; g.textAlign = 'center'; g.translate(W / 2, W / 2); for (const [t, a0] of [['WATTS · 100XL', -0.95], ['105,000 BTU/HR', 2.1]]) { [...t].forEach((c, i) => { g.save(); g.rotate(a0 + i * 0.165); g.fillText(c, 0, -W * 0.39); g.restore(); }); } g.fillStyle = '#7f97bd'; for (let i = -2; i < 3; i++) g.fillRect(-W * 0.2, i * W * 0.075, W * 0.4, W * 0.022); }, { pxPerM: 8000 }); tag.position.copy(tip); tag.quaternion.copy(q); prv.add(tag);
    lever.position.copy(tip); lever.quaternion.copy(q); prv.add(lever); const L = new Kit(); L.add(steel, joined([new THREE.BoxGeometry(0.0085, 0.0400, 0.0012).translate(0, -0.0150, 0.0040), new THREE.BoxGeometry(0.0085, 0.0012, 0.0050).translate(0, 0.0046, 0.0018), new THREE.BoxGeometry(0.0010, 0.0400, 0.0034).translate(0.0040, -0.0150, 0.0026)]), at(0, 0, 0, -0.52)); L.build(lever, 'reliefLever'); }
  relight(T); relight(seen);
  { // the tank behind it, in its block of white foam, stands inside the front bench (3116) and closes the hole in the wall from there
    const foam = rbox(0.3620, 0.3400, 0.3150, std(0xe4e4df, 0.85), { r: 0.012 }); foam.position.set(0, 1.7690 - (s.y[0] + s.y[1]) / 2, -0.2170); foam.name = 'heaterTank'; foam.castShadow = foam.receiveShadow = true; H.root.add(foam); }
  // the flame shows under the burner's cover
  const flameMat = new THREE.MeshBasicMaterial({ color: 0x4a7dff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }), flame = new THREE.Mesh(new THREE.CircleGeometry(0.0400, 24, Math.PI * 1.08, Math.PI * 0.84), flameMat); flame.position.set(0.0640, -0.0430, ZB + 0.0040); T.add(flame); markDynamic(flame, flameMat);
  const roar = noiseLoop({ type: 'brown', filters: [{ type: 'lowpass', frequency: 700 }, { type: 'peaking', frequency: 120, Q: 1.2, gain: 6 }], gain: 0.4, object: H.root, zone: 'outside', refDistance: 1 });
  let tt = 0; app.onUpdate((dt) => { tt += dt; const on = sys.waterHeater.burning; flameMat.opacity = on ? 0.75 + Math.sin(tt * 23) * 0.12 + Math.sin(tt * 51) * 0.08 : 0; roar.setLevel(on ? 1 : 0, 0.4); });
  registerInteractable([...cover, ...seen.children, ...T.children.filter((o) => o.name === 'heaterParts')], {
    id: 'waterHeater.unit', label: 'Suburban water heater', group: 'Water',
    action: () => flash(`Water heater ${Math.round(sys.waterHeater.tempF)}°F · gas ${sys.waterHeater.gas ? 'ON' : 'off'} · electric ${sys.waterHeater.electric ? 'ON' : 'off'} — switches are inside, kitchen cabinet face`),
    state: () => `${Math.round(sys.waterHeater.tempF)}°F${sys.waterHeater.burning ? ' · burner lit' : ''}`, verb: () => 'Inspect',
  });
  registerInteractable([prv], {
    id: 'waterHeater.prv', label: 'Pressure-relief valve', group: 'Water',
    action: () => { lever.rotateX(-0.6); playSfx('whoosh', prv, { zone: 'outside', volume: 0.5 }); setTimeout(() => lever.rotateX(0.6), 900); },
    state: () => '', verb: () => 'Lift lever (test)',
  });
  return H;
}
