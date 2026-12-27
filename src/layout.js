// ============================================================================
// LAYOUT CONTRACT — single source of truth for every dimension in the sim.
// Every module builds against these numbers so the truck, camper shell and
// camper interior line up. Derived from the user's photos, Northern Lite's
// dimensioned drawings (_assets/IMG_5420, IMG_5421) and the 2025 brochure.
// See docs/ARCHITECTURE.md and docs/FEATURE_MAP.md.
//
// WORLD FRAME (meters, right-handed):
//   +X = vehicle forward   +Y = up   +Z = vehicle RIGHT (passenger / curb side)
//   origin = ground directly under the center of the rear axle.
// ============================================================================

export const IN = 0.0254;          // inches → meters
export const FT = 12 * IN;

// ---------------------------------------------------------------------------
// TRUCK — 2025 F-350 Super Duty DRW Crew Cab Lariat 4x4, 8' box, 6.7L HO
// ---------------------------------------------------------------------------
export const TRUCK = {
  wheelbase: 176.0 * IN,            // 4.470 m
  rearAxleX: 0,
  frontAxleX: 176.0 * IN,
  tire: { // LT245/75R17 Michelin LTX (front single, rear dual)
    radius: 0.400, width: 0.245, rimDiameter: 17 * IN,
  },
  frontTrackHalf: 0.875,            // front wheel centers at z = ±0.875
  rearDualInnerZ: 0.805,            // rear inner wheel centers z = ±0.805
  rearDualOuterZ: 1.095,            // rear outer wheel centers z = ±1.095
  bodyHalfWidthRear: 1.220,         // dually fenders 96"
  bodyHalfWidthFront: 1.010,        // cab / front fenders ~80"
  rideHeight: { frameTop: 0.78, cabFloor: 0.80 },
  roofY: 2.065,                     // cab roof (top of sheet metal)
  roofLightsY: 2.095,               // top of 5 amber cab-roof clearance lights
  cabBackX: 1.430,                  // back of cab sheet metal
  // SILHOUETTE: traced from Ford's orthographic side-view line drawing (IMG_5419), scaled so
  // front axle → back of cab = 119.9" (spec D−B) and checked against cab height (81.0" vs 81.5" spec).
  // Ahead of the front axle the drawing is compressed; stretched so the bumper lands at spec B = 38.2".
  hoodLeadX: 5.304,                 // hood leading edge (top of grille)
  beltlineY: { front: 1.443, rear: 1.484 },  // bottom of side glass, rises toward the rear
  sideGlassTopY: 1.925,
  frontDoorX: 3.755,                // front door leading edge
  rearDoorX: 1.568,                 // rear door trailing edge
  rockerY: 0.572,                   // door bottoms / rocker
  frontArch: { topY: 1.034, radius: 0.515 },
  grille: { x: 5.349, bottomY: 0.809, topY: 1.341 },
  headlamp: { bottomY: 1.034, topY: 1.239 },
  frontBumper: { bottomY: 0.482, topY: 0.789 },
  // Upper-body side profile [x, y] from bumper → hood → windshield → roof → cab back (world m)
  profileSide: [[5.44, 0.482], [5.45, 0.789], [5.354, 0.85], [5.349, 1.341], [5.304, 1.382], [4.824, 1.455], [4.266, 1.492], [3.918, 1.516], [3.693, 1.668], [3.366, 1.893], [3.210, 2.000], [2.508, 2.044], [1.895, 2.06], [1.527, 2.036], [1.445, 1.933], [1.421, 1.463]],
  mudFlaps: 4,                      // exactly one behind each wheel (2 front, 2 rear)
  bPillarX: 2.582,
  windshieldBase: { x: 3.918, y: 1.516 },   // cowl: hood climbs to ~60" here
  windshieldTop:  { x: 3.210, y: 2.000 },    // where glass plane and roof would meet at the pillars; the painted roof runs on over the edge to the glass (body-cab.js). 9575 with 2772; the drawing had it 9 cm further back
  hoodFrontY: 1.382,                // 54.4" at the hood's leading edge (hoodLeadX)
  grilleFaceX: 5.350,
  frontBumperX: 5.450,
  rearBumperX: -1.321,             // 52.0" rear overhang (Ford spec sheet, IMG_5419)
  bed: {
    floorY: 0.970,                  // bed floor height (38.2")
    railY: 1.535,                   // top of bed rails
    frontX: 1.370,                  // inside face of bed front wall
    rearX: -1.120,                  // tailgate line (tailgate removed with camper on)
    innerHalfWidth: 0.880,          // 69.3" inside width
    wheelWellHalfGap: 0.643,        // 50.6" between wheel wells
    wheelWellX: [-0.530, 0.560],    // wheel-well housings span (around rear axle); their rear end stays 1.5 cm clear of the camper's tub, which widens behind x -0.545 (inferred: both are hidden)
    wheelWellTopY: 1.235,
  },
  seats: { // H-points (seat reference) and driver eye
    driver:    { x: 2.800, y: 1.160, z: -0.420 },
    passenger: { x: 2.800, y: 1.160, z:  0.420 },
    rearBench: { x: 1.900, y: 1.170 },
    driverEye: { x: 2.800, y: 1.770, z: -0.420 },      // over the seat as it stands in 5488; the photos from the driver's place were held 10 to 20 cm in front of it (0111, 1524, 1527, 7664)
  },
};

