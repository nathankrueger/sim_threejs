# How much went into this

As of 2026-12-26 02:57. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**7.45 billion tokens in all**: 26.9 million written, 149.0 million read for the first time, 7.28 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 4,054 | 12,725 | 16,779 |
| Tokens written | 6.1 million | 20.8 million | 26.9 million |
| …of which thinking | 2.4 million | 9.7 million | 12.1 million |
| New tokens read | 21.3 million | 127.7 million | 149.0 million |
| Tokens re-read from cache | 2.18 billion | 5.10 billion | 7.28 billion |

## What it would cost at API prices

**About $2,803** (main session $728, helpers $2,075). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.15 |
| Written to the cache (kept 5 minutes) | 127.6 million | $638.02 |
| Written to the cache (kept 1 hour) | 21.3 million | $170.72 |
| Re-read from the cache | 7.28 billion | $1,455.76 |
| Written by Claude (thinking included) | 26.9 million | $538.40 |
| **Total** | **7.45 billion** | **$2,803.05** |

That is $5.98 for each of the 469 corrections. Without the cache the same work would have cost about $30,250.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 207 novels.
- **Helpers:** 120 helper runs beside the main session.
- **Tool calls:** 28,671, mostly Bash 18,629, Read 9,233, SendMessage 272, Write 122, Agent 71.
- **Time at work:** about 62 hours between 19 Dec and 26 Dec (gaps over 15 minutes left out).
- **Code now:** 39,783 lines, 307 source files in `src/`, 4.3 MB of source. Over 797 commits, 63,382 lines were added and 23,412 thrown away or rewritten.
- **Models:** claude-opus-5-6 (24.1 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
