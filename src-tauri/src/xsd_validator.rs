use quick_xml::events::{BytesStart, Event};
use quick_xml::Reader;
use serde::Serialize;
use std::collections::{HashMap, HashSet};
use std::path::Path;
use std::process::Command;

use crate::security::{inspect_xml_security, validate_relative_path};

#[derive(Debug, Clone, Serialize)]
pub struct NativeDiagnostic {
    pub severity: String, // "error" | "warning" | "info"
    pub line: usize,
    pub column: usize,
    pub element: String,
    pub rule_id: String,
    pub message: String,
    pub suggestion: String,
}

#[derive(Debug, Serialize)]
pub struct NativeValidationReport {
    pub ok: bool,
    pub engine: String,                 // "libxml2-xmllint" | "itl-native-quick-xml"
    pub schema_mode: String,            // "xsd" | "dtd" | "relaxng" | "xsd-subset" | "well-formed"
    pub full_standards_available: bool, // true ONLY when libxml2/xmllint executed real W3C validation
    pub element_count: usize,
    pub diagnostics: Vec<NativeDiagnostic>,
}

fn byte_offset_to_line_col(src: &str, offset: usize) -> (usize, usize) {
    let clamped = offset.min(src.len());
    let mut line = 1usize;
    let mut last_nl = 0usize;
    for (i, b) in src.as_bytes()[..clamped].iter().enumerate() {
        if *b == b'\n' {
            line += 1;
            last_nl = i + 1;
        }
    }
    (line, clamped.saturating_sub(last_nl) + 1)
}

fn local_name(raw: &[u8]) -> String {
    let s = String::from_utf8_lossy(raw);
    match s.rsplit(':').next() {
        Some(n) => n.to_string(),
        None => s.to_string(),
    }
}

fn is_uuid_like(val: &str) -> bool {
    let parts: Vec<&str> = val.split('-').collect();
    if parts.len() != 5 {
        return false;
    }
    let lens = [8, 4, 4, 4, 12];
    parts
        .iter()
        .zip(lens.iter())
        .all(|(p, l)| p.len() == *l && p.chars().all(|c| c.is_ascii_hexdigit()))
}

fn is_human_code(val: &str) -> bool {
    if !val.starts_with("ITL-") {
        return false;
    }
    let parts: Vec<&str> = val.split('-').collect();
    parts.len() == 3
        && (2..=4).contains(&parts[1].len())
        && parts[1].chars().all(|c| c.is_ascii_uppercase())
        && parts[2].len() == 6
        && parts[2].chars().all(|c| c.is_ascii_digit())
}

/// Validates a local XML catalog path strictly inside an authorized workspace folder.
pub fn resolve_local_catalog_path(path: &str) -> Result<String, String> {
    let lower = path.to_ascii_lowercase();
    if lower.starts_with("http://")
        || lower.starts_with("https://")
        || lower.starts_with("ftp://")
        || lower.starts_with("file://")
    {
        return Err(format!("Blocked unauthorized external schema/catalog URI: {}", path));
    }
    validate_relative_path(path).map_err(|e| e.to_string())?;
    Ok(path.to_string())
}

/// Detects bundled or system `xmllint` (libxml2, MIT license) for full offline W3C XSD 1.0,
/// DTD, and Relax NG validation with `--nonet` and no external entity resolution.
fn find_xmllint_binary() -> Option<String> {
    let bundled_candidates = ["resources/bin/xmllint.exe", "resources/bin/xmllint"];
    for c in bundled_candidates {
        if Path::new(c).exists() {
            return Some(c.to_string());
        }
    }
    if Command::new("xmllint").arg("--version").output().is_ok() {
        return Some("xmllint".to_string());
    }
    None
}

