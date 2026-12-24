# How much went into this

As of 2026-12-24 12:57. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**4.32 billion tokens in all**: 18.6 million written, 89.5 million read for the first time, 4.21 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,497 | 8,128 | 10,625 |
| Tokens written | 4.0 million | 14.6 million | 18.6 million |
| …of which thinking | 1.6 million | 6.9 million | 8.5 million |
| New tokens read | 13.7 million | 75.8 million | 89.5 million |
| Tokens re-read from cache | 1.31 billion | 2.91 billion | 4.21 billion |

## What it would cost at API prices

**About $1,703** (main session $452, helpers $1,251). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.09 |
| Written to the cache (kept 5 minutes) | 75.7 million | $378.42 |
| Written to the cache (kept 1 hour) | 13.8 million | $110.23 |
| Re-read from the cache | 4.21 billion | $842.46 |
| Written by Claude (thinking included) | 18.6 million | $372.20 |
| **Total** | **4.32 billion** | **$1,703.40** |

That is $4.16 for each of the 409 corrections. Without the cache the same work would have cost about $17,579.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 143 novels.
- **Helpers:** 98 helper runs beside the main session.
- **Tool calls:** 18,579, mostly Bash 11,510, Read 6,486, SendMessage 192, Write 115, Agent 49.
- **Time at work:** about 32 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 32,712 lines, 210 source files in `src/`, 3.4 MB of source. Over 239 commits, 46,160 lines were added and 13,326 thrown away or rewritten.
- **Models:** claude-opus-5-6 (15.8 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
