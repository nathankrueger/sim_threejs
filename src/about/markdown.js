// Markdown → HTML for our own notes (docs/*.md): headings, paragraphs, lists, tables with alignment, bold, italics, code, links and pictures.
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
export const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

/** Inline marks. `link(href)` says where a link goes; null leaves plain text (a file that is not part of the site). */
function inline(s, link, image) {
  const code = []; s = s.replace(/`([^`]+)`/g, (_, c) => `\u0000${code.push(esc(c)) - 1}\u0000`);
  return esc(s)
    .replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, h) => image(h, alt))
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, t, h) => { const to = link(h.replace(/&amp;/g, '&')); return to ? `<a href="${esc(to)}">${t}</a>` : t; })
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/(^|[^\w*])\*([^*\s][^*]*?)\*(?!\w)/g, '$1<em>$2</em>')
    .replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${code[i]}</code>`);
}
const cells = (row) => row.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));

export function markdown(src, { link = (h) => (/^(https?:|#)/.test(h) ? h : null), image = (h, alt) => alt } = {}) {
  const L = src.replace(/\r/g, '').split('\n'), out = [], at = (s) => inline(s, link, image); let i = 0;
  const item = /^(\s*)([-*]|\d+\.)\s+(.*)$/;
  const list = (depth) => { // items indented by at least `depth`; deeper ones become a list inside the item above
    const ordered = /\d/.test(item.exec(L[i])[2]), tag = ordered ? 'ol' : 'ul', rows = [];
    while (i < L.length) { const m = item.exec(L[i]); if (m && m[1].length > depth + 1 && rows.length) { rows.push(rows.pop() + list(m[1].length)); continue; } if (m && m[1].length >= depth) { rows.push(at(m[3])); i++; } else if (!m && /^\s{2,}\S/.test(L[i]) && rows.length) rows.push(rows.pop() + ' ' + at(L[i++].trim())); else break; }
    return `<${tag}>${rows.map((r) => `<li>${r}</li>`).join('')}</${tag}>`;
  };
  while (i < L.length) {
    const s = L[i], h = /^(#{1,6})\s+(.*)$/.exec(s);
    if (!s.trim()) { i++; continue; }
    if (h) { out.push(`<h${h[1].length} id="${slug(h[2])}">${at(h[2])}</h${h[1].length}>`); i++; continue; }
    if (/^```/.test(s)) { const c = []; for (i++; i < L.length && !/^```/.test(L[i]); i++) c.push(L[i]); i++; out.push(`<pre><code>${esc(c.join('\n'))}</code></pre>`); continue; }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(s)) { out.push('<hr>'); i++; continue; }
    if (/^\s*\|/.test(s) && /^\s*\|?[\s:|-]+\|?\s*$/.test(L[i + 1] || '')) {
      const head = cells(s), al = cells(L[i + 1]).map((c) => (/^:.*:$/.test(c) ? 'mid' : /:$/.test(c) ? 'num' : '')), row = (r, t) => `<tr>${head.map((_, k) => `<${t}${al[k] ? ` class="${al[k]}"` : ''}>${at(r[k] ?? '')}</${t}>`).join('')}</tr>`, body = [];
      for (i += 2; i < L.length && /^\s*\|/.test(L[i]); i++) body.push(row(cells(L[i]), 'td'));
      out.push(`<div class="table"><table>${head.some(Boolean) ? `<thead>${row(head, 'th')}</thead>` : ''}<tbody>${body.join('')}</tbody></table></div>`); continue;
    }
    if (item.test(s)) { out.push(list(item.exec(s)[1].length)); continue; }
    if (/^>\s?/.test(s)) { const q = []; for (; i < L.length && /^>\s?/.test(L[i]); i++) q.push(L[i].replace(/^>\s?/, '')); out.push(`<blockquote>${at(q.join(' '))}</blockquote>`); continue; }
    const p = []; while (i < L.length && L[i].trim() && !/^(#{1,6}\s|```|\s*\||>)/.test(L[i]) && !(p.length && item.test(L[i]))) p.push(L[i++].trim()); out.push(`<p>${at(p.join(' '))}</p>`);
  }
  return out.join('\n');
}
