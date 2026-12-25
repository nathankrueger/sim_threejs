# How much went into this

As of 2026-12-25 07:35. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**5.85 billion tokens in all**: 22.7 million written, 121.2 million read for the first time, 5.70 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 3,273 | 10,363 | 13,636 |
| Tokens written | 5.0 million | 17.6 million | 22.7 million |
| …of which thinking | 2.0 million | 8.2 million | 10.2 million |
| New tokens read | 17.0 million | 104.2 million | 121.2 million |
| Tokens re-read from cache | 1.75 billion | 3.96 billion | 5.70 billion |

## What it would cost at API prices

**About $2,251** (main session $586, helpers $1,665). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.12 |
| Written to the cache (kept 5 minutes) | 104.2 million | $520.57 |
| Written to the cache (kept 1 hour) | 17.0 million | $136.22 |
| Re-read from the cache | 5.70 billion | $1,140.97 |
| Written by Claude (thinking included) | 22.7 million | $453.23 |
| **Total** | **5.85 billion** | **$2,251.11** |

That is $5.14 for each of the 438 corrections. Without the cache the same work would have cost about $23,757.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 174 novels.
- **Helpers:** 109 helper runs beside the main session.
- **Tool calls:** 23,304, mostly Bash 15,018, Read 7,608, SendMessage 227, Write 116, Agent 60.
- **Time at work:** about 47 hours between 19 Dec and 25 Dec (gaps over 15 minutes left out).
- **Code now:** 36,832 lines, 241 source files in `src/`, 3.9 MB of source. Over 144 commits, 53,922 lines were added and 16,965 thrown away or rewritten.
- **Models:** claude-opus-5-6 (19.8 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
