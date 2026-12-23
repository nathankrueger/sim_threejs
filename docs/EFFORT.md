# How much went into this

As of 2026-12-23 13:19. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**1.65 billion tokens in all**: 8.2 million written, 27.5 million read for the first time, 1.62 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,395 | 2,219 | 3,614 |
| Tokens written | 2.4 million | 5.8 million | 8.2 million |
| …of which thinking | 1.0 million | 2.9 million | 3.9 million |
| New tokens read | 7.1 million | 20.4 million | 27.5 million |
| Tokens re-read from cache | 693.3 million | 925.7 million | 1.62 billion |

## What it would cost at API prices

**About $646** (main session $243, helpers $404). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.03 |
| Written to the cache (kept 5 minutes) | 20.3 million | $101.57 |
| Written to the cache (kept 1 hour) | 7.1 million | $57.17 |
| Re-read from the cache | 1.62 billion | $323.80 |
| Written by Claude (thinking included) | 8.2 million | $163.64 |
| **Total** | **1.65 billion** | **$646.21** |

That is $2.09 for each of the 309 corrections. Without the cache the same work would have cost about $6,750.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 63 novels.
- **Helpers:** 21 helper runs beside the main session.
- **Tool calls:** 5,567, mostly Bash 3,353, Read 1,874, SendMessage 131, Write 110, Agent 28.
- **Time at work:** about 13 hours between 19 Dec and 23 Dec (gaps over 15 minutes left out).
- **Code now:** 25,126 lines, 148 source files in `src/`, 2.4 MB of source. Over 41 commits, 32,541 lines were added and 7,236 thrown away or rewritten.
- **Models:** claude-opus-5-6 (5.3 million tokens written), claude-opus-5-5 (2.9 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
