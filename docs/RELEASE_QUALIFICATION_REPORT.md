# Release Qualification Report — ITL XML Studio (`v0.5.0-rc.1`)

## Summary Classification (Honest Status)

### 1. Implemented & Automated-Verified (Linux / CI)
- **ProseMirror Structured Rich-Text XML Editor**: Verified lossless round-trip of `<b>`, `<i>`, `<u>`, `<sup>`, `<sub>`, `<term>`, `<xref>`, symbols, and Unicode (`de`, `fr`, `hi`, `pa`, `ar`).
- **Offline Bundled PDF.js Exact Preview**: Local `pdf.worker.min.mjs` bundled in `dist/` (zero CDN); visually verified in headless Chrome (`qa/screenshots/v040-pdfjs-exact-preview-1366x768.png`).
- **Real Illustration Embedding & Missing-Asset Blocking**: PNG/JPEG/SVG (300 DPI canvas raster in browser) embedded in PDF, DOCX (`word/media/*`), HTML, Modular ZIP, and self-contained XML. Verified with `pdfinfo`, `pdftotext`, and LibreOffice Writer conversion.
- **Strict XSD 1.0 Validation (Dev/CI)**: `scripts/validate-xsd.py` (`lxml 5.2.1` / `libxml2 2.9.14`) — **7/7 `[PASS]`** including strict validation of exported `itl-bk-000001-en-consolidated.xml` and 4 negative rejection tests.
- **Native Rust Schema Validator (`src-tauri/src/xsd_validator.rs`)**: Pure-Rust `quick-xml` validator with line/column diagnostics, XXE guard, external URI blocking, required attribute/UUID/code/safety enum checks, and Rust unit tests (runs cleanly in CI with zero Python/Node dependency).
- **Content Reuse, Revision Pinning, Cycle Blocking & `.itlworkspace` Backup**: Verified via automated Vitest suite.
- **DOCX Import Wizard & Collision-Safe Workspace Merge**: Verified via round-trip automated tests.
- **Publication Release Checklist**: 8-metric gate separating Draft Export from Approved Release.
- **Security**: `npm audit --omit=dev` = **0 runtime vulnerabilities**. Inline SVG data-URI favicon fixes the previous 404 console log.
- **Large-Book Benchmarks**: Real measured PDF & DOCX rendering across 103, 253, 503, and 1,003 actual PDF pages (`docs/BENCHMARK_REPORT.md`).

### 2. Implemented — Automated CI Pending / In-Progress
- `v0.4.0` Windows x64 MSI & NSIS build (`51625637405`) and subsequent `v0.5.0-rc.1` CI build compile and run `cargo test` on `windows-latest`.
- Earlier verified green Windows builds: `51618468807` (`v0.1.0`, 8m29s) and `51622263589` (`b516610`, `v0.3.0-beta.2`, 5m27s).

### 3. Pending Physical Windows Acceptance Testing (Cannot Be Automated in Linux)
- Clean-install & reboot smoke test of unsigned `.msi`/`.exe` installers on ITL Windows 10/11 PCs (`docs/WINDOWS_PILOT_ACCEPTANCE_CHECKLIST.md` W-01 through W-13).
- Real WebView2 GPU paint & native SQLite disk durability / interrupted-write tests on Windows hardware.
- Digital code signing certificate (current pilot builds are **unsigned**).

### 4. Blocked by Missing Official ITL Assets / Decisions
- Representative ITL production XML, DTD/XSD schemas, stylesheets, and published PDF samples.
- Authorized official Solis / Sonalika / ITL logo assets.
- Decision on bundling a local Java/LanguageTool offline runtime (~250 MB+) vs separate IT-deployed grammar package.
