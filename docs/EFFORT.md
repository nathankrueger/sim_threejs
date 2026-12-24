# How much went into this

As of 2026-12-23 22:38. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**2.74 billion tokens in all**: 13.5 million written, 48.5 million read for the first time, 2.68 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,941 | 4,758 | 6,699 |
| Tokens written | 3.3 million | 10.2 million | 13.5 million |
| …of which thinking | 1.3 million | 4.9 million | 6.2 million |
| New tokens read | 10.5 million | 38.0 million | 48.5 million |
| Tokens re-read from cache | 990.1 million | 1.69 billion | 2.68 billion |

## What it would cost at API prices

**About $1,078** (main session $348, helpers $730). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.06 |
| Written to the cache (kept 5 minutes) | 38.0 million | $189.60 |
| Written to the cache (kept 1 hour) | 10.5 million | $83.89 |
| Re-read from the cache | 2.68 billion | $535.08 |
| Written by Claude (thinking included) | 13.5 million | $269.35 |
| **Total** | **2.74 billion** | **$1,077.99** |

That is $2.81 for each of the 383 corrections. Without the cache the same work would have cost about $11,165.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 104 novels.
- **Helpers:** 60 helper runs beside the main session.
- **Tool calls:** 11,516, mostly Bash 6,754, Read 4,321, SendMessage 138, Write 110, Agent 32.
- **Time at work:** about 20 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 29,588 lines, 185 source files in `src/`, 3.0 MB of source. Over 29 commits, 38,065 lines were added and 8,418 thrown away or rewritten.
- **Models:** claude-opus-5-6 (10.6 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
