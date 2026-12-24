# How much went into this

As of 2026-12-23 19:39. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**2.48 billion tokens in all**: 12.2 million written, 43.1 million read for the first time, 2.42 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,844 | 4,257 | 6,101 |
| Tokens written | 3.2 million | 9.0 million | 12.2 million |
| …of which thinking | 1.3 million | 4.3 million | 5.6 million |
| New tokens read | 9.4 million | 33.7 million | 43.1 million |
| Tokens re-read from cache | 917.3 million | 1.51 billion | 2.42 billion |

## What it would cost at API prices

**About $972** (main session $322, helpers $650). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.05 |
| Written to the cache (kept 5 minutes) | 33.7 million | $168.12 |
| Written to the cache (kept 1 hour) | 9.4 million | $75.28 |
| Re-read from the cache | 2.42 billion | $484.48 |
| Written by Claude (thinking included) | 12.2 million | $243.65 |
| **Total** | **2.48 billion** | **$971.59** |

That is $2.62 for each of the 371 corrections. Without the cache the same work would have cost about $10,105.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 94 novels.
- **Helpers:** 53 helper runs beside the main session.
- **Tool calls:** 10,542, mostly Bash 6,098, Read 4,014, SendMessage 136, Write 110, Agent 32.
- **Time at work:** about 19 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 27,802 lines, 170 source files in `src/`, 2.7 MB of source. Over 13 commits, 35,998 lines were added and 8,117 thrown away or rewritten.
- **Models:** claude-opus-5-6 (9.3 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
