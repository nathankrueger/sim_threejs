// The phone version on a diet. An iPhone closes a page that holds more than about a gigabyte ("a problem repeatedly occurred"); the full rig needed
// that and more: prints up to 4096 pixels wide for things a few centimetres long, and every picture and every mesh kept twice, once in the page and
// once on the graphics chip.
//   shrinkTextures   before anything is drawn: pictures are scaled to what a phone can show
//   releaseCopies    once everything is on the chip: the page's own copies are let go
//   watchContext     (every device) if the graphics are taken away, the page loads itself again
import * as THREE from 'three';
import { attempt, stage } from './attempt.js';
import { trueSize, painted } from './smallcanvas.js';

const SLOTS = ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'bumpMap', 'aoMap', 'emissiveMap', 'alphaMap', 'clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap', 'specularIntensityMap', 'sheenColorMap'];
const eachTexture = (root, f) => { const seen = new Set(); root.traverse((o) => { for (const m of [].concat(o.material || [])) for (const k of SLOTS) { const t = m[k]; if (t?.isTexture && !seen.has(t)) { seen.add(t); f(t, k); } } }); };
const isCanvas = (i) => typeof HTMLCanvasElement !== 'undefined' && i instanceof HTMLCanvasElement, isImage = (i) => isCanvas(i) || (typeof HTMLImageElement !== 'undefined' && i instanceof HTMLImageElement) || (typeof ImageBitmap !== 'undefined' && i instanceof ImageBitmap);

export const PICTURE = () => 640 * 1024 >> attempt.level;
/** Pictures that show something (colour, print, light) keep more pixels than those that only shape a surface. Screens that are redrawn stay as they are. */
export function shrinkTextures(root, { picture = PICTURE(), surface = 256 * 1024 >> attempt.level } = {}) {
  const live = new Set(), role = new Map(); let before = 0, after = 0;
  eachTexture(root, (t, k) => { const s = t.source; if (t.userData.live || t.userData.whole) live.add(s); if (!isImage(s.data)) return; const pic = k === 'map' || k === 'emissiveMap' || k === 'alphaMap'; role.set(s, { pic: pic || role.get(s)?.pic, list: [...(role.get(s)?.list || []), t] }); });
  for (const [s, { pic, list }] of role) {
    const i = s.data, [w, h] = trueSize(i), cap = pic ? picture : surface; before += w * h; if (live.has(s) || w * h <= cap) { after += w * h; continue; }
    const k = Math.sqrt(cap / (w * h)), pot = (n) => (THREE.MathUtils.isPowerOfTwo(n) ? THREE.MathUtils.floorPowerOfTwo(Math.max(4, n * k * 1.2)) : Math.max(4, Math.round(n * k)));
    const c = document.createElement('canvas'); c.width = pot(w); c.height = pot(h); const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(i, 0, 0, c.width, c.height);
    for (const t of list) t.dispose();                    // the chip may hold it already, at its old size: a smaller copy written into that place covers only a corner of it (user, iPhone: "white band", the forest's sky lying on the ground)
    s.data = c; s.needsUpdate = true; for (const t of list) t.needsUpdate = true; if (isCanvas(i)) i.width = i.height = 0; after += c.width * c.height;
  }
  console.info(`[slim] pictures ${(before * 5.33 / 1e6).toFixed(0)} -> ${(after * 5.33 / 1e6).toFixed(0)} MB`);
}

/** A part of the rig stands: its painted pictures go to the graphics chip at once and the page lets go of them, instead of keeping all of them until the end (200 MB at the very moment
 *  when the shapes need the most, where older phones closed the page). In the place of each stays a thumbnail: should somebody later make a texture of another kind of it after all, it
 *  would be blurred, not black (`window.__late` counts them; scripts/release-check.mjs wants none). */
