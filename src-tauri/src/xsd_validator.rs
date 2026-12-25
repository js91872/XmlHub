use quick_xml::events::{BytesStart, Event};
use quick_xml::Reader;
use serde::{Deserialize, Serialize};
use std::collections::{HashMap, HashSet};
use std::io::Read;
use std::path::{Path, PathBuf};
use std::process::{Command, Stdio};
use std::time::{Duration, Instant};

use crate::security::{inspect_xml_security, validate_relative_path};

const VALIDATION_TIMEOUT_SECS: u64 = 15;
const MAX_STDERR_BYTES: usize = 256 * 1024;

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

#[derive(Debug, Clone, Deserialize)]
pub struct LocalSchemaFile {
    pub relative_path: String,
    pub content: String,
}

#[derive(Debug, Serialize)]
pub struct NativeValidationReport {
    pub ok: bool,
    pub engine: String,                 // "libxml2-xmllint" | "itl-native-quick-xml" | "itl-security-guard"
    pub schema_mode: String,            // "xsd" | "dtd" | "relaxng" | "xsd-subset" | "well-formed" | "blocked"
    pub full_standards_available: bool, // true ONLY when bundled libxml2/xmllint executed real W3C validation
    pub element_count: usize,
    pub diagnostics: Vec<NativeDiagnostic>,
}

#[derive(Debug, Serialize)]
pub struct ValidatorStatus {
    pub full_standards_available: bool,
    pub engine: String,
    pub source: String, // "bundled-resource" | "unavailable"
}

struct TempDirGuard(PathBuf);

