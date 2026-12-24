import React, { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import pdfjsWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { ChevronLeft, ChevronRight, ZoomIn, ZoomOut, Columns2, ScrollText, File } from 'lucide-react';
import { cn } from '@/components/common/ui';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker;

function PdfPageCanvas({
  pdfDoc,
  pageNumber,
  scale,
}: {
  pdfDoc: pdfjsLib.PDFDocumentProxy;
  pageNumber: number;
  scale: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    let cancelled = false;
    let renderTask: pdfjsLib.RenderTask | null = null;
    (async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled || !canvasRef.current) return;
        const viewport = page.getViewport({ scale });
        const canvas = canvasRef.current;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        renderTask = page.render({ canvasContext: ctx, viewport, canvas });
        await renderTask.promise;
      } catch {
        // Ignore cancellation
      }
    })();
    return () => {
      cancelled = true;
      renderTask?.cancel();
    };
  }, [pdfDoc, pageNumber, scale]);

  return (
    <canvas
      ref={canvasRef}
      className="bg-white shadow-md border border-slate-300 mx-auto block"
    />
  );
}

/**
 * Bundled offline PDF.js canvas viewer.
 * Works identically in Chrome and Windows WebView2 without relying on browser PDF plugins.
 */
export function PdfJsViewer({ pdfBytes }: { pdfBytes: Uint8Array }) {
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [currentPage, setCurrentPage] = useState(1);
  const [scale, setScale] = useState(1.1);
  const [layout, setLayout] = useState<'continuous' | 'single' | 'facing'>('continuous');
  const [showThumbs, setShowThumbs] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const copy = new Uint8Array(pdfBytes); // Copy so PDF.js worker transfer doesn't detach caller buffer
    const loadingTask = pdfjsLib.getDocument({ data: copy });
    loadingTask.promise
      .then((doc) => {
        if (!active) {
          return;
        }
        setPdfDoc(doc);
        setNumPages(doc.numPages);
        setCurrentPage(1);
        setError(null);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : String(err));
      });
    return () => {
      active = false;
      void loadingTask.destroy();
    };
  }, [pdfBytes]);

  if (error) {
    return <div className="p-6 text-xs text-red-700">Offline PDF.js failed to render PDF: {error}</div>;
  }
  if (!pdfDoc) {
    return <div className="p-8 text-xs text-slate-500 text-center">Loading bundled offline PDF.js viewer…</div>;
  }

  const visiblePages =
    layout === 'single'
      ? [currentPage]
      : layout === 'facing'
        ? currentPage + 1 <= numPages
          ? [currentPage, currentPage + 1]
          : [currentPage]
        : Array.from({ length: numPages }, (_, i) => i + 1);

  return (
    <div className="h-full flex flex-col overflow-hidden bg-slate-600">
      {/* Sub-toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1 bg-slate-800 text-slate-100 text-[11px] shrink-0">
        <div className="flex items-center gap-1.5">
          <button type="button" onClick={() => setShowThumbs((v) => !v)} className={cn('px-2 py-0.5 rounded border border-slate-600', showThumbs && 'bg-slate-600')}>
            Thumbs
          </button>
          <button type="button" disabled={currentPage <= 1} onClick={() => setCurrentPage((p) => Math.max(1, p - (layout === 'facing' ? 2 : 1)))} className="p-1 hover:bg-slate-700 rounded disabled:opacity-40"><ChevronLeft className="w-3.5 h-3.5" /></button>
          <span className="font-mono">{currentPage} / {numPages}</span>
          <button type="button" disabled={currentPage >= numPages} onClick={() => setCurrentPage((p) => Math.min(numPages, p + (layout === 'facing' ? 2 : 1)))} className="p-1 hover:bg-slate-700 rounded disabled:opacity-40"><ChevronRight className="w-3.5 h-3.5" /></button>
        </div>

        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setLayout('continuous')} className={cn('px-2 py-0.5 rounded flex items-center gap-1', layout === 'continuous' && 'bg-navy-700')} title="Continuous scroll"><ScrollText className="w-3 h-3" />Scroll</button>
          <button type="button" onClick={() => setLayout('single')} className={cn('px-2 py-0.5 rounded flex items-center gap-1', layout === 'single' && 'bg-navy-700')} title="Single page"><File className="w-3 h-3" />Single</button>
          <button type="button" onClick={() => setLayout('facing')} className={cn('px-2 py-0.5 rounded flex items-center gap-1', layout === 'facing' && 'bg-navy-700')} title="Facing pages"><Columns2 className="w-3 h-3" />Facing</button>
        </div>

        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setScale((s) => Math.max(0.5, Math.round((s - 0.15) * 100) / 100))} className="p-1 hover:bg-slate-700 rounded"><ZoomOut className="w-3.5 h-3.5" /></button>
          <span className="font-mono w-10 text-center">{Math.round(scale * 100)}%</span>
          <button type="button" onClick={() => setScale((s) => Math.min(2.5, Math.round((s + 0.15) * 100) / 100))} className="p-1 hover:bg-slate-700 rounded"><ZoomIn className="w-3.5 h-3.5" /></button>
          <button type="button" onClick={() => setScale(1.0)} className="px-1.5 py-0.5 border border-slate-600 rounded hover:bg-slate-700">Fit</button>
        </div>
      </div>

      <div className="flex-1 flex overflow-hidden">
        {showThumbs && (
          <div className="w-28 bg-slate-700 border-r border-slate-800 overflow-y-auto overflow-x-hidden p-2 space-y-2 shrink-0">
            {Array.from({ length: numPages }, (_, i) => i + 1).map((pg) => (
              <button
                key={pg}
                type="button"
                onClick={() => setCurrentPage(pg)}
                className={cn(
                  'w-full p-1 rounded border text-center transition-colors',
                  currentPage === pg ? 'border-sky-400 bg-slate-600' : 'border-transparent hover:bg-slate-600/60',
                )}
              >
                <PdfPageCanvas pdfDoc={pdfDoc} pageNumber={pg} scale={0.14} />
                <div className="text-[10px] text-slate-200 mt-0.5 font-mono">{pg}</div>
              </button>
            ))}
          </div>
        )}

        <div className="flex-1 overflow-auto p-4">
          <div className={cn('gap-4', layout === 'facing' ? 'flex justify-center items-start' : 'space-y-4')}>
            {visiblePages.map((pg) => (
              <PdfPageCanvas key={`${pg}-${scale}`} pdfDoc={pdfDoc} pageNumber={pg} scale={scale} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
