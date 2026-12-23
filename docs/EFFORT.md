# How much went into this

As of 2026-12-23 10:58. Counted by `scripts/effort.py` from the session records and git; run it again for fresh numbers.

**1.45 billion tokens in all**: 6.9 million written, 22.7 million read for the first time, 1.42 billion re-read from cache (each step looks at the whole conversation again, which is why that number is so large).

|  | main session | helpers | together |
|---|---:|---:|---:|
| Replies | 1,205 | 1,872 | 3,077 |
| Tokens written | 2.1 million | 4.8 million | 6.9 million |
| …of which thinking | 0.8 million | 2.4 million | 3.2 million |
| New tokens read | 6.1 million | 16.6 million | 22.7 million |
| Tokens re-read from cache | 599.6 million | 824.7 million | 1.42 billion |

- **Written text compared with a book:** a 300-page novel is about 130,000 tokens, so 53 novels.
- **Helpers:** 16 helper runs beside the main session.
- **Tool calls:** 4,553, mostly Bash 2,760, Read 1,488, SendMessage 116, Write 109, Agent 23.
- **Time at work:** about 11 hours between 19 Dec and 23 Dec (gaps over 15 minutes left out).
- **Code now:** 23,353 lines, 130 source files in `src/`, 2.2 MB of source. Over 30 commits, 29,685 lines were added and 6,236 thrown away or rewritten.
- **Models:** claude-opus-5-6 (4.0 million tokens written), claude-opus-5-5 (2.9 million tokens written).
- **The human side** (corrections, screenshots, videos): [CORRECTIONS.md](CORRECTIONS.md).
