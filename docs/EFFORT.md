# How much went into this

As of 2026-12-24 08:38. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**3.79 billion tokens in all**: 16.8 million written, 72.8 million read for the first time, 3.70 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,275 | 6,985 | 9,260 |
| Tokens written | 3.8 million | 13.1 million | 16.8 million |
| …of which thinking | 1.5 million | 6.2 million | 7.7 million |
| New tokens read | 11.8 million | 61.0 million | 72.8 million |
| Tokens re-read from cache | 1.15 billion | 2.55 billion | 3.70 billion |

## What it would cost at API prices

**About $1,476** (main session $399, helpers $1,077). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.08 |
| Written to the cache (kept 5 minutes) | 61.0 million | $304.60 |
| Written to the cache (kept 1 hour) | 11.8 million | $94.26 |
| Re-read from the cache | 3.70 billion | $740.37 |
| Written by Claude (thinking included) | 16.8 million | $336.41 |
| **Total** | **3.79 billion** | **$1,475.72** |

That is $3.75 for each of the 394 corrections. Without the cache the same work would have cost about $15,435.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 129 novels.
- **Helpers:** 84 helper runs beside the main session.
- **Tool calls:** 16,231, mostly Bash 9,747, Read 5,992, SendMessage 157, Write 111, StructuredOutput 42.
- **Time at work:** about 29 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 30,982 lines, 197 source files in `src/`, 3.2 MB of source. Over 144 commits, 42,343 lines were added and 11,266 thrown away or rewritten.
- **Models:** claude-opus-5-6 (14.0 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
