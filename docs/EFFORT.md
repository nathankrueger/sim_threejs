# How much went into this

As of 2026-12-23 17:21. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**1.86 billion tokens in all**: 8.9 million written, 29.6 million read for the first time, 1.82 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,757 | 2,272 | 4,029 |
| Tokens written | 3.0 million | 5.9 million | 8.9 million |
| …of which thinking | 1.2 million | 3.0 million | 4.2 million |
| New tokens read | 9.0 million | 20.6 million | 29.6 million |
| Tokens re-read from cache | 880.8 million | 940.6 million | 1.82 billion |

## What it would cost at API prices

**About $717** (main session $308, helpers $409). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.04 |
| Written to the cache (kept 5 minutes) | 20.5 million | $102.56 |
| Written to the cache (kept 1 hour) | 9.0 million | $72.26 |
| Re-read from the cache | 1.82 billion | $364.26 |
| Written by Claude (thinking included) | 8.9 million | $177.96 |
| **Total** | **1.86 billion** | **$717.08** |

That is $1.93 for each of the 371 corrections. Without the cache the same work would have cost about $7,581.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 68 novels.
- **Helpers:** 23 helper runs beside the main session.
- **Tool calls:** 6,161, mostly Bash 3,806, Read 1,990, SendMessage 135, Write 110, Agent 30.
- **Time at work:** about 16 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 27,010 lines, 161 source files in `src/`, 2.6 MB of source. Over 1 commits, 35,004 lines were added and 7,986 thrown away or rewritten.
- **Models:** claude-opus-5-6 (6.0 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