// ---------------------------------------------------------------------------
// CAMPER — Northern Lite 10-2EXCD LE Wet Bath, face-to-face dinette
// yB = basement bottom (sits on the truck bed floor). Heights below are
// measured up from yB unless noted.
// ---------------------------------------------------------------------------
// Where every number below comes from, and how sure it is: docs/MEASURES.md (one joint solve of 88 photos, inside and outside together).
const yB = TRUCK.bed.floorY + 0.005;
const frontWallX = TRUCK.bed.frontX - 0.020;            // lower front wall (faces the cab), at mid height: it leans (BODY.front in contour.js)
const rearWallX = -2.105;                               // door zone of the rear wall: 136.6" behind the front wall in drawing 5421, -2.10 in the photos
const noseTipX = rearWallX + 217 * IN;                  // cabover nose tip, 3.407
const WALL = 0.040;                                     // fiberglass + block-foam wall

export const CAMPER = {
  yB,
  length: 217 * IN,
  frontWallX, rearWallX, noseTipX,
  wallThickness: WALL,

  // Half-widths (z)
  halfWidth: 1.220,                 // body (96" + seam molding → 98")
  seamMoldingHalfWidth: 1.245,
  basementHalfWidth: 24.5 * IN,     // 49" lower body that sits between the wheel wells
  // Heights (absolute world y)
  wingBottomY: yB + 23 * IN,        // bottom of full-width body (just above bed rails)
  rearLowerBottomY: yB + 23 * IN - 23.25 * IN,   // rear lower section: 23.25" below the wing (5421), level with the basement within 6 mm
  floorY: yB + 16.5 * IN,           // INTERIOR aisle floor (heated basement below): 1.394; only 18 cm under the wing floor (3104, 5813, 0897)
  wingFloorY: yB + 24 * IN,         // interior surface over the wings (7" above aisle)
  caboverUndersideY: yB + 46 * IN,  // labeled 46" in IMG_5420
  bedPlatformY: yB + 49 * IN,       // top of cabover bed platform
  ceilingY: yB + 16.5 * IN + 80 * IN,    // 6'8" headroom, at the ridge in the middle: 3.426; ceilingYAt() below for the rest
  roofY: 3.460,                     // outer roof surface at its highest (ridge at x 1.45; 3.44 at the rear end)
  // Clamshell seam (side profile): rear part, diagonal step, front part to the nose
  seam: {
    rearY: 2.035,
    frontY: 2.482,
    stepRearX: 0.480,                   // where the diagonal starts (low end)
    stepFrontX: 0.672,                  // where the diagonal ends (high end)
  },
  // Side profile (x, y) of the roof's outer edge and the nose (5546, 9458, 1370, 2824): the middle of the roof stands higher (contour.js roofRise)
  noseProfile: {
    tip:        { x: noseTipX,             y: 2.482 },
    upperFront: { x: 2.765,                y: 3.175 },           // crisp corner at the top of the sloped nose
    roofMeet:   { x: 1.450,                y: 3.312 },           // from here the edge falls in a straight line
    rearTop:    { x: rearWallX,            y: 3.287 },
    lowerFront: { x: noseTipX - 5.4 * IN,  y: yB + 46 * IN },    // chamfer to underside
  },
  // Rear lower section (behind the truck bed, holds generator + plumbing bays)
  // Its front edge drops straight down behind the taillights, leaning 3.5 cm over its height, no more (six photos, both sides alike). The
  // 21.5" in drawing 5421 is the depth INTO the picture (wing overhang), not a slope (user).
  rearLower: { frontX: -1.240, frontLowX: -1.275 },
  basementFrontX: 1.285,            // foot of the basement's front, which goes on in the plane of the front wall (8450)
  // Patio bumper + steps (rear)
  bumper: {
    depth: 25 * IN, topY: yB, thickness: 0.090, halfWidth: 1.225,
  },

  // ---- interior reference -------------------------------------------------
  interior: {
    xRear: rearWallX + WALL,               // inner face of rear wall  (-2.065)
    xFront: frontWallX - WALL,             // inner face of lower front wall (1.305 at the room side of its panel: K.bulkX)
    zLeft: -1.220 + WALL,                  // inner face of driver wall (-1.180)
    zRight: 1.220 - WALL,                  // inner face of passenger wall (+1.180)
    basementInnerHalf: 24.5 * IN - WALL,   // aisle floor spans |z| < 0.582
  },
};

