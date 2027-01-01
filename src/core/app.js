// The app: one object that everything else hangs on to (`app`): scene, camera, the rig's root, the kinds of view (orbit / walk / seat), the shared state of all parts, and the main loop.
// The work itself stands in modules of its own, each a function or two that gets `app`:
//   renderer.js  the renderer, pixels, drawing order      daylight.js   sun, sky and light of the hour       postchain.js  what is done to a picture before it is on the screen
//   lens.js      field of view, zoom, fisheye             input.js      keys, mouse, fingers, pointing       onfoot.js     walking through the rig
//   truckseat.js getting in and out of the truck          adapt.js      slow devices                         precompile.js shaders behind the loading screen
// main.js makes the one App there is and installs the rest (batches, light zones, mirrors …) on it. Names that begin with _ are for these modules, for ui/ and for tests, not for the parts of the rig.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CAMPER, TRUCK, VIEWS } from '../layout.js';
import { adapt, setLight } from './adapt.js';
import { tickActuators } from './anim.js';
import { attempt, beginAttempt } from './attempt.js';
import { setListenerZone, updateAudio } from './audio.js';
import { makeCollider } from './colliders.js';
import { buildDaylight, refreshEnvironment, setHour } from './daylight.js';
import { listenToKeys, listenToPointer, requestLock, updateHover } from './input.js';
import { Picker } from './interact.js';
import { fitLens, tellZoom } from './lens.js';
import { tickSignals } from './lights.js';
import { walk } from './onfoot.js';
import { buildPostChain } from './postchain.js';
import { bendAhead, precompile } from './precompile.js';
import { makeRenderer } from './renderer.js';
import { tickSystems } from './systems.js';
import { toggleTruckSeat, truckSeatAt } from './truckseat.js';
import { WALK } from './walker.js';

/** the orbit view: flattest angle (a touch above level with the point one turns round), lowest place of the camera in metres above the ground */
const FLAT = Math.PI * 0.495, LOWEST = 0.15;

export class App {
  constructor(container) {
    this.container = container;
    this.timer = new THREE.Timer();
    this.updaters = [];
    this.colliders = [];
    this.mode = 'orbit';
    // touch devices default to the 'mobile' preset (lower resolution, no AO/bloom/mirrors, 2k HDR)
    const wish = new URLSearchParams(location.search).get('q');
    this.isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
    this.quality = wish || (this.isTouch ? 'mobile' : 'high');
    beginAttempt(this.quality === 'mobile', !wish); if (attempt.small) this.quality = 'mobile';             // did the last one die while loading? is this an old computer?
    this.envSize = this.quality === 'mobile' ? 512 : 1024;
    this.lite = this.quality === 'low' || this.quality === 'mobile';
    this.time = 0; // seconds since start
    // Cross-module device bus: modules publish control APIs here by agreed id
    // (see docs/ARCHITECTURE.md "Device bus"). Always call with optional chaining.
    this.devices = {};
    // Truck → camper lighting harness (7-pin): truck writes, camper reads.
    this.vehicleLights = { running: false, brake: false, left: false, right: false, reverse: false, hazard: false };
    this.timeOfDay = 0.62; // 0 = midnight, 0.25 = sunrise, 0.5 = noon, 0.75 = sunset
    this._shadowClock = 0; // seconds since the sun's shadows were last drawn

    makeRenderer(this);

    // ---------- scene / camera ----------
    this.scene = new THREE.Scene();
    this.scene.fog = new THREE.FogExp2(0xb9c6d2, 0.0035);
    this._fog = this.scene.fog;
    this.camera = new THREE.PerspectiveCamera(55, container.clientWidth / container.clientHeight, 0.07, 4000); // near 7 cm: depth precision vs z-fighting
    this.camera.position.set(...VIEWS.exterior.pos);
    this.root = new THREE.Group(); // rig root (truck + camper) — physics will move this later
    this.root.name = 'rig';
    this.scene.add(this.root);
    // Truck and camper each have a frame of their own under it. Both stand at the origin as long as the camper rides on the truck; on its jacks the camper goes its own way (drive/loading.js)
    this.camper = new THREE.Group(); this.camper.name = 'camperFrame'; this.root.add(this.camper);
    this.truck = this.root;                                              // truck/index.js puts the truck's own group here

    this.addCollider(new THREE.Box3(new THREE.Vector3(-1000, -1, -1000), new THREE.Vector3(1000, 0, 1000)), { walkable: true, solid: false, name: 'ground' });      // the ground you walk on, whatever is seen there
    buildDaylight(this);
    buildPostChain(this);
    this.zoom = 1;          // >1 zooms in, <1 widens (fisheye past ~100°)
    this._applyFov();
    this._initOrbit();
    this.walk = { yaw: 0, pitch: 0, vel: new THREE.Vector3(), keys: {}, eye: WALK.eye, radius: WALK.radius, grounded: true, vy: 0 };      // on foot and in a seat: where you look, and how you stand (onfoot.js)
    listenToKeys(this);
    this.picker = new Picker(this);
    listenToPointer(this);

    window.addEventListener('resize', () => { this.resize(); if (this._frames) this.composer.render(0); });
    this.setTimeOfDay(this.timeOfDay);
  }

