# How much went into this

As of 2026-12-24 06:03. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**3.46 billion tokens in all**: 15.5 million written, 67.2 million read for the first time, 3.37 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,181 | 6,262 | 8,443 |
| Tokens written | 3.6 million | 11.8 million | 15.5 million |
| …of which thinking | 1.5 million | 5.7 million | 7.1 million |
| New tokens read | 11.3 million | 55.9 million | 67.2 million |
| Tokens re-read from cache | 1.11 billion | 2.26 billion | 3.37 billion |

## What it would cost at API prices

**About $1,353** (main session $385, helpers $968). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.07 |
| Written to the cache (kept 5 minutes) | 55.9 million | $279.26 |
| Written to the cache (kept 1 hour) | 11.3 million | $90.34 |
| Re-read from the cache | 3.37 billion | $674.67 |
| Written by Claude (thinking included) | 15.5 million | $309.02 |
| **Total** | **3.46 billion** | **$1,353.36** |

That is $3.53 for each of the 383 corrections. Without the cache the same work would have cost about $14,071.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 119 novels.
- **Helpers:** 73 helper runs beside the main session.
- **Tool calls:** 14,581, mostly Bash 8,798, Read 5,309, SendMessage 150, Write 111, StructuredOutput 39.
- **Time at work:** about 28 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 30,842 lines, 195 source files in `src/`, 3.2 MB of source. Over 138 commits, 42,161 lines were added and 11,224 thrown away or rewritten.
- **Models:** claude-opus-5-6 (12.6 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
