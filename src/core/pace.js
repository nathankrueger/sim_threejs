// Work for the graphics chip in small parcels. The browser draws the loading screen on the same chip, and cannot do it in the middle of a parcel: a
// hundred shader programs or pictures sent in one go stopped the counter for many seconds. So each parcel is handed over by itself, and the next one
// only goes out when the chip has finished the last but one; in between the screen gets its turn.
/** The other jobs that are waiting get their turn, then it goes on. A timer of 0 ms, set again and again, comes back only after 4 ms: over the 600 pauses of loading that was two
 *  seconds of doing nothing. A message to oneself comes back at once, behind whatever was waiting already. */
const { port1, port2 } = new MessageChannel(), line = []; port1.onmessage = () => line.shift()?.();
const turn = () => new Promise((r) => { line.push(r); port2.postMessage(0); });

export function pacer(gl, { ahead = 2 } = {}) {
  const out = []; let worst = 0, t = performance.now();
  const done = (s) => { const q = gl.clientWaitSync(s, 0, 0); return q === gl.ALREADY_SIGNALED || q === gl.CONDITION_SATISFIED || q === gl.WAIT_FAILED; };
  const breathe = (ms = 0) => (ms ? new Promise((r) => setTimeout(r, ms)) : turn());
  return {
    /** the parcel is complete: send it, wait until the chip is no more than `ahead` parcels behind */
    async sent() { const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (s) out.push(s); await breathe(); while (out.length) { if (done(out[0])) gl.deleteSync(out.shift()); else if (out.length > ahead) await breathe(4); else break; } const now = performance.now(); worst = Math.max(worst, now - t); t = performance.now(); },
    async all() { while (out.length) { if (done(out[0])) gl.deleteSync(out.shift()); else await breathe(4); } },
    get worst() { return worst; },
  };
}

/** a pause between two pieces of a long job on the page itself: timers, downloads and the shader programs (preheat.js) get their turn */
export const pause = turn;
