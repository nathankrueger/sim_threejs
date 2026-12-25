# How much went into this

As of 2026-12-24 18:08. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**5.15 billion tokens in all**: 20.9 million written, 113.0 million read for the first time, 5.02 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,742 | 9,566 | 12,308 |
| Tokens written | 4.3 million | 16.5 million | 20.9 million |
| …of which thinking | 1.7 million | 7.8 million | 9.5 million |
| New tokens read | 15.1 million | 98.0 million | 113.0 million |
| Tokens re-read from cache | 1.45 billion | 3.57 billion | 5.02 billion |

## What it would cost at API prices

**About $2,032** (main session $497, helpers $1,535). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.11 |
| Written to the cache (kept 5 minutes) | 97.9 million | $489.42 |
| Written to the cache (kept 1 hour) | 15.1 million | $120.68 |
| Re-read from the cache | 5.02 billion | $1,003.99 |
| Written by Claude (thinking included) | 20.9 million | $417.55 |
| **Total** | **5.15 billion** | **$2,031.74** |

That is $4.76 for each of the 427 corrections. Without the cache the same work would have cost about $20,949.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 161 novels.
- **Helpers:** 103 helper runs beside the main session.
- **Tool calls:** 21,256, mostly Bash 13,529, Read 7,080, SendMessage 219, Write 116, Agent 54.
- **Time at work:** about 37 hours between 19 Dec and 25 Dec (gaps over 15 minutes left out).
- **Code now:** 35,272 lines, 222 source files in `src/`, 3.7 MB of source. Over 21 commits, 50,910 lines were added and 15,463 thrown away or rewritten.
- **Models:** claude-opus-5-6 (18.0 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
