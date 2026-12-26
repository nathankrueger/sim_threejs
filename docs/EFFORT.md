# How much went into this

As of 2026-12-25 18:58. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**6.24 billion tokens in all**: 23.9 million written, 129.6 million read for the first time, 6.08 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 3,693 | 10,740 | 14,433 |
| Tokens written | 5.7 million | 18.2 million | 23.9 million |
| …of which thinking | 2.3 million | 8.5 million | 10.8 million |
| New tokens read | 19.7 million | 109.9 million | 129.6 million |
| Tokens re-read from cache | 1.99 billion | 4.09 billion | 6.08 billion |

## What it would cost at API prices

**About $2,403** (main session $670, helpers $1,732). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.13 |
| Written to the cache (kept 5 minutes) | 109.8 million | $548.97 |
| Written to the cache (kept 1 hour) | 19.7 million | $157.89 |
| Re-read from the cache | 6.08 billion | $1,216.87 |
| Written by Claude (thinking included) | 23.9 million | $478.70 |
| **Total** | **6.24 billion** | **$2,402.55** |

That is $5.29 for each of the 454 corrections. Without the cache the same work would have cost about $25,334.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 184 novels.
- **Helpers:** 112 helper runs beside the main session.
- **Tool calls:** 24,552, mostly Bash 15,874, Read 7,962, SendMessage 241, Write 116, Agent 63.
- **Time at work:** about 56 hours between 19 Dec and 25 Dec (gaps over 15 minutes left out).
- **Code now:** 37,591 lines, 246 source files in `src/`, 4.1 MB of source. Over 611 commits, 55,296 lines were added and 17,518 thrown away or rewritten.
- **Models:** claude-opus-5-6 (21.1 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
