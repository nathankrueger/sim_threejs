// A shader without the parts that do nothing: comments, branches that are switched off, macros and functions nobody uses. What is left means
// exactly the same; three.js sends about 100 kB per program, of which a quarter does something. Used by scripts/shaders.mjs.
const WORD = /[A-Za-z_]\w*/g, open = (n) => /^(GL_|__)/.test(n);                       // macros only the browser knows: such a branch is left alone

function evaluate(expr, M) {
  let s = expr.replace(/defined\s*(?:\(\s*(\w+)\s*\)|(\w+))/g, (_, a, b) => { const n = a || b; if (open(n)) throw 0; return M.has(n) ? '1' : '0'; });
  for (let k = 0; k < 20; k++) { const t = s.replace(WORD, (n) => { if (open(n)) throw 0; const m = M.get(n); if (m?.params) throw 0; return m ? ` (${m.body || 0}) ` : '0'; }); if (t === s) break; s = t; }
  s = s.replace(/\b(\d+)u\b/g, '$1'); if (!/^[\d\s()+\-*/%<>=!&|^~.]*$/.test(s)) throw 0;
  return !!Function(`return (${s})`)();
}

export function shrink(src) {
  const lines = src.replace(/\/\*[\s\S]*?\*\//g, ' ').replace(/\/\/[^\n]*/g, '').replace(/\\\n/g, ' ').split('\n').map((l) => l.trim().replace(/\s+/g, ' ')).filter(Boolean);
  // ---- branches
  const M = new Map(), out = [], stack = []; const live = () => stack.every((q) => q.on);
  for (const l of lines) {
    const d = l.match(/^#\s*(\w+)\s*(.*)$/);
    if (!d) { if (live()) out.push(l); continue; }
    const [, k, rest] = d;
    if (k === 'ifdef' || k === 'ifndef' || k === 'if') {
      if (!live()) { stack.push({ on: false, done: true }); continue; }
      let v; try { if (k === 'if') v = evaluate(rest, M); else { const n = rest.trim(); if (open(n)) throw 0; v = M.has(n) === (k === 'ifdef'); } } catch { v = null; }
      if (v === null) { stack.push({ on: true, keep: true }); out.push(`#${k} ${rest}`); } else stack.push({ on: v, done: v });
    } else if (k === 'elif' || k === 'else') {
      const q = stack[stack.length - 1]; if (q.keep) { out.push(l); continue; }
      if (q.done) { q.on = false; continue; }
      const up = stack.slice(0, -1).every((z) => z.on); let v = up; if (up && k === 'elif') v = evaluate(rest, M); q.on = v; q.done = v;
    } else if (k === 'extension' && /multi_draw/.test(rest) && !/gl_DrawID/.test(src)) continue;                 // named by three for every batch; ours do not use it
    else if (k === 'endif') { if (stack.pop().keep) out.push(l); }
    else if (live()) {
      if (k === 'define') { const m = rest.match(/^(\w+)(\(([^)]*)\))?\s*(.*)$/); if (stack.some((q) => q.keep)) throw new Error('macro in an open branch: ' + l); M.set(m[1], { params: m[2], body: m[4] }); }
      if (k === 'undef') M.delete(rest.trim());
      out.push(l);
    }
  }
  if (stack.length) throw new Error('branches do not close');
  // ---- pieces at the top level: macros, functions, everything else
  const text = out.join('\n'), items = []; let i = 0;
  while (i < text.length) {
    if (text[i] === '\n' || text[i] === ' ') { i++; continue; }
    if (text[i] === '#') { const e = text.indexOf('\n', i), t = text.slice(i, e < 0 ? text.length : e), m = t.match(/^#\s*define (\w+)/); items.push({ t, name: m?.[1], kind: m ? 'macro' : 'line' }); i += t.length; continue; }
    let j = i, depth = 0; const start = i;                                              // up to the ; or the closing brace
    for (;; j++) { const c = text[j]; if (c === undefined) break; if (c === '{') depth++; else if (c === '}') { depth--; if (!depth && !/^\s*(\w+\s*(\[\w*\])?)?\s*;/.test(text.slice(j + 1, j + 60))) { j++; break; } } else if (c === ';' && !depth) { j++; break; } }
    const t = text.slice(start, j), f = t.match(/^(?:(?:highp|mediump|lowp|const)\s+)*[\w\]\[]+\s+(\w+)\s*\([^{};]*\)\s*(\{|;$)/); items.push({ t, name: f?.[1], kind: f ? 'function' : 'line' }); i = j;
  }
  // ---- what is reachable from main() and from the lines that stay
  const by = new Map(); for (const q of items) if (q.name) (by.get(q.name) || by.set(q.name, []).get(q.name)).push(q);
  const todo = items.filter((q) => q.kind === 'line'), use = (n) => { for (const q of by.get(n) || []) if (!q.used) { q.used = true; todo.push(q); } }; use('main');
  while (todo.length) for (const n of todo.pop().t.match(WORD) || []) use(n);
  return items.filter((q) => q.kind === 'line' || q.used).map((q) => q.t).join('\n') + '\n';
}
