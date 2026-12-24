# Windows Pilot Acceptance Checklist (Physical ITL PCs)

Use this checklist when qualifying **ITL XML Studio** on a clean Windows 10/11 machine (8–16 GB RAM, SSD, no Node.js / Python / Rust installed).

| # | Test Case | Expected Result | Status | Tester / Date |
|---|---|---|---|---|
| W-01 | Install `ITL XML Studio_<ver>_x64-setup.exe` (NSIS) | Installs cleanly without requiring Node/Python/Rust; note unsigned SmartScreen prompt | Pending | |
| W-02 | Install `ITL XML Studio_<ver>_x64_en-US.msi` | Enterprise MSI deploys cleanly and registers Start Menu shortcut | Pending | |
| W-03 | First launch & splash screen | Displays exact attribution (`Jaspal Singh`, `25971`, `International Business`), version, and opens Home | Pending | |
| W-04 | Verify native SQLite mode | Bottom status bar displays `tauri-sqlite` (NOT `local-browser`) | Pending | |
| W-05 | Offline operation | Disconnect Wi-Fi/Ethernet; author, preview PDF.js, validate XML, and publish PDF/DOCX/XML/HTML | Pending | |
| W-06 | Create book & insert components | Create Operator's Manual, drag Chapter/Warning/Procedure/Table/Figure from Palette, format text in ProseMirror | Pending | |
| W-07 | Save, close, reboot Windows & reopen | All books, UUIDs, codes, edits, and assets persist verbatim in `%LOCALAPPDATA%\ITL-XML-Studio\itl-xml-studio.sqlite3` | Pending | |
| W-08 | Exact offline PDF.js preview | Page thumbnails, Scroll/Single/Facing, Zoom/Fit render offline inside WebView2 with zero blank frames | Pending | |
| W-09 | Multi-format export inspection | Open exported PDF in Acrobat/Edge, DOCX in Microsoft Word (verify editable text/tables/embedded images), XML & HTML | Pending | |
| W-10 | Content reuse & revision protection | Reuse chapter across 2 books; approve `r2`; confirm released Book 1 stays pinned to `r1` | Pending | |
| W-11 | Backup & restore (`.itlworkspace`) | Export backup, reset workspace, restore backup; verify SHA-256 check passes and all records match | Pending | |
| W-12 | In-place installer upgrade | Install newer version over existing install; confirm user SQLite workspace data is preserved untouched | Pending | |
| W-13 | Clean uninstall | Uninstall via Windows Apps; confirm app binary removed and user data retention behavior matches IT policy | Pending | |
