// Camper shell + everything on it or through it (Northern Lite 10-2EXCD LE wet bath).
// See docs/ARCHITECTURE.md (ownership) and docs/FEATURE_MAP.md (photo mapping).
import * as THREE from 'three';
import { buildShell } from './shell.js';
import { updateCutMatrix } from './util.js';
import { buildWindows } from './windows.js';
import { buildDecals } from './decals.js';
import { buildDoor } from './door.js';
import { buildCompartments } from './compartments.js';
import { buildAwnings } from './awnings.js';
import { buildLights } from './lights.js';
import { buildJacks } from './jacks.js';
import { buildBumper } from './bumper.js';
import { buildRoof } from './roof.js';
import { buildFans } from './fans.js';
import { buildHeki } from './heki.js';
import { buildAC } from './ac.js';
import { buildUtilities } from './utilities.js';
import { markDynamic, mergeStatic } from './merge.js';
import { pause } from '../../core/pace.js';

export async function buildCamperExterior(app) {
  const group = new THREE.Group();
  group.name = 'camperExterior';
  app.camper.add(group);
  app.camper.updateMatrixWorld(true);
  updateCutMatrix(app.camper);
  app.onUpdate(() => updateCutMatrix(app.camper));

  const out = { group };
  const steps = [
    ['shell', buildShell], ['windows', buildWindows], ['decals', buildDecals], ['door', buildDoor],
    ['compartments', buildCompartments], ['awnings', buildAwnings], ['lights', buildLights],
    ['jacks', buildJacks], ['bumper', buildBumper], ['roof', buildRoof], ['fans', buildFans],
    ['heki', buildHeki], ['ac', buildAC], ['utilities', buildUtilities],
  ];
  for (const [name, fn] of steps) {
    await pause(); try { out[name] = fn(app, group); }
    catch (err) { console.error(`[camperExterior] ${name} failed:`, err); }
  }
  group.traverse((o) => { if (o.isMesh && o.castShadow === false && !o.material?.transparent && !o.userData.noCast) o.castShadow = true; });
  group.traverse((o) => { if (/^(jack\.|awning\.|ac$|heki$|fan\.|ladder$|fridgeRoofVent$|tvAntenna$|bumper$|solarPanel$)/.test(o.name)) markDynamic(o); });      // what can be torn off (drive/damage.js)
  // draw-call reduction: static meshes merged per material under their nearest
  // moving ancestor (?nomerge keeps the raw build for the dynamic-node checker)
  if (!/[?&]nomerge\b/.test(globalThis.location?.search || '')) {
    try { out.merge = mergeStatic(group); } catch (err) { console.error('[camperExterior] merge failed:', err); }
  }
  return out;
}
