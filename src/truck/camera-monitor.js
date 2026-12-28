// The little monitor of the camper's backup camera: it lies in the console across the front cup, its antenna on the cross bar, its cord looped up in the media bin and plugged into the 12 V outlet, whose
// cover stands open for it (7874, 7875; lit at night in 0119). Its corners were triangulated from the two daylight photos and put back within 2 cm to where it can rest on our tray. A second branch of the cord with
// a barrel connector hangs free from the plug. Switched on, it shows what the camera sees, if that has power (the switch beside the camper's door), with the guide lines of 0119.
// Inferred: the buttons' side (not to be seen), the thickness, the end of the cord under the antenna.
import * as THREE from 'three';
import { rbox } from '../core/geom.js';
import { getInteractable, registerInteractable, flash } from '../core/interact.js';
import { playSfx } from '../core/audio.js';
import { mirrorState } from '../core/mirrors.js';
import { likeScene } from '../core/sceneformat.js';
import { mergeGeometries } from '../core/geomfast.js';
import { screenCanvas } from '../core/textures.js';
import { DM } from './dash-kit.js';

const W = 0.125, H = 0.080, T = 0.0125, SW = 0.1050, SH = 0.0600, AT = [3.2350, 1.1600, 0.0720], TURN = [-0.079, -0.112, 0.150];      // body, screen, middle of its face; yaw, roll toward the passenger's side, front edge up
const EVERY = 0.25;                                              // seconds between two pictures of the camera

/** round cord through points; r in metres */
const cord = (P, r, seg, sides = 5, closed = false) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(P.map((p) => new THREE.Vector3(...p)), closed, 'centripetal'), seg, r, sides, closed);
const lathe = (P, seg = 24) => new THREE.LatheGeometry(P.map(([r, z]) => new THREE.Vector2(r, z)), seg).rotateX(Math.PI / 2);

