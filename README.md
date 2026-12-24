# ITL XML Studio

**Structured Technical Authoring & Publishing System**

> Concept & Development Initiative by **Jaspal Singh** (Employee Code: 25971, Department: International Business).  
> *Note: Individual initiative credit acknowledges project conception and development effort and does not imply exclusive ownership of company intellectual property.*

## Overview

**ITL XML Studio** is an offline-first, XML-first Component Content Management System (CCMS), visual WYSIWYM technical authoring environment, and multi-format publishing application designed for tractor operator's manuals, workshop manuals, service bulletins, installation instructions, and OEM documentation.

## Important Notices

- **Demonstration Data**: The preloaded sample workspace contains synthetic demonstration data (`Solis 5015 E`, `Sonalika DI 750 III`, `Solis 9015 CRDi`) and placeholder specifications marked `VERIFY`. It is **not** approved engineering documentation.
- **Provisional Schema**: The bundled `ITL Core XML v0.1` schema (`schemas/itl-core-v0.1.xsd`) is a **provisional development schema**. Production ITL DTD/XSD adapters must be created once authorized production samples are supplied.
- **Branding**: No corporate logo is fabricated. Official ITL branding assets can be plugged into `src/core/branding.ts` once authorized.

## Implemented Capabilities

- **Application Shell**: Splash screen with required credits, light/dark themes, collapsible navigation rail, 7-tab Ribbon toolbar, Ctrl+K Command Palette, tabbed open books, Home screen with list/card views.
- **Immutable Identity System**: UUID v4 primary IDs + collision-safe human-readable codes (`ITL-BK-000001`, `ITL-CH-000001`, `ITL-BLK-000001`, etc.) + unique `placementId` per placement.
- **CCMS Repository & Reuse**: Standalone reusable chapters, sections, blocks, procedures, safety messages, and tables; 5 reuse modes (`linked`, `pinned`, `latest_approved`, `independent_copy`, `template_copy`); Where Used dependency tracking; deletion protection for released publications.
- **Lossless XML Engine**: XXE-safe pure TypeScript parser/serializer/formatter preserving declarations, namespaces, attribute order, comments, processing instructions, CDATA, and unknown custom elements.
- **4 Coordinated Editing Modes**: Visual Author (WYSIWYM), Structured Tree (AST), XML Source (with validation gutter & find/replace), and Page Preview.
- **Book Composer & Compiler**: Drag-and-drop chapter reordering (`@dnd-kit`), book variables (`{{tractorModel}}`), structured applicability filtering, circular reference detection, auto numbering, TOC, and reproducible publication manifests.
- **Stylesheet Studio & Multi-Format Publishing**: Visual page/margin/color/header/footer/watermark designer; real binary **PDF** (`jsPDF` + `jspdf-autotable`), genuine editable **Word DOCX** (`docx` OOXML), **Consolidated XML**, **Modular XML ZIP** (`jszip`), and standalone offline **HTML5** book with client-side search.
- **Technical Writing Quality (ITL 5-C)**: Live advisory checks for Correct, Clear, Consistent, Controlled, Careful writing, duplicate words, sentence length, passive voice, unit consistency, prohibited terminology, and safety placeholders.
- **Multilingual & Workflow**: Side-by-side translation editor (Unicode & RTL-ready) with automatic outdated marking on source revision change; Draft → Tech Review → Lang Review → Approved workflow; audit trail; SHA-256 verified `.itlworkspace` backup & restore.
- **Tauri 2 Native Backend (`src-tauri/`)**: Rust/SQLite (`rusqlite`) commands, `quick-xml` validation, path traversal & XXE guards, and Windows MSI/NSIS build configuration + GitHub Actions workflow.

## Quick Start

```bash
npm install
npm test        # Run Vitest unit & mandatory acceptance tests
npm run dev     # Launch standalone app at http://localhost:1420
npm run build   # Type-check & build production bundle
```

For Windows MSI/NSIS desktop installer compilation, see [BUILD_AND_RELEASE.md](docs/BUILD_AND_RELEASE.md).

## Documentation Index

- [ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [DEVELOPMENT_ROADMAP.md](docs/DEVELOPMENT_ROADMAP.md)
- [DATABASE_SCHEMA.md](docs/DATABASE_SCHEMA.md)
- [XML_ARCHITECTURE.md](docs/XML_ARCHITECTURE.md)
- [CONTENT_REUSE_MODEL.md](docs/CONTENT_REUSE_MODEL.md)
- [PUBLISHING_ENGINE.md](docs/PUBLISHING_ENGINE.md)
- [UI_UX_GUIDELINES.md](docs/UI_UX_GUIDELINES.md)
- [SECURITY.md](docs/SECURITY.md)
- [LICENSE_INVENTORY.md](docs/LICENSE_INVENTORY.md)
- [TEST_PLAN.md](docs/TEST_PLAN.md)
- [ACCEPTANCE_CRITERIA.md](docs/ACCEPTANCE_CRITERIA.md)
- [USER_GUIDE.md](docs/USER_GUIDE.md)
- [ADMIN_GUIDE.md](docs/ADMIN_GUIDE.md)
- [BUILD_AND_RELEASE.md](docs/BUILD_AND_RELEASE.md)
- [KNOWN_LIMITATIONS.md](docs/KNOWN_LIMITATIONS.md)
- [CHANGELOG.md](CHANGELOG.md)