impl Drop for TempDirGuard {
    fn drop(&mut self) {
        let _ = std::fs::remove_dir_all(&self.0);
    }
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

/// Validates a local XML catalog or schema dependency path strictly inside an authorized folder.
pub fn resolve_local_catalog_path(path: &str) -> Result<String, String> {
    let trimmed = path.trim();
    let lower = trimmed.to_ascii_lowercase();
    if lower.starts_with("http://")
        || lower.starts_with("https://")
        || lower.starts_with("ftp://")
        || lower.starts_with("file://")
    {
        return Err(format!("Blocked unauthorized external schema/catalog URI: {}", trimmed));
    }
    validate_relative_path(trimmed).map_err(|e| e.to_string())?;
    Ok(trimmed.to_string())
}

/// Blocks unsafe directives and unauthorized external resource references inside imported schemas.
/// Allows standard `xmlns` and `targetNamespace` URIs while rejecting external `schemaLocation`,
/// `href`, `<!ENTITY>`, `xi:include`, `xsl:result-document`, and `..` path traversal.
pub fn validate_schema_security(schema_content: &str, mode: &str) -> Result<(), String> {
    let upper = schema_content.to_ascii_uppercase();
    if upper.contains("<!ENTITY") {
        return Err("Schema blocked: <!ENTITY> declarations are prohibited.".to_string());
    }
    if upper.contains("XI:INCLUDE") || upper.contains("XSL:RESULT-DOCUMENT") {
        return Err("Schema blocked: unsafe external inclusion directive detected.".to_string());
    }
    if mode != "dtd" {
        let mut reader = Reader::from_str(schema_content);
        let mut buf = Vec::new();
        loop {
            match reader.read_event_into(&mut buf) {
                Ok(Event::Start(ref e)) | Ok(Event::Empty(ref e)) => {
                    let lname = local_name(e.name().as_ref());
                    if matches!(lname.as_str(), "import" | "include" | "redefine" | "override" | "externalRef") {
                        for attr in e.attributes().flatten() {
                            let aname = local_name(attr.key.as_ref());
                            if matches!(aname.as_str(), "schemaLocation" | "href") {
                                let loc = String::from_utf8_lossy(&attr.value).to_string();
                                resolve_local_catalog_path(&loc)?;
                            }
                        }
                    }
                }
                Ok(Event::Eof) => break,
                Err(e) => {
                    return Err(format!("Malformed schema XML: {}", e));
                }
                _ => {}
            }
            buf.clear();
        }
    } else if upper.contains("SYSTEM ") || upper.contains("PUBLIC ") {
        return Err("DTD blocked: external SYSTEM/PUBLIC references are prohibited.".to_string());
    }
    Ok(())
}

/// Resolves `xmllint` STRICTLY from the trusted application resource directory.
/// Never falls back to arbitrary PATH or cwd binaries in production builds, preventing
/// executable substitution attacks.
pub fn find_bundled_xmllint(resource_dir: Option<&Path>) -> Option<PathBuf> {
    let exe_names: &[&str] = if cfg!(windows) {
        &["xmllint.exe", "xmllint"]
    } else {
        &["xmllint"]
    };

    if let Some(dir) = resource_dir {
        for sub in ["resources/bin", "bin"] {
            for name in exe_names {
                let candidate = dir.join(sub).join(name);
                if candidate.is_file() {
                    return Some(candidate);
                }
            }
        }
    }

    // Check next to running executable (standard Tauri Windows resource layout)
    if let Ok(current_exe) = std::env::current_exe() {
        if let Some(parent) = current_exe.parent() {
            for sub in ["resources/bin", "bin"] {
                for name in exe_names {
                    let candidate = parent.join(sub).join(name);
                    if candidate.is_file() {
                        return Some(candidate);
                    }
                }
            }
        }
    }

    None
}

pub fn get_validator_status(resource_dir: Option<&Path>) -> ValidatorStatus {
    if find_bundled_xmllint(resource_dir).is_some() {
        ValidatorStatus {
            full_standards_available: true,
            engine: "libxml2-xmllint".to_string(),
            source: "bundled-resource".to_string(),
        }
    } else {
        ValidatorStatus {
            full_standards_available: false,
            engine: "itl-native-quick-xml".to_string(),
            source: "unavailable".to_string(),
        }
    }
}

fn read_capped(reader: Option<impl Read>, max_bytes: usize) -> String {
    let Some(mut r) = reader else {
        return String::new();
    };
    let mut buf = Vec::new();
    let _ = r.by_ref().take(max_bytes as u64).read_to_end(&mut buf);
    String::from_utf8_lossy(&buf).to_string()
}

/// Runs hardened bundled `xmllint --noout --nonet` inside an isolated temporary directory
/// with execution timeout, disabled system XML catalogs, no shell interpolation,
/// and guaranteed RAII temp cleanup.
fn run_xmllint_validation(
    bin: &Path,
    xml: &str,
    schema_content: &str,
    mode: &str, // "xsd" | "dtd" | "relaxng" | "well-formed"
    local_imports: Option<&[LocalSchemaFile]>,
) -> Result<NativeValidationReport, String> {
    if !bin.is_file() {
        return Err("Bundled xmllint executable not found.".to_string());
    }

    let tmp_path = std::env::temp_dir().join(format!("itl-val-{}", uuid::Uuid::new_v4()));
    std::fs::create_dir_all(&tmp_path).map_err(|e| e.to_string())?;
    let _guard = TempDirGuard(tmp_path.clone());

    let xml_path = tmp_path.join("doc.xml");
    std::fs::write(&xml_path, xml).map_err(|e| e.to_string())?;

    // Write authorized local schema imports strictly within the isolated temp folder
    if let Some(files) = local_imports {
        for f in files {
            let safe_rel = resolve_local_catalog_path(&f.relative_path)?;
            validate_schema_security(&f.content, mode)?;
            let target = tmp_path.join(&safe_rel);
            if let Some(parent) = target.parent() {
                std::fs::create_dir_all(parent).map_err(|e| e.to_string())?;
            }
            std::fs::write(&target, &f.content).map_err(|e| e.to_string())?;
        }
    }

    let mut cmd = Command::new(bin);
    cmd.current_dir(&tmp_path);
    cmd.env("XML_CATALOG_FILES", "");
    cmd.args(["--noout", "--nonet"]);

    if mode != "well-formed" {
        let schema_ext = match mode {
            "dtd" => "dtd",
            "relaxng" => "rng",
            _ => "xsd",
        };
        let schema_path = tmp_path.join(format!("schema.{}", schema_ext));
        std::fs::write(&schema_path, schema_content).map_err(|e| e.to_string())?;
        let flag = match mode {
            "dtd" => "--dtdvalid",
            "relaxng" => "--relaxng",
            _ => "--schema",
        };
        cmd.arg(flag).arg(&schema_path);
    }

    cmd.arg(&xml_path);
    cmd.stdin(Stdio::null())
        .stdout(Stdio::null())
        .stderr(Stdio::piped());

    // Ensure bundled runtime DLLs next to xmllint.exe resolve cleanly on Windows
    if let Some(bin_dir) = bin.parent() {
        cmd.env("PATH", bin_dir);
    }

    #[cfg(windows)]
    {
        use std::os::windows::process::CommandExt;
        cmd.creation_flags(0x0800_0000); // CREATE_NO_WINDOW
    }

    let mut child = cmd.spawn().map_err(|e| format!("Failed to start bundled xmllint: {}", e))?;
    let deadline = Instant::now() + Duration::from_secs(VALIDATION_TIMEOUT_SECS);
    let status = loop {
        match child.try_wait() {
            Ok(Some(st)) => break st,
            Ok(None) => {
                if Instant::now() >= deadline {
                    let _ = child.kill();
                    let _ = child.wait();
                    return Err(format!("Validation timed out after {} seconds.", VALIDATION_TIMEOUT_SECS));
                }
                std::thread::sleep(Duration::from_millis(25));
            }
            Err(e) => {
                let _ = child.kill();
                return Err(format!("Error waiting for validator: {}", e));
            }
        }
    };

    let stderr = read_capped(child.stderr.take(), MAX_STDERR_BYTES);
    let ok = status.success();
    let mut diagnostics = Vec::new();
    if !ok {
        for raw_line in stderr.lines() {
            let trimmed = raw_line.trim();
            if trimmed.is_empty()
                || trimmed.ends_with("fails to validate")
                || trimmed.ends_with("validates")
            {
                continue;
            }
            let line_num = trimmed
                .split(':')
                .nth(1)
                .and_then(|s| s.parse::<usize>().ok())
                .unwrap_or(1);
            let element = trimmed
                .split("element ")
                .nth(1)
                .and_then(|s| s.split(':').next())
                .map(|s| s.trim().to_string())
                .unwrap_or_else(|| "xml".to_string());
            diagnostics.push(NativeDiagnostic {
                severity: "error".to_string(),
                line: line_num,
                column: 1,
                element,
                rule_id: format!("LIBXML2-{}", mode.to_ascii_uppercase().replace('-', "")),
                message: trimmed.to_string(),
                suggestion: "Correct the XML element, ordering, or attribute values to satisfy the active schema.".to_string(),
            });
        }
        if diagnostics.is_empty() {
            diagnostics.push(NativeDiagnostic {
                severity: "error".to_string(),
                line: 1,
                column: 1,
                element: "xml".to_string(),
                rule_id: format!("LIBXML2-{}", mode.to_ascii_uppercase().replace('-', "")),
                message: format!("Validation failed with exit code {:?}.", status.code()),
                suggestion: "Check schema syntax and document structure.".to_string(),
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

/// Dual-tier native offline validator with trusted resource resolution:
/// 1. Always blocks XXE/entity bombs/external URIs in both XML and schema.
/// 2. Uses bundled `libxml2`/`xmllint --noout --nonet` from trusted Tauri `resource_dir`
///    for FULL W3C XSD 1.0, DTD, and Relax NG validation (`full_standards_available: true`).
/// 3. Falls back transparently to `quick-xml` structural profile checks (`full_standards_available: false`)
///    when bundled `xmllint` is absent — never misrepresenting subset checks as full W3C compliance.
pub fn validate_xml_native_with_options(
    xml: &str,
    schema_opt: Option<&str>,
    mode_opt: Option<&str>,
    resource_dir: Option<&Path>,
    local_imports: Option<&[LocalSchemaFile]>,
) -> NativeValidationReport {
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
                suggestion: "Remove DOCTYPE/ENTITY/XInclude/unsafe XSLT directives before validating.".to_string(),
            }],
        };
    }

    let mode = match mode_opt.unwrap_or("xsd") {
        "dtd" => "dtd",
        "relaxng" => "relaxng",
        "well-formed" => "well-formed",
        _ => {
            if schema_opt.is_some() {
                "xsd"
            } else {
                "well-formed"
            }
        }
    };

    if let Some(schema) = schema_opt {
        if mode != "well-formed" {
            if let Err(sec_err) = validate_schema_security(schema, mode) {
                return NativeValidationReport {
                    ok: false,
                    engine: "itl-security-guard".to_string(),
                    schema_mode: "blocked".to_string(),
                    full_standards_available: find_bundled_xmllint(resource_dir).is_some(),
                    element_count: 0,
                    diagnostics: vec![NativeDiagnostic {
                        severity: "error".to_string(),
                        line: 1,
                        column: 1,
                        element: "schema".to_string(),
                        rule_id: "SEC-EXT-SCHEMA".to_string(),
                        message: sec_err,
                        suggestion: "Use approved local relative schema files with no external URIs or entity declarations.".to_string(),
                    }],
                };
            }
        }
    }

    if let Some(bin) = find_bundled_xmllint(resource_dir) {
        let schema_str = schema_opt.unwrap_or("");
        if mode == "well-formed" || !schema_str.trim().is_empty() {
            match run_xmllint_validation(&bin, xml, schema_str, mode, local_imports) {
                Ok(report) => return report,
                Err(err) => {
                    return NativeValidationReport {
                        ok: false,
                        engine: "libxml2-xmllint".to_string(),
                        schema_mode: mode.to_string(),
                        full_standards_available: false,
                        element_count: 0,
                        diagnostics: vec![NativeDiagnostic {
                            severity: "error".to_string(),
                            line: 1,
                            column: 1,
                            element: "validator".to_string(),
                            rule_id: "LIBXML2-EXEC-ERR".to_string(),
                            message: err,
                            suggestion: "Verify the bundled validation resources are intact.".to_string(),
                        }],
                    };
                }
            }
        }
    }

    // Tier 1 fallback: pure-Rust quick-xml structural subset validator (clearly marked!)
    let mut diagnostics = Vec::new();
    let mut xsd_elements = HashSet::new();
    let fallback_mode = if let Some(xsd) = schema_opt {
        if mode == "xsd" {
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
            diagnostics.push(NativeDiagnostic {
                severity: "warning".to_string(),
                line: 1,
                column: 1,
                element: "validator".to_string(),
                rule_id: "VALIDATOR-UNAVAILABLE".to_string(),
                message: format!(
                    "Bundled libxml2/xmllint engine is unavailable; {} validation could not be executed. Only well-formedness was checked.",
                    mode.to_ascii_uppercase()
                ),
                suggestion: "Install the packaged ITL XML Studio build containing resources/bin/xmllint.exe.".to_string(),
            });
            "well-formed"
        }
    } else {
        "well-formed"
    };

    let mut reader = Reader::from_str(xml);
    let mut buf = Vec::new();
    let mut element_count = 0usize;
    let mut seen_ids = HashSet::new();
    let strict_xsd = schema_opt.is_some() && mode == "xsd";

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
        schema_mode: fallback_mode.to_string(),
        full_standards_available: false,
        element_count,
        diagnostics,
    }
}

/// Convenience wrapper preserving the Phase 5 signature.
pub fn validate_xml_native(xml: &str, xsd_opt: Option<&str>) -> NativeValidationReport {
    validate_xml_native_with_options(xml, xsd_opt, Some("xsd"), None, None)
}

#[cfg(test)]
mod tests {
    use super::*;

