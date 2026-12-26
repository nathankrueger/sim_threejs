// Drop-in stainless sink (3097) with black cutting-board cover, chrome pull-down
// gooseneck faucet (on/off + hot/warm/cold), visible water stream + splash +
// steam, and the Suburban water-heater switch panel (GAS ON / RESET / ELECTRIC
// ON) with its warning sticker (photos 2338, 6178).
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Actuator, ease, Smoother, near } from '../../../core/anim.js';
import { registerInteractable, flash } from '../../../core/interact.js';
import { playSfx, noiseLoop } from '../../../core/audio.js';
import { sys, requestWater, stopWater, waterTempF, hasPropane, has12V, has120V } from '../../../core/systems.js';
import { K, lmat, boxGeo, mergeAt, rocker } from '../kit.js';
import { roundedRectShape } from '../../../core/geom.js';
import { KITCHEN } from './plan.js';
import { bowlGeometry, strainer } from './bowl.js';
import { outline, Solid, rolled, rect, normalTexture, grain } from './outline.js';

/** the maker's name and a mark of approval, etched into the bowl's back wall under its edge (3097) */
function makersMark(root, at) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#2a2723'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.translate(128, 40); g.scale(1.28, 1); g.font = '900 60px Arial Black, Arial, sans-serif'; g.fillText('ONEX', 0, 0, 190); g.restore(); g.lineWidth = 7; g.beginPath(); g.arc(112, 112, 27, 0.6, 5.7); g.stroke(); g.font = '700 28px Arial, sans-serif'; g.fillText('SA', 114, 113); g.font = '700 18px Arial, sans-serif'; g.fillText('C', 72, 128); g.fillText('US', 156, 134);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.0260, 0.0163), new THREE.MeshStandardMaterial({ name: 'sinkMark', map: t, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.name = 'sinkMark'; m.userData.noPick = true;
  m.position.copy(at); m.lookAt(at.x, at.y + 0.1, at.z - 1); root.add(m);      // the wall leans back by 6 degrees
}

