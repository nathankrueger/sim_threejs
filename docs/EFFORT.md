# How much went into this

As of 2026-12-24 10:32. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**4.02 billion tokens in all**: 17.6 million written, 77.6 million read for the first time, 3.92 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,425 | 7,469 | 9,894 |
| Tokens written | 4.0 million | 13.6 million | 17.6 million |
| …of which thinking | 1.6 million | 6.5 million | 8.1 million |
| New tokens read | 12.8 million | 64.8 million | 77.6 million |
| Tokens re-read from cache | 1.25 billion | 2.68 billion | 3.92 billion |

## What it would cost at API prices

**About $1,562** (main session $431, helpers $1,132). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.09 |
| Written to the cache (kept 5 minutes) | 64.8 million | $323.61 |
| Written to the cache (kept 1 hour) | 12.8 million | $102.40 |
| Re-read from the cache | 3.92 billion | $784.50 |
| Written by Claude (thinking included) | 17.6 million | $351.71 |
| **Total** | **4.02 billion** | **$1,562.30** |

That is $3.94 for each of the 397 corrections. Without the cache the same work would have cost about $16,352.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 135 novels.
- **Helpers:** 90 helper runs beside the main session.
- **Tool calls:** 17,246, mostly Bash 10,487, Read 6,218, SendMessage 171, Write 114, StructuredOutput 42.
- **Time at work:** about 30 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 31,945 lines, 202 source files in `src/`, 3.3 MB of source. Over 202 commits, 44,724 lines were added and 12,648 thrown away or rewritten.
- **Models:** claude-opus-5-6 (14.7 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
