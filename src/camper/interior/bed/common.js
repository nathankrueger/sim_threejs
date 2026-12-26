// What several parts of the cabover share: measures (docs/MEASURES.md; x forward, y up, z toward the passenger, metres) and two small helpers.
import * as THREE from 'three';
import { mat } from '../../../core/materials.js';
import { K } from '../kit.js';
import { ZONES, IN } from '../../../layout.js';

/** inner face of the sloped nose at height y (exterior noseUpper, measured), minus a hair */
export const NX0 = 3.315, NXS = 0.92, noseX = (y) => (y <= 2.5 ? NX0 : NX0 - NXS * (y - 2.5));

export const E = K.bedEdgeX, WX = K.bulkX, P = K.PLAT, zW = K.zR;       // front wall, its bed side and its room side; the bed's platform; the side walls
export const mW = 60 * IN, mT = ZONES.mattress.thickness, mTop = P + mT, mx0 = E + 0.018, mx1 = noseX(P + 0.1) - 0.03;      // the mattress
export const zIn = mW / 2 + 0.02, CLOSET_Z = 0.818;                     // |z| of the cubby's face and of the closet's, which stands back in line with the ledge (3081 with 3085, 3077 and 1488: 2 cm)
export const CLOSET_X = 1.875, CUBBY_X = 1.926, CUBBY_TOP = 2.700;      // front sides of the closet (driver) and of the cubby under the TV (passenger); underside of the cubby's top board (3080, 3084, 3088 to 3090: 2.697 to 2.704)
export const LEDGE_TOP = P + 0.275, LEDGE_Z = 0.812;                    // the ledges beside the bed: upper face, |z| of the front edge
export const TV_BOX = { x: E + 0.093, z: 0.780 };                       // front and aisle corner of the wood box that carries the TV; z: 3086 and 3087 agree; flush with the cubby's face

let _oak = null;
/** the darkest oak: ledges, faces of closet and cubby, the TV's box. Read beside the light lids under the same lamp: 0.35 to 0.4 of their light and greyer (3079, 3083, 3088) */
export const ledgeOak = () => { if (!_oak) { _oak = mat('greystokesDark').clone(); _oak.name = 'ledgeOak'; _oak.color.setRGB(0.35, 0.40, 0.50); } return _oak; };
/** a mesh that throws and takes shadows, put into the camper */
export const place = (root, geometry, material, name) => { const q = new THREE.Mesh(geometry, material); q.castShadow = q.receiveShadow = true; if (name) q.name = name; root.add(q); return q; };
/** a rectangle with rounded corners, across the wall (z) and up it (y) */
export const roundRect = (z0, z1, y0, y1, r) => { const p = new THREE.Path(); p.moveTo(z0 + r, y0); p.lineTo(z1 - r, y0); p.quadraticCurveTo(z1, y0, z1, y0 + r); p.lineTo(z1, y1 - r); p.quadraticCurveTo(z1, y1, z1 - r, y1); p.lineTo(z0 + r, y1); p.quadraticCurveTo(z0, y1, z0, y1 - r); p.lineTo(z0, y0 + r); p.quadraticCurveTo(z0, y0, z0 + r, y0); return p; };
