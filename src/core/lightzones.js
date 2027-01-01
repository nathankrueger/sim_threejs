// Light stays in its room. Lamps cast no shadows of the usual kind, so without this their light passes straight through the camper's and the cab's walls and lights the trim outside as rows of bright dots.
// Every lamp and every lit pixel belongs to a zone (zones.js), and a lamp only lights its own. This file puts the light into every lit material (`patchMaterial`; the text of it: lightshader.js), hands all of
// them the same values, and keeps the list of lamps up to date.
//   installLightZones(app)    main.js, when the rig stands (?nolz: not at all). Makes app.zoneOf, app.lightSweep (look for new materials now), app.lampShadows and app.probes (roomprobes.js, exposure.js)
// Zoning uses the camera-independent world position (from viewMatrix), so it is correct in every render pass: mirrors, probe faces and the main view.
import * as THREE from 'three';
import { lzExplode } from './explode.js';
import { giUniforms } from './gi.js';
import { gelCab } from './gloss.js';
import { installLampShadows, lampUniforms } from './lampshadows.js';
import { lightingText } from './lightshader.js';
import { addSwitches, shareLate } from './oneshader.js';
import { bend } from './bendstate.js';
import { lzOutGain, lzReflCap } from './outgain.js';
import { installProbes, probeUniforms } from './roomprobes.js';
import { dataUniforms, writeLamps } from './shaderdata.js';
import { PLAIN, centroid } from './threetext.js';
import { lampZone, placeZones, zoneUniforms } from './zones.js';

/** the values every lit material reads: the same objects for all of them */
const shared = { ...zoneUniforms, ...probeUniforms, ...giUniforms, ...lampUniforms, ...dataUniforms, lzOutGain, lzReflCap };
let chunks = null; const texts = [];                    // texts: shader text as three has it, and as it has to be (patchMaterial)

/** what a material's own shader changes were before the light was added: batch.js needs them again for its copy */
export const ownCompile = new WeakMap();
// `userData.room`: a material that knows better than the light zones' boxes where it is. 0 outdoors, 1 camper (but not in Explode), 2 cab; OUTSIDE: a skin of the cab, its front face outdoors, its
// back in the cab; INSIDE: cab, however far it reaches (but not in Explode). A number, not a line of its own in the shader, so that all of them share one program.
export const OUTSIDE = 3, INSIDE = 4;
// The far side of a pane (twosided.js, `farSide`) is a number too (`ownSide` -1). three writes a program of its own for it (FLIP_SIDED); the finished build leaves that out
// (vite.config.js). Only for those: a pane that three itself draws twice changes its side in the middle of a picture, and the number would not follow
const TURN = '#ifndef FLIP_SIDED\ntransformedNormal *= ownSide;\n#endif\n', TURN_B = '#if defined( USE_TANGENT ) && ! defined( FLIP_SIDED )\nvBitangent *= ownSide;\n#endif\n';
const FACE = '#ifdef FLIP_SIDED\n#define lzOuterFace false\n#else\n#define lzOuterFace ( ownSide > 0.0 && gl_FrontFacing )\n#endif\n';      // see-through double-sided glass is drawn in two passes; in the back-face pass three turns gl_FrontFacing round

function patchMaterial(m) {
  if (m.userData.lzPatched || !(m.isMeshStandardMaterial || m.isMeshPhysicalMaterial)) return;
  m.userData.lzPatched = true;
  const noSun = m.userData.sunOff = { value: m.userData.noSun ? 1 : m.userData.pleated ? -1 : 0 };          // thin upholstery hanging right beside a window: the shadow map is too coarse for it, its edges caught the sun
  const own = m.userData.room ?? -1, room = own === 1 ? { get value() { return lzExplode.value > 0.5 ? -1 : 1; } } : { value: own };      // in Explode everything stands outdoors
  const prev = m.onBeforeCompile; m.userData.ownShader = Object.hasOwn(m, 'onBeforeCompile') || Object.hasOwn(m, 'customProgramCacheKey');      // slim.js
  m.onBeforeCompile = function (shader, renderer) {                          // `this` is m or its twin for the far side (twosided.js), which differs in nothing but the side
    if (prev) prev.call(m, shader, renderer); shader.uniforms.noSun = noSun; shader.uniforms.ownRoom = room; shader.uniforms.ownSide = { value: this?.farSide ? -1 : 1 };
    for (const k of Object.keys(shared)) shader.uniforms[k] = shared[k];
    // nearly a thousand materials come through here with the same few texts, and each time some thirty lines were looked for in 150,000 letters: keep what came out
    const v0 = shader.vertexShader, f0 = shader.fragmentShader, same = texts.find((q) => q.f0 === f0 && q.v0 === v0 && q.bent === bend.text && q.one === !!m.userData.one); if (same) { shader.vertexShader = same.v; shader.fragmentShader = same.f; addSwitches(m, shader, true); return; }
    shader.vertexShader = centroid(shader.vertexShader)
      .replace('#include <common>', '#include <common>\nuniform float ownSide;\ncentroid varying vec3 vLzView;')
      .replace('#include <defaultnormal_vertex>', '#include <defaultnormal_vertex>\n' + TURN)
      .replace('#include <normal_vertex>', '#include <normal_vertex>\n' + TURN_B)
      .replace('vViewPosition = - mvPosition.xyz;', 'vViewPosition = - mvPosition.xyz;\nvLzView = vViewPosition;');
    if (PLAIN) shader.vertexShader = shader.vertexShader.replace('centroid varying vec3 vLzView', 'varying vec3 vLzView');
    shader.fragmentShader = centroid(shader.fragmentShader)
      .replace('#include <common>', '#include <common>\nuniform float noSun;\nuniform float ownRoom;\nuniform float ownSide;\n' + FACE + (PLAIN ? chunks.glsl.replace('centroid varying vec3 vLzView', 'varying vec3 vLzView') : chunks.glsl))
      .replace('#include <lights_physical_pars_fragment>', '#include <lights_physical_pars_fragment>\n' + chunks.LENS)
      .replace('#include <lights_fragment_begin>', chunks.lf)
      .replace('#include <envmap_physical_pars_fragment>', chunks.ep)
      .replace('#include <opaque_fragment>', 'if ( lzFragZone == 0 ) outgoingLight *= lzOutGain;\n#include <opaque_fragment>');
    if (bend.text) shader.vertexShader = '#define BENDS\n' + shader.vertexShader;      // bend.js
    addSwitches(m, shader); texts.push({ v0, f0, bent: bend.text, one: !!m.userData.one, v: shader.vertexShader, f: shader.fragmentShader }); if (texts.length > 24) texts.shift();
  };
  const prevKey = m.customProgramCacheKey?.bind(m); ownCompile.set(m, { compile: prev, key: () => (prevKey ? prevKey() : '') });
  m.customProgramCacheKey = () => (bend.text ? 'lz37|bent|' : 'lz37|') + (prevKey ? prevKey() : '');
  m.needsUpdate = true;
}

