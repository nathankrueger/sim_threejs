# How much went into this

As of 2026-12-26 08:11. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**7.64 billion tokens in all**: 27.3 million written, 154.4 million read for the first time, 7.46 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 4,130 | 12,992 | 17,122 |
| Tokens written | 6.2 million | 21.2 million | 27.3 million |
| …of which thinking | 2.4 million | 9.8 million | 12.2 million |
| New tokens read | 22.1 million | 132.3 million | 154.4 million |
| Tokens re-read from cache | 2.22 billion | 5.24 billion | 7.46 billion |

## What it would cost at API prices

**About $2,876** (main session $745, helpers $2,132). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.15 |
| Written to the cache (kept 5 minutes) | 132.2 million | $660.85 |
| Written to the cache (kept 1 hour) | 22.1 million | $177.08 |
| Re-read from the cache | 7.46 billion | $1,491.73 |
| Written by Claude (thinking included) | 27.3 million | $546.62 |
| **Total** | **7.64 billion** | **$2,876.43** |

That is $6.11 for each of the 471 corrections. Without the cache the same work would have cost about $30,999.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 210 novels.
- **Helpers:** 122 helper runs beside the main session.
- **Tool calls:** 29,367, mostly Bash 19,002, Read 9,549, SendMessage 272, Write 122, Agent 73.
- **Time at work:** about 64 hours between 19 Dec and 26 Dec (gaps over 15 minutes left out).
- **Code now:** 39,942 lines, 307 source files in `src/`, 4.4 MB of source. Over 846 commits, 63,738 lines were added and 23,609 thrown away or rewritten.
- **Models:** claude-opus-5-6 (24.5 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
