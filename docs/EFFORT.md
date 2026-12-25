# How much went into this

As of 2026-12-24 17:35. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**5.10 billion tokens in all**: 20.8 million written, 112.6 million read for the first time, 4.97 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 2,728 | 9,457 | 12,185 |
| Tokens written | 4.3 million | 16.4 million | 20.8 million |
| …of which thinking | 1.7 million | 7.7 million | 9.4 million |
| New tokens read | 15.0 million | 97.6 million | 112.6 million |
| Tokens re-read from cache | 1.44 billion | 3.53 billion | 4.97 billion |

## What it would cost at API prices

**About $2,017** (main session $494, helpers $1,523). An estimate: the tokens above times the public price list, as if every reply had been bought through the API. It is not a bill.

| Tokens | How many | Cost |
|---|---:|---:|
| Read for the first time, not cached | 0.0 million | $0.11 |
| Written to the cache (kept 5 minutes) | 97.6 million | $487.59 |
| Written to the cache (kept 1 hour) | 15.0 million | $120.35 |
| Re-read from the cache | 4.97 billion | $993.51 |
| Written by Claude (thinking included) | 20.8 million | $415.16 |
| **Total** | **5.10 billion** | **$2,016.72** |

That is $4.72 for each of the 427 corrections. Without the cache the same work would have cost about $20,736.

## The rest

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 160 novels.
- **Helpers:** 103 helper runs beside the main session.
- **Tool calls:** 21,073, mostly Bash 13,392, Read 7,037, SendMessage 218, Write 116, Agent 54.
- **Time at work:** about 37 hours between 19 Dec and 25 Dec (gaps over 15 minutes left out).
- **Code now:** 35,192 lines, 221 source files in `src/`, 3.7 MB of source. Over 11 commits, 50,740 lines were added and 15,373 thrown away or rewritten.
- **Models:** claude-opus-5-6 (17.9 million tokens written), claude-opus-5-5 (2.9 million tokens written), claude-haiku-5-5 (0.0 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
