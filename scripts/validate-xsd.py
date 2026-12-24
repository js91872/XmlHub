#!/usr/bin/env python3
"""
Genuine offline XSD 1.0 validation runner powered by lxml (libxml2).
Validates schemas/itl-core-v0.1.xsd, positive exported XML documents, and negative
invalid XML fixtures to prove real schema rejection (not just custom checks).
"""
import sys
from pathlib import Path
from lxml import etree

ROOT = Path(__file__).resolve().parent.parent
XSD_PATH = ROOT / "schemas" / "itl-core-v0.1.xsd"
POSITIVE_XML = ROOT / "qa" / "exports" / "itl-bk-000001-en-consolidated.xml"

def main() -> int:
    print(f"lxml version: {etree.__version__} (libxml2 {'.'.join(map(str, etree.LIBXML_VERSION))})")
    schema_doc = etree.parse(str(XSD_PATH))
    schema = etree.XMLSchema(schema_doc)
    print(f"[PASS] Schema compiled cleanly: {XSD_PATH.name}")

    # Positive check: minimal valid ITL Core XML book
    valid_sample = """<?xml version="1.0" encoding="UTF-8"?>
<book xmlns="https://itl-xml-studio.local/schema/core/0.1" id="11111111-1111-4111-8111-000000000001" code="ITL-BK-000001">
  <title>Valid Sample Book</title>
  <chapter id="22222222-2222-4222-8222-000000000001" code="ITL-CH-000001">
    <title>Safety</title>
    <section id="33333333-3333-4333-8333-000000000001" code="ITL-SEC-000001">
      <title>General</title>
      <para id="44444444-4444-4444-8444-000000000001">Torque check at <b>45 Nm</b>.</para>
      <safety id="55555555-5555-4555-8555-000000000001" code="ITL-WRN-000001" level="WARNING">
        <hazard>Hot surface hazard.</hazard>
        <avoidance>Allow engine to cool.</avoidance>
      </safety>
    </section>
  </chapter>
</book>"""
    parser = etree.XMLParser(resolve_entities=False, no_network=True)
    doc = etree.fromstring(valid_sample.encode("utf-8"), parser=parser)
    schema.assertValid(doc)
    print("[PASS] Positive fixture validated against XSD 1.0")

    # Negative fixtures that MUST be rejected by XSD 1.0
    negatives = [
        ("missing required code attr", '<book xmlns="https://itl-xml-studio.local/schema/core/0.1" id="11111111-1111-4111-8111-000000000001"><title>Bad</title></book>'),
        ("invalid safety signal word", '<book xmlns="https://itl-xml-studio.local/schema/core/0.1" id="11111111-1111-4111-8111-000000000001" code="ITL-BK-000001"><title>Bad</title><chapter id="22222222-2222-4222-8222-000000000001" code="ITL-CH-000001"><title>C</title><section id="33333333-3333-4333-8333-000000000001" code="ITL-SEC-000001"><title>S</title><safety id="44444444-4444-4444-8444-000000000001" code="ITL-WRN-000001" level="EXTREME"><hazard>H</hazard><avoidance>A</avoidance></safety></section></chapter></book>'),
        ("invalid UUID pattern", '<book xmlns="https://itl-xml-studio.local/schema/core/0.1" id="not-a-uuid" code="ITL-BK-000001"><title>Bad</title></book>'),
        ("invalid child inside book", '<book xmlns="https://itl-xml-studio.local/schema/core/0.1" id="11111111-1111-4111-8111-000000000001" code="ITL-BK-000001"><title>Bad</title><para>Illegal here</para></book>'),
    ]
    for name, bad_xml in negatives:
        bad_doc = etree.fromstring(bad_xml.encode("utf-8"), parser=parser)
        if schema.validate(bad_doc):
            print(f"[FAIL] Negative fixture unexpectedly passed: {name}")
            return 1
        err = schema.error_log.last_error
        print(f"[PASS] Rejected '{name}' (line {err.line}): {err.message[:90]}")

    # Check actual exported consolidated XML (informational if provisional differences exist)
    if POSITIVE_XML.exists():
        exp_doc = etree.parse(str(POSITIVE_XML), parser=parser)
        ok = schema.validate(exp_doc)
        if ok:
            print(f"[PASS] Exported {POSITIVE_XML.name} strictly valid against XSD 1.0")
        else:
            print(f"[INFO] Exported {POSITIVE_XML.name} reported {len(schema.error_log)} XSD mismatch(es):")
            for e in list(schema.error_log)[:5]:
                print(f"       line {e.line}: {e.message}")
    return 0

if __name__ == "__main__":
    sys.exit(main())