export function installLightZones(app, { probes = true } = {}) {
  chunks ||= lightingText(!app.lite && !!app.parts?.camperInterior);
  placeZones(app);
  const sweep = () => app.scene.traverse((o) => {
    const mm = o.material; if (!mm) return;
    // every lit surface takes the sun's shadow: a mesh without the flag is sunlit straight through the walls
    if (o.isMesh && !o.receiveShadow && (Array.isArray(mm) ? mm[0] : mm)?.isMeshStandardMaterial) o.receiveShadow = true;
    for (const m of Array.isArray(mm) ? mm : [mm]) { patchMaterial(m); shareLate(m, o); }
  });
  sweep(); app.lightSweep = sweep;
  let late = false; app.scene.addEventListener('childadded', () => { late = true; });      // the photo ground arrives later: unpatched, it glared white through the door for its first 90 frames
  // size and look of every lamp's lens, in the order in which the renderer collects the lights; a light without a lens (the glow of the burners) has no mirror image
  const lensBox = new THREE.Box3(), partBox = new THREE.Box3(), toRig = new THREE.Matrix4();
  const lensSize = (o) => {
    const u = o.userData; if (u.lensHalf) return u.lensHalf;
    lensBox.makeEmpty(); const inv = app.root.matrixWorld.clone().invert();
    for (const l of u.lenses || []) { if (!l.geometry) continue; l.geometry.boundingBox || l.geometry.computeBoundingBox(); lensBox.union(partBox.copy(l.geometry.boundingBox).applyMatrix4(toRig.multiplyMatrices(inv, l.matrixWorld))); }
    return (u.lensHalf = lensBox.isEmpty() ? new THREE.Vector3() : lensBox.getSize(new THREE.Vector3()).multiplyScalar(0.5));
  };
  // the lamps, looked up again now and then (some are built late); which of them are on is written for every picture
  const points = [], spots = [], zoneOfLamp = (w) => lampZone(app, w);
  const softLamps = () => {
    points.length = spots.length = 0;
    app.scene.traverse((o) => { if (o.isPointLight) points.push(o); else if (o.isSpotLight) spots.push(o); else return; lensSize(o); });
  };
  const before = app.scene.onBeforeRender; app.scene.onBeforeRender = function (...a) { before.apply(this, a); writeLamps(points, spots, zoneOfLamp); };
  softLamps();
  let frame = 0; const truck = app.root.getObjectByName('truck');
  app.onUpdate(() => {
    // camper and truck hang on the root, which never moves, so their own matrix is their place in the world
    // (a full updateMatrixWorld() here walked all ~2,700 objects every frame)
    gelCab.value = lzExplode.value > 0.5 || !truck?.visible || app.camperOff ? 0 : 1;
    app.camper.updateMatrix(); shared.lzWorldToRig.value.copy(app.camper.matrix).invert(); if (truck) { truck.updateMatrix(); shared.lzWorldToCab.value.copy(truck.matrix).invert(); }
    if (++frame % 90 === 0 || late) { late = false; sweep(); softLamps(); } // materials created later (clones, dynamic parts)
  });
  if (!app.lite && app.parts?.camperInterior) try { app.lampShadows = installLampShadows(app); } catch (e) { console.error('[lampshadows] failed', e); }
  if (probes) app.probes = installProbes(app);
}