/// Runs hardened `xmllint --noout --nonet` against temporary isolated files.
/// Never enables network access or unrestricted external entity expansion.
fn run_xmllint_validation(
    bin: &str,
    xml: &str,
    schema_content: &str,
    mode: &str, // "xsd" | "dtd" | "relaxng"
) -> Result<NativeValidationReport, String> {
    let tmp = std::env::temp_dir().join(format!("itl-val-{}", uuid::Uuid::new_v4()));
    std::fs::create_dir_all(&tmp).map_err(|e| e.to_string())?;
    let xml_path = tmp.join("doc.xml");
    let schema_ext = match mode {
        "dtd" => "dtd",
        "relaxng" => "rng",
        _ => "xsd",
    };
    let schema_path = tmp.join(format!("schema.{}", schema_ext));
    std::fs::write(&xml_path, xml).map_err(|e| e.to_string())?;
    std::fs::write(&schema_path, schema_content).map_err(|e| e.to_string())?;

    let flag = match mode {
        "dtd" => "--dtdvalid",
        "relaxng" => "--relaxng",
        _ => "--schema",
    };
    let output = Command::new(bin)
        .args(["--noout", "--nonet", flag])
        .arg(&schema_path)
        .arg(&xml_path)
        .output();

    let _ = std::fs::remove_dir_all(&tmp);
    let out = output.map_err(|e| e.to_string())?;
    let stderr = String::from_utf8_lossy(&out.stderr).to_string();
    let ok = out.status.success();
    let mut diagnostics = Vec::new();
    if !ok {
        for raw_line in stderr.lines() {
            let trimmed = raw_line.trim();
            if trimmed.is_empty() || trimmed.ends_with("fails to validate") {
                continue;
            }
            let line_num = trimmed
                .split(':')
                .nth(1)
                .and_then(|s| s.parse::<usize>().ok())
                .unwrap_or(1);
            diagnostics.push(NativeDiagnostic {
                severity: "error".to_string(),
                line: line_num,
                column: 1,
                element: "xml".to_string(),
                rule_id: format!("LIBXML2-{}", mode.to_ascii_uppercase()),
                message: trimmed.to_string(),
                suggestion: "Correct document structure or attributes to satisfy the active schema.".to_string(),
            });
        }
    }
    Ok(NativeValidationReport {
        ok,
        engine: "libxml2-xmllint".to_string(),
        schema_mode: mode.to_string(),
        full_standards_available: true,
        element_count: xml.matches('<').count(),
        diagnostics,
    })
}

fn parse_xsd_profile(xsd: &str) -> (HashSet<String>, Vec<String>) {
    let mut elements = HashSet::new();
    let mut warnings = Vec::new();
    let mut reader = Reader::from_str(xsd);
    let mut buf = Vec::new();

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) | Ok(Event::Empty(ref e)) => {
                let name = local_name(e.name().as_ref());
                if name == "import" || name == "include" {
                    for attr in e.attributes().flatten() {
                        if local_name(attr.key.as_ref()) == "schemaLocation" {
                            let loc = String::from_utf8_lossy(&attr.value).to_string();
                            if let Err(err) = resolve_local_catalog_path(&loc) {
                                warnings.push(err);
                            }
                        }
                    }
                } else if name == "element" {
                    for attr in e.attributes().flatten() {
                        if local_name(attr.key.as_ref()) == "name" {
                            elements.insert(String::from_utf8_lossy(&attr.value).to_string());
                        }
                    }
                }
            }
            Ok(Event::Eof) | Err(_) => break,
            _ => {}
        }
        buf.clear();
    }
    (elements, warnings)
}

