# How much went into this

As of 2026-12-24 09:49. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**3.90 billion tokens in all**: 17.2 million written, 76.2 million read for the first time, 3.81 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,364 | 7,214 | 9,578 |
| Tokens written | 3.9 million | 13.3 million | 17.2 million |
| …of which thinking | 1.6 million | 6.3 million | 7.9 million |
| New tokens read | 12.5 million | 63.7 million | 76.2 million |
| Tokens re-read from cache | 1.20 billion | 2.61 billion | 3.81 billion |

## What it would cost at API prices

**About $1,523** (main session $418, helpers $1,106). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.08 |
| Written to the cache (kept 5 minutes) | 63.6 million | $317.90 |
| Written to the cache (kept 1 hour) | 12.6 million | $100.60 |
| Re-read from the cache | 3.81 billion | $761.15 |
| Written by Claude (thinking included) | 17.2 million | $343.73 |
| **Total** | **3.90 billion** | **$1,523.46** |

That is $3.84 for each of the 397 corrections. Without the cache the same work would have cost about $15,871.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 132 novels.
- **Helpers:** 89 helper runs beside the main session.
- **Tool calls:** 16,715, mostly Bash 10,110, Read 6,079, SendMessage 165, Write 113, StructuredOutput 42.
- **Time at work:** about 30 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 30,993 lines, 197 source files in `src/`, 3.2 MB of source. Over 149 commits, 42,381 lines were added and 11,293 thrown away or rewritten.
- **Models:** claude-opus-5-6 (14.3 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
