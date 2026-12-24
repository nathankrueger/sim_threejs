# How much went into this

As of 2026-12-24 11:26. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**4.13 billion tokens in all**: 17.9 million written, 81.1 million read for the first time, 4.03 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,443 | 7,683 | 10,126 |
| Tokens written | 4.0 million | 13.9 million | 17.9 million |
| …of which thinking | 1.6 million | 6.6 million | 8.2 million |
| New tokens read | 12.8 million | 68.3 million | 81.1 million |
| Tokens re-read from cache | 1.26 billion | 2.76 billion | 4.03 billion |

## What it would cost at API prices

**About $1,607** (main session $435, helpers $1,172). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.09 |
| Written to the cache (kept 5 minutes) | 68.2 million | $340.90 |
| Written to the cache (kept 1 hour) | 12.9 million | $102.80 |
| Re-read from the cache | 4.03 billion | $805.25 |
| Written by Claude (thinking included) | 17.9 million | $357.56 |
| **Total** | **4.13 billion** | **$1,606.60** |

That is $4.05 for each of the 397 corrections. Without the cache the same work would have cost about $16,787.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 138 novels.
- **Helpers:** 91 helper runs beside the main session.
- **Tool calls:** 17,677, mostly Bash 10,807, Read 6,319, SendMessage 176, Write 114, Agent 42.
- **Time at work:** about 31 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 32,149 lines, 203 source files in `src/`, 3.4 MB of source. Over 216 commits, 45,047 lines were added and 12,767 thrown away or rewritten.
- **Models:** claude-opus-5-6 (15.0 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
