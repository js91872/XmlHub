use quick_xml::events::Event;
use quick_xml::Reader;
use serde::Serialize;

use crate::security::inspect_xml_security;

#[derive(Debug, Serialize)]
pub struct ValidationSummary {
    pub ok: bool,
    pub errors: Vec<String>,
    pub element_count: usize,
}

/// XXE-safe XML well-formedness check powered by quick-xml.
pub fn validate_xml(xml: &str) -> ValidationSummary {
    if let Err(err) = inspect_xml_security(xml) {
        return ValidationSummary {
            ok: false,
            errors: vec![err.to_string()],
            element_count: 0,
        };
    }

    let mut reader = Reader::from_str(xml);
    let mut buf = Vec::new();
    let mut errors = Vec::new();
    let mut element_count = 0usize;

    loop {
        match reader.read_event_into(&mut buf) {
            Ok(Event::Start(_)) | Ok(Event::Empty(_)) => {
                element_count += 1;
            }
            Ok(Event::Eof) => break,
            Err(e) => {
                errors.push(format!("XML parse error at position {}: {}", reader.buffer_position(), e));
                break;
            }
            _ => {}
        }
        buf.clear();
    }

    ValidationSummary {
        ok: errors.is_empty(),
        errors,
        element_count,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_valid_and_malformed_xml() {
        let ok = validate_xml("<book><title>Test</title><para>Hi</para></book>");
        assert!(ok.ok);
        assert_eq!(ok.element_count, 3);

        let bad = validate_xml("<book><title>Test</book>");
        assert!(!bad.ok);
    }
}
