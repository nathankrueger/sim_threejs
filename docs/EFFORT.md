# How much went into this

As of 2026-12-23 11:39. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**1.57 billion tokens in all**: 7.7 million written, 24.9 million read for the first time, 1.54 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,282 | 2,097 | 3,379 |
| Tokens written | 2.2 million | 5.5 million | 7.7 million |
| …of which thinking | 0.9 million | 2.7 million | 3.6 million |
| New tokens read | 6.6 million | 18.4 million | 24.9 million |
| Tokens re-read from cache | 652.2 million | 885.2 million | 1.54 billion |

## What it would cost at API prices

**About $605** (main session $227, helpers $378). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.03 |
| Written to the cache (kept 5 minutes) | 18.3 million | $91.59 |
| Written to the cache (kept 1 hour) | 6.6 million | $52.78 |
| Re-read from the cache | 1.54 billion | $307.47 |
| Written by Claude (thinking included) | 7.7 million | $153.22 |
| **Total** | **1.57 billion** | **$605.09** |

That is $2.11 for each of the 287 corrections. Without the cache the same work would have cost about $6,402.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 59 novels.
- **Helpers:** 20 helper runs beside the main session.
- **Tool calls:** 5,154, mostly Bash 3,083, Read 1,740, SendMessage 128, Write 109, Agent 27.
- **Time at work:** about 12 hours between 19 Dec and 23 Dec (gaps over 15 minutes left out).
- **Code now:** 24,295 lines, 142 source files in `src/`, 2.3 MB of source. Over 38 commits, 31,046 lines were added and 6,687 thrown away or rewritten.
- **Models:** claude-opus-5-6 (4.8 million tokens written), claude-opus-5-5 (2.9 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
