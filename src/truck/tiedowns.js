// Torklift frame-mounted tie-downs and FastGun turnbuckles, all four corners.
// Camper end (3061, 5683, 9458): a steel tab under the wing with a hole in it, and a stainless J-hook through the hole. Below it the FastGun:
// two toothed cheeks with a lock pin on a wire bail, the folding handle beside a slim square tube, the label, a thicker sleeve, then a
// long threaded rod whose bent end sits in a slot of the Torklift plate (0232, 6070). The plate is the folded end of a square
// tube that slides into a receiver on the frame, held by a pin with a wire handle. Lengths are the mean of 5683 (front and rear), 9458 and 3061.
import * as THREE from 'three';
import { D } from './dims.js';
import { TM, decalMat, outdoors } from './mats.js';
import { cylinderBetween, tube, rbox } from '../core/geom.js';
import { CAMPER } from '../layout.js';
import { registerInteractable } from '../core/interact.js';
// Each FastGun comes off as on the rig: pin out, handle open, both ends unhooked, laid on the ground. What is where is moved by drive/loading.js; `guns` hands it the parts, `tabs` the steel tabs, which
// belong to the camper and go up with it.

const V = (x, y, z) => new THREE.Vector3(x, y, z);
// top: where the hook hangs in the camper's tab · at: middle of the Torklift plate · end: which of its two slots the rod uses (-1 rear, +1 front)
const CORNERS = [
  { name: 'front', top: [1.188, 1.131], at: [1.364, 0.598, 1.121], end: 1 },      // solved: hook from 3061, 5683, 2824, 9458 (7 mm), plate from 5683, 8489, 1370, 2824, 9458 (15 mm)
  { name: 'rear', top: [-1.095, 1.105], at: [-1.148, 0.570, 1.150], end: -1 },
];
const SLOT = 0.064, TAB = 0.028;                                                                                   // TAB: half the width of the camper's tab (2824: 56 mm, 5683: 57, 3061: 54)

