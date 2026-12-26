// The about page: docs/OVERVIEW.md, docs/EFFORT.md and docs/CORRECTIONS.md as they were when the site was built. The two logs are rewritten with every commit.
import { markdown } from './markdown.js';
import overview from '../../docs/OVERVIEW.md?raw';
import effort from '../../docs/EFFORT.md?raw';
import corrections from '../../docs/CORRECTIONS.md?raw';

const DIAGRAMS = import.meta.glob('../../docs/diagrams/*.svg', { query: '?raw', import: 'default', eager: true });
const PAGES = { overview, effort, corrections }, main = document.querySelector('article'), html = {};
const link = (h) => { const f = /([A-Z]+)\.md$/.exec(h)?.[1].toLowerCase(); return Object.hasOwn(PAGES, f) ? '#' + f : /^https?:/.test(h) ? h : null; };
const image = (h, alt) => { const svg = DIAGRAMS['../../docs/' + h]; return svg ? `<span class="figure" tabindex="0">${svg}</span>` : alt; };
document.querySelector('.stamp').textContent = typeof __BUILD_STAMP__ !== 'undefined' ? __BUILD_STAMP__ : '';

/** Tables of more than 40 rows get a box to search them. */
function searchable(table) {
  const rows = [...table.tBodies[0].rows]; if (rows.length <= 40) return;
  const text = rows.map((r) => r.textContent.toLowerCase()), bar = document.createElement('div'); bar.className = 'find';
  bar.innerHTML = `<input type="search" placeholder="Search these ${rows.length} rows" aria-label="Search the table"><span role="status"></span>`; const [box, count] = bar.children;
  box.oninput = () => { const w = box.value.toLowerCase().split(/\s+/).filter(Boolean); let n = 0; rows.forEach((r, i) => { const on = w.every((q) => text[i].includes(q)); r.hidden = !on; n += on; }); count.textContent = w.length ? `${n} of ${rows.length}` : ''; };
  table.closest('.table').before(bar);
}
function show() {
  const wish = location.hash.slice(1), id = Object.hasOwn(PAGES, wish) ? wish : 'overview';
  main.innerHTML = html[id] ||= markdown(PAGES[id], { link, image }); main.querySelectorAll('table').forEach(searchable);
  for (const a of document.querySelectorAll('nav a')) a.toggleAttribute('aria-current', a.hash === '#' + id);
  scrollTo(0, 0);
}
addEventListener('hashchange', show); show();
