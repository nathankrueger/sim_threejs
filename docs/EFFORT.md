# How much went into this

As of 2026-12-23 11:15. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**1.50 billion tokens in all**: 7.2 million written, 23.6 million read for the first time, 1.47 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,244 | 1,961 | 3,205 |
| Tokens written | 2.1 million | 5.1 million | 7.2 million |
| …of which thinking | 0.9 million | 2.5 million | 3.4 million |
| New tokens read | 6.3 million | 17.3 million | 23.6 million |
| Tokens re-read from cache | 621.3 million | 845.1 million | 1.47 billion |

## What it would cost at API prices

**About $574** (main session $217, helpers $357). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.03 |
| Written to the cache (kept 5 minutes) | 17.2 million | $86.19 |
| Written to the cache (kept 1 hour) | 6.3 million | $50.77 |
| Re-read from the cache | 1.47 billion | $293.28 |
| Written by Claude (thinking included) | 7.2 million | $143.90 |
| **Total** | **1.50 billion** | **$574.16** |

That is $2.17 for each of the 264 corrections. Without the cache the same work would have cost about $6,104.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 55 novels.
- **Helpers:** 17 helper runs beside the main session.
- **Tool calls:** 4,784, mostly Bash 2,896, Read 1,575, SendMessage 119, Write 109, Agent 24.
- **Time at work:** about 12 hours between 19 Dec and 23 Dec (gaps over 15 minutes left out).
- **Code now:** 23,637 lines, 135 source files in `src/`, 2.3 MB of source. Over 36 commits, 30,282 lines were added and 6,470 thrown away or rewritten.
- **Models:** claude-opus-5-6 (4.3 million tokens written), claude-opus-5-5 (2.9 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
