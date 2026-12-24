# How much went into this

As of 2026-12-24 15:40. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**4.98 billion tokens in all**: 20.4 million written, 108.6 million read for the first time, 4.85 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,641 | 9,334 | 11,975 |
| Tokens written | 4.2 million | 16.2 million | 20.4 million |
| …of which thinking | 1.7 million | 7.6 million | 9.3 million |
| New tokens read | 14.3 million | 94.3 million | 108.6 million |
| Tokens re-read from cache | 1.39 billion | 3.46 billion | 4.85 billion |

## What it would cost at API prices

**About $1,964** (main session $476, helpers $1,489). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.10 |
| Written to the cache (kept 5 minutes) | 94.2 million | $471.07 |
| Written to the cache (kept 1 hour) | 14.3 million | $114.73 |
| Re-read from the cache | 4.85 billion | $969.94 |
| Written by Claude (thinking included) | 20.4 million | $408.33 |
| **Total** | **4.98 billion** | **$1,964.16** |

That is $4.70 for each of the 418 corrections. Without the cache the same work would have cost about $20,241.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 157 novels.
- **Helpers:** 102 helper runs beside the main session.
- **Tool calls:** 20,734, mostly Bash 13,155, Read 6,946, SendMessage 214, Write 115, Agent 53.
- **Time at work:** about 35 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 34,931 lines, 221 source files in `src/`, 3.6 MB of source. Over 362 commits, 50,397 lines were added and 15,291 thrown away or rewritten.
- **Models:** claude-opus-5-6 (17.6 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