  /** 0..1 day fraction. Drives sun position, colors, exposure, env map. */
  setTimeOfDay(f) { setHour(this, f); }
  onTimeOfDay(fn) { (this._todListeners ||= []).push(fn); }
  onUpdate(fn) { this.updaters.push(fn); }
  /** fn(): truck or camper stands somewhere else than before, against each other (drive/loading.js calls framesMoved) */
  onFrames(fn) { (this._frameListeners ||= []).push(fn); }
  framesMoved() { for (const fn of this._frameListeners || []) fn(); }
  setLight(on) { setLight(this, on); }

  // ======================================================================
  // Kinds of view
  // ======================================================================
  _initOrbit() {
    const c = (this.orbit = new OrbitControls(this.camera, this.renderer.domElement));
    c.target.set(...VIEWS.exterior.target);
    c.enableDamping = true; c.dampingFactor = 0.08;
    c.minDistance = 0.4; c.maxDistance = 60;
    c.maxPolarAngle = FLAT;
    let was = 0; c.addEventListener('change', () => { const d = c.getDistance(); if (this.isTouch && was && Math.abs(d / was - 1) > 0.004) tellZoom(this); was = d; });      // pinching in the outside view
    c.update();
  }

  /**
   * One step of the orbit view, always above the ground: from below it cannot be seen, and half the picture was black (owner, 2026-12-26, in Explode "all the way flat"). Level with the point one turns round
   * is not enough of a limit, because that point sinks too: the wheel draws it to whatever the pointer is on, two fingers push it down. So where the camera would go under, the whole view rises with it: one
   * can still turn all the way flat, and distance and direction stay as the hand wants them. A point under the ground comes nearer along the line of sight, which does not change the picture.
   */
  _stepOrbit() {
    const o = this.orbit, t = o.target, p = this.camera.position, lift = (d) => { p.y += d; t.y += d; }; o.update();
    if (p.y < LOWEST) lift(LOWEST - p.y);
    if (t.y < 0) { const k = p.y / (p.y - t.y); if (k > 0.5 && k * p.distanceTo(t) > o.minDistance) t.lerpVectors(p, t, k); else lift(-t.y); }      // almost level it would come right up to the eye: then the view rises here too
  }

  /** Switch camera mode: 'orbit' | 'walk' | 'seat'. */
  setMode(mode, { pos, target } = {}) {
    this.mode = mode;
    this.orbit.enabled = mode === 'orbit';
    if (pos) this.camera.position.set(...pos);
    this._seat = mode === 'seat' ? truckSeatAt(this.camera.position) : null;
    if (mode === 'orbit') {
      if (target) this.orbit.target.set(...target);
      if (document.pointerLockElement) document.exitPointerLock();
    } else {
      const t = target ? new THREE.Vector3(...target) : this.camera.position.clone().add(new THREE.Vector3(1, 0, 0));
      const d = t.sub(this.camera.position).normalize();
      this.walk.yaw = Math.atan2(-d.x, -d.z);
      this.walk.pitch = Math.asin(THREE.MathUtils.clamp(d.y, -1, 1));
      this.walk.vy = 0;
      if (mode === 'walk') { this.walk.fresh = true; this.walk.feet = this.camera.position.y - this.walk.eye; this.walk.eyeNow = this.walk.eye; this.walk.lag = 0; this.walk.crouch = false; }
    }
    if (mode === 'orbit') this._homeDist = this.camera.position.distanceTo(this.orbit.target);      // what a click of the wheel goes back to
    if (mode === 'orbit') this.zoom = 1;   // orbit zooms by dollying; walk/seat zoom is the field of view
    if (this.zoom !== undefined) this._applyFov();
    this._onMode?.(mode);
  }

