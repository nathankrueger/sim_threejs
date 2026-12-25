# How much went into this

As of 2026-12-25 02:35. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**5.81 billion tokens in all**: 22.6 million written, 121.1 million read for the first time, 5.67 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 3,229 | 10,363 | 13,592 |
| Tokens written | 5.0 million | 17.6 million | 22.6 million |
| …of which thinking | 2.0 million | 8.2 million | 10.2 million |
| New tokens read | 16.9 million | 104.2 million | 121.1 million |
| Tokens re-read from cache | 1.71 billion | 3.96 billion | 5.67 billion |

## What it would cost at API prices

**About $2,242** (main session $577, helpers $1,665). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.12 |
| Written to the cache (kept 5 minutes) | 104.2 million | $520.57 |
| Written to the cache (kept 1 hour) | 16.9 million | $135.56 |
| Re-read from the cache | 5.67 billion | $1,133.52 |
| Written by Claude (thinking included) | 22.6 million | $452.44 |
| **Total** | **5.81 billion** | **$2,242.21** |

That is $5.12 for each of the 438 corrections. Without the cache the same work would have cost about $23,607.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 174 novels.
- **Helpers:** 109 helper runs beside the main session.
- **Tool calls:** 23,264, mostly Bash 14,981, Read 7,605, SendMessage 227, Write 116, Agent 60.
- **Time at work:** about 46 hours between 19 Dec and 25 Dec (gaps over 15 minutes left out).
- **Code now:** 36,797 lines, 241 source files in `src/`, 3.9 MB of source. Over 139 commits, 53,865 lines were added and 16,943 thrown away or rewritten.
- **Models:** claude-opus-5-6 (19.8 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
