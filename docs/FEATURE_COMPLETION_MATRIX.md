# Feature Completion Matrix — ITL XML Studio (`v0.7.0-rc.1`)

Honest audit against the original 41-section Master Development Prompt and Phases 2–7 requirements.

Classifications used:
- **Implemented and verified** — built end-to-end and verified via automated tests, real exported files, or headless Chrome inspection.
- **Implemented but awaiting physical testing** — built and verified on Linux/CI; requires physical Windows 10/11 UAT.
- **Partially implemented** — working core subset; specific limitations explicitly noted.
- **Not implemented** — deferred beyond pilot scope.
- **Blocked by external dependency** — awaiting optional external runtime/certificate.
- **Blocked by authorized ITL production assets** — requires official ITL XML/DTD/logo/templates.

| # | Specification Area | Classification | Evidence / Notes |
|---|---|---|---|
| 1 | Software role & desktop target (Tauri 2 + React + TS + Rust) | Implemented but awaiting physical testing | Builds green on `windows-latest` CI (MSI + NSIS). Physical Windows PC install test pending (`UAT-01`/`UAT-02`). |
| 2 | Plug-and-play authoring workflow | Implemented and verified | Home → New Book → Palette → Edit → Images → Table → Preview → Publish without writing XML tags. |
| 3 | Branding, splash screen & attribution (no fabricated logo) | Implemented and verified | Exact credits (`Jaspal Singh`, `25971`, `International Business`), configurable in `src/core/branding.ts`. `authorizedLogoAssetPath: null`. |
| 4 | Official ITL logo & corporate assets | Blocked by authorized ITL production assets | No logo fabricated; awaiting authorized corporate artwork. |
| 5 | Technology stack (open-source, no paid APIs) | Implemented and verified | Tauri 2, React 18, Vite 5, ProseMirror, PDF.js, jsPDF 4.2.1, docx 8.5, JSZip, SQLite, quick-xml, bundled libxml2. |
| 6 | Modular architecture (domain/services/UI separation) | Implemented and verified | Loosely coupled modules under `src/core/{xml,id,compiler,publishing,quality,import,backup,services,editor}`. |
| 7 | Primary navigation & Home workspace | Implemented and verified | Compact/expanded nav, search, recent books, quick actions, light/dark themes, Ctrl+K command palette. |
| 8 | Three-panel resizable authoring workspace | Implemented and verified | Draggable splitters, collapsible hierarchy/palette & inspector, persistent layout preferences, tabbed books. |
| 9 | Compact 7-tab Ribbon toolbar | Implemented and verified | File, Home, Insert, Layout, Library, Review, Publish tabs. |
| 10 | General usability (shortcuts, undo/redo, autosave, recovery) | Implemented and verified | Keyboard shortcuts, ProseMirror/XML history, recovery draft, right-click context menu, status bar, zoom. |
| 11 | Visual WYSIWYM rich-text editing | Partially implemented | `<para>` uses full **ProseMirror** structured XML editor (`<b>`, `<i>`, `<u>`, `<sup>`, `<sub>`, `<term>`, `<xref>`, symbols, undo/redo, paste). Safety/list/procedure/table/figure blocks use structured form controls + text Find/Replace inside `VisualBlockEditor.tsx`. |
| 12 | Four synchronized editing modes | Implemented and verified | Visual Author, Structured Tree, XML Source, and Exact PDF.js Preview share the authoritative XML model. |
| 13 | Universal permanent UUID + human code (`ITL-XX-000000`) | Implemented and verified | Immutable UUID v4 + collision-safe allocator + separate placement IDs + workspace merge remapping. |
| 14 | Flexible content hierarchy & drag-and-drop | Implemented and verified | Chapters, sections, subsections, groups, blocks, procedures, tables, figures, safety boxes. Palette drag-drop + click + invalid-nesting rejection (`canInsertChild`). |
| 15 | CCMS Content Library & 5 reuse modes | Implemented and verified | Linked, revision-pinned, latest-approved, independent copy, template copy; tested across multi-book fixtures. |
| 16 | Where Used, circular-ref & deletion protection | Implemented and verified | Direct/indirect dependency tracking, cycle blocking, approved-revision branching (`r1` protected when `r2` edited). |
| 17 | Illustration Manager & real binary embedding | Implemented and verified | PNG/JPEG direct + SVG 300 DPI canvas rasterization embedded in PDF, DOCX (`word/media/*`), HTML, Modular ZIP & XML. Missing assets block final publish. |
| 18 | Non-destructive vector callouts / rotation / crop editor | Partially implemented | SVG callouts preserved; resize % & alignment supported. Interactive GUI callout drawing/crop editor deferred. |
| 19 | Table editor (rows/cols/merge/CSV/Excel paste) | Implemented and verified | Visual `+Row`/`−Row`/`+Col`/`Merge` (`colspan`), CSV file import, Excel/TSV paste-to-table, repeated headers in PDF/DOCX. |
| 20 | Complete-book compiler & CompilationReport | Implemented and verified | Recursive resolution, auto-numbering, TOC, cross-refs, applicability filtering, asset checksums & report metrics. |
| 21 | PDF publishing (`jsPDF 4.2.1` + `autotable 5.0.9`) | Implemented and verified | Verified 38-page synthetic manual (294.9 KB, 32 images, cover/copyright/foreword/TOC/glossary/bookmarks) and 103–1,003p benchmarks. |
| 22 | Exact offline PDF preview (`PDF.js`) | Implemented and verified | Bundled local `pdf.worker.min.mjs` (zero CDN), thumbnails, Scroll/Single/Facing, Zoom/Fit, Cancel, revision cache. WebView2 physical test pending (`UAT-15`). |
| 23 | Editable Microsoft Word (`.docx`) export | Implemented and verified | Verified via OOXML inspection (33 `word/media/*` images) & LibreOffice Writer conversion (39 A4 pages). MS Word check pending (`UAT-17`). |
| 24 | Microsoft Word (`.docx`) Import Wizard | Implemented and verified | Real OOXML parser (`jszip`), heading/paragraph/list/table/image extraction, mapping preview, import report. |
| 25 | Consolidated & Modular XML + Offline HTML5 export | Implemented and verified | Consolidated XML (38p manual & multilingual) passes strict `lxml`/`libxml2` XSD 1.0 validation. Fixed inline `<section>` export bug & duplicate `<title>` bug in Phase 7. |
| 26 | Native offline XML validation (`libxml2`/`xmllint` + `quick-xml`) | Implemented but awaiting physical testing | Dual-tier Rust engine (`src-tauri/src/xsd_validator.rs`) supporting XSD 1.0, DTD, Relax NG, strict `resource_dir` resolution, timeout, RAII cleanup & XXE/schema security guards. CI bundles signed MSYS2 `xmllint.exe` + DLLs into `resources/bin/` and executes automated tests; physical Windows check pending (`UAT-05`, `UAT-14`). |
| 27 | Frontend native validator integration & release gate | Implemented and verified | `src/core/xml/nativeValidator.ts` wired into `XmlSourceEditor.tsx` (click-to-line diagnostics) and `PublishingView.tsx` (Approved Release blocked on errors or missing bundled engine in desktop mode). |
| 28 | Schema Profile Manager (`.xsd`/`.dtd`/`.rng` import) | Implemented and verified | Imports local schema resources offline in `AdminView.tsx`. |
| 29 | Actual ITL production XML/DTD compatibility | Blocked by authorized ITL production assets | Provisional `ITL Core XML v0.1` only; awaiting real ITL XML/DTD samples. |
| 30 | Stylesheet Studio | Implemented and verified | Page size/orientation/margins/colors/fonts/headers/footers/TOC/glossary/cover settings reflected in exports. |
| 31 | Quality Inspector (ITL 5-C + terminology + units) | Implemented and verified | Rule-based 5-C scoring, duplicate words, prohibited terms, safety checks, CSV terminology import. |
| 32 | Offline Grammar Checking (LanguageTool) | Blocked by external dependency | Adapter implemented (localhost-only, disabled by default) + reproducible optional installer `scripts/setup-languagetool-offline.ps1` (LGPL-2.1, Java 17+ required). Not bundled in core installer. |
| 33 | Terminology Manager & CSV import | Implemented and verified | Preferred/prohibited terms, definitions, abbreviations, CSV import with duplicate detection. |
| 34 | Multilingual & RTL support (`en`, `de`, `fr`, `hi`, `pa`, `ar`) | Partially implemented | XML, HTML5, and DOCX preserve all 6 scripts + RTL verbatim. **PDF (`jsPDF` built-in `helvetica`)** renders EN/DE/FR accurately; HI/PA/AR require embedded Unicode TTF fonts + RTL shaping. |
| 35 | Review & Approval workflow | Implemented and verified | Draft → review → approved/released transitions, comments, revision history, safety-critical human approval flag. |
| 36 | Product Applicability filtering | Implemented and verified | Model/market/series filters with excluded count in `CompilationReport`. |
| 37 | Template Manager | Implemented and verified | Built-in operator/service/bulletin templates & reusable block templates. |
| 38 | Native SQLite persistence & FTS5 (`src-tauri/src/db.rs`) | Implemented but awaiting physical testing | Strict no-fallback `TauriSqliteRepositoryAdapter`, normalized tables, FTS5, migrations, FK cascade, rollback atomicity & disk reopen Rust unit tests. Physical reboot test pending (`UAT-13`). |
| 39 | Backup, Restore (`.itlworkspace`) & Collision-Safe Merge | Implemented and verified | SHA-256 verified backup/restore + UUID-preserving workspace merge. |
| 40 | Onboarding Tutorial & User Documentation | Implemented and verified | 12-step guided tutorial, User Guide, Admin Guide, Build Guide, Security Review, SBOM, Pilot Checklist. |
| 41 | Windows Code Signing & Multi-User Enterprise Server | Blocked by external dependency / Not implemented | Optional CI signing hook added (no embedded secrets); pilot installers remain **unsigned**. Multi-user PostgreSQL/API sync is future scope. |
