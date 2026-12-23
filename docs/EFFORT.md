# How much went into this

As of 2026-12-23 16:06. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**1.83 billion tokens in all**: 8.7 million written, 29.0 million read for the first time, 1.79 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,673 | 2,272 | 3,945 |
| Tokens written | 2.8 million | 5.9 million | 8.7 million |
| …of which thinking | 1.1 million | 3.0 million | 4.1 million |
| New tokens read | 8.4 million | 20.6 million | 29.0 million |
| Tokens re-read from cache | 847.1 million | 940.6 million | 1.79 billion |

## What it would cost at API prices

**About $703** (main session $293, helpers $409). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.04 |
| Written to the cache (kept 5 minutes) | 20.5 million | $102.55 |
| Written to the cache (kept 1 hour) | 8.5 million | $67.72 |
| Re-read from the cache | 1.79 billion | $357.52 |
| Written by Claude (thinking included) | 8.7 million | $174.70 |
| **Total** | **1.83 billion** | **$702.53** |

That is $1.94 for each of the 363 corrections. Without the cache the same work would have cost about $7,441. Not counted, price unknown: claude-haiku-5-5.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 67 novels.
- **Helpers:** 23 helper runs beside the main session.
- **Tool calls:** 6,039, mostly Bash 3,704, Read 1,980, SendMessage 132, Write 110, Agent 30.
- **Time at work:** about 15 hours between 19 Dec and 23 Dec (gaps over 15 minutes left out).
- **Code now:** 26,702 lines, 159 source files in `src/`, 2.6 MB of source. Over 47 commits, 34,661 lines were added and 7,936 thrown away or rewritten.
- **Models:** claude-opus-5-6 (5.9 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
