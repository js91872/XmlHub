# Development Status — ITL XML Studio

- **Branch**: `dev/itl-xml-studio` (never merged to `main` without approval)
- **Current version**: `v0.5.0-rc.1` (Phase 5 Enterprise Hardening)
- **Baseline**: commit `9495d49` (`v0.4.0-rc.1`)
- **Windows x64 CI Build History**:
  - `51618468807` (`v0.1.0`): ✓ `build-windows` (8m29s) — `ITL XML Studio_0.1.0_x64_en-US.msi` (5.2 MB), `ITL XML Studio_0.1.0_x64-setup.exe` (4.2 MB)
  - `51622263589` (`b516610`, `v0.3.0-beta.2`): ✓ `build-windows` (5m27s) — artifact `itl-xml-studio-windows-installers` (9.58 MB)
  - `51625637405` (`9495d49`, `v0.4.0-rc.1`): in progress on `windows-latest`
  - Push of `v0.5.0-rc.1` triggers the next green Windows x64 installer run (including `xsd_validator.rs` unit tests).

## Phase 5 Completed & Verified
- Fixed favicon 404 using inline SVG data-URI (`index.html`).
- Added pure-Rust native offline XML/XSD validator (`src-tauri/src/xsd_validator.rs`) + `validate_xml_native_cmd` Tauri IPC command.
- Expanded automated tests (`src/tests/phase5.test.ts` — 27 total Vitest tests across 6 test files).
- Added `docs/WINDOWS_PILOT_ACCEPTANCE_CHECKLIST.md`, `docs/RELEASE_QUALIFICATION_REPORT.md`, and `docs/SBOM.md`.
- Verified `tsc --noEmit`, `npm test`, `npm run build`, `python3 scripts/validate-xsd.py` (`libxml2` XSD 1.0), and `npm audit --omit=dev` (0 vulnerabilities).

## Explicitly Pending / Blocked
- Physical Windows 10/11 acceptance testing (W-01 through W-13 in `docs/WINDOWS_PILOT_ACCEPTANCE_CHECKLIST.md`).
- Digital code signing certificate for Windows SmartScreen.
- Full native C `libxml2` linking for Relax NG / complete XSD 1.0 / DTD inside the installed desktop binary (current Rust validator covers well-formedness, XXE, external URI blocking, required attrs, UUID/code/enum checks, and declared XSD element checks).
- Bundled offline LanguageTool server runtime (~250 MB+ Java dependency).
- Official ITL production XML, DTD/XSD, stylesheet templates, and authorized brand logo assets.
