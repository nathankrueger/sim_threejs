#!/usr/bin/env python3
"""How much work went into this project, counted from the session records and git: tokens, tool calls, hours, code.
   python3 scripts/effort.py            prints a report and writes it to docs/EFFORT.md"""
import json, os, re, glob, subprocess, collections
from datetime import datetime
base = os.path.expanduser('~/.claude/projects/' + re.sub(r'[^A-Za-z0-9]', '-', os.getcwd()))
C = collections.Counter
# API prices in US$ per million tokens: input, cache write kept 5 minutes, cache write kept 1 hour, cache read, output. No surcharge for long prompts,
# except Haiku 5.5: the row is for prompts up to 100,000 tokens (ours stay under 25,000), longer ones cost five times as much.
# From https://platform.claude.com/docs/en/about-claude/pricing on 2026-12-23. A model that is missing here is reported, not guessed: add its row.
PRICES = {'claude-opus-5-6': (4, 5, 8, 0.20, 20), 'claude-opus-5-5': (4, 5, 8, 0.20, 20), 'claude-haiku-5-5': (0.10, 0.125, 0.20, 0.01, 0.50)}
KINDS = ['Read for the first time, not cached', 'Written to the cache (kept 5 minutes)', 'Written to the cache (kept 1 hour)', 'Re-read from the cache', 'Written by Claude (thinking included)']
def read(files):
    u, tools, use, times = {}, C(), set(), []
    for f in files:
        for line in open(f, errors='replace'):
            try: d = json.loads(line)
            except ValueError: continue
            if d.get('timestamp'): times.append(d['timestamp'])
            m = d.get('message') or {}
            if d.get('type') != 'assistant' or not m.get('usage'): continue
            u[m.get('id') or d.get('uuid')] = (m.get('model', '?'), m['usage'])                     # one reply is stored in several lines: the last one counts
            for b in m.get('content') or []:
                if isinstance(b, dict) and b.get('type') == 'tool_use' and b.get('id') not in use: use.add(b.get('id')); tools[b.get('name')] += 1
    t = C(); models = C(); bill = collections.defaultdict(C)
    for model, q in u.values():
        t['replies'] += 1; t['fresh'] += q.get('input_tokens', 0) + q.get('cache_creation_input_tokens', 0); t['cached'] += q.get('cache_read_input_tokens', 0); t['out'] += q.get('output_tokens', 0)
        c = q.get('cache_creation') or {}; w1 = c.get('ephemeral_1h_input_tokens', 0) or 0; w5 = q.get('cache_creation_input_tokens', 0) - w1
        for k, v in zip(KINDS, (q.get('input_tokens', 0), w5, w1, q.get('cache_read_input_tokens', 0), q.get('output_tokens', 0))): bill[model][k] += v
        t['think'] += (q.get('output_tokens_details') or {}).get('thinking_tokens', 0) or 0; models[model] += q.get('output_tokens', 0)
    return t, tools, models, times, bill
main = glob.glob(base + '/*.jsonl'); helpers = glob.glob(base + '/*/subagents/**/*.jsonl', recursive=True)
a, ta, ma, times, ba = read(main); b, tb, mb, _, bb = read(helpers); s = a + b; tools = ta + tb; models = ma + mb
sh = lambda c: subprocess.run(c, shell=True, capture_output=True, text=True).stdout.strip()
ts = sorted(datetime.fromisoformat(t.replace('Z', '+00:00')).astimezone() for t in times); active = sum(d for d in ((y - x).total_seconds() for x, y in zip(ts, ts[1:])) if d < 900) / 3600        # pauses over 15 minutes are breaks
commits = sh('git rev-list --count HEAD ^main') or sh('git rev-list --count HEAD'); code = sh("git ls-files 'src/*.js' 'scripts/*' 'tests/*' '*.css' '*.html' | xargs cat | wc -l")
files = sh("git ls-files 'src/*.js' | wc -l"); chars = sh("git ls-files 'src/*.js' | xargs cat | wc -c"); corrections = int((re.search(r'human: (\d+)', open('docs/CORRECTIONS.md').read()) or [0, 0])[1]); stat = sh("git log --numstat --format= HEAD -- src scripts tests '*.css' '*.html'"); add = dele = 0
for l in stat.splitlines():
    q = l.split('\t')
    if len(q) == 3 and q[0].isdigit(): add += int(q[0]); dele += int(q[1])
