# Build, Download & Install Guide (`v0.7.0-rc.1` Windows Pilot)

## Download Latest Windows Installers (GitHub Actions)

1. Open **https://github.com/js91872/XmlHub/actions** (branch `dev/itl-xml-studio`).
2. Select the latest green **Build Windows Desktop Installer (Tauri 2)** workflow run for `v0.7.0-rc.1` (see `docs/DEVELOPMENT_STATUS.md` for exact run ID and SHA-256 checksums).
3. Download artifact **`itl-xml-studio-windows-installers`** (GitHub sign-in required).
4. Extract the ZIP — it contains:
   - **`ITL XML Studio_0.7.0_x64-setup.exe`** — NSIS per-user setup (recommended for pilot authors)
   - **`ITL XML Studio_0.7.0_x64_en-US.msi`** — Windows Installer MSI (for IT deployment)
   - **`SHA256SUMS.txt`** — verify checksums before installation:
     ```powershell
     Get-FileHash ".\ITL XML Studio_0.7.0_x64-setup.exe" -Algorithm SHA256
     ```
5. **Prerequisites on end-user Windows 10/11 PC**:
   - **No** Node.js, Python, Rust, or separate `xmllint` installation is required (`libxml2`/`xmllint.exe` and its runtime DLLs are bundled under `resources/bin/`).
   - Built-in **Microsoft Edge WebView2 Runtime** (pre-installed on Windows 11 and updated Windows 10; offline Evergreen bootstrapper available from Microsoft if missing on air-gapped PCs).
6. **Unsigned pilot notice**: Pilot builds are **not digitally signed**. Windows SmartScreen may show an "Unknown publisher" prompt. Contact IT Security for corporate pilot approval; do **not** disable Defender or SmartScreen.
7. **Enterprise code-signing CI hook**: `.github/workflows/windows-build.yml` includes a protected-secret gate (`WINDOWS_CERT_BASE64` / `WINDOWS_CERT_PASSWORD` / `TAURI_SIGNING_PRIVATE_KEY`) with zero embedded credentials.

## User Data & Uninstall Location

- User workspace SQLite database is stored separately from the install directory:
  `%LOCALAPPDATA%\ITL-XML-Studio\itl-xml-studio.sqlite3`
- Installing an updated version preserves user workspace data untouched.
- To uninstall, use **Windows Settings → Apps → Installed apps → ITL XML Studio → Uninstall**.

## Optional Offline Grammar Checking (LanguageTool)

Core authoring does not require LanguageTool. To enable optional localhost-only grammar checking:
```powershell
powershell -ExecutionPolicy Bypass -File scripts\setup-languagetool-offline.ps1
```
(Requires Java 17+; binds strictly to `http://127.0.0.1:8081`; GNU LGPL-2.1 separate install.)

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
Prerequisites: Node.js 22+, Rust stable, MSVC C++ Build Tools, MSYS2 `mingw-w64-x86_64-libxml2` (for bundled `xmllint.exe` + DLLs in `src-tauri/resources/bin/`).
```bash
npm ci
cargo test --manifest-path src-tauri/Cargo.toml
npm run tauri:build
```
Outputs appear under `src-tauri/target/release/bundle/msi/` and `src-tauri/target/release/bundle/nsis/`.
