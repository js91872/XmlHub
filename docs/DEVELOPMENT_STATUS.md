# Development Status — ITL XML Studio

- **Branch**: `dev/itl-xml-studio` (never merged to `main` without approval)
- **Current version**: `v0.3.0-beta.2` (Phase 3 Pilot Release Candidate)
- **Verified Windows x64 Build**: GitHub Actions run **`51618468807`** (`build-windows` ✓ **8m29s**):
  - `ITL XML Studio_0.1.0_x64_en-US.msi` (5.2 MB)
  - `ITL XML Studio_0.1.0_x64-setup.exe` (4.2 MB)
  - Artifact: `itl-xml-studio-windows-installers` (9.56 MB total)
  - (v0.3.0 CI run triggers automatically upon pushing this commit.)

## Phase 3 Completed & Verified
- **Windows Installers Verified**: Downloaded & inspected actual compiled `.msi` and NSIS `-setup.exe` installers from GitHub Actions.
- **Strict Native SQLite Persistence**: Removed silent `localStorage` fallback inside `TauriSqliteRepositoryAdapter` so desktop database failures fail loudly; added `db_get_info` IPC command and duplicate-code UNIQUE constraint Rust unit test.
- **Exact PDF Preview** (`BookPagePreview.tsx`): Defaults to **Exact PDF (Live Engine)** rendering the real generated PDF blob inside an offline viewer with revision+stylesheet cache, cancel button, progress state, chapter-vs-complete-book scope toggle, and Fast Draft View toggle.
- **Authoring & Table Editor Upgrades** (`VisualBlockEditor.tsx`): Added inline symbol bar (`° ± × ÷ ≤ ≥ µ Ω Nm →`), table row deletion (`− Row`), `colspan` cell merge (`Merge`), and **CSV file import**.
- **Genuine XSD 1.0 Validation** (`scripts/validate-xsd.py`): Validated `schemas/itl-core-v0.1.xsd`, 4 negative rejection fixtures, AND the actual exported `itl-bk-000001-en-consolidated.xml` with **strict 0-error `lxml 5.2.1` (`libxml2 2.9.14`) compliance**.
- **Real Large-Book Publishing Benchmarks** (`docs/BENCHMARK_REPORT.md`): Measured **103 / 253 / 503 / 1,003 actual rendered PDF pages** (`1,003 pages`: 265 ms compile, 702 ms XML, 4,715 ms PDF / 5.43 MB, +67.5 MB heap) and DOCX generation up to 253 pages (`296 ms`).
- **Interactive Guided Onboarding Tutorial** (`OnboardingModal.tsx`): 12-step guided walkthrough launchable from **Help & About** with Skip Tutorial option.

## Pending / Remaining
- Physical Windows 10/11 clean-install & reboot smoke test of the `.msi` / `-setup.exe` installer (Test 15).
- Bundled offline LanguageTool runtime (only localhost-only HTTP adapter is currently shipped).
- ITL production DTD/XSD, stylesheet templates, and authorized corporate logo assets (awaiting company samples).
- Full ProseMirror/Tiptap rich-text inline formatting engine upgrade & DTD/Relax NG native validation adapters.
