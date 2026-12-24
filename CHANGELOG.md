# Changelog

## 0.6.0-rc.1 — 2026-12-24 (Phase 6 Enterprise Validation & Qualification)

- Upgraded `src-tauri/src/xsd_validator.rs` to dual-tier native validation: Tier 1 `quick-xml` (always available, zero deps) + Tier 2 hardened `libxml2`/`xmllint --noout --nonet` adapter for full W3C XSD 1.0, DTD & Relax NG validation when bundled/installed (`full_standards_available` flag reported honestly).
- Added CSV terminology import with duplicate detection inside `TerminologyView.tsx`.
- Added `docs/NATIVE_XML_VALIDATION.md`, `docs/OFFLINE_LANGUAGE_TOOLS.md`, `docs/SCHEMA_AUTHORING_GUIDE.md`, and `docs/ENTERPRISE_SECURITY_REVIEW.md`.
- Bumped version consistently to `0.6.0` / `v0.6.0-rc.1` across `package.json`, `Cargo.toml`, `tauri.conf.json`, `branding.ts`, and automated test.

## 0.5.0-rc.1 — 2026-12-24 (Phase 5 Enterprise Hardening)

- Fixed `/favicon.ico` 404 log with an inline neutral SVG monogram favicon (`index.html`).
- Added pure-Rust native offline XML/XSD validator (`src-tauri/src/xsd_validator.rs`) powered by `quick-xml` with byte-to-`(line, col)` diagnostics, XXE/entity-bomb protection, external URI blocking, local catalog path validation, required attributes, UUID/human-code format checks, safety enum checks, and Rust unit tests (`validate_xml_native_cmd` IPC command in `lib.rs`).
- Bumped version consistently to `0.5.0` / `v0.5.0-rc.1` across `package.json`, `Cargo.toml`, `tauri.conf.json`, `branding.ts`, and version consistency test.
- Added expanded automated test suite (`src/tests/phase5.test.ts`): lossless XML round-trip fidelity (`ext:oem`, comments, PIs, `colspan`), multilingual Unicode (`de`/`fr`/`hi`/`pa`/`ar` RTL) & engineering symbols through ProseMirror, malformed/invalid XML rejection, and configurable branding guard.
- Added `docs/WINDOWS_PILOT_ACCEPTANCE_CHECKLIST.md`, `docs/RELEASE_QUALIFICATION_REPORT.md`, and `docs/SBOM.md`.

## 0.4.0-rc.1 — 2026-12-24 (Phase 4 Pilot Release Candidate)

- Verified GitHub Actions Windows build `51622263589` (`b516610`) passed in `5m27s` (`itl-xml-studio-windows-installers`, 9.58 MB).
- Bumped version consistently to `0.4.0` / `v0.4.0-rc.1` across `package.json`, `Cargo.toml`, `tauri.conf.json`, and `branding.ts` (enforced by automated test).
- Replaced plain paragraph `<textarea>` editing with genuine **ProseMirror** structured rich-text XML editor (`prosemirrorXml.ts`, `ProseMirrorParaEditor.tsx`) supporting `<b>`, `<i>`, `<u>`, `<sup>`, `<sub>`, `<term>`, `<xref>`, alignment, symbols, undo/redo, and Excel/TSV paste with lossless mixed-content XML round-trip.
- Integrated bundled offline **PDF.js** canvas viewer (`PdfJsViewer.tsx`, local `pdf.worker.min.mjs`) into Exact PDF Preview with page thumbnails, Scroll/Single/Facing views, zoom, navigation, caching, and cancel controls (zero reliance on browser PDF plugins; WebView2-safe).
- Added 8-metric **Publication Release Checklist** distinguishing Draft Export from Approved Release (`PublishingView.tsx`).
- Added local `.xsd`/`.dtd`/`.rng` file import into Schema Profile Manager (`AdminView.tsx`).
- Enabled `'FAST'` lossless PNG compression in `pdf.addImage(...)` to significantly reduce embedded PDF image sizes.
- Captured live Chrome verification screenshots (`qa/screenshots/v040-*.png`).

## 0.3.0-beta.2 — 2026-12-24 (Phase 3)

