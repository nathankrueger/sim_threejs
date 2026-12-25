// Inside the little cubby by the entry door (3070): a mitred edging of solid oak round the opening, a brown roller catch under its top, and on the papered floor
// the HappiJac's cream remote with its dark key pad: two rows of six round keys, blue up and red down, the last pair diamonds. Catch and remote are drawn only while the door is open.
import * as THREE from 'three';
import { lmat, wood, mergeAt, boxGeo } from './kit.js';

/** oak edging that lines a rectangular opening (local frame of a face, z out of it): `w` wide in front, `d` deep into the box, corners cut at 45° */
function edging([x0, x1], [y0, y1], w, d) {
  const P = [[0, -0.0010], [0, 0.0012], [0.0012, 0.0022], [w - 0.0016, 0.0022], [w, 0.0008], [w, -d]], pos = [], uv = [], C = [[x0, y0, 1, 1], [x1, y0, -1, 1], [x1, y1, -1, -1], [x0, y1, 1, -1]];
  C.forEach(([ax, ay, asx, asy], k) => {
    const [bx, by, bsx, bsy] = C[(k + 1) % 4], board = 0.0375 + 0.075 * (k + 1); let run = 0;
    for (let i = 0; i + 1 < P.length; i++) {
      const [e, z] = P[i], [f, y] = P[i + 1], L = Math.hypot(f - e, y - z), A = [ax + asx * e, ay + asy * e, z], B = [bx + bsx * e, by + bsy * e, z], D = [ax + asx * f, ay + asy * f, y], E = [bx + bsx * f, by + bsy * f, y];
      const at = (p, c) => [(k % 2 ? p[1] - y0 : p[0] - x0) / 0.6 + 0.2 * k, (1.2 - board + c - 0.02) / 0.6]; for (const [p, c] of [[A, run], [B, run], [E, run + L], [A, run], [E, run + L], [D, run + L]]) { pos.push(...p); uv.push(...at(p, c)); } run += L;
    }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

export function buildRemoteCubby(ctx) {
  const { run, x, y, door } = ctx.cubby, g = new THREE.Group(); g.name = 'remoteCubby'; g.visible = false; g.userData.mergeKids = true; run.add(g);
  const add = (geo, m, name, to = g) => { const q = new THREE.Mesh(geo, m); q.name = name; q.castShadow = q.receiveShadow = true; to.add(q); return q; };
  add(edging(x, y, 0.0088, 0.0340), wood(), 'cubbyEdging', run);      // always there: the door's hinges are screwed to it
  const brown = new THREE.MeshStandardMaterial({ name: 'catchBrown', color: 0x4a2a1c, roughness: 0.5 }), top = y[1] - 0.0012;
  add(mergeAt([[boxGeo(0.0290, 0.0030, 0.0150, { r: 0.0008, tile: 1 }), [1.6000, top - 0.0015, -0.0440]], ...[-1, 1].map((s) => [boxGeo(0.0112, 0.0150, 0.0120, { r: 0.0026, tile: 1 }), [1.6000 + s * 0.0072, top - 0.0100, -0.0440]])]), brown, 'cubbyCatch');
  { const s = add(mergeAt([[boxGeo(0.0300, 0.0100, 0.0012, { tile: 1 }), [0, 0, -0.0006]], [boxGeo(0.0036, 0.0060, 0.0110, { r: 0.0010, tile: 1 }), [0, 0, -0.0062]]]), lmat('hingeNickel'), 'cubbyStrike', door.pivot); s.position.set(1.6000 - 1.4007, 1.9235 - 1.78675, 0); }

  // the remote lies along the opening, 8 cm behind its edge
  const W = 0.112, D = 0.060, Hh = 0.0300, r = new THREE.Group(); r.position.set(1.5270, y[0] + 0.0002, -0.1120); r.rotation.y = 0.05; r.userData.mergeKids = true; g.add(r);
  const cream = new THREE.MeshStandardMaterial({ name: 'remoteCream', color: 0xe9e3d2, roughness: 0.45 });
  const half = (h, yb) => [boxGeo(W, h, D, { r: 0.0042, tile: 1 }), [0, yb + h / 2, 0]], shell = add(mergeAt([half(Hh * 0.52, 0), half(Hh * 0.52, Hh * 0.48), [boxGeo(W - 0.004, 0.0060, D - 0.004, { tile: 1 }), [0, Hh * 0.5, 0]], [boxGeo(0.0205, 0.0190, 0.0050, { r: 0.0020, tile: 1 }), [0.0130, Hh * 0.46, D / 2 + 0.0008]]]), cream, 'jackRemote', r);
  const c = document.createElement('canvas'), k = 3.4, pw = 98, ph = 38; c.width = Math.round(pw * k); c.height = Math.round(ph * k); const q = c.getContext('2d'); q.fillStyle = '#3a3c40'; q.fillRect(0, 0, c.width, c.height); q.strokeStyle = '#7a7c80'; q.lineWidth = 1.5; q.strokeRect(2, 2, c.width - 4, c.height - 4);
  const B = '#27467e', R = '#a5322e', keys = [[B, R, '#2b3348', B, R, R], [B, R, '#5a3632', B, R, B]];
  keys.forEach((row, j) => row.forEach((col, i) => { const u = (9.6 + i * 15.8) * k, v = (10.4 + j * 17.4) * k, ring = 6.9 * k; q.save(); q.translate(u, v);
    if (i === 5) { q.rotate(Math.PI / 4); q.fillStyle = '#d9d9d6'; q.fillRect(-ring * 0.72, -ring * 0.72, ring * 1.44, ring * 1.44); q.fillStyle = col; q.fillRect(-ring * 0.58, -ring * 0.58, ring * 1.16, ring * 1.16); } else {
      q.fillStyle = '#d9d9d6'; q.beginPath(); q.arc(0, 0, ring, 0, 7); q.fill(); q.fillStyle = col; q.beginPath(); q.arc(0, 0, ring * 0.86, 0, 7); q.fill();
      if (i !== 2) { q.fillStyle = '#e4e4e0'; const s = col === B ? -1 : 1; q.beginPath(); q.moveTo(0, s * ring * 0.55); q.lineTo(-ring * 0.52, -s * ring * 0.34); q.lineTo(ring * 0.52, -s * ring * 0.34); q.fill(); q.fillStyle = col; q.beginPath(); q.moveTo(0, s * ring * 0.30); q.lineTo(-ring * 0.28, -s * ring * 0.18); q.lineTo(ring * 0.28, -s * ring * 0.18); q.fill(); } } q.restore(); }));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const pad = add(new THREE.PlaneGeometry(pw / 1000, ph / 1000).rotateX(-Math.PI / 2).translate(0.0005, Hh + 0.0003, -0.0060), new THREE.MeshStandardMaterial({ name: 'remoteKeys', map: t, roughness: 0.5 }), 'jackRemoteKeys', r); pad.castShadow = false;
  ctx.app.onUpdate(() => { g.visible = door.act.raw > 0.001 || door.act.moving; });
  return [shell, pad];
}
