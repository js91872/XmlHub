# Release Qualification Report — ITL XML Studio (`v0.7.0-rc.1`)

## Honest Classification Summary (Phase 7 Stabilization)

### 1. Implemented & Automated-Verified
- **Bug Fix — Inline `<section>` & Duplicate `<title>` Export**: Fixed a real release-blocking bug discovered during Phase 7 testing where HTML, DOCX, and PDF exporters skipped inline `<section>` elements inside `<chapter>` XML payloads, and fixed a leading-whitespace regex that caused duplicate `<title>` elements in consolidated XML.
- **38-Page Realistic Synthetic Operator's Manual**: Generated & inspected across all 5 formats (`qa/phase7-exports/`):
  - PDF: **38 actual A4 pages**, **294.9 KB** (302,004 bytes), **32 embedded images**, cover/copyright/foreword/TOC/glossary/bookmarks, rendered in **1.68 s**.
  - DOCX: **36.9 KB**, **33 `word/media/*` entries**, converted cleanly via **LibreOffice Writer** to **39 A4 PDF pages** (533 KB).
  - Consolidated XML: **92.7 KB**, **`XSD 1.0 STRICT VALID: True`** (`lxml 5.2.1` / `libxml2 2.9.14`).
  - Modular XML ZIP: **46.2 KB**, **31 entries** including real SVG assets and JSON manifests.
  - Offline HTML5: **231.1 KB**.
- **Multilingual Test Publication (`en`, `de`, `fr`, `hi`, `pa`, `ar`)**:
  - Consolidated XML (`XSD 1.0 STRICT VALID: True`), HTML5, and DOCX preserve **all 6 scripts verbatim** (`Feststellbremse`, `Sécurité`, `पार्किंग ब्रेक`, `ਪਾਰਕਿੰਗ ਬ੍ਰੇਕ`, `فرامل التوقف`).
  - PDF (`jsPDF` built-in `helvetica`) renders EN, DE, FR, and `± 2°` cleanly; HI, PA, and AR are garbled in PDF (honestly documented — embedded Unicode TTF fonts + RTL shaping needed for non-Latin PDF print).
- **Native Validator Frontend Integration & Release Gate**: `src/core/xml/nativeValidator.ts` wired into `XmlSourceEditor.tsx` (click-to-jump-to-line diagnostics + engine badge) and `PublishingView.tsx` (Approved Release blocked on errors or when `full_standards_available === false` in desktop mode).
- **Visual Editor & Invalid-Nesting Guards**: Added text-node **Find / Replace** inside `VisualBlockEditor.tsx` and `canInsertChild(...)` invalid-nesting rejection in both `VisualBlockEditor.tsx` and `AuthorWorkspace.tsx`.
- **Optional Offline LanguageTool Setup Script**: `scripts/setup-languagetool-offline.ps1` (pinned version, SHA-256 check, localhost-only `127.0.0.1:8081`, LGPL-2.1, separate from core installer).
- **Automated Test & Security Suite**: `tsc --noEmit` (0 errors), Vitest **7/7 files, 31/31 tests PASSED**, `vite build` succeeded, `scripts/validate-xsd.py` **7/7 `[PASS]`**, `npm audit --omit=dev` **0 vulnerabilities**.

### 2. Implemented — Awaiting Windows CI / Physical Testing
- **Bundled `libxml2`/`xmllint` Validation Engine** (`src-tauri/src/xsd_validator.rs` + `.github/workflows/windows-build.yml`):
  - Resolves strictly from Tauri `resource_dir`, supports `xsd` / `dtd` / `relaxng` / `well-formed`, enforces 15s execution timeout, `CREATE_NO_WINDOW`, RAII temp cleanup, disabled system catalogs, and XML + schema security checks (blocks XXE, `<!ENTITY>`, `xi:include`, external `schemaLocation`/`href`, and `..` path traversal).
  - Stages signed MSYS2 `mingw-w64-x86_64-libxml2` `xmllint.exe` + dependent DLLs + license + `SHA256SUMS.txt` + `itl-core-v0.1.xsd` into `src-tauri/resources/` and executes automated Rust integration tests + isolated `PATH` self-check on `windows-latest`.
- **Expanded Native SQLite Rust Tests** (`src-tauri/src/db.rs`): File-backed reopen persistence, migration idempotency, transaction rollback atomicity, FK cascade, UNIQUE code constraint, and workspace dir separation from `Program Files`.
- **Physical Windows Pilot UAT**: `UAT-01`–`UAT-22` in `docs/WINDOWS_PILOT_ACCEPTANCE_CHECKLIST.md` remain **Pending** until executed on ITL Windows 10/11 PCs.

### 3. Blocked by External Dependencies / Official ITL Assets
- Corporate Windows code-signing certificate (pilot builds are **unsigned**; CI hook ready via protected secrets).
- Representative ITL production XML, DTD/XSD schemas, stylesheets, and sample PDFs (`ITL Core XML v0.1` is provisional).
- Authorized official ITL / Solis / Sonalika brand logo assets (`authorizedLogoAssetPath: null`).
- Optional offline LanguageTool runtime + Java 17+ (~250+ MB separate install).
