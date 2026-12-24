import JSZip from 'jszip';
import { validateArchiveEntries } from '@/core/security/security';
import { generateUuid } from '@/core/id/identity';
import { escapeXml } from '@/core/security/security';

export interface DocxImportedBlock {
  kind: 'heading1' | 'heading2' | 'heading3' | 'paragraph' | 'list-item' | 'table' | 'image';
  text?: string;
  rows?: string[][];
  imageName?: string;
  imageMime?: string;
  imageDataUrl?: string;
  mappedTarget: 'chapter' | 'section' | 'subsection' | 'block' | 'table' | 'asset';
}

export interface DocxImportResult {
  ok: boolean;
  fileName: string;
  blocks: DocxImportedBlock[];
  images: { name: string; mimeType: string; dataUrl: string; byteSize: number }[];
  warnings: string[];
  errors: string[];
  generatedChapters: { title: string; xml: string }[];
}

function getParagraphText(pXml: string): string {
  const runs: string[] = [];
  const tRe = /<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g;
  let m: RegExpExecArray | null;
  while ((m = tRe.exec(pXml)) !== null) {
    runs.push(
      m[1]
        .replace(/&lt;/g, '<')
        .replace(/&gt;/g, '>')
        .replace(/&quot;/g, '"')
        .replace(/&apos;/g, "'")
        .replace(/&amp;/g, '&'),
    );
  }
  return runs.join('').trim();
}

function detectMime(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() ?? 'png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'svg') return 'image/svg+xml';
  if (ext === 'gif') return 'image/gif';
  if (ext === 'webp') return 'image/webp';
  return 'image/png';
}

/**
 * Real OOXML `.docx` importer powered by JSZip.
 * Extracts Heading 1/2/3, paragraphs, list items, tables, and embedded images (`word/media/*`).
 * Enforces Zip Slip & Zip Bomb limits before reading archive entries.
 */
