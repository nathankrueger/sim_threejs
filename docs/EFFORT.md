# How much went into this

As of 2026-12-23 11:35. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**1.55 billion tokens in all**: 7.6 million written, 24.6 million read for the first time, 1.52 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,275 | 2,068 | 3,343 |
| Tokens written | 2.2 million | 5.4 million | 7.6 million |
| …of which thinking | 0.9 million | 2.7 million | 3.6 million |
| New tokens read | 6.5 million | 18.1 million | 24.6 million |
| Tokens re-read from cache | 645.7 million | 876.5 million | 1.52 billion |

## What it would cost at API prices

**About $598** (main session $225, helpers $373). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.03 |
| Written to the cache (kept 5 minutes) | 18.0 million | $90.20 |
| Written to the cache (kept 1 hour) | 6.5 million | $52.39 |
| Re-read from the cache | 1.52 billion | $304.45 |
| Written by Claude (thinking included) | 7.6 million | $151.26 |
| **Total** | **1.55 billion** | **$598.33** |

That is $2.10 for each of the 285 corrections. Without the cache the same work would have cost about $6,339.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 58 novels.
- **Helpers:** 19 helper runs beside the main session.
- **Tool calls:** 5,068, mostly Bash 3,039, Read 1,700, SendMessage 128, Write 109, Agent 26.
- **Time at work:** about 12 hours between 19 Dec and 23 Dec (gaps over 15 minutes left out).
- **Code now:** 23,678 lines, 135 source files in `src/`, 2.3 MB of source. Over 37 commits, 30,301 lines were added and 6,474 thrown away or rewritten.
- **Models:** claude-opus-5-6 (4.7 million tokens written), claude-opus-5-5 (2.9 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
