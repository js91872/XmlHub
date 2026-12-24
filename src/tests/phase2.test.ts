import { describe, expect, it } from 'vitest';
import JSZip from 'jszip';
import { createDemoWorkspace } from '@/core/demo/demoWorkspace';
import { compileBook } from '@/core/compiler/compiler';
import {
  generateConsolidatedXml,
  generateDocxPublication,
  generateModularXmlPackage,
  generatePdfPublication,
} from '@/core/publishing/publishingEngine';
import { importDocxFile } from '@/core/import/docxImporter';
import { mergeWorkspaces } from '@/core/backup/workspaceMerge';
import { checkWithLocalLanguageTool } from '@/core/quality/languageToolAdapter';
import { generateUuid } from '@/core/id/identity';

function blobToBuf(blob: Blob): Promise<ArrayBuffer> {
  if (typeof blob.arrayBuffer === 'function') return blob.arrayBuffer();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result as ArrayBuffer);
    r.onerror = () => reject(r.error);
    r.readAsArrayBuffer(blob);
  });
}

function blobToText(blob: Blob): Promise<string> {
  if (typeof blob.text === 'function') return blob.text();
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result ?? ''));
    r.onerror = () => reject(r.error);
    r.readAsText(blob);
  });
}

describe('Phase 2 — P0/P1/P3 Reliability & Production Verification', () => {
  it('embeds real illustration binaries inside DOCX (word/media/*), PDF, Modular ZIP, and Self-Contained XML', async () => {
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

    expect(compiled.report.totalChapters).toBe(4);
    expect(compiled.report.totalIllustrations).toBeGreaterThanOrEqual(2);
    expect(compiled.report.totalTables).toBeGreaterThanOrEqual(2);
    expect(compiled.report.excludedApplicabilityCount).toBeGreaterThanOrEqual(1);

    // DOCX OOXML inspection: must contain actual image files inside word/media/
    const docx = await generateDocxPublication(compiled, demo.assets, { terminology: demo.terminology });
    expect(docx.embeddedImagesCount).toBeGreaterThanOrEqual(2);
    const docxZip = await JSZip.loadAsync(await blobToBuf(docx.blob));
    const mediaKeys = Object.keys(docxZip.files).filter((k) => k.startsWith('word/media/'));
    expect(mediaKeys.length).toBeGreaterThanOrEqual(2);

    // PDF embedding check
    const pdf = await generatePdfPublication(compiled, demo.assets, { terminology: demo.terminology });
    expect(pdf.embeddedImagesCount).toBeGreaterThanOrEqual(2);
    expect(pdf.pageCount).toBeGreaterThanOrEqual(5);

    // Modular XML ZIP check
    const mod = await generateModularXmlPackage(compiled, demo.assets);
    const modZip = await JSZip.loadAsync(await blobToBuf(mod.blob));
    expect(modZip.file('compilation-report.json')).toBeTruthy();
    const assetKeys = Object.keys(modZip.files).filter((k) => k.startsWith('assets/'));
    expect(assetKeys.length).toBeGreaterThanOrEqual(2);

    // Self-contained consolidated XML check
    const selfXml = generateConsolidatedXml(compiled, { assets: demo.assets, embedAssetsInXml: true });
    expect(selfXml.embeddedImagesCount).toBeGreaterThanOrEqual(2);
    const xmlStr = await blobToText(selfXml.blob);
    expect(xmlStr).toContain('asset:11111111-1111-4111-8111-000000000001');
  });

  it('blocks final publication when a referenced illustration asset is missing unless draft override enabled', async () => {
    const demo = createDemoWorkspace();
    const compiled = compileBook({
      book: demo.books[0],
      placements: demo.placements,
      contentObjects: demo.contentObjects,
      contentRevisions: demo.contentRevisions,
      assets: [], // All assets stripped -> missing!
      stylesheet: demo.stylesheets[0],
      allowUnapproved: true,
    });
    expect(compiled.report.missingAssets).toBeGreaterThan(0);
    await expect(generatePdfPublication(compiled, [])).rejects.toThrow(/referenced illustration/i);
    await expect(generateDocxPublication(compiled, [])).rejects.toThrow(/referenced illustration/i);
    expect(() => generateConsolidatedXml(compiled)).toThrow(/referenced illustration/i);

    // Explicit draft override succeeds
    const draftPdf = await generatePdfPublication(compiled, [], { allowMissingAssets: true });
    expect(draftPdf.sizeBytes).toBeGreaterThan(1000);
  });

  it('DOCX Import Wizard parses generated OOXML back into chapters, tables, and extracted images', async () => {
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
    const docx = await generateDocxPublication(compiled, demo.assets);
    const imported = await importDocxFile(await blobToBuf(docx.blob), 'solis-5015-sample.docx');
    expect(imported.ok).toBe(true);
    expect(imported.generatedChapters.length).toBeGreaterThanOrEqual(2);
    expect(imported.images.length).toBeGreaterThanOrEqual(2);
    expect(imported.blocks.some((b) => b.kind === 'table')).toBe(true);
  });

  it('Workspace merge preserves UUID identity and remaps colliding human-readable codes', () => {
    const base = createDemoWorkspace();
    const incoming = createDemoWorkspace();
    // Simulate an independent object created offline with a NEW UUID but colliding human code!
    const newUuid = generateUuid();
    incoming.contentObjects = [
      {
        ...incoming.contentObjects[0],
        id: newUuid,
        code: 'ITL-CH-000001', // collides with base!
        title: 'Offline Author New Chapter',
      },
    ];
    incoming.contentRevisions = [
      {
        ...incoming.contentRevisions[0],
        id: generateUuid(),
        objectId: newUuid,
        xmlPayload: `<chapter id="${newUuid}" code="ITL-CH-000001"><title>Offline Author New Chapter</title></chapter>`,
      },
    ];
    incoming.books = [];
    incoming.placements = [];
    incoming.assets = [];

    const res = mergeWorkspaces(base, incoming);
    expect(res.addedObjects).toBe(1);
    expect(res.remappedCodes.length).toBe(1);
    expect(res.remappedCodes[0].uuid).toBe(newUuid);
    expect(res.remappedCodes[0].oldCode).toBe('ITL-CH-000001');
    expect(res.remappedCodes[0].newCode).not.toBe('ITL-CH-000001');
    // Both objects preserved with unique human codes
    const codes = new Set(res.merged.contentObjects.map((o) => o.code));
    expect(codes.size).toBe(res.merged.contentObjects.length);
  });

  it('LanguageTool adapter enforces localhost-only security restriction by default', async () => {
    const blocked = await checkWithLocalLanguageTool('Test text.', 'id-1', 'ITL-BLK-000001', {
      enabled: true,
      endpointUrl: 'https://api.languagetool.org/v2/check',
      language: 'en-US',
    });
    expect(blocked.ok).toBe(false);
    expect(blocked.error).toMatch(/non-local/i);

    const disabled = await checkWithLocalLanguageTool('Test text.', 'id-1', 'ITL-BLK-000001', {
      enabled: false,
      endpointUrl: 'http://127.0.0.1:8081/v2/check',
      language: 'en-US',
    });
    expect(disabled.ok).toBe(true);
    expect(disabled.issues).toHaveLength(0);
  });
});
