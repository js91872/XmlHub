# Build, Download & Install Guide (Windows Pilot Release)

## Download Pre-Built Windows Installers (from GitHub Actions)

1. Open the GitHub Actions tab for `https://github.com/js91872/XmlHub/actions`.
2. Select the latest green **Build Windows Desktop Installer (Tauri 2)** workflow run on branch `dev/itl-xml-studio` (verified run: `51618468807`).
3. Download the artifact **`itl-xml-studio-windows-installers`** (requires GitHub sign-in).
4. Extract the zip — it contains:
   - **`ITL XML Studio_<version>_x64-setup.exe`** (NSIS user setup — recommended for pilot authors)
   - **`ITL XML Studio_<version>_x64_en-US.msi`** (MSI enterprise installer for IT deployment)
5. No Node.js, Python, or Rust installation is required on the end user's Windows 10/11 PC (uses built-in Microsoft Edge WebView2 runtime).

## Build Locally from Source

### Standalone Web Dev / Preview
```bash
npm ci
npm test
npm run build
npm run preview
```

### Strict XSD 1.0 Validation Check (`lxml` / `libxml2`)
```bash
python3 scripts/validate-xsd.py
```

### Native Windows Tauri 2 MSI & NSIS Build
Prerequisites: Node.js 22+, Rust stable (`rustup`), MSVC C++ Build Tools, WebView2.
```bash
npm ci
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri:build
```
Outputs appear under `src-tauri/target/release/bundle/msi/` and `src-tauri/target/release/bundle/nsis/`.
