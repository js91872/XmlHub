# Development Status — ITL XML Studio

- **Branch**: `dev/itl-xml-studio` (never merged to `main` without approval)
- **Current version**: `v0.7.0-rc.1` (Phase 7 Release Stabilization & UAT Readiness)
- **Release build commit**: `b3b328e` (GitHub Actions run `51707710253`)

## Verified Windows x64 CI Builds (`windows-latest`)
| Run ID | Version / Commit | Status | Elapsed | Verified Artifacts & SHA-256 |
|---|---|---|---|---|
| `51618468807` | `0.1.0` | ✓ PASS | 8m32s | `ITL XML Studio_0.1.0_x64_en-US.msi` (5.2 MB), `ITL XML Studio_0.1.0_x64-setup.exe` (4.2 MB) |
| `51622263589` | `0.3.0-beta.2` (`b516610`) | ✓ PASS | 5m31s | `itl-xml-studio-windows-installers` (9.58 MB) |
| `51625637405` | `0.4.0-rc.1` (`9495d49`) | ✓ PASS | 7m15s | `ITL XML Studio_0.4.0_x64_en-US.msi` (6.3 MB) `d4dad7bccbf40a7f1b376c4a659dcb35faf8b4fbf195a44b8d5e79213aa0c9d4`<br>`ITL XML Studio_0.4.0_x64-setup.exe` (5.3 MB) `7c3234ee80900a9f3fa032352c542462ae43243167e5c7615c6f3354bb18c98b` |
| `51626724991` | `0.5.0-rc.1` (`fb85968`) | ✓ PASS | 7m10s | `ITL XML Studio_0.5.0_x64_en-US.msi` (6.3 MB) `0b2660d76ed802235b7b54b69a916d8c295bd07c431c217fce19171b9a248dff`<br>`ITL XML Studio_0.5.0_x64-setup.exe` (5.3 MB) `1c1cb7d53082558bf1a3deee9980f1d052f369a12efc1ac76799a57c06e99d10` |
| `51628542068` | `0.6.0-rc.1` (`d45df63`) | ✗ FAIL | 3m54s | Fixed in Phase 7 (`MINI_XSD` used implicit `xs:anyType`, so runner `xmllint` accepted `level="EXTREME"`). |
| **`51707710253`** | **`0.7.0-rc.1` (`b3b328e`)** | **✓ PASS** | **9m39s** | **`ITL XML Studio_0.7.0_x64_en-US.msi` (7.8 MB)** `3ba41c99de9a11d39671fb1b6d695c5793e212d0ac1b0f9020bc695caa2ddf2b`<br>**`ITL XML Studio_0.7.0_x64-setup.exe` (6.5 MB)** `3666fa8a759c5dd4031decd2d0a304cbb7e0ca9acce2c3c5c51a71818157a84a`<br>*(Bundled `libxml2 2.15.4` `xmllint.exe` + `libxml2-16.dll`, `libiconv-2.dll`, `zlib1.dll`; 8/8 Rust tests passed; isolated XSD 1.0 check exit 0.)* |

*(All pilot installers are **unsigned**.)*

## Phase 7 Stabilization Summary (Feature Freeze Reached)
- Bundled official signed MSYS2 `libxml2 2.15.4` (`xmllint.exe` + 3 DLLs + MIT license + `SHA256SUMS.txt` + `itl-core-v0.1.xsd`) inside Tauri `resources/`.
- Hardened `src-tauri/src/xsd_validator.rs` (strict `resource_dir`, XSD/DTD/Relax NG/well-formed, 15s timeout, `CREATE_NO_WINDOW`, RAII temp cleanup, disabled system catalogs, XML + schema security guards, 8/8 Rust tests green).
- Wired `src/core/xml/nativeValidator.ts` into `XmlSourceEditor.tsx` (**Strict Validate**, click-to-line) and `PublishingView.tsx` (**Approved Release** blocked on error or missing bundled engine in desktop mode).
- Fixed release-blocking inline `<section>` export bug (HTML/DOCX/PDF) and duplicate `<title>` regex bug in consolidated XML.
- Verified 38-page synthetic Operator's Manual across PDF (38p, 294.9 KB, 32 images), DOCX (33 media entries, 39p LibreOffice PDF), Consolidated XML (strict XSD 1.0 valid), Modular ZIP (31 entries), and HTML5.
- Verified 6-language i18n exports (`en`/`de`/`fr`/`hi`/`pa`/`ar`): XML/HTML/DOCX preserve all 6 scripts; PDF (`jsPDF` `helvetica`) honestly documented as EN/DE/FR only pending Unicode TTF fonts/RTL shaping.
- Added `scripts/setup-languagetool-offline.ps1`, optional secret-gated CI code-signing hook, and local pilot bundle `ITL_XML_Studio_v0.7.0_Pilot/`.

## Stop Condition — Pending Physical Acceptance Testing
Feature expansion is **stopped**. Next stage is controlled physical Windows 10/11 user acceptance testing (`UAT-01`–`UAT-22` in `docs/WINDOWS_PILOT_ACCEPTANCE_CHECKLIST.md`) by Jaspal Singh and selected technical authors, plus official ITL production XML/DTD/logo assets and code-signing certificate approval.
