# How much went into this

As of 2026-12-25 22:12. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**6.29 billion tokens in all**: 24.1 million written, 130.4 million read for the first time, 6.14 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 3,795 | 10,740 | 14,535 |
| Tokens written | 5.9 million | 18.2 million | 24.1 million |
| …of which thinking | 2.4 million | 8.5 million | 10.9 million |
| New tokens read | 20.5 million | 109.9 million | 130.4 million |
| Tokens re-read from cache | 2.04 billion | 4.09 billion | 6.14 billion |

## What it would cost at API prices

**About $2,424** (main session $691, helpers $1,732). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.13 |
| Written to the cache (kept 5 minutes) | 109.8 million | $548.97 |
| Written to the cache (kept 1 hour) | 20.5 million | $164.25 |
| Re-read from the cache | 6.14 billion | $1,227.86 |
| Written by Claude (thinking included) | 24.1 million | $482.30 |
| **Total** | **6.29 billion** | **$2,423.51** |

That is $5.17 for each of the 469 corrections. Without the cache the same work would have cost about $25,561.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 186 novels.
- **Helpers:** 112 helper runs beside the main session.
- **Tool calls:** 24,753, mostly Bash 15,992, Read 8,040, SendMessage 241, Write 117, Agent 63.
- **Time at work:** about 57 hours between 19 Dec and 25 Dec (gaps over 15 minutes left out).
- **Code now:** 37,705 lines, 246 source files in `src/`, 4.1 MB of source. Over 613 commits, 55,300 lines were added and 17,520 thrown away or rewritten.
- **Models:** claude-opus-5-6 (21.3 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
