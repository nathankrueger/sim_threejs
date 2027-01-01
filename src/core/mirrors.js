// Real mirrors. A mirror made from mat('mirror') only reflects the outdoor
// environment map, so the bathroom mirror showed the forest. installMirrors()
// finds every mesh using the 'mirror' material and puts a planar Reflector on
// its +Z face, parented to the mesh so it follows doors as they swing or
// slide. Each mirror re-renders the scene from the reflected camera at most
// once per frame, only when it is on screen and the camera is close.
import * as THREE from 'three';
import { colliderBox } from './colliders.js';
import { likeScene } from './sceneformat.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

export const mirrorState = { frozen: false, depth: 0, list: [] };
/** On the road what a mirror shows changes with every picture though eye and glass stand still: there the ones in sight take turns, one a picture (each draws the whole landscape once more). null: not on the road */
const turns = { frame: -1, now: new Map(), before: new Map(), next: null };
function myTurn(app, mirror, last, eye, seen) {
  if (!app.drive?.on || app.mode === 'walk' || app.mode === 'orbit') return null; const f = app._frames || 0;
  if (f !== turns.frame) { turns.frame = f; [turns.before, turns.now] = [turns.now, turns.before]; turns.now.clear(); turns.next = null; let old = Infinity; for (const [m, l] of turns.before) if (l < old) { old = l; turns.next = m; } }
  turns.now.set(mirror, last); if (last < 0 || f - last > 30 || Math.hypot(eye[12] - seen[12], eye[13] - seen[13], eye[14] - seen[14]) > 0.03) return true; return turns.next === mirror;
}

/**
 * A planar mirror w × h (local XY plane, reflective side toward +Z).
 * The reflection is sampled by SCREEN position (the reflected camera sees what the main camera would),
 * so its texture has to match the screen's resolution, whatever the mirror's own size. Only the part of
 * the screen the mirror covers is actually drawn (scissor), which keeps small mirrors cheap.
 */
function makeMirror(app, w, h, { tint = 0x7a8080, maxDist = 6, shader = undefined } = {}) {
  const m = new Reflector(new THREE.PlaneGeometry(w, h), { textureWidth: 64, textureHeight: 64, color: tint, clipBias: 0.002, multisample: 4, ...(shader && { shader }) });
  m.name = 'mirrorReflector';
  const render = m.onBeforeRender, rt = likeScene(app.renderer, m.getRenderTarget()), wp = new THREE.Vector3(), c = new THREE.Vector3();
  let lastFrame = -1, drawn = -1e9, onTruck = null; const seen = new Float64Array(35), LENS = [0, 8, 9];      // width of the view and where its middle lies (sharp.js draws parts of it)
  // A mirror that is not drawn for this view must not show the picture of an earlier one (the fridge kept showing the forest after the shades were
  // closed: user). Seen in another mirror or in a light probe, or from too far away, it is a plain dark surface.
  const plain = new THREE.DataTexture(new Uint8Array(shader ? [0, 0, 0, 255] : [5, 5, 5, 255]), 1, 1), pic = m.material.uniforms.tDiffuse; plain.needsUpdate = true;
  m.onBeforeRender = function (renderer, scene, camera) {
    // once per frame (outline passes render the scene again), never recursively, never while the probes
    // capture, and only when close enough to matter
    if (mirrorState.frozen || mirrorState.depth > 0) { pic.value = plain; return; }
    const f = app._frames || 0;
    if (f === lastFrame) { pic.value = rt.texture; return; }
    this.getWorldPosition(wp);
    const far = wp.distanceTo(camera.position); if (shader) m.material.uniforms.color.value.setScalar(1 - THREE.MathUtils.smoothstep(far, maxDist - 0.8, maxDist));
    if (far > maxDist) { pic.value = plain; return; }
    // hidden: a dark surface, never the picture of an earlier place. The walls and shut doors you cannot walk through hide a mirror in the camper. The truck's own hang
    // behind its windows, whose doors are such a wall too: from the driver's seat they stayed black or showed what they had shown outside
    if (onTruck === null) { onTruck = false; for (let q = this; q; q = q.parent) if (q.name === 'truck') onTruck = true; }
    if (onTruck ? app.zoneOf?.(camera.position) === 1 : occluded(app, camera.position, wp)) { pic.value = plain; return; }
    pic.value = rt.texture;
    // nothing has moved and you stand still: the last picture is still right. The moment anything moves it is drawn again: only the part of the screen
    // under the glass is ever filled in, so an older picture seen from a new place showed leftover memory in neon colours (user)
    const e = camera.matrixWorld.elements, g = this.matrixWorld.elements, lens = camera.projectionMatrix.elements, now = performance.now(); let same = !app.moving && now - drawn < 700;
    for (let i = 0; i < 16 && same; i++) if (Math.abs(e[i] - seen[i]) > 1e-5 || Math.abs(g[i] - seen[i + 16]) > 1e-5) same = false;
    for (let i = 0; i < 3; i++) if (lens[LENS[i]] !== seen[32 + i]) same = false;
    { const mine = myTurn(app, this, lastFrame, e, seen); if (mine !== null) same = !mine; } if (same) return;
    seen.set(e); seen.set(g, 16); for (let i = 0; i < 3; i++) seen[32 + i] = lens[LENS[i]]; drawn = now;
    lastFrame = f;
    const buf = app.composer.readBuffer, W = buf.width, H = buf.height;
    if (rt.width !== W || rt.height !== H) rt.setSize(W, H);
    let x0 = 1, x1 = -1, y0 = 1, y1 = -1, wide = false;         // mirror's extent on screen; the reflected camera is flipped left-right
    for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { c.set(sx * w / 2, sy * h / 2, 0).applyMatrix4(this.matrixWorld).applyMatrix4(camera.matrixWorldInverse); if (c.z > -camera.near) wide = true; c.applyMatrix4(camera.projectionMatrix); x0 = Math.min(x0, -c.x); x1 = Math.max(x1, -c.x); y0 = Math.min(y0, c.y); y1 = Math.max(y1, c.y); }
    if (wide) { x0 = -1; x1 = 1; y0 = -1; y1 = 1; }
    const px = (v, n) => Math.min(n, Math.max(0, Math.round((v * 0.5 + 0.5) * n))), X0 = Math.max(0, px(x0, W) - 2), Y0 = Math.max(0, px(y0, H) - 2);
    rt.scissorTest = true; rt.scissor.set(X0, Y0, Math.min(W, px(x1, W) + 2) - X0, Math.min(H, px(y1, H) + 2) - Y0);
    mirrorState.depth++;
    try { render.call(this, renderer, scene, camera); } finally { mirrorState.depth--; }
  };
  mirrorState.list.push(m);
  return m;
}

