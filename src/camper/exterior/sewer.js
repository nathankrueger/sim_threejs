// Sewer outlet under the plumbing bay. 5911 shows it from below: a square black flange plate screwed to the underside, a short
// 3" stub with bayonet lugs, a white cord looped round it and running to the middle of the cap. No photo shows the hose
// connected: the bayonet adapter, the hose, its way over the ground and the campground inlet are inferred from the usual parts.
// Origin: axis of the drain at the camper's underside, y up. Lengths in metres.
import * as THREE from 'three';
import { Kit, M, stand, route, slack, pipe, turned, rod, slab, screw } from './plumbing-parts.js';
import { markDynamic } from './merge.js';

const Y = [0, 1, 0], NY = [0, -1, 0], LUGS = [0.55, 2.12, 3.69, 5.26];   // angles of the four bayonet lugs
const round = (r, a, y, w = 0) => new THREE.Matrix4().makeRotationY(-a).multiply(new THREE.Matrix4().makeTranslation(r, y, w));

/** Skin of a spiral-ribbed vinyl hose, four turns a tile: ribs as normals and a faint tone, mipmapped, so they melt into plain grey with distance. */
function hoseMat(pitch) {
  const W = 128, H = 128, nm = new Uint8Array(W * H * 4), cm = new Uint8Array(W * H * 4), k = 0.0015 * Math.PI * 2 / pitch;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { // rib height 0.5 + 0.5 cos, flattened on top; one turn climbs one pitch
    const f = (j / H * 4 - i / W) * Math.PI * 2, s = Math.sin(f) * (0.65 + 0.35 * Math.abs(Math.sin(f))), ny = s * k, l = Math.hypot(ny, 1), o = (j * W + i) * 4, c = 0.87 + 0.13 * Math.cos(f);
    nm.set([128, Math.round((ny / l * 0.5 + 0.5) * 255), Math.round((1 / l * 0.5 + 0.5) * 255), 255], o); cm.set([Math.round(146 * c), Math.round(151 * c), Math.round(156 * c), 255], o);
  }
  const tex = (d, srgb) => { const t = new THREE.DataTexture(d, W, H); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1, 1 / (4 * pitch)); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
  return Object.assign(new THREE.MeshStandardMaterial({ map: tex(cm, true), normalMap: tex(nm), roughness: 0.82 }), { name: 'sewerHose' });
}

function cap() {
  const k = new Kit();
  k.add(M.abs, turned([[0, -0.0660], [0.0440, -0.0660], [0.0440, -0.0660], [0.0455, -0.0685], [0.0520, -0.0685], [0.0545, -0.0660], [0.0545, -0.0660], [0.0545, -0.0335], [0.0545, -0.0335], [0.0535, -0.0320], [0.0512, -0.0320], [0.0512, -0.0320], [0.0512, -0.0620], [0.0512, -0.0620], [0, -0.0620]], 44));
  for (const a of LUGS) { k.add(M.abs, slab(0.0095, 0.0175, 0.0230, 0.002), round(0.0575, a, -0.0510)); k.add(M.abs, slab(0.0075, 0.0060, 0.0090, 0.0015), round(0.0575, a, -0.0335, 0.0065)); }   // hooks that ride over the lugs
  for (let i = 0; i < 4; i++) k.add(M.abs, slab(0.030, 0.0014, 0.0022, 0.0008, 0.0004), new THREE.Matrix4().makeRotationY(i * Math.PI / 2 + 0.4).multiply(new THREE.Matrix4().makeTranslation(0.024, -0.0673, 0)));   // moulded ribs on the face
  k.add(M.abs, rod(0.0062, 0.0050, 16), stand([0, -0.0655, 0], NY)); k.add(M.wWhite, rod(0.0042, 0.0050, 12), stand([0, -0.0700, 0], NY));   // eye and knot of the cord
  return k;
}

