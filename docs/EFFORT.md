# How much went into this

As of 2026-12-27 12:23. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**7.87 billion tokens in all**: 28.1 million written, 158.7 million read for the first time, 7.68 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 4,553 | 12,997 | 17,550 |
| Tokens written | 7.0 million | 21.2 million | 28.1 million |
| …of which thinking | 2.8 million | 9.8 million | 12.6 million |
| New tokens read | 26.4 million | 132.3 million | 158.7 million |
| Tokens re-read from cache | 2.45 billion | 5.24 billion | 7.68 billion |

## What it would cost at API prices

**About $2,972** (main session $840, helpers $2,132). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.15 |
| Written to the cache (kept 5 minutes) | 132.2 million | $660.86 |
| Written to the cache (kept 1 hour) | 26.4 million | $211.39 |
| Re-read from the cache | 7.68 billion | $1,536.88 |
| Written by Claude (thinking included) | 28.1 million | $562.48 |
| **Total** | **7.87 billion** | **$2,971.75** |

That is $5.79 for each of the 513 corrections. Without the cache the same work would have cost about $31,935.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 216 novels.
- **Helpers:** 124 helper runs beside the main session.
- **Tool calls:** 29,962, mostly Bash 19,441, Read 9,685, SendMessage 272, Write 122, Agent 75.
- **Time at work:** about 70 hours between 19 Dec and 27 Dec (gaps over 15 minutes left out).
- **Code now:** 40,602 lines, 312 source files in `src/`, 4.5 MB of source. Over 865 commits, 64,936 lines were added and 24,147 thrown away or rewritten.
- **Models:** claude-opus-5-6 (25.3 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
