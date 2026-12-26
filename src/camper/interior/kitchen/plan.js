// Where everything stands along the kitchen's wall, rear to front, in the world's x (docs/MEASURES.md).
import { K } from '../kit.js';

/** deepest a box below the wing's floor may be: it stays inside the basement's wall */
export const LOW_DEPTH = K.basement - K.KF - 0.004;

// Rear → front (3076, 3091, 5576, 6178): wardrobe · pantry · fridge | wallpapered partition | 4.5 cm of
// counter · range · sink base (doors, drawer over them, WH switch beside the drawer) · wide forward drawer
export const KITCHEN = {
  // places along the wall: docs/MEASURES.md
  hoodDoorL: 0.142,                         // left edge of the small door over the hood (6178)
  ctlX: [K.xR, -1.385],
  wardX: [-1.958, -1.385],                  // the wardrobe's doors end a hand's breadth in front of the rear wall
  pantryX: [-1.385, -1.057],
  pantryFronts: [-1.352, -1.066],           // its door and drawers, 28.6 cm wide: on either side of them 3 to 4 cm of dark panel show (3092, 3122, 5576, 6518)
  fridgeX: [-1.057, K.partX[0]],            // the fridge's bay
  fridgeFrame: [-1.024, -0.440],            // the fridge itself with its black surround (6518, 3092, 3108)
  stripX: [K.partX[1], -0.3525],            // sliver of counter between the partition and the range (2817, 3098)
  rangeX: [-0.3525, 0.1805],                // body of the range, 21". Its middle was read off burners, panes and mouth in 3098, 3099, 3100 and 3101 beside the simulator: 1.2 cm further forward than before
  // counter front, rear to front: door pair 51 cm, tray front 42.5, switch panel 8.5, forward drawer 45 (6178, 2338, 5576, 3096 unrolled onto the fronts' plane, within 5 mm)
  sinkDoorsX: [0.2365, 0.7210], sinkTrayX: [0.2315, 0.6325],
  sinkX: [0.2600, 0.7313],                  // the bowl's opening, 47 x 41 cm; the rim round it reaches from 0.235 to 0.757 and from 0.578 to 1.106 (3097, 2817, 3091, 5576 unrolled onto the counter: they agree within 5 mm)
  sinkZ: [0.6030, 1.0150],
  drain: [0.482, 0.852],                    // behind the bowl's middle (3097)
  stileX: [0.6545, 0.7495],                  // water-heater switch panel, beside the sink drawer (2338, 6178)
  fwdX: [0.804, 1.226],                     // opening of the forward drawer
  ctlTopY: K.F + 0.828,                     // control panel; the wardrobe doors end 84 cm above the floor (3092, 5603)
  cubby: { x: [-1.632, -1.4146], y: [1.652, 1.936] },   // the hole in the panel; its oak edging leaves 20 x 26.6 cm (3070)
  uppers: { U3: [K.partX[1], 0.197], U2: [0.197, 0.705], U1: [0.705, K.bulkX] },
};
