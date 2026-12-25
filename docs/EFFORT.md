# How much went into this

As of 2026-12-24 20:45. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**5.32 billion tokens in all**: 21.5 million written, 115.9 million read for the first time, 5.18 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,908 | 9,820 | 12,728 |
| Tokens written | 4.6 million | 16.9 million | 21.5 million |
| …of which thinking | 1.8 million | 7.9 million | 9.7 million |
| New tokens read | 15.8 million | 100.1 million | 115.9 million |
| Tokens re-read from cache | 1.52 billion | 3.66 billion | 5.18 billion |

## What it would cost at API prices

**About $2,091** (main session $523, helpers $1,569). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.11 |
| Written to the cache (kept 5 minutes) | 100.0 million | $499.87 |
| Written to the cache (kept 1 hour) | 15.8 million | $126.58 |
| Re-read from the cache | 5.18 billion | $1,035.98 |
| Written by Claude (thinking included) | 21.5 million | $428.89 |
| **Total** | **5.32 billion** | **$2,091.43** |

That is $4.88 for each of the 429 corrections. Without the cache the same work would have cost about $21,612.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 165 novels.
- **Helpers:** 107 helper runs beside the main session.
- **Tool calls:** 21,980, mostly Bash 14,031, Read 7,293, SendMessage 219, Write 116, Agent 58.
- **Time at work:** about 40 hours between 19 Dec and 25 Dec (gaps over 15 minutes left out).
- **Code now:** 35,690 lines, 229 source files in `src/`, 3.8 MB of source. Over 47 commits, 51,752 lines were added and 15,887 thrown away or rewritten.
- **Models:** claude-opus-5-6 (18.6 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
