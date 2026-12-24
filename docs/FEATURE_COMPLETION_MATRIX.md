# Feature Completion Matrix (Audit of v0.1.0-alpha.1 → Phase 2 Target)

Honest audit against the 41-section Master Development Prompt. A feature is marked **Complete** only when implemented end-to-end and verified with real outputs/tests.

| # | Area / Requirement | v0.1.0-alpha.1 Audit | Phase 2 Action / Target Status |
|---|---|---|---|
| 1 | Splash screen & branding (exact credits, no fabricated logo) | Implemented & unit tested | Visually verify at 1366×768 / 1920×1080 / 2560×1440 |
| 2 | Application shell, themes, Ctrl+K palette, ribbon | Implemented; panels not drag-resizable | Add draggable panel splitters, right-click menus, persistent layout |
| 3 | Immutable UUID v4 + `ITL-XX-000000` human code allocator | Implemented; workspace merge remapping missing | Add collision-safe workspace merge with code remapping + tests |
| 4 | CCMS Content Library & 5 reuse modes | Implemented & unit tested | Add pre-edit Where-Used impact dialog + side-by-side Book Composer |
| 5 | Complete-book reuse / clone / sub-book references | Clone implemented; sub-book ref unsupported | Add sub-book ref support & compilation report metrics |
| 6 | Drag-and-drop authoring palette | Only chapter root reorder existed | Add full collapsible Component Palette with drag-drop into editor + nested reorder + keyboard alternatives |
| 7 | Visual Author (WYSIWYM) editor | Basic inline editing; no rich paste/Word/Excel, no between-block insert, no image resize/align | Add between-block insert bar, Word/Excel table paste handler, image resize/align, rich inline tags, xref insert, `Ctrl+Z`/`Ctrl+Y` |
| 8 | 4 synchronized editing modes | Visual/Tree/XML share XML; Preview matches compiled model (approx HTML, not PDF.js binary) | Add live XML↔Visual sync tests + real PDF iframe/object preview option & caching |
| 9 | Illustration embedding in PDF & DOCX | **Release blocker**: rendered placeholder boxes! | Embed real PNG/JPEG/SVG (high-DPI rasterized SVG with callouts & aspect ratio) in PDF, DOCX, HTML, Modular ZIP, Consolidated pkg |
| 10 | Missing asset blocking | Emitted warning/error but allowed export | Block final export on missing asset unless explicit draft override |
| 11 | Complete-book compilation & report | Compiled nodes/TOC/manifest; no summary report counts | Add full `CompilationReport` (chapters, sections, blocks, figures, tables, reused, resolved/missing refs, excluded applicability) |
| 12 | PDF publishing (`jsPDF` 2.5.2) | **Critical CVE** in jsPDF 2.5.2; no embedded images | Upgrade to `jspdf` 4.x + `jspdf-autotable` 5.x, embed real images, add PDF bookmarks/outline |
| 13 | DOCX publishing (`docx` OOXML) | Valid `.docx`, no embedded images, no LibreOffice check | Embed real `ImageRun` PNG/JPEG/SVG-rasterized images; verify with LibreOffice & OOXML ZIP inspection |
| 14 | Word `.docx` Import Wizard | Not implemented | Implement real `.docx` importer (`jszip` parsing `word/document.xml`, tables, lists, media, mapping UI, preview, report) |
| 15 | XML schema validation | Custom TypeScript validator against `ITL_CORE_SCHEMA` (not full XSD 1.0 engine) | Keep honest labeling; improve line/col errors, add complex round-trip fixtures & adapter registry |
| 16 | Native SQLite backend (`src-tauri/src/db.rs`) | Snapshot blob table only (`workspace_snapshots`) | Upgrade to normalized tables + transactional snapshot + FTS5 + `PRAGMA integrity_check` + Rust unit tests |
| 17 | Windows Installer (MSI/NSIS) | CI failed on missing `src-tauri/icons/icon.ico` | Generate neutral placeholder `.ico`/`.png` icons, run `cargo test` & build MSI/NSIS in GitHub Actions |
| 18 | Quality Inspector & Grammar | Rule-based ITL 5-C + terminology + units | Add LanguageTool local HTTP adapter stub (disabled by default, explicit opt-in) + inline report UI |
| 19 | Multilingual & Translation tracking | Side-by-side + outdated flag implemented | Verify Unicode/RTL export and safety-critical untranslated warnings |
| 20 | Demonstration Operator's Manual | 4 short demo chapters | Expand into full structured Operator's Manual (cover, copyright, foreword, TOC, intro, safety, controls, operation, maintenance, specs, troubleshooting, appendix, glossary) + second reusing book |
| 21 | Performance Benchmarks (100/250/500/1000p) | Not executed | Add & run automated Node/Vitest benchmark script; record actual measured timings & memory |
| 22 | Visual QA Screenshots & 27-step E2E | Not executed | Capture real Chrome screenshots at `1366×768`, `1920×1080`, `2560×1440` & run Playwright-style CDP E2E test |
| 23 | Security audit | Not executed | Run `npm audit`, patch critical runtime vulns (`jspdf`), document remaining dev-only advisories |
| 24 | ITL production DTD/XSD & brand logos | Blocked (not provided) | Remains clearly marked **Blocked by missing ITL production files** |
