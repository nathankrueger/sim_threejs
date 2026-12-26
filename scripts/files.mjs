// What is where: writes docs/FILES.md, one line for every file of src/, scripts/ and tests/, taken from the first comment of the file itself, so the list cannot say something else than the code.
//   node scripts/files.mjs            writes it (tests/files.test.mjs fails while it is out of date)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url)), FILE = 'docs/FILES.md', ROOMS = [['src', 'The simulator'], ['scripts', 'Tools'], ['tests', 'Tests']];
const filesIn = (dir) => fs.readdirSync(path.join(root, dir), { withFileTypes: true }).filter((e) => !/^(__pycache__|node_modules)$/.test(e.name))
  .flatMap((e) => (e.isDirectory() ? filesIn(`${dir}/${e.name}`) : /\.(m?js|sh|py|c)$/.test(e.name) ? [`${dir}/${e.name}`] : []));

/** The first sentence or two of a file's opening comment, on one line and at most 220 letters long. */
export function about(text) {
  const lines = text.replace(/^#!.*\n/, '').split('\n'), said = [], block = /^\s*\/\*/.test(lines[0]);
  for (const l of lines) {
    if (!(block ? !said.length || !/\*\//.test(said.at(-1)) : /^\s*(\/\/|#|""")/.test(l))) break;
    said.push(l); if (said.length > 5) break;
  }
  const all = said.map((l) => l.replace(/\*\/.*$/, '').replace(/^\s*(\/\*+|\*|\/\/+|#+|""")\s?/, '').replace(/"""\s*$/, '')), end = all.findIndex((l, i) => i && !l.trim());
  const t = all.slice(0, end < 0 ? undefined : end).filter((l, i) => !i || !/^\s{2,}/.test(l)).join(' ').replace(/[=-]{4,}/g, ' ').replace(/\s+/g, ' ').trim().replace(/[:,;]$/, '.');
  if (t.length <= 220) return t;
  const stop = t.slice(0, 220).search(/[.:;] [^.:;]*$/); return stop > 60 ? t.slice(0, stop + 1).replace(/[:;]$/, '.') : `${t.slice(0, 217).replace(/\s+\S*$/, '')} …`;
}

export function list() {
  const out = ['# Every file and what it does', '', 'Written by `node scripts/files.mjs` from the first comment of each file: change it there, not here. How the parts work together: [ARCHITECTURE.md](ARCHITECTURE.md); which control or detail lives where: [FEATURE_MAP.md](FEATURE_MAP.md).'];
  for (const [dir, title] of ROOMS) {
    const all = filesIn(dir), folders = [...new Set(all.map((f) => path.posix.dirname(f)))].sort(); out.push('', `## ${title} (\`${dir}/\`)`);
    for (const d of folders) {
      if (folders.length > 1) out.push('', `### ${d}/`); out.push('');
      for (const f of all.filter((q) => path.posix.dirname(q) === d).sort()) out.push(`- [${path.posix.basename(f)}](../${f}): ${about(fs.readFileSync(path.join(root, f), 'utf8'))}`);
    }
  }
  return `${out.join('\n')}\n`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) { fs.writeFileSync(path.join(root, FILE), list()); console.log(`${FILE} written`); }
