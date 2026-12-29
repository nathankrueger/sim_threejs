# How much went into this

As of 2026-12-29 13:30. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**8.16 billion tokens in all**: 29.0 million written, 163.4 million read for the first time, 7.97 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 5,136 | 12,997 | 18,133 |
| Tokens written | 7.8 million | 21.2 million | 29.0 million |
| …of which thinking | 3.1 million | 9.8 million | 13.0 million |
| New tokens read | 31.1 million | 132.3 million | 163.4 million |
| Tokens re-read from cache | 2.74 billion | 5.24 billion | 7.97 billion |

## What it would cost at API prices

**About $3,084** (main session $952, helpers $2,132). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.16 |
| Written to the cache (kept 5 minutes) | 132.2 million | $660.86 |
| Written to the cache (kept 1 hour) | 31.2 million | $249.30 |
| Re-read from the cache | 7.97 billion | $1,594.12 |
| Written by Claude (thinking included) | 29.0 million | $579.37 |
| **Total** | **8.16 billion** | **$3,083.80** |

That is $5.64 for each of the 547 corrections. Without the cache the same work would have cost about $33,115.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 223 novels.
- **Helpers:** 124 helper runs beside the main session.
- **Tool calls:** 30,761, mostly Bash 20,036, Read 9,868, SendMessage 272, Write 122, Agent 75.
- **Time at work:** about 79 hours between 19 Dec and 29 Dec (gaps over 15 minutes left out).
- **Code now:** 40,864 lines, 313 source files in `src/`, 4.5 MB of source. Over 892 commits, 65,786 lines were added and 24,736 thrown away or rewritten.
- **Models:** claude-opus-5-6 (26.1 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
