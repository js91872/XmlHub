use thiserror::Error;

#[derive(Debug, Error)]
pub enum SecurityError {
    #[error("Path traversal rejected: {0}")]
    PathTraversal(String),
    #[error("Absolute path rejected: {0}")]
    AbsolutePath(String),
    #[error("Unsafe XML directive blocked: {0}")]
    UnsafeXml(String),
}

/// Validates that an archive or asset path is strictly relative without `..` segments or null bytes.
pub fn validate_relative_path(path: &str) -> Result<(), SecurityError> {
    if path.is_empty() || path.contains('\0') {
        return Err(SecurityError::PathTraversal(path.to_string()));
    }
    let norm = path.replace('\\', "/");
    if norm.starts_with('/') || (norm.len() >= 2 && norm.as_bytes()[1] == b':') {
        return Err(SecurityError::AbsolutePath(path.to_string()));
    }
    if norm.split('/').any(|seg| seg == "..") {
        return Err(SecurityError::PathTraversal(path.to_string()));
    }
    Ok(())
}

/// Blocks XXE, external DTD references, and entity expansion attacks before XML parsing.
pub fn inspect_xml_security(xml: &str) -> Result<(), SecurityError> {
    let upper = xml.to_ascii_uppercase();
    if upper.contains("<!ENTITY") {
        return Err(SecurityError::UnsafeXml(
            "<!ENTITY> declarations are prohibited (XXE/entity-bomb protection).".to_string(),
        ));
    }
    if upper.contains("<!DOCTYPE") && (upper.contains("SYSTEM") || upper.contains("PUBLIC") || upper.contains('[')) {
        return Err(SecurityError::UnsafeXml(
            "External DTD or internal DTD subsets are prohibited.".to_string(),
        ));
    }
    if upper.contains("XSL:RESULT-DOCUMENT") || upper.contains("XI:INCLUDE") {
        return Err(SecurityError::UnsafeXml(
            "External inclusion directives are prohibited.".to_string(),
        ));
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_path_traversal_and_xxe_guards() {
        assert!(validate_relative_path("../../etc/passwd").is_err());
        assert!(validate_relative_path("C:\\Windows\\cmd.exe").is_err());
        assert!(validate_relative_path("xml/ITL-CH-000001/r1.xml").is_ok());

        let xxe = r#"<!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><a/>"#;
        assert!(inspect_xml_security(xxe).is_err());
        assert!(inspect_xml_security("<section><title>Safe</title></section>").is_ok());
    }
}