  setView(name) {
    const v = VIEWS[name];
    if (!v) return;
    this.setMode(v.mode, { pos: v.pos, target: v.target });
    if (v.mode === 'orbit') { this.camera.position.set(...v.pos); this.orbit.target.set(...v.target); this.orbit.update(); }
  }

  /** C while walking: crouch down (look under the table, into low cabinets); C again stands up. */
  toggleCrouch() { if (this.mode === 'walk') this.walk.crouch = !this.walk.crouch; }
  /** F: into the truck by the door you stand at, and out again */
  toggleTruckSeat() { toggleTruckSeat(this); }

  /** The Walk / Orbit button. Orbit remembers where you stood; walking again puts you back there, looking the same way. */
  toggleWalk() {
    const eye = this.walk.eye;
    const rig = new THREE.Vector3(0.6, 0, 0);
    if (this.mode === 'walk') {
      const p = this.camera.position, w = this.walk;
      this._stood = { pos: p.toArray(), feet: w.feet, eyeNow: w.eyeNow, crouch: w.crouch, yaw: w.yaw, pitch: w.pitch };
      this.setMode('orbit', { pos: [p.x, Math.max(p.y, 1.8), p.z], target: [rig.x, 1.6, rig.z] });
      this.orbit.target.set(rig.x, 1.6, rig.z); this.orbit.update();
      return;
    }
    if (this._stood) {
      const { pos, yaw, pitch, ...rest } = this._stood; this.setMode('walk', { pos }); Object.assign(this.walk, rest, { yaw, pitch, lag: 0, vy: 0 }); requestLock(this); return;
    }
    const p = this.camera.position.clone();
    const I = CAMPER.interior;
    const inCamper = p.x > I.xRear && p.x < I.xFront && Math.abs(p.z) < I.zRight && p.y > CAMPER.floorY && p.y < CAMPER.ceilingY;
    let pos;
    if (inCamper) pos = [p.x, CAMPER.floorY + eye, p.z];
    else {
      const flat = new THREE.Vector3(p.x - rig.x, 0, p.z - rig.z);
      let d = flat.length();
      if (d < 4.5) d = 4.5; if (d > 12) d = 9;
      flat.setLength(d).add(rig);
      pos = [flat.x, eye, flat.z];
    }
    this.setMode('walk', { pos, target: [rig.x, 1.5, rig.z] });
    this.walk.feet = pos[1] - eye;
    requestLock(this);
  }

  /** Where you begin: on foot, a few steps off the driver's rear corner, looking at the rig (user). */
  startWalking() {
    this.setMode('walk', { pos: [-4.6, this.walk.eye, -4.9], target: [0.5, 1.75, 0] }); this.walk.feet = 0;
  }

  /** Register a box to walk on or against (colliders.js) */
  addCollider(box, opts) { const c = makeCollider(box, opts); this.colliders.push(c); return c; }

  // ======================================================================
  // Size and loop
  // ======================================================================
  resize() {
    this.sharp?.hide();
    const w = this.container.clientWidth, h = this.container.clientHeight;
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix();
    // The canvas keeps its full resolution; only the internal render targets scale (this._pr).
    // Resizing a canvas clears it, so resizing it to adapt quality showed a black frame each time.
    this.renderer.setPixelRatio(this._prMax);
    this.renderer.setSize(w, h);
    this.composer.setPixelRatio(this._pr * (this._boost || 1));
    this.composer.setSize(w, h);
    if (this.zoom !== undefined) this._applyFov();
  }