    const STRICT_XSD: &str = r#"<?xml version="1.0" encoding="UTF-8"?>
<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema">
  <xs:simpleType name="SafetyLevelType">
    <xs:restriction base="xs:string">
      <xs:enumeration value="DANGER"/>
      <xs:enumeration value="WARNING"/>
      <xs:enumeration value="CAUTION"/>
      <xs:enumeration value="NOTICE"/>
      <xs:enumeration value="NOTE"/>
      <xs:enumeration value="TIP"/>
    </xs:restriction>
  </xs:simpleType>
  <xs:element name="book">
    <xs:complexType>
      <xs:sequence>
        <xs:element name="title" type="xs:string"/>
        <xs:element name="safety">
          <xs:complexType>
            <xs:sequence>
              <xs:element name="hazard" type="xs:string"/>
              <xs:element name="avoidance" type="xs:string"/>
            </xs:sequence>
            <xs:attribute name="id" type="xs:string" use="required"/>
            <xs:attribute name="code" type="xs:string" use="required"/>
            <xs:attribute name="level" type="SafetyLevelType" use="required"/>
          </xs:complexType>
        </xs:element>
      </xs:sequence>
      <xs:attribute name="id" type="xs:string" use="required"/>
      <xs:attribute name="code" type="xs:string" use="required"/>
    </xs:complexType>
  </xs:element>
</xs:schema>"#;

