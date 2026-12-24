# How much went into this

As of 2026-12-24 14:44. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**4.84 billion tokens in all**: 20.1 million written, 101.5 million read for the first time, 4.72 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,554 | 9,159 | 11,713 |
| Tokens written | 4.1 million | 16.1 million | 20.1 million |
| …of which thinking | 1.6 million | 7.6 million | 9.2 million |
| New tokens read | 13.9 million | 87.7 million | 101.5 million |
| Tokens re-read from cache | 1.36 billion | 3.36 billion | 4.72 billion |

## What it would cost at API prices

**About $1,895** (main session $464, helpers $1,431). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.10 |
| Written to the cache (kept 5 minutes) | 87.6 million | $437.83 |
| Written to the cache (kept 1 hour) | 13.9 million | $111.17 |
| Re-read from the cache | 4.72 billion | $943.09 |
| Written by Claude (thinking included) | 20.1 million | $402.82 |
| **Total** | **4.84 billion** | **$1,895.01** |

That is $4.57 for each of the 415 corrections. Without the cache the same work would have cost about $19,671.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 155 novels.
- **Helpers:** 102 helper runs beside the main session.
- **Tool calls:** 20,319, mostly Bash 12,811, Read 6,889, SendMessage 211, Write 115, Agent 53.
- **Time at work:** about 34 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 33,656 lines, 218 source files in `src/`, 3.5 MB of source. Over 298 commits, 48,311 lines were added and 14,515 thrown away or rewritten.
- **Models:** claude-opus-5-6 (17.3 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
