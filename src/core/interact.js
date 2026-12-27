// Interaction registry: anything clickable registers here. Picking is done by
// raycasting from the mouse (orbit mode) or the screen-center crosshair (walk
// mode). Hover shows an outline + tooltip; click calls `action()`. Every
// interactable also appears in the HUD control list, grouped by `group`, so
// the whole rig can be operated from the panel too.
import * as THREE from 'three';

const entries = new Map();      // id -> entry
const listeners = new Set();    // UI refresh callbacks
let version = 0;

/**
 * Register an interactable.
 * @param {THREE.Object3D|THREE.Object3D[]} targets meshes/groups that are clickable
 * @param {object} o
 *   id       unique string (e.g. 'kitchen.burner.front')
 *   label    human label ('Front burner')
 *   group    HUD group ('Kitchen', 'Bath', 'Lights', 'Exterior', 'Truck', ...)
 *   action   () => void           — called on click / panel button
 *   state    () => string         — short state text ('On', 'Open 50%')
 *   verb     () => string         — hint for the tooltip ('Open', 'Turn on')
 *   enabled  () => boolean|string — false/explanation string to block with a reason
 *   around   [meshes]|() => […]   — parts set into it that are controls of their own: its outline goes round them too (outlined())
 *   extra    [{label, action}]    — extra panel buttons (e.g. awning In/Out, fan speed)
 */
export function registerInteractable(targets, o) {
  if (!o.id) throw new Error('interactable needs id');
  const list = Array.isArray(targets) ? targets : [targets];
  const entry = { group: 'Misc', verb: () => 'Use', state: () => '', enabled: () => true, extra: [], ...o, targets: list };
  for (const t of list) {
    t.traverse((m) => { m.userData.interactable = entry; });
    // remember where every group above it rests: a group that has moved from there belongs to this control (see owner())
    for (let p = t; p; p = p.parent) { (p.userData.controls ||= new Set()).add(entry); p.userData.rest ||= [...p.position, ...p.quaternion, ...p.scale]; }
  }
  entries.set(o.id, entry);
  changed();
  return entry;
}

/** What the outline goes round: the control's own parts and those set into it that are controls of their own (`around`, a list or a function): left out they were holes, and round every hole ran a line */
export const outlined = (e) => [...e.targets || [], ...(typeof e.around === 'function' ? e.around() : e.around || [])];

export function getInteractable(id) { return entries.get(id); }
export function allInteractables() { return [...entries.values()]; }
export function onInteractablesChanged(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function changed() { version++; for (const f of listeners) f(version); }

/** Activate by id (used by the HUD panel and scripted sequences). */
export function activate(id, extraIndex = -1) {
  const e = entries.get(id);
  if (!e) return false;
  const ok = e.enabled();
  if (ok !== true) { flash(typeof ok === 'string' ? ok : 'Not available right now'); return false; }
  if (extraIndex >= 0) e.extra[extraIndex].action(); else e.action();
  changed();
  return true;
}

let flashFn = () => {};
export function setFlashHandler(fn) { flashFn = fn; }
export function flash(msg, seconds) { flashFn(msg, seconds); }

const movedFromRest = (o) => { const r = o.userData.rest; if (!r) return false; const n = [...o.position, ...o.quaternion, ...o.scale]; return n.some((v, i) => Math.abs(v - r[i]) > 1e-3); };
/**
 * The control a hit mesh belongs to. Usually its own, but the back of an open door, its shelves or
 * the underside of a raised hood are separate meshes nobody registered: they ride on a group that has
 * moved from its resting place, so they belong to the control that moves it.
 */
export function owner(mesh) {
  if (mesh.userData.interactable) return mesh.userData.interactable;
  for (let p = mesh.parent; p; p = p.parent) {
    const c = p.userData.controls;
    if (!c || !movedFromRest(p)) continue;
    // several controls on one moving part (a door with a latch or a light on it): the part itself is the one with the biggest target
    let best = null, size = -1;
    for (const e of c) for (const t of e.targets) t.traverse?.((m) => { if (!m.geometry) return; if (!m.geometry.boundingSphere) m.geometry.computeBoundingSphere(); const r = m.geometry.boundingSphere?.radius || 0; if (r > size) { size = r; best = e; } });
    if (best) return best;
  }
  return null;
}

/** Picker bound to a renderer/camera. Created by app.js. */
export class Picker {
  constructor(app) {
    this.app = app;
    this.ray = new THREE.Raycaster();
    this.ray.far = 30;
    this.mouse = new THREE.Vector2();
  }
  /** quick: with the lists of the last picture (flatwalk.js), for the look that follows the mouse. A click asks the plain way: what is there right now */
  pick(ndcX, ndcY, quick = false) {
    const { camera, scene } = this.app;
    this.mouse.set(ndcX, ndcY);
    this.ray.setFromCamera(this.mouse, camera);
    this.ray.far = 60; // if you can see it and point at it, you can use it
    // the nearest thing that is there and can be seen; if it belongs to nothing, there is nothing to do here
    const counts = (h) => { const o = h.object, m = o.material; return !(!o.visible || o.userData.noPick || isHidden(o) || (m && m.transparent && m.opacity < 0.3 && !o.userData.interactable)); };
    let h = quick ? this.app.flat?.first(this.ray, counts) : undefined; if (h === undefined) h = this.ray.intersectObject(scene, true).find(counts) || null;
    if (h) { const e = owner(h.object); return e ? { entry: e, object: h.object, point: h.point, distance: h.distance } : null; }
    return null;
  }
}

function isHidden(o) {
  for (let p = o; p; p = p.parent) if (!p.visible) return true;
  return false;
}
