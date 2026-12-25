// Utilities outside: the furnace vent's shimmer and roar, the shore-power cord and pedestal (the fittings themselves are in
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
import { sealantRing, joined } from './hatch-parts.js';
import { RoundedBoxGeometry } from '../../core/geomfast.js';
import { skinMat, toned } from './hatch-skin.js';
import { buildDriverFittings, furnaceVent, shoreInlet } from './driver-fittings.js';

const U = OPENINGS.utilities, rboxGeo = (w, h, d, r) => new RoundedBoxGeometry(w, h, d, 1, r);

function shimmerMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide,
    uniforms: { uTime: { value: 0 }, uAmp: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform float uAmp;
      float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
      float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x), mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x), f.y); }
      void main(){ float w = n(vec2(vUv.x*6.0, vUv.y*5.0 - uTime*3.0)) * n(vec2(vUv.x*11.0+3.0, vUv.y*9.0 - uTime*5.0));
        float edge = smoothstep(0.0,0.25,vUv.x)*smoothstep(1.0,0.75,vUv.x)*smoothstep(1.0,0.2,vUv.y);
        gl_FragColor = vec4(1.0, 0.97, 0.92, w * edge * uAmp * 0.22); }`,
  });
}

export function buildUtilities(app, group) {
  // ---- furnace vent (driver-fittings.js) with its heat shimmer and roar ----
  const { g: fv, targets: fvParts } = furnaceVent(group);
  const shimmer = markDynamic(new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.5), shimmerMaterial()));
  shimmer.position.set(0, 0.32, 0.06); shimmer.userData.noPick = true; fv.add(shimmer);
  const roar = noiseLoop({ type: 'brown', filters: [{ type: 'lowpass', frequency: 600 }], gain: 0.35, object: fv, zone: 'outside', refDistance: 1 });
  app.onUpdate((dt, t) => {
    const on = sys.furnaceRunning;
    shimmer.material.uniforms.uTime.value = t;
    shimmer.material.uniforms.uAmp.value += ((on ? 1 : 0) - shimmer.material.uniforms.uAmp.value) * Math.min(1, dt * 1.5);
    shimmer.visible = shimmer.material.uniforms.uAmp.value > 0.01;
    roar.setLevel(on ? 1 : 0, 0.5);
  });
  registerInteractable(fvParts, {
    id: 'furnace.vent', label: 'Furnace exhaust / intake', group: 'Climate',
    action: () => flash(sys.furnaceRunning ? 'Furnace burning — hot exhaust!' : 'Furnace off — set the thermostat to HEAT'),
    state: () => (sys.furnaceRunning ? 'Exhausting' : 'Idle'), verb: () => 'Inspect',
  });

  // ---- 30 A shore power inlet with chrome flip lid (photo 3060) + cord to the campsite pedestal ----
  const { g: si, act: lidAct, targets: siParts } = shoreInlet(group);
  const pedestal = new THREE.Group();
  const post = rbox(0.28, 0.9, 0.22, new THREE.MeshStandardMaterial({ color: 0x5d6b52, roughness: 0.7 }), { r: 0.02 }); post.position.y = 0.45; pedestal.add(post);
  const pcap = rbox(0.32, 0.06, 0.26, new THREE.MeshStandardMaterial({ color: 0x4b5743, roughness: 0.6 }), { r: 0.02 }); pcap.position.y = 0.93; pedestal.add(pcap);
  const pbox = rbox(0.18, 0.2, 0.03, mat('plasticGrey'), { r: 0.01 }); pbox.position.set(0, 0.68, 0.12); pedestal.add(pbox);
  const pedLbl = labelPlane(0.16, 0.06, (g, W, Hh) => { g.fillStyle = '#ccc'; g.fillRect(0, 0, W, Hh); g.fillStyle = '#222'; g.font = `bold ${Hh * 0.35}px Arial`; g.fillText('B103  30A', 6, Hh * 0.62); }, { pxPerM: 2000 });
  pedLbl.position.set(0, 0.84, 0.112); pedestal.add(pedLbl);
  const pedX = U.shoreInlet.x - 0.6, pedZ = -1.22 - 2.6;
  pedestal.position.set(pedX, 0, pedZ); // receptacle + site label face the camper (+Z)
  pedestal.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  group.add(pedestal); app.addCollider(new THREE.Box3(new THREE.Vector3(pedX - 0.16, 0, pedZ - 0.13), new THREE.Vector3(pedX + 0.16, 0.96, pedZ + 0.135)), { object: app.root, walkable: false, name: 'pedestal' });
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
  markDynamic(cord, plugEnd, pedPlug);
  cord.visible = plugEnd.visible = pedPlug.visible = sys.shorePower;
  group.add(cord, plugEnd);
  registerInteractable([...siParts, cord, ...plugEnd.children, ...pedPlug.children, post, pbox], {
    id: 'power.shore', label: 'Shore power (30 A inlet)', group: 'Power',
    action: () => {
      if (!sys.shorePower) { lidAct.open(); playSfx('click', si, { zone: 'outside' }); setTimeout(() => { sys.shorePower = true; cord.visible = plugEnd.visible = pedPlug.visible = true; playSfx('latch', si, { zone: 'outside' }); }, 550); return; }
      sys.shorePower = false; cord.visible = plugEnd.visible = pedPlug.visible = false; playSfx('latch', si, { zone: 'outside' }); setTimeout(() => lidAct.close(), 400);
    },
    state: () => (sys.shorePower ? 'Plugged in (30 A)' : 'Unplugged'), verb: () => (sys.shorePower ? 'Unplug & close lid' : 'Flip lid & plug in'),
  });

  buildDriverFittings(app, group);

  // ---- exterior speakers (passenger side; positions rectified from photo 2824) ----
  for (const { x: sx, y: sy } of OPENINGS.speakers) {
    const w = onWall('right', sx, sy, 0);
    const grey = new THREE.MeshStandardMaterial({ color: 0xc9cbcc, roughness: 0.55 });
    // a slim rounded rim, 15.4 cm across; in it a flat plate with thirteen slots, a round pattern in the middle and four screws: one picture, for bars this thin break up into dots from a few metres (2824, 9458)
    const ring = lathe([[0.0660, 0.002], [0.0660, 0.0122], [0.0675, 0.0140], [0.0715, 0.0140], [0.0755, 0.0105], [0.0770, 0.005], [0.0770, -0.0035]], grey, { segments: 40 });
    ring.rotation.x = Math.PI / 2; ring.position.z = 0.003; w.add(ring);
    const plate = labelPlane(0.134, 0.134, (g, W, H) => {
      const k = W / 0.134, disc = (r, c) => { g.fillStyle = c; g.beginPath(); g.arc(W / 2, H / 2, r * k, 0, 7); g.fill(); }; disc(0.0668, '#d3d5d6'); g.fillStyle = '#2b2f3c'; g.lineCap = 'round';
      for (let i = -6; i <= 6; i++) { const y = i * 0.0092, L = Math.sqrt(0.0590 ** 2 - y * y); g.fillRect((0.067 - L) * k, (0.067 + y - 0.0025) * k, 2 * L * k, 0.0050 * k); }
      g.strokeStyle = '#d3d5d6'; g.lineWidth = 0.0020 * k; for (const r of [0.0235, 0.0110]) { g.beginPath(); g.arc(W / 2, H / 2, r * k, 0, 7); g.stroke(); }
      for (const q of [0.785, 2.356, 3.927, 5.498]) { g.fillStyle = '#d3d5d6'; g.beginPath(); g.arc(W / 2 + Math.cos(q) * 0.0600 * k, H / 2 + Math.sin(q) * 0.0600 * k, 0.0056 * k, 0, 7); g.fill(); g.fillStyle = '#555a62'; g.beginPath(); g.arc(W / 2 + Math.cos(q) * 0.0605 * k, H / 2 + Math.sin(q) * 0.0605 * k, 0.0028 * k, 0, 7); g.fill(); } }, { pxPerM: 2400, pad: 0.010 });
    plate.position.z = 0.0150; w.add(plate);
    group.add(w);
  }
  // ---- low on the passenger wall a small white box with a flip lid (3128, 9458, 2824, 5546); what it covers cannot be seen in any photo, so it is only a shape
  {
    const u = U.flipCover, w = onWall('right', u.x, u.y, 0), W = 0.120, D = 0.045; w.name = 'flipCover'; group.add(w);
    const side = new THREE.Shape([[0, 0.0405], [D - 0.003, 0.0405], [D, 0.0380], [D, 0.0335], [D - 0.0025, 0.0320], [D - 0.0010, 0.0290], [D + 0.0008, 0.0255], [D + 0.0008, 0.0215], [D - 0.0020, 0.0190], [D - 0.0030, 0.0060], [D - 0.0080, -0.0290], [D - 0.0060, -0.0335], [D - 0.0060, -0.0370], [D - 0.0110, -0.0385], [0, -0.0405]].map((p) => new THREE.Vector2(...p)));      // ledge, hinge roll, sloping lid with its lip
    const b = new THREE.Mesh(new THREE.ExtrudeGeometry(side, { depth: W - 0.003, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0012, bevelOffset: -0.0012, bevelSegments: 2 }).rotateY(-Math.PI / 2).translate(W / 2 - 0.0015, 0, 0), skinMat()); toned(b.geometry); b.castShadow = b.receiveShadow = true; w.add(b);
    w.add(sealantRing(W, 0.081, 0.002, { seed: 3, band: 0.004 }));
  }
  // ---- under the passenger wing (6070, 2824): three round vents with slanting slats, the white backing plate of the rear tie-down with two bolts and a red warning. All in the
  // rig's own coordinates, because the gelcoat's light under there goes by the place on the body (core/gloss.js)
  {
    const Y = CAMPER.wingBottomY, white = [], black = [], bolts = [], down = (g, x, z, y = Y, turn = 0) => g.rotateY(turn).rotateX(Math.PI).translate(x, y, z), lat = (P, n = 40) => new THREE.LatheGeometry(P.map((p) => new THREE.Vector2(...p)), n);
    for (const [x, z] of [[-0.757, 1.020], [1.040, 0.885], [1.197, 0.970]]) {
      white.push(down(lat([[0.0660, -0.001], [0.0655, 0.0022], [0.0600, 0.0040], [0.0560, 0.0052], [0.0520, 0.0056], [0, 0.0056]].reverse()), x, z));
      for (let i = 0; i < 5; i++) { const o = (i - 2) * 0.0125, L = 2 * Math.sqrt(0.0400 ** 2 - o * o); black.push(down(new THREE.PlaneGeometry(L, 0.0078).rotateX(-Math.PI / 2).translate(0, 0.0058, o), x, z, Y, 0.95)); white.push(down(new THREE.BoxGeometry(L, 0.0016, 0.0105).rotateX(-0.95).translate(0, 0.0095, o + 0.0030), x, z, Y, 0.95)); }      // each slot under a slat that stands out like a fin
      for (const a of [0.4, 1.97, 3.54, 5.11]) bolts.push(down(new THREE.CylinderGeometry(0.0026, 0.0030, 0.0010, 10).translate(Math.cos(a) * 0.0470, 0.0060, Math.sin(a) * 0.0470), x, z)); }
    white.push(rboxGeo(0.186, 0.0030, 0.150, 0.0012).translate(-1.057, Y - 0.0013, 1.070)); for (const [x, z] of [[-0.980, 1.1130], [-0.986, 1.0180]]) bolts.push(down(joined([lat([[0.0095, 0], [0.0095, 0.0016], [0, 0.0018]].reverse(), 18), new THREE.CylinderGeometry(0.0062, 0.0066, 0.0055, 6).translate(0, 0.0040, 0)]), x, z, Y - 0.0026));
    const add = (g, m) => { const o = new THREE.Mesh(joined(g), m); o.name = 'wingUnderside'; o.receiveShadow = true; o.userData.noCast = true; group.add(o); }; add(white, mat('gelcoat')); add(black, mat('plasticBlack')); add(bolts, mat('steelGalv'));
    const tag = labelPlane(0.092, 0.034, (g, X, H) => { g.fillStyle = 'rgba(150,34,40,0.92)'; g.fillRect(X * 0.10, H * 0.42, X * 0.55, H * 0.54); g.fillStyle = 'rgba(240,226,220,0.9)'; g.textAlign = 'center'; g.font = `bold ${H * 0.24}px Arial, sans-serif`; g.fillText('WARNING', X * 0.375, H * 0.77, X * 0.46); g.fillStyle = 'rgba(140,50,50,0.85)'; for (let i = 0; i < 2; i++) for (let x = 0.10; x < 0.90; x += 0.085) g.fillRect(X * x, H * (0.10 + i * 0.15), X * 0.065, H * 0.07); }, { pxPerM: 5000 });      // only the red field and two lines of small print can be made out
    tag.rotation.set(Math.PI / 2, 0, Math.PI); tag.position.set(-1.060, Y - 0.0031, 1.1285); group.add(tag);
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
  // ---- range hood's outlet above the kitchen window: a smooth wedge, almost flush at the top, 4.5 cm deep at its lower edge, and under it the box it covers, set back (9458, 5546, 2824 agree within 1 cm)
  {
    const w = onWall('right', -0.110, 3.008, 0), X = 0.1625, Y = 0.0755; w.name = 'rangeHoodVent'; group.add(w);
    const xs = [-X, -0.1615, -0.1590, -0.1550, -0.1500, -0.12, -0.08, -0.04, 0, 0.04, 0.08, 0.12, 0.1500, 0.1550, 0.1590, 0.1615, X], ys = [-Y, -0.04, 0, 0.030, 0.046, 0.056, 0.063, 0.0685, 0.0725, 0.0745, Y], pos = [], idx = [], n = xs.length;
    const deep = (x, y) => { const r = 0.017 + 0.013 * (x / X) ** 2, q = Math.min(1, (Y - y) / r), e = Math.min(1, (X - Math.abs(x)) / 0.012); return -0.002 + (0.020 + 0.027 * (0.5 - y / (2 * Y))) * Math.sqrt(1 - (1 - q) ** 2) * Math.sqrt(1 - (1 - e) ** 2); };
    for (const y of ys) for (const x of xs) pos.push(x, y, deep(x, y)); for (let j = 0; j + 1 < ys.length; j++) for (let i = 0; i + 1 < n; i++) { const a = j * n + i; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n); }
    const c = pos.length / 3; for (const x of xs) pos.push(x, -Y, deep(x, -Y), x, -Y, -0.002); for (let i = 0; i + 1 < n; i++) { const a = c + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }      // its underside
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); w.add(new THREE.Mesh(g, mat('hatchPlastic')));
    const back = rbox(0.316, 0.024, 0.022, mat('hatchPlastic'), { r: 0.003 }); back.position.set(-0.004, -Y - 0.0115, 0.010); w.add(back);
    w.traverse((o) => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  }
  return {};
}
