// The page either runs or says plainly why not. An old computer stood at "Building the rig" for ever because its browser had no 3D graphics, and a phone crashed again and again (the owner's
// mother, 2026-12-24). No second-best version for those (owner): the simulator is made to run on as old a device as possible, and what is too old is told so, with what can be done about it.
//   noGraphics    the browser has no WebGL 2: switched off, or the graphics card's driver is on the browsers' list of bad ones
//   onProcessor   there is no graphics card behind it, the processor draws: it runs, but takes minutes; the loading screen says why and where to switch it on
//   outOfMemory   the system closed the page again and again, each time with less (attempt.js)
import { stage } from './attempt.js';

const SOFT = /SwiftShader|llvmpipe|softpipe|swrast|Basic Render|GDI Generic|Software/i, box = () => document.querySelector('#loading .lbox');
const HOW = 'In Chrome or Edge: Settings → System → “Use graphics acceleration when available”, then restart the browser. An updated graphics driver or another browser can help too.';
function say(title, text, stop) {
  const b = box(); if (!b) return; let p = b.querySelector('.why'); if (!p) { p = document.createElement('div'); p.className = 'why'; b.append(p); } p.replaceChildren(...[title, text].filter(Boolean).map((t, i) => Object.assign(document.createElement(i ? 'span' : 'b'), { textContent: t })));
  if (stop) { for (const q of b.querySelectorAll('.spin, .line, .secs')) q.remove(); const a = Object.assign(document.createElement('button'), { textContent: 'Try again' }); a.onclick = () => location.reload(); b.append(a); stage('left'); }
}
export const noGraphics = (e) => { say('This browser can’t show 3D graphics.', HOW, true); console.error('[gate] no WebGL 2:', e?.message || e); };
export const outOfMemory = () => say('This device runs out of memory.', 'Closing other tabs and apps can help. If it still stops, the device is too old for the simulator.', true);
/** the renderer stands: does a graphics card draw, or the processor? */
export function onProcessor(gl) { const i = gl.getExtension('WEBGL_debug_renderer_info'), name = String(gl.getParameter(i ? i.UNMASKED_RENDERER_WEBGL : gl.RENDERER)); if (!SOFT.test(name)) return false; console.warn('[gate] no graphics card:', name); say('This browser isn’t using a graphics card, so this will take minutes and stutter.', HOW); return true; }