    const MINI_DTD: &str = r#"<!ELEMENT book (title, para+)>
<!ELEMENT title (#PCDATA)>
<!ELEMENT para (#PCDATA)>
<!ATTLIST book id CDATA #REQUIRED code CDATA #REQUIRED>"#;

    const MINI_RNG: &str = r#"<element name="book" xmlns="http://relaxng.org/ns/structure/1.0">
  <attribute name="id"/>
  <attribute name="code"/>
  <element name="title"><text/></element>
</element>"#;

    const VALID_XSD_DOC: &str = r#"<book id="11111111-1111-4111-8111-000000000001" code="ITL-BK-000001"><title>Ok</title><safety id="22222222-2222-4222-8222-000000000001" code="ITL-WRN-000001" level="WARNING"><hazard>H</hazard><avoidance>A</avoidance></safety></book>"#;

    #[test]
    fn test_subset_and_security_guards() {
        let missing_dir = Path::new("definitely-missing-resource-dir");
        let r_ok = validate_xml_native_with_options(VALID_XSD_DOC, Some(STRICT_XSD), Some("xsd"), Some(missing_dir), None);
        assert!(r_ok.ok);
        assert!(!r_ok.full_standards_available);
        assert_eq!(r_ok.engine, "itl-native-quick-xml");

        let bad_level = r#"<book id="11111111-1111-4111-8111-000000000001" code="ITL-BK-000001"><title>T</title><safety id="22222222-2222-4222-8222-000000000001" code="ITL-WRN-000001" level="EXTREME"><hazard>H</hazard><avoidance>A</avoidance></safety></book>"#;
        let r_bad = validate_xml_native_with_options(bad_level, Some(STRICT_XSD), Some("xsd"), Some(missing_dir), None);
        assert!(!r_bad.ok);
        assert!(r_bad.diagnostics.iter().any(|d| d.rule_id == "XSD-SAFETY-ENUM"));

        let xxe = r#"<!DOCTYPE foo [<!ENTITY x SYSTEM "file:///etc/passwd">]><book/>"#;
        let r_xxe = validate_xml_native_with_options(xxe, Some(STRICT_XSD), Some("xsd"), Some(missing_dir), None);
        assert!(!r_xxe.ok);
        assert!(r_xxe.diagnostics.iter().any(|d| d.rule_id == "SEC-XXE-GUARD"));

        let evil_schema = r#"<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"><xs:import schemaLocation="https://evil.example/a.xsd"/></xs:schema>"#;
        let r_evil = validate_xml_native_with_options(VALID_XSD_DOC, Some(evil_schema), Some("xsd"), Some(missing_dir), None);
        assert!(!r_evil.ok);
        assert!(r_evil.diagnostics.iter().any(|d| d.rule_id == "SEC-EXT-SCHEMA"));

        assert!(resolve_local_catalog_path("https://evil.example/a.xsd").is_err());
        assert!(resolve_local_catalog_path("file:///etc/passwd").is_err());
        assert!(resolve_local_catalog_path("../escape.xsd").is_err());
        assert!(resolve_local_catalog_path("schemas/itl-core-v0.1.xsd").is_ok());
    }

    #[test]
    fn test_bundled_libxml2_xsd_dtd_rng_integration() {
        let res_dir = Path::new(env!("CARGO_MANIFEST_DIR"));
        if find_bundled_xmllint(Some(res_dir)).is_none() {
            // Only enforce bundled xmllint execution when packaged resources are present (always true in CI).
            assert!(!get_validator_status(Some(res_dir)).full_standards_available);
            return;
        }

        // XSD 1.0 valid & invalid (including enum + wrong sequence order that subset checks miss!)
        let xsd_ok = validate_xml_native_with_options(VALID_XSD_DOC, Some(STRICT_XSD), Some("xsd"), Some(res_dir), None);
        assert!(xsd_ok.ok, "expected valid XSD: {:?}", xsd_ok.diagnostics);
        assert!(xsd_ok.full_standards_available);
        assert_eq!(xsd_ok.engine, "libxml2-xmllint");

        let bad_order = r#"<book id="11111111-1111-4111-8111-000000000001" code="ITL-BK-000001"><safety id="22222222-2222-4222-8222-000000000001" code="ITL-WRN-000001" level="WARNING"><hazard>H</hazard><avoidance>A</avoidance></safety><title>Out of order</title></book>"#;
        let xsd_bad = validate_xml_native_with_options(bad_order, Some(STRICT_XSD), Some("xsd"), Some(res_dir), None);
        assert!(!xsd_bad.ok);
        assert!(xsd_bad.full_standards_available);

        let bad_enum = r#"<book id="11111111-1111-4111-8111-000000000001" code="ITL-BK-000001"><title>T</title><safety id="22222222-2222-4222-8222-000000000001" code="ITL-WRN-000001" level="EXTREME"><hazard>H</hazard><avoidance>A</avoidance></safety></book>"#;
        let xsd_enum = validate_xml_native_with_options(bad_enum, Some(STRICT_XSD), Some("xsd"), Some(res_dir), None);
        assert!(!xsd_enum.ok);

        // DTD valid & invalid
        let dtd_ok_doc = r#"<book id="11111111-1111-4111-8111-000000000001" code="ITL-BK-000001"><title>Hi</title><para>Body</para></book>"#;
        assert!(validate_xml_native_with_options(dtd_ok_doc, Some(MINI_DTD), Some("dtd"), Some(res_dir), None).ok);
        let dtd_bad_doc = r#"<book id="11111111-1111-4111-8111-000000000001" code="ITL-BK-000001"><title>Missing para</title></book>"#;
        assert!(!validate_xml_native_with_options(dtd_bad_doc, Some(MINI_DTD), Some("dtd"), Some(res_dir), None).ok);

        // Relax NG valid & invalid
        let rng_ok_doc = r#"<book id="11111111-1111-4111-8111-000000000001" code="ITL-BK-000001"><title>RNG OK</title></book>"#;
        assert!(validate_xml_native_with_options(rng_ok_doc, Some(MINI_RNG), Some("relaxng"), Some(res_dir), None).ok);
        let rng_bad_doc = r#"<book id="11111111-1111-4111-8111-000000000001"><title>Missing code</title></book>"#;
        assert!(!validate_xml_native_with_options(rng_bad_doc, Some(MINI_RNG), Some("relaxng"), Some(res_dir), None).ok);

        // Malformed schema must fail
        let bad_schema = r#"<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"><unclosed>"#;
        assert!(!validate_xml_native_with_options(VALID_XSD_DOC, Some(bad_schema), Some("xsd"), Some(res_dir), None).ok);

        // Authorized local xs:include must resolve offline inside isolated temp dir
        let common_xsd = r#"<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"><xs:simpleType name="NonEmptyStr"><xs:restriction base="xs:string"><xs:minLength value="1"/></xs:restriction></xs:simpleType></xs:schema>"#;
        let root_xsd = r#"<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"><xs:include schemaLocation="common.xsd"/><xs:element name="note" type="NonEmptyStr"/></xs:schema>"#;
        let local_files = [LocalSchemaFile {
            relative_path: "common.xsd".to_string(),
            content: common_xsd.to_string(),
        }];
        let inc_ok = validate_xml_native_with_options("<note>Hello</note>", Some(root_xsd), Some("xsd"), Some(res_dir), Some(&local_files));
        assert!(inc_ok.ok, "expected local xs:include valid: {:?}", inc_ok.diagnostics);
        let inc_bad = validate_xml_native_with_options("<note></note>", Some(root_xsd), Some("xsd"), Some(res_dir), Some(&local_files));
        assert!(!inc_bad.ok);
    }
}
