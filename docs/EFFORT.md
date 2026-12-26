# How much went into this

As of 2026-12-26 10:45. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**7.68 billion tokens in all**: 27.4 million written, 155.5 million read for the first time, 7.50 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 4,183 | 12,997 | 17,180 |
| Tokens written | 6.3 million | 21.2 million | 27.4 million |
| …of which thinking | 2.5 million | 9.8 million | 12.3 million |
| New tokens read | 23.1 million | 132.3 million | 155.5 million |
| Tokens re-read from cache | 2.26 billion | 5.24 billion | 7.50 billion |

## What it would cost at API prices

**About $2,894** (main session $762, helpers $2,132). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.15 |
| Written to the cache (kept 5 minutes) | 132.2 million | $660.86 |
| Written to the cache (kept 1 hour) | 23.2 million | $185.37 |
| Re-read from the cache | 7.50 billion | $1,499.12 |
| Written by Claude (thinking included) | 27.4 million | $548.61 |
| **Total** | **7.68 billion** | **$2,894.09** |

That is $6.11 for each of the 474 corrections. Without the cache the same work would have cost about $31,152.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 211 novels.
- **Helpers:** 124 helper runs beside the main session.
- **Tool calls:** 29,444, mostly Bash 19,051, Read 9,562, SendMessage 272, Write 122, Agent 75.
- **Time at work:** about 65 hours between 19 Dec and 26 Dec (gaps over 15 minutes left out).
- **Code now:** 40,094 lines, 309 source files in `src/`, 4.4 MB of source. Over 852 commits, 63,969 lines were added and 23,688 thrown away or rewritten.
- **Models:** claude-opus-5-6 (24.6 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
