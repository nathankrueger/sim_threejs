# How much went into this

As of 2026-12-23 20:10. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**2.67 billion tokens in all**: 13.2 million written, 47.3 million read for the first time, 2.61 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,899 | 4,692 | 6,591 |
| Tokens written | 3.2 million | 10.0 million | 13.2 million |
| …of which thinking | 1.3 million | 4.8 million | 6.1 million |
| New tokens read | 9.6 million | 37.7 million | 47.3 million |
| Tokens re-read from cache | 956.6 million | 1.65 billion | 2.61 billion |

## What it would cost at API prices

**About $1,051** (main session $333, helpers $718). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.06 |
| Written to the cache (kept 5 minutes) | 37.6 million | $188.00 |
| Written to the cache (kept 1 hour) | 9.6 million | $76.80 |
| Re-read from the cache | 2.61 billion | $521.23 |
| Written by Claude (thinking included) | 13.2 million | $264.87 |
| **Total** | **2.67 billion** | **$1,050.96** |

That is $2.77 for each of the 380 corrections. Without the cache the same work would have cost about $10,878.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 102 novels.
- **Helpers:** 60 helper runs beside the main session.
- **Tool calls:** 11,387, mostly Bash 6,656, Read 4,293, SendMessage 137, Write 110, Agent 32.
- **Time at work:** about 19 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 29,432 lines, 182 source files in `src/`, 2.9 MB of source. Over 27 commits, 37,811 lines were added and 8,346 thrown away or rewritten.
- **Models:** claude-opus-5-6 (10.4 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