/** Cabin ceiling at (x, z): a low gable, then the padded roll down to the side ceilings; over the bed all of it falls toward the nose and bends down into
 * its slope behind the valance (3085, 2802, 3076, 3079). Across the roll this is a line hidden inside it, for the tops of walls: the cloth itself is rollAt(). */
export const CEIL = { slope: 0.07, fold: [0.612, 0.70], drop: 0.105, side: 0.19, x0: 1.42, fall: 0.128, end: 2.84, tip: [3.332, 2.482],
  // the roll's outline from its crease to the side ceiling: [toward the wall, share of its height]. Read where it meets a wall: 3085, 3109 (both sides of the front wall), 2802, 5576, 2340
  roll: [[0, 0], [-0.007, 0.17], [-0.010, 0.36], [-0.0088, 0.56], [-0.0048, 0.73], [0.0035, 0.87], [0.014, 0.97], [0.028, 1.03], [0.052, 1.045], [0.088, 1]] };
/** The side ceiling lies higher over the bed than the slope from the ridge would have it (joints of wall and ceiling in 3079 and 3088), and level across the cabin, y 3.156, where the
 * nose valance hangs (its straight upper edge in 3085, 8408). The valance's ends are cut square and reach into the corner of wall and ceiling (owner, 662; 3079); the roof's rounded edge right
 * above leaves little room there, so the valance ends 3.6 cm inside the wall below, which leans in to it at the top (shell.js). It used to keep the wall's place and to fall by 3 cm toward it: the
 * upper edge then bulged (owner, 765: straight, square corners; 3085 has it at 3.150 to 3.153 over the whole width). Behind the valance this ends. */
export const NOSE_END = { z: 1.144 };                  // where the valance's upper edge ends, at either wall. The outer skin is at 1.150 there, 3 mm behind the edge: much more and the leather shows through it (scripts/leaks.mjs)
const noseLine = (a) => 3.146 - 1.8 * Math.max(0, a - NOSE_END.z);
const S01 = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const nearLift = (x, a) => { const w = S01(2.64, 2.77, x) * (1 - S01(2.785, 2.86, x)), y = w && noseLine(a);
  return 0.013 * S01(0.62, 1.0, a) * S01(1.6, 2.1, x) * (1 - S01(2.64, 2.77, x)) + (w && w * (y - plainCeil(2.776 + 0.36 * (3.157 - y), a))); };
