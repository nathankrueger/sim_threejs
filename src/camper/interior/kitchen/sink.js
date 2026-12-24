// Drop-in stainless sink (3097) with black cutting-board cover, chrome pull-down
// gooseneck faucet (on/off + hot/warm/cold), visible water stream + splash +
// steam, and the Suburban water-heater switch panel (GAS ON / RESET / ELECTRIC
// ON) with its warning sticker (photos 2338, 6178).
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { Actuator, ease, Smoother } from '../../../core/anim.js';
import { registerInteractable, flash } from '../../../core/interact.js';
import { playSfx, noiseLoop } from '../../../core/audio.js';
import { sys, requestWater, stopWater, waterTempF, hasPropane, has12V, has120V } from '../../../core/systems.js';
import { K, lmat, meshBox, boxGeo, plate, rocker } from '../kit.js';
import { roundedRectShape } from '../../../core/geom.js';
import { worldUV } from '../soft.js';
import { KITCHEN } from './cabinets.js';
import { bowlGeometry, ring, strainer } from './bowl.js';

function rrPath(x0, x1, z0, z1, r, path = false) {
  // rounded rect in the (x, -z) plane for horizontal extrusion
  const s = path ? new THREE.Path() : new THREE.Shape();
  s.moveTo(x0 + r, -z0); s.lineTo(x1 - r, -z0); s.quadraticCurveTo(x1, -z0, x1, -z0 - r);
  s.lineTo(x1, -z1 + r); s.quadraticCurveTo(x1, -z1, x1 - r, -z1); s.lineTo(x0 + r, -z1);
  s.quadraticCurveTo(x0, -z1, x0, -z1 + r); s.lineTo(x0, -z0 - r); s.quadraticCurveTo(x0, -z0, x0 + r, -z0);
  return s;
}
function horiz(shape, depth, topY) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 8 });
  g.rotateX(-Math.PI / 2);
  g.translate(0, topY - depth, 0);
  g.computeVertexNormals();
  return g;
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
  const sinkSteel = steel.clone(); sinkSteel.side = THREE.DoubleSide; sinkSteel.roughness = 0.55; sinkSteel.anisotropy = 0;   // smooth highlights: anisotropy follows the triangles on curved walls
  sinkSteel.metalness = 0.92; sinkSteel.color.setRGB(0.52, 0.52, 0.51); sinkSteel.name = 'sinkSteel';
  const LEDGE = 0.085, LIP = 0.025;  // faucet ledge behind the bowl; rim on the other three sides
  const rim = rrPath(x0 - LIP + 0.0015, x1 + LIP - 0.0015, z0 - LIP + 0.0015, z1 + LEDGE - 0.0015, 0.036);
  rim.holes.push(new THREE.Path(ring(cx, cz, (x1 - x0) / 2, (z1 - z0) / 2, 0.055).slice(0, -1).map(([x, z]) => new THREE.Vector2(x, -z)).reverse()));   // same outline as the bowl
  const rimG = new THREE.ExtrudeGeometry(rim, { depth: RIM - 0.0015, bevelEnabled: true, bevelThickness: 0.0015, bevelSize: 0.0015, bevelOffset: 0, bevelSegments: 3, curveSegments: 10 });
  rimG.rotateX(-Math.PI / 2); rimG.translate(0, K.CT, 0); worldUV(rimG, 0.45);
  const rimMesh = new THREE.Mesh(rimG, sinkSteel); rimMesh.name = 'sinkRim';
  rimMesh.receiveShadow = true;
  root.add(rimMesh);
  const dz = cz + 0.015, B = bowlGeometry({ x0: x0 + 0.0014, x1: x1 - 0.0014, z0: z0 + 0.0014, z1: z1 - 0.0014, yTop: K.CT + RIM - 0.0004, depth: BOWL, drain: [cx, dz] });
  for (const k of ['walls', 'floor']) { const m = new THREE.Mesh(B[k], sinkSteel); m.name = 'sink.' + k; m.castShadow = m.receiveShadow = true; root.add(m); }
  const pipeDark = lmat('blackMatte').clone(); pipeDark.side = THREE.DoubleSide; pipeDark.name = 'sinkPipe';
  const cupSteel = mat('satinNickel').clone(); cupSteel.side = THREE.DoubleSide; cupSteel.name = 'strainerSteel';
  const basket = strainer({ steel: cupSteel, dark: pipeDark, y: B.drainY }); basket.position.x = cx; basket.position.z = dz; root.add(basket);

  // ---------------------------------------------------------------- cutting-board cover
  // black composite board: chamfered edge, a raised field whose front line dips around the finger hole (3096, 3107)
  const bw = x1 - x0 + 0.044, bd = z1 - z0 + 0.044, holeY = bd / 2 - 0.032;     // shape +y = aisle side
  const finger = () => roundedRectShape(0.052, 0.022, 0.011, { path: true, cx: 0, cy: holeY });
  const coverShape = roundedRectShape(bw - 0.006, bd - 0.006, 0.036); coverShape.holes.push(finger());
  const cg = new THREE.ExtrudeGeometry(coverShape, { depth: 0.009, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.003, bevelSegments: 3, curveSegments: 10 });
  cg.rotateX(-Math.PI / 2); cg.translate(0, 0.003, 0);
  const boardMat = new THREE.MeshStandardMaterial({ color: 0x1c1c1b, roughness: 0.55 });
  const board = new THREE.Mesh(cg, boardMat);
  { const f = new THREE.Shape(), X = bw / 2 - 0.013, Y = bd / 2 - 0.013, r = 0.026, d = holeY - 0.026;
    f.moveTo(-X + r, -Y); f.lineTo(X - r, -Y); f.quadraticCurveTo(X, -Y, X, -Y + r); f.lineTo(X, Y - r); f.quadraticCurveTo(X, Y, X - r, Y);
    f.lineTo(0.092, Y); f.bezierCurveTo(0.066, Y, 0.066, d, 0.040, d); f.lineTo(-0.040, d); f.bezierCurveTo(-0.066, d, -0.066, Y, -0.092, Y);
    f.lineTo(-X + r, Y); f.quadraticCurveTo(-X, Y, -X, Y - r); f.lineTo(-X, -Y + r); f.quadraticCurveTo(-X, -Y, -X + r, -Y);
    const fg = new THREE.ExtrudeGeometry(f, { depth: 0.0012, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0014, bevelSegments: 2, curveSegments: 10 });
    fg.rotateX(-Math.PI / 2); fg.translate(0, 0.0148, 0);
    const field = new THREE.Mesh(fg, boardMat); field.castShadow = field.receiveShadow = true; board.add(field); }
  board.castShadow = true; board.receiveShadow = true;
  const boardG = new THREE.Group();
  boardG.add(board);
  root.add(boardG);
  const homeB = new THREE.Vector3(cx, K.CT + RIM + 0.0006, cz), awayB = new THREE.Vector3(0.88, K.CT + 0.0006, 0.79);
  const cover = new Actuator({
    duration: 1.1, ease: ease.inOutCubic, value: 0,
    apply: (t) => {
      boardG.position.lerpVectors(homeB, awayB, t);
      boardG.position.y += Math.sin(t * Math.PI) * 0.09;
      boardG.rotation.y = t * 0.12;
    },
    onArrive: () => playSfx('thunk', boardG, { zone: 'camper', volume: 0.4 }),
  });
  registerInteractable(board, {
    id: 'kitchen.sinkCover', label: 'Sink cutting-board cover', group: G,
    action: () => cover.toggle(),
    state: () => (cover.target > 0.5 ? 'Off (on counter)' : 'Covering sink'),
    verb: () => (cover.target > 0.5 ? 'Put back over sink' : 'Lift off'),
  });

  // ---------------------------------------------------------------- faucet (pull-down gooseneck)
  const chrome = mat('chrome').clone(); chrome.name = 'faucetChrome'; chrome.color.setRGB(0.60, 0.61, 0.62);      // real chrome gives back about 60 % of what it mirrors: by day it is darker than the paper behind it (6178)
  const fx = cx, fz = z1 + 0.046, fy = K.CT + RIM;
  const faucet = new THREE.Group(); faucet.position.set(fx, fy, fz); root.add(faucet);
  // long rounded deck plate on the ledge, tapered body, one round arch, pull-down head with a dark joint (3096, 3097, 6178)
  const plateG = new THREE.ExtrudeGeometry(roundedRectShape(0.252, 0.052, 0.026), { depth: 0.003, bevelEnabled: true, bevelThickness: 0.003, bevelSize: 0.0025, bevelSegments: 4, curveSegments: 14 });
  plateG.rotateX(-Math.PI / 2); plateG.translate(0, 0.0002, 0);
  const esc = new THREE.Mesh(plateG, chrome); esc.castShadow = esc.receiveShadow = true; faucet.add(esc);
  const body = new THREE.Mesh(new THREE.LatheGeometry([[0.0275, 0.005], [0.0272, 0.010], [0.0258, 0.018], [0.0236, 0.045], [0.0212, 0.080], [0.0182, 0.115], [0.0156, 0.145], [0.0141, 0.170], [0.0133, 0.200]].map(([r, h]) => new THREE.Vector2(r, h)), 40), chrome); body.castShadow = true; faucet.add(body);
  const R = 0.105, yArc = 0.290, tip = yArc - 0.018;
  const neck = new THREE.CurvePath(); neck.add(new THREE.LineCurve3(new THREE.Vector3(0, 0.195, 0), new THREE.Vector3(0, yArc, 0)));
  const arcPts = Array.from({ length: 25 }, (_, i) => { const a = i / 24 * Math.PI; return new THREE.Vector3(0, yArc + Math.sin(a) * R, -R + Math.cos(a) * R); });
  neck.add(new THREE.CatmullRomCurve3(arcPts)); neck.add(new THREE.LineCurve3(arcPts[24], new THREE.Vector3(0, tip, -2 * R)));
  const neckMesh = new THREE.Mesh(new THREE.TubeGeometry(neck, 72, 0.0130, 20, false), chrome);
  neckMesh.castShadow = true; faucet.add(neckMesh);
  const joint = new THREE.Mesh(new THREE.CylinderGeometry(0.0134, 0.0134, 0.0025, 28), new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.6 }));
  joint.position.set(0, tip - 0.0005, -2 * R); faucet.add(joint);
  const HEAD = 0.125, headY = tip - 0.002 - HEAD / 2;
  const head = new THREE.Mesh(new THREE.LatheGeometry([[0, HEAD / 2], [0.0138, HEAD / 2], [0.0146, HEAD / 2 - 0.004], [0.0158, -HEAD / 2 + 0.030], [0.0162, -HEAD / 2 + 0.004], [0.0152, -HEAD / 2], [0, -HEAD / 2]].map(([r, h]) => new THREE.Vector2(r, h)).reverse(), 32), chrome);
  head.castShadow = true; head.position.set(0, headY, -2 * R); faucet.add(head);
  const headFace = new THREE.Mesh(new THREE.CircleGeometry(0.0135, 24), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6 }));
  headFace.rotation.x = Math.PI / 2; headFace.position.set(0, headY - HEAD / 2 - 0.0006, -2 * R); faucet.add(headFace);
  // side valve (viewer's right = world -x): a stubby barrel with a slim lever hanging off its end
  const leverHub = new THREE.Mesh(new THREE.LatheGeometry([[0, 0.066], [0.0118, 0.066], [0.0130, 0.0648], [0.0130, 0.010], [0, 0.010]].map(([r, h]) => new THREE.Vector2(r, h)).reverse(), 28), chrome);
  leverHub.rotation.z = Math.PI / 2; leverHub.position.y = 0.072; faucet.add(leverHub);
  const leverPivot = new THREE.Group(); leverPivot.position.set(-0.060, 0.072, 0); faucet.add(leverPivot);
  const levG = new THREE.ExtrudeGeometry(roundedRectShape(0.0115, 0.088, 0.0055, { cy: -0.036 }), { depth: 0.0035, bevelEnabled: true, bevelThickness: 0.0012, bevelSize: 0.0012, bevelSegments: 3, curveSegments: 10 });
  levG.rotateY(-Math.PI / 2); levG.rotateZ(-0.16);
  const lever = new THREE.Mesh(levG, chrome); lever.castShadow = true; lever.position.x = -0.0045; leverPivot.add(lever);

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
  app.onUpdate((dt, t) => {
    let avail = 0;
    if (st.on) {
      avail = requestWater('kitchen.faucet', 1.8, { hotFrac: st.hot, drain: 'grey' });
      if (!avail && !st.warned) { st.warned = true; flash(sys.fresh <= 0.05 ? 'Fresh tank is empty' : 'No water pressure — turn on the water pump (monitor panel by the door)'); }
    }
    st.flow.target = avail; st.flow.tick(dt);
    const f = st.flow.value;
    // lever pose: lifted when on, rotated toward hot (back) / cold (front)
    leverPivot.rotation.z += ((st.on ? -0.5 : 0) - leverPivot.rotation.z) * Math.min(1, dt * 10);
    leverPivot.rotation.x += (((st.hot - 0.5) * 0.9) - leverPivot.rotation.x) * Math.min(1, dt * 10);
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
    // splashes
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      d.life -= dt;
      if (d.life <= 0 && f > 0.2) { d.life = 0.2 + Math.random() * 0.25; d.p.set(outlet.x, bottomY + 0.004, outlet.z); const a = Math.random() * 6.28, s = 0.2 + Math.random() * 0.35; d.v.set(Math.cos(a) * s, 0.5 + Math.random() * 0.6, Math.sin(a) * s); }
      if (d.life > 0) { d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); if (d.p.y < bottomY) d.life = 0; }
      const m = new THREE.Matrix4().makeTranslation(d.p.x, d.p.y, d.p.z);
      if (d.life <= 0) m.makeScale(0, 0, 0);
      splash.setMatrixAt(i, m);
    }
    splash.instanceMatrix.needsUpdate = true;
    pool.material.opacity = coverOn ? 0 : THREE.MathUtils.clamp(pool.material.opacity + (f > 0.2 ? dt * 0.3 : -dt * 0.15), 0, 0.5);   // never below 0: negative opacity paints black
    pool.visible = pool.material.opacity > 0.004;
    // steam when hot
    const temp = waterTempF(st.hot);
    const steamy = f > 0.2 && temp > 104;
    for (const s of steam) {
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
  g.position.set((sx0 + sx1) / 2, K.CT - 0.115, K.KF - 0.002);
  root.add(g);
  g.add(plate(0.068, 0.09, 0.006, 0.006, lmat('black')));
  const label = (txt, x, y, size = 9, color = '#ddd') => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 32;
    const x2 = c.getContext('2d'); x2.fillStyle = color; x2.font = `bold ${size * 2}px sans-serif`; x2.textAlign = 'center'; x2.fillText(txt, 64, 22);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.0075), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    m.position.set(x, y, 0.0015); m.userData.noPick = true; g.add(m);
  };
  label('GAS', -0.021, 0.036); label('ELECTRIC', 0.021, 0.036, 8); label('ON', -0.021, -0.034); label('ON', 0.021, -0.034); label('RESET', 0, -0.022, 7);
  label('WATER HEATER', 0, -0.041, 6, '#bbb');
  const gas = rocker({ w: 0.012, h: 0.024 }); gas.group.position.set(-0.021, 0.004, 0.001); g.add(gas.group);
  const el = rocker({ w: 0.012, h: 0.024 }); el.group.position.set(0.021, 0.004, 0.001); g.add(el.group);
  const reset = new THREE.Mesh(boxGeo(0.01, 0.018, 0.008, { r: 0.002 }), new THREE.MeshStandardMaterial({ color: 0x8a0a0a, emissive: 0xff2010, emissiveIntensity: 0, roughness: 0.35 }));
  reset.position.set(0, 0.004, 0.004); g.add(reset);
  // warning sticker below
  const c = document.createElement('canvas'); c.width = 160; c.height = 96;
  const x2 = c.getContext('2d'); x2.fillStyle = '#f4f2ee'; x2.fillRect(0, 0, 160, 96); x2.fillStyle = '#c8101b'; x2.fillRect(0, 0, 160, 26);
  x2.fillStyle = '#fff'; x2.font = 'bold 20px sans-serif'; x2.textAlign = 'center'; x2.fillText('WARNING', 80, 20);
  x2.fillStyle = '#c8101b'; x2.font = 'bold 15px sans-serif'; x2.fillText('TURN HOT WATER', 80, 46); x2.fillText('HEATER OFF', 80, 66); x2.fillText('BEFORE DRIVING', 80, 86);
  const st = new THREE.CanvasTexture(c); st.colorSpace = THREE.SRGBColorSpace;
  const sticker = new THREE.Mesh(new THREE.PlaneGeometry(0.06, 0.036), new THREE.MeshStandardMaterial({ map: st, roughness: 0.5 }));
  sticker.position.set(0, -0.08, 0.0005); sticker.userData.noPick = true; g.add(sticker);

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
