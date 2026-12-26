// The 120 V outlet low on the passenger's wall, just above its lower edge: a white weatherproof box lying on its side (owner, 2026-12-24). Outside after 3128 (from above), 6070 (from below),
// 9458 and 5546: 12 x 7.7 cm, 28 mm off the wall at the ledge along its top, 21 mm at the lower edge; under the ledge a hinge roll, from it the lid hangs down and lies on the box.
// In it sits the rectangular kind with the GFCI in the middle (owner, 733), turned with the box. Nobody has photographed it open: its measures are those of any American one (face 66.6 x 33.1 mm, sockets 38.7 apart,
// screws of the cover plate 96.8 apart), its buttons white with grey words; these, the gasket, how far the lid opens and that it stays up are inferred. TEST cuts the power and RESET jumps out; pressed, it is on again.
import * as THREE from 'three';
import { OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { has120V } from '../../core/systems.js';
import { onWall, labelPlane } from './util.js';
import { markDynamic } from './merge.js';
import { joined, ringSweep, sealantRing } from './hatch-parts.js';
import { skinMat, toned } from './hatch-skin.js';

const W = 0.120, T = 0.0385;                          // width, half the height
const AY = 0.0262, AZ = 0.0236, ROLL = 0.0040, LEAN = 0.0036;      // the lid's hinge: just under the ledge, its roll half a millimetre behind the ledge's front; how much nearer to the wall the lid's lower edge is
const OPEN = 2.18;                                    // 125 degrees: further, the lid would meet the ledge
const v2 = (P) => P.map(([z, y]) => new THREE.Vector2(z, y));
/** outline seen from the side, [away from the wall, up], drawn out along the wall from x0 to x1 */
const along = (P, x0, x1) => new THREE.ExtrudeGeometry(new THREE.Shape(v2(P)), { depth: x1 - x0, bevelEnabled: false }).rotateY(-Math.PI / 2).translate(x1, 0, 0);

export function buildOutlet(app, group) {
  const u = OPENINGS.utilities.outlet, root = onWall('right', u.x, u.y, 0); root.name = 'outletBox'; group.add(root);
  const mesh = (g, m, to, name) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; if (name) o.name = name; to.add(o); return o; }, skin = skinMat();
  // ---- box: ledge, two cheeks and a floor; its front edge leans back with the lid that lies on it
  const cheek = [[-0.002, 0.0306], [AZ, 0.0306], [AZ, AY - 0.0030], [AZ - 0.0032, AY - 0.0032], [AZ - 0.0031 - LEAN, -T], [-0.002, -T]];
  const box = mesh(toned(joined([along([[-0.002, T], [0.0264, T], [0.0282, T - 0.0014], [0.0282, 0.0318], [0.0270, 0.0305], [-0.002, 0.0305]], -W / 2, W / 2), along(cheek, -W / 2, -W / 2 + 0.003), along(cheek, W / 2 - 0.003, W / 2),
    along([[-0.002, -T + 0.003], [AZ - 0.0029 - LEAN, -T + 0.003], [AZ - 0.0031 - LEAN, -T], [-0.002, -T]], -W / 2 + 0.003, W / 2 - 0.003)])), skin, root, 'outletBox');
  root.add(sealantRing(W, 2 * T, 0.002, { seed: 3, band: 0.004 }));
  // ---- lid: the roll between the cheeks, below it a plate as wide as the box with rounded lower corners
  const piv = markDynamic(new THREE.Group()); piv.name = 'outletLid'; piv.position.set(0, AY, AZ); piv.userData.bakeOpen = true; root.add(piv);
  const X = W / 2 - 0.0002, n = W / 2 - 0.0036, y1 = -0.0637, r = 0.006, s = new THREE.Shape(); s.moveTo(-n, 0.0008); s.lineTo(-n, -0.0050); s.lineTo(-X, -0.0050); s.lineTo(-X, y1 + r); s.quadraticCurveTo(-X, y1, -X + r, y1); s.lineTo(X - r, y1); s.quadraticCurveTo(X, y1, X, y1 + r); s.lineTo(X, -0.0050); s.lineTo(n, -0.0050); s.lineTo(n, 0.0008); s.closePath();
  const plate = new THREE.ExtrudeGeometry(s, { depth: 0.0028, bevelEnabled: true, bevelThickness: 0.0004, bevelSize: 0.0004, bevelOffset: -0.0004, bevelSegments: 1, curveSegments: 5 }).translate(0, 0, -0.0022);
  { const p = plate.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - LEAN * Math.max(0, -0.0050 - p.getY(i)) / (-0.0050 - y1)); plate.computeVertexNormals(); }
  const lid = mesh(toned(joined([plate, new THREE.CylinderGeometry(ROLL, ROLL, 2 * n, 14).rotateZ(Math.PI / 2)])), skin, piv, 'outletLid');
  // ---- behind it, only drawn while the lid is up (detailcull.js): white plate, dark gasket along its rim, two sockets side by side, each turned a quarter
  const act = new Actuator({ duration: 0.55, ease: ease.inOut, apply: (t) => { piv.rotation.x = -t * OPEN; }, onArrive: (v) => playSfx(v ? 'click' : 'latch', root, { zone: 'outside', volume: 0.4 }) });
  const room = markDynamic(new THREE.Group()); room.name = 'hatchBox.outlet'; room.userData.hatch = act; root.add(room);
  const iw = W - 0.0064, y0 = -T + 0.0032, h = 0.0304 - y0, yc = y0 + h / 2, zp = 0.0052, white = mat('plasticWhite');
  const base = mesh(new THREE.BoxGeometry(iw, h, 0.0070).translate(0, yc, zp - 0.0035), white, room, 'outletPlate');
  mesh(ringSweep(iw - 0.0064, h - 0.0064, 0.003, [[0, zp - 0.0005], [0.0004, zp + 0.0016], [0.0026, zp + 0.0016], [0.0030, zp - 0.0005]], 4).translate(0, yc, 0), mat('rubberBlack'), room, 'outletGasket');
  const FW = 0.0666, FH = 0.0331, zf = zp + 0.0030, CX = 0.01935, slab = (w, hh, d, rr, b) => { const q = new THREE.Shape(), a = w / 2, e = hh / 2; q.moveTo(-a + rr, -e); q.lineTo(a - rr, -e); q.quadraticCurveTo(a, -e, a, -e + rr); q.lineTo(a, e - rr); q.quadraticCurveTo(a, e, a - rr, e); q.lineTo(-a + rr, e); q.quadraticCurveTo(-a, e, -a, e - rr); q.lineTo(-a, -e + rr); q.quadraticCurveTo(-a, -e, -a + rr, -e); return new THREE.ExtrudeGeometry(q, { depth: d - b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 4 }); };
  mesh(slab(FW + 0.0012, FH + 0.0012, 0.0004, 0.0016, 0.0001).translate(0, yc, zp - 0.0001), mat('rubberBlack'), room, 'outletGap');      // the fine dark gap between the plate and what stands in its window
  const fronts = mesh(slab(FW, FH, zf - zp + 0.0010, 0.0014, 0.0006).translate(0, yc, zp - 0.0010), white, room, 'outletFace');
  mesh(joined([-0.0484, 0.0484].map((x) => new THREE.CylinderGeometry(0.0029, 0.0031, 0.0012, 16).rotateX(Math.PI / 2).translate(x, yc, zp + 0.0005))), mat('steelGalv'), room, 'outletScrews');
  const PW = 0.1040, print = (z, draw) => { const q = labelPlane(PW, 0.0320, (g, w, H) => draw(g, w / PW, H), { pxPerM: 5000, pad: 0.004 }); q.position.set(0, yc, z); room.add(q); };
  print(zf + 0.0003, (g, m, H) => { const bar = (x, y, a, b, c = '#161617') => { g.fillStyle = c; g.beginPath(); g.roundRect((PW / 2 + x - a / 2) * m, H / 2 - (y + b / 2) * m, a * m, b * m, 0.0003 * m); g.fill(); };
    for (const c of [-CX, CX]) { bar(c + 0.0030, -0.00635, 0.0084, 0.0022); bar(c + 0.0030, 0.00635, 0.0070, 0.0019); g.beginPath(); g.arc((PW / 2 + c - 0.0089) * m, H / 2, 0.0025 * m, 0, 7); g.fill(); bar(c - 0.0076, 0, 0.0026, 0.0050); }      // the longer slot is the neutral one; the round one is earth
    for (const x of [-0.0030, 0.0030]) bar(x, 0, 0.0056, 0.0140, '#77787a'); });      // the buttons' wells
  print(zp + 0.0014, (g, m, H) => { g.fillStyle = '#161617'; for (const [x, q] of [[-0.0484, 1.1], [0.0484, -0.3]]) { g.save(); g.translate((PW / 2 + x) * m, H / 2); g.rotate(q); g.fillRect(-0.0022 * m, -0.0004 * m, 0.0044 * m, 0.0008 * m); g.restore(); } });      // the screws' slots
  const IN = 0.3, OUT = 1; let tripped = false; const live = () => has120V() && !tripped;
  const button = (x, word) => { const b = markDynamic(new THREE.Group()); b.name = 'outletButton'; b.position.set(x, yc, zf); room.add(b); const o = mesh(slab(0.0050, 0.0134, 0.0022, 0.0006, 0.0005).translate(0, 0, -0.0010), white, b, 'outletButton');
    const t = labelPlane(0.0040, 0.0110, (g, w, H) => { g.translate(w / 2, H / 2); g.rotate(Math.PI / 2); g.fillStyle = '#5c5e61'; g.font = `600 ${w * 0.62}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(word, 0, 0, H * 0.94); }, { pxPerM: 9000 }); t.position.z = 0.0015; b.add(t);
    return { o, t, act: new Actuator({ duration: 0.12, value: IN, apply: (v) => { b.position.z = zf - 0.0006 + 0.0020 * v; } }) }; };
  const test = button(-0.0030, 'TEST'), reset = button(0.0030, 'RESET'), shut = () => (act.target > 0.5 ? true : 'Flip the lid up first'), press = (b, then) => { b.act.set(0); playSfx('click', root, { zone: 'outside', volume: 0.4 }); setTimeout(then, 140); };
  registerInteractable([test.o, test.t], { id: 'outlet.test', label: 'GFCI: TEST', group: 'Compartments', enabled: shut, state: () => (tripped ? 'Tripped' : has120V() ? 'Ready' : 'no 120 V'), verb: () => 'Press', action: () => press(test, () => { test.act.set(IN); if (live()) { tripped = true; reset.act.set(OUT); playSfx('latch', root, { zone: 'outside', volume: 0.5 }); } }) });
  registerInteractable([reset.o, reset.t], { id: 'outlet.reset', label: 'GFCI: RESET', group: 'Compartments', enabled: shut, state: () => (tripped ? 'Out: power is cut' : 'In'), verb: () => 'Press', action: () => press(reset, () => { tripped = tripped && !has120V(); reset.act.set(tripped ? OUT : IN); }) });
  registerInteractable([box, lid, base, fronts], { id: 'hatch.outlet', label: 'Outside outlet (120 V)', group: 'Compartments', action: () => act.toggle(), verb: () => (act.target > 0.5 ? 'Shut the lid' : 'Flip the lid up'),
    state: () => (act.target > 0.5 ? `Open · ${live() ? '120 V on' : tripped ? 'GFCI tripped' : 'no 120 V'}` : 'Closed') });
  return { act };
}
