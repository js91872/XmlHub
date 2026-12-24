import { describe, expect, it } from 'vitest';
import { SequenceAllocator, generateUuid, isValidHumanCode, isValidUuid } from '@/core/id/identity';
import { parseXmlLossless, serializeXmlLossless, formatXml } from '@/core/xml/ast';
import { validateXmlAgainstSchema, ITL_CORE_SCHEMA } from '@/core/xml/schema';
import {
  inspectXmlSecurity,
  sanitizeSvg,
  validateArchiveEntries,
  validateSafePath,
} from '@/core/security/security';
import { compileBook } from '@/core/compiler/compiler';
import { evaluateApplicability } from '@/core/compiler/applicability';
import { inspectQuality } from '@/core/quality/inspector';
import {
  generateConsolidatedXml,
  generateDocxPublication,
  generateHtmlPublication,
  generateModularXmlPackage,
  generatePdfPublication,
} from '@/core/publishing/publishingEngine';
import { exportWorkspacePackage, importWorkspacePackage } from '@/core/backup/workspaceBackup';
import { createDemoWorkspace } from '@/core/demo/demoWorkspace';
import { checkDeletionImpact, getWhereUsed, wouldCreateCycle } from '@/core/services/ccmsService';

function readBlobText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') return blob.text();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result ?? ''));
    r.onerror = () => reject(r.error);
    r.readAsText(blob);
  });
}

function readBlobArrayBuffer(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') return blob.arrayBuffer();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as ArrayBuffer);
    r.onerror = () => reject(r.error);
    r.readAsArrayBuffer(blob);
  });
}

