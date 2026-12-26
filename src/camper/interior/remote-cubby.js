// Inside the little cubby by the entry door (3070): a mitred edging of solid oak round the opening, a brown roller catch under its top, and on the papered floor
// the HappiJac's remote, whose keys drive the four jacks. Catch and remote are drawn only while the door is open.
import * as THREE from 'three';
import { lmat, wood, mergeAt, boxGeo } from './kit.js';
import { registerInteractable, flash } from '../../core/interact.js';
import { playSfx } from '../../core/audio.js';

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
  { // on the door the dark tongue that snaps between the rollers, held by one bright pan-head screw toward the door's free edge
    const at = [1.6000 - 1.4007, 1.9235 - 1.78675, 0], tongue = add(mergeAt([[boxGeo(0.0290, 0.0110, 0.0014, { r: 0.0005, tile: 1 }), [0.0070, 0, -0.0007]], [boxGeo(0.0036, 0.0084, 0.0100, { r: 0.0010, tile: 1 }), [0, 0, -0.0060]], [boxGeo(0.0062, 0.0084, 0.0036, { r: 0.0016, tile: 1 }), [0, 0, -0.0104]]]), lmat('black'), 'cubbyStrike', door.pivot); tongue.position.set(...at);
    add(new THREE.LatheGeometry([[0.0043, 0], [0.0040, 0.0013], [0.0028, 0.0023], [0, 0.0027]].map((q) => new THREE.Vector2(...q)), 18).rotateX(-Math.PI / 2), lmat('hingeNickel'), 'cubbyStrikeScrew', door.pivot).position.set(at[0] + 0.0145, at[1], at[2] - 0.0014); }

  const rc = jackRemote(ctx.app); g.add(rc.group);
  // It lies on its back along the opening, its head to the rear, its right side with the clip toward you, the front edge 9 cm behind the wood; 11.2 cm long, 2.55 high (3070)
  rc.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeRotationY(0.047).multiply(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)))); rc.group.position.set(1.5262, y[0] + 0.0002, -0.1195);
  ctx.app.onUpdate(() => { g.visible = door.act.raw > 0.001 || door.act.moving; });
  return rc;
}

/**
 * HappiJac jack remote after the owner's picture (683): white rounded case with a clip on its right side, a grey front plate let into it, twelve keys and a green lamp. Upright in its own frame:
 * x to the right, y to its head, z out of the front. Print and places are read off that picture, in millimetres from the plate's middle; 3070 gives the size, 11.2 by 5.25 by 2.55 cm.
 * ARROWS INDICATE CAMPER DIRECTION: UP lifts the camper, so that leg goes out; 5 and 6 drive all four. A key starts its jacks, a second press stops them, at the end they stop by themselves
 * (on the rig one keeps the key pressed: here a click is enough). ACC. IN and OUT click and do nothing: the camper has no accessory on this remote.
 */
