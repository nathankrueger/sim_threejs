// Finds what floats, and what stands inside something else, over the whole rig ("tv is floating, there is no gap in reality of course", user, 2026-12-24).
//   node scripts/touch.mjs dump FILE [rest]     opens the rig and writes all its shapes into FILE (with every door, lid, drawer, arm and jack at its other end too)
//   node scripts/touch.mjs float FILE [rest]    what hangs on nothing: size, gap to the nearest part, where, from where it can be seen
//   node scripts/touch.mjs look FILE OUT.jpg WORD,WORD   pictures of the floating ones whose name or place has one of the words, from where they show best
//   node scripts/touch.mjs clash FILE           moving parts (doors, lids, arms, cloth) that stand inside what they do not move with, at rest and at the other end
//   node scripts/touch.mjs fight FILE           surfaces of different materials in one plane, one over the other, that can be seen: torn, flickering edges
//   node scripts/touch.mjs turned FILE          parts turned inside out: seen from the back only, so not drawn at all
//   node scripts/touch.mjs deep FILE            what stands deep inside another solid part, the most visible first
// Every part falls apart into islands of triangles that hang together; islands closer than 1 mm touch; what does not hang on the shell or the truck through any chain of contacts floats.
import { dumpRig, readDump } from './touch/dump.mjs';
import { floating, deep, clash } from './touch/find.mjs';

const [what, file, mode] = process.argv.slice(2), mm = (v) => (v * 1000).toFixed(1);
if (what === 'dump') {
  const { openRig } = await import('../tests/rig.mjs'), rig = await openRig('&nophoto&nogi&noprobe&nomirror&noao&q=low&nomerge=all&nobatch&nosplit&nocull', undefined, 240000);
  try { console.log(await dumpRig(rig.page, file, { poses: mode !== 'rest' })); } finally { await rig.close(); } process.exit(0);
}
const D = readDump(file);
if (what === 'float') {
  const r = floating(D, { poses: mode !== 'rest', say: (s) => console.error(s) });
  console.log(`${r.meshes} meshes, ${r.islands} islands, ${r.triangles} triangles; ${r.list.length} groups float`);
  for (const f of r.list) console.log(`${f.pose ? `[${f.pose}] ` : ''}${mm(f.size)} mm  gap ${f.gap === null ? '> 150' : mm(f.gap)}  ${f.n} isl  at ${f.at.join(', ')}  ${f.names.join(' + ')}  ~ ${f.next || '-'}  | ${f.open ? 'KNOWN (' + f.open + ') ' : ''}${f.why ? 'allowed: ' + f.why : f.see ? `seen ${Math.round(f.see.seen * 100)}% ${f.see.from} ${f.see.eye.join(',')} (${f.see.v.toExponential(1)})` : 'nobody sees it'}`);
} else if (what === 'look') {      // node scripts/touch.mjs look FILE OUT.jpg WORD[,WORD…] — pictures of the floating groups whose line contains one of the words
  const { sheet } = await import('./touch/sheet.mjs'), r = floating(D, { poses: false }), words = (process.argv[5] || '').split(','), pick = r.list.filter((f) => f.see && words.some((w) => `${f.names.join(' ')} ${f.at.join(', ')}`.includes(w))).slice(0, 24);
  await sheet(pick.map((f) => ({ name: `${mm(f.gap ?? 0.15)} mm  ${f.names[0]}  ${f.at.join(', ')}`, eye: f.see.eye, at: f.see.at, size: Math.max(0.05, f.size), hide: r.doors(f) })), mode); process.exit(0);
} else if (what === 'clash') {
  const r = clash(D, { say: (s) => console.error(s) }); console.log(`${r.length} pairs`);
  for (const f of r) console.log(`[${f.pose} ${f.end}] ${mm(f.depth)} mm  ${f.a} in ${f.b}  at ${f.at.join(', ')}  ×${f.n}  ${f.see ? `seen ${f.see.from} ${f.see.eye.join(',')} (${f.see.v.toExponential(1)})` : 'nobody sees it'}`);
} else if (what === 'fight') {
  const { fights } = await import('./touch/fight.mjs'), r = fights(D); console.log(`${r.pairs} pairs in one plane, ${r.list.length} of them in sight`);
  for (const g of r.list) console.log(`${g.area.toFixed(1)} cm²  ${g.a} and ${g.b}  at ${g.at.join(', ')} facing ${g.N.join(' ')}  spots ${g.box}  ${g.pose ? `[${g.pose}] ` : ""}${g.from}`);
} else if (what === 'turned') {
  const { turned } = await import('./touch/turned.mjs'), r = turned(D); console.log(`${r.looked} open or turned pieces looked at, ${r.list.length} seen from the back only`);
  for (const g of r.list) console.log(`${g.area.toFixed(1)} cm²  ${g.name}${g.n > 1 ? ` ×${g.n}` : ''}  at ${g.at.join(', ')}  ${g.pose ? `[${g.pose}] ` : ''}${g.from}`);
} else if (what === 'deep') {
  const r = deep(D, { say: (s) => console.error(s) }); console.log(`${r.length} pairs`);
  for (const f of r) console.log(`${f.through ? 'THROUGH ' : ''}${mm(f.depth)} mm  ${f.a} in ${f.b}  at ${f.at.join(', ')}  ${f.see ? `seen ${f.see.from} ${f.see.eye.join(',')} (${f.see.v.toExponential(1)})` : 'nobody sees it'}`);
}
