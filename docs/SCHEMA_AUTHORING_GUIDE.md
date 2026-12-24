# Schema Authoring & Profile Guide

1. **Active Provisional Schema**: `schemas/itl-core-v0.1.xsd` (`targetNamespace="https://itl-xml-studio.local/schema/core/0.1"`). Clearly marked **PROVISIONAL** until authorized ITL production XML/DTD samples are provided.
2. **Importing Authorized Schemas**: Open **Administration → Schema Manager → Import XSD / DTD**. Select a local `.xsd`, `.dtd`, or `.rng` file; ITL XML Studio extracts namespaces and element declarations automatically without modifying source code.
3. **ProseMirror Inline Mapping**: `src/core/editor/prosemirrorXml.ts` maps inline formatting directly to `<b>`, `<i>`, `<u>`, `<sup>`, `<sub>`, `<term>`, and `<xref target="..."/>`. Unknown custom/namespaced elements are preserved non-destructively as fallback blocks.
4. **Local Catalog Security**: All `xs:import` / `xs:include` `schemaLocation` paths must be relative inside the approved workspace directory; `http://`, `https://`, `file://`, and `..` traversal paths are rejected.
