# Build and Release Guide

## Web / Standalone Dev Build (Linux, macOS, Windows)

```bash
npm install
npm test
npm run build
npm run preview
```

## Windows Desktop Installer (Tauri 2 MSI & NSIS)

Prerequisites on a Windows 10/11 build machine:
- Node.js 22+
- Rust stable (`rustup`) with MSVC build tools
- WebView2 runtime

```bash
npm ci
npm run tauri:build
```

Outputs are generated under `src-tauri/target/release/bundle/msi/` and `src-tauri/target/release/bundle/nsis/`.

An automated GitHub Actions workflow is also configured at `.github/workflows/windows-build.yml` to build MSI and NSIS bundles on `windows-latest`.