// along the wall the joint runs straight from beside the window into the valance's corner (3079): without this it dipped 2 cm just before it. Along the wall as it stands, leaning in at the end: measured at
// one distance from the middle, the joint still went up and down by 4 mm there, and the pale bead with it (owner, 726)
const wallAt = (x) => CAMPER.interior.zRight - (CAMPER.interior.zRight - NOSE_END.z + 0.0012) * 0.965 * S01(2.63, 2.745, x);
const J0 = 2.1, J1 = 2.79, sideLift = (x, a) => { if (x < 1.6 || x > 2.86) return 0; const l = nearLift(x, a), k = x > J0 && x < J1 && S01(0.75, 1.10, a); if (!k) return l;
  const at = (q) => plainCeil(q, wallAt(q)) + nearLift(q, wallAt(q)), a0 = at(J0); return l + k * (a0 + (at(J1) - a0) * (x - J0) / (J1 - J0) - at(x)); };
/** round the skylight the ceiling is level across, no ridge: its frame lies flat on it and its edge is one straight line (3085, 8408). Halfway between ridge and sides, 1 cm under the one; from there out to the roll it falls the faster */
const hatchFlat = (a) => (a < 0.40 ? 0.15 : 0.15 + (a - 0.40) * (CEIL.fold[0] - 0.15) / (CEIL.fold[0] - 0.40));
function plainCeil(x, a) {
  const E = CEIL, q = Math.min(1, Math.max(0, (x - 2.55) / 0.12)), w = 0.25 * q * q * (3 - 2 * q), a0 = E.fold[0] - w, t = Math.min(1, Math.max(0, (a - a0) / (E.fold[1] + w - a0))), k = t * t * (3 - 2 * t), f = Math.max(0, x - E.x0);
  const y = CAMPER.ceilingY - E.fall * f - (1 - k) * E.slope * (a + (hatchFlat(a) - a) * (S01(1.55, 1.86, x) - S01(2.47, 2.62, x))) - k * ((E.drop - 0.030 * Math.min(1, f / 1.1)) + E.side * Math.max(0, a - E.fold[1]));      // the step is lower toward the nose
  const n = E.tip[1] + (1.217 - 0.070 * Math.min(1, Math.max(0, (a - 0.6) / 0.57))) * (E.tip[0] - x), h = Math.max(0, 0.08 - Math.abs(y - n)) / 0.08; return Math.min(y, n) - h * h * 0.02;      // the slope of the nose, the bend between them 15 cm long. The roll ends before it: from x 2.55 to 2.67 the step spreads out until it is gone (3079, 3085)
}
export function ceilingYAt(x, z = 0) { return plainCeil(x, Math.abs(z)) + sideLift(x, Math.abs(z)); }
/** how far the side wall leans in beside the valance's end, at (x, y) */
export const noseLean = (x, y) => (x < 2.63 ? 0 : (CAMPER.interior.zRight - NOSE_END.z + 0.0012) * S01(2.63, 2.745, x) * Math.max(0, (y - 2.985) / (ceilingYAt(x, NOSE_END.z) + 0.006 - 2.985)));
/** The roll's cloth at x, from the crease to the side ceiling: [|z|, y] of every point of its outline. Over the bed, where the step behind it runs out, the roll stays a cushion about 4 cm thick with a soft
 * shadow on its outer side as well, and ends blunt and round at x 2.64, not by fading away (3079, 3085, 8408). `cushion`: how thick at least, and how far it stands under the side ceiling; `end`: where the rounding begins, its length. */
