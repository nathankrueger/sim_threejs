# How much went into this

As of 2026-12-23 13:50. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**1.72 billion tokens in all**: 8.4 million written, 28.0 million read for the first time, 1.69 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,467 | 2,266 | 3,733 |
| Tokens written | 2.5 million | 5.9 million | 8.4 million |
| …of which thinking | 1.0 million | 3.0 million | 4.0 million |
| New tokens read | 7.4 million | 20.6 million | 28.0 million |
| Tokens re-read from cache | 744.6 million | 940.5 million | 1.69 billion |

## What it would cost at API prices

**About $667** (main session $258, helpers $409). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.03 |
| Written to the cache (kept 5 minutes) | 20.5 million | $102.55 |
| Written to the cache (kept 1 hour) | 7.5 million | $59.77 |
| Re-read from the cache | 1.69 billion | $337.03 |
| Written by Claude (thinking included) | 8.4 million | $167.94 |
| **Total** | **1.72 billion** | **$667.33** |

That is $2.03 for each of the 328 corrections. Without the cache the same work would have cost about $7,021.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 65 novels.
- **Helpers:** 21 helper runs beside the main session.
- **Tool calls:** 5,738, mostly Bash 3,479, Read 1,916, SendMessage 132, Write 110, Agent 28.
- **Time at work:** about 13 hours between 19 Dec and 23 Dec (gaps over 15 minutes left out).
- **Code now:** 25,228 lines, 148 source files in `src/`, 2.5 MB of source. Over 43 commits, 32,677 lines were added and 7,327 thrown away or rewritten.
- **Models:** claude-opus-5-6 (5.5 million tokens written), claude-opus-5-5 (2.9 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
