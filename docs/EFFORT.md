# How much went into this

As of 2026-12-24 01:25. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**3.10 billion tokens in all**: 14.5 million written, 57.8 million read for the first time, 3.03 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,054 | 5,509 | 7,563 |
| Tokens written | 3.5 million | 11.0 million | 14.5 million |
| …of which thinking | 1.4 million | 5.3 million | 6.7 million |
| New tokens read | 10.9 million | 46.9 million | 57.8 million |
| Tokens re-read from cache | 1.04 billion | 1.99 billion | 3.03 billion |

## What it would cost at API prices

**About $1,217** (main session $365, helpers $852). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.07 |
| Written to the cache (kept 5 minutes) | 46.9 million | $234.32 |
| Written to the cache (kept 1 hour) | 10.9 million | $87.31 |
| Re-read from the cache | 3.03 billion | $606.03 |
| Written by Claude (thinking included) | 14.5 million | $289.30 |
| **Total** | **3.10 billion** | **$1,217.02** |

That is $3.18 for each of the 383 corrections. Without the cache the same work would have cost about $12,641.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 111 novels.
- **Helpers:** 67 helper runs beside the main session.
- **Tool calls:** 12,945, mostly Bash 7,761, Read 4,723, SendMessage 150, Write 111, Agent 32.
- **Time at work:** about 23 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 30,180 lines, 192 source files in `src/`, 3.0 MB of source. Over 46 commits, 38,488 lines were added and 8,661 thrown away or rewritten.
- **Models:** claude-opus-5-6 (11.6 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