const gone = new WeakSet();
export function sendPictures(app) {
  // counted by canvas, not by three's `source`: two textures painted on one canvas have two of those, and the second found it empty (the stripes' relief, 2026-12-26)
  const by = new Map(), live = new Set(); eachTexture(app.root, (t) => { const s = t.source, c = s.data; if (t.userData.live) live.add(c); if (isCanvas(c) && !gone.has(s)) (by.get(c) || by.set(c, []).get(c)).push(t); }); let n = 0;
  for (const [c, list] of by) { const [w, h] = trueSize(c); if (live.has(c) || w * h < 16384) continue; painted(c); try { for (const t of list) app.renderer.initTexture(t); } catch { continue; }
    const q = document.createElement('canvas'), k = 64 / Math.max(w, h); q.full = true; q.width = Math.max(1, Math.round(w * k)); q.height = Math.max(1, Math.round(h * k)); q.getContext('2d').drawImage(c, 0, 0, q.width, q.height); for (const t of list) { t.source.data = q; gone.add(t.source); } c.width = c.height = 0; n++; }
  return n;
}
if (typeof window !== 'undefined') window.__late = () => { let n = 0; const seen = new Set(); eachTexture(window.__app.scene, (t) => { if (seen.has(t)) return; seen.add(t); if (gone.has(t.source) && t.version > 0 && window.__app.renderer.properties.get(t).__version !== t.version) n++; }); return n; };

// Surfaces whose relief you see from where you stand; on everything else a phone gets the plain version. Each combination of features is a shader of
// its own, and compiling a hundred and fifty of them was most of the wait (and of the memory) on a phone.
const RELIEF = /greystokes|wallpaper|carpet|counter|vinyl|felt|leather|duvet|linen|towel|cushion|photo|paint|pizza|pepperoni|tread|sidewall/i, GLOSS = /paint|glass|acrylic/i;
export function plainMaterials(root) {
  const seen = new Set();
  root.traverse((o) => { for (const m of [].concat(o.material || [])) {
    if (!m.isMeshStandardMaterial || seen.has(m)) continue; seen.add(m);
    if (m.userData.ownShader || (m.userData.room !== undefined && !/^valance/.test(m.name))) continue;            // has a shader of its own (paint, gelcoat, cut-outs …): leave it alone
    if (!RELIEF.test(m.name)) for (const k of ['normalMap', 'bumpMap', 'roughnessMap', 'metalnessMap', 'aoMap']) m[k] = null;
    for (const k of ['clearcoatMap', 'clearcoatNormalMap', 'clearcoatRoughnessMap', 'specularIntensityMap', 'sheenColorMap']) if (m[k]) m[k] = null;
    if (m.isMeshPhysicalMaterial && !GLOSS.test(m.name)) { m.clearcoat = 0; m.sheen = 0; m.iridescence = 0; m.anisotropy = 0; }
    m.needsUpdate = true;
  } });
  console.info(`[slim] ${seen.size} materials`);
}

/** For warmUp(): as soon as every texture made from a picture is on the chip, the page's own copy of it goes. Waiting with that until the end meant that a
 *  phone held everything twice just when it needed most. */
export function freeAsSent(app) {
  const left = new Map(), live = new Set(); eachTexture(app.scene, (t) => { const c = t.source.data; if (t.userData.live) live.add(c); left.set(c, (left.get(c) || 0) + 1); });
  return (t) => { const c = t.source.data, n = (left.get(c) || 0) - 1; left.set(c, n); if (n === 0 && !live.has(c) && isCanvas(c) && c.width * c.height > 65536) c.width = c.height = 0; };
}