/**
 * A mirror that bulges toward you (radius R of its curve): the lower glass of the tow mirrors. It shows more, and all of it smaller. Its picture is what an eye behind the glass sees through it: a flat
 * mirror's eye lies as far behind it as you stand before it (d), a convex one's R / (R + 2 d) times as far. So the scene is drawn from there, through a view that just fits the glass, into a picture of its
 * own, and laid on it with the shader of the flat ones. mesh: a pane in its local XY plane, facing +Z, w x h
 */
export function convexMirror(app, mesh, w, h, { R = 0.55, maxDist = 6, size = 768 } = {}) {
  const S = Reflector.ReflectorShader, mat = new THREE.ShaderMaterial({ name: S.name, uniforms: THREE.UniformsUtils.clone(S.uniforms), fragmentShader: S.fragmentShader, vertexShader: S.vertexShader }), was = mesh.material;
  const rt = likeScene(app.renderer, new THREE.WebGLRenderTarget(size, Math.round(size * h / w / 8) * 8, { samples: 4 })), cam = new THREE.PerspectiveCamera(), plain = new THREE.DataTexture(new Uint8Array([5, 5, 5, 255]), 1, 1), pic = mat.uniforms.tDiffuse; plain.needsUpdate = true;
  const C = new THREE.Vector3(), n = new THREE.Vector3(), E = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), v = new THREE.Vector3(), M = new THREE.Matrix4(); let lastFrame = -1, drawn = -1e9; const seen = new Float64Array(32);
  mat.uniforms.color.value = new THREE.Color(0xb4b8b6); mat.uniforms.textureMatrix.value = new THREE.Matrix4(); mesh.material = mat; mesh.userData.noMerge = mesh.userData.noBatch = true; mesh.userData.flatMaterial = was;
  mesh.onBeforeRender = function (renderer, scene, camera) {
    if (mirrorState.frozen || mirrorState.depth > 0) { pic.value = plain; return; }
    const f = app._frames || 0; if (f === lastFrame) { pic.value = rt.texture; return; }
    this.getWorldPosition(C); n.set(0, 0, 1).transformDirection(this.matrixWorld); E.setFromMatrixPosition(camera.matrixWorld); const d = v.subVectors(E, C).dot(n);
    if (d < 0.01 || C.distanceTo(E) > maxDist || app.zoneOf?.(camera.position) === 1) { pic.value = plain; return; }
    pic.value = rt.texture; const e = camera.matrixWorld.elements, g = this.matrixWorld.elements, now = performance.now(); let same = !app.moving && now - drawn < 700;
    for (let i = 0; i < 16 && same; i++) if (Math.abs(e[i] - seen[i]) > 1e-5 || Math.abs(g[i] - seen[i + 16]) > 1e-5) same = false;
    { const mine = myTurn(app, this, lastFrame, e, seen); if (mine !== null) same = !mine; } if (same) return; seen.set(e); seen.set(g, 16); drawn = now; lastFrame = f;
    // the eye behind the glass: as far to the side of its middle and behind it as yours, times k
    const k = R / (R + 2 * d); cam.position.copy(v).addScaledVector(n, -2 * d).multiplyScalar(k).add(C); Y.set(0, 1, 0).transformDirection(this.matrixWorld); X.crossVectors(Y, n);      // not the glass's own x: the driver's mirror is the other one turned inside out
   
    M.makeBasis(v.copy(X).negate(), Y, E.copy(n).negate()); cam.quaternion.setFromRotationMatrix(M); cam.updateMatrixWorld();      // it looks straight out through the glass; the view reaches from edge to edge of it, and begins at the glass
    const off = v.subVectors(C, cam.position), near = off.dot(n), a = -off.dot(X), b = off.dot(Y), far = camera.far; cam.near = near * 1.0; cam.far = far;
    cam.projectionMatrix.makePerspective(a - w / 2, a + w / 2, b + h / 2, b - h / 2, near, far, cam.coordinateSystem, cam.reversedDepth); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
    mat.uniforms.textureMatrix.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse).multiply(this.matrixWorld);
    const target = renderer.getRenderTarget(), auto = renderer.shadowMap.autoUpdate; mirrorState.depth++; this.visible = false; renderer.shadowMap.autoUpdate = false;
    try { renderer.setRenderTarget(rt); renderer.state.buffers.depth.setMask(true); if (renderer.autoClear === false) renderer.clear(); renderer.render(scene, cam); } finally { renderer.shadowMap.autoUpdate = auto; renderer.setRenderTarget(target); this.visible = true; mirrorState.depth--; }
    if (camera.viewport !== undefined) renderer.state.viewport(camera.viewport);
  };
  mirrorState.list.push(mesh); return mesh;
}

