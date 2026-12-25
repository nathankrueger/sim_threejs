# How much went into this

As of 2026-12-25 16:01. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**6.14 billion tokens in all**: 23.6 million written, 128.6 million read for the first time, 5.99 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 3,523 | 10,740 | 14,263 |
| Tokens written | 5.4 million | 18.2 million | 23.6 million |
| …of which thinking | 2.1 million | 8.5 million | 10.7 million |
| New tokens read | 18.7 million | 109.9 million | 128.6 million |
| Tokens re-read from cache | 1.90 billion | 4.09 billion | 5.99 billion |

## What it would cost at API prices

**About $2,370** (main session $637, helpers $1,732). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.12 |
| Written to the cache (kept 5 minutes) | 109.8 million | $548.97 |
| Written to the cache (kept 1 hour) | 18.8 million | $150.01 |
| Re-read from the cache | 5.99 billion | $1,198.13 |
| Written by Claude (thinking included) | 23.6 million | $472.30 |
| **Total** | **6.14 billion** | **$2,369.53** |

That is $5.30 for each of the 447 corrections. Without the cache the same work would have cost about $24,949.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 182 novels.
- **Helpers:** 112 helper runs beside the main session.
- **Tool calls:** 24,289, mostly Bash 15,686, Read 7,897, SendMessage 241, Write 116, Agent 63.
- **Time at work:** about 53 hours between 19 Dec and 25 Dec (gaps over 15 minutes left out).
- **Code now:** 37,395 lines, 244 source files in `src/`, 4.0 MB of source. Over 191 commits, 54,844 lines were added and 17,324 thrown away or rewritten.
- **Models:** claude-opus-5-6 (20.8 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
