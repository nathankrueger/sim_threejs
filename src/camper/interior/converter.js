// The power converter in the front bench's aisle face (3104, 3105, 3106): one black panel, grained, 29.5 x 21 cm, with a broad sloping edge on top; on its left the
// louvres of the converter's fan (it charges the batteries; not the furnace's: owner, 2026-12-29), on its right a door that lies flush in it, hinged on the louvres' side (user), its two free corners cut off. Behind the door a bay 3 cm
// deep: the green end of the circuit board, three twin breakers, the fuses in their slot, the maker's label, the latch. All places are measured in the three photos.
// What stands in the bay is drawn only while the door is open.
import * as THREE from 'three';
import { mat } from '../../core/materials.js';
import { leatherette } from '../../core/textures.js';
import { boxProjectUV } from '../../core/geom.js';
import { Actuator, ease } from '../../core/anim.js';
import { registerInteractable } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';
import { boxGeo, lmat, meshBox, mergeAt } from './kit.js';

const CX = 0.9643, CY = 1.8661, HW = 0.1468, HH = 0.1034, F = 0.0100;                       // middle and half size of the flat front, and how far it stands out of the bench
const LV = [-0.1323, -0.0396, -0.0871, 0.0852], DR = [-0.0205, 0.1319, -0.0904, 0.0832], CUT = [0.0098, 0.0125];   // louvres and door opening: x0, x1, y0, y1; the door's cut corners
const DEEP = 0.030, DZ = F - DEEP;                                                          // the bay's plate lies 3 cm behind the front
/** where the bench's panel is sawn out for it */
export const CONVERTER = { hole: [CX - HW + 0.006, CX + HW - 0.006, CY - HH + 0.006, CY + HH - 0.004], x: [CX - HW, CX + HW], y: [CY - HH, CY + HH] };

/** outline of the door opening, `g` smaller on all sides */
const doorPts = (g, l = g) => { const [x0, x1, y0, y1] = [DR[0] + l, DR[1] - g, DR[2] + g, DR[3] - g], [a, b] = CUT; return [[x0, y0], [x1 - a, y0], [x1, y0 + b], [x1, y1 - b], [x1 - a, y1], [x0, y1]].map((q) => new THREE.Vector2(...q)); };
const rect = ([x0, x1, y0, y1]) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map((q) => new THREE.Vector2(...q));
const quads = (list) => { const v = []; for (const [a, b, c, d] of list) v.push(...a, ...b, ...c, ...a, ...c, ...d); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(v.length / 3 * 2), 2)); return g; };
const grain = (g) => boxProjectUV(g, 0.030);                                               // the leather's pebble at a third of its size: the panel's fine grain

