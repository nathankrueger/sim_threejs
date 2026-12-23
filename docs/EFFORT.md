# How much went into this

As of 2026-12-23 11:12. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**1.49 billion tokens in all**: 7.1 million written, 23.4 million read for the first time, 1.46 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,236 | 1,944 | 3,180 |
| Tokens written | 2.1 million | 5.0 million | 7.1 million |
| …of which thinking | 0.9 million | 2.5 million | 3.4 million |
| New tokens read | 6.2 million | 17.2 million | 23.4 million |
| Tokens re-read from cache | 616.3 million | 839.9 million | 1.46 billion |

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 55 novels.
- **Helpers:** 17 helper runs beside the main session.
- **Tool calls:** 4,738, mostly Bash 2,870, Read 1,558, SendMessage 119, Write 109, Agent 24.
- **Time at work:** about 12 hours between 19 Dec and 23 Dec (gaps over 15 minutes left out).
- **Code now:** 23,562 lines, 135 source files in `src/`, 2.3 MB of source. Over 35 commits, 30,228 lines were added and 6,464 thrown away or rewritten.
- **Models:** claude-opus-5-6 (4.3 million tokens written), claude-opus-5-5 (2.9 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
