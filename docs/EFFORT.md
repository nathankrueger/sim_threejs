# How much went into this

As of 2026-12-23 12:59. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**1.62 billion tokens in all**: 8.1 million written, 27.1 million read for the first time, 1.59 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,349 | 2,187 | 3,536 |
| Tokens written | 2.3 million | 5.8 million | 8.1 million |
| …of which thinking | 0.9 million | 2.9 million | 3.8 million |
| New tokens read | 6.9 million | 20.1 million | 27.1 million |
| Tokens re-read from cache | 671.3 million | 917.9 million | 1.59 billion |

## What it would cost at API prices

**About $636** (main session $236, helpers $400). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.03 |
| Written to the cache (kept 5 minutes) | 20.1 million | $100.53 |
| Written to the cache (kept 1 hour) | 7.0 million | $55.85 |
| Re-read from the cache | 1.59 billion | $317.85 |
| Written by Claude (thinking included) | 8.1 million | $161.29 |
| **Total** | **1.62 billion** | **$635.56** |

That is $2.12 for each of the 300 corrections. Without the cache the same work would have cost about $6,627.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 62 novels.
- **Helpers:** 20 helper runs beside the main session.
- **Tool calls:** 5,436, mostly Bash 3,257, Read 1,842, SendMessage 131, Write 109, Agent 27.
- **Time at work:** about 13 hours between 19 Dec and 23 Dec (gaps over 15 minutes left out).
- **Code now:** 24,693 lines, 145 source files in `src/`, 2.4 MB of source. Over 39 commits, 31,580 lines were added and 6,842 thrown away or rewritten.
- **Models:** claude-opus-5-6 (5.2 million tokens written), claude-opus-5-5 (2.9 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