- Verified real Windows x64 Tauri 2 build (GitHub Actions run `51618468807`): `ITL XML Studio_0.1.0_x64_en-US.msi` (5.2 MB) and `ITL XML Studio_0.1.0_x64-setup.exe` (4.2 MB).
- Bumped Tauri/app version to `0.3.0` (`v0.3.0-beta.2`).
- Removed silent `localStorage` fallback from `TauriSqliteRepositoryAdapter`; added `db_get_info` IPC command and SQLite UNIQUE constraint Rust test.
- Added **Exact PDF Preview** rendering real generated PDF blobs with caching, cancel, progress, and chapter/book scope toggle (`BookPagePreview.tsx`).
- Added inline engineering symbols bar, table `− Row`, `Merge` (`colspan`), and CSV file import (`VisualBlockEditor.tsx`).
- Added genuine `lxml`/`libxml2` XSD 1.0 validation script (`scripts/validate-xsd.py`); aligned `ChapterType` and consolidated `<meta>` placement so exported consolidated XML passes strict XSD 1.0 validation with 0 errors.
- Added 12-step interactive Guided Tutorial (`OnboardingModal.tsx`) launched from Help & About.
- Extended benchmarks to measure **actual PDF (103–1,003 pages) & DOCX rendering** (`docs/BENCHMARK_REPORT.md`).

## 0.2.0-beta.1 — 2026-12-24 (Phase 2)

- Upgraded `jspdf` to `4.2.1` and `jspdf-autotable` to `5.0.9` (`npm audit --omit=dev`: 0 vulnerabilities).
- Implemented real illustration embedding (`src/core/publishing/imageEmbed.ts`) in PDF, DOCX (`word/media/*`), HTML, Modular XML ZIP, and self-contained consolidated XML, with missing-asset blocking & explicit draft override.
- Added full `CompilationReport`, Copyright/Foreword/Glossary pages, PDF outline bookmarks, and backfilled actual TOC page numbers in PDF exports.
- Implemented real OOXML Microsoft Word (`.docx`) Import Wizard (`src/core/import/docxImporter.ts`, `ImportDocxModal.tsx`).
- Implemented collision-safe workspace merge with UUID preservation & human-code remapping (`src/core/backup/workspaceMerge.ts`).
- Added optional localhost-only LanguageTool grammar adapter (`src/core/quality/languageToolAdapter.ts`).
- Upgraded Author Studio with draggable panel splitters, collapsible Component Palette (drag-drop & click), between-block `+ Insert here`, figure resize/align controls, Excel/TSV paste-to-table, and right-click context menu.
- Upgraded `src-tauri/src/db.rs` with normalized SQLite tables, FTS5 search, transactional writes, `PRAGMA integrity_check`, Rust unit tests, and neutral placeholder app icons (`src-tauri/icons/`).
- Updated `.github/workflows/windows-build.yml` to run `tsc`, `npm test`, `cargo test`, build MSI/NSIS, and upload installer artifacts.
- Captured live Chrome screenshots (`qa/screenshots/`), generated QA exports (`qa/exports/`), verified PDF (`pdfinfo`/`pdftotext`) and DOCX (`libreoffice`), and measured 100/250/500/1000-page benchmarks (`docs/BENCHMARK_REPORT.md`).

## 0.1.0-alpha.1 — 2026-12-24

Initial implementation on branch `dev/itl-xml-studio` (leaving `main` untouched):

- Implemented Phases 0–6 core architecture and real working standalone application.
- Added Splash Screen with configurable branding & required attribution credits.
- Implemented immutable UUID v4 + collision-safe `ITL-XX-000000` human code allocator.
- Implemented XXE-safe lossless XML AST parser, serializer, formatter, and provisional `ITL Core XML v0.1` XSD validator.
- Built 3-panel Authoring Workspace with `@dnd-kit` drag-and-drop reordering, Visual Author (WYSIWYM), Structured Tree, XML Source, and Page Preview modes.
- Built CCMS Content Library with 5 reuse modes, revision pinning, Where Used, circular reference blocking, and deletion protection.
- Built Stylesheet Studio and multi-format publishing engine (binary PDF, editable Word DOCX, Consolidated XML, Modular XML ZIP, offline HTML5).
- Built ITL 5-C Quality Inspector, Terminology Manager, Multilingual side-by-side editor with outdated tracking, Review workflow, Audit Trail, and SHA-256 verified `.itlworkspace` backup/restore.
- Added synthetic Demonstration Workspace (Solis 5015 E, Sonalika DI 750 III, Solis 9015 CRDi).
- Added Tauri 2 native Rust backend (`src-tauri/`) and Windows CI build workflow (`.github/workflows/windows-build.yml`).
- Added Vitest test suite covering mandatory acceptance scenarios.
