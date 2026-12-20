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

export function buildCamperExterior(app) {
  const group = new THREE.Group();
  group.name = 'camperExterior';
  app.root.add(group);
  app.root.updateMatrixWorld(true);
  updateCutMatrix(app.root);
  app.onUpdate(() => updateCutMatrix(app.root));

  const out = { group };
  const steps = [
    ['shell', buildShell], ['windows', buildWindows], ['decals', buildDecals], ['door', buildDoor],
    ['compartments', buildCompartments], ['awnings', buildAwnings], ['lights', buildLights],
    ['jacks', buildJacks], ['bumper', buildBumper], ['roof', buildRoof], ['fans', buildFans],
    ['heki', buildHeki], ['ac', buildAC], ['utilities', buildUtilities],
  ];
  for (const [name, fn] of steps) {
    try { out[name] = fn(app, group); }
    catch (err) { console.error(`[camperExterior] ${name} failed:`, err); }
  }
  group.traverse((o) => { if (o.isMesh && o.castShadow === false && !o.material?.transparent) o.castShadow = true; });
  return out;
}
