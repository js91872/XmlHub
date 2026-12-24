# Test Plan

Automated verification lives in `src/tests/acceptance.test.ts` and `src/tests/app.test.tsx` (executed via `npm test`).

- **Unit & Integration Tests**: ID uniqueness & sequence collision safety, lossless XML round-trip, XXE/SVG/path-traversal/Zip-Slip security, applicability conflict detection, 5-C Quality Inspector rules, circular reference blocking, translation outdated detection.
- **Multi-Format Publishing Tests**: Binary `%PDF-` header verification, OOXML DOCX `PK` ZIP signature, consolidated XML validity + provenance attributes, modular XML ZIP packaging, standalone HTML5 output with live search.
- **Backup & Restore Tests**: Round-trip `.itlworkspace` archive integrity & SHA-256 verification.
- **UI Smoke Test**: Splash screen attribution verification (`Jaspal Singh`, `25971`, `International Business`) and dismissal into workspace home screen.
- **Manual / CI Tests Pending Windows Environment**: Test 11 (500/1000-page benchmark profiling), Test 13 (offline desktop binary test), Test 15 (Windows MSI/NSIS clean install & uninstall).
