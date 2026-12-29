#!/usr/bin/env python3
"""Keep docs/CORRECTIONS.md up to date: add rows, change statuses, recount every number from the rows.
   python3 scripts/corrections.py ROWS.tsv        lines: message<TAB>exact quote<TAB>area[ · invented]<TAB>status
   lines starting with '=': message[-message]<TAB>new status           no file: recount only"""
import re, sys, subprocess, collections, datetime
P = 'docs/CORRECTIONS.md'; s = open(P).read()
msgs = {}
for l in subprocess.run([sys.executable, 'scripts/messages.py'], capture_output=True, text=True).stdout.splitlines():
    n, when, pic, text = (l.split('\t') + [''] * 4)[:4]; msgs[int(n)] = (when, int(re.sub(r'\D', '', pic) or 0), text)
head = '|---:|---|---:|---|---|---|\n'; a = s.index(head) + len(head); b = s.index('\n\n', a)
rows = [[c.strip() for c in re.split(r'(?<!\\)\|', l)[1:-1]] for l in s[a:b].splitlines()]
upd = []
if len(sys.argv) > 1:
    for l in open(sys.argv[1]).read().splitlines():
        if not l.strip(): continue
        q = l.split('\t')
        if l[0] == '=': lo, _, hi = q[0][1:].partition('-'); upd.append((int(lo), int(hi or lo), q[1])); continue
        m = int(q[0]); assert re.sub(r'\W', '', q[1]).lower() in re.sub(r'\W', '', msgs[m][2]).lower() or not msgs[m][2], f'quote not in message {m}: {q[1]}'
        rows.append(['0', msgs[m][0], str(m), q[1].replace('|', '\\|'), q[2], q[3]])
rows.sort(key=lambda r: int(r[2]))
for i, r in enumerate(rows, 1):
    r[0] = str(i)
    for lo, hi, st in upd:
        if lo <= int(r[2]) <= hi: r[5] = st
s = s[:a] + '\n'.join('| ' + ' | '.join(r) + ' |' for r in rows) + s[b:]
C = collections.Counter; N = len(rows); last = max(msgs); w = msgs[last][0]; pics = sum(v[1] for v in msgs.values()); vids = sum(1 for v in msgs.values() if re.search(r'recording', v[2], re.I)); corr = len({r[2] for r in rows}); lol = sum(len(re.findall(r'\blol\b', v[2], re.I)) for v in msgs.values()); inv = sum('invented' in r[4] for r in rows)
def sub(rx, to):
    global s
    s, k = re.subn(rx, to, s, count=1, flags=re.S); assert k, rx
year = datetime.date.today().year
sub(r'\*\*Fixes suggested by human: \d+\*\* · screenshots sent: \*\*\d+\*\* · videos sent: \*\*\d+\*\* · as of message \d+, [^\n]*', f'**Fixes suggested by human: {N}** · screenshots sent: **{pics}** · videos sent: **{vids}** · as of message {last}, {year}-{w}')
sub(r'That is \d+ corrections in \d+ messages over (\d+) days', lambda m: f'That is {N} corrections in {last} messages over {m[1]} days'); sub(r'\d+ of the \d+ messages, or \d+%', f'{corr} of the {last} messages, or {round(100 * corr / last)}%')
st = C(r[5] for r in rows)
for k, lab in [('fixed', 'fixed: '), ('fixed?', r'fixed\?: '), ('in progress', 'in progress: '), ('open', 'open: ')]: sub(r'(\| ' + lab + r'[^|]*\| )\d+( \|)', lambda m, k=k: f'{m[1]}{st[k]}{m[2]}')
sub(r'(\| open: .*?\| \*\*Total\*\* \| \*\*)\d+', lambda m: f'{m[1]}{N}')
i = s.index('## By day'); j = s.index('## By area'); days = {}
for n, (t, p, _) in msgs.items(): d = days.setdefault(t[:5], [0, 0, 0]); d[0] += 1; d[1] += p
for r in rows: days[r[1][:5]][2] += 1
name = lambda d: datetime.date(year, int(d[:2]), int(d[3:])).strftime('%a %-d %b')
s = s[:i] + '## By day\n\n| Day | Messages | Screenshots | Corrections |\n|---|---:|---:|---:|\n' + '\n'.join(f'| {name(d)}{" (until " + w[6:] + ")" if d == w[:5] else ""} | {v[0]} | {v[1]} | {v[2]} |' for d, v in sorted(days.items())) + f'\n| **Total** | **{last}** | **{pics}** | **{N}** |\n\n' + s[j:]
D = [d[3:].lstrip('0') for d in sorted(days)]; sub(r'messages over \d+ days \([^)]*\)', f'messages over {len(D)} days ({", ".join(D[:-1])} and {D[-1]} December 2026)')      # (all in December so far)
i = s.index('## By area'); k = s.index('|---|', i); k = s.index('\n', k) + 1; j = s.index('\n\n', k); area = C(r[4].split(' · ')[0] for r in rows); op = C(r[4].split(' · ')[0] for r in rows if r[5] in ('open', 'in progress'))
s = s[:k] + '\n'.join(f'| {x} | {v} | {op[x] or "–"} |' for x, v in sorted(area.items(), key=lambda q: (-q[1], q[0]))) + f'\n| **Total** | **{N}** | **{sum(op.values())}** |' + s[j:]
sub(r'\d+ of the \d+ corrections \(\d+%\)', f'{inv} of the {N} corrections ({round(100 * inv / N)}%)'); sub(r'"lol" was used \d+ times, in \d+ messages', f'"lol" was used {lol} times, in {sum(bool(re.search(chr(92) + "blol" + chr(92) + "b", v[2], re.I)) for v in msgs.values())} messages')
sub(r'To append: .*?\n\nLast message covered: \*\*\d+\*\* \([^)]*\)\.', f'To append: `python3 scripts/messages.py --since={last}` lists the new messages; write one line per correction to a file and run `python3 scripts/corrections.py FILE` (format in the script). It recounts every number except the repeat offenders.\n\nLast message covered: **{last}** ({year}-{w}).')
open(P, 'w').write(s); print(f'{N} corrections, {dict(st)}, {pics} pictures, {vids} videos, last message {last}')
