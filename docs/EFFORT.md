# How much went into this

As of 2026-12-27 22:59. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**7.95 billion tokens in all**: 28.4 million written, 160.1 million read for the first time, 7.76 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 4,707 | 12,997 | 17,704 |
| Tokens written | 7.2 million | 21.2 million | 28.4 million |
| …of which thinking | 2.9 million | 9.8 million | 12.7 million |
| New tokens read | 27.8 million | 132.3 million | 160.1 million |
| Tokens re-read from cache | 2.53 billion | 5.24 billion | 7.76 billion |

## What it would cost at API prices

**About $3,004** (main session $872, helpers $2,132). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.15 |
| Written to the cache (kept 5 minutes) | 132.2 million | $660.86 |
| Written to the cache (kept 1 hour) | 27.8 million | $222.56 |
| Re-read from the cache | 7.76 billion | $1,552.08 |
| Written by Claude (thinking included) | 28.4 million | $568.13 |
| **Total** | **7.95 billion** | **$3,003.78** |

That is $5.78 for each of the 520 corrections. Without the cache the same work would have cost about $32,250.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 219 novels.
- **Helpers:** 124 helper runs beside the main session.
- **Tool calls:** 30,204, mostly Bash 19,607, Read 9,755, SendMessage 272, Write 122, Agent 75.
- **Time at work:** about 72 hours between 19 Dec and 27 Dec (gaps over 15 minutes left out).
- **Code now:** 40,731 lines, 313 source files in `src/`, 4.5 MB of source. Over 870 commits, 65,210 lines were added and 24,292 thrown away or rewritten.
- **Models:** claude-opus-5-6 (25.6 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
