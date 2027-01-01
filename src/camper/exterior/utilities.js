// Utilities outside: the furnace vent's roar, the shore-power cord and pedestal (the fittings themselves are in
// driver-fittings.js), exterior speakers and the range-hood vent on the passenger side.
import * as THREE from 'three';
import { CAMPER, OPENINGS } from '../../layout.js';
import { mat } from '../../core/materials.js';
import { rbox, lathe } from '../../core/geom.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { noiseLoop, playSfx } from '../../core/audio.js';
import { sys } from '../../core/systems.js';
import { onWall, labelPlane } from './util.js';
import { surfacePoint } from './contour.js';
import { markDynamic } from './merge.js';
import { joined } from './hatch-parts.js';
import { shellSkin, toned, creaseV, louvreV, PLAIN } from './hatch-skin.js';
import { buildOutlet } from './outlet.js';
import { buildDriverFittings, furnaceVent, shoreInlet } from './driver-fittings.js';

const U = OPENINGS.utilities;

export function buildUtilities(app, group) {
  // ---- furnace vent (driver-fittings.js) with its roar ----
  const { g: fv, targets: fvParts } = furnaceVent(group);
  const roar = noiseLoop({ type: 'brown', filters: [{ type: 'lowpass', frequency: 600 }], gain: 0.35, object: fv, zone: 'outside', refDistance: 1 });
  app.onUpdate(() => roar.setLevel(sys.furnaceRunning ? 1 : 0, 0.5));
  registerInteractable(fvParts, {
    id: 'furnace.vent', label: 'Furnace exhaust / intake', group: 'Climate',
    action: () => flash(sys.furnaceRunning ? 'Furnace burning — hot exhaust!' : 'Furnace off — set the thermostat to HEAT'),
    state: () => (sys.furnaceRunning ? 'Exhausting' : 'Idle'), verb: () => 'Inspect',
  });

  // ---- 30 A shore power inlet with chrome flip lid (photo 3060) + cord to the campsite pedestal ----
  const { g: si, act: lidAct, targets: siParts } = shoreInlet(group);
  const pedestal = new THREE.Group(); pedestal.name = 'sitePedestal';
  const post = rbox(0.28, 0.9, 0.22, new THREE.MeshStandardMaterial({ color: 0x5d6b52, roughness: 0.7 }), { r: 0.02 }); post.position.y = 0.45; pedestal.add(post);
  const pcap = rbox(0.32, 0.06, 0.26, new THREE.MeshStandardMaterial({ color: 0x4b5743, roughness: 0.6 }), { r: 0.02 }); pcap.position.y = 0.93; pedestal.add(pcap);
  const pbox = rbox(0.18, 0.2, 0.03, mat('plasticGrey'), { r: 0.01 }); pbox.position.set(0, 0.68, 0.12); pedestal.add(pbox);
  const pedLbl = labelPlane(0.16, 0.06, (g, W, Hh) => { g.fillStyle = '#ccc'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#222'; g.font = `bold ${Hh * 0.35}px Arial`; g.fillText('30 A', 6, Hh * 0.62); }, { pxPerM: 2000 });
  pedLbl.position.set(0, 0.84, 0.112); pedestal.add(pedLbl);
  const pedX = U.shoreInlet.x - 0.6, pedZ = -1.22 - 2.6;
  pedestal.position.set(pedX, 0, pedZ); // receptacle + site label face the camper (+Z)
  pedestal.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  group.add(pedestal); app.addCollider(new THREE.Box3(new THREE.Vector3(pedX - 0.16, 0, pedZ - 0.13), new THREE.Vector3(pedX + 0.16, 0.96, pedZ + 0.135)), { object: app.camper, walkable: false, name: 'pedestal' });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0xd8b21a, roughness: 0.55 });
  const plugMat = new THREE.MeshStandardMaterial({ name: 'plugRed', color: 0xb23a1c, roughness: 0.5 });      // the red adapter on the yellow cord in 3060
  const CORD_R = 0.011, GROUND = 0.006, REST = GROUND + CORD_R + 0.002; // campsite pad top + radius + 2 mm
  // twist-lock connector in the inlet (grip ring + strain relief), cord leaves it
  // horizontally and hangs under its own weight
  const a0 = U.shoreInlet.x, y0 = U.shoreInlet.y, zW = -1.22;
  const plugEnd = new THREE.Group();
  { const body = lathe([[0, 0], [0.031, 0], [0.032, 0.008], [0.032, 0.062], [0.026, 0.072], [0.017, 0.084], [0.014, 0.11], [0, 0.11]], plugMat, { segments: 28 });
    body.rotation.x = -Math.PI / 2; plugEnd.add(body);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.004, 8, 28), cordMat); ring.position.z = -0.012; plugEnd.add(ring); }
  plugEnd.position.set(a0, y0, zW - 0.0250);
  const pedPlug = plugEnd.clone(); // same cord-end at the pedestal receptacle (faces +Z)
  pedPlug.rotation.y = Math.PI; pedPlug.position.set(pedX, 0.68, pedZ + 0.135);
  const xi = a0, zi = zW - 0.0250 - 0.11;      // cord exit at the inlet
  const xp = pedX, zp = pedZ + 0.135 + 0.11;   // cord exit at the pedestal
  const ctrl = [
    // inlet: leaves level, sags, hangs nearly plumb down the wing to the pad
    [xi, y0, zi], [xi, y0 - 0.012, zi - 0.03], [xi - 0.004, y0 - 0.07, zi - 0.065], [xi - 0.01, y0 - 0.22, zi - 0.085],
    [xi - 0.02, 0.95, zi - 0.1], [xi - 0.03, 0.4, zi - 0.11], [xi - 0.04, 0.12, zi - 0.13], [xi - 0.05, REST + 0.02, zi - 0.2],
    // on the ground: gentle meander toward the pedestal
    [xi - 0.07, REST, zi - 0.32], [xi + 0.03, REST, zi - 0.62], [xi - 0.09, REST, zi - 0.95], [xi - 0.24, REST, zi - 1.25],
    [xi - 0.2, REST, zi - 1.5], [xp + 0.13, REST, zp + 0.45], [xp + 0.04, REST, zp + 0.2],
    // up the pedestal: rises nearly vertically into the plug
    [xp + 0.01, REST + 0.02, zp + 0.08], [xp, 0.12, zp + 0.035], [xp, 0.4, zp + 0.025], [xp, 0.6, zp + 0.018], [xp, 0.665, zp + 0.008], [xp, 0.68, zp],
  ].map((p) => new THREE.Vector3(...p)).reverse(); // pedestal → inlet
  const raw = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal');
  const pts = raw.getPoints(400);
  for (const p of pts) p.y = Math.max(p.y, REST); // can never sink into the pad
  const cordCurve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  const cord = new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 600, CORD_R, 10, false), cordMat);
  cord.castShadow = true; cord.receiveShadow = true; cord.name = 'shoreCord';
  { const low = cordCurve.getPoints(400).reduce((m, p) => Math.min(m, p.y), Infinity);
    if (low < GROUND + CORD_R) console.error(`[exterior] shore cord dips below the ground: min y ${low.toFixed(4)}`); }
  group.add(pedPlug);
  markDynamic(cord, plugEnd, pedPlug, pedestal);      // the post belongs to the campsite, not to the rig: it stays behind when one drives off
  cord.visible = plugEnd.visible = pedPlug.visible = sys.shorePower;
  group.add(cord, plugEnd);
  // out on the road: the same yellow cord from the Honda round behind the steps to the inlet (owner, 2026-12-31). How it lies is worked out when it is plugged in, on the ground there is. Its end at the generator is inferred
  const genCord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(new THREE.Vector3(0, 0.1, 0), new THREE.Vector3(0, 0.11, 0)), 1, 0.001, 3) /* until it is laid: a shape without corners needed a shader of its own, 0.3 s of loading */, cordMat), genPlug = plugEnd.clone(); genCord.name = 'generatorCord'; genPlug.name = 'generatorCordPlug'; genPlug.scale.setScalar(0.72); genCord.castShadow = genCord.receiveShadow = true; genCord.visible = genPlug.visible = false; markDynamic(genCord, genPlug); group.add(genCord, genPlug);
  const lay = () => {
    const at = new THREE.Vector3(), d = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), inv = group.matrixWorld.clone().invert(); app.devices.honda.outlet(at, d); at.applyMatrix4(inv); d.transformDirection(inv); const h = (x, z) => { const p = group.localToWorld(new THREE.Vector3(x, 0, z)); p.y = app.drive.floor(p.x, p.y, p.z); return p.applyMatrix4(inv).y + REST; };
    genPlug.position.copy(at); genPlug.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, -1), d); const P = (x, z, y = 0) => new THREE.Vector3(x, h(x, z) + y, z), e = at.clone().addScaledVector(d, 0.079), out = (k, y) => { const p = e.clone().addScaledVector(d, k); p.y = Math.max(h(p.x, p.z), y); return p; };
    const L = [e, out(0.03, e.y - 0.008), out(0.07, e.y - 0.05), out(0.11, h(e.x, e.z) + 0.03), out(0.19, 0), P(-2.55, 2.36), P(-2.86, 2.66), P(-3.34, 2.52), P(-3.74, 1.96), P(-3.92, 1.10), P(-3.80, 0.30), P(-3.94, -0.52), P(-3.72, -1.24), P(-3.10, -1.64), P(-2.36, -1.60), P(-1.70, -1.74), P(-1.10, -1.62), P(xi - 0.07, zi - 0.32), P(xi - 0.05, zi - 0.2, 0.02), P(xi - 0.04, zi - 0.13, 0.12)];
    for (const [x, y, z] of [[xi - 0.03, 0.4, zi - 0.11], [xi - 0.02, 0.95, zi - 0.1], [xi - 0.01, y0 - 0.22, zi - 0.085], [xi - 0.004, y0 - 0.07, zi - 0.065], [xi, y0 - 0.012, zi - 0.03], [xi, y0, zi]]) L.push(new THREE.Vector3(x, y, z)); void up;
    const c = new THREE.CatmullRomCurve3(L, false, 'centripetal').getPoints(520); for (let i = 40; i < 470; i++) if (c[i].y < y0 - 1.2) c[i].y = Math.max(c[i].y, h(c[i].x, c[i].z)); genCord.geometry.dispose(); genCord.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(c, false, 'centripetal'), 900, CORD_R, 8, false);
  };
  const plugGen = (on) => { if (on) lay(); sys.cordToGenerator = on; genCord.visible = genPlug.visible = plugEnd.visible = on; app._shadowDirty = true; playSfx('latch', si, { zone: 'outside' }); if (!on) setTimeout(() => lidAct.close(), 400); }; let busy = false;
  app.devices.shoreCord = { unplugged: () => { if (sys.cordToGenerator) plugGen(false); } };
  const onRoad = async () => {
    if (busy) return; if (sys.cordToGenerator) { plugGen(false); return; } const H = app.devices.honda; busy = true; try { if (Math.abs(app.drive.mph) > 0.1) { flash('Stop first.'); return; } if (!H.onGround()) { flash('No hookups on Skyland: the Honda goes on the ground first.', 5); if (!await H.out()) { flash('Open the generator cubby and move the Honda out first.'); return; } }
      lidAct.open(); playSfx('click', si, { zone: 'outside' }); await new Promise((r) => setTimeout(r, 550)); plugGen(true); if (!H.running()) flash('The cord goes to the Honda. Pull-start it for 120 V.', 6); } finally { busy = false; }
  };
  registerInteractable([...siParts, genCord, ...genPlug.children, cord, ...plugEnd.children, ...pedPlug.children, post, pbox], {
    id: 'power.shore', label: 'Shore power (30 A inlet)', group: 'Power',
    action: () => {
      if (app.drive?.on) { onRoad(); return; }
      if (!sys.shorePower) { lidAct.open(); playSfx('click', si, { zone: 'outside' }); setTimeout(() => { sys.shorePower = true; cord.visible = plugEnd.visible = pedPlug.visible = true; playSfx('latch', si, { zone: 'outside' }); }, 550); return; }
      sys.shorePower = false; cord.visible = plugEnd.visible = pedPlug.visible = false; playSfx('latch', si, { zone: 'outside' }); setTimeout(() => lidAct.close(), 400);
    },
    state: () => (sys.shorePower ? 'Plugged in (30 A)' : sys.cordToGenerator ? `Plugged into the Honda${sys.generatorRunning ? '' : ', which is off'}` : 'Unplugged'), verb: () => (app.drive?.on ? (sys.cordToGenerator ? 'Unplug & close lid' : 'Run the cord to the Honda') : sys.shorePower ? 'Unplug & close lid' : 'Flip lid & plug in'),
  });

  buildDriverFittings(app, group);

  // ---- exterior speakers (passenger side; positions rectified from photo 2824) ----
  // a wide sloping ring, 15.4 cm across, in it a flat grille with twelve slots, two round bars in the middle of it, and four dark screws in bosses that grow out of the ring (2824, 5546, 9458). Close by the
  // grille is a real one with the dark cone behind it; from a few metres bars this thin break up into dots, and a picture of the same grille stands in for it
  {
    const grey = new THREE.MeshStandardMaterial({ name: 'speakerGrey', color: 0xc4c6c7, roughness: 0.50 }), dark = new THREE.MeshStandardMaterial({ name: 'speakerDark', color: 0x15161a, roughness: 0.85 }), RG = 0.0600, PITCH = 0.0096, HALF = 0.0023, RINGS = [0.0235, 0.0110], BAR = 0.0011, ZG = 0.0122;
    const cuts = []; for (let i = 0; i < 12; i++) { const y = (i - 5.5) * PITCH, L = Math.sqrt(0.0580 ** 2 - (Math.abs(y) + HALF) ** 2), x = [[-L, L]]; for (const r of RINGS) for (const k of [-1, 1]) { const e = r * r - y * y; if (e <= -0.00002) continue; const c = Math.sqrt(Math.max(0, e)), w = BAR * Math.min(3, r / Math.max(c, r / 3)); for (let q = x.length - 1; q >= 0; q--) { const [a, b] = x[q], u = k * c - w, v = k * c + w; if (v <= a || u >= b) continue; x.splice(q, 1, ...[[a, u], [v, b]].filter(([m, n]) => n - m > 0.0025)); } } for (const [a, b] of x) cuts.push([a, b, y]); }
    const slot = ([a, b, y], T = THREE.Path) => { const p = new T(), r = Math.min(0.0014, (b - a) / 2 - 0.0002); p.moveTo(a + r, y - HALF); p.lineTo(b - r, y - HALF); p.quadraticCurveTo(b, y - HALF, b, y - HALF + r); p.lineTo(b, y + HALF - r); p.quadraticCurveTo(b, y + HALF, b - r, y + HALF); p.lineTo(a + r, y + HALF); p.quadraticCurveTo(a, y + HALF, a, y + HALF - r); p.lineTo(a, y - HALF + r); p.quadraticCurveTo(a, y - HALF, a + r, y - HALF); return p; };
    const lat = (P, n = 64) => new THREE.LatheGeometry(P.map((q) => new THREE.Vector2(...q)), n).rotateX(Math.PI / 2), corner = [0.785, 2.356, 3.927, 5.498].map((q) => [Math.cos(q) * 0.0655, Math.sin(q) * 0.0655]);
    const body = [lat([[0.0770, -0.0060], [0.0770, 0.0022], [0.0764, 0.0040], [0.0745, 0.0058], [0.0710, 0.0080], [0.0670, 0.0100], [0.0638, 0.0116], [0.0618, 0.0128], [0.0606, 0.0130], [0.0600, ZG - 0.0002]])];
    for (const [x, y] of corner) body.push(lat([[0.0072, -0.001], [0.0068, 0.0110], [0.0060, 0.0126], [0.0050, 0.0130], [0.0040, 0.0126], [0.0036, 0.0112]], 20).translate(x, y, 0));
    const screw = corner.flatMap(([x, y]) => [lat([[0.0037, 0.0100], [0.0036, 0.0112], [0.0026, 0.0120], [0, 0.0122]], 16).translate(x, y, 0)]);
    const sh = new THREE.Shape(Array.from({ length: 72 }, (_, i) => new THREE.Vector2(Math.cos(i / 36 * Math.PI) * 0.0606, Math.sin(i / 36 * Math.PI) * 0.0606))); for (const c of cuts) sh.holes.push(slot(c));
    const real = new THREE.ExtrudeGeometry(sh, { depth: 0.0024, bevelEnabled: true, bevelThickness: 0.0005, bevelSize: 0.0004, bevelOffset: -0.0004, bevelSegments: 1, curveSegments: 3 }).translate(0, 0, ZG - 0.0029), cone = lat([[0.0602, 0.0072], [0.0560, 0.0070], [0.0280, 0.0026], [0.0240, 0.0028], [0.0140, 0.0058], [0, 0.0066]], 36);
    const ringG = joined(body), screwG = joined(screw), nears = [], fars = [], at = [];
    for (const { x: sx, y: sy } of OPENINGS.speakers) {
      const w = onWall('right', sx, sy, 0), put = (g, m, name, to = w) => { const o = new THREE.Mesh(g, m); o.name = name; o.castShadow = o.receiveShadow = true; to.add(o); return o; };
      put(ringG, grey, 'speakerRing'); put(screwG, dark, 'speakerScrews');
      const near = new THREE.Group(); near.name = 'speakerNear'; w.add(near); put(real, grey, 'speakerGrille', near); put(cone, dark, 'speakerCone', near).castShadow = false; near.visible = false; markDynamic(near);
      const far = labelPlane(0.1212, 0.1212, (g, W) => { const k = W / 0.1212, X = (v) => (v + 0.0606) * k, Y = (v) => (0.0606 - v) * k; g.fillStyle = '#e2e3e4'; g.beginPath(); g.arc(W / 2, W / 2, 0.0604 * k, 0, 7); g.fill(); for (const [a, b, y] of cuts) { g.fillStyle = '#26272b'; g.beginPath(); g.roundRect(X(a), Y(y + HALF), (b - a) * k, 2 * HALF * k, 0.0012 * k); g.fill(); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(X(a) + 0.001 * k, Y(y - HALF), (b - a - 0.002) * k, 0.0005 * k); } }, { pxPerM: 2600, pad: 0.010 });
      far.material.color.copy(grey.color); far.position.z = ZG; far.name = 'speakerFar'; w.add(far); markDynamic(far); nears.push(near); fars.push(far); at.push(w); group.add(w);
    }
    const p = new THREE.Vector3(); app.onUpdate(() => { at.forEach((w, i) => { const d = w.getWorldPosition(p).distanceTo(app.camera.position), on = nears[i].visible ? d < 2.3 : d < 2.1; if (on !== nears[i].visible) { nears[i].visible = on; fars[i].visible = !on; } }); });
  }
  buildOutlet(app, group);
  // ---- under the passenger wing (6070, 2824): three round vents, a fourth under the rear box, below the generator (it shows under the edge in 2824), the white backing plate of the rear tie-down with two bolts and a red warning. All in the
  // rig's own coordinates, because the gelcoat's light under there goes by the place on the body (core/gloss.js)
  {
    const Y = CAMPER.wingBottomY, white = [], black = [], bolts = [], down = (g, x, z, y = Y, turn = 0) => g.rotateY(turn).rotateX(Math.PI).translate(x, y, z), lat = (P, n = 40) => new THREE.LatheGeometry(P.map((p) => new THREE.Vector2(...p)), n);
    // each a thin round plastic cover screwed on from outside: its rim slopes up from the fibreglass to a flat face 5 mm out, four sunk screws, five louvres across the travel (6070 through its camera: rim 14 cm, 12.5 mm
    // apart, the longest 78 mm). The louvres are hoods that rise from the front and open to the rear, so that no water is driven in (owner, 819; seen from behind under the rear box in 6070)
    // The light under the wing goes by the place, not by the way a face looks, so a cover in plain gelcoat melted into the body and its louvres read as slots cut into the wing: it wears that gelcoat with the hatches' shades in
    // the picture (hatch-skin.js): the rim lighter toward the open side, a soft shadow round it on the fibreglass, each hood dark at its root under the next one
    const cover = [], dark = (k) => (k <= 0 ? PLAIN : creaseV(0.58 + 0.34 * Math.min(1, k))), shade = (g, f) => { toned(g); const p = g.attributes.position, u = g.attributes.uv; for (let i = 0; i < p.count; i++) u.setY(i, f(p.getX(i), p.getY(i), p.getZ(i))); return g; }, side = (z, r) => 0.5 + 0.5 * z / r;      // z is turned over by down(): + is inboard
    const F = 0.0050, prism = (P, z0, z1) => new THREE.ExtrudeGeometry(new THREE.Shape(P.map((p) => new THREE.Vector2(...p))), { depth: z1 - z0, bevelEnabled: false }).translate(0, 0, z0);
    for (const [x, z, y] of [[-0.745, 1.015, Y], [1.040, 0.885, Y], [1.197, 0.970, Y], [-1.625, 1.050, CAMPER.rearLowerBottomY]]) {      // the first is measured, the others' direction is inferred from it
      cover.push(down(shade(lat([[0.0700, -0.001], [0.0700, 0.0008], [0.0694, 0.0016], [0.0640, 0.0040], [0.0630, 0.0041], [0.0624, 0.0047], [0.0616, F], [0.0590, F], [0, F]], 56), (a, b, c) => { const q = Math.hypot(a, c); return q > 0.0692 ? dark(0.5 + 0.5 * side(c, q)) : q > 0.0635 ? dark(0.05 + 0.60 * side(c, q)) : q > 0.0612 ? dark(1) : PLAIN; }), x, z, y),
        down(shade(new THREE.RingGeometry(0.0695, 0.0790, 56, 2).rotateX(-Math.PI / 2).translate(0, 0.0004, 0), (a, b, c) => { const q = Math.hypot(a, c); return dark((0.0785 - q) / 0.0085 * (0.55 + 0.45 * side(c, q))); }), x, z, y), down(shade(new THREE.BoxGeometry(0.0042, 0.0016, 0.0190), () => dark(0.1)).translate(-0.0660, 0.0036, 0).rotateY(0.66), x, z, y));
      for (let i = 0; i < 5; i++) { const o = (i - 2) * 0.0125 + 0.0030, L = Math.sqrt(0.0390 ** 2 - o * o), a = o + 0.0058, b = o - 0.0034, h = F + 0.0068, k = (q) => F + (h - 0.0013 - F) * (a - 0.0020 - q) / (a - 0.0020 - b), m = b + 0.0024;
        cover.push(down(shade(prism([[a, F - 0.0004], [a, F], [b + 0.0004, h], [b, h - 0.0003], [b, h - 0.0013], [a - 0.0020, F - 0.0004]], -L, L), (q) => louvreV(0.17 + 0.17 * Math.min(1, (a - q) / (a - b)))), x, z, y)); for (const q of [-1, 1]) cover.push(down(shade(prism([[a - 0.0010, F - 0.0004], [b + 0.0002, h - 0.0006], [b + 0.0002, F - 0.0004]], q * L - 0.0006, q * L + 0.0006), () => dark(0.45 + 0.35 * q)), x, z, y));
        black.push(down(prism([[a - 0.0022, F - 0.0004], [m, k(m) - 0.0001], [m, F - 0.0004]], -L + 0.0004, L - 0.0004), x, z, y), down(new THREE.PlaneGeometry(0.0030, 2 * L - 0.0020).rotateX(-Math.PI / 2).translate(b + 0.0010, F + 0.0003, 0), x, z, y)); }
      for (const a of [0, 1, 2, 3]) { const at = [Math.cos(a * Math.PI / 2) * 0.0530, Math.sin(a * Math.PI / 2) * 0.0530]; black.push(down(new THREE.CircleGeometry(0.0046, 18).rotateX(-Math.PI / 2).translate(at[0], F + 0.0003, at[1]), x, z, y)); bolts.push(down(new THREE.CylinderGeometry(0.0026, 0.0031, 0.0008, 12).translate(at[0], F + 0.0004, at[1]), x, z, y)); } }
    // the plate's edge falls away over 6 mm, a soft light band (6070); as a square edge 3 mm high it broke up into dots
    { const plate = new THREE.CylinderGeometry(Math.SQRT1_2, Math.SQRT1_2 * 0.92, 0.0030, 4, 1).rotateY(Math.PI / 4).scale(0.186, 1, 0.150).toNonIndexed(); plate.computeVertexNormals(); white.push(plate.translate(-1.057, Y - 0.0013, 1.070)); }
    for (const [x, z] of [[-0.984, 1.1290], [-0.990, 1.0340]]) bolts.push(down(joined([lat([[0.0095, 0], [0.0095, 0.0016], [0, 0.0018]], 18), new THREE.CylinderGeometry(0.0062, 0.0066, 0.0055, 6).translate(0, 0.0040, 0)]), x, z, Y - 0.0026));
    for (const z of [-1.108, -1.056]) bolts.push(down(joined([lat([[0.0100, 0], [0.0100, 0.0016], [0, 0.0018]], 18), new THREE.CylinderGeometry(0.0072, 0.0076, 0.0070, 6).translate(0, 0.0048, 0)]), -1.934, z, CAMPER.rearLowerBottomY));      // two bolts under the rear box, driver's side (5911)
    const add = (g, m) => { const o = new THREE.Mesh(joined(g), m); o.name = 'wingUnderside'; o.receiveShadow = true; o.userData.noCast = true; group.add(o); }; add(white, mat('gelcoat')); add(cover, shellSkin()); add(black, mat('plasticBlack')); add(bolts, mat('steelGalv'));
    const tag = labelPlane(0.092, 0.034, (g, X, H) => { g.fillStyle = 'rgba(150,34,40,0.92)'; g.fillRect(X * 0.10, H * 0.42, X * 0.55, H * 0.54); g.fillStyle = 'rgba(240,226,220,0.9)'; g.textAlign = 'center'; g.font = `bold ${H * 0.24}px Arial, sans-serif`; g.fillText('WARNING', X * 0.375, H * 0.77, X * 0.46); g.fillStyle = 'rgba(140,50,50,0.85)'; for (let i = 0; i < 2; i++) for (let x = 0.10; x < 0.90; x += 0.085) g.fillRect(X * x, H * (0.10 + i * 0.15), X * 0.065, H * 0.07); }, { pxPerM: 5000 });      // only the red field and two lines of small print can be made out
    tag.rotation.set(Math.PI / 2, 0, 0); tag.position.set(-1.062, Y - 0.0031, 1.1240);      // outboard of the tab, its small print toward the outside (6070)
    group.add(tag);
  }
  // ---- moulded end pieces where the seam's moulding runs into the frame of the fridge hatch: they flare from its height to 6 cm (3129, 2824)
  {
    const f = OPENINGS.compartments.fridgeAccess, y = CAMPER.seam.rearY, cream = new THREE.MeshStandardMaterial({ color: 0xe9e6dc, roughness: 0.42 });
    for (const [x, s] of [[f.x[0] - 0.0265, -1], [f.x[1] + 0.0265, 1]]) {
      const pos = [], idx = [], NU = 8, prof = [[-1, 0], [-0.98, 0.45], [-0.80, 0.86], [-0.45, 0.97], [0, 1], [0.45, 0.97], [0.80, 0.86], [0.98, 0.45], [1, 0]], n = prof.length;
      for (let i = 0; i <= NU; i++) { const u = i / NU, k = 1 - Math.sqrt(1 - (1 - u) ** 2), h = 0.0225 + 0.0105 * k, d = 0.0190 - 0.0060 * k; for (const [a, b] of prof) { const p = surfacePoint('right', x + s * (0.0320 * u - 0.0015), y + a * h, 0); pos.push(p.x, p.y, 1.2360 + b * d - (1 - b) * 0.004); } }
      for (let i = 0; i < NU; i++) for (let j = 0; j + 1 < n; j++) { const a = i * n + j, b = a + n; s > 0 ? idx.push(a, b, a + 1, a + 1, b, b + 1) : idx.push(a, a + 1, b, a + 1, b + 1, b); } const c = pos.length / 3; pos.push(x + s * 0.0305, y, 1.2330); for (let j = 0; j + 1 < n; j++) { const a = NU * n + j; s > 0 ? idx.push(a, c, a + 1) : idx.push(a, a + 1, c); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, cream); m.castShadow = m.receiveShadow = true; m.name = 'seamEnd'; m.userData.exPart = 'seam'; group.add(m); }
  }
  // ---- range hood's outlet above the kitchen window: a smooth wedge with rounded upper corners, almost flush at the top; its front bulges: at the lower edge 4.5 cm deep in the middle, 3 cm at the ends (3128, from
  // below). Under it the box it covers, set back (9458, 5546, 2824 agree within 1 cm)
  {
    const w = onWall('right', -0.110, 3.008, 0), X = 0.1625, Y = 0.0755; w.name = 'rangeHoodVent'; group.add(w);
    const xs = [-X, -0.1615, -0.1590, -0.1550, -0.1500, -0.12, -0.08, -0.04, 0, 0.04, 0.08, 0.12, 0.1500, 0.1550, 0.1590, 0.1615, X], ys = [-Y, -0.04, 0, 0.030, 0.046, 0.056, 0.063, 0.0685, 0.0725, 0.0745, Y], pos = [], idx = [], n = xs.length, R = 0.034;
    const slim = (y) => y > Y - R ? 1 - (R - Math.sqrt(Math.max(0, R * R - (y - Y + R) ** 2))) / X : 1;      // how much narrower it is where the upper corners are rounded
    const deep = (x, y) => { const r = 0.017 + 0.013 * (x / X) ** 2, q = Math.min(1, (Y - y) / r), e = Math.min(1, (X - Math.abs(x)) / 0.012); return -0.002 + (0.020 + 0.027 * (0.5 - y / (2 * Y))) * (1 - 0.33 * (x / X) ** 2) * Math.sqrt(1 - (1 - q) ** 2) * Math.sqrt(1 - (1 - e) ** 2); };
    for (const y of ys) for (const x of xs) pos.push(x * slim(y), y, deep(x, y)); for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < n; i++) { const a = j * n + i; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
    const c = pos.length / 3; for (const x of xs) pos.push(x, -Y, deep(x, -Y), x, -Y, -0.002); for (let i = 0; i + 1 < n; i++) { const a = c + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }      // its underside
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); w.add(new THREE.Mesh(g, mat('hatchPlastic')));
    // the flap that shuts it from inside looks out below: a pale strip in the shade of its edge, on two clips (3128, 9458)
    const part = (bw, bh, bd, x, y, z, m = mat('hatchPlastic')) => { const o = rbox(bw, bh, bd, m, { r: 0.002, seg: 1 }); o.position.set(x, -Y - y, z); w.add(o); };
    part(0.306, 0.026, 0.022, -0.004, 0.0125, 0.010); part(0.304, 0.0090, 0.0040, -0.004, 0.0045, 0.0200, mat('plasticGrey')); for (const x of [-0.108, 0.100]) { part(0.036, 0.0130, 0.0070, x, 0.0068, 0.0215); part(0.0030, 0.0190, 0.0060, x + 0.022, 0.0098, 0.0205); }
    w.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  }
  return {};
}
