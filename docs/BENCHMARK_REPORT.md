# Performance Benchmark Report (Measured — Phase 3)

Environment: Linux x86_64, Node v22.23.4 (Vitest runner — real compilation, XML, PDF & DOCX generation).

| Synthetic Target | Compile Time | XML Time | PDF Time (Actual Pages, Size) | DOCX Time (Size) | Heap Delta |
|---|---|---|---|---|---|
| 100 target (50 ch) | 70 ms | 97 ms | 891 ms (103 actual p, 556 KB) | 225 ms (15 KB) | 5.0 MB |
| 250 target (125 ch) | 164 ms | 212 ms | 1440 ms (253 actual p, 1367 KB) | 296 ms (22 KB) | 41.1 MB |
| 500 target (250 ch) | 184 ms | 512 ms | 3227 ms (503 actual p, 2720 KB) | skipped (>250p) | 91.0 MB |
| 1000 target (500 ch) | 265 ms | 702 ms | 4715 ms (1003 actual p, 5428 KB) | skipped (>250p) | 67.5 MB |

Note: Measured in Node.js without GPU/WebView2. Real browser canvas rendering & Tauri native SQLite disk benchmarks should be re-run on target Windows hardware (8–16 GB RAM, SSD).
