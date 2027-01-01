# How much went into this

As of 2026-12-31 19:10. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**8.39 billion tokens in all**: 29.9 million written, 165.9 million read for the first time, 8.19 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 5,571 | 12,997 | 18,568 |
| Tokens written | 8.8 million | 21.2 million | 29.9 million |
| …of which thinking | 3.5 million | 9.8 million | 13.3 million |
| New tokens read | 33.6 million | 132.3 million | 165.9 million |
| Tokens re-read from cache | 2.96 billion | 5.24 billion | 8.19 billion |

## What it would cost at API prices

**About $3,167** (main session $1,036, helpers $2,132). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.16 |
| Written to the cache (kept 5 minutes) | 132.2 million | $660.86 |
| Written to the cache (kept 1 hour) | 33.6 million | $269.19 |
| Re-read from the cache | 8.19 billion | $1,638.30 |
| Written by Claude (thinking included) | 29.9 million | $598.79 |
| **Total** | **8.39 billion** | **$3,167.29** |

That is $5.54 for each of the 572 corrections. Without the cache the same work would have cost about $34,028.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 230 novels.
- **Helpers:** 124 helper runs beside the main session.
- **Tool calls:** 31,403, mostly Bash 20,558, Read 9,973, SendMessage 272, Write 123, Agent 75.
- **Time at work:** about 86 hours between 19 Dec and 31 Dec (gaps over 15 minutes left out).
- **Code now:** 43,703 lines, 342 source files in `src/`, 4.8 MB of source. Over 896 commits, 68,899 lines were added and 25,018 thrown away or rewritten.
- **Models:** claude-opus-5-6 (27.1 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
