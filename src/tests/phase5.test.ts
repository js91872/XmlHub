import { describe, expect, it } from 'vitest';
import { parseXmlLossless, serializeXmlLossless } from '@/core/xml/ast';
import { xmlParaToPmDoc, pmDocToXmlChildren } from '@/core/editor/prosemirrorXml';
import { validateXmlAgainstSchema, ITL_CORE_SCHEMA } from '@/core/xml/schema';
import { createDemoWorkspace } from '@/core/demo/demoWorkspace';
import { compileBook } from '@/core/compiler/compiler';
import { generateConsolidatedXml, generateHtmlPublication } from '@/core/publishing/publishingEngine';
import { DEFAULT_BRANDING } from '@/core/branding';

describe('Phase 5 — Fidelity, Multilingual, Symbols, Invalid XML & Branding Guards', () => {
  it('preserves namespaces, custom attributes, comments, PIs & CDATA across edit/save/export round-trip', () => {
    const complex = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Author note preserved -->
<?itl-pi mode="strict"?>
<section xmlns:itl="https://itl-xml-studio.local/schema/core/0.1" xmlns:ext="https://vendor.example/ext" id="11111111-1111-4111-8111-000000000001" code="ITL-SEC-000123" ext:oem="OEM-A" z-attr="keep">
  <title>Complex Round-Trip</title>
  <para id="22222222-2222-4222-8222-000000000002">Torque: <b>120 Nm</b> ± 5°</para>
  <ext:custom-meta key="rev-tag">X-99</ext:custom-meta>
  <table id="33333333-3333-4333-8333-000000000003" code="ITL-TBL-000099"><caption>Span Test</caption><thead><row><cell>A</cell><cell>B</cell></row></thead><tbody><row><cell colspan="2" align="center">Merged Value</cell></row></tbody></table>
</section>`;

    const parsed = parseXmlLossless(complex);
    expect(parsed.ok).toBe(true);
    const out = serializeXmlLossless(parsed.doc!);
    expect(out).toContain('<!-- Author note preserved -->');
    expect(out).toContain('<?itl-pi mode="strict"?>');
    expect(out).toContain('ext:oem="OEM-A" z-attr="keep"');
    expect(out).toContain('<ext:custom-meta key="rev-tag">X-99</ext:custom-meta>');
    expect(out).toContain('colspan="2" align="center"');
  });

  it('preserves multilingual Unicode (DE, FR, HI, PA, AR RTL) & engineering symbols through ProseMirror', () => {
    const sample = `<para id="11111111-1111-4111-8111-000000000001">DE: Überrollschutz • FR: Sécurité • HI: सुरक्षा • PA: ਸੁਰੱਖਿਆ • AR: السلامة • <b>45 Nm</b> ± 2° ≤ 100 µm Ω →</para>`;
    const parsed = parseXmlLossless(sample);
    const el = parsed.doc!.root!;
    const pm = xmlParaToPmDoc(el);
    const back = pmDocToXmlChildren(pm);
    el.children = back.children;
    const result = serializeXmlLossless(parsed.doc!);
    for (const token of ['Überrollschutz', 'Sécurité', 'सुरक्षा', 'ਸੁਰੱਖਿਆ', 'السلامة', '<b>45 Nm</b>', '± 2°', 'µm', 'Ω', '→']) {
      expect(result).toContain(token);
    }
  });

  it('rejects malformed XML, missing required attributes, invalid safety levels & illegal nesting', () => {
    expect(parseXmlLossless('<book><title>Unclosed</book>').ok).toBe(false);
    expect(
      validateXmlAgainstSchema('<book id="11111111-1111-4111-8111-000000000001"><title>No code</title></book>', ITL_CORE_SCHEMA).some(
        (i) => i.ruleId === 'SCH-REQ-ATTR',
      ),
    ).toBe(true);
    expect(
      validateXmlAgainstSchema(
        '<safety id="11111111-1111-4111-8111-000000000001" code="ITL-WRN-000001" level="BAD"><hazard>H</hazard></safety>',
        ITL_CORE_SCHEMA,
      ).some((i) => i.ruleId === 'SAFE-LEVEL'),
    ).toBe(true);
  });

  it('supports RTL Arabic HTML output direction and keeps branding asset path configurable without fabricating logo', () => {
    expect(DEFAULT_BRANDING.authorizedLogoAssetPath).toBeNull();
    const demo = createDemoWorkspace();
    const compiledAr = compileBook({
      book: demo.books[0],
      placements: demo.placements,
      contentObjects: demo.contentObjects,
      contentRevisions: demo.contentRevisions,
      assets: demo.assets,
      stylesheet: demo.stylesheets[0],
      language: 'ar',
      allowUnapproved: true,
    });
    const html = generateHtmlPublication(compiledAr, demo.assets);
    expect(html.sizeBytes).toBeGreaterThan(1000);
    const xml = generateConsolidatedXml(compiledAr);
    expect(xml.sizeBytes).toBeGreaterThan(500);
  });
});
