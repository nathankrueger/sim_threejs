# How much went into this

As of 2026-12-24 18:59. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**5.19 billion tokens in all**: 21.0 million written, 113.6 million read for the first time, 5.06 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,793 | 9,583 | 12,376 |
| Tokens written | 4.4 million | 16.5 million | 21.0 million |
| …of which thinking | 1.7 million | 7.8 million | 9.5 million |
| New tokens read | 15.3 million | 98.3 million | 113.6 million |
| Tokens re-read from cache | 1.48 billion | 3.58 billion | 5.06 billion |

## What it would cost at API prices

**About $2,044** (main session $507, helpers $1,538). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.11 |
| Written to the cache (kept 5 minutes) | 98.2 million | $490.90 |
| Written to the cache (kept 1 hour) | 15.3 million | $122.58 |
| Re-read from the cache | 5.06 billion | $1,011.73 |
| Written by Claude (thinking included) | 21.0 million | $419.15 |
| **Total** | **5.19 billion** | **$2,044.46** |

That is $4.78 for each of the 428 corrections. Without the cache the same work would have cost about $21,108.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 161 novels.
- **Helpers:** 103 helper runs beside the main session.
- **Tool calls:** 21,356, mostly Bash 13,609, Read 7,098, SendMessage 219, Write 116, Agent 54.
- **Time at work:** about 38 hours between 19 Dec and 25 Dec (gaps over 15 minutes left out).
- **Code now:** 35,366 lines, 223 source files in `src/`, 3.7 MB of source. Over 29 commits, 51,093 lines were added and 15,552 thrown away or rewritten.
- **Models:** claude-opus-5-6 (18.1 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
