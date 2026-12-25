# How much went into this

As of 2026-12-25 13:00. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**6.04 billion tokens in all**: 23.3 million written, 126.6 million read for the first time, 5.89 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 3,440 | 10,620 | 14,060 |
| Tokens written | 5.3 million | 18.0 million | 23.3 million |
| …of which thinking | 2.1 million | 8.4 million | 10.5 million |
| New tokens read | 18.4 million | 108.2 million | 126.6 million |
| Tokens re-read from cache | 1.83 billion | 4.05 billion | 5.89 billion |

## What it would cost at API prices

**About $2,331** (main session $620, helpers $1,711). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.12 |
| Written to the cache (kept 5 minutes) | 108.2 million | $540.60 |
| Written to the cache (kept 1 hour) | 18.4 million | $147.53 |
| Re-read from the cache | 5.89 billion | $1,177.39 |
| Written by Claude (thinking included) | 23.3 million | $465.87 |
| **Total** | **6.04 billion** | **$2,331.50** |

That is $5.23 for each of the 446 corrections. Without the cache the same work would have cost about $24,520.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 179 novels.
- **Helpers:** 111 helper runs beside the main session.
- **Tool calls:** 23,985, mostly Bash 15,484, Read 7,800, SendMessage 239, Write 116, Agent 62.
- **Time at work:** about 51 hours between 19 Dec and 25 Dec (gaps over 15 minutes left out).
- **Code now:** 37,164 lines, 243 source files in `src/`, 4.0 MB of source. Over 181 commits, 54,507 lines were added and 17,218 thrown away or rewritten.
- **Models:** claude-opus-5-6 (20.4 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
