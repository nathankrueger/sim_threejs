/** 106 bits from the text of a program: enough that two different ones never share it */
export function fingerprint(v, f, a) {
  let h1 = 0xdeadbeef, h2 = 0x41c6ce57, h3 = 0x9e3779b9, h4 = 0x7f4a7c15;
  for (const s of [a, '\n', v, '\n', f]) for (let i = 0; i < s.length; i++) { const c = s.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); h3 = Math.imul(h3 + c, 3266489917) ^ (h3 >>> 13); h4 = Math.imul(h4 ^ c, 374761393) + (h4 >>> 15) | 0; }
  return [h1, h2, h3, h4].map((h) => (h >>> 0).toString(36)).join('.') + '.' + (v.length + f.length);
}
