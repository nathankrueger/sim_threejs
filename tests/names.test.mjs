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