/** Everything the chip needs is put there now, then the copies in the page go. Moving geometry and live screens keep theirs. */
export function releaseCopies(app) {
  const r = app.renderer, big = [], live = new Set(); let px = 0, bytes = 0;
  eachTexture(app.scene, (t) => { if (t.userData.live) live.add(t.source); });
  eachTexture(app.scene, (t) => { if (!t.image || live.has(t.source)) return; try { r.initTexture(t); } catch { return; } if (isCanvas(t.source.data) && t.source.data.width * t.source.data.height > 65536) big.push(t.source); });
  for (const s of new Set(big)) { px += s.data.width * s.data.height; s.data.width = s.data.height = 0; }
  const drop = function () { bytes += this.array.byteLength; this.array = new this.array.constructor(0); };
  app.root.traverse((o) => { if (!o.isMesh || !/^(merged|bay_)/.test(o.name)) return; for (const [k, a] of Object.entries(o.geometry.attributes)) if (k !== 'position' && a.isBufferAttribute && !a.isInterleavedBufferAttribute && a.array.length) a.onUpload(drop); });
  console.info(`[slim] released ${(px * 4 / 1e6).toFixed(0)} MB of pictures`);
}

/**
 * A page that is left or loaded again lets go of everything at once. The browser keeps the old page's memory until it gets round to tidying up, and by then the new one is half built:
 * the peak was 2.1 GB instead of 1.4, and an iPhone closed the page in the middle of "Warming up" (user). When the address is opened once more, Safari even keeps the whole old page
 * for the Back button. Lists of numbers are taken apart by hand, pictures closed, the chip given back; whoever does go back gets the page loaded afresh, at the place they left.
 */
export function letGoOnLeave(app) {
  addEventListener('pageshow', (e) => { if (e.persisted && app.left) location.reload(); });
  addEventListener('pagehide', () => {
    if (app.left) return; app.left = true; const r = app.renderer, seen = new Set();
    const drop = (a) => { const b = a?.buffer; if (!b || seen.has(b) || !(b instanceof ArrayBuffer)) return; seen.add(b); try { b.transfer?.(0); } catch { /* in use by another thread */ } };
    const shape = (g) => { if (!g || seen.has(g)) return; seen.add(g); for (const q of [g.index, ...Object.values(g.attributes || {})]) drop(q?.data?.array ?? q?.array); };
    const picture = (t) => { const i = t?.source?.data; if (!i || seen.has(i)) return; seen.add(i); try { if (isCanvas(i)) i.width = i.height = 0; else if (i.close) i.close(); else if (i.data) drop(i.data); else if (Array.isArray(i)) for (const q of i) drop(q?.data); } catch { /* gone already */ } };
    const all = (o) => {
      shape(o.geometry); drop(o.instanceMatrix?.array); drop(o.instanceColor?.array);
      for (const m of [].concat(o.material || [])) { for (const k in m) if (m[k]?.isTexture) picture(m[k]); if (m.uniforms) for (const k in m.uniforms) if (m.uniforms[k]?.value?.isTexture) picture(m.uniforms[k].value); }
    };
    try { r.setAnimationLoop(null); for (const root of [app.scene, app.envScene]) root?.traverse(all); } catch { /* what is left goes with the page */ }
    try { app.gi?.letGo?.(drop); r.forceContextLoss(); r.domElement.width = r.domElement.height = 1; } catch { /* no chip any more */ }
  });
}

/**
 * The system can take the graphics away: a phone in the background, a computer whose graphics driver was restarted or updated, or that slept. What the batches and patches had put on the chip
 * is gone then, and the page's own copies went long ago, so the page is loaded again, at the place where you were. Not while nobody looks: then as soon as somebody does. Taken away while loading
 * or within 20 s of opening, it was too much for the device: that visit counts as failed, so the next one asks for less, and says so in the end (attempt.js).
 */
export function watchContext(app) {
  app.renderer.domElement.addEventListener('webglcontextlost', (e) => {
    if (app.left) return; e.preventDefault(); const opened = window.__loadSeconds, settled = opened !== undefined && performance.now() / 1000 - opened > 20;
    stage(settled ? 'open' : document.querySelector('#loading:not(.done) .what')?.textContent || 'first pictures', 'graphics taken away');
    const again = () => { if (document.visibilityState === 'visible') location.reload(); }; again(); document.addEventListener('visibilitychange', again);
  });
}
