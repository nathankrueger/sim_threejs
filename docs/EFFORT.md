# How much went into this

As of 2026-12-25 22:50. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**6.65 billion tokens in all**: 25.3 million written, 136.1 million read for the first time, 6.48 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 3,837 | 11,420 | 15,257 |
| Tokens written | 5.9 million | 19.3 million | 25.3 million |
| …of which thinking | 2.4 million | 9.0 million | 11.4 million |
| New tokens read | 20.6 million | 115.5 million | 136.1 million |
| Tokens re-read from cache | 2.07 billion | 4.41 billion | 6.48 billion |

## What it would cost at API prices

**About $2,545** (main session $699, helpers $1,846). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.13 |
| Written to the cache (kept 5 minutes) | 115.5 million | $577.18 |
| Written to the cache (kept 1 hour) | 20.6 million | $165.12 |
| Re-read from the cache | 6.48 billion | $1,296.86 |
| Written by Claude (thinking included) | 25.3 million | $505.52 |
| **Total** | **6.65 billion** | **$2,544.80** |

That is $5.43 for each of the 469 corrections. Without the cache the same work would have cost about $26,987.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 194 novels.
- **Helpers:** 119 helper runs beside the main session.
- **Tool calls:** 26,248, mostly Bash 16,858, Read 8,644, SendMessage 244, Write 122, Agent 70.
- **Time at work:** about 58 hours between 19 Dec and 25 Dec (gaps over 15 minutes left out).
- **Code now:** 37,741 lines, 246 source files in `src/`, 4.1 MB of source. Over 615 commits, 55,547 lines were added and 17,627 thrown away or rewritten.
- **Models:** claude-opus-5-6 (22.4 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