export async function importDocxFile(
  data: ArrayBuffer | Uint8Array | Blob,
  fileName: string,
): Promise<DocxImportResult> {
  const warnings: string[] = [];
  const errors: string[] = [];
  const blocks: DocxImportedBlock[] = [];
  const images: DocxImportResult['images'] = [];

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch (err) {
    return {
      ok: false,
      fileName,
      blocks: [],
      images: [],
      warnings,
      errors: [`Invalid DOCX archive: ${err instanceof Error ? err.message : String(err)}`],
      generatedChapters: [],
    };
  }

  const entries: { name: string; uncompressedSize: number }[] = [];
  zip.forEach((name, file) => {
    const sz = (file as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
    entries.push({ name, uncompressedSize: sz });
  });
  const sec = validateArchiveEntries(entries);
  if (!sec.safe) {
    return { ok: false, fileName, blocks: [], images: [], warnings, errors: sec.reasons, generatedChapters: [] };
  }

  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    return {
      ok: false,
      fileName,
      blocks: [],
      images: [],
      warnings,
      errors: ['Missing word/document.xml — not a valid OOXML DOCX document.'],
      generatedChapters: [],
    };
  }

  // Extract media files
  const mediaFiles = Object.keys(zip.files).filter((k) => k.startsWith('word/media/') && !zip.files[k].dir);
  for (const mf of mediaFiles) {
    const bytes = await zip.file(mf)!.async('uint8array');
    const b64 = await zip.file(mf)!.async('base64');
    const mimeType = detectMime(mf);
    const shortName = mf.split('/').pop() ?? mf;
    const dataUrl = `data:${mimeType};base64,${b64}`;
    images.push({ name: shortName, mimeType, dataUrl, byteSize: bytes.byteLength });
    blocks.push({ kind: 'image', imageName: shortName, imageMime: mimeType, imageDataUrl: dataUrl, mappedTarget: 'asset' });
  }

  const docXml = await docFile.async('string');
  const bodyMatch = /<w:body[^>]*>([\s\S]*)<\/w:body>/.exec(docXml);
  const bodyXml = bodyMatch ? bodyMatch[1] : docXml;

  // Walk top-level <w:p> and <w:tbl> blocks in document order
  const tokenRe = /<w:tbl\b[\s\S]*?<\/w:tbl>|<w:p\b[\s\S]*?<\/w:p>/g;
  let tm: RegExpExecArray | null;
  while ((tm = tokenRe.exec(bodyXml)) !== null) {
    const chunk = tm[0];
    if (chunk.startsWith('<w:tbl')) {
      const rows: string[][] = [];
      const rowRe = /<w:tr\b[\s\S]*?<\/w:tr>/g;
      let rm: RegExpExecArray | null;
      while ((rm = rowRe.exec(chunk)) !== null) {
        const cells: string[] = [];
        const cellRe = /<w:tc\b[\s\S]*?<\/w:tc>/g;
        let cm: RegExpExecArray | null;
        while ((cm = cellRe.exec(rm[0])) !== null) {
          cells.push(getParagraphText(cm[0]));
        }
        if (cells.length > 0) rows.push(cells);
      }
      if (rows.length > 0) {
        blocks.push({ kind: 'table', rows, mappedTarget: 'table' });
      }
      continue;
    }

    const text = getParagraphText(chunk);
    if (!text) continue;
    const styleMatch = /<w:pStyle\s+w:val="([^"]+)"/.exec(chunk);
    const style = styleMatch?.[1] ?? '';
    const isList = /<w:numPr\b/.test(chunk);

    if (/^Heading1|^Title/i.test(style)) {
      blocks.push({ kind: 'heading1', text, mappedTarget: 'chapter' });
    } else if (/^Heading2/i.test(style)) {
      blocks.push({ kind: 'heading2', text, mappedTarget: 'section' });
    } else if (/^Heading3/i.test(style)) {
      blocks.push({ kind: 'heading3', text, mappedTarget: 'subsection' });
    } else if (isList) {
      blocks.push({ kind: 'list-item', text, mappedTarget: 'block' });
    } else {
      blocks.push({ kind: 'paragraph', text, mappedTarget: 'block' });
    }
  }

  // Group extracted blocks into ITL Core XML chapters
  const generatedChapters: { title: string; xml: string }[] = [];
  let curTitle = fileName.replace(/\.docx$/i, '') || 'Imported Document';
  let curParts: string[] = [];

  const flush = () => {
    if (curParts.length === 0 && generatedChapters.length > 0) return;
    generatedChapters.push({
      title: curTitle,
      xml: `<chapter id="__ID__" code="__CODE__"><title>${escapeXml(curTitle)}</title>${curParts.join('')}</chapter>`,
    });
    curParts = [];
  };

  for (const b of blocks) {
    if (b.kind === 'heading1' && b.text) {
      if (curParts.length > 0) flush();
      curTitle = b.text;
    } else if ((b.kind === 'heading2' || b.kind === 'heading3') && b.text) {
      curParts.push(
        `<section id="${generateUuid()}" code="ITL-SEC-000001"><title>${escapeXml(b.text)}</title></section>`,
      );
    } else if (b.kind === 'paragraph' && b.text) {
      curParts.push(`<para id="${generateUuid()}">${escapeXml(b.text)}</para>`);
    } else if (b.kind === 'list-item' && b.text) {
      curParts.push(`<list type="bullet"><item>${escapeXml(b.text)}</item></list>`);
    } else if (b.kind === 'table' && b.rows?.length) {
      const [head, ...body] = b.rows;
      const headXml = `<thead><row>${head.map((c) => `<cell>${escapeXml(c)}</cell>`).join('')}</row></thead>`;
      const bodyXml = `<tbody>${(body.length ? body : [head])
        .map((r) => `<row>${r.map((c) => `<cell>${escapeXml(c)}</cell>`).join('')}</row>`)
        .join('')}</tbody>`;
      curParts.push(
        `<table id="${generateUuid()}" code="ITL-TBL-000001" repeat-header="true"><caption>Imported Table</caption>${headXml}${bodyXml}</table>`,
      );
    }
  }
  flush();

  if (mediaFiles.length > 0) {
    warnings.push(`Extracted ${mediaFiles.length} embedded media asset(s) ready to register in Illustration Library.`);
  }
  if (blocks.length === 0) {
    warnings.push('No text paragraphs or tables were extracted from word/document.xml.');
  }

  return { ok: true, fileName, blocks, images, warnings, errors, generatedChapters };
}
