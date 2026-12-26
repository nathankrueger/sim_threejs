// Drop-in stainless sink (3097) with its black cutting-board cover, and what the tap (faucet.js) does: on and off, hot, warm and cold, the stream of water, splashes and steam.
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Actuator, ease, Smoother } from '../../../core/anim.js';
import { registerInteractable, flash } from '../../../core/interact.js';
import { playSfx, noiseLoop } from '../../../core/audio.js';
import { sys, requestWater, stopWater, waterTempF } from '../../../core/systems.js';
import { K, lmat } from '../kit.js';
import { KITCHEN } from './plan.js';
import { buildFaucet } from './faucet.js';
import { buildWaterHeaterPanel } from './heater-panel.js';
import { bowlGeometry, strainer } from './bowl.js';
import { outline, Solid, rolled, rect, normalTexture, grain } from './outline.js';

/** the maker's name and a mark of approval, etched into the bowl's back wall under its edge (3097) */
function makersMark(root, at) {
  const c = document.createElement('canvas'); c.width = 256; c.height = 160; const g = c.getContext('2d'); g.fillStyle = g.strokeStyle = '#2a2723'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.save(); g.translate(128, 40); g.scale(1.28, 1); g.font = '900 60px Arial Black, Arial, sans-serif'; g.fillText('ONEX', 0, 0, 190); g.restore(); g.lineWidth = 7; g.beginPath(); g.arc(112, 112, 27, 0.6, 5.7); g.stroke(); g.font = '700 28px Arial, sans-serif'; g.fillText('SA', 114, 113); g.font = '700 18px Arial, sans-serif'; g.fillText('C', 72, 128); g.fillText('US', 156, 134);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(0.0260, 0.0163), new THREE.MeshStandardMaterial({ name: 'sinkMark', map: t, transparent: true, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.name = 'sinkMark'; m.userData.noPick = true;
  m.position.copy(at); m.lookAt(at.x, at.y + 0.286, at.z - 1); m.visible = false; root.add(m); return m;      // the wall leans back by 16 degrees. Shown while the board is off
}

export function buildSink(ctx) {
  const { app, root } = ctx;
  const G = 'Kitchen';
  const [x0, x1] = KITCHEN.sinkX, [z0, z1] = KITCHEN.sinkZ;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const steel = mat('stainless');
  const BOWL = 0.123;                // 5 inches deep: only so do its side walls lean alike and is the strainer's flange 114 mm wide (3097)
  const RIM = 0.0035;                // rim top above the counter

  // ---------------------------------------------------------------- bowl (photo 3097)
  const sinkSteel = steel.clone(); sinkSteel.side = THREE.DoubleSide; sinkSteel.roughness = 0.50; sinkSteel.anisotropy = 0;   // smooth highlights: anisotropy follows the triangles on curved walls
  sinkSteel.metalness = 0.90; sinkSteel.color.setRGB(0.68, 0.665, 0.635); sinkSteel.name = 'sinkSteel';
  const LEDGE = 0.0910, LIP = 0.0250;  // tap's ledge behind the bowl; rim on the other three sides: 521 x 528 mm in all
  { // the rim: flat, its outer edge falling to the counter in a polished slope 7 mm wide (3097)
    const S = new Solid((x, y, z) => [x / 0.45, z / 0.45]), slope = [[0, 0, 0.75, 0.66], [0.0012, 0.0012, 0.62, 0.78], [0.0040, 0.0026, 0.36, 0.93], [0.0062, 0.0033, 0.14, 0.99], [0.0080, RIM, 0, 1]], edge = outline(rect(x0 - LIP, z0 - LIP, x1 + LIP, z1 + LEDGE, 0.036), Math.PI / 20), under = outline(rect(x0 - 0.0055, z0 - 0.0055, x1 + 0.0055, z1 + 0.0055, 0.058));
    S.wall(edge, slope, false).face(edge.map(([x, z, a, b]) => [x - a * 0.0080, z - b * 0.0080, a, b]), [under], 0, RIM); const m = new THREE.Mesh(S.geometry().translate(0, K.CT, 0), sinkSteel); m.name = 'sinkRim'; m.receiveShadow = true; root.add(m); }
  const [dx, dz] = KITCHEN.drain, B = bowlGeometry({ x0: x0 + 0.0014, x1: x1 - 0.0014, z0: z0 + 0.0014, z1: z1 - 0.0014, yTop: K.CT + RIM - 0.0004, depth: BOWL, drain: [dx, dz], cove: 0.030, slope: 0.024 });
  for (const k of ['walls', 'floor']) { const m = new THREE.Mesh(B[k], sinkSteel); m.name = 'sink.' + k; m.castShadow = m.receiveShadow = true; root.add(m); }
  const pipeDark = lmat('blackMatte').clone(); pipeDark.side = THREE.DoubleSide; pipeDark.name = 'sinkPipe';
  const cupSteel = mat('satinNickel').clone(); cupSteel.side = THREE.DoubleSide; cupSteel.name = 'strainerSteel';
  const basket = strainer({ steel: cupSteel, dark: pipeDark, y: B.drainY }); basket.position.x = dx; basket.position.z = dz; root.add(basket);

  const mark = makersMark(root, new THREE.Vector3(0.4895, K.CT - 0.0165, z1 - 0.0100));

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
  // lifted off it lies across the counter between the sink's rim and the wooden box under the radio, turned by a quarter: lengthwise there is no room for it. It passes under the tap's lever before it turns
  const homeB = new THREE.Vector3(0.4970, K.CT + RIM + 0.0006, 0.793), awayB = new THREE.Vector3(0.9715, K.CT + RIM + 0.0006, 0.790);
  const cover = new Actuator({
    duration: 1.1, ease: ease.inOutCubic, value: 0,
    apply: (t) => {
      mark.visible = t > 0.02;
      boardG.position.lerpVectors(homeB, awayB, t);
      boardG.position.y += Math.sin(t * Math.PI) * 0.065;
      boardG.rotation.y = THREE.MathUtils.smoothstep(t, 0.37, 1) * Math.PI / 2;
    },
    onArrive: () => playSfx('thunk', boardG, { zone: 'camper', volume: 0.4 }),
  });
  registerInteractable(board.children, {
    id: 'kitchen.sinkCover', label: 'Sink cutting-board cover', group: G,
    action: () => cover.toggle(),
    state: () => (cover.target > 0.5 ? 'Off (on counter)' : 'Covering sink'),
    verb: () => (cover.target > 0.5 ? 'Put back over sink' : 'Lift off'),
  });

  const fx = 0.4890, fz = 1.0500, fy = K.CT + RIM;      // its foot stands behind the middle of the bowl, close before the wall (six photos, see faucet.js)
  const faucet = buildFaucet(); faucet.g.position.set(fx, fy, fz); root.add(faucet.g);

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
  pool.rotation.x = -Math.PI / 2; pool.position.set(dx, B.drainY + 0.0042, dz); pool.userData.noPick = true; pool.visible = false; root.add(pool);
  const steamMat = new THREE.SpriteMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false });
  const steam = Array.from({ length: 10 }, () => { const s = new THREE.Sprite(steamMat.clone()); s.scale.setScalar(0.06); s.position.set(cx, K.CT, cz); s.userData.noPick = true; root.add(s); return { s, life: Math.random() }; });

  const water = noiseLoop({ type: 'pink', filters: [{ type: 'bandpass', frequency: 1700, Q: 0.6 }, { type: 'highshelf', frequency: 4000, gain: 4 }], gain: 0.55, object: pool, zone: 'camper', refDistance: 0.6 });
  const st = { on: false, hot: 0.5, flow: new Smoother(0, 9), warned: false };
  ctx.faucet = st;
  const setFaucet = (on, hot = st.hot) => {
    st.on = on; st.hot = hot; st.warned = false;
    playSfx('click', faucet.g, { zone: 'camper', volume: 0.4 });
    if (!on) stopWater('kitchen.faucet');
  };
  registerInteractable(faucet.parts, {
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
    faucet.pose(st.on, st.hot, dt);
    // stream geometry
    faucet.outlet(outlet);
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
