// another core: takes the name of a recipe and gives back its numbers (far.js)
import { RECIPES } from './recipes.js';
const buffers = (o, list = []) => { if (ArrayBuffer.isView(o)) list.push(o.buffer); else if (o && typeof o === 'object') for (const v of Object.values(o)) buffers(v, list); return list; };
self.onmessage = ({ data: { id, recipe, args } }) => { const out = RECIPES[recipe](...args); self.postMessage({ id, out }, [...new Set(buffers(out))]); };