// Line of sight against the walk colliders (walls, closed doors): ~100 box tests, far cheaper than a render.
const _ray = new THREE.Ray(), _hit = new THREE.Vector3(), _grow = new THREE.Box3();
function occluded(app, from, to) {
  const dist = from.distanceTo(to);
  _ray.origin.copy(from); _ray.direction.subVectors(to, from).normalize();
  for (const c of app.colliders || []) {
    if (!c.solid || (c.enabled && !c.enabled())) continue;
    const b = colliderBox(c);
    if (b.containsPoint(from)) continue;
    if (_grow.copy(b).expandByScalar(0.06).containsPoint(to)) continue;   // the wall the mirror hangs on
    if (_ray.intersectBox(b, _hit) && _hit.distanceTo(from) < dist - 0.1) return true;
  }
  return false;
}

const GLASS = 8;   // layer: what black glass shows. Cabin only, a fraction of the scene's draw calls
/**
 * Black glass (fridge doors, 3108 and 6518): a faint but sharp reflection, stronger at a glancing angle.
 * It renders the cabin alone: interior parts, its walls and ceiling, the photo outside and the lamps.
 */
export function darkGlass(app, w, h, { strength = 0.085, maxDist = 6 } = {}) {
  const S = Reflector.ReflectorShader, shader = { name: 'DarkGlass', uniforms: THREE.UniformsUtils.clone(S.uniforms),
    vertexShader: S.vertexShader.replace('varying vec4 vUv;', 'varying vec4 vUv;\nvarying vec3 vEye;\nvarying vec3 vN;').replace('vUv = textureMatrix', 'vEye = - ( modelViewMatrix * vec4( position, 1.0 ) ).xyz; vN = normalMatrix * vec3( 0.0, 0.0, 1.0 );\n\t\t\tvUv = textureMatrix'),
    fragmentShader: `uniform vec3 color; uniform sampler2D tDiffuse; varying vec4 vUv; varying vec3 vEye; varying vec3 vN;
      #include <logdepthbuf_pars_fragment>
      void main() {
        #include <logdepthbuf_fragment>
        float c = clamp( dot( normalize( vEye ), normalize( vN ) ), 0.0, 1.0 ), f = ${strength.toFixed(3)} + ${(1 - strength).toFixed(3)} * pow( 1.0 - c, 5.0 );
        gl_FragColor = vec4( texture2DProj( tDiffuse, vUv ).rgb * f * color, 1.0 );
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` };
  const m = makeMirror(app, w, h, { maxDist, shader }); m.name = 'darkGlass'; { const own = m.getReflectionCamera; m.getReflectionCamera = function (c) { const k = own.call(this, c); k.layers.set(GLASS); return k; }; } m.userData.noPick = m.userData.noMerge = true;
  if (!app._glassMarks) { app._glassMarks = true; let t = 1e9; app.onUpdate((dt) => { if ((t += dt) < 3) return; t = 0; markGlass(app); }); }
  return m;
}
function markGlass(app) {
  const inside = app.root.getObjectByName('camperInterior');
  inside?.traverse((o) => { if (o.isMesh && o.name !== 'darkGlass' && o.name !== 'mirrorReflector') o.layers.enable(GLASS); });      // a mirror seen in the glass shows its dark backing: what it would show is the dark fridge itself. Its own picture is not drawn there, and came out as a pale grey sheet
  // The entry door, the screens and the windows with their shades belong to the outside parts but close the room off: without them the glass showed the
  // forest behind them (user). Everything of the shell that reaches into the living space counts; merged parts have no names to go by.
  const room = new THREE.Box3(new THREE.Vector3(-2.24, 1.32, -1.24), new THREE.Vector3(3.30, 3.42, 1.24)), b = new THREE.Box3(), inv = app.root.matrixWorld.clone().invert(), m4 = new THREE.Matrix4();
  app.root.getObjectByName('camperExterior')?.traverse((o) => { if (!o.isMesh || o.userData.glassSeen || !o.geometry?.attributes?.position) return; o.userData.glassSeen = true; if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); if (b.copy(o.geometry.boundingBox).applyMatrix4(m4.multiplyMatrices(inv, o.matrixWorld)).intersectsBox(room)) o.layers.enable(GLASS); });
  app.scene.traverse((o) => { if (o.isLight || /^(innerWall|ceiling|nose(Upper|Lower)|photoSky|photoGround|entryDoor)/.test(o.name)) o.layers.enable(GLASS); });   // every light: a different light count would recompile the shaders
}

