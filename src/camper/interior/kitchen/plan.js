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
  pantryX: [-1.385, -1.057],                // 30 cm door and drawers
  fridgeX: [-1.057, K.partX[0]],            // 61 cm
  stripX: [K.partX[1], -0.3525],            // sliver of counter between the partition and the range (2817, 3098)
  rangeX: [-0.3525, 0.1805],                // body of the range, 21". Its middle was read off burners, panes and mouth in 3098, 3099, 3100 and 3101 beside the simulator: 1.2 cm further forward than before
  // counter front, rear to front: door pair 52 cm, tray front 43, switch panel 8.5, forward drawer 45
  sinkDoorsX: [0.228, 0.729], sinkTrayX: [0.232, 0.640],
  sinkX: [0.254, 0.664],                    // bowl cutout; faucet lines up with the window's forward edge (3091, 3096)
  sinkZ: [0.640, 1.010],
  stileX: [0.662, 0.757],                   // water-heater switch panel, beside the sink drawer (2338, 6178)
  fwdX: [0.813, 1.238],                     // opening of the forward drawer
  ctlTopY: K.F + 0.828,                     // control panel; the wardrobe doors end 84 cm above the floor (3092, 5603)
  cubby: { x: [-1.632, -1.4146], y: [1.652, 1.936] },   // the hole in the panel; its oak edging leaves 20 x 26.6 cm (3070)
  uppers: { U3: [K.partX[1], 0.197], U2: [0.197, 0.705], U1: [0.705, K.bulkX] },
};