const cushion = { thick: 0.038, proud: 0.008, end: 2.548, round: 0.094 }, BULGE = [0, 0.30, 0.56, 0.78, 0.91, 0.98, 1, 0.94, 0.62, 0];
export function rollAt(x) {
  const [a, b] = CEIL.fold, C = cushion, half = (b - a) / 2, y = ceilingYAt(x, a), h = y - ceilingYAt(x, b), t = Math.max(0, (x - C.end) / C.round), flat = Math.min(1, Math.max(0, (h - 0.010) / 0.026)), more = x > 1.45 ? Math.max(C.thick - h, C.proud * S01(1.45, 1.9, x)) : 0;
  return CEIL.roll.map(([d, k], i) => {
    const u = Math.min(1, Math.abs(d - half) / half), cap = Math.max(0, 1 - t * t / (1 - 0.90 * u ** 3)) ** 0.72, s = Math.max(cap, flat);      // round in plan as well: the cushion's sides end before its middle does. Without a cushion the outline flattens into the slope
    return [a + (d < 0 ? d * s : d), y - (k * s + Math.max(0, d) / (b - a) * (1 - s)) * h - BULGE[i] * more * cap]; });
}

// Convenience: x measured forward from the rear wall's inner face, in inches
export const xr = (inches) => CAMPER.interior.xRear + inches * IN;
const I = CAMPER.interior;

// ---------------------------------------------------------------------------
// INTERIOR ZONES (owned by src/camper/interior/*). Boxes are [min,max] in world m.
// Floor plan, rear → front (brochure p.4, photos 5576 / 2802 / 6178):
//   DRIVER (z<0):     wet bath 0–44" | rear bench 44–68" | table 68–98" | front bench 98–123"
//   PASSENGER (z>0):  closet 0–22" | fridge 22–46" | range 46–68" | counter 68–72" |
//                     sink 72–92" | counter 92–121" | TV bulkhead 121–123"
//   Bed: 60x80 queen runs fore-aft (80" along x) from 123" forward, pillows at the nose
// ---------------------------------------------------------------------------
export const ZONES = {
  wetBath:   { x: [xr(0),  -0.862],  z: [I.zLeft, -0.270] },     // to the moulded front wall (bath/mold.js M.xR)
  rearBench: { x: [-0.636, -0.040],  z: [I.zLeft, -0.188] },
  table:     { x: [-0.040, 0.731],  z: [I.zLeft, -0.200], topY: 2.355 },       // 7 cm under the window's trim, 2 cm above the counter
  frontBench:{ x: [0.731, 1.305], z: [I.zLeft, -0.188] },
  dinetteSeatY: 2.095,                          // cushion tops
  kitchenDepth: 22 * IN,                        // counter depth from passenger wall
  kitchenFaceZ: 0.50,                           // aisle face of kitchen cabinets (as built: lets low drawers fit inside the basement)
  counterTopY: 2.342,                           // 95 cm above the aisle floor (3096, 2338, 6178, 5576: its front edge; 2817, 7879, 3098: the mosaic's foot; 3097, 3091: the sink's rim)
  closetRear:{ x: [xr(0),  xr(22)] },
  fridge:    { x: [-1.046, -0.432], bottomY: 1.850, height: 1.430 },
  range:     { x: [-0.386, 0.191] },            // Furrion 3-burner + oven
  sink:      { x: [0.235, 0.757] },
  counterFwd:{ x: [xr(92), xr(121)] },
  tvMount:   { x: 1.28, y: CAMPER.floorY + 50 * IN, z: I.zRight - 0.02 },
  radio:     { x: 1.30, y: 2.62, z: I.zRight },
  bedStep:   { x: [0.759, I.xFront], height: 10 * IN },   // raised step under the bed
  mattress:  { x: [1.353, 3.265], z: [-30 * IN, 30 * IN], thickness: 6 * IN },   // 60x80 queen runs FORE-AFT, pillows at the nose (3085)
  // Wall-mounted controls
  doorWallControls: { x: xr(3), z: 0.50 },       // monitor panel, switches, awning SIDE/REAR, battery disconnect (5603)
  bathFrontWall: { x: xr(44), z: [I.zLeft, -0.270] }, // clock, jack remote, fan remote, thermostat (2340)
};

