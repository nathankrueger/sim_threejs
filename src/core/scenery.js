// Environment: gravel campsite pad in a Montana pine forest with mountains.
import * as THREE from 'three';
import { matTiled, mat } from './materials.js';
import { rng, makeNoise, fbm } from './noise.js';

export function buildScenery(app) {
  const g = new THREE.Group();
  g.name = 'scenery';

  // Meadow ground
  const meadow = new THREE.Mesh(new THREE.CircleGeometry(900, 64), matTiled('grass', 180, 180));
  meadow.rotation.x = -Math.PI / 2;
  meadow.receiveShadow = true;
  g.add(meadow);

  // Gravel pad + road (slightly above to avoid z-fighting), soft edge via alpha map
  const edge = document.createElement('canvas'); edge.width = edge.height = 256;
  const ec = edge.getContext('2d');
  const grd = ec.createRadialGradient(128, 128, 60, 128, 128, 128);
  grd.addColorStop(0, '#fff'); grd.addColorStop(0.75, '#fff'); grd.addColorStop(1, '#000');
  ec.fillStyle = grd; ec.fillRect(0, 0, 256, 256);
  const alpha = new THREE.CanvasTexture(edge);
  const padMat = matTiled('ground', 7, 5).clone();
  padMat.alphaMap = alpha; padMat.transparent = true; padMat.depthWrite = false;
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(34, 24), padMat);
  pad.rotation.x = -Math.PI / 2; pad.position.set(0.5, 0.005, 0);
  pad.receiveShadow = true; pad.renderOrder = -1;
  g.add(pad);
  const roadMat = matTiled('ground', 3, 60);
  const road = new THREE.Mesh(new THREE.PlaneGeometry(6, 400), roadMat);
  road.rotation.x = -Math.PI / 2; road.rotation.z = Math.PI / 2 * 0.0; road.position.set(0, 0.004, -16);
  road.rotation.z = Math.PI / 2;
  road.receiveShadow = true;
  g.add(road);

  // Pine forest (instanced): trunk + stacked cones
  const R = rng(7);
  const N = 520;
  const trunkGeo = new THREE.CylinderGeometry(0.12, 0.22, 1, 7); trunkGeo.translate(0, 0.5, 0);
  const coneGeo = new THREE.ConeGeometry(1, 1, 9, 1); coneGeo.translate(0, 0.5, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.95 });
  const needleMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, N);
  const cones = new THREE.InstancedMesh(coneGeo, needleMat, N * 4);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
  const col = new THREE.Color();
  let ci = 0, ti = 0;
  for (let i = 0; i < N; i++) {
    const a = R() * Math.PI * 2;
    const d = 16 + Math.pow(R(), 0.7) * 220;
    const x = Math.cos(a) * d + 0.5, z = Math.sin(a) * d;
    if (Math.abs(z + 16) < 5 && Math.abs(x) < 200) continue; // keep road clear
    const h = 14 + R() * 18, w = 2.2 + R() * 1.8;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28);
    m4.compose(p.set(x, 0, z), q, s.set(1, h, 1)); trunks.setMatrixAt(ti++, m4);
    for (let k = 0; k < 4; k++) {
      const y0 = h * (0.25 + k * 0.17), ch = h * (0.42 - k * 0.05), cw = w * (1 - k * 0.2);
      m4.compose(p.set(x, y0, z), q, s.set(cw, ch, cw)); cones.setMatrixAt(ci, m4);
      cones.setColorAt(ci, col.setHSL(0.26 + R() * 0.06, 0.42, 0.26 + R() * 0.1));
      ci++;
    }
  }
  trunks.count = ti; cones.count = ci;
  trunks.castShadow = cones.castShadow = true;
  trunks.receiveShadow = cones.receiveShadow = true;
  g.add(trunks, cones);

  // Distant mountains (snow-capped ridges)
  const n = makeNoise(3);
  const mGeo = new THREE.PlaneGeometry(4000, 4000, 160, 160);
  mGeo.rotateX(-Math.PI / 2);
  const pos = mGeo.attributes.position;
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const r = Math.hypot(x, z);
    const ring = THREE.MathUtils.smoothstep(r, 420, 900);
    const hgt = ring * (180 + 520 * (0.5 + 0.5 * fbm(n, x / 4000 + 0.5, z / 4000 + 0.5, { freqX: 6, freqY: 6, octaves: 5 })));
    pos.setY(i, hgt - 2);
    const snow = THREE.MathUtils.smoothstep(hgt, 380, 520);
    col.setRGB(0.16 + snow * 0.75, 0.2 + snow * 0.72, 0.16 + snow * 0.76);
    colors.push(col.r, col.g, col.b);
  }
  mGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  mGeo.computeVertexNormals();
  const mountains = new THREE.Mesh(mGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, flatShading: false }));
  mountains.receiveShadow = false;
  g.add(mountains);

  // Campsite: fire ring + picnic table (photos 5603, 8330)
  const ring = new THREE.Group();
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x77726a, roughness: 0.95 });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2;
    const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.16 + R() * 0.06, 0), rockMat);
    rock.position.set(Math.cos(a) * 0.55, 0.08, Math.sin(a) * 0.55);
    rock.rotation.set(R() * 3, R() * 3, R() * 3);
    rock.castShadow = rock.receiveShadow = true;
    ring.add(rock);
  }
  ring.position.set(-7.5, 0, 3.5);
  g.add(ring);
  const wood = new THREE.MeshStandardMaterial({ color: 0x7a6248, roughness: 0.9 });
  const table = new THREE.Group();
  const top = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.05, 0.75), wood); top.position.y = 0.76; table.add(top);
  for (const zz of [-0.6, 0.6]) { const b = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.04, 0.26), wood); b.position.set(0, 0.45, zz); table.add(b); }
  for (const xx of [-0.7, 0.7]) for (const sgn of [-1, 1]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.95, 0.06), wood); l.position.set(xx, 0.42, sgn * 0.32); l.rotation.x = sgn * 0.5; table.add(l); }
  table.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  table.position.set(-6, 0, 7.5); table.rotation.y = 0.3;
  g.add(table);

  app.scene.add(g);
  app.addCollider(new THREE.Box3(new THREE.Vector3(-1000, -1, -1000), new THREE.Vector3(1000, 0, 1000)), { walkable: true, solid: false, name: 'ground' });
  return g;
}