fn check_start_element(
    e: &BytesStart<'_>,
    line: usize,
    col: usize,
    xsd_elements: &HashSet<String>,
    seen_ids: &mut HashSet<String>,
    diagnostics: &mut Vec<NativeDiagnostic>,
    strict_xsd: bool,
) {
    let raw_name = String::from_utf8_lossy(e.name().as_ref()).to_string();
    let lname = local_name(e.name().as_ref());
    let is_namespaced_custom = raw_name.contains(':');

    if strict_xsd && !xsd_elements.is_empty() && !xsd_elements.contains(&lname) && !is_namespaced_custom {
        diagnostics.push(NativeDiagnostic {
            severity: "error".to_string(),
            line,
            column: col,
            element: raw_name.clone(),
            rule_id: "XSD-UNDECLARED-EL".to_string(),
            message: format!("Element <{}> is not declared in the active XSD schema.", raw_name),
            suggestion: "Use a schema-defined element or import the authorized schema profile.".to_string(),
        });
    }

    let mut attrs: HashMap<String, String> = HashMap::new();
    for a in e.attributes().flatten() {
        attrs.insert(
            String::from_utf8_lossy(a.key.as_ref()).to_string(),
            String::from_utf8_lossy(&a.value).to_string(),
        );
    }

    let required_by_core: &[&str] = match lname.as_str() {
        "book" | "chapter" | "section" | "block" | "group" | "procedure" | "table" => &["id", "code"],
        "safety" => &["id", "code", "level"],
        "figure" => &["id", "code", "asset-id"],
        "ref" => &["placement-id", "target-id", "mode"],
        "xref" => &["target"],
        "var" => &["name"],
        _ => &[],
    };
    for req in required_by_core {
        if attrs.get(*req).map(|v| v.trim().is_empty()).unwrap_or(true) {
            diagnostics.push(NativeDiagnostic {
                severity: "error".to_string(),
                line,
                column: col,
                element: raw_name.clone(),
                rule_id: "XSD-REQ-ATTR".to_string(),
                message: format!("Element <{}> is missing required attribute \"{}\".", raw_name, req),
                suggestion: format!("Add {}=\"...\" to <{}>.", req, raw_name),
            });
        }
    }

    if let Some(id_val) = attrs.get("id") {
        if !is_uuid_like(id_val) {
            diagnostics.push(NativeDiagnostic {
                severity: "warning".to_string(),
                line,
                column: col,
                element: raw_name.clone(),
                rule_id: "XSD-UUID-FMT".to_string(),
                message: format!("Attribute id=\"{}\" on <{}> is not a standard UUID.", id_val, raw_name),
                suggestion: "Assign a UUID v4 identifier (or preserve mapped legacy ID).".to_string(),
            });
        }
        if !seen_ids.insert(id_val.clone()) && !attrs.contains_key("placement-id") {
            diagnostics.push(NativeDiagnostic {
                severity: "error".to_string(),
                line,
                column: col,
                element: raw_name.clone(),
                rule_id: "XSD-DUP-ID".to_string(),
                message: format!("Duplicate identifier id=\"{}\" found on <{}>.", id_val, raw_name),
                suggestion: "Ensure each element has a unique id or add a distinct placement-id.".to_string(),
            });
        }
    }

    if let Some(code_val) = attrs.get("code") {
        if !is_human_code(code_val) {
            diagnostics.push(NativeDiagnostic {
                severity: "warning".to_string(),
                line,
                column: col,
                element: raw_name.clone(),
                rule_id: "XSD-CODE-FMT".to_string(),
                message: format!("Code \"{}\" on <{}> does not match ITL-XX-000000.", code_val, raw_name),
                suggestion: "Use allocated human-readable code format ITL-XX-000000.".to_string(),
            });
        }
    }

    if lname == "safety" {
        if let Some(lvl) = attrs.get("level") {
            let valid = ["DANGER", "WARNING", "CAUTION", "NOTICE", "NOTE", "TIP"];
            if !valid.contains(&lvl.as_str()) {
                diagnostics.push(NativeDiagnostic {
                    severity: "error".to_string(),
                    line,
                    column: col,
                    element: raw_name,
                    rule_id: "XSD-SAFETY-ENUM".to_string(),
                    message: format!("Invalid safety level \"{}\".", lvl),
                    suggestion: "Use one of: DANGER, WARNING, CAUTION, NOTICE, NOTE, TIP.".to_string(),
                });
            }
        }
    }
}

