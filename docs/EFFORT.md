# How much went into this

As of 2026-12-27 10:46. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**7.80 billion tokens in all**: 27.8 million written, 158.0 million read for the first time, 7.62 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 4,429 | 12,997 | 17,426 |
| Tokens written | 6.7 million | 21.2 million | 27.8 million |
| …of which thinking | 2.7 million | 9.8 million | 12.5 million |
| New tokens read | 25.7 million | 132.3 million | 158.0 million |
| Tokens re-read from cache | 2.38 billion | 5.24 billion | 7.62 billion |

## What it would cost at API prices

**About $2,948** (main session $816, helpers $2,132). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.15 |
| Written to the cache (kept 5 minutes) | 132.2 million | $660.86 |
| Written to the cache (kept 1 hour) | 25.8 million | $206.04 |
| Re-read from the cache | 7.62 billion | $1,523.79 |
| Written by Claude (thinking included) | 27.8 million | $556.70 |
| **Total** | **7.80 billion** | **$2,947.53** |

That is $5.84 for each of the 505 corrections. Without the cache the same work would have cost about $31,664.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 214 novels.
- **Helpers:** 124 helper runs beside the main session.
- **Tool calls:** 29,763, mostly Bash 19,301, Read 9,626, SendMessage 272, Write 122, Agent 75.
- **Time at work:** about 68 hours between 19 Dec and 27 Dec (gaps over 15 minutes left out).
- **Code now:** 40,326 lines, 309 source files in `src/`, 4.4 MB of source. Over 863 commits, 64,494 lines were added and 23,981 thrown away or rewritten.
- **Models:** claude-opus-5-6 (25.0 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
