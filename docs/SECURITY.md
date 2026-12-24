# Security Architecture

- **Offline-First & Zero Telemetry**: No unauthorized outbound network calls, no hidden analytics, no embedded secrets, no mandatory cloud account.
- **Tauri CSP & Least Privilege**: Strict Content Security Policy in `src-tauri/tauri.conf.json` (`script-src 'self'; connect-src 'self'`) and minimal `core:default` capabilities.
- **XXE & Entity Bomb Protection**: Enforced in both TypeScript (`src/core/security/security.ts`) and Rust (`src-tauri/src/security.rs`). Rejects `<!ENTITY>`, external DTDs, internal DTD subsets, XInclude, and unsafe XSLT directives.
- **SVG & HTML Sanitization**: Strips `<script>`, `<foreignObject>`, `<iframe>`, `on*` event handlers, `javascript:` URIs, and external `url(http...)` references on import.
- **Path Traversal & Zip Slip Protection**: Blocks `..`, leading `/`, Windows drive letters, null bytes, and enforces archive entry count & uncompressed size limits before extracting `.itlworkspace` backups.
- **Integrity Verification**: Backup restores verify SHA-256 checksums for `workspace.json` before replacing active workspace data.
- **Standalone Workflow Caveat**: Local workflow approval records are audit-logged for single-user desktop authoring and must NOT be treated as cryptographically authenticated multi-user enterprise approval.