/// Dual-tier native offline validator:
/// 1. Always blocks XXE/entity bombs/external URIs via `inspect_xml_security`.
/// 2. Uses `libxml2` (`xmllint --noout --nonet`) when bundled/installed for FULL W3C XSD 1.0,
///    DTD, and Relax NG validation (`full_standards_available: true`).
/// 3. Falls back transparently to `quick-xml` structural profile checks (`full_standards_available: false`)
///    — never misrepresenting subset checks as full W3C standards compliance.
pub fn validate_xml_native(xml: &str, xsd_opt: Option<&str>) -> NativeValidationReport {
    if let Err(err) = inspect_xml_security(xml) {
        return NativeValidationReport {
            ok: false,
            engine: "itl-security-guard".to_string(),
            schema_mode: "blocked".to_string(),
            full_standards_available: false,
            element_count: 0,
            diagnostics: vec![NativeDiagnostic {
                severity: "error".to_string(),
                line: 1,
                column: 1,
                element: "document".to_string(),
                rule_id: "SEC-XXE-GUARD".to_string(),
                message: err.to_string(),
                suggestion: "Remove DOCTYPE/ENTITY/XInclude/unsafe XSLT directives before importing.".to_string(),
            }],
        };
    }

    if let Some(xsd) = xsd_opt {
        if let Some(bin) = find_xmllint_binary() {
            if let Ok(full_report) = run_xmllint_validation(&bin, xml, xsd, "xsd") {
                return full_report;
            }
        }
    }

    let mut diagnostics = Vec::new();
    let mut xsd_elements = HashSet::new();
    let schema_mode = if let Some(xsd) = xsd_opt {
        let (els, warns) = parse_xsd_profile(xsd);
        xsd_elements = els;
        for w in warns {
            diagnostics.push(NativeDiagnostic {
                severity: "error".to_string(),
                line: 1,
                column: 1,
                element: "xs:schema".to_string(),
                rule_id: "SEC-EXT-SCHEMA".to_string(),
                message: w,
                suggestion: "Use approved local relative schema files inside the workspace catalog.".to_string(),
            });
        }
        "xsd-subset"
    } else {
        "well-formed"
    };

    let mut reader = Reader::from_str(xml);
    let mut buf = Vec::new();
    let mut element_count = 0usize;
    let mut seen_ids = HashSet::new();
    let strict_xsd = xsd_opt.is_some();

    loop {
        let pos = reader.buffer_position() as usize;
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(ref e)) | Ok(Event::Empty(ref e)) => {
                element_count += 1;
                let (line, col) = byte_offset_to_line_col(xml, pos);
                check_start_element(e, line, col, &xsd_elements, &mut seen_ids, &mut diagnostics, strict_xsd);
            }
            Ok(Event::Eof) => break,
            Err(e) => {
                let (line, col) = byte_offset_to_line_col(xml, reader.buffer_position() as usize);
                diagnostics.push(NativeDiagnostic {
                    severity: "error".to_string(),
                    line,
                    column: col,
                    element: "xml".to_string(),
                    rule_id: "XML-WELLFORMED".to_string(),
                    message: e.to_string(),
                    suggestion: "Check matching opening/closing tags and properly escaped attributes.".to_string(),
                });
                break;
            }
            _ => {}
        }
        buf.clear();
    }

    let has_errors = diagnostics.iter().any(|d| d.severity == "error");
    NativeValidationReport {
        ok: !has_errors,
        engine: "itl-native-quick-xml".to_string(),
        schema_mode: schema_mode.to_string(),
        full_standards_available: false,
        element_count,
        diagnostics,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const MINI_XSD: &str = r#"<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema">
      <xs:element name="book"/><xs:element name="title"/><xs:element name="safety"/>
      <xs:element name="hazard"/><xs:element name="avoidance"/>
    </xs:schema>"#;

    #[test]
    fn test_native_validator_accepts_valid_and_rejects_errors() {
        let valid = r#"<book id="11111111-1111-4111-8111-000000000001" code="ITL-BK-000001"><title>Ok</title><safety id="22222222-2222-4222-8222-000000000001" code="ITL-WRN-000001" level="WARNING"><hazard>H</hazard><avoidance>A</avoidance></safety></book>"#;
        assert!(validate_xml_native(valid, Some(MINI_XSD)).ok);

        let bad_level = r#"<book id="11111111-1111-4111-8111-000000000001" code="ITL-BK-000001"><safety id="22222222-2222-4222-8222-000000000001" code="ITL-WRN-000001" level="EXTREME"/></book>"#;
        let r = validate_xml_native(bad_level, Some(MINI_XSD));
        assert!(!r.ok);
        assert!(r.diagnostics.iter().any(|d| d.rule_id == "XSD-SAFETY-ENUM"));

        let xxe = r#"<!DOCTYPE foo [<!ENTITY x SYSTEM "file:///etc/passwd">]><book/>"#;
        let r_xxe = validate_xml_native(xxe, Some(MINI_XSD));
        assert!(!r_xxe.ok);
        assert!(r_xxe.diagnostics.iter().any(|d| d.rule_id == "SEC-XXE-GUARD"));

        assert!(resolve_local_catalog_path("https://evil.example/a.xsd").is_err());
        assert!(resolve_local_catalog_path("../escape.xsd").is_err());
        assert!(resolve_local_catalog_path("schemas/itl-core-v0.1.xsd").is_ok());
    }
}
