# How much went into this

As of 2026-12-24 05:17. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**3.43 billion tokens in all**: 15.4 million written, 66.4 million read for the first time, 3.35 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,156 | 6,253 | 8,409 |
| Tokens written | 3.6 million | 11.8 million | 15.4 million |
| …of which thinking | 1.4 million | 5.6 million | 7.1 million |
| New tokens read | 11.2 million | 55.2 million | 66.4 million |
| Tokens re-read from cache | 1.10 billion | 2.25 billion | 3.35 billion |

## What it would cost at API prices

**About $1,344** (main session $380, helpers $963). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.07 |
| Written to the cache (kept 5 minutes) | 55.2 million | $275.74 |
| Written to the cache (kept 1 hour) | 11.2 million | $89.69 |
| Re-read from the cache | 3.35 billion | $669.96 |
| Written by Claude (thinking included) | 15.4 million | $308.05 |
| **Total** | **3.43 billion** | **$1,343.51** |

That is $3.51 for each of the 383 corrections. Without the cache the same work would have cost about $13,973.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 119 novels.
- **Helpers:** 73 helper runs beside the main session.
- **Tool calls:** 14,540, mostly Bash 8,760, Read 5,307, SendMessage 150, Write 111, StructuredOutput 38.
- **Time at work:** about 27 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 30,813 lines, 195 source files in `src/`, 3.2 MB of source. Over 134 commits, 42,106 lines were added and 11,198 thrown away or rewritten.
- **Models:** claude-opus-5-6 (12.6 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
