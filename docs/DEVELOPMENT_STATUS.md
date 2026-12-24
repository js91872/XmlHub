# Development Status — ITL XML Studio

- **Branch**: `dev/itl-xml-studio` (never merged to `main` without approval)
- **Current version**: `v0.2.0-beta.1` (Phase 2 completed)
- **Verified Environment**: Linux x86_64, Node v22.23.4, npm 10.9.9, Chrome headless (`0` runtime exceptions), LibreOffice Writer, `pdfinfo`, `pdftotext`. Windows MSI/NSIS compiled on GitHub Actions (`windows-latest`).

## Phase 2 Completed & Verified
- Upgraded `jspdf` → `4.2.1` and `jspdf-autotable` → `5.0.9`: **`npm audit --omit=dev` now reports 0 vulnerabilities**.
- **Real Illustration Embedding** (`src/core/publishing/imageEmbed.ts`): PNG/JPEG direct embedding + SVG 300 DPI rasterization preserving aspect ratio, transparency, rotation & non-destructive callouts across **PDF, DOCX (`word/media/*`), HTML, Modular XML ZIP, and Self-Contained XML**.
- **Missing-Asset Protection**: Final publication throws/blocks when any referenced illustration is missing unless explicit draft override is enabled.
- **Compilation Report**: Chapters, sections, blocks, illustrations, tables, reused components, resolved/missing refs, missing assets, and excluded applicability items.
- **PDF Upgrades**: Real embedded images, Copyright & Foreword pages, Glossary appendix, PDF Outline bookmarks, backfilled actual TOC page numbers (verified via `pdfinfo` & `pdftotext`).
- **DOCX Import Wizard** (`src/core/import/docxImporter.ts`, `ImportDocxModal.tsx`): Real OOXML extraction (headings, paragraphs, list items, tables, `word/media/*` images) with round-trip test.
- **Workspace Merge** (`src/core/backup/workspaceMerge.ts`): Preserves UUID identity and remaps colliding human-readable codes.
- **UI/UX Upgrades**: Draggable left/right panel splitters (persisted), collapsible **Component Palette** (drag-drop & click), between-block `+ Insert here`, figure resize/align controls, Excel/TSV table paste conversion, right-click contextual menu.
- **Optional Local LanguageTool Adapter** (`src/core/quality/languageToolAdapter.ts`): Disabled by default; blocks non-localhost endpoints.
- **Tauri 2 Native SQLite Backend** (`src-tauri/src/db.rs`): Normalized tables, FTS5 search index, transactional writes, `PRAGMA integrity_check`, neutral app icons (`src-tauri/icons/`), and Rust unit tests.
- **QA Artifacts**: 10 real Chrome screenshots in `qa/screenshots/` (`1366×768`, `1920×1080`, `2560×1440`), 10 exported book artifacts in `qa/exports/` + LibreOffice DOCX→PDF check in `qa/exports/libreoffice-docx-check/`, and measured 100/250/500/1000-page benchmarks in `docs/BENCHMARK_REPORT.md`.

## Remaining / Blocked Items
- ITL production DTD/XSD, stylesheet & authorized logo assets (awaiting company samples).
- Full XSD 1.0 native engine (`libxml2` / Xerces adapter) & PDF/A/X conformance.
- Clean-install runtime smoke test on a physical Windows 10/11 machine (Test 15).
- Real WebView2 / Windows SQLite large-book benchmark profiling.
