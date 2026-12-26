/** How much of the outdoor light reaches the picture (a shader uniform shared by everything outdoors). Inside, the eye opens up for the dim room and
 *  the view outside would turn pure white, with jagged edges everywhere against it, because edge smoothing cannot average with white that is off
 *  the scale. A phone's HDR holds the outdoors back (5603). exposure.js sets it, like the others here. */
export const lzOutGain = { value: 1 };
/** Brightness of things that glow by themselves and are drawn at a fixed look (flames): 1 / exposure, so that the opened eye of a dim room does not blow
 *  them out, and much fainter by day, when the same glow has daylight to compete with. */
export const selfGain = { value: 1 };
/** For signal lamps outside (markers, tail lamps): 1 / (exposure × lzOutGain), so that a lens given a brightness of 0.8 looks the same on the picture by day and
 *  by night. With a fixed glow the night exposure burned amber lenses to flat white. */
export const signalGain = { value: 1 };
/** The brightest thing a surface indoors can mirror: an image of a window never outshines the window itself. 1.4 / exposure; without limit while a room's own picture is taken (roomprobes.js) */
export const lzReflCap = { value: 1e6 };
