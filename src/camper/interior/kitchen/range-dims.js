// The oven's measures in the range's own frame: y from 4.5 mm under the counter's top (RANGE_SINK), z from the range's front line (5 mm behind the column's face) toward the aisle, x from its middle.
// Solved from 3101 and 5576 (door open) and 2817 (door shut), which agree within 1.5 cm in height: the door is 28 cm tall, below it follow 13 cm of dark panel and the drawer.
/** The range's zero lies this much under the counter's top: its frame stands 1.5 mm above the laminate (3101) */
export const RANGE_SINK = 0.0045;
/** underside of the range; the cabinet's panel begins there (5576) */
export const RANGE_BOTTOM = -0.404;
/** opening of the oven in its black enamelled front, which lies a little back: 416 x 210 mm (3101) */
export const MOUTH = { w: 0.416, h: 0.2105, foot: -0.358, z: -0.034 };
/** the drop-down door: a pane of black glass in front, behind it a pressed enamelled pan; open it hangs a little above level (3101: 81 degrees, 5576: 84) */
export const DOOR = { w: 0.527, foot: -0.383, h: 0.278, front: 0.015, back: -0.018, open: 82 * Math.PI / 180 };
/**
 * Black top frame of the cooktop, 55 cm wide (3098, 3099, 3100, 2338, 2817): a tube 27 mm high round three sides, its rails end in blocks at the front. Between them only a low ledge remains, level with the
 * tube's underside: the bar that closes the front at the rails' height belongs to the glass cover and goes with it (shut in 6178, 3101, 3098; away in 2796, 2817, 2338, 3099).
 */
export const FRAME = { half: 0.2770, rail: 0.0265, back: -0.5025, seam: -0.0150, front: 0.0125, top: 0.0060, h: 0.0275, ledge: -0.0195, ledgeZ: 0.0025 };
/** opening inside the frame: rails' inner edges, the slotted rail's lip, the rear edge of the low ledge (3098) */
export const HOLE = { x: 0.2505, z0: -0.4465, z1: -0.0300 };
/**
 * Stainless knob panel: 70 mm high, 5 mm under the cover's bar and set back behind it, so that from above the bar hides its upper edge (3098); its top leans back a little and ends in a narrow
 * flange that shows as a bright strip in front of the ledge when the cover is up (3099, 2796). y, z: its middle; mean of 3099, 6178, 2817 and 3101, which agree within 4 mm
 */
export const PANEL = { h: 0.0697, y: -0.0602, z: 0.0075, tilt: -0.04 };
/** half the width of the body's front: knob panel, cheeks, flanges on the cabinet (2338, 3101) */
export const FRONT_HALF = 0.2725;
/** the hinges' places, to either side of the middle */
export const HINGE_X = 0.2400;
