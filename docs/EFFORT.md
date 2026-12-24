# How much went into this

As of 2026-12-23 17:42. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**1.87 billion tokens in all**: 8.9 million written, 29.7 million read for the first time, 1.83 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,777 | 2,272 | 4,049 |
| Tokens written | 3.0 million | 5.9 million | 8.9 million |
| …of which thinking | 1.2 million | 3.0 million | 4.2 million |
| New tokens read | 9.1 million | 20.6 million | 29.7 million |
| Tokens re-read from cache | 886.0 million | 940.6 million | 1.83 billion |

## What it would cost at API prices

**About $720** (main session $310, helpers $409). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.04 |
| Written to the cache (kept 5 minutes) | 20.5 million | $102.56 |
| Written to the cache (kept 1 hour) | 9.1 million | $72.89 |
| Re-read from the cache | 1.83 billion | $365.30 |
| Written by Claude (thinking included) | 8.9 million | $178.78 |
| **Total** | **1.87 billion** | **$719.57** |

That is $1.94 for each of the 371 corrections. Without the cache the same work would have cost about $7,603.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 69 novels.
- **Helpers:** 23 helper runs beside the main session.
- **Tool calls:** 6,189, mostly Bash 3,831, Read 1,990, SendMessage 135, Write 110, Agent 30.
- **Time at work:** about 17 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 27,243 lines, 163 source files in `src/`, 2.7 MB of source. Over 2 commits, 35,387 lines were added and 8,070 thrown away or rewritten.
- **Models:** claude-opus-5-6 (6.1 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
