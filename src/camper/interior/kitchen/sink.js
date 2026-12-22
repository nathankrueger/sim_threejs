// Deep stainless sink with black cutting-board cover, chrome pull-down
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
import { KITCHEN } from './cabinets.js';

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
  const BOWL = 0.19;                 // normal 7½" kitchen basin

  // ---------------------------------------------------------------- bowl
  const rim = rrPath(x0 - 0.018, x1 + 0.018, z0 - 0.018, z1 + 0.018, 0.04);
  rim.holes.push(rrPath(x0, x1, z0, z1, 0.03, true));
  const rimMesh = new THREE.Mesh(horiz(rim, 0.004, K.CT + 0.004), steel);
  rimMesh.receiveShadow = true;
  root.add(rimMesh);
  const wall = rrPath(x0, x1, z0, z1, 0.03);
  wall.holes.push(rrPath(x0 + 0.0015, x1 - 0.0015, z0 + 0.0015, z1 - 0.0015, 0.029, true));
  const wallMat = steel.clone(); wallMat.side = THREE.DoubleSide;
  const walls = new THREE.Mesh(horiz(wall, BOWL, K.CT), wallMat);
  walls.receiveShadow = true;
  root.add(walls);
  const bottom = new THREE.Mesh(horiz(rrPath(x0 + 0.003, x1 - 0.003, z0 + 0.003, z1 - 0.003, 0.028), 0.002, K.CT - BOWL + 0.003), steel);   // sits inside the walls, 1 mm up
  bottom.receiveShadow = true;
  root.add(bottom);
  const drain = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 0.003, 32), mat('satinNickel'));
  drain.position.set(cx, K.CT - BOWL + 0.0045, cz + 0.03); root.add(drain);
  const drainHole = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.002, 24), lmat('blackMatte'));
  drainHole.position.set(cx, K.CT - BOWL + 0.0065, cz + 0.03); root.add(drainHole);

  // ---------------------------------------------------------------- cutting-board cover
  const coverShape = roundedRectShape(x1 - x0 + 0.05, z1 - z0 + 0.05, 0.025);
  coverShape.holes.push(roundedRectShape(0.05, 0.022, 0.011, { path: true, cx: (x1 - x0) / 2 - 0.05, cy: -(z1 - z0) / 2 + 0.03 }));
  const cg = new THREE.ExtrudeGeometry(coverShape, { depth: 0.012, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.003, bevelSegments: 2 });
  cg.rotateX(-Math.PI / 2);
  const board = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: 0.55 }));
  board.castShadow = true; board.receiveShadow = true;
  const boardG = new THREE.Group();
  boardG.add(board);
  root.add(boardG);
  const homeB = new THREE.Vector3(cx, K.CT + 0.0045, cz), awayB = new THREE.Vector3(0.88, K.CT + 0.001, 0.79);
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
  const chrome = mat('chrome');
  const fx = cx, fz = z1 + 0.05, fy = K.CT;
  const faucet = new THREE.Group(); faucet.position.set(fx, fy, fz); root.add(faucet);
  const esc = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.034, 0.012, 32), chrome); esc.position.y = 0.006; faucet.add(esc);
  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.019, 0.023, 0.13, 32), chrome); body.position.y = 0.077; faucet.add(body);
  const neck = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.13, 0), new THREE.Vector3(0, 0.25, 0.0), new THREE.Vector3(0, 0.36, -0.035),
    new THREE.Vector3(0, 0.385, -0.12), new THREE.Vector3(0, 0.35, -0.2), new THREE.Vector3(0, 0.29, -0.225),
  ], false, 'catmullrom', 0.5);
  const neckMesh = new THREE.Mesh(new THREE.TubeGeometry(neck, 64, 0.0135, 16, false), chrome);
  neckMesh.castShadow = true; faucet.add(neckMesh);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.0165, 0.0185, 0.075, 28), chrome);
  head.position.set(0, 0.245, -0.226); faucet.add(head);
  const headFace = new THREE.Mesh(new THREE.CircleGeometry(0.015, 24), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.6 }));
  headFace.rotation.x = Math.PI / 2; headFace.position.set(0, 0.2065, -0.226); faucet.add(headFace);
  // side lever (viewer's right = world -x)
  const leverPivot = new THREE.Group(); leverPivot.position.set(-0.022, 0.11, 0); faucet.add(leverPivot);
  const lever = new THREE.Mesh(new THREE.CapsuleGeometry(0.006, 0.07, 4, 10), chrome);
  lever.rotation.z = Math.PI / 2; lever.position.set(-0.04, 0.0, 0); leverPivot.add(lever);
  const leverHub = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.02, 20), chrome); leverHub.rotation.z = Math.PI / 2; leverPivot.add(leverHub);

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
  pool.rotation.x = -Math.PI / 2; pool.position.set(cx, K.CT - BOWL + 0.006, cz + 0.02); pool.userData.noPick = true; root.add(pool);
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
  registerInteractable([lever, leverHub, body, neckMesh, head], {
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
    leverPivot.rotation.z += ((st.on ? 0.55 : 0) - leverPivot.rotation.z) * Math.min(1, dt * 10);
    leverPivot.rotation.y += (((st.hot - 0.5) * 0.9) - leverPivot.rotation.y) * Math.min(1, dt * 10);
    // stream geometry
    head.getWorldPosition(outlet); outlet.y -= 0.04;
    const coverOn = cover.value < 0.5;
    const bottomY = coverOn ? K.CT + 0.018 : K.CT - BOWL + 0.006;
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
    pool.material.opacity = coverOn ? 0 : Math.min(0.5, (pool.material.opacity + (f > 0.2 ? dt * 0.3 : -dt * 0.15)));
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
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.03, 0.0075), new THREE.MeshBasicMaterial({ map: t, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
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
