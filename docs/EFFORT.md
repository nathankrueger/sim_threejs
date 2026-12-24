# How much went into this

As of 2026-12-24 02:44. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**3.24 billion tokens in all**: 14.9 million written, 63.7 million read for the first time, 3.16 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,094 | 5,886 | 7,980 |
| Tokens written | 3.5 million | 11.4 million | 14.9 million |
| …of which thinking | 1.4 million | 5.5 million | 6.9 million |
| New tokens read | 11.0 million | 52.7 million | 63.7 million |
| Tokens re-read from cache | 1.06 billion | 2.10 billion | 3.16 billion |

## What it would cost at API prices

**About $1,283** (main session $370, helpers $912). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.07 |
| Written to the cache (kept 5 minutes) | 52.7 million | $263.20 |
| Written to the cache (kept 1 hour) | 11.0 million | $88.13 |
| Re-read from the cache | 3.16 billion | $632.43 |
| Written by Claude (thinking included) | 14.9 million | $298.70 |
| **Total** | **3.24 billion** | **$1,282.52** |

That is $3.35 for each of the 383 corrections. Without the cache the same work would have cost about $13,202.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 115 novels.
- **Helpers:** 72 helper runs beside the main session.
- **Tool calls:** 13,848, mostly Bash 8,272, Read 5,109, SendMessage 150, Write 111, StructuredOutput 34.
- **Time at work:** about 24 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 30,041 lines, 193 source files in `src/`, 3.0 MB of source. Over 58 commits, 38,869 lines were added and 8,749 thrown away or rewritten.
- **Models:** claude-opus-5-6 (12.1 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