describe('ITL XML Studio — Mandatory Acceptance Scenarios', () => {
  it('ID system allocates unique immutable UUIDs and collision-safe human codes', () => {
    const alloc = new SequenceAllocator();
    const c1 = alloc.next('BK');
    const c2 = alloc.next('BK');
    expect(c1).toBe('ITL-BK-000001');
    expect(c2).toBe('ITL-BK-000002');
    expect(isValidHumanCode(c1)).toBe(true);
    alloc.observe('ITL-BK-000042');
    expect(alloc.next('BK')).toBe('ITL-BK-000043');
    expect(isValidUuid(generateUuid())).toBe(true);
  });

  it('Test 2 & 3 — Reuses shared chapter & individual block across 3 books with unique placement IDs', () => {
    const demo = createDemoWorkspace();
    const sharedSafety = demo.contentObjects.find((o) => o.code === 'ITL-CH-000001')!;
    const dailyOil = demo.contentObjects.find((o) => o.code === 'ITL-BLK-000001')!;

    const safetyUsed = getWhereUsed(sharedSafety.id, demo.placements, demo.books);
    expect(safetyUsed.length).toBeGreaterThanOrEqual(3);

    const oilUsed = getWhereUsed(dailyOil.id, demo.placements, demo.books);
    expect(oilUsed.length).toBe(3);
    const placementIds = new Set(oilUsed.map((u) => u.placementId));
    expect(placementIds.size).toBe(3);

    // Released publication protects shared content from deletion
    const impact = checkDeletionImpact(sharedSafety.id, demo.placements, demo.books, demo.releases);
    expect(impact.canDelete).toBe(false);
    expect(impact.usedInReleases.length).toBeGreaterThan(0);
  });

  it('Test 4 — Revision protection: released Book A stays on r1 while Book B uses approved r2', () => {
    const demo = createDemoWorkspace();
    const bookA = demo.books.find((b) => b.code === 'ITL-BK-000001')!; // pinned r1
    const bookB = demo.books.find((b) => b.code === 'ITL-BK-000002')!; // latest_approved -> r2

    const compiledA = compileBook({
      book: bookA,
      placements: demo.placements,
      contentObjects: demo.contentObjects,
      contentRevisions: demo.contentRevisions,
      assets: demo.assets,
      stylesheet: demo.stylesheets[0],
    });
    const compiledB = compileBook({
      book: bookB,
      placements: demo.placements,
      contentObjects: demo.contentObjects,
      contentRevisions: demo.contentRevisions,
      assets: demo.assets,
      stylesheet: demo.stylesheets[1],
    });

    const safetyA = compiledA.manifest.find((m) => m.objectCode === 'ITL-CH-000001');
    const safetyB = compiledB.manifest.find((m) => m.objectCode === 'ITL-CH-000001');
    expect(safetyA?.revisionNumber).toBe(1);
    expect(safetyB?.revisionNumber).toBe(2);
    expect(compiledA.nodes[0].xml).not.toContain('hearing-protection');
    expect(compiledB.nodes[0].xml).toContain('hearing-protection');
  });

  it('Test 5 — Complete book compilation resolves nested chapters, sections, blocks, figures, tables & variables', () => {
    const demo = createDemoWorkspace();
    const book = demo.books[0];
    const compiled = compileBook({
      book,
      placements: demo.placements,
      contentObjects: demo.contentObjects,
      contentRevisions: demo.contentRevisions,
      assets: demo.assets,
      stylesheet: demo.stylesheets[0],
    });

    expect(compiled.nodes.length).toBe(4);
    expect(compiled.manifest.length).toBeGreaterThanOrEqual(7);
    expect(compiled.figures.length).toBeGreaterThanOrEqual(2);
    expect(compiled.tables.length).toBeGreaterThanOrEqual(2);
    expect(compiled.toc.length).toBeGreaterThanOrEqual(4);
    // Book variable substitution check
    expect(compiled.nodes[0].xml).toContain('Solis 5015 E');
    expect(compiled.nodes[0].xml).not.toContain('{{tractorModel}}');
  });

  it('Test 6 — Circular reference detection blocks recursive placement & publishing', () => {
    const demo = createDemoWorkspace();
    const rootPlacement = demo.placements.find(
      (p) => p.bookId === demo.books[0].id && p.objectId === '33333333-3333-4333-8333-000000000001',
    )!;
    expect(wouldCreateCycle(rootPlacement.placementId, rootPlacement.objectId, demo.placements)).toBe(true);

    const poisonedPlacements = [
      ...demo.placements,
      {
        placementId: '99999999-9999-4999-8999-000000000099',
        bookId: demo.books[0].id,
        parentPlacementId: rootPlacement.placementId,
        objectId: rootPlacement.objectId,
        reuseMode: 'linked' as const,
        pinnedRevisionNumber: null,
        sortOrder: 99,
        slot: 'body' as const,
        titleOverride: null,
        applicabilityOverride: null,
      },
    ];
    const compiled = compileBook({
      book: demo.books[0],
      placements: poisonedPlacements,
      contentObjects: demo.contentObjects,
      contentRevisions: demo.contentRevisions,
      assets: demo.assets,
      stylesheet: demo.stylesheets[0],
    });
    expect(compiled.diagnostics.some((d) => d.ruleId === 'CMP-CIRCULAR-REF')).toBe(true);
  });

  it('Test 7 — Multi-format export generates real XML, Modular ZIP, HTML, editable DOCX, and binary PDF', async () => {
    const demo = createDemoWorkspace();
    const compiled = compileBook({
      book: demo.books[0],
      placements: demo.placements,
      contentObjects: demo.contentObjects,
      contentRevisions: demo.contentRevisions,
      assets: demo.assets,
      stylesheet: demo.stylesheets[0],
      allowUnapproved: true,
    });

    const xmlRes = generateConsolidatedXml(compiled);
    expect(xmlRes.sizeBytes).toBeGreaterThan(500);
    const xmlText = await readBlobText(xmlRes.blob);
    expect(xmlText).toContain('<book');
    expect(xmlText).toContain('source-id=');
    expect(parseXmlLossless(xmlText).ok).toBe(true);

    const pkgRes = await generateModularXmlPackage(compiled, demo.assets);
    expect(pkgRes.sizeBytes).toBeGreaterThan(1000);

    const htmlRes = generateHtmlPublication(compiled, demo.assets);
    const htmlText = await readBlobText(htmlRes.blob);
    expect(htmlText).toContain('<!doctype html>');
    expect(htmlText).toContain('Solis 5015 E Operator&#39;s Manual');
    expect(htmlText).toContain('filterSections');

    const docxRes = await generateDocxPublication(compiled, demo.assets);
    expect(docxRes.sizeBytes).toBeGreaterThan(3000);
    expect(docxRes.embeddedImagesCount).toBeGreaterThanOrEqual(2);
    const docxBytes = new Uint8Array(await readBlobArrayBuffer(docxRes.blob));
    // Valid OOXML DOCX is a ZIP starting with PK\x03\x04
    expect(docxBytes[0]).toBe(0x50);
    expect(docxBytes[1]).toBe(0x4b);

    const pdfRes = await generatePdfPublication(compiled, demo.assets);
    expect(pdfRes.sizeBytes).toBeGreaterThan(2000);
    expect(pdfRes.embeddedImagesCount).toBeGreaterThanOrEqual(2);
    const pdfHead = new TextDecoder().decode(new Uint8Array(await readBlobArrayBuffer(pdfRes.blob)).slice(0, 5));
    expect(pdfHead).toBe('%PDF-');
  });

  it('Test 8 — Lossless XML round-trip preserves namespaces, comments, PIs, attribute order & unknown custom elements', () => {
    const input = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Preserve header comment -->
<?itl-page break="before"?>
<section xmlns:oem="https://example.org/oem" id="11111111-1111-4111-8111-111111111111" code="ITL-SEC-000099" custom-order="z-first" a-second="ok">
  <title>Round-Trip Test</title>
  <oem:proprietary tag="X1">Retain verbatim</oem:proprietary>
  <para id="22222222-2222-4222-8222-222222222222">Torque is 45 Nm &amp; verify washer.</para>
</section>`;

    const parsed = parseXmlLossless(input);
    expect(parsed.ok).toBe(true);
    const out = serializeXmlLossless(parsed.doc!);
    expect(out).toContain('<!-- Preserve header comment -->');
    expect(out).toContain('<?itl-page break="before"?>');
    expect(out).toContain('xmlns:oem="https://example.org/oem"');
    expect(out).toContain('custom-order="z-first" a-second="ok"');
    expect(out).toContain('<oem:proprietary tag="X1">Retain verbatim</oem:proprietary>');

    // Validator preserves unknown namespaced element without error
    const val = validateXmlAgainstSchema(out, ITL_CORE_SCHEMA, { allowCustomElements: true });
    expect(val.filter((i) => i.severity === 'error')).toHaveLength(0);

    expect(formatXml(out).ok).toBe(true);
  });

  it('Test 9 — Product applicability filters model-specific blocks and detects conflicts', () => {
    const demo = createDemoWorkspace();
    const masterBook = demo.books[0];

    const solisOnly = compileBook({
      book: masterBook,
      placements: demo.placements,
      contentObjects: demo.contentObjects,
      contentRevisions: demo.contentRevisions,
      assets: demo.assets,
      stylesheet: demo.stylesheets[0],
      applicabilityFilter: { brand: ['Solis'], tractorModel: ['Solis 5015 E'] },
    });
    expect(solisOnly.manifest.some((m) => m.objectCode === 'ITL-BLK-000003')).toBe(true);
    expect(solisOnly.manifest.some((m) => m.objectCode === 'ITL-BLK-000004')).toBe(false);

    const clash = evaluateApplicability(
      { tractorModel: ['Solis 5015 E'], excludeModels: ['Solis 5015 E'] },
      { tractorModel: ['Solis 5015 E'] },
      true,
    );
    expect(clash.hasConflict).toBe(true);
    expect(clash.included).toBe(false);
  });

  it('Test 10 — Multilingual compilation flags outdated and missing translations', () => {
    const demo = createDemoWorkspace();
    const compiledDe = compileBook({
      book: demo.books[0],
      placements: demo.placements,
      contentObjects: demo.contentObjects,
      contentRevisions: demo.contentRevisions,
      assets: demo.assets,
      stylesheet: demo.stylesheets[0],
      translations: demo.translations,
      language: 'de',
    });
    expect(compiledDe.diagnostics.some((d) => d.ruleId === 'TRN-OUTDATED')).toBe(true);
    expect(compiledDe.diagnostics.some((d) => d.ruleId === 'TRN-MISSING')).toBe(true);
  });

  it('Test 12 — Backup & restore (.itlworkspace) preserves IDs, XML, references & detects integrity', async () => {
    const demo = createDemoWorkspace();
    const exported = await exportWorkspacePackage(demo, '0.1.0-alpha.1');
    expect(exported.fileName.endsWith('.itlworkspace')).toBe(true);

    const buf = await readBlobArrayBuffer(exported.blob);
    const restored = await importWorkspacePackage(buf);
    expect(restored.ok).toBe(true);
    expect(restored.snapshot?.books.length).toBe(demo.books.length);
    expect(restored.snapshot?.contentObjects.length).toBe(demo.contentObjects.length);
    expect(restored.snapshot?.placements.length).toBe(demo.placements.length);
    expect(restored.snapshot?.releases[0].code).toBe('ITL-REL-000001');
  });

  it('Test 14 — Security blocks XXE, entity bombs, unsafe XSLT, path traversal, Zip Slip & malicious SVG', () => {
    const xxe = `<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><section>&xxe;</section>`;
    expect(inspectXmlSecurity(xxe).safe).toBe(false);
    expect(parseXmlLossless(xxe).ok).toBe(false);

    const xsltEvil = `<xsl:result-document href="file:///tmp/pwn.txt">bad</xsl:result-document>`;
    expect(inspectXmlSecurity(xsltEvil).safe).toBe(false);

    expect(validateSafePath('../../etc/passwd').safe).toBe(false);
    expect(validateSafePath('/etc/shadow').safe).toBe(false);
    expect(validateSafePath('C:\\Windows\\System32\\cmd.exe').safe).toBe(false);
    expect(validateSafePath('xml/ITL-CH-000001/r1.xml').safe).toBe(true);

    expect(validateArchiveEntries([{ name: '../evil.exe', uncompressedSize: 100 }]).safe).toBe(false);

    const dirtySvg = `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><rect onclick="evil()" width="10" height="10"/><foreignObject><div>x</div></foreignObject><a href="javascript:alert(2)">x</a></svg>`;
    const { sanitized, removedCount } = sanitizeSvg(dirtySvg);
    expect(removedCount).toBeGreaterThanOrEqual(4);
    expect(sanitized.toLowerCase()).not.toContain('<script');
    expect(sanitized.toLowerCase()).not.toContain('onclick');
    expect(sanitized.toLowerCase()).not.toContain('foreignobject');
    expect(sanitized.toLowerCase()).not.toContain('javascript:');
  });

  it('Quality Inspector flags duplicate words, prohibited terminology, and safety placeholders', () => {
    const demo = createDemoWorkspace();
    const xml = `<block id="11111111-1111-4111-8111-111111111111" code="ITL-BLK-000001"><title>Test</title><para>Check the the rollbar torque at 45 NM and VERIFY later.</para><safety id="22222222-2222-4222-8222-222222222222" code="ITL-WRN-000001" level="WARNING"><hazard>VERIFY value</hazard><avoidance>Check manual.</avoidance></safety></block>`;
    const report = inspectQuality(xml, '11111111-1111-4111-8111-111111111111', 'ITL-BLK-000001', demo.terminology);
    expect(report.issues.some((i) => i.ruleId === '5C-CORRECT-DUPWORD')).toBe(true);
    expect(report.issues.some((i) => i.ruleId === 'TERM-PROHIBITED')).toBe(true);
    expect(report.issues.some((i) => i.ruleId === 'UNIT-TORQUE')).toBe(true);
    expect(report.issues.some((i) => i.ruleId === '5C-CAREFUL-PLACEHOLDER')).toBe(true);
  });
});
