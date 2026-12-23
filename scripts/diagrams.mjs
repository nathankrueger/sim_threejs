// Block diagrams for docs/OVERVIEW.md → docs/diagrams/*.svg (committed; the about page shows them too).   node scripts/diagrams.mjs
import fs from 'node:fs';
const OUT = new URL('../docs/diagrams/', import.meta.url).pathname; fs.mkdirSync(OUT, { recursive: true });
const C = { bg: '#0b0e12', box: '#161c24', line: '#3a4654', ink: '#e8edf2', dim: '#9aa6b2', acc: '#7fd4ff', group: '#10151b' }, esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const wide = (s, px, bold) => [...s].reduce((w, c) => w + (/[ilj.,'’:;|!ft()]/.test(c) ? 0.31 : /[mwMW]/.test(c) ? 0.86 : /[A-Z0-9]/.test(c) ? 0.64 : c === ' ' ? 0.28 : 0.545), 0) * px * (bold ? 1.05 : 1);

function draw(name, W, H, title, build) {
  const o = [], text = (x, y, s, { px = 14, fill = C.ink, bold = false, anchor = 'start' } = {}) => o.push(`<text x="${x}" y="${y}" font-size="${px}" fill="${fill}"${bold ? ' font-weight="600"' : ''}${anchor === 'start' ? '' : ` text-anchor="${anchor}"`}>${esc(s)}</text>`);
  const wrap = (s, px, w) => { const L = ['']; for (const t of s.split(' ')) { const n = L.at(-1) ? L.at(-1) + ' ' + t : t; if (wide(n, px) > w && L.at(-1)) L.push(t); else L[L.length - 1] = n; } return L; };
  const api = {
    /** a box: a bold name and, under it, a line or two of what it is */
    box(x, y, w, h, head, sub = '', { edge = C.line, center = false } = {}) {
      o.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="${C.box}" stroke="${edge}"/>`);
      const a = wrap(head, 14.5, w - 24), b = sub ? wrap(sub, 12.5, w - 24) : [], tall = a.length * 18 + b.length * 16 + (b.length ? 3 : 0); if (tall > h - 6) console.warn(`${name}: "${head}" does not fit (${tall} in ${h})`);
      let ty = y + (h - tall) / 2 + 14; const tx = center ? x + w / 2 : x + 12, anchor = center ? 'middle' : 'start'; for (const l of a) { text(tx, ty, l, { px: 14.5, bold: true, anchor }); ty += 18; } ty += b.length ? 1 : 0; for (const l of b) { text(tx, ty, l, { px: 12.5, fill: C.dim, anchor }); ty += 16; }
    },
    group(x, y, w, h, head) { o.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="${C.group}" stroke="${C.line}" stroke-dasharray="none"/>`); text(x + 14, y + 23, head, { px: 14.5, bold: true, fill: C.acc }); },
    /** an arrow along corner points; the label sits at `at` */
    arrow(pts, label, at, { both = false, anchor = 'middle' } = {}) { o.push(`<polyline points="${pts.map((p) => p.join(',')).join(' ')}" fill="none" stroke="${C.acc}" stroke-width="1.6" marker-end="url(#a)"${both ? ' marker-start="url(#b)"' : ''}/>`); if (label) [].concat(label).forEach((l, i) => text(at[0], at[1] + i * 15, l, { px: 12.5, fill: C.dim, anchor })); },
    text,
  };
  build(api);
  fs.writeFileSync(OUT + name + '.svg', `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="${esc(title)}" font-family="system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans', sans-serif"><title>${esc(title)}</title><defs><marker id="a" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto"><path d="M0 0.8 9.5 5 0 9.2z" fill="${C.acc}"/></marker><marker id="b" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0 0.8 9.5 5 0 9.2z" fill="${C.acc}"/></marker></defs><rect width="${W}" height="${H}" rx="12" fill="${C.bg}"/>${o.join('')}</svg>\n`);
}

draw('overview', 900, 540, 'From photos to the screen', ({ box, group, arrow }) => {
  box(20, 40, 170, 76, 'Forest and ground', 'free photos from Poly Haven');
  box(20, 208, 170, 92, 'Photos of the rig', 'with a dimension drawing and the brochure; never published');
  box(20, 400, 170, 76, 'Corrections', 'what the owner sees and reports');
  group(260, 20, 410, 164, 'Made once, beforehand');
  box(274, 56, 122, 112, 'Surfaces', 'oak, wallpaper, felt, counter'); box(404, 56, 122, 112, 'Duvet', 'a cloth simulation'); box(534, 56, 122, 112, 'Indirect light', 'traced ray by ray, in C');
  group(260, 262, 410, 250, 'The program (JavaScript)');
  box(274, 298, 122, 92, 'Dimensions', 'one file for the whole rig'); box(404, 298, 122, 92, 'Truck', 'body, cab, engine bay'); box(534, 298, 122, 92, 'Camper, outside', 'shell, doors, bays');
  box(274, 402, 122, 92, 'Camper, inside', 'kitchen, bath, bed'); box(404, 402, 122, 92, 'Engine', 'light, walking, RV systems'); box(534, 402, 122, 92, 'Controls on screen', 'buttons, lists, touch');
  box(740, 262, 140, 64, 'Build', 'Vite', { center: true }); box(740, 366, 140, 64, 'Web server', 'plain files', { center: true }); box(740, 470, 64, 44, 'PC', '', { center: true }); box(812, 470, 68, 44, 'Phone', '', { center: true });
  arrow([[190, 78], [260, 78]]);
  arrow([[190, 234], [226, 234], [226, 140], [260, 140]], ['colours,', 'patterns'], [234, 200], { anchor: 'start' });
  arrow([[190, 274], [226, 274], [226, 330], [260, 330]], ['sizes'], [220, 322], { anchor: 'end' });
  arrow([[190, 438], [260, 438]]);
  arrow([[370, 184], [370, 262]], 'loaded at the start', [380, 228], { anchor: 'start' });
  arrow([[595, 262], [595, 184]], ['finished', 'shapes'], [604, 220], { anchor: 'start' });
  arrow([[670, 294], [740, 294]]); arrow([[810, 326], [810, 366]]); arrow([[775, 430], [775, 470]]); arrow([[846, 430], [846, 470]]);
});

draw('loop', 900, 312, 'How a part gets made and corrected', ({ box, arrow }) => {
  const W = 180, X = [20, 247, 473, 700];
  box(X[0], 30, W, 82, '1. Look', 'find every photo that shows the part'); box(X[1], 30, W, 82, '2. Measure', 'against something of known size'); box(X[2], 30, W, 82, '3. Write', 'code that builds the part'); box(X[3], 30, W, 82, '4. Render', 'from where the photo was taken');
  box(X[3], 200, W, 82, '5. Compare', 'picture beside photo'); box(X[2], 200, W, 82, '6. Test', 'walking, clicking, light, collisions'); box(X[1], 200, W, 82, '7. Publish', 'log, commit, build, copy'); box(X[0], 200, W, 82, '8. Owner looks', 'and sends a picture of what is wrong');
  for (let i = 0; i < 3; i++) { arrow([[X[i] + W, 71], [X[i + 1], 71]]); arrow([[X[3 - i], 241], [X[2 - i] + W, 241]]); }
  arrow([[820, 112], [820, 200]]); arrow([[110, 200], [110, 112]], 'next round', [120, 160], { anchor: 'start' });
  arrow([[750, 200], [750, 156], [563, 156], [563, 112]], 'not right yet', [656, 148]);
});

draw('light', 900, 420, 'What makes the colour of one spot', ({ box, group, arrow }) => {
  group(20, 20, 330, 380, 'Light that reaches the spot');
  box(34, 56, 302, 74, 'Sun', 'live, with a shadow map redrawn when something moves'); box(34, 142, 302, 74, 'Sky and bounced light', 'worked out beforehand, stored in a 3D grid'); box(34, 228, 302, 74, 'Lamps that are on', 'live, each with the size and shape of its lens'); box(34, 314, 302, 74, 'Reflections', 'the forest outside, the room inside, real mirrors');
  box(430, 56, 190, 92, 'Material', 'colour, bumps, shine, clear coat'); box(430, 200, 190, 100, 'Shader', 'a small program on the graphics chip, run for every pixel', { edge: C.acc });
  box(680, 56, 180, 92, 'Exposure', 'opens and closes like an eye'); box(680, 200, 180, 100, 'Pixel on the screen', 'after glow, lens and film-like tones');
  arrow([[350, 250], [430, 250]]); arrow([[525, 148], [525, 200]]); arrow([[620, 250], [680, 250]]); arrow([[770, 148], [770, 200]]); arrow([[860, 250], [882, 250], [882, 102], [860, 102]], ['how bright the last picture was', 'sets the exposure for the next'], [770, 324]);
});

draw('frame', 900, 470, 'One picture, many times a second', ({ box, group, arrow, text }) => {
  group(20, 20, 400, 430, 'Processor'); group(480, 20, 400, 430, 'Graphics chip');
  const L = [['1. Read input', 'mouse, keys, joystick, touch'], ['2. Move things', 'doors, fans, water, tanks, battery, engine'], ['3. Walk', 'floors, walls, head room, doors that swing'], ['4. Place what moved', 'the rest keeps its place'], ['5. Choose what to draw', 'only what lines up with a window or door']];
  const R = [['6. Shadows', 'only when something moved'], ['7. Mirrors and black glass', 'only when they are in view'], ['8. The scene', 'light and material for every pixel'], ['9. Soft contact shadows', 'in corners and under things'], ['10. Glow, lens, tones', 'then onto the screen']];
  const y = (i) => 58 + i * 78; L.forEach(([a, b], i) => { box(38, y(i), 364, 58, a, b); if (i) arrow([[220, y(i) - 20], [220, y(i)]]); }); R.forEach(([a, b], i) => { box(498, y(i), 364, 58, a, b); if (i) arrow([[680, y(i) - 20], [680, y(i)]]); });
  arrow([[402, y(4) + 29], [450, y(4) + 29], [450, y(0) + 29], [498, y(0) + 29]]);
});

draw('systems', 900, 500, 'The RV systems and what depends on what', ({ box, group, arrow }) => {
  group(20, 20, 860, 142, 'Power'); group(20, 178, 860, 142, 'Water'); group(20, 336, 860, 142, 'Propane');
  box(36, 60, 150, 84, 'Solar panels', 'follow the height of the sun'); box(206, 60, 170, 84, 'Shore power or generator', '120 V'); box(456, 60, 150, 84, 'Battery', '12 V, charge and voltage'); box(666, 54, 204, 44, 'Pump, fans, furnace, TV'); box(666, 106, 204, 44, 'AC, microwave');
  arrow([[186, 78], [196, 78], [196, 50], [530, 50], [530, 60]]); arrow([[376, 90], [456, 90]], 'charges', [416, 82]); arrow([[606, 84], [666, 84]], '12 V', [636, 76]); arrow([[376, 128], [430, 128], [430, 152], [642, 152], [642, 128], [666, 128]], '120 V', [403, 121]);
  box(36, 218, 150, 84, 'Fresh tank', '36 gal'); box(236, 218, 140, 84, 'Pump', 'keeps the pressure up'); box(456, 218, 150, 84, 'Taps, showers, toilet', ''); box(676, 212, 188, 44, 'Grey tank, 40 gal'); box(676, 264, 188, 44, 'Black tank, 18 gal');
  arrow([[186, 260], [236, 260]]); arrow([[376, 260], [456, 260]], 'cold and hot', [416, 252]); arrow([[606, 240], [676, 240]]); arrow([[606, 284], [676, 284]]);
  box(36, 376, 150, 84, 'Two cylinders', 'switch over when one is empty'); box(236, 376, 140, 84, 'Regulator', 'valves open or shut'); box(456, 376, 150, 84, 'Water heater', '6 gal, gas or 120 V'); box(676, 370, 188, 44, 'Stove and oven'); box(676, 422, 188, 44, 'Furnace, fridge');
  arrow([[186, 418], [236, 418]]); arrow([[376, 418], [456, 418]]); arrow([[416, 418], [416, 366], [640, 366], [640, 392], [676, 392]]); arrow([[640, 392], [640, 444], [676, 444]]); arrow([[531, 376], [531, 302]], 'hot water', [541, 344], { anchor: 'start' });
});
