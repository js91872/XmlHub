# Development Status — ITL XML Studio

- **Branch**: `dev/itl-xml-studio` (never merged to `main` without approval)
- **Current version**: `v0.6.0-rc.1` (Phase 6 Enterprise Validation & Release Completion)
- **Baseline**: commit `fb85968` (`v0.5.0-rc.1`)

## Verified Windows x64 CI Builds (`windows-latest`, `tsc` + `npm test` + `cargo test` + MSI/NSIS)
| Run ID | Version | Status | Elapsed | Verified Artifacts & SHA-256 |
|---|---|---|---|---|
| `51618468807` | `0.1.0` | ✓ PASS | 8m32s | `ITL XML Studio_0.1.0_x64_en-US.msi` (5.2 MB), `ITL XML Studio_0.1.0_x64-setup.exe` (4.2 MB) |
| `51622263589` | `0.3.0-beta.2` (`b516610`) | ✓ PASS | 5m31s | `itl-xml-studio-windows-installers` (9.58 MB) |
| `51625637405` | `0.4.0-rc.1` (`9495d49`) | ✓ PASS | 7m15s | `ITL XML Studio_0.4.0_x64_en-US.msi` (6.3 MB) `d4dad7bccbf40a7f1b376c4a659dcb35faf8b4fbf195a44b8d5e79213aa0c9d4`<br>`ITL XML Studio_0.4.0_x64-setup.exe` (5.3 MB) `7c3234ee80900a9f3fa032352c542462ae43243167e5c7615c6f3354bb18c98b` |
| `516267*` | `0.5.0-rc.1` (`fb85968`) | ✓ PASS | 7m10s | `itl-xml-studio-windows-installers` (includes `xsd_validator.rs` Rust unit tests) |

*(Note: All pilot installers are **unsigned**. Pushing `v0.6.0-rc.1` triggers the next CI run.)*

## Phase 6 Completed & Verified
- Dual-tier native offline validator (`src-tauri/src/xsd_validator.rs`): Tier 1 pure-Rust `quick-xml` + Tier 2 hardened `libxml2`/`xmllint --noout --nonet` adapter for full W3C XSD 1.0, DTD & Relax NG when bundled/installed (`full_standards_available` reported transparently).
- CSV terminology import with duplicate detection (`TerminologyView.tsx`).
- New docs: `NATIVE_XML_VALIDATION.md`, `OFFLINE_LANGUAGE_TOOLS.md`, `SCHEMA_AUTHORING_GUIDE.md`, `ENTERPRISE_SECURITY_REVIEW.md`.
- Version bumped consistently to `0.6.0` / `v0.6.0-rc.1` across `package.json`, `Cargo.toml`, `tauri.conf.json`, `branding.ts`, and automated test.

## Explicitly Pending / External Blockers
- Physical Windows 10/11 pilot acceptance testing (`W-01`–`W-13` in `docs/WINDOWS_PILOT_ACCEPTANCE_CHECKLIST.md`).
- Bundling a signed, static Windows `xmllint.exe` (`libxml2`, MIT) binary into `src-tauri/resources/bin/` for zero-install full W3C XSD 1.0 / DTD / Relax NG inside the desktop binary.
- Digital code-signing certificate for Windows SmartScreen.
- Optional offline LanguageTool language pack (~250+ MB JRE dependency).
- Official ITL production XML, DTD/XSD schemas, stylesheet templates, and authorized brand logo assets.
