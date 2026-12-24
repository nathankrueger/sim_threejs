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
    wheelWellX: [-0.560, 0.560],    // wheel-well housings span (around rear axle)
    wheelWellTopY: 1.235,
  },
  seats: { // H-points (seat reference) and driver eye
    driver:    { x: 2.800, y: 1.160, z: -0.420 },
    passenger: { x: 2.800, y: 1.160, z:  0.420 },
    rearBench: { x: 1.900, y: 1.170 },
    driverEye: { x: 2.640, y: 1.880, z: -0.420 },
  },
};

// ---------------------------------------------------------------------------
// CAMPER — Northern Lite 10-2EXCD LE Wet Bath, face-to-face dinette
// yB = basement bottom (sits on the truck bed floor). Heights below are
// measured up from yB unless noted.
// ---------------------------------------------------------------------------
const yB = TRUCK.bed.floorY + 0.005;
const frontWallX = TRUCK.bed.frontX - 0.020;            // lower front wall (faces the cab)
const rearWallX = frontWallX - (217 - 78.5) * IN;       // -2.168
const noseTipX = frontWallX + 78.5 * IN;                // cabover nose tip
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
  rearLowerBottomY: yB - 2 * IN,    // rear lower section hangs 2" below basement
  floorY: yB + 13 * IN,             // INTERIOR aisle floor (heated basement below)
  wingFloorY: yB + 24 * IN,         // interior surface over the wings (11" above aisle)
  caboverUndersideY: yB + 46 * IN,  // labeled 46" in IMG_5420
  bedPlatformY: yB + 49 * IN,       // top of cabover bed platform
  ceilingY: yB + 13 * IN + 80 * IN, // 6'8" headroom
  roofY: yB + 96 * IN,              // outer roof surface (AC adds ~10" → 106" overall)
  // Clamshell seam (side profile): rear part, diagonal step, front part to the nose
  seam: {
    rearY: yB + 42 * IN,
    frontY: yB + 60 * IN,
    stepRearX: noseTipX - 114.6 * IN,   // where the diagonal starts (low end)
    stepFrontX: noseTipX - 105.9 * IN,  // where the diagonal ends (high end)
  },
  // Side profile of the cabover nose (x, y) — from IMG_5421, vertically corrected
  noseProfile: {
    tip:        { x: noseTipX,             y: yB + 60 * IN },
    upperFront: { x: noseTipX - 25 * IN,   y: yB + 91.5 * IN },  // top of sloped nose
    roofMeet:   { x: noseTipX - 80 * IN,   y: yB + 96 * IN },    // roof reaches full height
    lowerFront: { x: noseTipX - 6.3 * IN,  y: yB + 46 * IN },    // chamfer to underside
  },
  // Rear lower section (behind the truck bed, holds generator + plumbing bays)
  // Square: its front edge drops straight down, flush with the taillights (9458, 2824, 5683). The 21.5" in
  // drawing 5421 is the depth INTO the picture (wing overhang), not a slope.
  rearLower: {
    frontX: TRUCK.bed.rearX - 0.075,        // 4 cm behind the taillights (5683, 2824, 9458: 1.5 to 6 cm, leaning; user)
  },
  // Patio bumper + steps (rear)
  bumper: {
    depth: 25 * IN, topY: yB - 3 * IN, thickness: 0.090, halfWidth: 1.225,
  },

  // ---- interior reference -------------------------------------------------
  interior: {
    xRear: rearWallX + WALL,               // inner face of rear wall  (-2.128)
    xFront: frontWallX - WALL,             // inner face of lower front wall (1.310)
    zLeft: -1.220 + WALL,                  // inner face of driver wall (-1.180)
    zRight: 1.220 - WALL,                  // inner face of passenger wall (+1.180)
    basementInnerHalf: 24.5 * IN - WALL,   // aisle floor spans |z| < 0.582
  },
};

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
  wetBath:   { x: [xr(0),  -0.922],  z: [I.zLeft, -0.270] },     // to the moulded front wall (bath/mold.js M.xR)
  rearBench: { x: [-0.696, -0.087],  z: [I.zLeft, -0.164] },
  table:     { x: [-0.087, 0.675],  z: [I.zLeft, -0.200], topY: CAMPER.floorY + 29 * IN },
  frontBench:{ x: [0.675, 1.275], z: [I.zLeft, -0.164] },
  dinetteSeatY: CAMPER.wingFloorY + 6 * IN,     // cushion top ≈ 17" above aisle floor
  kitchenDepth: 22 * IN,                        // counter depth from passenger wall
  kitchenFaceZ: 0.50,                           // aisle face of kitchen cabinets (as built: lets low drawers fit inside the basement)
  counterTopY: CAMPER.floorY + 36 * IN,
  closetRear:{ x: [xr(0),  xr(22)] },
  fridge:    { x: [-1.118, -0.558], bottomY: CAMPER.wingFloorY, height: 51 * IN },   // as built
  range:     { x: [-0.500, 0.030] },            // Furrion 3-burner + oven (as built)
  sink:      { x: [0.080, 0.560] },
  counterFwd:{ x: [xr(92), xr(121)] },
  tvMount:   { x: xr(121.5), y: CAMPER.floorY + 50 * IN, z: I.zRight - 0.02 },
  radio:     { x: xr(116), y: CAMPER.floorY + 44 * IN, z: I.zRight },
  bedStep:   { x: [xr(123), I.xFront], height: 8 * IN },   // raised step under bed nose
  mattress:  { x: [1.32, 3.25], z: [-30 * IN, 30 * IN], thickness: 6 * IN },   // 60x80 queen runs FORE-AFT, pillows at the nose (3085)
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
    // 57 x 174 cm in a frame of 69 x 187 (proportions rectified from 8489, height from 3092: a good hand of felt between frame and ceiling)
    wall: 'rear', z: [-0.216, 0.356], y: [CAMPER.floorY, CAMPER.floorY + 1.745],
    frameZ: [-0.277, 0.417], frameTopY: CAMPER.floorY + 1.842,
  },
  windows: {
    // rectified from 8489 (driver) and 5546 (passenger) against the seam moulding and its step; the frames (5 cm round each opening) stay clear of
    // the moulding: cabover windows 6 cm above it, the two big ones behind the diagonal step. Inside: 3077, 3091, 2338
    kitchen:       { wall: 'right', x: [-0.355, 0.285], y: [2.455, 2.835], kind: 'S4' },   // top edge right under the uppers
    dinetteExit:   { wall: 'left',  x: [-0.435, 0.531], y: [2.445, 2.978], kind: 'S4', exit: true },   // trim 1.08 m wide. Inside (3077) its rear edge is 15 cm from the bath wall, outside (5683, fitted to the shell) it sits 3 to 16 cm further forward: set between the two (user: toward the front)
    caboverRight:  { wall: 'right', x: [1.900, 2.550], y: [2.608, 2.995], kind: 'S4' },
    caboverLeft:   { wall: 'left',  x: [1.900, 2.550], y: [2.608, 2.995], kind: 'S4' },
    cabThru:       { wall: 'front', z: [-0.030, 0.330], y: [CAMPER.yB + 27.5 * IN, CAMPER.yB + 41.5 * IN], kind: 'cabThru' },
  },
  roof: {
    heki:     { x: xr(150), z: 0.0, sizeX: 0.500, sizeZ: 0.700 },   // Midi Heki over bed; blinds slide along z
    mainFan:  { x: xr(22),  z: 0.10, size: 14 * IN },                // rain-sensor fan, smoked lid
    bathFan:  { x: xr(24),  z: -0.72, size: 14 * IN },               // black square vent over wet bath
    ac:       { x: 0.25,     z: 0.0, ceilingSizeX: 0.62, ceilingSizeZ: 0.56 },
    antenna:  { x: xr(140), z: -0.30 },
    fridgeVent: { x: -0.81, z: 0.98 },
  },
  // Exterior compartments: wall + door rectangle (x along body, y absolute)
  compartments: {
    propane:     { wall: 'right', x: [frontWallX - 0.46, frontWallX - 0.10], y: [CAMPER.wingBottomY + 0.025, CAMPER.wingBottomY + 0.645] },
    fridgeAccess:{ wall: 'right', x: [-1.125, -0.622], y: [CAMPER.wingBottomY + 0.318, CAMPER.wingBottomY + 0.672] },   // across the seam moulding (5546)
    battery:     { wall: 'right', x: [xr(3),   xr(14)],  y: [CAMPER.wingBottomY + 0.10, CAMPER.wingBottomY + 0.44] },
    generator:   { wall: 'right', x: [xr(3.4), xr(36)],  y: [CAMPER.rearLowerBottomY + 0.045, CAMPER.wingBottomY - 0.035] },   // fills the lower body (2824, 9458)
    plumbing:    { wall: 'left',  x: [xr(9.5), xr(26.5)], y: [CAMPER.rearLowerBottomY + 0.045, CAMPER.wingBottomY - 0.105] },   // (5683)
    waterHeater: { wall: 'left',  x: [0.800, 1.184], y: [CAMPER.wingBottomY + 0.018, CAMPER.wingBottomY + 0.402] },   // flush square Suburban door (3061, 8489)
    shower:      { wall: 'left',  x: [-1.485, -1.167],   y: [CAMPER.wingBottomY + 0.179, CAMPER.wingBottomY + 0.401] },   // outdoor shower (8489, 3060)
    underStairs: { wall: 'rear',  z: [-0.42, 0.40],      y: [CAMPER.yB - 0.043, CAMPER.yB + 0.205] },   // its hinge runs 8.5 cm under the door frame, below the step's two catches (5813)
  },
  // Driver-side utilities (fixed fittings, not doors)
  utilities: {
    // along the wall from 8489 (rectified with the water-heater door and the lower body's front edge; it puts the plumbing door within 1 cm)
    freshFill:    { wall: 'left', x: 1.268,  y: CAMPER.wingBottomY + 0.343 },   // gravity fill, in front of the water heater (3061)
    furnaceVent:  { wall: 'left', x: -0.173, y: CAMPER.wingBottomY + 0.182 },
    shoreInlet:   { wall: 'left', x: -0.539, y: CAMPER.wingBottomY + 0.176 },
    cityWater:    { wall: 'left', x: -1.063, y: CAMPER.wingBottomY + 0.186 },
    sewerOutlet:  { x: -1.597, z: -0.982, y: CAMPER.rearLowerBottomY },   // on the underside, straight under the drain in the plumbing bay (5911: 34 cm behind the lower body's front edge, 21 cm in from its side)
  },
  speakers: [ // passenger side exterior speakers
    { wall: 'right', x: xr(18), y: CAMPER.wingBottomY + 0.78 },
    { wall: 'right', x: xr(104), y: CAMPER.wingBottomY + 0.78 },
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
