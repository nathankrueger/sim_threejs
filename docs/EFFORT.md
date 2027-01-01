# How much went into this

As of 2026-12-31 20:54. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**8.41 billion tokens in all**: 30.0 million written, 166.0 million read for the first time, 8.21 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 5,602 | 12,997 | 18,599 |
| Tokens written | 8.8 million | 21.2 million | 30.0 million |
| …of which thinking | 3.5 million | 9.8 million | 13.3 million |
| New tokens read | 33.7 million | 132.3 million | 166.0 million |
| Tokens re-read from cache | 2.98 billion | 5.24 billion | 8.21 billion |

## What it would cost at API prices

**About $3,173** (main session $1,041, helpers $2,132). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.16 |
| Written to the cache (kept 5 minutes) | 132.2 million | $660.86 |
| Written to the cache (kept 1 hour) | 33.7 million | $269.86 |
| Re-read from the cache | 8.21 billion | $1,642.26 |
| Written by Claude (thinking included) | 30.0 million | $599.83 |
| **Total** | **8.41 billion** | **$3,172.96** |

That is $5.55 for each of the 572 corrections. Without the cache the same work would have cost about $34,109.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 231 novels.
- **Helpers:** 124 helper runs beside the main session.
- **Tool calls:** 31,442, mostly Bash 20,595, Read 9,974, SendMessage 272, Write 123, Agent 75.
- **Time at work:** about 88 hours between 19 Dec and 31 Dec (gaps over 15 minutes left out).
- **Code now:** 43,759 lines, 343 source files in `src/`, 4.8 MB of source. Over 898 commits, 68,971 lines were added and 25,045 thrown away or rewritten.
- **Models:** claude-opus-5-6 (27.1 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
