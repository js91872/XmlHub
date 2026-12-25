# Windows Pilot Acceptance Checklist (Physical ITL PCs)

Use this checklist during controlled user acceptance testing of **ITL XML Studio (`v0.7.0-rc.1`)** on a clean Windows 10/11 PC (8–16 GB RAM, SSD, **no** Node.js, Python, Rust, or `xmllint` pre-installed).

> **Note:** Automated Linux/CI checks cannot replace physical Windows acceptance testing. All rows below remain **Pending** until executed directly by Jaspal Singh and selected technical authors.

| Test ID | Area | Instructions (No Programming Required) | Expected Result | Actual Result | Pass / Fail | Comments |
|---|---|---|---|---|---|---|
| UAT-01 | NSIS Installation | Run `ITL XML Studio_0.7.0_x64-setup.exe`. Record any Windows SmartScreen prompt for the unsigned pilot build. | Installs cleanly without requiring Node.js, Python, Rust, or separate `xmllint`. | Pending | Pending | |
| UAT-02 | MSI Installation | Deploy `ITL XML Studio_0.7.0_x64_en-US.msi` on a test Windows PC via standard Windows Installer. | Installs cleanly and creates Start Menu / Desktop shortcut. | Pending | Pending | |
| UAT-03 | First Launch & Splash | Launch **ITL XML Studio**. Observe splash screen, then Home screen. | Displays `ITL XML STUDIO`, `Jaspal Singh`, Employee Code `25971`, Department `International Business`, version `0.7.0-rc.1`, and opens Home without errors. | Pending | Pending | |
| UAT-04 | Native SQLite Mode | Check bottom status bar and open **Administration → Database Info**. | Displays `tauri-sqlite` (never `local-browser`) and database path under `%LOCALAPPDATA%\ITL-XML-Studio\itl-xml-studio.sqlite3` (separate from `Program Files`). | Pending | Pending | |
| UAT-05 | Bundled XML Validator | Open **Publishing** and check the **Validator** badge. Click **Strict Validate** inside **XML Source**. | Badge displays `Validator: libxml2 (Full W3C)` (zero separate install required). | Pending | Pending | |
| UAT-06 | Offline Operation | Disconnect Wi-Fi and Ethernet. Continue editing, previewing PDF, validating XML, and exporting. | All core authoring, validation, PDF.js preview, and publishing operations succeed offline. | Pending | Pending | |
| UAT-07 | Create Book | Click **New Book**, enter a demo title, pick Operator's Manual template, and open it. | Book opens in 3-panel workspace with unique `ITL-BK-XXXXXX` code and UUID. | Pending | Pending | |
| UAT-08 | Drag-and-Drop Authoring | Switch left panel to **Palette**. Drag Chapter, Section, Safety Warning, Procedure, Table, and Figure onto the canvas; reorder chapters. | Elements insert cleanly with generated IDs, tree updates immediately, invalid nesting is rejected with an explanation toast. | Pending | Pending | |
| UAT-09 | Rich-Text Editing | Click inside a paragraph. Type continuously, apply Bold, Italic, Underline, Superscript, Subscript, insert `±` / `°` / `Nm`, test Find/Replace and `Ctrl+Z` / `Ctrl+Y`. | Smooth typing and formatting; XML Source shows `<b>`, `<i>`, `<u>`, `<sup>`, `<sub>` (no uncontrolled HTML). | Pending | Pending | |
| UAT-10 | Image Insertion | Open **Illustrations**, import a PNG/JPEG/SVG, insert as a figure, adjust Size slider & Alignment. | Image displays sharply in Visual Author, PDF preview, exported PDF, and Word DOCX without altering the original asset. | Pending | Pending | |
| UAT-11 | Table Creation & CSV | Insert a table, add/delete rows & columns, merge cells, paste tab-separated data from Excel, or import a CSV file. | Table updates in Visual Author, XML Source, PDF, and editable DOCX. | Pending | Pending | |
| UAT-12 | Reusable Content | Insert an existing safety block or chapter into a second book using **Linked** and **Revision-pinned** modes. | Same permanent UUID/code reused with distinct placement ID; **Where Used** shows both books. | Pending | Pending | |
| UAT-13 | Save & Restart | Close ITL XML Studio (and optionally reboot Windows), then reopen. | All books, edits, IDs, images, and history persist intact from SQLite. | Pending | Pending | |
| UAT-14 | XML Validation Gate | In **XML Source**, intentionally remove a required attribute and run **Strict Validate**; also attempt **Approved Release** in **Publishing**. | `libxml2-xmllint` reports exact line/element error; clicking diagnostic jumps to the line; Approved Release is blocked. Restore attribute and re-test pass. | Pending | Pending | |
| UAT-15 | Exact PDF Preview | Open **Page Preview** tab. Test Book vs Chapter preview, page thumbnails, Scroll / Single / Facing views, Zoom, Fit Width, Fit Page, and Cancel. | Bundled offline PDF.js displays exact generated PDF inside WebView2 without blank frames or browser PDF plugin errors. | Pending | Pending | |
| UAT-16 | PDF Publishing | Export complete book to PDF. Open in Acrobat Reader or Microsoft Edge. | Cover, Copyright, Foreword, TOC page numbers, chapters, real embedded figures, tables, safety boxes, headers/footers, and selectable text match preview. | Pending | Pending | |
| UAT-17 | Word DOCX Publishing | Export complete book to DOCX. Open in Microsoft Word. | Text, headings, tables, and embedded images are present and editable. Note any pagination differences vs PDF. | Pending | Pending | |
| UAT-18 | XML & HTML Publishing | Export Consolidated XML, Modular XML ZIP, and Offline HTML Book. | Consolidated XML validates against `itl-core-v0.1.xsd`; Modular ZIP contains bookmap, components, assets, manifest; HTML opens offline with search & TOC. | Pending | Pending | |
| UAT-19 | Shared Component Revision | Edit an **approved** chapter reused in Book 1 (pinned to `r1`) and Book 2 (linked). Approve `r2`. | Editing branches `r2` draft without modifying `r1`; Book 1 stays pinned to `r1` while Book 2 sees `r2`. | Pending | Pending | |
| UAT-20 | Backup & Restore | In **Administration**, export a `.itlworkspace` backup, modify/reset data, then restore the backup. | SHA-256 verification succeeds; all books, components, revisions, and assets return intact. | Pending | Pending | |
| UAT-21 | Application Upgrade | Install a newer version over the existing pilot install without uninstalling. | App upgrades cleanly; existing user SQLite workspace under `%LOCALAPPDATA%\ITL-XML-Studio\` is preserved untouched. | Pending | Pending | |
| UAT-22 | Clean Uninstall | Uninstall via Windows **Installed apps**. | Application binaries are removed; user workspace data retention follows IT policy. | Pending | Pending | |

## Sign-Off

| Role | Name | Date | Signature / Approval |
|---|---|---|---|
| Technical Authoring Lead | | | |
| IT / Endpoint Security | | | |
| Initiative Lead | Jaspal Singh (25971) | | |
