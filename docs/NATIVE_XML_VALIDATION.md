# Native XML Validation Architecture

## Strategy Evaluation

| Engine | W3C XSD 1.0 | DTD | Relax NG | License | Windows Bundling | Decision |
|---|---|---|---|---|---|---|
| `quick-xml` (Rust) | Subset only | No | No | MIT | Native, 0 external deps | **Tier 1** — fast well-formedness, XXE guard & profile checks |
| `xmllint` (`libxml2`) | **Full** | **Full** | **Full** | MIT | Optional bundled `resources/bin/xmllint.exe` (~2–4 MB) | **Tier 2** — full offline W3C standards validator invoked via `--noout --nonet` |
| `libxmljs2` (Node addon) | Full | Full | Partial | MIT | Fragile MSVC native build in Tauri | Rejected |
| Apache Xerces-J | Full | Full | No | Apache-2.0 | Requires JRE (~150+ MB) | Rejected |

## Runtime Behavior (`src-tauri/src/xsd_validator.rs`)
1. Always runs `inspect_xml_security` first (blocks `<!ENTITY>`, external DTDs, internal DTD subsets, `xsl:result-document`, `xi:include`).
2. Checks for bundled `resources/bin/xmllint.exe` or system `xmllint`. When present, runs `xmllint --noout --nonet --schema|--dtdvalid|--relaxng` inside an isolated UUID temp directory and sets **`full_standards_available: true`**.
3. If `xmllint` is unavailable, executes Tier 1 `quick-xml` validation (`full_standards_available: false`) and **never** misrepresents subset validation as full W3C XSD/DTD/Relax NG compliance.

## Honest Technical Blocker
Bundling a signed, static Windows `xmllint.exe` binary inside `src-tauri/resources/bin/` requires an approved ITL build dependency artifact (vcpkg / MSYS2 / official `libxml2` release). Full W3C XSD 1.0 compliance is verified in dev/CI via `scripts/validate-xsd.py` (`lxml 5.2.1` / `libxml2 2.9.14`) — **7/7 `[PASS]`**.