/** Returns { outlet, targets, set(on) }: on = hose connected, the cap hanging beside it on its cord. */
export function sewerOutlet(group, at) {
  const outlet = new THREE.Group(); outlet.name = 'sewerOutlet'; outlet.position.set(...at); group.add(outlet);
  const fix = new Kit(), cord = (k, pts, n = 26) => k.add(M.wWhite, pipe(slack(pts, n), 0.0021, 7));
  fix.add(M.abs, slab(0.180, 0.0042, 0.180, 0.004, 0.0010), [0, -0.0038, 0]);
  for (const x of [-1, 0, 1]) for (const z of [-1, 0, 1]) if (x || z) screw(fix, [x * 0.079, -0.0036, z * 0.079], NY, 0.0036);
  fix.add(M.abs, turned([[0.0395, -0.0040], [0.0395, -0.0520], [0.0395, -0.0520], [0.0505, -0.0520], [0.0505, -0.0520], [0.0505, -0.0305], [0.0505, -0.0305], [0.0445, -0.0285], [0.0445, -0.0285], [0.0445, -0.0030]], 44));
  for (const a of LUGS) fix.add(M.abs, slab(0.0075, 0.0070, 0.0130, 0.0015), round(0.0525, a, -0.0465));
  for (const [y, r] of [[-0.0066, 0.0478], [-0.0110, 0.0482]]) fix.add(M.wWhite, new THREE.TorusGeometry(r, 0.0024, 7, 40).rotateX(Math.PI / 2), [0, y, 0]);   // the cord's loop round the stub
  const fixed = fix.build(outlet, 'sewerFlange');

  // cap shut: the cord bows round the rim to the middle of the cap (5911)
  const shut = new THREE.Group(), hung = new THREE.Group(), hose = new THREE.Group(); outlet.add(shut, hung, hose);
  { const k = cap(), c = -0.62, s = -0.78, q = (r, y) => [c * r, y, s * r]; cord(k, [q(0.0490, -0.0110), q(0.0640, -0.0210), q(0.0740, -0.0450), q(0.0660, -0.0730), q(0.0360, -0.0830), q(0.0080, -0.0800), q(0, -0.0735)]); shut.userData.parts = k.build(shut, 'sewerCap'); }
  // cap off: hangs by the same cord, face up, against the front of the adapter
  { const face = [0.104, -0.205, 0.012], tilt = new THREE.Matrix4().makeRotationZ(-0.10).multiply(new THREE.Matrix4().makeRotationX(Math.PI)), k = new Kit(), top = new THREE.Vector3(0, -0.0735, 0).applyMatrix4(tilt), mx = tilt.clone().setPosition(face[0] - top.x, face[1] - top.y, face[2] - top.z);
    for (const [m, gs] of cap().by) for (const g of gs) k.add(m, g, mx); cord(k, [[0.0490, -0.0110, 0.004], [0.0660, -0.0230, 0.006], [0.0760, -0.0600, 0.008], [0.0860, -0.1200, 0.010], [0.0990, -0.1750, 0.012], face]); hung.userData.parts = k.build(hung, 'sewerCapHanging'); }

  // adapter: bayonet collar over the lugs, swivel ring, 45° elbow, screw collar and band clamp on the hose
  const k = new Kit(), dir = new THREE.Vector3(-0.08, -0.72, -0.69).normalize(), bend = new THREE.Vector3(0, -0.125, 0), end = bend.clone().addScaledVector(dir, 0.082), along = (d) => bend.clone().addScaledVector(dir, d);
  k.add(M.abs, turned([[0.0440, -0.0800], [0.0565, -0.0800], [0.0565, -0.0800], [0.0600, -0.0765], [0.0600, -0.0765], [0.0600, -0.0325], [0.0600, -0.0325], [0.0585, -0.0305], [0.0585, -0.0305], [0.0503, -0.0305], [0.0503, -0.0400]], 44));
  for (const a of LUGS) { k.add(M.abs, slab(0.0100, 0.0210, 0.0270, 0.0022), round(0.0620, a, -0.0535)); for (const d of [0.52, 0.79, 1.05]) k.add(M.abs, slab(0.0040, 0.0400, 0.0060, 0.0015), round(0.0605, a + d, -0.0745)); }   // hook housings and finger grips
  k.add(M.absDull, turned([[0.0440, -0.0960], [0.0535, -0.0960], [0.0535, -0.0960], [0.0550, -0.0945], [0.0550, -0.0815], [0.0535, -0.0798], [0.0440, -0.0798]], 40));
  k.add(M.greyPipe, pipe(route([[0, -0.0880, 0], bend, along(0.075)], 0.085, 10), 0.0468, 30));
  const collar = (p, d) => { const m = stand(p, d); k.add(M.abs, turned([[0.0440, 0], [0.0510, 0], [0.0510, 0], [0.0530, 0.0020], [0.0530, 0.0300], [0.0510, 0.0325], [0.0510, 0.0325], [0.0420, 0.0325]], 36), m); for (let i = 0; i < 14; i++) k.add(M.abs, slab(0.0036, 0.0240, 0.0052, 0.0012, 0.0006), m.clone().multiply(round(0.0532, i / 14 * Math.PI * 2, 0.0042))); };
  const band = (p, d, spin) => { const m = stand(p, d, spin); k.add(M.zinc, turned([[0.0430, 0], [0.0452, 0], [0.0452, 0], [0.0452, 0.0110], [0.0452, 0.0110], [0.0430, 0.0110]], 36), m); k.add(M.zinc, slab(0.0080, 0.0126, 0.0200, 0.0020), m.clone().multiply(new THREE.Matrix4().makeTranslation(0.0478, -0.0008, 0))); k.add(M.zinc, rod(0.0038, 0.0080, 12), m.clone().multiply(stand([0.0485, 0.0055, 0.0095], [0, 0, 1]))); };
  collar(along(0.056), dir); band(along(0.0965), dir, 2.2);

  // hose: falls in a slack bow, lies on the ground in an easy S and ends in the elbow on the campground inlet
  const GY = 0.005 - at[1], R = 0.0428, lie = GY + R - 0.002, inlet = new THREE.Vector3(-0.56, GY, -1.62), head = inlet.clone().add(new THREE.Vector3(0, 0.104, 0)), into = new THREE.Vector3(-0.42, 0, -0.91).normalize(), stop = head.clone().addScaledVector(into, -0.078);
  const line = [end, along(0.20), [-0.040, -0.500, -0.390], [-0.052, -0.735, -0.545], [-0.066, lie + 0.018, -0.700], [-0.085, lie, -0.830], [-0.170, lie, -1.030], [-0.330, lie, -1.190], [-0.450, lie, -1.350], stop.clone().addScaledVector(into, -0.090).setY(lie + 0.030), stop].map((p) => (p.isVector3 ? p : new THREE.Vector3(...p)));
  const C = new THREE.CatmullRomCurve3(line, false, 'centripetal').getSpacedPoints(110); C.forEach((p) => { p.y = Math.max(p.y, lie); });
  k.add(hoseMat(0.0125), pipe(C, R, 22));
  { const back = into.clone().negate(), e = head; k.add(M.greyPipe, pipe(route([stop.clone().addScaledVector(into, -0.004), e, [e.x, GY + 0.030, e.z]], 0.062, 10), 0.0468, 30)); collar(stop.clone().addScaledVector(into, 0.026), back); band(stop.clone().addScaledVector(back, 0.0100), back, 1.2);
    k.add(M.absDull, turned([[0.0440, 0.0360], [0.0640, 0.0360], [0.0640, 0.0360], [0.0660, 0.0380], [0.0660, 0.0530], [0.0630, 0.0565], [0.0455, 0.0600]], 40), [inlet.x, GY, inlet.z]);                                          // rubber ring in the inlet
    k.add(M.wWhite, turned([[0.0605, -0.0300], [0.0605, 0.0385], [0.0605, 0.0385], [0.0590, 0.0400], [0.0530, 0.0400], [0.0530, 0.0400], [0.0530, 0.0100]], 36), [inlet.x, GY, inlet.z]); }                                          // 4" pipe standing out of the ground
  hose.userData.parts = k.build(hose, 'sewerHose');

  markDynamic(shut, hung, hose);
  const set = (on) => { shut.visible = !on; hung.visible = hose.visible = on; }; set(false);
  return { outlet, set, targets: [...fixed, ...shut.userData.parts, ...hung.userData.parts, ...hose.userData.parts] };
}
