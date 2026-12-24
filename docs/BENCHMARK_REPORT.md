# Performance Benchmark Report (Measured — Phase 3)

Environment: Linux x86_64, Node v22.23.4 (Vitest runner — real compilation, XML, PDF & DOCX generation).

| Synthetic Target | Compile Time | XML Time | PDF Time (Actual Pages, Size) | DOCX Time (Size) | Heap Delta |
|---|---|---|---|---|---|
| 100 target (50 ch) | 133 ms | 105 ms | 1118 ms (103 actual p, 556 KB) | 560 ms (15 KB) | -4.0 MB |
| 250 target (125 ch) | 163 ms | 325 ms | 1752 ms (253 actual p, 1367 KB) | 256 ms (22 KB) | 55.9 MB |
| 500 target (250 ch) | 155 ms | 386 ms | 3332 ms (503 actual p, 2720 KB) | skipped (>250p) | -10.8 MB |
| 1000 target (500 ch) | 323 ms | 789 ms | 4415 ms (1003 actual p, 5428 KB) | skipped (>250p) | 215.5 MB |

Note: Measured in Node.js without GPU/WebView2. Real browser canvas rendering & Tauri native SQLite disk benchmarks should be re-run on target Windows hardware (8–16 GB RAM, SSD).
