# How much went into this

As of 2026-12-23 14:27. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**1.76 billion tokens in all**: 8.5 million written, 28.6 million read for the first time, 1.72 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,556 | 2,272 | 3,828 |
| Tokens written | 2.6 million | 5.9 million | 8.5 million |
| …of which thinking | 1.1 million | 3.0 million | 4.0 million |
| New tokens read | 8.0 million | 20.6 million | 28.6 million |
| Tokens re-read from cache | 782.5 million | 940.6 million | 1.72 billion |

## What it would cost at API prices

**About $682** (main session $273, helpers $409). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.03 |
| Written to the cache (kept 5 minutes) | 20.5 million | $102.55 |
| Written to the cache (kept 1 hour) | 8.0 million | $64.07 |
| Re-read from the cache | 1.72 billion | $344.60 |
| Written by Claude (thinking included) | 8.5 million | $170.88 |
| **Total** | **1.76 billion** | **$682.14** |

That is $1.95 for each of the 350 corrections. Without the cache the same work would have cost about $7,177. Not counted, price unknown: claude-haiku-5-5.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 66 novels.
- **Helpers:** 23 helper runs beside the main session.
- **Tool calls:** 5,876, mostly Bash 3,580, Read 1,942, SendMessage 132, Write 110, Agent 30.
- **Time at work:** about 14 hours between 19 Dec and 23 Dec (gaps over 15 minutes left out).
- **Code now:** 26,243 lines, 153 source files in `src/`, 2.6 MB of source. Over 44 commits, 33,831 lines were added and 7,610 thrown away or rewritten.
- **Models:** claude-opus-5-6 (5.7 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
