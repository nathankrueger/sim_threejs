// A phone that runs out of memory closes the page or takes the graphics away, and the browser starts the page again from the beginning, without a word: the
// counter went back to 1 s in the middle of "Warming up" (user, iPhone). Next time the same would happen at the same place. So the page writes down how
// far it got. When it finds that the last attempt died while loading, this one needs less memory; `level` says how many attempts died in a row.
// A phone that says it has 4 GB or less starts at 1, with 2 GB at 2. When nothing smaller is left the page says so (gate.js).
//   1: pictures half the size, no smoothing of edges by the chip, normal shader programs        2: pictures a quarter, the lowest resolution as well
const KEY = 'sim.attempt', now = () => Date.now(); let rec = null;
const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return null; } }, write = () => { try { localStorage.setItem(KEY, JSON.stringify(rec)); } catch { /* private window */ } };

export const attempt = { level: 0, died: '', over: false, careful: false };      // careful: smaller than this device's memory asked for, because it crashed
export function beginAttempt(phone) {
  const old = read(), died = old && old.stage !== 'open' && old.stage !== 'left' && now() - old.at < 3 * 60e3;                      // it stopped in the middle, a moment ago
  const small = phone ? (navigator.deviceMemory <= 2 ? 2 : navigator.deviceMemory <= 4 ? 1 : 0) : 0;                               // a phone that says it has little memory starts there right away instead of crashing first
  attempt.over = !!died && (!phone || old.level >= 2) && (old.deaths || 0) >= (phone ? 2 : 1);                          // nothing smaller is left (gate.js)
  attempt.level = phone && died ? Math.min(2, (old.level || 0) + 1) : phone && old?.level && now() - old.at < 7 * 864e5 && old.build === __BUILD_STAMP__ ? old.level : 0;      // what worked last time is kept for this build
  attempt.level = Math.max(attempt.level, small); attempt.careful = attempt.level > small;
  attempt.died = died ? `${old.stage}, ${Math.round((old.at - old.from) / 1000)} s${old.why ? ', ' + old.why : ''}` : ''; rec = { from: now(), at: now(), stage: 'start', level: attempt.level, deaths: died ? (old.deaths || 0) + 1 : 0, build: typeof __BUILD_STAMP__ !== 'undefined' ? __BUILD_STAMP__ : '' }; write();
  addEventListener('pagehide', () => { if (rec.stage !== 'open' && !rec.why) { rec.stage = 'left'; write(); } });            // closed or reloaded by hand: that is no failure
  if (attempt.died) console.warn(`[attempt] the last one stopped at: ${attempt.died}; now with less memory, level ${attempt.level}`);
}
export function stage(name, why) { if (!rec) return; rec.stage = name; rec.at = now(); if (why) rec.why = why; write(); }
