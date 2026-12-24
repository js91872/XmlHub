# Administrator Guide

- **Branding Configuration**: Update `src/core/branding.ts` to supply an authorized official ITL logo path (`authorizedLogoAssetPath`). Do not fabricate corporate logos.
- **Schema Profiles**: The bundled schema (`schemas/itl-core-v0.1.xsd`) is provisional. Inspect registered profiles in **Administration** → **Schema Manager**. Once representative production ITL XML/DTD samples are available, register a dedicated adapter profile.
- **Backups**: Use `.itlworkspace` exports (SHA-256 verified ZIP). Verify restores periodically in a clean environment before replacing active data.
- **Workflow Note**: Standalone local workflow approvals are audit-logged for individual authoring. Shared multi-user authentication and role enforcement require a future enterprise repository API (PostgreSQL + central storage).
- **Security**: Never place SQLite databases on shared network drives. Keep external grammar/translation APIs disabled unless formally approved.
