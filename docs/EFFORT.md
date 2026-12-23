# How much went into this

As of 2026-12-23 16:39. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**1.84 billion tokens in all**: 8.8 million written, 29.2 million read for the first time, 1.80 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,693 | 2,272 | 3,965 |
| Tokens written | 2.9 million | 5.9 million | 8.8 million |
| …of which thinking | 1.2 million | 3.0 million | 4.1 million |
| New tokens read | 8.6 million | 20.6 million | 29.2 million |
| Tokens re-read from cache | 860.4 million | 940.6 million | 1.80 billion |

## What it would cost at API prices

**About $708** (main session $298, helpers $409). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.04 |
| Written to the cache (kept 5 minutes) | 20.5 million | $102.56 |
| Written to the cache (kept 1 hour) | 8.7 million | $69.33 |
| Re-read from the cache | 1.80 billion | $360.17 |
| Written by Claude (thinking included) | 8.8 million | $175.46 |
| **Total** | **1.84 billion** | **$707.55** |

That is $1.94 for each of the 364 corrections. Without the cache the same work would have cost about $7,496.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 68 novels.
- **Helpers:** 23 helper runs beside the main session.
- **Tool calls:** 6,065, mostly Bash 3,726, Read 1,984, SendMessage 132, Write 110, Agent 30.
- **Time at work:** about 16 hours between 19 Dec and 23 Dec (gaps over 15 minutes left out).
- **Code now:** 26,840 lines, 160 source files in `src/`, 2.6 MB of source. Over 49 commits, 34,821 lines were added and 7,961 thrown away or rewritten.
- **Models:** claude-opus-5-6 (5.9 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
