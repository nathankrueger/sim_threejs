# How much went into this

As of 2026-12-28 10:35. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**8.01 billion tokens in all**: 28.6 million written, 161.6 million read for the first time, 7.82 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 4,822 | 12,997 | 17,819 |
| Tokens written | 7.4 million | 21.2 million | 28.6 million |
| …of which thinking | 3.0 million | 9.8 million | 12.8 million |
| New tokens read | 29.2 million | 132.3 million | 161.6 million |
| Tokens re-read from cache | 2.58 billion | 5.24 billion | 7.82 billion |

## What it would cost at API prices

**About $3,031** (main session $899, helpers $2,132). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.15 |
| Written to the cache (kept 5 minutes) | 132.2 million | $660.86 |
| Written to the cache (kept 1 hour) | 29.3 million | $234.19 |
| Re-read from the cache | 7.82 billion | $1,563.46 |
| Written by Claude (thinking included) | 28.6 million | $571.85 |
| **Total** | **8.01 billion** | **$3,030.50** |

That is $5.74 for each of the 528 corrections. Without the cache the same work would have cost about $32,487.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 220 novels.
- **Helpers:** 124 helper runs beside the main session.
- **Tool calls:** 30,371, mostly Bash 19,728, Read 9,797, SendMessage 272, Write 122, Agent 75.
- **Time at work:** about 74 hours between 19 Dec and 28 Dec (gaps over 15 minutes left out).
- **Code now:** 40,724 lines, 311 source files in `src/`, 4.5 MB of source. Over 872 commits, 65,441 lines were added and 24,530 thrown away or rewritten.
- **Models:** claude-opus-5-6 (25.7 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
