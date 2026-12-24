import { describe, it, expect } from 'vitest';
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
import { generateUuid } from '@/core/id/identity';
import { BookPlacement, ContentObject, ContentRevision } from '@/types/domain';

async function blobToBuffer(blob: Blob): Promise<Buffer> {
  if (typeof blob.arrayBuffer === 'function') {
    return Buffer.from(await blob.arrayBuffer());
  }
  return await new Promise<Buffer>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(Buffer.from(r.result as ArrayBuffer));
    r.onerror = () => reject(r.error);
    r.readAsArrayBuffer(blob);
  });
}

function makeSyntheticBook(pageTarget: number) {
  const demo = createDemoWorkspace();
  const baseBook = { ...demo.books[0], id: generateUuid(), code: `ITL-BK-9${String(pageTarget).padStart(5, '0')}`, title: `Synthetic ${pageTarget}-Page Benchmark Manual` };
  const objs: ContentObject[] = [];
  const revs: ContentRevision[] = [];
  const pls: BookPlacement[] = [];
  const chapters = Math.max(4, Math.ceil(pageTarget / 2));
  const fillerPara =
    'Inspect the assembly carefully for wear, fastener loosening, oil seepage, or structural distortion before operating under load. Confirm approved engineering values in the released service chart prior to returning the tractor to service. ';
  const bodyXml = Array.from({ length: 10 }, (_, i) => `<para id="${generateUuid()}">${i + 1}. ${fillerPara.repeat(3)}</para>`).join('');

  for (let c = 1; c <= chapters; c += 1) {
    const id = generateUuid();
    const code = `ITL-CH-${String(10000 + c).padStart(6, '0')}`;
    const revId = generateUuid();
    const xml = `<chapter id="${id}" code="${code}"><title>Benchmark Chapter ${c}</title>${bodyXml}</chapter>`;
    objs.push({
      ...demo.contentObjects[0],
      id,
      code,
      title: `Benchmark Chapter ${c}`,
      currentRevisionId: revId,
      latestApprovedRevisionId: revId,
    });
    revs.push({
      id: revId,
      objectId: id,
      revisionNumber: 1,
      status: 'approved',
      xmlPayload: xml,
      plainTextIndex: xml,
      changeDescription: 'benchmark',
      author: 'Benchmark',
      approvedBy: 'Benchmark',
      approvedAt: new Date().toISOString(),
      previousRevisionId: null,
      createdAt: new Date().toISOString(),
    });
    pls.push({
      placementId: generateUuid(),
      bookId: baseBook.id,
      parentPlacementId: null,
      objectId: id,
      reuseMode: 'linked',
      pinnedRevisionNumber: null,
      sortOrder: c,
      slot: 'body',
      titleOverride: null,
      applicabilityOverride: null,
    });
  }
  return { demo, book: baseBook, objs, revs, pls };
}

