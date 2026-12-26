// What the page keeps from one visit to the next, in the browser's own store. A browser may refuse it (private windows; with cookies blocked even the name `localStorage` throws), and what lies
// there may be damaged. Neither may stop anything: then nothing is known, and nothing is kept. Not used by attempt.js (tested as a file by itself), preheat.js (keeps a plain text) and
// measure.js (stops for good when nothing can be kept, or it would measure again at every rest).
/** what was kept under this name, or `otherwise` */
export function recall(key, otherwise = null) { try { return JSON.parse(localStorage.getItem(key)) ?? otherwise; } catch { return otherwise; } }
/** keeps it; null: forgets it */
export function remember(key, value) { try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, JSON.stringify(value)); } catch { /* not kept, then */ } }
