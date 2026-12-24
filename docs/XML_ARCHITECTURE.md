# XML Architecture

- **XML-First Source of Truth**: Every content revision stores XML as its authoritative payload.
- **Provisional Schema (`schemas/itl-core-v0.1.xsd`)**: Clearly labeled provisional development schema covering `book`, `chapter`, `appendix`, `section`, `group`, `block`, `para`, `list`, `procedure`, `step`, `safety`, `table`, `figure`, `ref`, `xref`, `varref`, and inline formatting elements.
- **Lossless Parsing (`src/core/xml/ast.ts`)**: Preserves XML declarations, comments, processing instructions, CDATA, namespaces, attribute order, mixed content, Unicode, and unknown custom elements.
- **Non-Destructive Visual Editing**: Unknown/custom elements render as preserved fallback cards rather than being stripped. Syntax errors pause Visual Author Mode with a safe link to XML Source Mode.
- **Security**: `inspectXmlSecurity()` blocks `<!ENTITY>`, external DTDs (`SYSTEM`/`PUBLIC`), internal DTD subsets, `xsl:result-document`, `xi:include`, `<script>`, and nesting > 200 levels.
- **Export Modes**: (1) Individual component XML, (2) Modular XML ZIP package with `bookmap.xml`, XSD, assets & manifest, (3) Consolidated single-file XML preserving `source-id` and `placement-id` provenance.
- **Future Adapters**: ITL production DTD/XSD, DITA, DocBook, S1000D, XSLT (sandboxed), and optional bundled Monaco Editor adapter can be plugged in once sample production schemas are supplied.