function jackRemote(app) {
  const W = 0.0525, L = 0.1120, T = 0.0255, PW = 42, PL = 101, k = 7, group = new THREE.Group(); group.name = 'jackRemoteCase'; group.userData.mergeKids = true;
  const add = (geo, m, name) => { const q = new THREE.Mesh(geo, m); q.name = name; q.castShadow = q.receiveShadow = true; group.add(q); return q; }, half = (h, z) => [boxGeo(W, L, h, { r: 0.0045, tile: 1 }), [0, 0, z + h / 2]];
  const shell = add(mergeAt([half(T * 0.52, 0), half(T * 0.52, T * 0.48), [boxGeo(W - 0.003, L - 0.003, 0.0060, { tile: 1 }), [0, 0, T * 0.5]], [boxGeo(0.0050, 0.0220, 0.0185, { r: 0.0018, tile: 1 }), [W / 2 + 0.0010, 0.0185, 0.0118]]]), new THREE.MeshStandardMaterial({ name: 'remoteCase', color: 0xeeeae0, roughness: 0.42 }), 'jackRemote');

  // ---- the plate, one picture of 7 dots to the millimetre
  const c = document.createElement('canvas'); c.width = PW * k; c.height = PL * k; const q = c.getContext('2d'); q.setTransform(k, 0, 0, k, PW / 2 * k, PL / 2 * k);      // millimetres, y down
  const GREY = '#666a69', RED = '#c9151d', BLUE = '#1e68c4', INK = '#141414', PALE = '#d9dcda', X = 7.95, Y = { acc: -41.1, front: [-25.7, -10.9], all: 4.7, rear: [20.5, 35.3] }, R = 6.7;
  const say = (s, x, y, cap, color, o = {}) => { q.save(); q.translate(x, y); if (o.turn) q.rotate(o.turn); q.font = `${o.bold ? 700 : 400} ${cap / 0.716}px Arial, Helvetica, sans-serif`; q.textAlign = 'center'; q.fillStyle = color; if (o.wide) q.scale(o.wide / q.measureText(s).width, 1); q.fillText(s, 0, cap / 2); q.restore(); };
  const disc = (x, y, r, fill, line = 0.28) => { q.beginPath(); q.arc(x, y, r, 0, 7); if (fill) { q.fillStyle = fill; q.fill(); } if (line) { q.strokeStyle = INK; q.lineWidth = line; q.stroke(); } };
  const tri = (x, y, r, up, fill) => { const s = up ? 1 : -1; q.beginPath(); q.moveTo(x, y - s * r); q.lineTo(x - r * 0.90, y + s * r * 0.52); q.lineTo(x + r * 0.90, y + s * r * 0.52); q.closePath(); q.fillStyle = fill; q.fill(); q.strokeStyle = INK; q.lineWidth = 0.32; q.stroke(); };
  /** the key's number in a small tab that is cut into its rim */
  const tab = (n, x, y, low, field) => { const u = x - 4.9, v = y + (low ? 4.9 : -4.9); if (field) disc(u, v, 1.75, field, 0); say(n, u - 0.1, v, 2.2, field === GREY ? PALE : INK); };
  q.fillStyle = GREY; q.fillRect(-PW / 2, -PL / 2, PW, PL); say('ACC.', 0, -47.4, 2.4, PALE, { wide: 6.6 });
  // white dumbbell under the two diamonds
  q.beginPath(); q.arc(-X, Y.acc, 6.6, Math.PI * 0.72, Math.PI * 1.72); q.quadraticCurveTo(0, Y.acc - 2.2, X - 4.2, Y.acc - 5.1); q.arc(X, Y.acc, 6.6, -Math.PI * 0.72, Math.PI * 0.72); q.quadraticCurveTo(0, Y.acc + 2.2, -X + 4.2, Y.acc + 5.1); q.closePath(); q.fillStyle = '#f3f3f1'; q.fill(); q.strokeStyle = INK; q.lineWidth = 0.3; q.stroke();
  for (const [x, col, s] of [[-X, RED, 'IN'], [X, BLUE, 'OUT']]) { q.beginPath(); q.moveTo(x, Y.acc - 5.2); q.lineTo(x + 5.2, Y.acc); q.lineTo(x, Y.acc + 5.2); q.lineTo(x - 5.2, Y.acc); q.closePath(); q.fillStyle = col; q.fill(); q.stroke(); say(s, x, Y.acc, 2.3, '#f0eeee'); }
  // two fields of four keys, each in a left and a right half
  [[Y.front, 'FRONT', ['1', '2', '3', '4'], -3.4], [Y.rear, 'REAR', ['7', '8', '9', '0'], 27.9]].forEach(([[yu, yd], name, n, yt]) => {
    q.fillStyle = '#f3f3f1'; q.strokeStyle = INK; q.lineWidth = 0.3; for (const s of [-1, 1]) { q.beginPath(); q.roundRect(s < 0 ? -15.4 : 0.2, yu - 7.4, 15.2, yd - yu + 14.8, 2.4); q.fill(); q.stroke(); }
    const ym = (yu + yd) / 2; q.fillRect(-0.6, yu - 5.6, 1.2, yd - yu + 11.2); q.fillStyle = INK; q.fillRect(-0.35, yu - 7.0, 0.7, 10.6); q.fillRect(-0.35, ym + 2.1, 0.7, 10.4); q.fillStyle = '#f3f3f1'; q.fillRect(-4.6, ym - 1.7, 9.2, 3.4); say(name, 0, ym, 2.2, INK, { wide: name === 'FRONT' ? 7.4 : 6 });
    [-X, X].forEach((x, i) => { disc(x, yu, R, RED); tri(x, yu + 0.7, 6.2, true, '#f3f3f1'); say('UP', x, yu + 1.4, 2.3, INK, { wide: 3.4 }); tab(n[i], x, yu, false, '#f3f3f1'); disc(x, yd, R, BLUE); tri(x, yd - 0.7, 6.2, false, '#f3f3f1'); say('DOWN', x, yd - 2.0, 1.9, INK, { wide: 6.2 }); tab(n[i + 2], x, yd, true, '#f3f3f1'); }); });
  // 5 and 6: an arrow in an open ring
  for (const [x, col, up, n] of [[-X, BLUE, false, '5'], [X, RED, true, '6']]) { const a = up ? Math.PI * 1.36 : Math.PI * 0.86, ring = (w, st) => { q.beginPath(); q.arc(x, Y.all, 6.2, a, a + Math.PI * 1.74); q.lineWidth = w; q.strokeStyle = st; q.stroke(); }; ring(1.15, INK); ring(0.65, col); tri(x, Y.all + (up ? 0.6 : -0.6), 4.5, up, col); tab(n, x, Y.all, !up, GREY); }
  say('LEFT SIDE', -18.3, 5.2, 2.6, PALE, { turn: -Math.PI / 2, wide: 16.5 }); say('RIGHT SIDE', 18.3, 5.2, 2.6, PALE, { turn: Math.PI / 2, wide: 17.6 }); say('ARROWS INDICATE', 0, 45.2, 2.5, PALE, { wide: 30 }); say('CAMPER DIRECTION', 0, 48.7, 2.5, PALE, { wide: 32 });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ name: 'remoteKeys', map: t, roughness: 0.46 });
  const S = 0.96, on = (geo) => { const P = geo.attributes.position, uv = geo.attributes.uv; for (let i = 0; i < P.count; i++) uv.setXY(i, 0.5 + P.getX(i) * 1000 / S / PW, 0.5 + P.getY(i) * 1000 / S / PL); return geo; };      // S: the print fits the case as 3070 measures it
  add(on(new THREE.PlaneGeometry(PW * S / 1000, PL * S / 1000)).translate(0, 0, T + 0.0002), m, 'jackRemotePlate').castShadow = false;

  // ---- the keys: domes pressed into the plate's foil, half a millimetre high
  const keys = [], dome = (x, y, r, n) => { const p = [], ix = [], u = [], V = [[0, 0.00050], [0.86, 0.00046], [0.96, 0.00028], [1, 0.0001]]; V.forEach(([f, z], j) => { for (let i = 0; i < n; i++) { const a = (i + (n === 4 ? 0 : 0.5)) / n * Math.PI * 2; p.push((x + Math.cos(a) * r * f) * S / 1000, (-y + Math.sin(a) * r * f) * S / 1000, z); u.push(0, 0); } if (j) for (let i = 0; i < n; i++) { const a = (j - 1) * n + i, b = (j - 1) * n + (i + 1) % n; ix.push(a, a + n, b, b, a + n, b + n); } });
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); geo.setIndex(ix); geo.computeVertexNormals(); return on(geo); };
  const lamp = add(new THREE.SphereGeometry(0.0024, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2).rotateX(Math.PI / 2).scale(1, 1, 0.75).translate(0, 0.0332 * S, T + 0.0002), new THREE.MeshStandardMaterial({ name: 'remoteLamp', color: 0x0d6a45, emissive: 0x18f070, emissiveIntensity: 0, roughness: 0.25 }), 'jackRemoteLamp'); lamp.castShadow = false;
  const names = { FL: 'front left', FR: 'front right', RL: 'rear left', RR: 'rear right' }, FOUR = Object.keys(names), jack = (id) => app.devices.jacks?.jack(id);
  const running = (ids) => ids.some((id) => jack(id)?.moving), key = (n, x, y, ids, out) => {
    const what = ids.length ? (ids.length > 1 ? 'all four jacks' : `${names[ids[0]]} jack`) : null, b = add(dome(x, y, ids.length ? (ids.length > 1 ? 6.8 : R) : 5.2, ids.length ? 26 : 4), m, 'jackRemoteKey'); b.castShadow = false; b.userData.noMerge = true; b.position.z = T + 0.0002; let down = 0; keys.push({ b, tick: (dt) => { if (down > 0) { down -= dt; b.position.z = T + (down > 0 ? -0.0001 : 0.0002); } } });
    const act = () => { down = 0.18; playSfx('switch', b, { zone: 'camper', volume: 0.3 }); if (!ids.length) return; if (!app.devices.jacks) { flash('Jacks not available yet'); return; } const goes = ids.some((id) => { const a = jack(id); return a.moving && a.target === (out ? 1 : 0); }); for (const id of ids) { const a = jack(id); if (goes) a.set(a.raw, { instant: true }); else a.set(out ? 1 : 0); } };
    registerInteractable(b, { id: `jacks.key${n}`, label: ids.length ? `Jack remote ${n}: ${what}, camper ${out ? 'UP' : 'DOWN'}` : `Jack remote: ACC. ${n}`, group: 'Jacks', action: act, state: () => (!ids.length ? 'Nothing connected' : running(ids) ? 'Running' : ids.every((id) => (jack(id)?.raw ?? 0) > 0.99) ? 'Legs out' : ids.every((id) => (jack(id)?.raw ?? 0) < 0.01) ? 'Legs in' : 'Stopped part-way'), verb: () => (ids.length && running(ids) ? 'Press again to stop' : 'Press') }); };
  key('IN', -X, Y.acc, [], false); key('OUT', X, Y.acc, [], true);
  key(1, -X, Y.front[0], ['FL'], true); key(2, X, Y.front[0], ['FR'], true); key(3, -X, Y.front[1], ['FL'], false); key(4, X, Y.front[1], ['FR'], false); key(5, -X, Y.all, FOUR, false); key(6, X, Y.all, FOUR, true);
  key(7, -X, Y.rear[0], ['RL'], true); key(8, X, Y.rear[0], ['RR'], true); key(9, -X, Y.rear[1], ['RL'], false); key(0, X, Y.rear[1], ['RR'], false);
  app.onUpdate((dt) => { lamp.material.emissiveIntensity = running(FOUR) ? 1.1 / Math.max(0.05, app.renderer.toneMappingExposure) : 0; for (const q2 of keys) q2.tick(dt); });      // the lamp is lit while a jack runs
  return { group, shell };
}
