// What may hang free, and why. Everything else that touches nothing is a fault (tests/touch.test.mjs).
//   name: matches the name of one of its parts · gap: no wider than this (metres) · pose: only while this control is at its other end
import { isSheet } from './core.mjs';

/** by what they are */
export const GROUND = 0.012;          // whatever reaches down to here stands on the ground (gravel lies up to 1 cm high)
export const SKIN = 0.0026;           // flat prints, labels, films: drawn up to so far over their surface, or the two flicker
export const BENT = 0.0015;           // the same on a bent surface

/** by name */
export const FREE = [
  [/\/speakerGrille /, 0.003, 'the grille sits in its recess in the door panel with a groove round it; its clips are behind it'],
  [/^cab\/door_/, 0.004, 'a truck door: its hinges are on none of the photos, so they were left out; open, it stands a hair off the body', /^truck\.door/],
  [/^frontClip\/hoodPivot\//, 0.035, 'the hood: its hinges, too, are on none of the photos', /^frontClip$|hood/],
  [/bathToiletries |rackSpices|rackMugsLids|fridgeFood|fridgeDoorFood/, 0.0036, 'loose contents of a jar, a box or a bag'],
];

/**
 * Found, but not repaired yet: places that were being worked on elsewhere when the search was first made (2026-12-24), and a handful of clips and labels deep in the engine
 * bay. The test lets them pass and counts them; whoever repairs one strikes its line out, and then it cannot come back. name · no wider than this · what is wrong
 */
export const OPEN = [
  [/^tv\/|^camperInterior\/tv\//, 0.012, 'the TV and its bolts stand off the mount'],
  [/^bed\/bed\/|^camperInterior\/bed\/bed\/int\.hingeNickel/, 0.005, 'doors, drawer and hinges round the bed stand off their frames'],
  [/^camperInterior\/twinDome\/lights\//, 0.005, 'the lamps over the bed hang 4 mm under the sloping ceiling'],
  [/^camperInterior\/duvetButtons/, 0.002, 'the duvet\'s buttons'],
  [/kitchencabinets\/|^camperInterior\/(strainer|hood|range)\/|^range\/|^ovenInside\/|^radioMount\/|^camperInterior\/bath\/bath\/int\.hingeNickel/, 0.035, 'kitchen, wall cabinets and closets: doors, hinges, pulls, things in the cupboards, the oven\'s rack and door'],
  [/^camperExterior\/window\./, 0.012, 'the windows\' stays and blind rails'],
  [/^camperExterior\/awning\./, 0.017, 'the awnings\' arms, links and valance'],
  [/^cab\/rearWindow\/|glassFrit/, 0.005, 'the truck\'s rear window in its opening'],
  [/^camperExterior\/(hatch|jack|coaxPort)|^hatchBox\.|^camperExterior \((brass|hatchPlastic|vinylBlack|stainless)\)/, 0.006, 'outside compartments, their contents, fittings and front jacks'],
  [/^fridge\/fridge\/fridge\/int\.blackMatte/, 0.002, 'the strip with the fridge\'s mode lamps'],
  [/^truck\/engineBay\//, 0.022, 'clips, caps and labels in the engine bay'],
];

/** thickness of a group: a sheet has none (its walls enclose no volume) */
export function thickness(g) { let V = 0, A = 0; for (const a of g) { const { P } = a, c = [P[a.from * 9], P[a.from * 9 + 1], P[a.from * 9 + 2]]; let v = 0; for (let t = a.from; t < a.from + a.n; t++) { const o = t * 9, x = [0, 1, 2].map((k) => [P[o + k * 3] - c[0], P[o + k * 3 + 1] - c[1], P[o + k * 3 + 2] - c[2]]), [p, q, r] = x, n = [(q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1]), (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]), (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])]; v += (p[0] * n[0] + p[1] * n[1] + p[2] * n[2]) / 6; A += Math.hypot(...n) / 2; } V += Math.abs(v); } return A ? 2 * V / A : 0; }

/** the reason why a group may hang free, or '' */
export function allowed(R, g, gap, pose) {
  let low = Infinity; for (const a of g) low = Math.min(low, a.b[1]); if (low < GROUND) return 'stands on the ground';
  if (gap !== null && (gap <= SKIN && thickness(g) < 0.0004 || gap <= BENT && g.every((a) => isSheet(a.P, a.from, a.n)))) return 'a print or a skin on its surface';
  const n = new Set(g.map((a) => R.name(a))); for (const [re, most, why, when] of FREE) if ([...n].some((k) => re.test(k)) && (gap ?? Infinity) <= most && (!when || when.test(pose))) return why;
  return '';
}
/** what is still wrong with it, if that is known */
export const known = (R, g, gap) => { const n = new Set(g.map((a) => R.name(a))); for (const [re, most, what] of OPEN) if ((gap ?? Infinity) <= most && [...n].some((k) => re.test(k))) return what; return ''; };
