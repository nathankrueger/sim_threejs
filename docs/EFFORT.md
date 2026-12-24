# How much went into this

As of 2026-12-24 16:35. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**5.00 billion tokens in all**: 20.5 million written, 110.0 million read for the first time, 4.87 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,671 | 9,341 | 12,012 |
| Tokens written | 4.2 million | 16.2 million | 20.5 million |
| …of which thinking | 1.7 million | 7.6 million | 9.3 million |
| New tokens read | 14.4 million | 95.6 million | 110.0 million |
| Tokens re-read from cache | 1.40 billion | 3.47 billion | 4.87 billion |

## What it would cost at API prices

**About $1,976** (main session $480, helpers $1,496). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.10 |
| Written to the cache (kept 5 minutes) | 95.5 million | $477.36 |
| Written to the cache (kept 1 hour) | 14.5 million | $115.70 |
| Re-read from the cache | 4.87 billion | $973.58 |
| Written by Claude (thinking included) | 20.5 million | $409.33 |
| **Total** | **5.00 billion** | **$1,976.08** |

That is $4.73 for each of the 418 corrections. Without the cache the same work would have cost about $20,321.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 157 novels.
- **Helpers:** 102 helper runs beside the main session.
- **Tool calls:** 20,785, mostly Bash 13,200, Read 6,950, SendMessage 214, Write 116, Agent 53.
- **Time at work:** about 36 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 35,034 lines, 221 source files in `src/`, 3.7 MB of source. Over 6 commits, 50,528 lines were added and 15,319 thrown away or rewritten.
- **Models:** claude-opus-5-6 (17.6 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
