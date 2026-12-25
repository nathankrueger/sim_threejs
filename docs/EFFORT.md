# How much went into this

As of 2026-12-25 09:08. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**5.94 billion tokens in all**: 23.1 million written, 123.1 million read for the first time, 5.79 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 3,371 | 10,522 | 13,893 |
| Tokens written | 5.2 million | 17.8 million | 23.1 million |
| …of which thinking | 2.1 million | 8.3 million | 10.4 million |
| New tokens read | 17.6 million | 105.5 million | 123.1 million |
| Tokens re-read from cache | 1.79 billion | 4.00 billion | 5.79 billion |

## What it would cost at API prices

**About $2,288** (main session $603, helpers $1,685). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.12 |
| Written to the cache (kept 5 minutes) | 105.5 million | $527.18 |
| Written to the cache (kept 1 hour) | 17.6 million | $140.76 |
| Re-read from the cache | 5.79 billion | $1,158.71 |
| Written by Claude (thinking included) | 23.1 million | $460.90 |
| **Total** | **5.94 billion** | **$2,287.68** |

That is $5.13 for each of the 446 corrections. Without the cache the same work would have cost about $24,127.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 177 novels.
- **Helpers:** 111 helper runs beside the main session.
- **Tool calls:** 23,742, mostly Bash 15,300, Read 7,753, SendMessage 231, Write 116, Agent 62.
- **Time at work:** about 49 hours between 19 Dec and 25 Dec (gaps over 15 minutes left out).
- **Code now:** 37,027 lines, 242 source files in `src/`, 4.0 MB of source. Over 162 commits, 54,277 lines were added and 17,125 thrown away or rewritten.
- **Models:** claude-opus-5-6 (20.2 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
