// Parts find what belongs to others by a name in quotes; a letter wrong, or a name that has gone, only shows when that line is reached, and `mat()` then takes a whole part of the rig down. Here every
// name that is asked for in the code is looked up where it should come from (no browser).
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';
const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : /\.js$/.test(e.name) ? [path.join(d, e.name)] : []));
const code = files('src').map((f) => ({ f, s: fs.readFileSync(f, 'utf8') })), found = (re) => code.flatMap(({ f, s }) => [...s.matchAll(re)].map((m) => ({ f, name: m[1] }))), all = code.map((q) => q.s).join('\n');
const missing = (asked, there) => [...new Set(asked.filter((q) => !there(q.name)).map((q) => `${q.name} (${q.f})`))];

test('every material asked for by its name is in the library', () => {
  const there = new Set([...fs.readFileSync('src/core/materials.js', 'utf8').matchAll(/^ {2}(\w+): \(\) =>/gm)].map((m) => m[1])), asked = [...found(/(?<![\w.])mat\('(\w+)'\)/g), ...found(/\bmatTiled\('(\w+)'/g)]; assert.ok(asked.length > 200 && there.size > 30, `${asked.length}, ${there.size}: looked in the wrong place`); assert.deepEqual(missing(asked, (n) => there.has(n)), []);
});
test('every picture recipe asked for is there', () => {
  const src = fs.readFileSync('src/core/recipes.js', 'utf8'), asked = [...found(/\bfarSet\([^,]+, \d+, \d+, '(\w+)'/g), ...found(/(?<![\w.])far\('(\w+)'/g)]; assert.ok(asked.length > 5); assert.deepEqual(missing(asked, (n) => new RegExp(`^ {2}${n}[(:]`, 'm').test(src)), []);
});
test('every device on the bus is put there by somebody', () => {
  const asked = [...found(/\bdevices\['([\w.]+)'\]/g), ...found(/\bdevices\??\.(\w+)\b/g)].filter((q) => q.name !== 'js'), made = (n) => all.includes(`devices['${n}'] = `) || all.includes(`devices.${n} = `) || (/^fan\./.test(n) && all.includes("devices['fan.' + id] = ")) || (/^awning\./.test(n) && all.includes('app.devices[id] = api') && all.includes(`'${n}'`)); assert.ok(asked.length > 20); assert.deepEqual(missing(asked, made), []);
});
test('every light asked for by its name is made by somebody', () => { const asked = found(/\bgetLight\('([\w.]+)'\)/g); assert.ok(asked.length > 2); assert.deepEqual(missing(asked, (n) => new RegExp(`(?<!getLight\\()'${n.replaceAll('.', '\\.')}'`).test(all)), []); });

// numbers and conditions that have to stand in two places, because the places cannot read each other
test('a ceiling lamp shines the same way in the baked light (tracer.c) as in the shader', () => {
  const c = fs.readFileSync('scripts/gi/tracer.c', 'utf8').split('\n').find((l) => /l->soft > 0\.5f/.test(l)) || '', L = Object.fromEntries([...fs.readFileSync('src/core/lightshader.js', 'utf8').match(/LOBE = \{([^}]+)\}/)[1].matchAll(/(\w+): '?([\d.]+)'?/g)].map((m) => [m[1], +m[2]]));
  const n = (re) => { const m = re.exec(c); assert.ok(m, `the line in tracer.c has changed: ${re}`); return m.slice(1).map(Number); };
  assert.deepEqual(n(/\(k - ([\d.]+)f\) \/ ([\d.]+)f, s = fabsf\(k - ([\d.]+)f\) \/ ([\d.]+)f/), [L.from, +(L.to - L.from).toFixed(6), L.mid, L.reach]); assert.deepEqual(n(/f \*= \(([\d.]+)f \+ ([\d.]+)f \* t/), [L.up, L.down]); assert.deepEqual(n(/([\d.]+)f \* \(1 - s \* s/), [L.side]); assert.deepEqual(n(/r2 \/ \(r2 \+ ([\d.]+)f\)/), [L.near]);
});
test('what is drawn last, walls and linings, is known by the names its materials really have', () => { // renderer.js: renamed, it would be drawn early again, and a third of all pixels painted for nothing
  const lists = [...fs.readFileSync('src/core/renderer.js', 'utf8').matchAll(/\b(?:ROOM|BEHIND) = \/\^(?:\(batch:\)\?)?\(([\w|]+)\)/g)].flatMap((m) => m[1].split('|')); assert.equal(lists.length, 7);
  const made = code.filter((q) => !q.f.endsWith('renderer.js')).map((q) => q.s).join('\n'); assert.deepEqual(lists.filter((n) => !new RegExp(`^ {2}${n}: \\(|name: '${n}'|mat\\('${n}', 0x`, 'm').test(made)), []);
});
test('index.html and the app agree on what a phone is (or the ready-made shapes are fetched twice)', () => {
  const same = (f) => fs.readFileSync(f, 'utf8').match(/matchMedia\('\(pointer: coarse\)'\)\.matches \|\| 'ontouchstart' in window/g)?.length; assert.equal(same('index.html'), 1); assert.equal(same('src/core/app.js'), 1);
});

// A name that is declared nowhere (left over when lines move from one file to another) stops the program only when its line is reached, perhaps once an evening. Every file is read as the browser reads it
// and each name looked up: in the file itself, in any of its functions, or among those every page has.
const PAGE = new Set(`undefined NaN Infinity globalThis window self document location navigator performance console localStorage sessionStorage history screen matchMedia devicePixelRatio crypto reportError
  Object Array String Number Boolean Symbol BigInt Math Date JSON RegExp Error TypeError RangeError Promise Proxy Reflect Map Set WeakMap WeakSet WeakRef Function Intl eval parseInt parseFloat isNaN isFinite atob btoa structuredClone encodeURIComponent decodeURIComponent
  ArrayBuffer SharedArrayBuffer DataView Int8Array Uint8Array Uint8ClampedArray Int16Array Uint16Array Int32Array Uint32Array Float32Array Float64Array TextDecoder TextEncoder
  setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame requestIdleCallback queueMicrotask addEventListener removeEventListener dispatchEvent postMessage onmessage scrollTo getComputedStyle innerWidth innerHeight
  isSecureContext Event CustomEvent KeyboardEvent MessageChannel Worker Blob URL URLSearchParams fetch Response Request Headers AbortController Image ImageData ImageBitmap createImageBitmap OffscreenCanvas Path2D DOMMatrix DOMException FontFace
  Element HTMLElement HTMLCanvasElement HTMLImageElement CanvasRenderingContext2D WebGL2RenderingContext MutationObserver ResizeObserver IntersectionObserver AudioContext AudioWorkletNode AudioWorkletProcessor registerProcessor sampleRate currentTime
  __BUILD_STAMP__ __FILES__ arguments`.split(/\s+/)), NODE = new Set(['process', 'Buffer', 'setImmediate', 'PerformanceObserver', 'Document', 'AbortSignal']);      // NODE: scripts and tests only
test('no name is used that is declared nowhere', async () => {
  const { parseAst } = await import('vite'), wrong = [], mjs = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? mjs(path.join(d, e.name)) : /\.mjs$/.test(e.name) ? [path.join(d, e.name)] : [])), tools = ['scripts', 'tests', 'src'].flatMap(mjs).map((f) => ({ f, s: fs.readFileSync(f, 'utf8') }));
  for (const { f, s } of [...code, ...tools]) {
    const known = new Set(), used = new Map();
    const bind = (n) => { if (!n) return; if (n.type === 'Identifier') known.add(n.name); else if (n.type === 'ObjectPattern') n.properties.forEach((p) => bind(p.value || p.argument)); else if (n.type === 'ArrayPattern') n.elements.forEach(bind); else if (n.type === 'AssignmentPattern') bind(n.left); else if (n.type === 'RestElement') bind(n.argument); };
    const walk = (n, up, key) => {
      if (!n || typeof n !== 'object') return; if (Array.isArray(n)) { for (const q of n) walk(q, up, key); return; } if (typeof n.type !== 'string') return;
      if (n.type === 'VariableDeclarator') bind(n.id); if (/Function/.test(n.type)) { bind(n.id); n.params.forEach(bind); } if (/^Class/.test(n.type)) bind(n.id); if (n.type === 'CatchClause') bind(n.param); if (/^Import.*Specifier$/.test(n.type)) { bind(n.local); return; } if (n.type === 'ExportSpecifier' || n.type === 'LabeledStatement' && walk(n.body, n, 'body') === null) return;
      if (n.type === 'Identifier') { const name = up && ((up.type === 'MemberExpression' && key === 'property' && !up.computed) || (/^(Property|MethodDefinition|PropertyDefinition)$/.test(up.type) && key === 'key' && !up.computed && !up.shorthand) || (/^(Break|Continue|Labeled)Statement$/.test(up.type) && key === 'label') || up.type === 'MetaProperty'); if (!name && !used.has(n.name)) used.set(n.name, s.slice(0, n.start).split('\n').length); return; }
      for (const k in n) if (k !== 'type' && k !== 'start' && k !== 'end') walk(n[k], n, k);
    };
    walk(parseAst(s), null, ''); for (const [n, line] of used) if (!known.has(n) && !PAGE.has(n) && !(NODE.has(n) && f.endsWith('.mjs'))) wrong.push(`${n} (${f}:${line})`);
  }
  assert.deepEqual(wrong, []);
});
