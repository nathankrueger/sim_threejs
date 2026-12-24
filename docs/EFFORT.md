# How much went into this

As of 2026-12-24 09:17. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**3.86 billion tokens in all**: 17.0 million written, 74.0 million read for the first time, 3.77 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,322 | 7,103 | 9,425 |
| Tokens written | 3.8 million | 13.2 million | 17.0 million |
| …of which thinking | 1.5 million | 6.3 million | 7.8 million |
| New tokens read | 11.8 million | 62.1 million | 74.0 million |
| Tokens re-read from cache | 1.17 billion | 2.59 billion | 3.77 billion |

## What it would cost at API prices

**About $1,499** (main session $406, helpers $1,093). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.08 |
| Written to the cache (kept 5 minutes) | 62.1 million | $310.22 |
| Written to the cache (kept 1 hour) | 11.9 million | $95.05 |
| Re-read from the cache | 3.77 billion | $753.30 |
| Written by Claude (thinking included) | 17.0 million | $340.39 |
| **Total** | **3.86 billion** | **$1,499.05** |

That is $3.79 for each of the 396 corrections. Without the cache the same work would have cost about $15,702.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 131 novels.
- **Helpers:** 85 helper runs beside the main session.
- **Tool calls:** 16,455, mostly Bash 9,945, Read 6,012, SendMessage 159, Write 112, StructuredOutput 42.
- **Time at work:** about 29 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 30,986 lines, 197 source files in `src/`, 3.2 MB of source. Over 147 commits, 42,372 lines were added and 11,291 thrown away or rewritten.
- **Models:** claude-opus-5-6 (14.2 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
