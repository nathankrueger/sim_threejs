// A phone that runs out of memory closes the page or takes the graphics away, and the browser starts the page again from the beginning, without a word: the
// counter went back to 1 s in the middle of "Warming up" (user, iPhone). Next time the same would happen at the same place. So the page writes down how
// far it got. When it finds that the last attempt died while loading, this one needs less memory; `level` says how many attempts died in a row.
// A phone that says it has 4 GB or less starts at 1, with 2 GB at 2. When nothing smaller is left the page says so (gate.js).
//   1: pictures half the size, no smoothing of edges by the chip, normal shader programs        2: pictures a quarter, the lowest resolution as well
// A computer has one step more at the top: the full version needs 2 GB of graphics memory, which an old one takes from the same 4 GB as everything else, and then it stands at "Preparing
// materials" for ever. So one with 4 GB or less, one where the last two attempts died (a single time can be anything, and a good computer must not lose its full pictures by accident), and one where somebody gave up after a minute and a half of preparing (not of downloading) take the pictures of
// the phone's version (`small`), then step 1 and 2 like a phone. All others stay with the full one.
const KEY = 'sim.attempt', now = () => Date.now(); let rec = null;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } }, write = () => { try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch { /* private window */ } };

export const attempt = { level: 0, small: false, died: '', over: false, careful: false };      // careful: smaller than this device's memory asked for, because it crashed
/** phone: the phone's version anyway. free: the page may choose (no ?q= in the address) */
export function beginAttempt(phone, free = true) {
  const old = read(), age = old ? now() - old.at : 1e12, died = !!old && old.stage !== 'open' && old.stage !== 'left' && age < 3 * 60e3;                      // it stopped in the middle, a moment ago
  const gaveUp = !!old && old.stage === 'left' && old.waited > 90 && /rig|material|Warming/i.test(old.was || '') && age < 7 * 864e5, top = phone ? 2 : free ? 3 : 0;
  const mem = navigator.deviceMemory, small = top && mem ? (mem <= 2 ? 2 : mem <= 4 ? 1 : 0) : 0;                                  // one that says it has little memory starts there right away instead of crashing first
  const kept = old?.level && age < 7 * 864e5 && old.build === __BUILD_STAMP__ ? old.level : 0;                                     // what worked last time is kept for this build
  const step = Math.max(small, Math.min(top, gaveUp || (died && (phone || old.level || old.deaths)) ? (old.level || 0) + 1 : kept));
  attempt.over = died && (old.level || 0) >= top && (old.deaths || 0) >= (top ? 2 : 1);                                            // nothing smaller is left (gate.js)
  attempt.small = !phone && step > 0; attempt.level = phone ? step : Math.max(0, step - 1); attempt.careful = step > small;
  attempt.died = died ? `${old.stage}, ${Math.round((old.at - old.from) / 1000)} s${old.why ? ', ' + old.why : ''}` : ''; rec = { from: now(), at: now(), stage: 'start', level: step, deaths: died ? (old.deaths || 0) + 1 : 0, build: typeof __BUILD_STAMP__ !== 'undefined' ? __BUILD_STAMP__ : '' }; write();
  let hid = document.hidden; document.addEventListener('visibilitychange', () => { hid = true; });                                 // a page in the background stands still: that says nothing about the device
  addEventListener('pagehide', () => { if (rec.stage !== 'open' && !rec.why) { rec.was = rec.stage; rec.waited = hid ? 0 : Math.round((now() - rec.from) / 1000); rec.stage = 'left'; write(); } });            // closed or reloaded by hand: that is no failure
  if (attempt.died || gaveUp) console.warn(`[attempt] the last one ${died ? 'stopped at: ' + attempt.died : `was given up after ${old.waited} s at: ${old.was}`}; now with less memory, level ${attempt.level}${attempt.small ? ', small pictures' : ''}`);
}
export function stage(name, why) { if (!rec) return; rec.stage = name; rec.at = now(); if (why) rec.why = why; write(); }
