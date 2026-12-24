# Enterprise Security Review (`v0.6.0-rc.1`)

| Threat Area | Mitigation | Verification |
|---|---|---|
| XXE / Entity Expansion / Billion Laughs | Blocked in TS (`security.ts`) & Rust (`security.rs`, `xsd_validator.rs`) before parsing | Automated tests PASS |
| External Schema / Network Fetches | `--nonet` enforced on `xmllint`; `http://`/`https://`/`file://` URIs blocked | Automated Rust & TS tests PASS |
| Path Traversal / Zip Slip / Zip Bomb | Relative-path check + archive entry/size caps on `.itlworkspace` & `.docx` imports | Automated tests PASS |
| Malicious SVG / XSS | Strips `<script>`, `<foreignObject>`, `<iframe>`, `on*`, `javascript:`, external `url(http...)` | Automated tests PASS |
| External Data Leakage | Zero telemetry, zero cloud APIs, LanguageTool restricted to localhost only | Automated test + CSP PASS |
| Tauri CSP & Least Privilege | `script-src 'self'; connect-src 'self'`; minimal `core:default` capabilities | Verified in `tauri.conf.json` |
| Runtime Dependencies | `npm audit --omit=dev` | **0 vulnerabilities** |
| Silent Data Loss on Native DB Error | `TauriSqliteRepositoryAdapter` fails loudly instead of falling back to `localStorage` | Automated test PASS |
| Code Signing | Pilot Windows `.msi`/`.exe` installers are currently **UNSIGNED** | Documented as pilot build |