export function buildSink(ctx) {
  const { app, root } = ctx;
  const G = 'Kitchen';
  const [x0, x1] = KITCHEN.sinkX, [z0, z1] = KITCHEN.sinkZ;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const steel = mat('stainless');
  const BOWL = 0.178;                // 7" basin
  const RIM = 0.0035;                // rim top above the counter

  // ---------------------------------------------------------------- bowl (photo 3097)
  const sinkSteel = steel.clone(); sinkSteel.side = THREE.DoubleSide; sinkSteel.roughness = 0.50; sinkSteel.anisotropy = 0;   // smooth highlights: anisotropy follows the triangles on curved walls
  sinkSteel.metalness = 0.90; sinkSteel.color.setRGB(0.68, 0.665, 0.635); sinkSteel.name = 'sinkSteel';
  const LEDGE = 0.085, LIP = 0.025;  // faucet ledge behind the bowl; rim on the other three sides
  { // the rim: flat, its outer edge falling to the counter in a polished slope 7 mm wide (3097)
    const S = new Solid((x, y, z) => [x / 0.45, z / 0.45]), slope = [[0, 0, 0.75, 0.66], [0.0012, 0.0012, 0.62, 0.78], [0.0040, 0.0026, 0.36, 0.93], [0.0062, 0.0033, 0.14, 0.99], [0.0080, RIM, 0, 1]], edge = outline(rect(x0 - LIP, z0 - LIP, x1 + LIP, z1 + LEDGE, 0.036), Math.PI / 20), under = outline(rect(x0 - 0.0055, z0 - 0.0055, x1 + 0.0055, z1 + 0.0055, 0.058));
    S.wall(edge, slope, false).face(edge.map(([x, z, a, b]) => [x - a * 0.0080, z - b * 0.0080, a, b]), [under], 0, RIM); const m = new THREE.Mesh(S.geometry().translate(0, K.CT, 0), sinkSteel); m.name = 'sinkRim'; m.receiveShadow = true; root.add(m); }
  const dz = cz + 0.015, B = bowlGeometry({ x0: x0 + 0.0014, x1: x1 - 0.0014, z0: z0 + 0.0014, z1: z1 - 0.0014, yTop: K.CT + RIM - 0.0004, depth: BOWL, drain: [cx, dz] });
  for (const k of ['walls', 'floor']) { const m = new THREE.Mesh(B[k], sinkSteel); m.name = 'sink.' + k; m.castShadow = m.receiveShadow = true; root.add(m); }
  const pipeDark = lmat('blackMatte').clone(); pipeDark.side = THREE.DoubleSide; pipeDark.name = 'sinkPipe';
  const cupSteel = mat('satinNickel').clone(); cupSteel.side = THREE.DoubleSide; cupSteel.name = 'strainerSteel';
  const basket = strainer({ steel: cupSteel, dark: pipeDark, y: B.drainY }); basket.position.x = cx; basket.position.z = dz; root.add(basket);

  makersMark(root, new THREE.Vector3(0.4880, K.CT - 0.0275, z1 - 0.0090));

  // ---------------------------------------------------------------- cutting-board cover
  // black board of cast plastic, 523 x 440 mm and 13.5 thick (one rectangle fitted to its edges in 3096, 2338 and 2796). Its flat faces are porous, like fine sandpaper (owner, 723); what was milled is smooth and
  // shines: the rounded edge, the slot for the fingers and the groove, 10 mm wide and 14.5 mm inside the edge, that swings round the slot in a wide bow
  const BW = 523, BD = 440, TH = 13.5, GR = 14.5, GW = 5, board = new THREE.Group(); board.name = 'cuttingBoard';      // millimetres here, front edge at z = -BD / 2
  {
    const uvAt = (x, y, z) => [x / 60, z / 60], flat = new Solid(uvAt), cut = new Solid(uvAt), O = outline(rect(-BW / 2, -BD / 2, BW / 2, BD / 2, 40)), slotO = outline(rect(-24.5, -BD / 2 + 33.5, 24.5, -BD / 2 + 60.5, 13));
    // the groove's middle line: a rounded rectangle whose front side has the bow in it (distances from the front edge, both halves alike)
    const bow = [[0, 78], [12, 77.4], [24, 74], [38, 64], [52, 49], [66, 36], [80, 25.5], [97, 17.2], [114, GR]], r = 40 - GR, X = BW / 2 - GR, Z = BD / 2 - GR, P = [], front = [...bow.slice(1).reverse().map(([x, d]) => [-x, d]), ...bow], B = new THREE.CatmullRomCurve3([[-150, GR], ...front, [150, GR]].map(([x, d]) => new THREE.Vector3(x, 0, d - BD / 2)), false, 'centripetal');
    const arc = (cx, cz, a0) => { for (let i = 0; i <= 8; i++) { const a = a0 + i / 8 * Math.PI / 2; P.push([cx + Math.cos(a) * r, cz + Math.sin(a) * r]); } };
    for (const p of B.getSpacedPoints(64)) P.push([p.x, p.z]); arc(X - r, -Z + r, -Math.PI / 2); arc(X - r, Z - r, 0); arc(-X + r, Z - r, Math.PI / 2); arc(-X + r, -Z + r, Math.PI);
    const L = P.map((p, i) => { const a = P[(i + P.length - 1) % P.length], b = P[(i + 1) % P.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0], p[1], (b[1] - a[1]) / l, -(b[0] - a[0]) / l]; }), side = (k) => L.map(([x, z, u, v]) => [x + u * k, z + v * k, u, v]);
    flat.face(O, [side(GW), slotO], 1.8, TH).face(side(-GW), [], 0, TH); flat.face(O, [slotO], 1.4, 0, -1);
    // Solid.face() insets the holes too: the rim's face ends 1.8 mm outside the groove and the slot, where their rounded edges begin
    cut.wall(O, [[1.4, 0, 0.6, -0.8], [0.4, 0.7, 0.9, -0.44], ...rolled(1.6, TH, 1.8)], false); cut.wall(slotO, [[1.4, 0, 0.6, -0.8], [0.3, 1.0, 1, 0], ...rolled(2, TH, 1.8)], true);
    // under it a narrower black layer, 4 mm: the dark band all round it (3096), and the floor one looks at through the slot
    cut.wall(outline(rect(-BW / 2 + 3, -BD / 2 + 3, BW / 2 - 3, BD / 2 - 3, 37)), [[0, -3.6, 1, 0], [0, 0.2, 1, 0]], false); cut.face(slotO, [], -2, 0.6);
    const G = []; for (let i = 0; i <= 12; i++) { const t = -1 + i / 6, lip = i === 0 ? 1.8 : 0, y = TH - 2.9 * Math.cos(t * Math.PI / 2) ** 0.8; G.push([t * GW + 0, y]); } G.push([GW + 0.9, TH + 0], [GW + 1.8, TH]);      // cross-section from the field to the rim
    G[0] = [-GW, TH]; const nor = G.map((g, i) => { const a = G[Math.max(0, i - 1)], b = G[Math.min(G.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }); nor[0] = nor[G.length - 1] = [0, 1];
    L.forEach((p, i) => { const q = L[(i + 1) % L.length]; for (let k = 0; k + 1 < G.length; k++) { const at = (c, [o, y]) => [c[0] + c[2] * o, y, c[1] + c[3] * o], n = (c, [h, v]) => [c[2] * h, v, c[3] * h], A = at(p, G[k]), E = at(q, G[k]), C = at(q, G[k + 1]), D = at(p, G[k + 1]), a = n(p, nor[k]), e = n(q, nor[k]), c = n(q, nor[k + 1]), d = n(p, nor[k + 1]); cut.tri(A, E, C, a, e, c); cut.tri(A, C, D, a, c, d); } });
    // the pores: a fine irregular grain with pits in it, 0.8 mm across, and the same grain a little lighter on its tips, where it is rubbed
    const n = 512, f = grain(n, 1, 3), m = grain(n, 2, 11), w = grain(n, 7, 29), hgt = f.map((v, i) => { const h = v * 0.55 + m[i] * 0.75; return h - 0.9 * Math.max(0, -h - 0.18) + w[i] * 0.10; }), nm = normalTexture(hgt, n, 1.5, true), cv = document.createElement('canvas'); cv.width = cv.height = n; const g2 = cv.getContext('2d'), im = g2.createImageData(n, n);
    for (let i = 0; i < n * n; i++) { const k = ((n - 1 - ((i / n) | 0)) * n + i % n) * 4, v = Math.max(0, Math.min(255, 168 + hgt[i] * 88 + w[i] * 10)); im.data[k] = im.data[k + 1] = im.data[k + 2] = v; im.data[k + 3] = 255; } g2.putImageData(im, 0, 0);
    const map = new THREE.CanvasTexture(cv); map.colorSpace = THREE.SRGBColorSpace; map.wrapS = map.wrapT = THREE.RepeatWrapping; map.anisotropy = 8;
    const porous = new THREE.MeshStandardMaterial({ name: 'boardPorous', color: 0x3b3a3b, map, normalMap: nm, normalScale: new THREE.Vector2(0.75, 0.75), roughness: 0.62 }), milled = new THREE.MeshStandardMaterial({ name: 'boardMilled', color: 0x131314, roughness: 0.22 });
    for (const [q, mt, name] of [[flat, porous, 'boardFaces'], [cut, milled, 'boardEdges']]) { const o = new THREE.Mesh(q.geometry().scale(0.001, 0.001, 0.001), mt); o.name = name; o.castShadow = o.receiveShadow = true; board.add(o); }
  }
  const boardG = new THREE.Group();
  boardG.add(board);
  root.add(boardG);
  const homeB = new THREE.Vector3(0.487, K.CT + RIM + 0.0006, 0.805), awayB = new THREE.Vector3(0.930, K.CT + RIM + 0.0006, 0.79);      // just short of the wooden box under the radio, its near edge on the sink's rim
  const cover = new Actuator({
    duration: 1.1, ease: ease.inOutCubic, value: 0,
    apply: (t) => {
      boardG.position.lerpVectors(homeB, awayB, t);
      boardG.position.y += Math.sin(t * Math.PI) * 0.09;
      boardG.rotation.y = t * 0.02;
    },
    onArrive: () => playSfx('thunk', boardG, { zone: 'camper', volume: 0.4 }),
  });
  registerInteractable(board.children, {
    id: 'kitchen.sinkCover', label: 'Sink cutting-board cover', group: G,
    action: () => cover.toggle(),
    state: () => (cover.target > 0.5 ? 'Off (on counter)' : 'Covering sink'),
    verb: () => (cover.target > 0.5 ? 'Put back over sink' : 'Lift off'),
  });

  // ---------------------------------------------------------------- faucet (pull-down gooseneck)
  const chrome = mat('chromeIndoor');
  const fx = cx, fz = z1 + 0.046, fy = K.CT + RIM;
  const faucet = new THREE.Group(); faucet.position.set(fx, fy, fz); root.add(faucet);
  // long rounded deck plate on the ledge, tapered body, one round arch, pull-down head with a dark joint (3096, 3097, 6178)
  const plateG = new THREE.ExtrudeGeometry(roundedRectShape(0.252, 0.052, 0.026), { depth: 0.003, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0025, bevelSegments: 4, curveSegments: 14 });
  plateG.rotateX(-Math.PI / 2); plateG.translate(0, 0.0002, 0);
  const esc = new THREE.Mesh(plateG, chrome); esc.castShadow = esc.receiveShadow = true; faucet.add(esc);
  // foot, cone, and at 12 cm the fine seam above which the neck turns (3097)
  const bodyR = [[0.0290, 0.005], [0.0286, 0.010], [0.0274, 0.018], [0.0250, 0.040], [0.0218, 0.072], [0.0180, 0.102], [0.0161, 0.1185], [0.0156, 0.1212], [0.0149, 0.1218], [0.0149, 0.1226], [0.0155, 0.1232], [0.0149, 0.140], [0.0141, 0.170], [0.0133, 0.200]];
  const body = new THREE.Mesh(new THREE.LatheGeometry(bodyR.map(([r, h]) => new THREE.Vector2(r, h)), 40), chrome); body.castShadow = true; faucet.add(body);
  const R = 0.105, yArc = 0.290, tip = yArc - 0.018;
  const neck = new THREE.CurvePath(); neck.add(new THREE.LineCurve3(new THREE.Vector3(0, 0.195, 0), new THREE.Vector3(0, yArc, 0)));
  const arcPts = Array.from({ length: 25 }, (_, i) => { const a = i / 24 * Math.PI; return new THREE.Vector3(0, yArc + Math.sin(a) * R, -R + Math.cos(a) * R); });
  neck.add(new THREE.CatmullRomCurve3(arcPts)); neck.add(new THREE.LineCurve3(arcPts[24], new THREE.Vector3(0, tip, -2 * R)));
  const neckMesh = new THREE.Mesh(new THREE.TubeGeometry(neck, 72, 0.0130, 20, false), chrome);
  neckMesh.castShadow = true; faucet.add(neckMesh);
  const joint = new THREE.Mesh(new THREE.CylinderGeometry(0.0133, 0.0133, 0.0015, 28), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 }));
  joint.position.set(0, tip - 0.0005, -2 * R); faucet.add(joint);
  const HEAD = 0.125, headY = tip - 0.002 - HEAD / 2;
  // on its side toward the neck the key that changes the jet: a chrome wedge 11 mm wide, 8 mm proud at its upper end (2817, 3097)
  const barrel = new THREE.LatheGeometry([[0, HEAD / 2], [0.0138, HEAD / 2], [0.0146, HEAD / 2 - 0.004], [0.0158, -HEAD / 2 + 0.030], [0.0162, -HEAD / 2 + 0.004], [0.0152, -HEAD / 2], [0, -HEAD / 2]].map(([r, h]) => new THREE.Vector2(r, h)).reverse(), 32);
  const wedge = new THREE.Shape([[0.0110, 0.0365], [0.0220, 0.0355], [0.0232, 0.0335], [0.0160, -0.0170], [0.0110, -0.0175]].map((q) => new THREE.Vector2(...q))), key = new THREE.ExtrudeGeometry(wedge, { depth: 0.0090, bevelEnabled: true, bevelThickness: 0.0010, bevelSize: 0.0010, bevelOffset: -0.0010, bevelSegments: 2 }).translate(0, 0, -0.0045).rotateY(-Math.PI / 2);
  const head = new THREE.Mesh(mergeAt([[barrel], [key]]), chrome);
  head.castShadow = true; head.position.set(0, headY, -2 * R); faucet.add(head);
  const headFace = new THREE.Mesh(new THREE.CircleGeometry(0.0135, 24), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6 }));
  headFace.rotation.x = Math.PI / 2; headFace.position.set(0, headY - HEAD / 2 - 0.0006, -2 * R); faucet.add(headFace);
  // side valve (viewer's right = world -x): a thick barrel that flows out of the cone in a fillet, a thin gold ring, the turning cap, and under the cap a slim flat lever
  // that hangs down and a little forward (3097)
  const VY = 0.073, BR = 0.0170, hubG = (() => {
    const N = 32, M = 6, ix = [], pos = [], rb = 0.0217, on = (z) => -Math.sqrt(Math.max(0.000004, rb * rb - z * z));
    for (let j = 0; j <= M; j++) for (let i = 0; i <= N; i++) { const t = i / N * Math.PI * 2, s2 = Math.sin(t), c2 = Math.cos(t), f = 0.0018 + 0.0070 * s2 * s2, x1 = on(BR * c2), x2 = on(Math.min(rb * 0.985, Math.abs((BR + f) * c2))), k = j / M, a2 = (1 - k) * (1 - k), b2 = 2 * k * (1 - k), d2 = k * k, r = a2 * BR + b2 * BR + d2 * (BR + f); pos.push(a2 * (x1 - f - 0.004) + b2 * x1 + d2 * (x2 + 0.0006), r * s2, r * c2); }
    for (let j = 0; j < M; j++) for (let i = 0; i < N; i++) { const p = j * (N + 1) + i, q = p + N + 1; ix.push(p, q, p + 1, p + 1, q, q + 1); }
    const fil = new THREE.BufferGeometry(); fil.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); fil.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3 * 2), 2)); fil.setIndex(ix); fil.computeVertexNormals();
    return mergeAt([[fil], [new THREE.LatheGeometry([[0.0148, 0.0562], [0.0163, 0.0560], [0.0170, 0.0550], [0.0170, 0.0150]].reverse().map((q) => new THREE.Vector2(...q)), 32).rotateZ(Math.PI / 2)]]); })();
  const leverHub = new THREE.Mesh(hubG, chrome); leverHub.position.y = VY; faucet.add(leverHub);
  const gold = new THREE.Mesh(new THREE.CylinderGeometry(0.0160, 0.0160, 0.0022, 32, 1, true).rotateZ(Math.PI / 2), mat('brass')); gold.position.set(-0.0570, VY, 0); faucet.add(gold);
  const leverPivot = new THREE.Group(); leverPivot.position.set(-0.0580, VY, 0); faucet.add(leverPivot);
  const blade = new THREE.ExtrudeGeometry(roundedRectShape(0.0100, 0.0480, 0.0040, { cy: -0.0360 }), { depth: 0.0030, bevelEnabled: true, bevelThickness: 0.0014, bevelSize: 0.0012, bevelSegments: 3, curveSegments: 8 });
  const levG = mergeAt([[new THREE.LatheGeometry([[0.0148, 0], [0.0163, 0.0002], [0.0170, 0.0012], [0.0170, 0.0275], [0.0162, 0.0292], [0.0140, 0.0300], [0, 0.0303]].map((q) => new THREE.Vector2(...q)), 32).rotateZ(Math.PI / 2)], [blade.rotateY(-Math.PI / 2), [-0.0195, 0, 0], [0.50, 0, 0.06]]]);
  const lever = new THREE.Mesh(levG, chrome); lever.castShadow = true; leverPivot.add(lever);

  // water stream
  const streamTex = (() => {
    const c = document.createElement('canvas'); c.width = 32; c.height = 128;
    const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 32, 128);
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(120,150,170,${Math.random() * 0.5})`; g.fillRect(Math.random() * 32, Math.random() * 128, 2 + Math.random() * 5, 2 + Math.random() * 14); }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  })();
  const streamMat = new THREE.MeshPhysicalMaterial({ color: 0xdfeef5, map: streamTex, roughness: 0.05, transparent: true, opacity: 0.55, depthWrite: false, envMapIntensity: 2, emissive: 0x223038, emissiveIntensity: 0.3 });
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0075, 1, 12, 1, true), streamMat);
  stream.userData.noPick = true; stream.visible = false; stream.scale.y = 0.01; stream.position.set(cx, K.CT + 0.1, cz);
  root.add(stream);
  const splashGeo = new THREE.SphereGeometry(0.004, 6, 4);
  const splash = new THREE.InstancedMesh(splashGeo, new THREE.MeshPhysicalMaterial({ color: 0xe6f2f8, roughness: 0.05, transparent: true, opacity: 0.6, depthWrite: false }), 24);
  splash.userData.noPick = true; splash.userData.qaIgnore = true; splash.frustumCulled = false; root.add(splash);
  { const z0 = new THREE.Matrix4().compose(new THREE.Vector3(cx, K.CT - 0.1, cz), new THREE.Quaternion(), new THREE.Vector3(0, 0, 0)); for (let i = 0; i < 24; i++) splash.setMatrixAt(i, z0); splash.instanceMatrix.needsUpdate = true; splash.computeBoundingBox?.(); splash.computeBoundingSphere?.(); }
  const drops = Array.from({ length: 24 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), life: 0 }));
  const pool = new THREE.Mesh(new THREE.CircleGeometry(0.09, 28), new THREE.MeshPhysicalMaterial({ color: 0xcfe2ec, roughness: 0.02, transparent: true, opacity: 0.0, depthWrite: false }));
  pool.rotation.x = -Math.PI / 2; pool.position.set(cx, B.drainY + 0.0042, dz); pool.userData.noPick = true; pool.visible = false; root.add(pool);
  const steamMat = new THREE.SpriteMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const steam = Array.from({ length: 10 }, () => { const s = new THREE.Sprite(steamMat.clone()); s.scale.setScalar(0.06); s.position.set(cx, K.CT, cz); s.userData.noPick = true; root.add(s); return { s, life: Math.random() }; });

  const water = noiseLoop({ type: 'pink', filters: [{ type: 'bandpass', frequency: 1700, Q: 0.6 }, { type: 'highshelf', frequency: 4000, gain: 4 }], gain: 0.55, object: pool, zone: 'camper', refDistance: 0.6 });
  const st = { on: false, hot: 0.5, flow: new Smoother(0, 9), warned: false };
  ctx.faucet = st;
  const setFaucet = (on, hot = st.hot) => {
    st.on = on; st.hot = hot; st.warned = false;
    playSfx('click', faucet, { zone: 'camper', volume: 0.4 });
    if (!on) stopWater('kitchen.faucet');
  };
  registerInteractable([lever, leverHub, body, neckMesh, head, joint, headFace, esc], {
    id: 'kitchen.faucet', label: 'Kitchen faucet', group: G,
    action: () => setFaucet(!st.on),
    state: () => (!st.on ? 'Off' : st.flow.value < 0.05 ? 'On — no water' : `Running ${Math.round(waterTempF(st.hot))}°F`),
    verb: () => (st.on ? 'Turn off' : 'Turn on'),
    extra: [{ label: 'Hot', action: () => setFaucet(true, 1) }, { label: 'Warm', action: () => setFaucet(true, 0.5) }, { label: 'Cold', action: () => setFaucet(true, 0) }],
  });

  const outlet = new THREE.Vector3();
  let wasWet = false;
  app.onUpdate((dt, t) => {
    let avail = 0;
    if (st.on) {
      avail = requestWater('kitchen.faucet', 1.8, { hotFrac: st.hot, drain: 'grey' });
      if (!avail && !st.warned) { st.warned = true; flash(sys.fresh <= 0.05 ? 'Fresh tank is empty' : 'No water pressure — turn on the water pump (monitor panel by the door)'); }
    }
    st.flow.target = avail; st.flow.tick(dt);
    const f = st.flow.value;
    // lever pose: lifted when on, rotated toward hot (back) / cold (front)
    leverPivot.rotation.z = near(leverPivot.rotation.z, st.on ? -0.26 : 0, dt * 10);
    leverPivot.rotation.x = near(leverPivot.rotation.x, (st.hot - 0.5) * 0.9, dt * 10);
    // stream geometry
    head.getWorldPosition(outlet); outlet.y -= HEAD / 2;
    const coverOn = cover.value < 0.5;
    const bottomY = coverOn ? K.CT + 0.021 : B.drainY + 0.003;
    stream.visible = f > 0.02;
    if (stream.visible) {
      const len = outlet.y - bottomY;
      stream.scale.set(0.4 + f * 0.6, len, 0.4 + f * 0.6);
      stream.position.set(outlet.x, bottomY + len / 2, outlet.z);
      streamTex.offset.y = (t * 3.2) % 1;
      streamMat.opacity = 0.25 + f * 0.35;
    }
    // splashes; with the tap shut and the last drop gone nothing is written any more, so that the picture may rest (still.js)
    const wet = f > 0.2 || drops.some((d) => d.life > 0), spray = wet || wasWet; wasWet = wet;
    if (spray) for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      d.life -= dt;
      if (d.life <= 0 && f > 0.2) { d.life = 0.2 + Math.random() * 0.25; d.p.set(outlet.x, bottomY + 0.004, outlet.z); const a = Math.random() * 6.28, s = 0.2 + Math.random() * 0.35; d.v.set(Math.cos(a) * s, 0.5 + Math.random() * 0.6, Math.sin(a) * s); }
      if (d.life > 0) { d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y < bottomY) d.life = 0; }
      const m = new THREE.Matrix4().makeTranslation(d.p.x, d.p.y, d.p.z);
      if (d.life <= 0) m.makeScale(0, 0, 0);
      splash.setMatrixAt(i, m);
    }
    if (spray) splash.instanceMatrix.needsUpdate = true;
    pool.material.opacity = coverOn ? 0 : THREE.MathUtils.clamp(pool.material.opacity + (f > 0.2 ? dt * 0.3 : -dt * 0.15), 0, 0.5);   // never below 0: negative opacity paints black
    pool.visible = pool.material.opacity > 0.004;
    // steam when hot
    const temp = waterTempF(st.hot);
    const steamy = f > 0.2 && temp > 104;
    for (const s of steam) {
      if (!steamy && !s.s.material.opacity) continue;      // nothing to be seen: it stands still (still.js)
      s.life += dt * 0.6;
      if (s.life > 1) { s.life = 0; s.s.position.set(outlet.x + (Math.random() - 0.5) * 0.06, bottomY + 0.02, outlet.z + (Math.random() - 0.5) * 0.06); }
      s.s.position.y += dt * 0.12;
      s.s.scale.setScalar(0.05 + s.life * 0.12);
      s.s.material.opacity = steamy ? Math.sin(s.life * Math.PI) * Math.min(0.35, (temp - 104) / 60) : 0;
    }
    water.setLevel(f);
  });

  buildWaterHeaterPanel(ctx);
  return { faucet: st, cover };
}

// ---------------------------------------------------------------- Suburban water-heater switch
function buildWaterHeaterPanel(ctx) {
  const { app, root } = ctx;
  const G = 'Water';
  const [sx0, sx1] = KITCHEN.stileX;
  const g = new THREE.Group();
  g.rotation.y = Math.PI;
  const OUT = 0.0070; g.position.set((sx0 + sx1) / 2, 2.2540, K.KB - OUT);      // its top is level with the front beside it, the sticker sits between it and the door (3096, 2338)
  root.add(g);
  // plate 85 x 70 mm with a wide bevel, three raised bezels in one row, a round socket-head screw in each corner (3096)
  const face = new THREE.ExtrudeGeometry(roundedRectShape(0.0740, 0.0595, 0.0020), { depth: 0.0036, bevelEnabled: true, bevelThickness: 0.0036, bevelSize: 0.0055, bevelSegments: 1, curveSegments: 4 }).translate(0, 0, -0.0072), rim = (x) => [new THREE.ExtrudeGeometry(roundedRectShape(0.0144, 0.0236, 0.0006), { depth: 0.0010, bevelEnabled: true, bevelThickness: 0.0030, bevelSize: 0.0020, bevelSegments: 1, curveSegments: 2 }).scale(1, 1.14, 1).translate(0, 0, -0.0010), [x, -0.0012, 0]], at4 = [[-0.0255, 0.0245], [0.0255, 0.0245], [-0.0255, -0.0282], [0.0255, -0.0282]];
  const blacks = new THREE.Mesh(mergeAt([[face], rim(-0.0270), rim(0), rim(0.0270), ...at4.map(([x, y]) => [new THREE.CylinderGeometry(0.0017, 0.0017, 0.0006, 6).rotateX(Math.PI / 2), [x, y, 0.0024]])]), lmat('black')); blacks.castShadow = blacks.receiveShadow = true; g.add(blacks);
  g.add(new THREE.Mesh(mergeAt(at4.map(([x, y]) => [new THREE.LatheGeometry([[0.0043, 0], [0.0040, 0.0012], [0.0030, 0.0021], [0, 0.0025]].map((q) => new THREE.Vector2(...q)), 20).rotateX(Math.PI / 2), [x, y, 0]])), mat('stainlessDark')));
  { // all the print in one picture, 10 dots to the millimetre: names over and under the switches, the maker's S in its box, WATER HEATER, a silver line
    const c = document.createElement('canvas'); c.width = 740; c.height = 595; const q = c.getContext('2d'), T = (t, x, y, px, k = 1) => { q.save(); q.translate(370 + x * 10, 297 - y * 10); q.scale(k, 1); q.font = `600 ${px}px Arial, Helvetica, sans-serif`; q.fillText(t, 0, 0); q.restore(); }; q.fillStyle = '#d6d7d8'; q.textAlign = 'center'; q.textBaseline = 'middle';
    T('GAS', -27, 16.9, 36); T('ELECTRIC', 27, 16.9, 36, 0.96); T('ON', -27, -19.2, 34); T('RESET', 0, -19.2, 33); T('ON', 27, -19.2, 34); T('WATER HEATER', 8.2, -23.9, 34, 1.10);
    q.fillRect(158, 508, 126, 62); q.strokeStyle = '#0d0d0e'; q.lineWidth = 11; q.lineJoin = 'round'; q.beginPath(); q.moveTo(268, 522); q.lineTo(196, 522); q.quadraticCurveTo(180, 522, 184, 538); q.lineTo(258, 541); q.quadraticCurveTo(262, 557, 246, 557); q.lineTo(172, 557); q.stroke(); q.strokeStyle = '#b9bcbe'; q.lineWidth = 6; q.beginPath(); q.moveTo(30, 297 + 294); q.lineTo(710, 297 + 294); q.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.0740, 0.0595), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.position.z = 0.0002; m.userData.noPick = true; g.add(m); }
  const gas = rocker({ w: 0.0105, h: 0.0190, bezel: false }); gas.group.position.set(-0.0270, -0.0012, 0.0020); g.add(gas.group);
  const el = rocker({ w: 0.0105, h: 0.0190, bezel: false }); el.group.position.set(0.0270, -0.0012, 0.0020); g.add(el.group);
  const reset = new THREE.Mesh(boxGeo(0.0106, 0.0200, 0.0060, { r: 0.0020 }), new THREE.MeshStandardMaterial({ color: 0x7d2230, emissive: 0xff2010, emissiveIntensity: 0, roughness: 0.35 }));
  reset.position.set(0, -0.0012, 0.0038); g.add(reset);
  // white sticker right under the plate, on the panel: three lines, all in red
  const c = document.createElement('canvas'); c.width = 480; c.height = 220;
  const x2 = c.getContext('2d'); x2.fillStyle = '#f4f2ee'; x2.fillRect(0, 0, 480, 220);
  x2.fillStyle = '#c81f36'; x2.textAlign = 'center'; x2.font = '900 80px Arial, Helvetica, sans-serif'; x2.fillText('WARNING', 240, 84, 344); x2.font = '700 64px Arial, Helvetica, sans-serif'; x2.fillText('TURN HOT WATER', 240, 146, 350); x2.fillText('OFF BEFORE DRIVING', 240, 202, 404);
  const st = new THREE.CanvasTexture(c); st.colorSpace = THREE.SRGBColorSpace; st.anisotropy = 8;
  const sg = new THREE.ShapeGeometry(roundedRectShape(0.0480, 0.0220, 0.0022), 4), su = sg.attributes.uv, sp = sg.attributes.position; for (let i = 0; i < su.count; i++) su.setXY(i, sp.getX(i) / 0.0480 + 0.5, sp.getY(i) / 0.0220 + 0.5);
  const sticker = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ map: st, roughness: 0.5 }));
  sticker.position.set(0.0040, -0.0484, 0.0006 - OUT); sticker.userData.noPick = true; g.add(sticker);

  const w = { gasSw: false, elecSw: false, lockout: false, noGasTime: 0 };
  ctx.waterHeaterPanel = w;
  const apply = () => {
    sys.waterHeater.gas = w.gasSw && !w.lockout;
    sys.waterHeater.electric = w.elecSw;
    gas.set(w.gasSw); el.set(w.elecSw);
    reset.material.emissiveIntensity = w.lockout ? 3 : 0;
  };
  registerInteractable(gas.group, {
    id: 'water.heater.gas', label: 'Water heater — GAS', group: G,
    action: () => { w.gasSw = !w.gasSw; w.noGasTime = 0; playSfx('switch', g, { zone: 'camper' }); apply(); },
    state: () => (!w.gasSw ? 'Off' : w.lockout ? 'LOCKOUT (press reset)' : sys.waterHeater.burning ? `Burning · ${Math.round(sys.waterHeater.tempF)}°F` : `On · ${Math.round(sys.waterHeater.tempF)}°F`),
    verb: () => (w.gasSw ? 'Turn off' : 'Turn on'),
  });
  registerInteractable(el.group, {
    id: 'water.heater.electric', label: 'Water heater — ELECTRIC', group: G,
    action: () => { w.elecSw = !w.elecSw; playSfx('switch', g, { zone: 'camper' }); apply(); },
    state: () => (!w.elecSw ? 'Off' : has120V() ? `On · ${Math.round(sys.waterHeater.tempF)}°F` : 'On — no 120V (shore/generator)'),
    verb: () => (w.elecSw ? 'Turn off' : 'Turn on'),
  });
  registerInteractable(reset, {
    id: 'water.heater.reset', label: 'Water heater — RESET', group: G,
    action: () => { playSfx('click', g, { zone: 'camper' }); w.lockout = false; w.noGasTime = 0; apply(); },
    state: () => (w.lockout ? 'Red — locked out' : 'OK'), verb: () => 'Press reset',
  });
  app.onUpdate((dt) => {
    // DSI ignition: 3 tries over ~6 s with no propane / no 12V → lockout
    if (w.gasSw && !w.lockout && (!hasPropane() || !has12V())) { w.noGasTime += dt; if (w.noGasTime > 6) { w.lockout = true; apply(); } }
    else w.noGasTime = 0;
  });
  apply();
}