  _applyFov() { fitLens(this); }
  bendAhead(o) { return bendAhead(this, o); }
  precompile() { return precompile(this); }      // scripts that only want the rig stop here (scripts/buildprof.mjs, geohash.mjs)
  _updateWalk(dt) { walk(this, dt); }
  _governRes(dt) { adapt(this, dt); }      // a measurement puts nothing in its place

  /** the room you are in, for sounds and reflections. The light's own test knows the camper's shape: a plain box took the driver's seat, under the cabover, for the kitchen */
  _listenerZone() {
    const p = this.camera.position; if (this.zoneOf) return ['outside', 'camper', 'cab'][this.zoneOf(p)] ?? 'outside';
    const I = CAMPER.interior;
    if (p.x > I.xRear && p.x < CAMPER.noseTipX && Math.abs(p.z) < CAMPER.halfWidth && p.y > CAMPER.floorY && p.y < CAMPER.roofY) return 'camper';
    if (p.x > TRUCK.cabBackX && p.x < TRUCK.windshieldBase.x && Math.abs(p.z) < TRUCK.bodyHalfWidthFront && p.y > TRUCK.rideHeight.cabFloor && p.y < TRUCK.roofY) return 'cab';
    return 'outside';
  }

  start() {
    this._homeDist ||= this.camera.position.distanceTo(this.orbit.target);
    // A phone's screen may ask for 120 pictures a second. Drawing them all makes heat, and after a few seconds the chip is slowed down to a third (owner's iPhone, 2026-12-25: 14 ms a picture, then 40 to 60).
    // Sixty are enough; what a screen of 60 or 90 asks for is drawn as before
    const calm = this.quality === 'mobile' ? 0.010 : 0; let before = -1;
    const loop = (now = 0) => {
      if (calm && now / 1000 - before < calm) { requestAnimationFrame(loop); return; } before = now / 1000;
      this.timer.update();
      const rawDt = this.timer.getDelta(), dt = Math.min(0.05, rawDt);
      this.time += dt;
      const moving = this.moving = tickActuators(dt); if (moving) this._stirred = true;
      this._shadowClock += dt;
      if (((moving || this._shadowDirty) && !(this.drive?.on && this._shadowClock < 0.05)) || this._shadowClock > 5) {      // on the road twenty times a second is enough: it is the whole rig once more
        this.renderer.shadowMap.needsUpdate = true; this._shadowDirty = false; this._shadowClock = 0; }
      for (let i = 0; i < this.updaters.length; i++) {
        // one part that fails must not stop the picture for all the others: it is reported as any error is, and not asked again
        try { this.updaters[i](dt, this.time); } catch (e) { this.updaters.splice(i--, 1); (globalThis.reportError || console.error)(e); }
      }
      tickSignals();
      tickSystems(dt, { sunElevation: this.sunElevation });
      if (this.mode === 'orbit') this._stepOrbit(); else this._updateWalk(dt);
      this.drive?.look(dt);                                  // drive/drive.js: the view from behind the truck, and the world's place under the standing rig
      setListenerZone(this._listenerZone());
      updateAudio(this.camera);
      updateHover(this);
      refreshEnvironment(this);
      this.mainDepth = this.composer.readBuffer.depthTexture;             // the RenderPass draws into this buffer in this frame; the passes after it read its depth
      if (this.gtao && this.gtao.depthTexture !== this.mainDepth) this.gtao.depth = this.mainDepth;
      // a picture that cannot be drawn is reported and left out; the next one is asked for in any case. (One such fault, a list with an old length, once froze the whole page)
      try {
      this.beforeFrame?.();                                  // fastpath.js
      const rests = this.still?.rest(); if (this.holding) { /* precompile.js, armBend: the last picture stays */ } else if (!this.sharp?.step(rests) && !rests) { this.composer.render(dt); this.still?.after(); }      // still.js: nothing has changed, the last picture stays; sharp.js: it is drawn once more in the screen's full resolution
      } catch (e) { this.faults = (this.faults || 0) + 1; this.renderer.setRenderTarget(null); if (this.faults < 6) (globalThis.reportError || console.error)(e); }
      this._governRes(rawDt);
      this._frames = (this._frames || 0) + 1;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}