// ---------------------------------------------------------------------------
// PENETRATIONS (owned by src/camper/exterior/*): every hole in the shell.
// Window rectangles are the glass/sash outline on the wall plane.
// ---------------------------------------------------------------------------
export const OPENINGS = {
  entryDoor: {               // rear wall, opens outward, hinged on passenger edge
    // 61 x 171 cm in a frame of 74 x 182 (5813, 5597, 5911, 8330, 3057 together; the frame's bars are 6 cm)
    wall: 'rear', z: [-0.187, 0.429], y: [1.414, 3.129],
    frameZ: [-0.251, 0.488], frameTopY: 3.190,
  },
  windows: {
    // the dark pane as seen from outside; `inner`: the opening of the cream frame inside (its own, smaller hole: 3077, 3096, 3079). One object, solved from both sides
    // at once. The frames stay clear of the seam moulding and of its step (user)
    kitchen:       { wall: 'right', x: [-0.257, 0.425], y: [2.453, 2.857], inner: { x: [-0.232, 0.390], y: [2.464, 2.826] }, kind: 'S4' },
    dinetteExit:   { wall: 'left',  x: [-0.446, 0.544], y: [2.456, 3.014], inner: { x: [-0.410, 0.513], y: [2.487, 2.985] }, kind: 'S4', exit: true },   // set back or forward only with a word from the owner
    caboverRight:  { wall: 'right', x: [2.005, 2.685], y: [2.600, 3.015], inner: { x: [2.043, 2.653], y: [2.625, 2.985] }, kind: 'S4' },
    caboverLeft:   { wall: 'left',  x: [2.005, 2.685], y: [2.600, 3.015], inner: { x: [2.043, 2.653], y: [2.625, 2.985] }, kind: 'S4' },
    cabThru:       { wall: 'front', z: [-0.075, 0.345], y: [1.697, 2.012], kind: 'cabThru' },      // 50 x 39.5 cm over its frame, centred on the step (8450, 3107; user)
  },
  roof: {
    heki:     { x: 2.180, z: 0.0, sizeX: 0.500, sizeZ: 0.700 },   // Midi Heki over bed; blinds slide along z
    mainFan:  { x: -1.330, z: 0.245, size: 14 * IN },                // rain-sensor fan, smoked lid
    bathFan:  { x: -1.470, z: -0.875, size: 14 * IN },               // black square vent over wet bath
    ac:       { x: 0.277,    z: 0.0, ceilingSizeX: 0.62, ceilingSizeZ: 0.56, shroudX: 0.175 },      // shroudX: middle of the cover on the roof (5546, 9458, 5683 agree within 3 cm)
    antenna:  { x: 1.590, z: 0.0 },
    fridgeVent: { x: -0.835, z: 0.95 },
    vents: [[1.370, 1.075], [-0.870, -1.105], [-2.000, -1.090]],   // plumbing vent caps [x, z] on the sloping shoulders
    panels: { cross: { x: -0.763, y: 3.484 }, side: { x: 0.390, inner: [0.460, 3.501], outer: [1.105, 3.343], pitch: 0.017 } },      // solar panels; the two long ones hang down to the outside [z, y] and rise 2.5 cm toward the front (corners read in 5546, 9458, 5683: they agree within 2 cm)
  },
  // Exterior compartments: wall + door rectangle (x along body, y absolute)
  compartments: {
    // x and y of the opening behind each door, from six to eleven photos (docs/MEASURES.md)
    propane:     { wall: 'right', x: [0.890, 1.236],   y: [1.602, 2.121] },
    fridgeAccess:{ wall: 'right', x: [-0.989, -0.436], y: [1.863, 2.204] },   // across the seam moulding (5546)
    battery:     { wall: 'right', x: [-1.932, -1.707], y: [1.602, 1.952] },
    generator:   { wall: 'right', x: [-1.950, -1.332], y: [1.016, 1.487] },   // even white all round: 5 cm to the box's front edge, 1.6 below (2824, 9458; user)
    plumbing:    { wall: 'left',  x: [-1.915, -1.563], y: [1.020, 1.465] },   // (5683, 3060)
    waterHeater: { wall: 'left',  x: [0.786, 1.164],   y: [1.569, 1.947] },   // flush square Suburban door (3061, 8489)
    shower:      { wall: 'left',  x: [-1.639, -1.303], y: [1.720, 1.923] },   // outdoor shower (8489, 3060)
    underStairs: { wall: 'rear',  z: [-0.429, 0.372],  y: [1.015, 1.282] },   // its hinge runs under the door frame, below the step's two catches (5813)
  },
  // Driver-side utilities (fixed fittings, not doors)
  utilities: {
    freshFill:    { wall: 'left', x: 1.263,  y: 1.893 },   // gravity fill, in front of the water heater (3061)
    furnaceVent:  { wall: 'left', x: -0.255, y: 1.733 },
    shoreInlet:   { wall: 'left', x: -0.638, y: 1.742 },
    cityWater:    { wall: 'left', x: -1.182, y: 1.742 },
    outlet:       { wall: 'right', x: 0.015, y: 1.612 },   // 120 V outlet lying on its side under a flip-up lid (owner; 3128, 6070, 9458, 5546)
    sewerOutlet:  { x: -1.672, z: -0.982, y: CAMPER.rearLowerBottomY },   // on the underside, straight under the drain in the plumbing bay (5911: 21 cm in from the side)
  },
  speakers: [ // passenger side exterior speakers
    { wall: 'right', x: -1.262, y: 2.245 },
    { wall: 'right', x: 0.348, y: 2.248 },
  ],
};

