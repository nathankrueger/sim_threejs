# How much went into this

As of 2026-12-24 20:15. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**5.27 billion tokens in all**: 21.2 million written, 114.6 million read for the first time, 5.14 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,880 | 9,706 | 12,586 |
| Tokens written | 4.5 million | 16.7 million | 21.2 million |
| …of which thinking | 1.8 million | 7.8 million | 9.6 million |
| New tokens read | 15.7 million | 98.9 million | 114.6 million |
| Tokens re-read from cache | 1.51 billion | 3.63 billion | 5.14 billion |

## What it would cost at API prices

**About $2,071** (main session $518, helpers $1,553). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.11 |
| Written to the cache (kept 5 minutes) | 98.8 million | $493.96 |
| Written to the cache (kept 1 hour) | 15.7 million | $125.74 |
| Re-read from the cache | 5.14 billion | $1,027.06 |
| Written by Claude (thinking included) | 21.2 million | $424.38 |
| **Total** | **5.27 billion** | **$2,071.24** |

That is $4.83 for each of the 429 corrections. Without the cache the same work would have cost about $21,424.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 163 novels.
- **Helpers:** 104 helper runs beside the main session.
- **Tool calls:** 21,685, mostly Bash 13,843, Read 7,191, SendMessage 219, Write 116, Agent 55.
- **Time at work:** about 40 hours between 19 Dec and 25 Dec (gaps over 15 minutes left out).
- **Code now:** 35,670 lines, 229 source files in `src/`, 3.7 MB of source. Over 45 commits, 51,724 lines were added and 15,879 thrown away or rewritten.
- **Models:** claude-opus-5-6 (18.4 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