export function buildTiedowns(root, app) {
  const td = new THREE.Group(); td.name = 'tiedowns'; root.add(td); const tabs = new THREE.Group(), guns = []; tabs.name = 'tiedownTabs'; root.add(tabs);
  const powder = outdoors(new THREE.MeshStandardMaterial({ name: 'torkliftBlack', color: 0x333332, metalness: 0.1, roughness: 0.60 })), steel = outdoors(new THREE.MeshStandardMaterial({ name: 'tiedownStainless', color: 0xc6c6c2, metalness: 0.85, roughness: 0.32 }));
  const white = outdoors(new THREE.MeshStandardMaterial({ name: 'tiedownTab', color: 0xd9d7cf, roughness: 0.5 })), dark = TM.blackOut();      // painted white like the camper (2824, 5683)
  // silver-vein powder coat of the FastGun: black with a fine silver mottle (6070)
  const vein = (() => { const n = 128, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'); let s = 7; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; g.fillStyle = '#1b1c1e'; g.fillRect(0, 0, n, n);
    for (let i = 0; i < 520; i++) { const v = 52 + R() * 70 | 0, x = R() * n, y = R() * n, r = 1 + R() * 2.6; g.fillStyle = `rgba(${v},${v},${v + 3},0.55)`; for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { g.beginPath(); g.ellipse(x + dx, y + dy, r, r * 0.6, i, 0, 7); g.fill(); } }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return outdoors(new THREE.MeshStandardMaterial({ name: 'silverVein', map: t, metalness: 0.25, roughness: 0.42 })); })();
  const thread = (() => { const c = document.createElement('canvas'); c.width = 4; c.height = 32; const g = c.getContext('2d'); for (let y = 0; y < 32; y++) { const v = 84 + 82 * Math.sin(y / 32 * Math.PI) | 0; g.fillStyle = `rgb(${v},${v - 3},${v - 11})`; g.fillRect(0, y, 4, 1); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return outdoors(new THREE.MeshStandardMaterial({ name: 'threadedRod', map: t, metalness: 0.75, roughness: 0.38 })); })();
  // the label as on 0232: TIEDOWNS in a leaning outlined box, the place of the plate over the maker's name
  const label = (place) => decalMat('torkliftLabel' + place, 256, 220, (c, w, h) => { c.fillStyle = '#101011'; c.fillRect(0, 0, w, h); c.fillStyle = c.strokeStyle = '#e4e4e0'; c.textAlign = 'center'; const T = (f, t, x, y, m) => { c.font = f + ' Arial'; c.fillText(t, x, y, m); };
    const box = (d) => { c.beginPath(); c.moveTo(60 - d, 82 + d); c.lineTo(68 - d, 50 - d); c.lineTo(196 + d, 50 - d); c.lineTo(188 + d, 82 + d); c.closePath(); }; T('italic bold 12px', 'TRUE FRAME MOUNTED CAMPER', 130, 42, 116); c.lineWidth = 2.4; box(0); c.stroke(); box(5); c.lineWidth = 1.2; c.stroke(); T('italic 900 29px', 'TIEDOWNS', 127, 77, 112);
    T('bold 13px', 'torklift.com', 62, 106); T('bold 13px', '800.246.8132', 194, 106); T('bold 13px', place, 128, 129); T('italic 900 27px', 'TORKLIFT', 136, 154, 104); c.beginPath(); c.arc(74, 137, 4, 0, 7); c.fill(); c.fillRect(71, 141, 6, 14); c.fillRect(64, 153, 22, 3); T('bold 12px', 'I N T E R N A T I O N A L', 130, 171, 112); c.fillRect(74, 178, 112, 1.6); });
  const gun = decalMat('fastgunLabel', 48, 384, (c, w, h) => { c.fillStyle = '#0e0e0f'; c.fillRect(0, 0, w, h); c.save(); c.translate(w * 0.30, 14); c.rotate(Math.PI / 2); c.fillStyle = '#cfcfcb'; c.font = 'italic 900 34px Arial'; c.textAlign = 'left'; c.fillText('FASTGUN', 0, 0, 250); c.restore();
    c.fillStyle = '#8f8a80'; c.fillRect(6, 40, 5, 200); c.fillStyle = '#cfcfcb'; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { c.beginPath(); c.arc(18 + j * 12, 300 + i * 13, 4, 0, 7); c.fill(); } c.fillRect(8, 352, 32, 4); });

  for (const s of [1, -1]) for (const a of CORNERS) {
    const grp = new THREE.Group(); grp.name = 'torklift_' + a.name; if (s < 0) grp.scale.z = -1; td.add(grp);
    const put = (m, n, p = grp) => { m.name = n; m.castShadow = m.receiveShadow = true; p.add(m); return m; }, geo = (g, m, n, p) => put(new THREE.Mesh(g, m), n, p);
    const tab = new THREE.Group(); tab.name = 'torklift_' + a.name; if (s < 0) tab.scale.z = -1; tabs.add(tab);
    const [px, py, pz] = a.at, yW = CAMPER.wingBottomY, zf = D.frameHalfW + 0.035;

    // ---- truck: receiver on the frame, sliding tube, folded end plate
    const outer = rbox(0.064, 0.064, 0.810 - zf + 0.012, powder, { r: 0.006 }); outer.position.set(px, py, (0.810 + zf - 0.012) / 2); put(outer, 'torkliftReceiver');
    const inner = rbox(0.050, 0.050, pz - 0.790, powder, { r: 0.005 }); inner.position.set(px, py, (pz + 0.790) / 2 - 0.004); put(inner, 'tiedownInsert');
    const fp = rbox(0.20, 0.15, 0.012, powder, { r: 0.003 }); fp.position.set(px, py + 0.045, zf + 0.007); put(fp, 'torkliftFramePlate');
    for (const [dx, dy] of [[-0.075, 0.095], [0.075, 0.095], [-0.075, 0], [0.075, 0]]) { const b = geo(new THREE.CylinderGeometry(0.009, 0.009, 0.010, 6).rotateX(Math.PI / 2), powder, 'bolt'); b.position.set(px + dx, py + dy, zf + 0.017); }
    put(cylinderBetween([px - 0.052, py, 0.775], [px + 0.045, py, 0.775], 0.0062, steel), 'receiverPin');       // its wire handle hangs behind the tube (0232)
    put(tube([[px - 0.046, py, 0.775], [px - 0.055, py - 0.010, 0.777], [px - 0.052, py - 0.050, 0.782], [px - 0.050, py - 0.060, 0.792], [px - 0.050, py - 0.060, 0.838], [px - 0.050, py - 0.052, 0.848], [px - 0.050, py - 0.030, 0.850]], 0.0024, steel, { segments: 28, radial: 6, tension: 0.2 }), 'pinHandle');
    const T = 0.006, plate = (pts, holes = []) => { const sh = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))); for (const h of holes) sh.holes.push(h); const g = new THREE.ExtrudeGeometry(sh, { depth: T - 0.0016, bevelEnabled: true, bevelThickness: 0.0008, bevelSize: 0.0008, bevelOffset: -0.0008, bevelSegments: 1, curveSegments: 8 }); return g.translate(0, 0, -T + 0.0008); };
    // face traced from 0232: a shallow notch in the top edge, the skirt narrower than the ears
    geo(plate([[-0.036, 0.028], [-0.036, -0.036], [-0.034, -0.062], [0.034, -0.062], [0.036, -0.036], [0.036, 0.028], [0.016, 0.028], [0.010, 0.022], [-0.010, 0.022], [-0.016, 0.028]]), powder, 'torkliftPlate').position.set(px, py, pz);
    for (const e of [-1, 1]) { // ears folded back, one slot each
      const ear = new THREE.Group(); ear.position.set(px + e * 0.0355, py, pz - 0.0004); ear.rotation.y = e * 0.42; if (e < 0) ear.scale.x = -1; grp.add(ear);
      const slot = new THREE.Path(); { const w = 0.0085, h = 0.0155, n = 10, L = []; for (let i = 0; i <= n; i++) L.push([w * Math.cos(Math.PI * i / n), (h - w) + w * Math.sin(Math.PI * i / n)]); for (let i = 0; i <= n; i++) L.push([-w * Math.cos(Math.PI * i / n), -(h - w) - w * Math.sin(Math.PI * i / n)]); const c = Math.cos(-0.35), q = Math.sin(-0.35); slot.setFromPoints(L.map(([x, y]) => new THREE.Vector2(0.031 + x * c - y * q, -0.004 + x * q + y * c))); }
      geo(plate([[0, 0.028], [0.048, 0.026], [0.056, 0.016], [0.053, -0.006], [0.040, -0.026], [0.018, -0.034], [0, -0.036]], [slot]), powder, 'torkliftEar', ear); }
    { const lab = geo(new THREE.PlaneGeometry(0.062, 0.053), label(a.name.toUpperCase()), 'torkliftLabel'); lab.position.set(px, py - 0.022, pz + 0.0006); if (s < 0) lab.scale.x = -1; lab.castShadow = false; }

    // ---- camper: tab under the wing, screwed on through its flange
    const [tx, tz] = a.top, yT = a.end < 0 ? yW - (s < 0 ? 0.0006 : 0.0030) : yW, edge = a.end < 0 ? -0.0002 : 0.004, yH = yT - 0.024;      // at the passenger's rear a white backing plate lies between wing and tab (6070; utilities.js); the driver's side is on no photo and has none
    { const r = 0.0115, sh = new THREE.Shape([[-TAB, edge], [-TAB, -0.030], [-0.0165, -0.0440], [0.0165, -0.0440], [TAB, -0.030], [TAB, edge]].map(([x, y]) => new THREE.Vector2(x, y))), h = new THREE.Path(); h.absarc(0, yH - yT, r, 0, Math.PI * 2, true); sh.holes.push(h);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.0040, bevelEnabled: true, bevelThickness: 0.0009, bevelSize: 0.0009, bevelOffset: -0.0009, bevelSegments: 2, curveSegments: 20 }).translate(0, 0, -0.0020); geo(g, white, 'tiedownTab', tab).position.set(tx, yT, tz);
      const fl = rbox(2 * TAB, 0.005, 0.050, white, { r: 0.0015 }); fl.position.set(tx, yT - 0.0026, tz - 0.026); put(fl, 'tiedownTabFlange', tab);
      for (const dx of [-0.0175, 0.0175]) geo(new THREE.CylinderGeometry(0.0075, 0.0075, 0.006, 6), steel, 'tiedownBolt', tab).position.set(tx + dx, yT - 0.0076, tz - 0.030);
      geo(new THREE.CylinderGeometry(0.0055, 0.0055, 0.005, 6).rotateX(Math.PI / 2), steel, 'tiedownBolt', tab).position.set(tx + 0.027, yT - 0.016, tz + 0.004); }

    // ---- FastGun, in its own frame: origin where the hook bears in the tab, y up along the rod, z outboard, x along the truck
    const top = V(tx, yH - 0.0055, tz), foot = V(px + a.end * SLOT, py + 0.020, pz + 0.004), up = top.clone().sub(foot), L = up.length(); up.normalize();
    const X = up.clone().cross(V(0, 0, 1)).normalize(), Z = X.clone().cross(up), F = new THREE.Group(); F.name = 'fastgun'; F.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, up, Z)); F.position.copy(top); grp.add(F);
    const inF = (m, n) => put(m, n, F), bx = (w, h, d, x, y, z, m, r, n) => { const b = rbox(w, h, d, m, { r, uvTile: 0.05 }); b.position.set(x, y, z); return inF(b, n); };
    inF(tube([[0, -0.030, -0.0165], [0, -0.012, -0.0165], [0, -0.003, -0.0115], [0, 0, 0], [0, -0.003, 0.0105], [0, -0.013, 0.0155], [0, -0.034, 0.0135], [0, -0.062, 0.004], [0, -0.080, 0], [0, -0.100, 0]], 0.0044, steel, { segments: 32, radial: 8, tension: 0.4 }), 'fastgunHook');
    // cheeks: toothed front edge; the pin runs through them, the bail loops from its ends across the front
    for (const e of [-1, 1]) { const sh = new THREE.Shape([[-0.010, 0], [-0.010, -0.082], [0.012, -0.082], [0.012, -0.050], [0.0165, -0.044], [0.0165, -0.036], [0.012, -0.032], [0.0165, -0.026], [0.0165, -0.018], [0.012, -0.014], [0.016, -0.008], [0.010, 0.002]].map(([z, y]) => new THREE.Vector2(z, y)));
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.0032, bevelEnabled: true, bevelThickness: 0.0005, bevelSize: 0.0006, bevelOffset: -0.0006, bevelSegments: 1 }).rotateY(-Math.PI / 2); g.translate(e * 0.0122 + 0.0021, -0.066, 0); geo(g, dark, 'fastgunCheek', F); }
    inF(cylinderBetween([0, -0.094, 0.001], [0, -0.106, 0.001], 0.0068, steel), 'fastgunHookEye');
    const pin = new THREE.Group(), handle = new THREE.Group(), HY = -0.274, HZ = 0.0125; pin.name = 'fastgunPinSet'; handle.name = 'fastgunLever'; handle.position.set(0, HY, HZ); F.add(pin, handle);      // the lever turns about its lower end (guess: the pin holds its upper one)
    put(cylinderBetween([-0.021, -0.098, 0.004], [0.024, -0.098, 0.004], 0.0036, steel), 'fastgunPin', pin);
    put(tube([[-0.019, -0.098, 0.004], [-0.022, -0.100, 0.012], [-0.0235, -0.116, 0.022], [-0.021, -0.132, 0.024], [-0.011, -0.142, 0.024], [0, -0.144, 0.024], [0.011, -0.142, 0.024], [0.021, -0.132, 0.024], [0.0235, -0.116, 0.022], [0.022, -0.100, 0.010]], 0.0013, steel, { segments: 40, radial: 5 }), 'fastgunBail', pin);
    bx(0.0205, 0.320, 0.0205, 0, -0.282, 0, vein, 0.0025, 'fastgunTube');
    { const b = rbox(0.0245, 0.140, 0.0150, vein, { r: 0.0030, uvTile: 0.05 }); b.position.set(0.0035, -0.208 - HY, 0.0190 - HZ); put(b, 'fastgunHandle', handle); }
    { const l = geo(new THREE.PlaneGeometry(0.0180, 0.144), gun, 'fastgunLabel', F); l.position.set(0, -0.358, 0.01085); if (s < 0) l.scale.x = -1; l.castShadow = false; }
    bx(0.0245, 0.140, 0.0245, 0, -0.507, 0, vein, 0.0030, 'fastgunSleeve');
    // rod: threaded for its upper part, plain below, then bent in through the slot
    const y1 = -0.575, y2 = -L + 0.150, rod = new THREE.CylinderGeometry(0.0064, 0.0064, y1 - y2, 16, 1, true), uv = rod.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) * Math.round((y1 - y2) / 0.0021)); geo(rod.translate(0, (y1 + y2) / 2, 0), thread, 'fastgunRod', F);
    // from the plain part on in truck coordinates: straight down, a round bend, the tip through the slot toward the truck
    const p = (y) => top.clone().addScaledVector(up, y), bend = foot.clone().addScaledVector(up, 0.012), tip = V(foot.x - a.end * 0.030, py - 0.006, pz - 0.034), hole = V(px + a.end * (0.0355 + 0.031 * Math.cos(0.42)), py - 0.006, pz - 0.0145);
    { const m = tube([p(y2 + 0.004).toArray(), p(y2 - 0.060).toArray(), bend.toArray(), foot.clone().lerp(hole, 0.55).add(V(0, -0.002, 0.004)).toArray(), hole.toArray(), tip.toArray()], 0.0062, thread, { segments: 28, radial: 10, tension: 0.35 }), uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5, 0.27); m.name = 'fastgunRodEnd'; m.castShadow = m.receiveShadow = true; F.updateMatrix(); m.applyMatrix4(F.matrix.clone().invert()); F.add(m); }     // the same worn steel without the thread
    const id = (a.end < 0 ? 'R' : 'F') + (s < 0 ? 'L' : 'R'), who = `${a.end < 0 ? 'Rear' : 'Front'} ${s < 0 ? 'left' : 'right'} turnbuckle (FastGun)`, G = { id, who, s, end: a.end, gun: F, pin, handle, home: grp, length: L }; guns.push(G); const T2 = () => app?.drive?.tie, targets = []; F.traverse((o) => { if (o.isMesh) targets.push(o); });
    if (app) registerInteractable(targets, { id: 'tiedown.' + id, label: who, group: 'Tie-downs', enabled: () => (T2() ? T2().may(G) : 'Not ready yet.'), action: () => T2()?.next(G), state: () => T2()?.state(G) ?? 'Tight, pin in', verb: () => T2()?.verb(G) ?? 'Pull the pin', extra: [{ label: 'All four off', action: () => T2()?.all(true) }, { label: 'All four on', action: () => T2()?.all(false) }] });
  }
  return { group: td, tabs, guns };
}