// ---------------------------------------------------------------------------
// SYSTEM CAPACITIES (brochure spec table, 10-2EX LE)
// ---------------------------------------------------------------------------
export const CAPACITY = {
  freshGal: 36, greyGal: 40, blackGal: 18, waterHeaterGal: 6, propaneLb: 2 * 20,
  batteryAh: 200,
};

// ---------------------------------------------------------------------------
// CAMERA PRESETS (position, look-at target, mode)
// ---------------------------------------------------------------------------
export const VIEWS = {
  exterior:   { pos: [-6.5, 2.6, 7.5],  target: [0.6, 1.6, 0],  mode: 'orbit', label: 'Exterior' },
  rear:       { pos: [-8.0, 2.2, 1.5],  target: [-1.5, 1.7, 0], mode: 'orbit', label: 'Rear / door' },
  driverSide: { pos: [0.6, 2.0, -8.0],  target: [0.6, 1.7, 0],  mode: 'orbit', label: 'Driver side' },
  roof:       { pos: [-4.5, 6.5, 3.5],  target: [0.2, 3.3, 0],  mode: 'orbit', label: 'Roof' },
  fromBed:    { pos: [1.72, CAMPER.bedPlatformY + 0.80, -0.38], target: [-1.2, CAMPER.floorY + 1.0, 0.25], mode: 'seat', label: 'Camper: from bed' },
  kitchen:    { pos: [0.2, CAMPER.floorY + 1.62, -0.05], target: [0.2, CAMPER.floorY + 0.95, 1.1], mode: 'walk', label: 'Camper: kitchen' },
  dinette:    { pos: [-0.1, CAMPER.floorY + 1.62, 0.35], target: [0.35, CAMPER.floorY + 0.9, -0.9], mode: 'walk', label: 'Camper: dinette' },
  doorway:    { pos: [xr(10), CAMPER.floorY + 1.62, 0.05], target: [xr(80), CAMPER.floorY + 1.2, 0.0], mode: 'walk', label: 'Camper: doorway' },
  driverSeat: { pos: [TRUCK.seats.driverEye.x, TRUCK.seats.driverEye.y, TRUCK.seats.driverEye.z], target: [8, 1.6, -0.42], mode: 'seat', label: 'Truck: driver seat' },
  passengerSeat: { pos: [TRUCK.seats.driverEye.x, TRUCK.seats.driverEye.y, 0.42], target: [4.6, 1.45, -0.25], mode: 'seat', label: 'Truck: passenger seat' },
};
