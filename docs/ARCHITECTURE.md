# Architecture Overview

ITL XML Studio separates domain logic, persistence, XML processing, compilation, quality inspection, and publishing from the React UI:

```
src/
  types/domain.ts                 # Shared domain model & interfaces
  core/
    branding.ts                   # Configurable branding & disclaimers
    id/identity.ts                # Immutable UUID v4 & ITL-XX-000000 sequence allocator
    security/security.ts          # XXE, XML bomb, path traversal, Zip Slip, SVG/HTML sanitizer
    xml/ast.ts                    # Lossless XML AST parser, serializer, formatter
    xml/schema.ts                 # Provisional ITL Core XML schema & validator
    xml/templates.ts              # Semantic block templates
    db/sqliteSchema.ts            # Normalized SQLite DDL + FTS5 schema migration v1
    services/repository.ts        # IRepositoryAdapter (LocalBrowser + TauriSqlite)
    services/ccmsService.ts       # Where Used, deletion impact, library search, cycle check
    compiler/applicability.ts     # Structured conditional applicability engine
    compiler/compiler.ts          # Complete book compilation engine & manifest builder
    quality/inspector.ts          # ITL 5-C technical writing quality inspector
    publishing/publishingEngine.ts# PDF, DOCX, Consolidated XML, Modular ZIP, HTML exporters
    backup/workspaceBackup.ts     # SHA-256 verified .itlworkspace ZIP backup & restore
    demo/demoWorkspace.ts         # Synthetic demonstration workspace seed
  store/useStudioStore.ts         # Zustand state store + undo/redo + autosave
  components/                     # Modular enterprise desktop UI views
src-tauri/                        # Tauri 2 Rust native backend (rusqlite, quick-xml, security)
```

## Portability & Future Enterprise Deployment

The `IRepositoryAdapter` interface abstracts all storage calls. Today it runs offline-first in standalone mode (LocalBrowser snapshot adapter / Tauri 2 SQLite). A future shared enterprise server deployment can implement `RestApiRepositoryAdapter` backed by PostgreSQL, central object storage, SSO authentication, and server-side RBAC without changing authoring or publishing components.
