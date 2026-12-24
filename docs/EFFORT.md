# How much went into this

As of 2026-12-24 11:35. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**4.17 billion tokens in all**: 17.9 million written, 81.3 million read for the first time, 4.07 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,453 | 7,735 | 10,188 |
| Tokens written | 4.0 million | 14.0 million | 17.9 million |
| …of which thinking | 1.6 million | 6.6 million | 8.2 million |
| New tokens read | 12.8 million | 68.4 million | 81.3 million |
| Tokens re-read from cache | 1.27 billion | 2.79 billion | 4.07 billion |

## What it would cost at API prices

**About $1,617** (main session $437, helpers $1,180). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.09 |
| Written to the cache (kept 5 minutes) | 68.4 million | $341.66 |
| Written to the cache (kept 1 hour) | 12.9 million | $102.94 |
| Re-read from the cache | 4.07 billion | $813.47 |
| Written by Claude (thinking included) | 17.9 million | $358.80 |
| **Total** | **4.17 billion** | **$1,616.97** |

That is $4.07 for each of the 397 corrections. Without the cache the same work would have cost about $16,953.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 138 novels.
- **Helpers:** 91 helper runs beside the main session.
- **Tool calls:** 17,775, mostly Bash 10,890, Read 6,330, SendMessage 180, Write 114, Agent 42.
- **Time at work:** about 31 hours between 19 Dec and 24 Dec (gaps over 15 minutes left out).
- **Code now:** 32,657 lines, 210 source files in `src/`, 3.4 MB of source. Over 234 commits, 46,084 lines were added and 13,306 thrown away or rewritten.
- **Models:** claude-opus-5-6 (15.1 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
