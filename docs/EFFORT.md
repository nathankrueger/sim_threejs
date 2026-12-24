# How much went into this

As of 2026-12-23 19:49. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**2.53 billion tokens in all**: 12.4 million written, 44.8 million read for the first time, 2.47 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,858 | 4,438 | 6,296 |
| Tokens written | 3.2 million | 9.3 million | 12.4 million |
| …of which thinking | 1.3 million | 4.4 million | 5.7 million |
| New tokens read | 9.5 million | 35.4 million | 44.8 million |
| Tokens re-read from cache | 926.3 million | 1.54 billion | 2.47 billion |

## What it would cost at API prices

**About $995** (main session $324, helpers $671). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.06 |
| Written to the cache (kept 5 minutes) | 35.3 million | $176.50 |
| Written to the cache (kept 1 hour) | 9.5 million | $75.90 |
| Re-read from the cache | 2.47 billion | $493.81 |
| Written by Claude (thinking included) | 12.4 million | $248.74 |
| **Total** | **2.53 billion** | **$995.01** |

That is $2.68 for each of the 371 corrections. Without the cache the same work would have cost about $10,304.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 96 novels.
- **Helpers:** 60 helper runs beside the main session.
- **Tool calls:** 10,933, mostly Bash 6,358, Read 4,142, SendMessage 136, Write 110, Agent 32.
- **Time at work:** about 19 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 29,387 lines, 182 source files in `src/`, 2.9 MB of source. Over 26 commits, 37,811 lines were added and 8,346 thrown away or rewritten.
- **Models:** claude-opus-5-6 (9.6 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
