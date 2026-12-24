# Development Status — ITL XML Studio

- **Branch**: `dev/itl-xml-studio` (never merged to `main` without approval)
- **Current version**: `v0.4.0-rc.1` (Phase 4 Pilot Release Candidate)
- **Version Consistency Verified** (automated test in `src/tests/phase4.test.ts`):
  - `package.json`: `0.4.0`
  - `src-tauri/Cargo.toml`: `0.4.0`
  - `src-tauri/tauri.conf.json`: `0.4.0`
  - `src/core/branding.ts`: `0.4.0-rc.1`
- **Verified Windows x64 CI Builds**:
  - Run `51618468807` (`v0.1.0`): ✓ `build-windows` (8m29s) — `ITL XML Studio_0.1.0_x64_en-US.msi` (5.2 MB) & `ITL XML Studio_0.1.0_x64-setup.exe` (4.2 MB)
  - Run `51622263589` (`b516610`, `v0.3.0-beta.2`): ✓ `build-windows` (5m27s) — artifact `itl-xml-studio-windows-installers` (9.58 MB)
  - Push of `v0.4.0-rc.1` triggers the next green Windows x64 installer run automatically.

## Phase 4 Completed & Verified
- **ProseMirror Structured Rich-Text XML Editor** (`src/core/editor/prosemirrorXml.ts`, `ProseMirrorParaEditor.tsx`): Natural cursor movement, continuous text selection, inline formatting (`<b>`, `<i>`, `<u>`, `<sup>`, `<sub>`, `<term>`, `<xref target="..."/>`), alignment, engineering symbols (`° ± × ≤ ≥ µ Nm →`), undo/redo (`Ctrl+Z`/`Ctrl+Y`), and Excel/TSV table paste — all losslessly mapped to schema-valid XML (NO uncontrolled HTML).
- **Bundled Offline PDF.js Exact Preview** (`src/components/preview/PdfJsViewer.tsx`, `BookPagePreview.tsx`): Uses `pdfjs-dist` with bundled local `pdf.worker.min.mjs` (zero CDN, WebView2-safe) with page thumbnails, Scroll/Single/Facing layouts, Zoom/Fit, page navigation, caching, cancel button, and Download PDF. Verified live in Chrome (`qa/screenshots/v040-pdfjs-exact-preview-1366x768.png`).
- **Publication Release Checklist** (`PublishingView.tsx`): 8-metric checklist (Chapters, Sections, Figures, Tables, Missing Assets, Missing Refs, Schema Errors, Warnings) distinguishing **Draft Export (Advisory)** from **Approved Release (Strict Checklist)**.
- **Schema Profile Import UI** (`AdminView.tsx`): Import authorized local `.xsd`/`.dtd`/`.rng` files and auto-extract namespaces & elements.
- **Strict XSD 1.0 Validation** (`scripts/validate-xsd.py`): `lxml 5.2.1` (`libxml2 2.9.14`) — **7/7 `[PASS]`** including exported `itl-bk-000001-en-consolidated.xml` and 4 negative rejection fixtures.
- **Large-Book Benchmarks**: Actual PDF rendering measured across **103 / 253 / 503 / 1,003 pages** (`docs/BENCHMARK_REPORT.md`).
- **Tests**: `tsc --noEmit` **0 errors**, **23/23 Vitest tests passed**, Vite production build succeeded cleanly, `npm audit --omit=dev` **0 vulnerabilities**.

## Explicitly Pending / Blocked
- Physical Windows 10/11 clean-install, reboot & update smoke testing of the `0.4.0` unsigned `.msi`/`.exe` installers (Test 15).
- Code signing certificate for Windows SmartScreen (installers are currently **unsigned** pilot builds).
- In-app native XSD 1.0 / DTD / Relax NG engine linking `libxml2` directly inside Rust Tauri (Python `lxml` validates during dev/CI; end-user runtime currently runs Rust `quick-xml` + TS schema-profile validator).
- Bundled offline LanguageTool server runtime (localhost-only HTTP adapter is implemented and disabled by default).
- Official ITL production XML, DTD/XSD, stylesheet templates, and authorized brand logo assets.
