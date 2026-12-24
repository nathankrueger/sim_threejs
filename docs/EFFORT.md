# How much went into this

As of 2026-12-24 00:08. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**2.99 billion tokens in all**: 14.2 million written, 52.2 million read for the first time, 2.92 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,011 | 5,310 | 7,321 |
| Tokens written | 3.4 million | 10.8 million | 14.2 million |
| …of which thinking | 1.4 million | 5.2 million | 6.6 million |
| New tokens read | 10.7 million | 41.4 million | 52.2 million |
| Tokens re-read from cache | 1.03 billion | 1.89 billion | 2.92 billion |

## What it would cost at API prices

**About $1,161** (main session $360, helpers $802). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.06 |
| Written to the cache (kept 5 minutes) | 41.4 million | $206.76 |
| Written to the cache (kept 1 hour) | 10.8 million | $86.13 |
| Re-read from the cache | 2.92 billion | $583.99 |
| Written by Claude (thinking included) | 14.2 million | $284.46 |
| **Total** | **2.99 billion** | **$1,161.40** |

That is $3.03 for each of the 383 corrections. Without the cache the same work would have cost about $12,173.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 109 novels.
- **Helpers:** 65 helper runs beside the main session.
- **Tool calls:** 12,532, mostly Bash 7,450, Read 4,624, SendMessage 150, Write 111, Agent 32.
- **Time at work:** about 22 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 29,749 lines, 187 source files in `src/`, 3.0 MB of source. Over 45 commits, 38,476 lines were added and 8,657 thrown away or rewritten.
- **Models:** claude-opus-5-6 (11.4 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