n = lambda v: f'{v:,}'
usd = lambda bill, i=None: sum(v * PRICES[m][k] / 1e6 for m, c in bill.items() if m in PRICES for k, v in enumerate(c[x] for x in KINDS) if i in (None, k))
unknown = sorted(m for x in (ba, bb) for m, c in x.items() if m not in PRICES and sum(c.values()))
allb = collections.defaultdict(C)
for x in (ba, bb):
    for m, c in x.items(): allb[m].update(c)
total = usd(allb); nocache = sum((sum(c.values()) - c[KINDS[4]]) * PRICES[m][0] / 1e6 + c[KINDS[4]] * PRICES[m][4] / 1e6 for m, c in allb.items() if m in PRICES)
M = lambda v: f'{v / 1e9:.2f} billion' if v >= 1e9 else f'{v / 1e6:.1f} million'
rows = [('', 'main session', 'helpers', 'together')] + [(lab, *(M(x[k]) if k != 'replies' else n(x[k]) for x in (a, b, s))) for lab, k in [('Replies', 'replies'), ('Tokens written', 'out'), ('…of which thinking', 'think'), ('New tokens read', 'fresh'), ('Tokens re-read from cache', 'cached')]]
out = ['# How much went into this', '', f'As of {datetime.now():%Y-%m-%d %H:%M}. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.', '',
  f'**{M(s["out"] + s["fresh"] + s["cached"])} tokens in all**: {M(s["out"])} written, {M(s["fresh"])} read for the first time, {M(s["cached"])} re-read from cache (each step looks at the whole conversation again, which is why that number is so large).', '',
  '| ' + ' | '.join(rows[0]) + ' |', '|---|---:|---:|---:|'] + ['| ' + ' | '.join(r) + ' |' for r in rows[1:]] + ['',
  '## What it would cost at API prices', '', f'**About ${total:,.0f}** (main session ${usd(ba):,.0f}, helpers ${usd(bb):,.0f}). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.', '',
  '| Tokens | How many | Cost |', '|---|---:|---:|'] + [f'| {k} | {M(sum(allb[m][k] for m in allb))} | ${usd(allb, i):,.2f} |' for i, k in enumerate(KINDS)] + [f'| **Total** | **{M(sum(sum(c.values()) for c in allb.values()))}** | **${total:,.2f}** |', '',
  f'That is ${total / max(1, corrections):,.2f} for each of the {corrections} corrections. Without the cache the same work would have cost about ${nocache:,.0f}.' + (f' Not counted, price unknown: {", ".join(unknown)}.' if unknown else ''), '', '## The rest', '',
  f'- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so {s["out"] / 130000:.0f} novels.',
  f'- **Helpers:** {len(helpers)} helper runs beside the main session.', f'- **Tool calls:** {n(sum(tools.values()))}, mostly ' + ', '.join(f'{k} {n(v)}' for k, v in tools.most_common(5)) + '.',
  f'- **Time at work:** about {active:.0f} hours between {ts[0]:%d %b} and {ts[-1]:%d %b} (gaps over 15 minutes left out).',
  f'- **Code now:** {n(int(code or 0))} lines, {files} source files in `src/`, {int(chars or 0) / 1e6:.1f} MB of source. Over {commits} commits, {n(add)} lines were added and {n(dele)} thrown away or rewritten.',
  '- **Models:** ' + ', '.join(f'{k} ({M(v)} tokens written)' for k, v in models.most_common() if v and '<' not in k) + '.', '- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).', '']
open('docs/EFFORT.md', 'w').write('\n'.join(out)); print('\n'.join(out))