describe('QA Export Artifacts & Large-Book Benchmarks', () => {
  const outDir = path.resolve(process.cwd(), 'qa/exports');

  it('generates real PDF, DOCX, Consolidated XML, Modular ZIP, and HTML artifacts for both demo books', async () => {
    fs.mkdirSync(outDir, { recursive: true });
    const demo = createDemoWorkspace();

    for (const book of [demo.books[0], demo.books[1]]) {
      const sheet = demo.stylesheets.find((s) => s.id === book.stylesheetId) ?? demo.stylesheets[0];
      const compiled = compileBook({
        book,
        placements: demo.placements,
        contentObjects: demo.contentObjects,
        contentRevisions: demo.contentRevisions,
        assets: demo.assets,
        stylesheet: sheet,
        allowUnapproved: true,
      });

      const pdf = await generatePdfPublication(compiled, demo.assets, { terminology: demo.terminology });
      const docx = await generateDocxPublication(compiled, demo.assets, { terminology: demo.terminology });
      const xml = generateConsolidatedXml(compiled, { assets: demo.assets, embedAssetsInXml: true });
      const mod = await generateModularXmlPackage(compiled, demo.assets);
      const html = generateHtmlPublication(compiled, demo.assets, { terminology: demo.terminology });

      fs.writeFileSync(path.join(outDir, pdf.fileName), await blobToBuffer(pdf.blob));
      fs.writeFileSync(path.join(outDir, docx.fileName), await blobToBuffer(docx.blob));
      fs.writeFileSync(path.join(outDir, xml.fileName), await blobToBuffer(xml.blob));
      fs.writeFileSync(path.join(outDir, mod.fileName), await blobToBuffer(mod.blob));
      fs.writeFileSync(path.join(outDir, html.fileName), await blobToBuffer(html.blob));
    }

    expect(fs.existsSync(path.join(outDir, 'itl-bk-000001-en.pdf'))).toBe(true);
    expect(fs.existsSync(path.join(outDir, 'itl-bk-000001-en.docx'))).toBe(true);
    expect(fs.existsSync(path.join(outDir, 'itl-bk-000002-en.pdf'))).toBe(true);
    expect(fs.existsSync(path.join(outDir, 'itl-bk-000002-en.docx'))).toBe(true);
  }, 60000);

  it('runs measured 100 / 250 / 500 / 1000-page compilation, XML, PDF & DOCX benchmarks', async () => {
    const rows: string[] = [];
    for (const target of [100, 250, 500, 1000]) {
      const { demo, book, objs, revs, pls } = makeSyntheticBook(target);
      const t0 = performance.now();
      const mem0 = process.memoryUsage().heapUsed;
      const compiled = compileBook({
        book,
        placements: pls,
        contentObjects: objs,
        contentRevisions: revs,
        assets: demo.assets,
        stylesheet: demo.stylesheets[0],
        allowUnapproved: true,
      });
      const compileMs = performance.now() - t0;

      const tXml = performance.now();
      const xmlRes = generateConsolidatedXml(compiled);
      const xmlMs = performance.now() - tXml;

      const tPdf = performance.now();
      const pdfRes = await generatePdfPublication(compiled, demo.assets);
      const pdfMs = performance.now() - tPdf;

      let docxStr = 'skipped (>250p)';
      if (target <= 250) {
        const tDocx = performance.now();
        const docxRes = await generateDocxPublication(compiled, demo.assets);
        docxStr = `${(performance.now() - tDocx).toFixed(0)} ms (${(docxRes.sizeBytes / 1024).toFixed(0)} KB)`;
      }

      const memDeltaMb = ((process.memoryUsage().heapUsed - mem0) / (1024 * 1024)).toFixed(1);
      rows.push(
        `| ${target} target (${objs.length} ch) | ${compileMs.toFixed(0)} ms | ${xmlMs.toFixed(0)} ms | ${pdfMs.toFixed(0)} ms (${pdfRes.pageCount ?? '?'} actual p, ${(pdfRes.sizeBytes / 1024).toFixed(0)} KB) | ${docxStr} | ${memDeltaMb} MB |`,
      );
      expect(compiled.nodes.length).toBe(objs.length);
      expect(pdfRes.sizeBytes).toBeGreaterThan(1000);
    }

    const report = `# Performance Benchmark Report (Measured — Phase 3)

Environment: Linux x86_64, Node ${process.version} (Vitest runner — real compilation, XML, PDF & DOCX generation).

| Synthetic Target | Compile Time | XML Time | PDF Time (Actual Pages, Size) | DOCX Time (Size) | Heap Delta |
|---|---|---|---|---|---|
${rows.join('\n')}

Note: Measured in Node.js without GPU/WebView2. Real browser canvas rendering & Tauri native SQLite disk benchmarks should be re-run on target Windows hardware (8–16 GB RAM, SSD).
`;
    fs.writeFileSync(path.resolve(process.cwd(), 'docs/BENCHMARK_REPORT.md'), report);
    expect(rows.length).toBe(4);
  }, 180000);
});
