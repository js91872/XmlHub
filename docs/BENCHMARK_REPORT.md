# Performance Benchmark Report (Measured — Phase 3)

Environment: Linux x86_64, Node v22.23.4 (Vitest runner — real compilation, XML, PDF & DOCX generation).

| Synthetic Target | Compile Time | XML Time | PDF Time (Actual Pages, Size) | DOCX Time (Size) | Heap Delta |
|---|---|---|---|---|---|
| 100 target (50 ch) | 69 ms | 87 ms | 1168 ms (103 actual p, 556 KB) | 262 ms (15 KB) | -19.0 MB |
| 250 target (125 ch) | 103 ms | 366 ms | 2183 ms (253 actual p, 1367 KB) | 449 ms (22 KB) | 56.9 MB |
| 500 target (250 ch) | 300 ms | 464 ms | 2985 ms (503 actual p, 2720 KB) | skipped (>250p) | 91.4 MB |
| 1000 target (500 ch) | 406 ms | 1055 ms | 6164 ms (1003 actual p, 5428 KB) | skipped (>250p) | 76.8 MB |

Note: Measured in Node.js without GPU/WebView2. Real browser canvas rendering & Tauri native SQLite disk benchmarks should be re-run on target Windows hardware (8–16 GB RAM, SSD).
