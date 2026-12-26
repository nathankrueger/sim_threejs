# How much went into this

As of 2026-12-26 03:09. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**7.46 billion tokens in all**: 26.9 million written, 149.1 million read for the first time, 7.29 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 4,071 | 12,725 | 16,796 |
| Tokens written | 6.1 million | 20.8 million | 26.9 million |
| …of which thinking | 2.4 million | 9.7 million | 12.1 million |
| New tokens read | 21.3 million | 127.7 million | 149.1 million |
| Tokens re-read from cache | 2.19 billion | 5.10 billion | 7.29 billion |

## What it would cost at API prices

**About $2,805** (main session $731, helpers $2,075). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.15 |
| Written to the cache (kept 5 minutes) | 127.6 million | $638.02 |
| Written to the cache (kept 1 hour) | 21.4 million | $171.01 |
| Re-read from the cache | 7.29 billion | $1,457.50 |
| Written by Claude (thinking included) | 26.9 million | $538.72 |
| **Total** | **7.46 billion** | **$2,805.39** |

That is $5.98 for each of the 469 corrections. Without the cache the same work would have cost about $30,285.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 207 novels.
- **Helpers:** 120 helper runs beside the main session.
- **Tool calls:** 28,690, mostly Bash 18,647, Read 9,234, SendMessage 272, Write 122, Agent 71.
- **Time at work:** about 62 hours between 19 Dec and 26 Dec (gaps over 15 minutes left out).
- **Code now:** 39,791 lines, 307 source files in `src/`, 4.3 MB of source. Over 799 commits, 63,397 lines were added and 23,419 thrown away or rewritten.
- **Models:** claude-opus-5-6 (24.1 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
