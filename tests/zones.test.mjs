// Which room is this place in? core/zones.js answers twice: in the shader, for every pixel, and in the page, for the eye and the lamps. The shader's own text is read here, turned into a script and asked about
// the same places as the page (no browser). Apart by a few millimetres, a lamp by the wall would light the wrong side, and the exposure would jump before you are through the door.
import test from 'node:test'; import assert from 'node:assert/strict'; import './fake-page.mjs';
const { ZONE_GLSL, placeZones, zoneAt, zoneUniforms } = await import('../src/core/zones.js'), THREE = await import('three');

/** the text of one function of the shader, as a script. Only what these functions use: numbers, vec3, comparisons */
const script = (name) => {
  const at = ZONE_GLSL.search(new RegExp(`(bool|float|vec3|int) ${name}\\(`)); assert.ok(at >= 0, name); let i = ZONE_GLSL.indexOf('{', at), deep = 0; for (;; i++) { if (ZONE_GLSL[i] === '{') deep++; else if (ZONE_GLSL[i] === '}' && !--deep) break; }
  const [head, ...rest] = ZONE_GLSL.slice(at, i + 1).split('{');
  return `function ${name}(${head.match(/\((.*)\)/)[1].replace(/\b(vec3|int|float) /g, '')}) {${rest.join('{')}`.replace(/\( lzWorldTo(Rig|Cab) \* vec4\( w, 1\.0 \) \)\.xyz/g, 'w').replace(/\b(float|vec3|int|bool) (\w+ =)/g, 'let $2');
};
const names = ['lzShell', 'lzRim', 'lzNose', 'lzIn', 'lzZoneW'];
const shader = (() => {
  const root = new THREE.Group(); root.updateMatrixWorld(); placeZones({ root }); const known = Object.fromEntries(Object.entries(zoneUniforms).map(([k, u]) => [k, u.value])); known.lzPlanes = known.lzPlanes.map((q) => ({ xyz: q, w: q.w }));
  const words = { ...known, abs: Math.abs, max: Math.max, clamp: THREE.MathUtils.clamp, vec3: (x, y, z) => ({ x, y, z }), dot: (a, b) => a.x * b.x + a.y * b.y + a.z * b.z, all: (l) => l.every(Boolean), greaterThan: (a, b) => [a.x > b.x, a.y > b.y, a.z > b.z], lessThan: (a, b) => [a.x < b.x, a.y < b.y, a.z < b.z] };
  return new Function(...Object.keys(words), `${names.map(script).join('\n')}\nreturn lzZoneW;`)(...Object.values(words));
})();

test('the shader and the page put every place into the same room', () => {
  const lo = zoneUniforms.lzNicheMin.value, hi = zoneUniforms.lzNicheMax.value, seen = [0, 0, 0], wrong = []; let row = 1; const chance = () => (row = (row * 48271) % 2147483647) / 2147483647;      // the same places every time
  for (let i = 0; i < 1e6; i++) {
    const p = { x: -2.6 + 7.4 * chance(), y: 0.6 + 3.2 * chance(), z: -1.35 + 2.7 * chance() }; if (p.x > lo.x && p.x < hi.x && p.y > lo.y && p.y < hi.y && p.z > lo.z && p.z < hi.z) continue;      // the outdoor shower's box: nobody stands in it, and lamps have a test of their own (lampZone)
    const a = shader(p), b = zoneAt(p); seen[b]++; if (a !== b) wrong.push(`${p.x.toFixed(3)}, ${p.y.toFixed(3)}, ${p.z.toFixed(3)}: shader ${a}, page ${b}`);
  }
  assert.ok(seen.every((n) => n > 50000), `hardly any places in one of the rooms, so this proved nothing: ${seen}`); assert.deepEqual(wrong.slice(0, 10), [], `${wrong.length} places`);
});
