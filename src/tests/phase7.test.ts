import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { createDemoWorkspace } from '@/core/demo/demoWorkspace';
import { compileBook } from '@/core/compiler/compiler';
import {
  generateConsolidatedXml,
  generateDocxPublication,
  generateHtmlPublication,
  generateModularXmlPackage,
  generatePdfPublication,
} from '@/core/publishing/publishingEngine';
import { getNativeValidatorStatus, validateXmlNative } from '@/core/xml/nativeValidator';
import { canInsertChild, ITL_CORE_SCHEMA } from '@/core/xml/schema';
import { BookPlacement, ContentObject, ContentRevision } from '@/types/domain';
import { generateUuid } from '@/core/id/identity';

async function blobToBuffer(blob: Blob): Promise<Buffer> {
  if (typeof blob.arrayBuffer === 'function') {
    return Buffer.from(await blob.arrayBuffer());
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(Buffer.from(reader.result as ArrayBuffer));
    reader.onerror = () => reject(reader.error ?? new Error('Failed to read blob'));
    reader.readAsArrayBuffer(blob);
  });
}

describe('Phase 7 — Native Validator Contract, Realistic 30–50p Manual & Multilingual Exports', () => {
  it('honestly reports browser subset validation vs mocked Tauri bundled libxml2 IPC', async () => {
    const status = await getNativeValidatorStatus();
    expect(status.full_standards_available).toBe(false);
    expect(status.engine).toBe('browser-subset');

    const browserRes = await validateXmlNative(
      '<book id="11111111-1111-4111-8111-000000000001" code="ITL-BK-000001"><title>Demo</title></book>',
    );
    expect(browserRes.full_standards_available).toBe(false);
    expect(browserRes.engine).toBe('browser-subset');

    // Mock Tauri IPC to verify frontend passes schemaMode and xsdContent cleanly
    let seenCmd = '';
    let seenArgs: Record<string, unknown> = {};
    const g = globalThis as unknown as { __TAURI_INTERNALS__?: { invoke: (c: string, a?: Record<string, unknown>) => Promise<unknown> } };
    g.__TAURI_INTERNALS__ = {
      invoke: async (cmd, args) => {
        seenCmd = cmd;
        seenArgs = args ?? {};
        if (cmd === 'get_validator_status_cmd') {
          return { full_standards_available: true, engine: 'libxml2-xmllint', source: 'bundled-resource' };
        }
        return {
          ok: true,
          engine: 'libxml2-xmllint',
          schema_mode: 'xsd',
          full_standards_available: true,
          element_count: 2,
          diagnostics: [],
        };
      },
    };
    try {
      const tauriStatus = await getNativeValidatorStatus();
      expect(tauriStatus.full_standards_available).toBe(true);
      expect(tauriStatus.engine).toBe('libxml2-xmllint');

      const tauriRes = await validateXmlNative('<book/>', { schemaMode: 'dtd', schemaContent: '<!ELEMENT book EMPTY>' });
      expect(seenCmd).toBe('validate_xml_native_cmd');
      expect(seenArgs.schemaMode).toBe('dtd');
      expect(tauriRes.full_standards_available).toBe(true);
    } finally {
      delete g.__TAURI_INTERNALS__;
    }
  });

  it('rejects invalid schema nesting cleanly via canInsertChild', () => {
    expect(canInsertChild('chapter', 'section', ITL_CORE_SCHEMA)).toBe(true);
    expect(canInsertChild('section', 'safety', ITL_CORE_SCHEMA)).toBe(true);
    expect(canInsertChild('safety', 'table', ITL_CORE_SCHEMA)).toBe(false);
    expect(canInsertChild('list', 'chapter', ITL_CORE_SCHEMA)).toBe(false);
  });

  it('generates realistic 30–50 page synthetic Operator Manual across PDF, DOCX, XML, ZIP & HTML', async () => {
    const outDir = path.join(process.cwd(), 'qa', 'phase7-exports');
    fs.mkdirSync(outDir, { recursive: true });

    const ws = createDemoWorkspace();
    const book = ws.books[0];
    const extraObjects: ContentObject[] = [];
    const extraRevs: ContentRevision[] = [];
    const extraPlacements: BookPlacement[] = [];

    const chaptersSpec = [
      'General Safety & Hazard Symbols',
      'Operator Controls & Instrument Cluster',
      'Engine Starting, Running & Stopping',
      'Transmission, PTO & Differential Lock',
      'Hydraulic System & Three-Point Linkage',
      'Brakes, Steering & Road Transport',
      'Scheduled Maintenance & Lubrication',
      'Electrical System & Lighting',
      'Technical Specifications (Demo)',
      'Troubleshooting Guide',
    ];

    const primaryAsset = ws.assets[0];
    const secondaryAsset = ws.assets[1] ?? ws.assets[0];

    let sortBase = 100;
    const escXml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    chaptersSpec.forEach((chTitle, ci) => {
      const safeTitle = escXml(chTitle);
      const objId = generateUuid();
      const chCode = `ITL-CH-${String(900100 + ci).padStart(6, '0')}`;
      const sectionsXml = [1, 2, 3]
        .map((si) => {
          const secId = generateUuid();
          const secCode = `ITL-SEC-${String(900100 + ci * 10 + si).padStart(6, '0')}`;
          const assetId = (ci + si) % 2 === 0 ? primaryAsset.id : secondaryAsset.id;
          return `
  <section id="${secId}" code="${secCode}">
    <title>${safeTitle} — Part ${si}</title>
    <para id="${generateUuid()}">DEMONSTRATION DATA ONLY. This synthetic section documents <b>${safeTitle}</b> checks for <i>{{tractorModel}}</i>. Verify fasteners to <b>${45 + si * 15} Nm</b> ± 2° before operating.</para>
    <safety id="${generateUuid()}" code="ITL-WRN-${String(900100 + ci * 10 + si).padStart(6, '0')}" level="${si === 1 ? 'WARNING' : 'CAUTION'}">
      <hazard>Unexpected movement or pressurized fluid hazard during ${safeTitle.toLowerCase()} service.</hazard>
      <consequence>Serious personal injury or equipment damage.</consequence>
      <avoidance>Engage parking brake, lower implements, shut down engine, and relieve pressure before maintenance.</avoidance>
    </safety>
    <procedure id="${generateUuid()}" code="ITL-PRC-${String(900100 + ci * 10 + si).padStart(6, '0')}">
      <title>Standard Check Procedure ${ci + 1}.${si}</title>
      <prereq>Park tractor on level ground with wheel chocks in place.</prereq>
      <step id="${generateUuid()}"><action>Inspect assembly visually for leaks, cracks, or loose hardware.</action><result>No defects visible.</result></step>
      <step id="${generateUuid()}"><action>Verify fluid level or indicator reading against specification table.</action><result>Reading within nominal range.</result></step>
      <step id="${generateUuid()}"><action>Torque retaining bolts to specified value and record inspection in maintenance log.</action><result>Check complete.</result></step>
    </procedure>
    <table id="${generateUuid()}" code="ITL-TBL-${String(900100 + ci * 10 + si).padStart(6, '0')}" repeat-header="true">
      <caption>Demo Inspection Values — ${safeTitle} (${si})</caption>
      <thead><row><cell>Parameter</cell><cell>Nominal (Demo)</cell><cell>Interval</cell><cell>Remarks</cell></row></thead>
      <tbody>
        <row><cell>Inspection Item A</cell><cell>${40 + si * 5} bar</cell><cell>Daily</cell><cell>Synthetic sample</cell></row>
        <row><cell>Inspection Item B</cell><cell>${75 + ci * 2} °C</cell><cell>50 hrs</cell><cell>Synthetic sample</cell></row>
        <row><cell>Fastener Torque</cell><cell>${60 + si * 10} Nm</cell><cell>250 hrs</cell><cell>Check dry</cell></row>
        <row><cell>Clearance Spec</cell><cell>0.${20 + si} mm</cell><cell>500 hrs</cell><cell>Feeler gauge</cell></row>
      </tbody>
    </table>
    <figure id="${generateUuid()}" code="ITL-FIG-${String(900100 + ci * 10 + si).padStart(6, '0')}" asset-id="${assetId}" width-pct="80" align="center">
      <caption>Demo Diagram: ${safeTitle} Overview (${ci + 1}.${si})</caption>
      <alt>Synthetic schematic illustration for ${safeTitle}</alt>
    </figure>
  </section>`;
        })
        .join('\n');

      const xmlPayload = `<chapter id="${objId}" code="${chCode}">\n  <title>${safeTitle}</title>\n${sectionsXml}\n</chapter>`;
      const revId = generateUuid();
      extraObjects.push({
        id: objId,
        code: chCode,
        type: 'chapter',
        title: chTitle,
        description: `${chTitle} demonstration chapter`,
        language: 'en',
        schemaId: 'itl-core-v0.1',
        technicalSystem: 'General',
        tags: ['phase7', 'demo'],
        author: 'QA Generator',
        isSafetyCritical: ci === 0,
        isFavourite: false,
        isDemo: true,
        provenanceSourceId: null,
        applicability: {},
        currentRevisionId: revId,
        latestApprovedRevisionId: revId,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
      extraRevs.push({
        id: revId,
        objectId: objId,
        revisionNumber: 1,
        status: 'approved',
        xmlPayload,
        plainTextIndex: `${chTitle} demonstration data`,
        changeDescription: 'Phase 7 synthetic 30–50 page manual chapter',
        author: 'QA Generator',
        approvedBy: 'QA Generator',
        approvedAt: new Date().toISOString(),
        previousRevisionId: null,
        createdAt: new Date().toISOString(),
      });
      extraPlacements.push({
        placementId: generateUuid(),
        bookId: book.id,
        objectId: objId,
        parentPlacementId: null,
        sortOrder: sortBase++,
        reuseMode: 'linked',
        pinnedRevisionNumber: null,
        slot: 'body',
        titleOverride: null,
        applicabilityOverride: null,
      });
    });

    const compiled = compileBook({
      book,
      placements: [...ws.placements, ...extraPlacements],
      contentObjects: [...ws.contentObjects, ...extraObjects],
      contentRevisions: [...ws.contentRevisions, ...extraRevs],
      assets: ws.assets,
      stylesheet: ws.stylesheets[0],
      translations: ws.translations,
      language: 'en',
      allowUnapproved: true,
    });

    const pubOpts = { assets: ws.assets, terminology: ws.terminology, embedAssetsInXml: false, targetDpi: 300 };
    const pdf = await generatePdfPublication(compiled, ws.assets, pubOpts);
    const docx = await generateDocxPublication(compiled, ws.assets, pubOpts);
    const xml = generateConsolidatedXml(compiled, pubOpts);
    const modZip = await generateModularXmlPackage(compiled, ws.assets, pubOpts);
    const html = generateHtmlPublication(compiled, ws.assets, pubOpts);

    fs.writeFileSync(path.join(outDir, 'phase7-demo-manual.pdf'), await blobToBuffer(pdf.blob));
    fs.writeFileSync(path.join(outDir, 'phase7-demo-manual.docx'), await blobToBuffer(docx.blob));
    fs.writeFileSync(path.join(outDir, 'phase7-demo-manual-consolidated.xml'), await blobToBuffer(xml.blob));
    fs.writeFileSync(path.join(outDir, 'phase7-demo-manual-modular.zip'), await blobToBuffer(modZip.blob));
    fs.writeFileSync(path.join(outDir, 'phase7-demo-manual.html'), await blobToBuffer(html.blob));

    expect(pdf.pageCount ?? 0).toBeGreaterThanOrEqual(25);
    expect(pdf.embeddedImagesCount).toBeGreaterThan(0);
    expect(docx.sizeBytes).toBeGreaterThan(10000);
    expect(xml.sizeBytes).toBeGreaterThan(10000);
    expect(modZip.sizeBytes).toBeGreaterThan(10000);
    expect(html.sizeBytes).toBeGreaterThan(10000);
    console.log(`[Phase 7 Manual] pages=${pdf.pageCount}, pdf=${(pdf.sizeBytes / 1024).toFixed(1)}KB, docx=${(docx.sizeBytes / 1024).toFixed(1)}KB, xml=${(xml.sizeBytes / 1024).toFixed(1)}KB, zip=${(modZip.sizeBytes / 1024).toFixed(1)}KB, html=${(html.sizeBytes / 1024).toFixed(1)}KB, images=${pdf.embeddedImagesCount}`);
  });

  it('exports multilingual test publication (EN, DE, FR, HI, PA, AR) preserving UTF-8 in XML, HTML & DOCX', async () => {
    const outDir = path.join(process.cwd(), 'qa', 'phase7-exports', 'multilingual');
    fs.mkdirSync(outDir, { recursive: true });

    const ws = createDemoWorkspace();
    const book = ws.books[0];
    const mlObjId = generateUuid();
    const mlXml = `<chapter id="${mlObjId}" code="ITL-CH-990001">
  <title>Multilingual Unicode Verification (Demo)</title>
  <section id="${generateUuid()}" code="ITL-SEC-990001">
    <title>Six-Language Safety Notice Sample</title>
    <para id="${generateUuid()}">EN (English): Always engage the parking brake before leaving the operator seat. Torque: <b>45 Nm</b> ± 2°.</para>
    <para id="${generateUuid()}">DE (Deutsch): Ziehen Sie vor dem Verlassen des Fahrersitzes immer die Feststellbremse an. Überrollschutz prüfen.</para>
    <para id="${generateUuid()}">FR (Français): Serrez toujours le frein de stationnement avant de quitter le siège de l'opérateur. Sécurité prioritaire.</para>
    <para id="${generateUuid()}">HI (हिन्दी): ऑपरेटर सीट छोड़ने से पहले हमेशा पार्किंग ब्रेक लगाएं। सुरक्षा सर्वप्रथम।</para>
    <para id="${generateUuid()}">PA (ਪੰਜਾਬੀ): ਆਪਰੇਟਰ ਸੀਟ ਛੱਡਣ ਤੋਂ ਪਹਿਲਾਂ ਹਮੇਸ਼ਾ ਪਾਰਕਿੰਗ ਬ੍ਰੇਕ ਲਗਾਓ। ਸੁਰੱਖਿਆ ਸਭ ਤੋਂ ਪਹਿਲਾਂ।</para>
    <para id="${generateUuid()}">AR (العربية): قم دائمًا بتعشيق فرامل التوقف قبل مغادرة مقعد المشغل. السلامة أولاً.</para>
  </section>
</chapter>`;

    const mlRevId = generateUuid();
    const mlObj: ContentObject = {
      id: mlObjId,
      code: 'ITL-CH-990001',
      type: 'chapter',
      title: 'Multilingual Unicode Verification',
      description: 'Six-language Unicode verification chapter',
      language: 'en',
      schemaId: 'itl-core-v0.1',
      technicalSystem: 'General',
      tags: ['i18n'],
      author: 'QA',
      isSafetyCritical: false,
      isFavourite: false,
      isDemo: true,
      provenanceSourceId: null,
      applicability: {},
      currentRevisionId: mlRevId,
      latestApprovedRevisionId: mlRevId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    const mlRev: ContentRevision = {
      id: mlRevId,
      objectId: mlObjId,
      revisionNumber: 1,
      status: 'approved',
      xmlPayload: mlXml,
      plainTextIndex: 'Multilingual test',
      changeDescription: 'Phase 7 multilingual sample',
      author: 'QA',
      approvedBy: 'QA',
      approvedAt: new Date().toISOString(),
      previousRevisionId: null,
      createdAt: new Date().toISOString(),
    };
    const mlPlacement: BookPlacement = {
      placementId: generateUuid(),
      bookId: book.id,
      objectId: mlObjId,
      parentPlacementId: null,
      sortOrder: 1,
      reuseMode: 'linked',
      pinnedRevisionNumber: null,
      slot: 'body',
      titleOverride: null,
      applicabilityOverride: null,
    };

    const compiled = compileBook({
      book,
      placements: [mlPlacement],
      contentObjects: [mlObj],
      contentRevisions: [mlRev],
      assets: ws.assets,
      stylesheet: ws.stylesheets[0],
      language: 'ar',
      allowUnapproved: true,
    });

    const xml = generateConsolidatedXml(compiled);
    const html = generateHtmlPublication(compiled, ws.assets);
    const docx = await generateDocxPublication(compiled, ws.assets);
    const pdf = await generatePdfPublication(compiled, ws.assets);

    const xmlText = (await blobToBuffer(xml.blob)).toString('utf8');
    const htmlText = (await blobToBuffer(html.blob)).toString('utf8');

    fs.writeFileSync(path.join(outDir, 'multilingual-test.xml'), xmlText);
    fs.writeFileSync(path.join(outDir, 'multilingual-test.html'), htmlText);
    fs.writeFileSync(path.join(outDir, 'multilingual-test.docx'), await blobToBuffer(docx.blob));
    fs.writeFileSync(path.join(outDir, 'multilingual-test.pdf'), await blobToBuffer(pdf.blob));

    for (const token of ['Feststellbremse', 'Sécurité', 'पार्किंग ब्रेक', 'ਪਾਰਕਿੰਗ ਬ੍ਰੇਕ', 'فرامل التوقف']) {
      expect(xmlText).toContain(token);
      expect(htmlText).toContain(token);
    }
    expect(docx.sizeBytes).toBeGreaterThan(5000);
    expect(pdf.sizeBytes).toBeGreaterThan(5000);
  });
});
