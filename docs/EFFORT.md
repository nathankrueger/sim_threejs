# How much went into this

As of 2026-12-23 13:34. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**1.68 billion tokens in all**: 8.3 million written, 27.7 million read for the first time, 1.65 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,424 | 2,248 | 3,672 |
| Tokens written | 2.4 million | 5.9 million | 8.3 million |
| …of which thinking | 1.0 million | 2.9 million | 3.9 million |
| New tokens read | 7.2 million | 20.5 million | 27.7 million |
| Tokens re-read from cache | 711.3 million | 934.4 million | 1.65 billion |

## What it would cost at API prices

**About $655** (main session $248, helpers $407). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.03 |
| Written to the cache (kept 5 minutes) | 20.4 million | $102.21 |
| Written to the cache (kept 1 hour) | 7.3 million | $58.23 |
| Re-read from the cache | 1.65 billion | $329.14 |
| Written by Claude (thinking included) | 8.3 million | $165.83 |
| **Total** | **1.68 billion** | **$655.44** |

That is $2.07 for each of the 317 corrections. Without the cache the same work would have cost about $6,860.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 64 novels.
- **Helpers:** 21 helper runs beside the main session.
- **Tool calls:** 5,653, mostly Bash 3,413, Read 1,899, SendMessage 132, Write 110, Agent 28.
- **Time at work:** about 13 hours between 19 Dec and 23 Dec (gaps over 15 minutes left out).
- **Code now:** 25,132 lines, 148 source files in `src/`, 2.5 MB of source. Over 42 commits, 32,548 lines were added and 7,242 thrown away or rewritten.
- **Models:** claude-opus-5-6 (5.4 million tokens written), claude-opus-5-5 (2.9 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
