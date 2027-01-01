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

// The same in shader text, where nothing complains either: the dust behind the wheels was gone for an hour (2026-12-31). A comment there reaches to the end of the line, or to a `\n` written out
const SHADER = /(^|[;{}\s])((const\s+|highp\s+|out\s+|in\s+|uniform\s+)?(float|u?int|bool|[iub]?vec[234]|mat[234])\s+\w+\s*(=[^;]+)?;|(gl_\w+|\w+)(\.\w+)?\s*[-+*/]?=\s*[^=;]+;|(discard|return)\b[^;]*;|\}\s*$)/;
test('no shader code has slipped into a comment', () => {
  const found = [];
  for (const f of files('src')) { let open = false; fs.readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
    let q = open ? '`' : ''; for (let k = 0; k < l.length; k++) { const c = l[k];
      if (c === '\\') { k++; continue; } if (q && c === '/' && l[k + 1] === '/' && l[k - 1] !== ':') { const rest = l.slice(k), stop = [rest.indexOf('\\n'), rest.indexOf(q)].filter((n) => n >= 0), end = stop.length ? Math.min(...stop) : -1, t = l.slice(k + 2, end < 0 ? undefined : k + end); if (SHADER.test(t)) found.push(`${f}:${i + 1}  ${t.trim().slice(0, 160)}`); if (end < 0) break; k += end - 1; continue; }
      if (q) { if (c === q) q = ''; } else if (c === "'" || c === '"' || c === '`') q = c; else if (c === '/' && l[k + 1] === '/' && l[k - 1] !== ':') break; }
    open = q === '`'; }); }
  assert.equal(found.length, 0, `shader code inside comments:\n  ${found.join('\n  ')}`);
});
