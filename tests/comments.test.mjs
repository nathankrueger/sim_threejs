// Lines here are long and end in a comment. Three times a statement was added behind that comment, or the comment into the middle of the line, and silently stopped existing: a hover that took
// seconds, moulded edges without their skin, the forest gone. This looks for code inside comments; what is meant as text can be put in backticks.
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs'; import path from 'node:path';

const files = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(path.join(d, e.name)) : /\.m?js$/.test(e.name) ? [path.join(d, e.name)] : []));
/** where the line's comment begins, outside of strings, patterns and web addresses */
const comment = (l) => { let q = ''; for (let i = 0; i < l.length; i++) { const c = l[i]; if (q) { if (c === '\\') i++; else if (c === q) q = ''; } else if (c === "'" || c === '"' || c === '`') q = c; else if (c === '/' && l[i + 1] === '/' && l[i - 1] !== ':' && l[i - 1] !== '\\') return i; } return -1; };
const CODE = /(^|[;}\s])(return\b[^.,]*;|(const|let)\s+[\w{[][^=]*=|[A-Za-z_$][\w$]*(\.[\w$]+)+\s*(\([^)]*\)|=[^=].*)\s*;|\}\s*$)/;

test('no code has slipped into a comment', () => {
  const found = [];
  for (const f of [...files('src'), ...files('scripts')]) fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
    const k = comment(l); if (k < 1 || !l.slice(0, k).trim()) return;                          // a line that is only a comment is text
    const t = l.slice(k + 2).replace(/`[^`]*`/g, ''); if (CODE.test(t)) found.push(`${f}:${i + 1}  ${t.trim().slice(0, 160)}`);
  });
  assert.equal(found.length, 0, `code inside comments:\n  ${found.join('\n  ')}`);
});
