# How much went into this

As of 2026-12-25 00:04. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**5.74 billion tokens in all**: 22.5 million written, 120.8 million read for the first time, 5.60 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 3,124 | 10,363 | 13,487 |
| Tokens written | 4.9 million | 17.6 million | 22.5 million |
| …of which thinking | 1.9 million | 8.2 million | 10.2 million |
| New tokens read | 16.6 million | 104.2 million | 120.8 million |
| Tokens re-read from cache | 1.64 billion | 3.96 billion | 5.60 billion |

## What it would cost at API prices

**About $2,223** (main session $558, helpers $1,665). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.12 |
| Written to the cache (kept 5 minutes) | 104.2 million | $520.57 |
| Written to the cache (kept 1 hour) | 16.7 million | $133.32 |
| Re-read from the cache | 5.60 billion | $1,119.19 |
| Written by Claude (thinking included) | 22.5 million | $449.88 |
| **Total** | **5.74 billion** | **$2,223.09** |

That is $5.08 for each of the 438 corrections. Without the cache the same work would have cost about $23,317.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 173 novels.
- **Helpers:** 109 helper runs beside the main session.
- **Tool calls:** 23,155, mostly Bash 14,883, Read 7,595, SendMessage 227, Write 116, Agent 60.
- **Time at work:** about 43 hours between 19 Dec and 25 Dec (gaps over 15 minutes left out).
- **Code now:** 36,506 lines, 238 source files in `src/`, 3.9 MB of source. Over 119 commits, 53,539 lines were added and 16,846 thrown away or rewritten.
- **Models:** claude-opus-5-6 (19.6 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