/** Replace every mat('mirror') surface under root with a real mirror. */
export function installMirrors(app, root = app.root) {
  const found = [];
  root.traverse((o) => {
    if (!o.isMesh || o.name === 'mirrorReflector') return;
    const mm = Array.isArray(o.material) ? o.material : [o.material];
    if (mm.some((x) => x && x.name === 'mirror')) found.push(o);
  });
  let n = 0;
  for (const o of found) {
    const g = o.geometry; if (!g) continue;
    g.computeBoundingBox();
    const b = g.boundingBox, sz = b.getSize(new THREE.Vector3());
    if (sz.x < 0.05 || sz.y < 0.05) continue;
    const inset = sz.z > 0.004 ? 0.004 : 0;      // rounded edges of a slab mirror
    // the reflector lays its tint over the picture (0.5 in linear light = nothing taken away): silvered glass keeps nine tenths, with the usual trace of green. In 3073 and 3074 a wall is as light in the mirror as beside it
    const r = makeMirror(app, sz.x - inset * 2, sz.y - inset * 2, { tint: 0xb4b8b6 });
    r.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, b.max.z + 0.002);
    o.add(r);
    // the glass edge / backing: dark silvered glass instead of a forest-reflecting chrome
    o.material = new THREE.MeshStandardMaterial({ color: 0x5d6664, metalness: 0.6, roughness: 0.25, name: 'mirrorEdge' });
    // the reflector takes clicks for whatever the mirror belonged to
    if (o.userData.interactable) r.userData.interactable = o.userData.interactable;
    n++;
  }
  root.traverse((o) => { const q = o.userData.convex; if (q && !o.userData.flatMaterial) { convexMirror(app, o, q.w, q.h, { R: q.R }); n++; } });
  console.info(`[mirrors] ${n} mirror surface(s) made reflective`);
  return n;
}
