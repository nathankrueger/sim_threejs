# How much went into this

As of 2026-12-27 19:55. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**7.92 billion tokens in all**: 28.4 million written, 159.3 million read for the first time, 7.73 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 4,666 | 12,997 | 17,663 |
| Tokens written | 7.2 million | 21.2 million | 28.4 million |
| …of which thinking | 2.9 million | 9.8 million | 12.7 million |
| New tokens read | 27.0 million | 132.3 million | 159.3 million |
| Tokens re-read from cache | 2.50 billion | 5.24 billion | 7.73 billion |

## What it would cost at API prices

**About $2,991** (main session $859, helpers $2,132). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.15 |
| Written to the cache (kept 5 minutes) | 132.2 million | $660.86 |
| Written to the cache (kept 1 hour) | 27.0 million | $216.35 |
| Re-read from the cache | 7.73 billion | $1,546.34 |
| Written by Claude (thinking included) | 28.4 million | $567.01 |
| **Total** | **7.92 billion** | **$2,990.71** |

That is $5.78 for each of the 517 corrections. Without the cache the same work would have cost about $32,131.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 218 novels.
- **Helpers:** 124 helper runs beside the main session.
- **Tool calls:** 30,138, mostly Bash 19,561, Read 9,737, SendMessage 272, Write 122, Agent 75.
- **Time at work:** about 71 hours between 19 Dec and 27 Dec (gaps over 15 minutes left out).
- **Code now:** 40,719 lines, 313 source files in `src/`, 4.5 MB of source. Over 868 commits, 65,150 lines were added and 24,244 thrown away or rewritten.
- **Models:** claude-opus-5-6 (25.5 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
