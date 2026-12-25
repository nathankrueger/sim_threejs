# How much went into this

As of 2026-12-25 09:45. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**5.99 billion tokens in all**: 23.2 million written, 123.8 million read for the first time, 5.84 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 3,399 | 10,582 | 13,981 |
| Tokens written | 5.3 million | 17.9 million | 23.2 million |
| …of which thinking | 2.1 million | 8.4 million | 10.5 million |
| New tokens read | 17.7 million | 106.1 million | 123.8 million |
| Tokens re-read from cache | 1.81 billion | 4.04 billion | 5.84 billion |

## What it would cost at API prices

**About $2,304** (main session $608, helpers $1,696). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.12 |
| Written to the cache (kept 5 minutes) | 106.0 million | $530.00 |
| Written to the cache (kept 1 hour) | 17.7 million | $141.58 |
| Re-read from the cache | 5.84 billion | $1,168.48 |
| Written by Claude (thinking included) | 23.2 million | $463.79 |
| **Total** | **5.99 billion** | **$2,303.97** |

That is $5.17 for each of the 446 corrections. Without the cache the same work would have cost about $24,328.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 178 novels.
- **Helpers:** 111 helper runs beside the main session.
- **Tool calls:** 23,866, mostly Bash 15,397, Read 7,774, SendMessage 235, Write 116, Agent 62.
- **Time at work:** about 50 hours between 19 Dec and 25 Dec (gaps over 15 minutes left out).
- **Code now:** 37,096 lines, 243 source files in `src/`, 4.0 MB of source. Over 166 commits, 54,375 lines were added and 17,154 thrown away or rewritten.
- **Models:** claude-opus-5-6 (20.3 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
