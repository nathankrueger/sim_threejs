/** How much of the outdoor light reaches the picture (a shader uniform shared by everything outdoors). Inside, the eye opens up for the dim room and
 *  the view outside would turn pure white, with jagged edges everywhere against it, because edge smoothing cannot average with white that is off
 *  the scale. A phone's HDR holds the outdoors back (5603). lightzones.js sets it. */
export const lzOutGain = { value: 1 };
/** Brightness of things that glow by themselves and are drawn at a fixed look (flames): 1 / exposure, so that the opened eye of a dim room does not blow
 *  them out, and much fainter by day, when the same glow has daylight to compete with. */
export const selfGain = { value: 1 };
