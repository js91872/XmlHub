# Publishing Engine

All output formats share the single `CompiledBook` intermediate model produced by `src/core/compiler/compiler.ts`:

| Format | Engine | Notes |
|---|---|---|
| PDF | `jsPDF` + `jspdf-autotable` | Binary `%PDF-` output with cover page, TOC, headers/footers, page numbers, safety boxes, repeated table headers, selectable text, metadata. Note: SVG rasterization embedding in PDF is planned as a next enhancement (currently placeholder frame with asset ID). |
| Word (`.docx`) | `docx` (OOXML) | Genuine editable Word headings, paragraphs, lists, tables, safety boxes, headers/footers, page numbers, TOC list. No screenshot pages. Pagination differs naturally from PDF. |
| Consolidated XML | Lossless serializer | Single resolved XML file carrying `source-id`, `placement-id`, and `rev` provenance attributes. |
| Modular XML ZIP | `JSZip` | `bookmap.xml`, `book-consolidated.xml`, `components/*.xml`, `schemas/`, `stylesheet.json`, `assets/`, `manifest.json`, `validation-report.json`. |
| Offline HTML | Standalone HTML5 generator | Self-contained offline publication with sidebar TOC, embedded SVG/images, print stylesheet, and live client-side search. |

Every export records an immutable `PublicationRelease` entry with its manifest and asset SHA-256 checksums.
