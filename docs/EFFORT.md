# How much went into this

As of 2026-12-24 03:40. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**3.34 billion tokens in all**: 15.3 million written, 66.0 million read for the first time, 3.26 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,116 | 6,137 | 8,253 |
| Tokens written | 3.5 million | 11.7 million | 15.3 million |
| …of which thinking | 1.4 million | 5.6 million | 7.0 million |
| New tokens read | 11.0 million | 55.0 million | 66.0 million |
| Tokens re-read from cache | 1.07 billion | 2.19 billion | 3.26 billion |

## What it would cost at API prices

**About $1,320** (main session $373, helpers $947). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.07 |
| Written to the cache (kept 5 minutes) | 54.9 million | $274.37 |
| Written to the cache (kept 1 hour) | 11.1 million | $88.62 |
| Re-read from the cache | 3.26 billion | $651.74 |
| Written by Claude (thinking included) | 15.3 million | $305.44 |
| **Total** | **3.34 billion** | **$1,320.24** |

That is $3.45 for each of the 383 corrections. Without the cache the same work would have cost about $13,604.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 118 novels.
- **Helpers:** 73 helper runs beside the main session.
- **Tool calls:** 14,321, mostly Bash 8,579, Read 5,270, SendMessage 150, Write 111, StructuredOutput 37.
- **Time at work:** about 25 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 30,544 lines, 195 source files in `src/`, 3.1 MB of source. Over 90 commits, 40,653 lines were added and 10,022 thrown away or rewritten.
- **Models:** claude-opus-5-6 (12.4 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
