#!/usr/bin/env python3
"""List every message the owner has sent in this project's Claude sessions, oldest first (for docs/CORRECTIONS.md).
   python3 scripts/messages.py [SESSION.jsonl ...] [--since N]     prints: number, local time, [pictures], text"""
import json, sys, re, glob, os
from datetime import datetime
args = [a for a in sys.argv[1:] if not a.startswith('--')]
files = args or sorted(glob.glob(os.path.expanduser('~/.claude/projects/' + re.sub(r'[^A-Za-z0-9]', '-', os.getcwd()) + '/*.jsonl')), key=os.path.getmtime)
since = next((int(a.split('=')[1]) for a in sys.argv if a.startswith('--since=')), 0)
junk = re.compile(r'<system-reminder.*?</system-reminder[^>]*>|<task-notification>.*?</task-notification>|<ide_[a-z_]+>.*?</ide_[a-z_]+>|<agent-message.*?</agent-message>|<local-command[^>]*>.*?</local-command[^>]*>|<command-[a-z]+>.*?</command-[a-z]+>', re.S)
seen, out = set(), []
def take(ts, content):
    if isinstance(content, str): content = [{'type': 'text', 'text': content}]
    text, pics = '', 0
    for b in content or []:
        if not isinstance(b, dict): continue
        if b.get('type') == 'text': text += b['text'] + '\n'
        elif b.get('type') == 'image': pics += 1
        elif b.get('type') == 'tool_result': return
    text = junk.sub('', text); text = re.sub(r'\[Image: (original|source)[^\]]*\]|\[Image #\d+\]', '', text); text = re.sub(r'\s+', ' ', text).strip()
    if text.startswith(('This session is being continued', '[SYSTEM NOTIFICATION', 'Another Claude session', '[Request interrupted', 'Caveat:', 'You are the background session on', 'Hourly nudge', 'Tool loaded.')): return
    if not text and not pics: return
    key = (text, ts[:16]) if text else (ts,)
    if key in seen: return
    seen.add(key); out.append((ts, pics, text))
for f in files:
    for line in open(f, errors='replace'):
        try: d = json.loads(line)
        except ValueError: continue
        if d.get('isSidechain') or d.get('isMeta') or d.get('isCompactSummary'): continue
        ts = d.get('timestamp', '')
        if d.get('type') == 'user': take(ts, (d.get('message') or {}).get('content'))
        elif d.get('type') == 'attachment' and (d.get('attachment') or {}).get('type') == 'queued_command':
            a = d['attachment']
            if a.get('commandMode') in (None, 'prompt') and not a.get('isMeta'): take(ts, a.get('prompt'))
out.sort(key=lambda r: r[0])
for n, (ts, pics, text) in enumerate(out, 1):
    if n <= since: continue
    t = datetime.fromisoformat(ts.replace('Z', '+00:00')).astimezone().strftime('%m-%d %H:%M') if ts else '?'
    print(f'{n}\t{t}\t{"[%d pic]" % pics if pics else ""}\t{text[:900]}')
