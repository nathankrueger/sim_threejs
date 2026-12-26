// docs/FILES.md says for every file what it does. It is made from the files' own first comments; a new, renamed or gone file, or one without such a comment, shows up here.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { list } from '../scripts/files.mjs';

test('the list of files is up to date, and every file says what it is', () => {
  const now = list(), was = fs.existsSync('docs/FILES.md') ? fs.readFileSync('docs/FILES.md', 'utf8') : '', lines = (t) => new Set(t.split('\n')), a = lines(now), b = lines(was);
  assert.deepEqual([...a].filter((l) => l.startsWith('- [') && l.length - l.indexOf('): ') < 20), [], 'a file does not say in its first line what it does');
  assert.deepEqual({ new: [...a].filter((l) => !b.has(l)).slice(0, 5), gone: [...b].filter((l) => !a.has(l)).slice(0, 5) }, { new: [], gone: [] }, 'run: node scripts/files.mjs');
});