export function converterPanel(ctx, aisle) {
  const { app } = ctx, cp = new THREE.Group(); cp.name = 'converterPlate'; cp.userData.static = true; cp.position.set(CX, CY, 0); aisle.add(cp);
  const black = new THREE.MeshStandardMaterial({ name: 'converterBlack', color: 0x1b1c1e, roughness: 0.47, normalMap: leatherette('cushion', '#ffffff', { fine: true }).normalMap, normalScale: new THREE.Vector2(0.55, 0.55) }), plain = new THREE.MeshStandardMaterial({ name: 'breakerBay', color: 0x101012, roughness: 0.55 });
  const put = (to, g, m, o = {}) => { const q = new THREE.Mesh(g, m); q.castShadow = o.cast ?? false; q.receiveShadow = true; if (o.name) q.name = o.name; to.add(q); return q; };
  { // front with its two openings, and the sloping edge round it: 9 mm on top, narrow at the sides and below
    const s = new THREE.Shape(rect([-HW, HW, -HH, HH])); s.holes.push(new THREE.Path(rect(LV)), new THREE.Path(doorPts(0)));
    const face = new THREE.ExtrudeGeometry(s, { depth: 0.0030, bevelEnabled: false }); face.translate(0, 0, F - 0.0030);
    const a = [[-HW, -HH, F], [HW, -HH, F], [HW, HH, F], [-HW, HH, F]], b = [[-HW - 0.0035, -HH - 0.0035, 0], [HW + 0.0035, -HH - 0.0035, 0], [HW + 0.0035, HH + 0.0090, 0], [-HW - 0.0035, HH + 0.0090, 0]];
    put(cp, mergeAt([[grain(face)], [grain(quads([0, 1, 2, 3].map((i) => { const k = (i + 1) % 4; return [b[i], b[k], a[k], a[i]]; })))]]), black, { cast: true }); }
  // louvres: 20 slats over a dark hole, held by one upright rib
  const grille = new THREE.Group(); grille.name = 'chargerGrille'; grille.userData.static = true; grille.position.set((LV[0] + LV[1]) / 2, (LV[2] + LV[3]) / 2, 0); cp.add(grille);
  { const w = LV[1] - LV[0], h = LV[3] - LV[2], n = 20, p = h / n; grille.add(meshBox(w + 0.001, h + 0.001, 0.0010, lmat('blackMatte'), [0, 0, F - 0.0138], { cast: false }));
    put(grille, mergeAt([...Array.from({ length: n }, (_, k) => [new THREE.BoxGeometry(w, 0.0014, 0.0088), [0, -h / 2 + (k + 0.5) * p, F - 0.0044], [-0.45, 0, 0]]), [new THREE.BoxGeometry(0.0021, h, 0.0030), [0, 0, F - 0.0014]]]), black); }

  // ---- the bay behind the door
  const bay = new THREE.Group(); bay.name = 'breakerPanel'; bay.userData.mergeKids = true; bay.visible = false; cp.add(bay);
  const B = [0.0599, 0.0020], wall = [DR[0] - 0.0010, DR[1] + 0.0010, DR[2] - 0.0010, DR[3] + 0.0010];
  { // the tub behind the door and the box behind the louvres stay when the rest is hidden: through the gaps round a shut door one must not look into the bench (tests/joints.test.mjs); a narrow stop runs round behind the door's edges
    const tub = (outer, hole, z0, z1) => { const s = new THREE.Shape(rect(outer)); s.holes.push(new THREE.Path(hole)); return [new THREE.ExtrudeGeometry(s, { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0)]; }, back = ([x0, x1, y0, y1], z) => [new THREE.PlaneGeometry(x1 - x0, y1 - y0).translate((x0 + x1) / 2, (y0 + y1) / 2, z)], more = (r, k) => r.map((v, i) => v + (i % 2 ? k : -k));
    put(cp, mergeAt([tub(more(wall, 0.0010), doorPts(-0.0002), DZ - 0.0145, F - 0.0028), back(more(wall, 0.0010), DZ - 0.0140), tub(more(wall, 0.0010), doorPts(0.0036, 0.0050), F - 0.0082, F - 0.0052), tub(more(LV, 0.0030), rect(more(LV, -0.0003)), F - 0.0160, F - 0.0028), back(more(LV, 0.0030), F - 0.0155)]), lmat('blackMatte'), { name: 'converterTub' });
    const y0 = DR[2] - 0.0001, x0 = DR[0], x1 = DR[1]; put(bay, quads([[[x0, y0, F - 0.0050], [x1, y0, F - 0.0050], [x1, y0 + 0.0115, DZ], [x0, y0 + 0.0115, DZ]]]), plain);                      // the sill slopes toward the front
    put(bay, mergeAt([[boxGeo(0.0080, DR[3] - DR[2], DEEP - 0.0080, { r: 0.0012 }), [DR[0] + 0.0040, (DR[2] + DR[3]) / 2, F - 0.0050 - (DEEP - 0.0080) / 2]], ...[-1, 1].map((q) => [new THREE.CylinderGeometry(0.0036, 0.0042, 0.012, 14).rotateX(Math.PI / 2), [q < 0 ? DR[0] + 0.0120 : DR[1] - 0.0100, DR[2] + 0.0105, DZ + 0.012]])]), plain); }      // post the door hangs on, screw posts in the lower corners
  { // plate with the slot for the fuses and the open corner where the board shows
    const s = new THREE.Shape([[wall[0], wall[2]], [wall[1], wall[2]], [wall[1], wall[3]], [B[0] - 0.0370, wall[3]], [B[0] - 0.0370, B[1] + 0.0540], [wall[0], B[1] + 0.0540]].map((q) => new THREE.Vector2(...q))); s.holes.push(new THREE.Path(rect([B[0] - 0.0694, B[0] - 0.0477, B[1] - 0.0720, B[1] + 0.0383])));
    put(bay, new THREE.ExtrudeGeometry(s, { depth: 0.0016, bevelEnabled: false }).translate(0, 0, DZ - 0.0016), plain); }
  put(bay, mergeAt([[boxGeo(0.0175, 0.0200, 0.0060), [B[0] - 0.0500, B[1] + 0.0730, DZ - 0.0112]]]), new THREE.MeshStandardMaterial({ name: 'fusePcb', color: 0x14502f, roughness: 0.4 }));

  // prints: one picture for the label and the three breakers' faces
  const tex = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const AW = 1536, AH = 768, brk = [['main', '30', 'MAIN'], ['converter', '15', 'CONVERTER'], ['kitchen', '15', 'KITCHEN/TV/MICROWAVE'], ['fridge', '15', 'FRIDGE BENCH'], ['wh', '15', 'WTR HEATER'], ['ac', '20', 'AIR CONDITIONER']];
  const prints = tex(AW, AH, (c) => { c.fillStyle = '#17171a'; c.fillRect(0, 0, AW, AH); const T = (t, x, y, f, al = 'left', col) => { c.font = f; c.textAlign = al; if (col) c.fillStyle = col; c.fillText(t, x, y); };
    { // the maker's label, 7.8 x 7.5 cm; the finest lines cannot be read in the photo and stay fine grey print
      c.fillStyle = '#efece2'; c.fillRect(0, 0, 780, 750); const ink = '#1b1b1b'; T('324L', 112, 46, 'bold 24px Arial', 'center', ink); c.strokeStyle = ink; c.lineWidth = 5; c.beginPath(); c.arc(108, 96, 37, 0, 7); c.stroke(); T('UL', 108, 109, 'bold 34px Arial', 'center'); T('C', 48, 118, 'bold 24px Arial', 'center'); T('US', 170, 118, 'bold 24px Arial', 'center'); T('LISTED', 108, 162, 'bold 25px Arial', 'center');
      ['Progressive Dynamics, Inc.', 'Power Converter', 'System', 'PD4045KA'].forEach((t, i) => T(t, 400, 44 + i * 31, (i === 3 ? 'bold ' : '') + '27px Arial', 'center')); ['Panel Rating: 120V, 60 Hz, 30 A', 'Input: 105-130 VAC, 50-60 Hz, 725W', 'Output: 13.6 VDC, 45A', 'Class CTL Distribution Panelboard', 'Type 1 Enclosure (Indoor)'].forEach((t, i) => T(t, 200, 172 + i * 28, '600 24px Arial'));
      c.save(); c.translate(722, 226); c.rotate(-Math.PI / 2); T('24200', 0, 0, 'bold 24px Arial'); c.restore();
      const fine = (y, n, w) => { c.fillStyle = '#8b8982'; for (let k = 0; k < n; k++) { const W = w - (k === n - 1 ? 260 : k * 26), x0 = 390 - W / 2; for (let x = x0, i = k * 7 + y; x < x0 + W; i++) { const l = 16 + (i * 37 % 44); c.fillRect(x, y + k * 18, Math.min(l, x0 + W - x), 9); x += l + 6; } } c.fillStyle = ink; };
      const block = (t, y, n, tri) => { if (tri) { const x = 390 - (t.length * 11.5) - 34; c.lineWidth = 3.5; c.beginPath(); c.moveTo(x, y - 1); c.lineTo(x + 26, y - 1); c.lineTo(x + 13, y - 24); c.closePath(); c.stroke(); } T(t, 390, y, '600 33px Arial', 'center', ink); fine(y + 10, n, 700); }; block('WARNING', 334, 3, true); block('CAUTION:', 424, 3); block('AVERTISSEMENT', 522, 4, true); block('ATTENTION:', 636, 4); }
    for (let k = 0; k < 3; k++) { // a twin breaker, 2.42 x 6.0 cm: from the top On/I, amperes, the slot with its toggle, Off/O, the maker, fine print, two marks
      const x = 790 + k * 248, W = 240, g = '#c6c7c3'; c.fillStyle = '#1b1b1d'; c.fillRect(x, 0, W, 595); c.strokeStyle = '#303033'; c.lineWidth = 3; c.strokeRect(x + 5, 5, W - 10, 585);
      for (const i of [0, 1]) { const cx = x + W * (0.27 + 0.46 * i); T('On/I', cx, 76, '27px Arial', 'center', '#8f908d'); T(brk[k * 2 + i][1], cx, 134, 'bold 38px Arial', 'center', g); T('Off/O', cx, 312, '29px Arial', 'center', g); }
      T('E\u00b7T\u00b7N', x + 26, 348, 'bold 30px Arial', 'left', '#e2e3df'); T('BD' + brk[k * 2][1] + brk[k * 2 + 1][1], x + 26, 372, '18px Arial', 'left', '#a9aaa6'); T('Types BR, BD', x + 26, 392, '18px Arial'); T('120/240 V~', x + 26, 412, '18px Arial'); T('HACR Type', x + 26, 432, '18px Arial'); T('2-Pole Unit', x + 26, 452, '18px Arial');
      c.fillStyle = '#7d7e7a'; for (const y of [466, 484]) c.fillRect(x + 26, y, 100, 6); c.strokeStyle = g; c.lineWidth = 3; for (const q of [44, 84]) { c.beginPath(); c.arc(x + q, 532, 17, 0, 7); c.stroke(); } T('CSA', x + 44, 538, 'bold 15px Arial', 'center', g); T('UL', x + 84, 538, 'bold 17px Arial', 'center'); T('LISTED', x + 108, 538, '14px Arial'); } });
  const piece = (w, h, [u0, v0, u1, v1], x, y, z, r = 0) => { const s = new THREE.Shape(); r ||= 0.0002; s.moveTo(-w / 2 + r, -h / 2); s.lineTo(w / 2 - r, -h / 2); s.absarc(w / 2 - r, -h / 2 + r, r, -Math.PI / 2, 0); s.lineTo(w / 2, h / 2 - r); s.absarc(w / 2 - r, h / 2 - r, r, 0, Math.PI / 2); s.lineTo(-w / 2 + r, h / 2); s.absarc(-w / 2 + r, h / 2 - r, r, Math.PI / 2, Math.PI); s.lineTo(-w / 2, -h / 2 + r); s.absarc(-w / 2 + r, -h / 2 + r, r, Math.PI, Math.PI * 1.5);
    const g = new THREE.ShapeGeometry(s, 5), P = g.attributes.position, U = g.attributes.uv; for (let i = 0; i < P.count; i++) U.setXY(i, (u0 + (u1 - u0) * (P.getX(i) / w + 0.5)) / AW, 1 - (v1 + (v0 - v1) * (P.getY(i) / h + 0.5)) / AH); return [g, [x, y, z]]; };
  const twin = (k) => [B[0] - 0.0244 + k * 0.0265, B[1] + 0.0484], BZ0 = DZ + 0.0048;                                             // the breakers' faces stand 5 mm out of the plate
  const pr = put(bay, mergeAt([piece(0.0780, 0.0750, [0, 0, 780, 750], B[0] + 0.0048, B[1] - 0.0400, DZ + 0.0002, 0.0040), ...[0, 1, 2].map((k) => piece(0.0240, 0.0592, [790 + k * 248, 0, 1030 + k * 248, 595], ...twin(k), BZ0 + 0.0002))]), new THREE.MeshStandardMaterial({ name: 'breakerPrints', map: prints, roughness: 0.55 })); pr.userData.noPick = true;
  put(bay, mergeAt([0, 1, 2].map((k) => [boxGeo(0.0246, 0.0598, 0.0090, { r: 0.0008 }), [...twin(k), BZ0 - 0.0045]])), plain);
  let coverAct; const tog = new THREE.MeshStandardMaterial({ name: 'breakerToggle', color: 0x74766f, roughness: 0.38 }), slotG = boxGeo(0.0092, 0.0112, 0.0008), togG = boxGeo(0.0086, 0.0052, 0.0060, { r: 0.0008 });
  brk.forEach(([key, amp, nm], i) => {
    const [bx, by] = twin(i >> 1), tx = bx + (i % 2 ? 0.0055 : -0.0055), ty = by + 0.0072, slot = put(bay, slotG, lmat('blackMatte')), toggle = put(bay, togG, tog); slot.position.set(tx, ty + 0.0012, BZ0 + 0.0003); toggle.userData.noMerge = true; toggle.position.set(tx, ty, BZ0 + 0.0030);
    registerInteractable([slot, toggle], {
      id: `power.breaker.${key}`, label: `Breaker ${amp} A ${nm}`, group: 'Power',
      action: () => { ctx.breakers[key] = !ctx.breakers[key]; playSfx('latch', bay, { zone: 'camper' }); },
      state: () => (ctx.breakers[key] ? 'ON' : 'OFF (tripped)'), verb: () => (ctx.breakers[key] ? 'Switch off' : 'Reset'),
      enabled: () => (coverAct.value > 0.6 ? true : 'Open the breaker panel door first'),
    });
    app.onUpdate(() => { toggle.position.y = ty + (ctx.breakers[key] ? 0.0014 : -0.0022); });
  });
  // blade fuses in their slot: four 15 A of a dull grey blue, 7.5 A and 10 A dark brown and dark red, another 15 A; empty clips above and below (3106)
  put(bay, boxGeo(0.0200, 0.1090, 0.0066).translate(B[0] - 0.0557, B[1] - 0.0168, DZ - 0.0111), plain);                                                        // the fuses' holder
  const FX = B[0] - 0.0557, fy = (k) => B[1] + 0.0135 - k * 0.0085, fuse = (c, ks) => put(bay, mergeAt(ks.map((k) => [boxGeo(0.0160, 0.0055, 0.0060, { r: 0.0012 }), [FX, fy(k), DZ - 0.0050]])), new THREE.MeshStandardMaterial({ name: 'fuse', color: c, roughness: 0.32 }));
  fuse(0x5d74aa, [0, 1, 2, 3, 6]); fuse(0x431a17, [4]); fuse(0x6b2420, [5]);
  put(bay, mergeAt([-2.4, -1.5, 7, 7.9, 8.6].flatMap((k) => [-1, 1].map((q) => [new THREE.BoxGeometry(0.0058, 0.0016, 0.0040), [FX + q * 0.0040, fy(k), DZ - 0.0060]]))), mat('stainlessDark'));
  put(bay, new THREE.SphereGeometry(0.0040, 18, 10).scale(1, 1, 0.5).translate(B[0] - 0.0365, B[1] - 0.0233, DZ + 0.0006), mat('brass'));
  put(bay, mergeAt([[boxGeo(0.0180, 0.0170, 0.0100, { r: 0.0018 }), [DR[1] - 0.0095, B[1] - 0.0051, F - 0.0130]], [boxGeo(0.0060, 0.0110, 0.0120, { r: 0.0010 }), [DR[1] - 0.0125, B[1] - 0.0051, F - 0.0110]]]), black);      // the latch

  // ---- the door, flush in the panel, its hinge beside the louvres
  const pivot = new THREE.Group(); pivot.position.set(DR[0] + 0.0004, 0, F); cp.add(pivot); pivot.userData.mergeKids = true;
  const dg = new THREE.ExtrudeGeometry(new THREE.Shape(doorPts(0.0009, 0.0030)), { depth: 0.0028, bevelEnabled: true, bevelThickness: 0.0005, bevelSize: 0.0005, bevelOffset: -0.0005, bevelSegments: 1 }).translate(-pivot.position.x, 0, -0.0034), cover = put(pivot, grain(dg), black, { cast: true, name: 'breakerDoor' });
  { const g = [], [x0, x1, y0, y1] = [DR[0] + 0.0066, DR[1] - 0.0052, DR[2] + 0.0052, DR[3] - 0.0052].map((v, i) => (i < 2 ? v - pivot.position.x : v)), R = (w, h, x, y) => g.push([new THREE.BoxGeometry(w, h, 0.0040), [x, y, -0.0052]]);                  // stiffening rim behind it, clear of the cut corners, and the catch
    R(x1 - x0 - 0.024, 0.0016, (x0 + x1) / 2 - 0.004, y1); R(x1 - x0 - 0.024, 0.0016, (x0 + x1) / 2 - 0.004, y0); R(0.0016, y1 - y0 - 0.030, x1, (y0 + y1) / 2); R(0.0016, y1 - y0, x0, (y0 + y1) / 2); g.push([new THREE.BoxGeometry(0.0060, 0.0040, 0.0080), [x1 - 0.0110, B[1] - 0.0051, -0.0070]]); for (const y of [-0.056, 0.049]) g.push([new THREE.CylinderGeometry(0.0030, 0.0030, 0.0120, 12), [0, y, -0.0034]]); put(pivot, mergeAt(g), plain); }                  // and the two knuckles it turns on
  const chart = tex(740, 1100, (c, W, H) => { // the circuit chart exactly as filled in (3106)
    c.fillStyle = '#f3f1ea'; c.fillRect(0, 0, W, H); c.fillStyle = '#141414'; c.fillRect(0, 0, W, 74); c.fillStyle = '#f3f1ea'; c.textAlign = 'center'; c.font = 'bold 30px Arial'; c.fillText('120VAC Branch Circuits', 192, 48); c.font = 'bold 26px Arial'; c.fillText('12VDC Branch Circuits', 560, 48);
    c.strokeStyle = '#141414'; c.lineWidth = 4; const L = [['30A', ['MAIN']], ['15A', ['CONVERTER']], ['15A', ['KITCHEN/TV/', 'MICROWAVE (opt)']], ['15A', ['FRIDGE BENCH']], ['15A', ['WTR HEATER.']], ['20A', ['AIR', 'CONDITIONER (opt.)']]], R = [[[''], 'A'], [[''], 'A'], [['RH Bunk &', 'Kitchen Lights'], '15A'], [['Ceiling Lighting', '& Fan'], '15A'], [['LH Bunk & Dinette', 'Lights, Wtr Htr.'], '15A'], [['Water Pump'], '15A'], [['Furnace'], '7.5A'], [['USB'], '10A'], [['Rear & Side', 'Awnings'], '15A']];
    const rh = 79; c.fillStyle = '#141414'; for (let i = 0; i < 12; i++) { const y = 74 + i * rh, m = y + rh / 2 + 10; c.beginPath(); c.moveTo(0, y + rh); c.lineTo(W, y + rh); c.stroke(); c.textAlign = 'center';
      if (L[i]) { c.font = 'bold 36px Arial'; c.fillText(L[i][0], 48, m); const t = L[i][1]; c.font = `bold ${t.length > 1 ? 23 : 31}px Arial`; t.forEach((q, k) => c.fillText(q, 232, t.length > 1 ? m - 16 + k * 27 : m)); }
      c.font = '18px Arial'; c.fillText(String(i + 1), 390, y + 22); if (R[i]) { const t = R[i][0]; c.font = `bold ${t.length > 1 ? 23 : 28}px Arial`; t.forEach((q, k) => c.fillText(q, 520, t.length > 1 ? m - 16 + k * 27 : m)); c.font = 'bold 32px Arial'; c.fillText(R[i][1], 688, m); } }
    for (const x of [98, 372, 640]) { c.beginPath(); c.moveTo(x, 74); c.lineTo(x, 74 + 12 * rh); c.stroke(); } c.textAlign = 'right'; c.font = '24px Arial'; c.fillText('RDEC300 1024', W - 16, H - 20); });
  const paper = put(pivot, new THREE.PlaneGeometry(0.0950, 0.1410).rotateY(Math.PI).translate(0.0790, -0.0030, -0.0042), new THREE.MeshStandardMaterial({ name: 'circuitChart', map: chart, roughness: 0.6 })); paper.userData.noPick = paper.userData.noMerge = true; paper.visible = false;
  coverAct = new Actuator({ duration: 0.6, ease: ease.inOutCubic, apply: (t) => { pivot.rotation.y = -t * 1.95; }, onArrive: (tg) => playSfx(tg ? 'click' : 'thunk', pivot, { zone: 'camper', volume: 0.4 }) });
  registerInteractable(cover, { id: 'power.breakerCover', label: 'Breaker / fuse panel door', group: 'Power', action: () => coverAct.toggle(), state: () => (coverAct.target > 0.5 ? 'Open' : 'Closed'), verb: () => (coverAct.target > 0.5 ? 'Close' : 'Open') });
  app.onUpdate(() => { bay.visible = paper.visible = coverAct.raw > 0.001; });
}
