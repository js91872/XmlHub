# Changelog

## 0.1.0-alpha.1 — 2026-12-24

Initial implementation on branch `dev/itl-xml-studio` (leaving `main` untouched):

- Implemented Phases 0–6 core architecture and real working standalone application.
- Added Splash Screen with configurable branding & required attribution credits.
- Implemented immutable UUID v4 + collision-safe `ITL-XX-000000` human code allocator.
- Implemented XXE-safe lossless XML AST parser, serializer, formatter, and provisional `ITL Core XML v0.1` XSD validator.
- Built 3-panel Authoring Workspace with `@dnd-kit` drag-and-drop reordering, Visual Author (WYSIWYM), Structured Tree, XML Source, and Page Preview modes.
- Built CCMS Content Library with 5 reuse modes, revision pinning, Where Used, circular reference blocking, and deletion protection.
- Built Stylesheet Studio and multi-format publishing engine (binary PDF, editable Word DOCX, Consolidated XML, Modular XML ZIP, offline HTML5).
- Built ITL 5-C Quality Inspector, Terminology Manager, Multilingual side-by-side editor with outdated tracking, Review workflow, Audit Trail, and SHA-256 verified `.itlworkspace` backup/restore.
- Added synthetic Demonstration Workspace (Solis 5015 E, Sonalika DI 750 III, Solis 9015 CRDi).
- Added Tauri 2 native Rust backend (`src-tauri/`) and Windows CI build workflow (`.github/workflows/windows-build.yml`).
- Added Vitest test suite covering mandatory acceptance scenarios.
