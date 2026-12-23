# How much went into this

As of 2026-12-23 15:25. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**1.81 billion tokens in all**: 8.7 million written, 28.9 million read for the first time, 1.77 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,649 | 2,272 | 3,921 |
| Tokens written | 2.8 million | 5.9 million | 8.7 million |
| …of which thinking | 1.1 million | 3.0 million | 4.1 million |
| New tokens read | 8.3 million | 20.6 million | 28.9 million |
| Tokens re-read from cache | 828.9 million | 940.6 million | 1.77 billion |

## What it would cost at API prices

**About $697** (main session $288, helpers $409). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.04 |
| Written to the cache (kept 5 minutes) | 20.5 million | $102.55 |
| Written to the cache (kept 1 hour) | 8.4 million | $66.81 |
| Re-read from the cache | 1.77 billion | $353.88 |
| Written by Claude (thinking included) | 8.7 million | $173.90 |
| **Total** | **1.81 billion** | **$697.18** |

That is $1.93 for each of the 362 corrections. Without the cache the same work would have cost about $7,367. Not counted, price unknown: claude-haiku-5-5.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 67 novels.
- **Helpers:** 23 helper runs beside the main session.
- **Tool calls:** 6,004, mostly Bash 3,681, Read 1,968, SendMessage 132, Write 110, Agent 30.
- **Time at work:** about 15 hours between 19 Dec and 23 Dec (gaps over 15 minutes left out).
- **Code now:** 26,704 lines, 159 source files in `src/`, 2.6 MB of source. Over 46 commits, 34,612 lines were added and 7,913 thrown away or rewritten.
- **Models:** claude-opus-5-6 (5.8 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
