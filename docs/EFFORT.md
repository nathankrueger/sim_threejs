# How much went into this

As of 2026-12-25 17:30. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**6.19 billion tokens in all**: 23.8 million written, 129.4 million read for the first time, 6.04 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 3,634 | 10,740 | 14,374 |
| Tokens written | 5.6 million | 18.2 million | 23.8 million |
| …of which thinking | 2.2 million | 8.5 million | 10.8 million |
| New tokens read | 19.5 million | 109.9 million | 129.4 million |
| Tokens re-read from cache | 1.94 billion | 4.09 billion | 6.04 billion |

## What it would cost at API prices

**About $2,389** (main session $657, helpers $1,732). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.12 |
| Written to the cache (kept 5 minutes) | 109.8 million | $548.97 |
| Written to the cache (kept 1 hour) | 19.5 million | $156.21 |
| Re-read from the cache | 6.04 billion | $1,207.21 |
| Written by Claude (thinking included) | 23.8 million | $476.79 |
| **Total** | **6.19 billion** | **$2,389.30** |

That is $5.26 for each of the 454 corrections. Without the cache the same work would have cost about $25,138.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 183 novels.
- **Helpers:** 112 helper runs beside the main session.
- **Tool calls:** 24,476, mostly Bash 15,814, Read 7,946, SendMessage 241, Write 116, Agent 63.
- **Time at work:** about 55 hours between 19 Dec and 25 Dec (gaps over 15 minutes left out).
- **Code now:** 37,383 lines, 244 source files in `src/`, 4.0 MB of source. Over 609 commits, 54,846 lines were added and 17,326 thrown away or rewritten.
- **Models:** claude-opus-5-6 (21.0 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
