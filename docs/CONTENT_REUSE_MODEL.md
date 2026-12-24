# Content Reuse Model

Every repository object carries an immutable UUID v4 (`id`) and human-readable code (`ITL-XX-000000`). Moving or reordering content never changes identity.

## Placement Modes

1. **Linked reusable (`linked`)**: References the source object directly.
2. **Revision-pinned (`pinned`)**: Locks the placement to a specific approved revision (e.g. `r1`). Editing the source creates draft `r2` without affecting released publications pinned to `r1`.
3. **Follow latest approved (`latest_approved`)**: Automatically resolves the latest approved/released revision for draft books.
4. **Independent copy (`independent_copy`)**: Allocates a brand-new UUID and code while recording `provenanceSourceId`.
5. **Reuse as template (`template_copy`)**: Starts new independently editable content from an existing component.

## Safety & Integrity Guarantees

- Every placement receives a unique `placementId`.
- Circular references are blocked at placement time (`wouldCreateCycle`) and at compilation time (`CMP-CIRCULAR-REF`).
- Deletion of objects referenced by released publications or active placements is blocked (`checkDeletionImpact`).
- `Where Used` reports every direct and indirect publication placement.
