# How much went into this

As of 2026-12-24 08:35. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**3.78 billion tokens in all**: 16.7 million written, 72.5 million read for the first time, 3.69 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,269 | 6,958 | 9,227 |
| Tokens written | 3.7 million | 13.0 million | 16.7 million |
| …of which thinking | 1.5 million | 6.2 million | 7.7 million |
| New tokens read | 11.7 million | 60.8 million | 72.5 million |
| Tokens re-read from cache | 1.15 billion | 2.54 billion | 3.69 billion |

## What it would cost at API prices

**About $1,471** (main session $398, helpers $1,073). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.08 |
| Written to the cache (kept 5 minutes) | 60.8 million | $303.61 |
| Written to the cache (kept 1 hour) | 11.8 million | $94.17 |
| Re-read from the cache | 3.69 billion | $737.97 |
| Written by Claude (thinking included) | 16.7 million | $334.69 |
| **Total** | **3.78 billion** | **$1,470.52** |

That is $3.73 for each of the 394 corrections. Without the cache the same work would have cost about $15,384.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 129 novels.
- **Helpers:** 84 helper runs beside the main session.
- **Tool calls:** 16,186, mostly Bash 9,705, Read 5,990, SendMessage 157, Write 111, StructuredOutput 42.
- **Time at work:** about 28 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 30,977 lines, 197 source files in `src/`, 3.2 MB of source. Over 142 commits, 42,332 lines were added and 11,260 thrown away or rewritten.
- **Models:** claude-opus-5-6 (13.9 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
