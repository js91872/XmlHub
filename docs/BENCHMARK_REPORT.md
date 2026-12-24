# Performance Benchmark Report (Measured)

Environment: Linux x86_64, Node v22.23.4 (Vitest runner — CPU/compilation measurements, not browser paint).

| Synthetic Target | Compile Time | Consolidated XML Time | XML Size | Heap Delta | Manifest Items |
|---|---|---|---|---|---|
| 100 pages (50 ch) | 103.9 ms | 86.1 ms | 388.8 KB | 3.1 MB | 50 |
| 250 pages (125 ch) | 78.4 ms | 204.8 ms | 970.6 KB | 36.4 MB | 125 |
| 500 pages (250 ch) | 176.1 ms | 309.0 ms | 1940.4 KB | 74.2 MB | 250 |
| 1000 pages (500 ch) | 247.9 ms | 672.5 ms | 3879.8 KB | 70.4 MB | 500 |

Note: Measured in Node.js without GPU/WebView2. Real browser canvas rendering & Tauri native SQLite benchmarks should be re-run on target Windows hardware (8–16 GB RAM, SSD).