/** socket: { p, n } middle of the 12 V barrel's mouth and the way it faces, in the frame of `parent` (the truck's own) */
export function buildMonitor(app, parent, socket) {
  const g = new THREE.Group(); g.name = 'cameraMonitor'; parent.add(g);
  const m = new THREE.Group(); m.position.set(...AT); { const e = new THREE.Euler(TURN[1], 0, TURN[2], 'ZXY'); m.quaternion.setFromEuler(e).premultiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), TURN[0])); } g.add(m);      // its own frame: x forward (the picture's top), y out of the screen, z to the passenger's side
  const put = (geo, mat, name, cast = false) => { const o = new THREE.Mesh(geo, mat); o.name = name; o.castShadow = cast; o.receiveShadow = true; m.add(o); return o; }, dy = 0.0035;
  { const b = rbox(H, T, W, DM.satin(), { r: 0.0042, seg: 3 }); b.position.y = -T / 2; b.name = 'monitorBody'; b.castShadow = b.receiveShadow = true; m.add(b); }
  // the sunk edge round the screen, then the screen: 5 inches, a little nearer to the upper edge than to the lower, on which a raised name stands that cannot be read (left out)
  { const ring = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => new THREE.Vector2(a * (SW / 2 + 0.0022), b * (SH / 2 + 0.0022)))); ring.holes.push(new THREE.Path([[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([a, b]) => new THREE.Vector2(a * SW / 2, b * SH / 2)))); put(flat(new THREE.ShapeGeometry(ring), dy, 0.0002), DM.seam(), 'monitorBezel'); }
  // antenna: out of the upper right corner's back, over the cross bar toward the driver
  { const root = new THREE.Vector3(H / 2 - 0.004, -T * 0.55, W / 2 - 0.016), dir = new THREE.Vector3(0.93, -0.055, -0.36).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir), a = lathe([[0, -0.004], [0.0052, -0.004], [0.0052, 0.010], [0.0044, 0.012], [0.0042, 0.075], [0.0046, 0.076], [0.0046, 0.0885], [0.0038, 0.0905], [0, 0.0908]], 16).applyQuaternion(q).translate(...root); put(a, DM.dull(), 'monitorAntenna', true); }

  // ---- plug, the two cords, the loops
  const n = new THREE.Vector3(...socket.n).normalize(), S = new THREE.Vector3(...socket.p), up = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n), rib = []; for (let i = 0; i < 5; i++) { const z = 0.0445 + i * 0.0036, r = 0.0068 - i * 0.0007; rib.push([r, z], [r, z + 0.0022], [r - 0.0014, z + 0.0024], [r - 0.0014, z + 0.0035]); }
  const plug = lathe([[0, -0.0090], [0.0040, -0.0088], [0.0040, -0.0060], [0.0101, -0.0055], [0.0101, 0.0040], [0.0126, 0.0052], [0.0126, 0.0290], [0.0116, 0.0305], [0.0116, 0.0335], [0.0134, 0.0345], [0.0134, 0.0390], [0.0112, 0.0415], ...rib, [0.0016, 0.0630]]).applyQuaternion(up).translate(...S), E = S.clone().addScaledVector(n, 0.0615), at = (x, y, z) => [E.x + x, E.y + y, E.z + z];
  // the part that lies loose has two places: looped up in the open media bin (7874, 7875), and, when somebody shuts the bin's door, on the door (inferred: it used to stick through it). k: 0 in the bin, 1 on the door
  const TIE = [[3.3530, 1.1330, 0.1000], [3.3700, 1.1561, 0.1000]], mid = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), LINE = [[[3.3960, 1.1600, 0.1190], [3.3960, 1.1640, 0.1170]], [[3.3800, 1.1400, 0.1080], [3.3820, 1.1572, 0.1080]], TIE];
  const TO = [TIE, [[3.3440, 1.1420, 0.1010], [3.3520, 1.1535, 0.1010]], [[3.3300, 1.1470, 0.1040], [3.3380, 1.1500, 0.1030]], [[3.3040, 1.1465, 0.1060], [3.3040, 1.1465, 0.1060]], [[3.2850, 1.1500, 0.1020], [3.2850, 1.1500, 0.1020]], [[3.2700, 1.1530, 0.0980], [3.2700, 1.1530, 0.0980]]];
  const loose = (k) => { const tie = mid(...TIE, k), out = [cord([E.toArray(), at(-0.012, -0.003, -0.004), at(-0.020, -0.022, -0.012), at(-0.018, -0.062, -0.020), at(-0.006, -0.102, -0.026), ...LINE.map(([a, b]) => mid(a, b, k))], 0.0015, 40), cord(TO.map(([a, b]) => mid(a, b, k)), 0.0014, 20)];
    const loop = (dir, len, w, tilt, n) => { const d = new THREE.Vector3(...dir).normalize(), s = new THREE.Vector3(0, 1, 0).cross(d).normalize(), u = d.clone().cross(s), e = s.multiplyScalar(Math.cos(tilt)).addScaledVector(u, Math.sin(tilt)), f = new THREE.Vector3(d.z, 0, -d.x).normalize();
      out.push(cord(Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * 2 * Math.PI, c = (1 - Math.cos(a)) / 2, q = w * Math.sin(a) * Math.sqrt(c); return [0, 1, 2].map((j) => { const bin = d.getComponent(j) * len * c + e.getComponent(j) * q, flat = j === 1 ? c * (0.0002 + n * 0.0011) : d.getComponent(j) * len * c + f.getComponent(j) * q * 1.15; return tie[j] + bin + (flat - bin) * k; }); }), 0.0012, 26, 4, true)); };
    for (let i = 0; i < 4; i++) { loop([0.80, 0.16 + i * 0.05, -0.30 + i * 0.06], 0.060 + i * 0.002, 0.0150, 0.5 + i * 0.25, i); loop([0.80, 0.02 + i * 0.05, 0.16 + i * 0.05], 0.056 - i * 0.002, 0.0135, -0.3 + i * 0.3, i + 0.5); }
    return mergeGeometries(out.map((q) => { q.deleteAttribute('uv'); return q; })); };
  const free = cord([E.toArray(), at(-0.010, -0.004, 0.001), at(-0.017, -0.020, 0.003), at(-0.016, -0.050, 0.003)], 0.0011, 16);
  const end = lathe([[0.0011, 0], [0.0030, -0.001], [0.0036, -0.015], [0.0047, -0.017], [0.0052, -0.033], [0.0046, -0.036], [0.0046, -0.050], [0.0028, -0.0505], [0.0028, -0.046], [0, -0.046]], 16).rotateX(-Math.PI / 2).translate(...at(-0.016, -0.049, 0.003));
  { const o = new THREE.Mesh(mergeGeometries([plug, free, end].map((q) => { q.deleteAttribute('uv'); return q; })), DM.dull()); o.name = 'monitorPlug'; o.castShadow = o.receiveShadow = true; g.add(o); }
  const slack = new THREE.Mesh(loose(0), DM.dull()); slack.name = 'monitorCord'; slack.castShadow = slack.receiveShadow = true; slack.userData.noWeld = slack.userData.noMerge = true; g.add(slack); let lies = 0;      // its shape changes: every corner is needed
  /** t: how far the bin's door is shut. The cord is up before the door's edge reaches it */
  const tuck = (t) => { const q = Math.min(1, Math.max(0, t / 0.40)), k = q * q * (3 - 2 * q); if (Math.abs(k - lies) < 1e-4) return; lies = k; const n = loose(k).attributes, a = slack.geometry.attributes; for (const w of ['position', 'normal']) { a[w].array.set(n[w].array); a[w].needsUpdate = true; } slack.geometry.computeBoundingSphere(); slack.geometry.computeBoundingBox(); };

  // ---- what it shows
  const idle = screenCanvas(420, 240), lit = new THREE.MeshBasicMaterial({ name: 'monitorScreen', map: idle.texture, toneMapped: false }), face = put(flat(new THREE.PlaneGeometry(SW, SH), dy, 0.00025), lit, 'monitorScreen'); face.receiveShadow = false; face.userData.noMerge = true;
  const say = (text) => { const c = idle.ctx; c.fillStyle = text ? '#0c1a4a' : '#07090b'; c.fillRect(0, 0, 420, 240); if (text) { c.fillStyle = '#dfe6f5'; c.font = '600 26px Arial'; c.textAlign = 'center'; c.fillText(text, 210, 128); } idle.update(); }; say('');
  const guides = put(mergeGeometries(lines()), new THREE.MeshBasicMaterial({ name: 'monitorGuides', map: palette(), toneMapped: false }), 'monitorGuides'); guides.receiveShadow = false; guides.userData.noMerge = true; guides.visible = false;
  let on = false, eye = null, rt = null, last = -1, was = '';
  registerInteractable([m], { id: 'truck.cameraMonitor', label: 'Backup camera monitor', group: 'Truck Dash', state: () => (!on ? 'Off' : seen() ? 'Shows the camera' : 'On, no signal'), verb: () => (on ? 'Turn off' : 'Turn on'),
    action: () => { on = !on; playSfx('click', m, { zone: 'cab', volume: 0.5 }); if (on && !seen()) flash('No signal: the backup camera has its own switch beside the camper\'s door.'); } });
  const seen = () => getInteractable('entry.cameraSwitch')?.state?.() === 'On', p = new THREE.Vector3();
  /** the camera's own view; only while somebody in the cab can look at it, four pictures a second */
  function shoot(t) {
    if (t - last < EVERY || mirrorState.depth || m.getWorldPosition(p).distanceTo(app.camera.position) > 2.2) return; last = t;
    if (!eye) { const c = app.root.getObjectByName('backupCamera'); if (!c) return; eye = new THREE.PerspectiveCamera(64, SW / SH, 0.02, 200); eye.position.set(-0.007, -0.030, 0.052); eye.rotation.set(-0.62, Math.PI, 0, 'YXZ'); c.add(eye); rt = likeScene(app.renderer, new THREE.WebGLRenderTarget(420, 240, { depthBuffer: true })); }
    const r = app.renderer, keep = r.getRenderTarget(); eye.updateWorldMatrix(true, false); mirrorState.depth++; try { r.setRenderTarget(rt); r.clear(); r.render(app.scene, eye); } finally { r.setRenderTarget(keep); mirrorState.depth--; }
  }
  return { group: g, slack, tuck, update(t, powered, dim) {
    const now = !on || !powered ? 'off' : seen() ? 'live' : 'none'; if (now !== was) { was = now; say(now === 'none' ? 'NO SIGNAL' : ''); guides.visible = now === 'live'; last = -1; if (now !== 'live') lit.map = idle.texture; }
    if (now === 'live') { shoot(t); if (rt) lit.map = rt.texture; lit.color.setScalar(0.85); } else lit.color.setScalar(dim); guides.material.color.setScalar(dim);
  } };
}
/** a plane drawn in x (right) and y (up) laid onto the monitor's face: right becomes z, up becomes x */
function flat(geo, x, y) { return geo.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0))).translate(x, y, 0); }
/** green, yellow, red: a picture of three fields, so that the lines need no colours of their own */
function palette() { const t = screenCanvas(12, 4), c = t.ctx; ['#5fd068', '#ffd84a', '#ff4a36'].forEach((q, i) => { c.fillStyle = q; c.fillRect(i * 4, 0, 4, 4); }); t.update(); return t.texture; }
/** the lane behind the rig in three zones, nearest in red (0119) */
function lines() {
  const out = [], P = (s, k) => [s * (0.020 + 0.022 * k), 0.012 - 0.036 * k], bar = (a, b, i) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]), q = new THREE.PlaneGeometry(l, 0.0009).rotateZ(Math.atan2(b[1] - a[1], b[0] - a[0])).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0), uv = q.attributes.uv; for (let k = 0; k < uv.count; k++) uv.setXY(k, (i + 0.5) / 3, 0.5); out.push(flat(q, 0.0035, 0.0004)); };
  [[0, 0.40], [0.40, 0.72], [0.72, 1]].forEach(([k0, k1], i) => { for (const s of [-1, 1]) bar(P(s, k0), P(s, k1), i); bar(P(-1, k0), P(1, k0), i); }); return out;
}
