# How much went into this

As of 2026-12-24 22:57. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**5.71 billion tokens in all**: 22.4 million written, 120.7 million read for the first time, 5.57 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 3,065 | 10,363 | 13,428 |
| Tokens written | 4.8 million | 17.6 million | 22.4 million |
| …of which thinking | 1.9 million | 8.2 million | 10.2 million |
| New tokens read | 16.5 million | 104.2 million | 120.7 million |
| Tokens re-read from cache | 1.61 billion | 3.96 billion | 5.57 billion |

## What it would cost at API prices

**About $2,215** (main session $550, helpers $1,665). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.12 |
| Written to the cache (kept 5 minutes) | 104.2 million | $520.57 |
| Written to the cache (kept 1 hour) | 16.5 million | $132.03 |
| Re-read from the cache | 5.57 billion | $1,113.84 |
| Written by Claude (thinking included) | 22.4 million | $448.70 |
| **Total** | **5.71 billion** | **$2,215.26** |

That is $5.06 for each of the 438 corrections. Without the cache the same work would have cost about $23,208.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 173 novels.
- **Helpers:** 109 helper runs beside the main session.
- **Tool calls:** 23,093, mostly Bash 14,825, Read 7,591, SendMessage 227, Write 116, Agent 60.
- **Time at work:** about 42 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 36,505 lines, 238 source files in `src/`, 3.9 MB of source. Over 116 commits, 53,536 lines were added and 16,844 thrown away or rewritten.
- **Models:** claude-opus-5-6 (19.6 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
