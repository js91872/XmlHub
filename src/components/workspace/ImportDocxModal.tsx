import React, { useState } from 'react';
import { X, FileUp, CheckCircle2, AlertTriangle } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { importDocxFile, DocxImportResult } from '@/core/import/docxImporter';
import { computeSha256Hex } from '@/core/security/security';

export function ImportDocxModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const store = useStudioStore();
  const [result, setResult] = useState<DocxImportResult | null>(null);
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const parsed = await importDocxFile(await file.arrayBuffer(), file.name);
      setResult(parsed);
    } finally {
      setBusy(false);
    }
  };

  const commitImport = async () => {
    if (!result || !result.ok) return;
    // Register extracted images as reusable illustration assets
    for (const img of result.images) {
      const sum = await computeSha256Hex(img.dataUrl);
      if (!store.assets.some((a) => a.checksumSha256 === sum)) {
        store.addAsset({
          title: img.name.replace(/\.[^.]+$/, ''),
          description: `Extracted from ${result.fileName}`,
          mimeType: img.mimeType,
          extension: img.name.split('.').pop()?.toLowerCase() ?? 'png',
          fileSize: img.byteSize,
          widthPx: 800,
          heightPx: 500,
          dpi: 150,
          checksumSha256: sum,
          dataUrl: img.dataUrl,
          annotations: [],
          rotationDeg: 0,
          language: 'neutral',
          applicability: {},
          status: 'draft',
          author: store.settings.defaultAuthor,
        });
      }
    }

    const book = store.createBook({
      title: result.fileName.replace(/\.docx$/i, '') || 'Imported Word Manual',
      bookKind: 'operators_manual',
      brandName: 'Imported',
      tractorModel: 'Model TBD',
      market: 'Global',
      language: 'en',
      includeDefaultChapters: false,
    });

    for (const ch of result.generatedChapters) {
      const obj = store.createContentObject({
        type: 'chapter',
        title: ch.title,
        description: `Imported from ${result.fileName}`,
        xmlPayload: ch.xml,
      });
      store.placeComponentInBook({ bookId: book.id, objectId: obj.id, reuseMode: 'linked', slot: 'body' });
    }

    store.pushToast(
      'success',
      `Imported "${result.fileName}" → ${book.code} (${result.generatedChapters.length} chapter(s), ${result.images.length} image(s)).`,
    );
    setResult(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-navy-950/60 flex items-center justify-center p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white dark:bg-navy-900 border border-steel-300 dark:border-navy-700 rounded shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 bg-navy-900 text-white">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <FileUp className="w-4 h-4" /> Microsoft Word (.docx) Import Wizard
          </div>
          <button type="button" onClick={onClose} className="text-steel-300 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs">
          <p className="text-slate-600 dark:text-slate-300">
            Maps <strong>Heading 1 → Chapter</strong>, <strong>Heading 2 → Section</strong>, <strong>Heading 3 → Subsection</strong>, paragraphs → Blocks, tables → Table elements, and extracts embedded images (<code className="font-mono">word/media/*</code>) with Zip Slip &amp; size checks.
          </p>
          <label className="inline-flex items-center gap-2 px-3 py-1.5 bg-navy-800 text-white rounded cursor-pointer hover:bg-navy-700">
            <FileUp className="w-3.5 h-3.5" /> {busy ? 'Analyzing…' : 'Choose .docx File…'}
            <input type="file" accept=".docx" onChange={(e) => void handleFile(e)} className="hidden" />
          </label>

          {result && (
            <div className="space-y-2.5 border-t border-steel-200 dark:border-navy-800 pt-3">
              {result.ok ? (
                <div className="flex items-center gap-2 p-2 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 text-emerald-800 dark:text-emerald-300 rounded">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    Parsed <strong>{result.fileName}</strong>: {result.generatedChapters.length} chapter(s),{' '}
                    {result.blocks.filter((b) => b.kind === 'table').length} table(s),{' '}
                    {result.images.length} embedded image(s),{' '}
                    {result.blocks.length} total extracted block(s).
                  </span>
                </div>
              ) : (
                <div className="p-2 bg-red-50 border border-red-300 text-red-800 rounded space-y-0.5">
                  {result.errors.map((err, i) => <div key={i}>• {err}</div>)}
                </div>
              )}

              {result.warnings.map((w, i) => (
                <div key={i} className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/30 border border-amber-300 rounded px-2 py-1">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" /> {w}
                </div>
              ))}

              <div className="max-h-52 overflow-y-auto border border-steel-200 dark:border-navy-700 rounded divide-y divide-steel-100 dark:divide-navy-800">
                {result.blocks.slice(0, 30).map((b, i) => (
                  <div key={i} className="px-2.5 py-1.5 flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase text-steel-600 dark:text-steel-300 w-20 shrink-0">{b.kind}</span>
                    <span className="flex-1 truncate text-slate-700 dark:text-slate-200">
                      {b.text ?? (b.imageName ? `[Image: ${b.imageName}]` : `Table (${b.rows?.length ?? 0} rows)`)}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.5 bg-navy-50 dark:bg-navy-800 rounded font-mono">{b.mappedTarget}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="px-4 py-3 bg-steel-50 dark:bg-navy-950 border-t border-steel-200 dark:border-navy-800 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs border border-steel-300 dark:border-navy-700 rounded">Cancel</button>
          <button
            type="button"
            disabled={!result?.ok}
            onClick={() => void commitImport()}
            className="px-4 py-1.5 text-xs font-medium bg-navy-800 text-white rounded hover:bg-navy-700 disabled:opacity-40"
          >
            Create Book from DOCX
          </button>
        </div>
      </div>
    </div>
  );
}
