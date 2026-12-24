import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Printer, AlertTriangle, Download, RefreshCw, XCircle, FileText, Eye } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { compileBook } from '@/core/compiler/compiler';
import { generatePdfPublication } from '@/core/publishing/publishingEngine';
import { findChildElements, findFirstChild, getAttr, getTextContent, parseXmlLossless, XmlElementNode } from '@/core/xml/ast';
import { CompiledNode } from '@/types/domain';
import { cn } from '@/components/common/ui';
import { PdfJsViewer } from './PdfJsViewer';

// Module-level preview cache keyed by (bookId + manifest rev IDs + stylesheet rev + language + scope)
const pdfPreviewCache = new Map<string, { url: string; bytes: Uint8Array; pageCount: number; sizeBytes: number }>();

export function BookPagePreview() {
  const store = useStudioStore();
  const book = store.books.find((b) => b.id === store.activeBookId) ?? store.books[0];
  const [previewMode, setPreviewMode] = useState<'exact-pdf' | 'draft-layout'>('exact-pdf');
  const [scope, setScope] = useState<'book' | 'active-chapter'>('book');
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [pdfBytes, setPdfBytes] = useState<Uint8Array | null>(null);
  const [pdfMeta, setPdfMeta] = useState<{ pageCount: number; sizeBytes: number; cached: boolean } | null>(null);
  const [rendering, setRendering] = useState(false);
  const [renderError, setRenderError] = useState<string | null>(null);
  const [nonce, setNonce] = useState(0);
  const cancelRef = useRef(false);

  const selectedChapterIds = useMemo(() => {
    if (scope !== 'active-chapter' || !store.activeObjectId) return undefined;
    return [store.activeObjectId];
  }, [scope, store.activeObjectId]);

  const compiled = useMemo(() => {
    if (!book) return null;
    const sheet = store.stylesheets.find((s) => s.id === book.stylesheetId) ?? store.stylesheets[0];
    return compileBook({
      book,
      placements: store.placements,
      contentObjects: store.contentObjects,
      contentRevisions: store.contentRevisions,
      assets: store.assets,
      stylesheet: sheet,
      translations: store.translations,
      selectedChapterIds,
      allowUnapproved: true,
    });
  }, [
    book,
    store.placements,
    store.contentObjects,
    store.contentRevisions,
    store.assets,
    store.stylesheets,
    store.translations,
    selectedChapterIds,
  ]);

  const cacheKey = useMemo(() => {
    if (!compiled) return '';
    const revs = compiled.manifest.map((m) => `${m.objectId}:${m.revisionId}`).join('|');
    return `${compiled.book.id}::${compiled.stylesheet.id}:r${compiled.stylesheet.revision}::${compiled.language}::${scope}::${revs}`;
  }, [compiled, scope]);

  useEffect(() => {
    if (previewMode !== 'exact-pdf' || !compiled || !cacheKey) return;
    if (nonce === 0 && pdfPreviewCache.has(cacheKey)) {
      const hit = pdfPreviewCache.get(cacheKey)!;
      setPdfUrl(hit.url);
      setPdfBytes(hit.bytes);
      setPdfMeta({ pageCount: hit.pageCount, sizeBytes: hit.sizeBytes, cached: true });
      setRenderError(null);
      return;
    }

    cancelRef.current = false;
    setRendering(true);
    setRenderError(null);

    const timer = setTimeout(async () => {
      try {
        const res = await generatePdfPublication(compiled, store.assets, {
          terminology: store.terminology,
          allowMissingAssets: true,
          targetDpi: 150,
        });
        if (cancelRef.current) return;
        const url = URL.createObjectURL(res.blob);
        const bytes = new Uint8Array(await res.blob.arrayBuffer());
        pdfPreviewCache.set(cacheKey, {
          url,
          bytes,
          pageCount: res.pageCount ?? 1,
          sizeBytes: res.sizeBytes,
        });
        setPdfUrl(url);
        setPdfBytes(bytes);
        setPdfMeta({ pageCount: res.pageCount ?? 1, sizeBytes: res.sizeBytes, cached: false });
      } catch (err) {
        if (!cancelRef.current) {
          setRenderError(err instanceof Error ? err.message : String(err));
        }
      } finally {
        if (!cancelRef.current) setRendering(false);
      }
    }, 80);

    return () => {
      clearTimeout(timer);
      cancelRef.current = true;
    };
  }, [previewMode, compiled, cacheKey, nonce, store.assets, store.terminology]);

  if (!book || !compiled) {
    return <div className="p-8 text-xs text-slate-500">Select or create a book to preview pagination.</div>;
  }

  const assetMap = new Map(store.assets.map((a) => [a.id, a]));
  const { stylesheet } = compiled;
  let figCounter = 0;
  let tblCounter = 0;
  const errCount = compiled.diagnostics.filter((d) => d.severity === 'error').length;

  const renderElement = (el: XmlElementNode, key: number): React.ReactNode => {
    switch (el.name) {
      case 'title':
        return null;
      case 'para':
        return <p key={key} className="my-2 text-slate-800" style={{ lineHeight: stylesheet.lineHeight }}>{getTextContent(el)}</p>;
      case 'list': {
        const isOrdered = getAttr(el, 'type') === 'ordered';
        const Tag = isOrdered ? 'ol' : 'ul';
        return (
          <Tag key={key} className={`my-2 pl-5 space-y-1 ${isOrdered ? 'list-decimal' : 'list-disc'}`}>
            {findChildElements(el, 'item').map((it, i) => <li key={i}>{getTextContent(it)}</li>)}
          </Tag>
        );
      }
      case 'procedure': {
        const title = findFirstChild(el, 'title');
        const prereq = findFirstChild(el, 'prereq');
        return (
          <div key={key} className="my-3 border border-slate-300 rounded p-3 bg-slate-50/70">
            {title && <div className="font-bold text-slate-900 mb-1">{getTextContent(title)}</div>}
            {prereq && <div className="text-[11px] italic text-slate-600 mb-2">Prerequisite: {getTextContent(prereq)}</div>}
            <ol className="list-decimal pl-5 space-y-1.5">
              {findChildElements(el, 'step').map((st, i) => {
                const action = findFirstChild(st, 'action');
                const result = findFirstChild(st, 'result');
                return (
                  <li key={i}>
                    <div>{action ? getTextContent(action) : ''}</div>
                    {result && <div className="text-[10.5px] italic text-slate-500">Result: {getTextContent(result)}</div>}
                  </li>
                );
              })}
            </ol>
          </div>
        );
      }
      case 'safety': {
        const level = (getAttr(el, 'level') ?? 'NOTE').toUpperCase();
        const color =
          level === 'DANGER' ? '#c62828' : level === 'WARNING' ? '#e65100' : level === 'CAUTION' ? '#d97706' : level === 'NOTICE' ? '#1565c0' : '#2e7d32';
        const hazard = findFirstChild(el, 'hazard');
        const conseq = findFirstChild(el, 'consequence');
        const avoid = findFirstChild(el, 'avoidance');
        return (
          <div key={key} className="my-3 rounded overflow-hidden" style={{ border: `1.5px solid ${color}` }}>
            <div className="px-3 py-1 font-bold text-white text-[11px] tracking-wider" style={{ background: color }}>⚠ {level}</div>
            <div className="px-3 py-2 text-[11.5px] bg-slate-50 space-y-0.5 text-slate-900">
              {hazard && <div><strong>Hazard:</strong> {getTextContent(hazard)}</div>}
              {conseq && <div><strong>Consequence:</strong> {getTextContent(conseq)}</div>}
              {avoid && <div><strong>Avoidance:</strong> {getTextContent(avoid)}</div>}
            </div>
          </div>
        );
      }
      case 'table': {
        tblCounter += 1;
        const cap = findFirstChild(el, 'caption');
        const thead = findFirstChild(el, 'thead');
        const tbody = findFirstChild(el, 'tbody');
        return (
          <div key={key} className="my-3">
            {cap && <div className="font-semibold text-[11px] mb-1">Table {tblCounter}: {getTextContent(cap)}</div>}
            <table className="w-full border-collapse text-[11px]">
              {thead && (
                <thead>
                  {findChildElements(thead, 'row').map((rw, ri) => (
                    <tr key={ri}>
                      {findChildElements(rw, 'cell').map((c, ci) => (
                        <th key={ci} colSpan={Number(getAttr(c, 'colspan') ?? '1') || 1} className="text-left text-white px-2 py-1 border border-slate-300" style={{ background: stylesheet.primaryColor }}>
                          {getTextContent(c)}
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
              )}
              <tbody>
                {tbody &&
                  findChildElements(tbody, 'row').map((rw, ri) => (
                    <tr key={ri} className={ri % 2 === 1 ? 'bg-slate-50' : ''}>
                      {findChildElements(rw, 'cell').map((c, ci) => (
                        <td key={ci} colSpan={Number(getAttr(c, 'colspan') ?? '1') || 1} style={{ textAlign: (getAttr(c, 'align') ?? 'left') as 'left' | 'center' | 'right' }} className="px-2 py-1 border border-slate-300">
                          {getTextContent(c)}
                        </td>
                      ))}
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        );
      }
      case 'figure': {
        figCounter += 1;
        const asset = assetMap.get(getAttr(el, 'asset-id') ?? '');
        const cap = findFirstChild(el, 'caption');
        const widthPct = Math.max(25, Math.min(100, Number(getAttr(el, 'width-pct') ?? '85') || 85));
        const align = getAttr(el, 'align') ?? 'center';
        return (
          <figure key={key} className="my-3" style={{ textAlign: align as 'left' | 'center' | 'right' }}>
            {asset ? (
              <img src={asset.dataUrl} alt={asset.title} style={{ maxWidth: `${widthPct}%` }} className="inline-block max-h-56 object-contain border border-slate-200 p-1 bg-white" />
            ) : (
              <div className="p-4 border border-dashed border-red-300 text-red-600 text-xs">Missing illustration</div>
            )}
            <figcaption className="text-[10.5px] text-slate-700 mt-1 text-center">
              <strong>Figure {figCounter}:</strong> {cap ? getTextContent(cap) : asset?.title}
            </figcaption>
          </figure>
        );
      }
      case 'block':
      case 'group':
        return <div key={key}>{findChildElements(el).map((c, i) => renderElement(c, i))}</div>;
      default:
        return null;
    }
  };

  const renderNode = (node: CompiledNode): React.ReactNode => {
    const parsed = parseXmlLossless(node.xml);
    const body = parsed.doc?.root
      ? findChildElements(parsed.doc.root).filter((c) => c.name !== 'title' && c.name !== 'section')
      : [];
    return (
      <section key={node.placementId} className="mb-5">
        <div
          className={node.depth === 0 ? 'text-[16pt] font-bold pb-1 mb-2 border-b-2' : node.depth === 1 ? 'text-[12.5pt] font-bold mt-4 mb-1.5' : 'text-[10.5pt] font-bold mt-3 mb-1'}
          style={{ color: stylesheet.headingColor, borderColor: node.depth === 0 ? stylesheet.accentColor : undefined }}
        >
          {node.numberLabel ? `${node.numberLabel}. ` : ''}{node.title}
          <span className="ml-2 text-[8pt] font-mono font-normal text-slate-400">{node.objectCode} r{node.revisionNumber}</span>
        </div>
        {body.map((el, i) => renderElement(el, i))}
        {node.children.map(renderNode)}
      </section>
    );
  };

  const scale = store.zoomPct / 100;
  const pageWidthPx = stylesheet.orientation === 'landscape' ? 880 : 680;

  return (
    <div className="print-only-area h-full flex flex-col bg-steel-200/70 dark:bg-navy-950 overflow-hidden">
      {/* Control Toolbar */}
      <div className="no-print flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-navy-900 px-3 py-1.5 border-b border-steel-300 dark:border-navy-700 text-xs shrink-0">
        <div className="flex items-center gap-2">
          <div className="flex border border-steel-300 dark:border-navy-700 rounded overflow-hidden">
            <button
              type="button"
              onClick={() => setPreviewMode('exact-pdf')}
              className={cn('px-2.5 py-1 flex items-center gap-1', previewMode === 'exact-pdf' ? 'bg-navy-800 text-white' : '')}
            >
              <FileText className="w-3 h-3" /> Exact PDF
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode('draft-layout')}
              className={cn('px-2.5 py-1 flex items-center gap-1', previewMode === 'draft-layout' ? 'bg-navy-800 text-white' : '')}
            >
              <Eye className="w-3 h-3" /> Fast Draft View
            </button>
          </div>
          <select value={scope} onChange={(e) => setScope(e.target.value as 'book' | 'active-chapter')} className="px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950">
            <option value="book">Complete Book</option>
            <option value="active-chapter">Selected Chapter</option>
          </select>
          {pdfMeta && previewMode === 'exact-pdf' && (
            <span className="text-[11px] text-slate-500">
              {pdfMeta.pageCount} page(s) • {(pdfMeta.sizeBytes / 1024).toFixed(1)} KB {pdfMeta.cached ? '(cached)' : '(fresh)'}
            </span>
          )}
          {errCount > 0 && (
            <span className="flex items-center gap-1 text-red-600 font-medium">
              <AlertTriangle className="w-3.5 h-3.5" /> {errCount} error(s)
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {previewMode === 'exact-pdf' && rendering && (
            <button type="button" onClick={() => { cancelRef.current = true; setRendering(false); }} className="flex items-center gap-1 px-2 py-1 border border-red-300 text-red-700 rounded text-[11px]">
              <XCircle className="w-3 h-3" /> Cancel
            </button>
          )}
          {previewMode === 'exact-pdf' && (
            <button type="button" onClick={() => setNonce((n) => n + 1)} className="flex items-center gap-1 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded text-[11px]">
              <RefreshCw className={cn('w-3 h-3', rendering && 'animate-spin')} /> Regenerate
            </button>
          )}
          {pdfUrl && previewMode === 'exact-pdf' && (
            <a href={pdfUrl} download={`${book.code.toLowerCase()}-${compiled.language}.pdf`} className="flex items-center gap-1 px-2.5 py-1 bg-navy-800 text-white rounded text-[11px]">
              <Download className="w-3 h-3" /> Download PDF
            </a>
          )}
          <button type="button" onClick={() => window.print()} className="flex items-center gap-1 px-2.5 py-1 border border-steel-300 dark:border-navy-700 rounded text-[11px]">
            <Printer className="w-3 h-3" /> Print
          </button>
        </div>
      </div>

      {/* Body */}
      {previewMode === 'exact-pdf' ? (
        <div className="flex-1 flex flex-col overflow-hidden relative">
          {rendering && (
            <div className="absolute inset-0 z-10 bg-white/75 dark:bg-navy-950/75 flex items-center justify-center text-xs font-medium text-navy-900 dark:text-white gap-2">
              <RefreshCw className="w-4 h-4 animate-spin" /> Rendering exact PDF from publishing pipeline…
            </div>
          )}
          {renderError ? (
            <div className="p-6 text-xs text-red-700">Failed to render exact PDF: {renderError}</div>
          ) : pdfBytes ? (
            <PdfJsViewer pdfBytes={pdfBytes} />
          ) : (
            <div className="p-8 text-xs text-slate-500 text-center">Preparing exact offline PDF preview…</div>
          )}
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto p-6">
          <div className="space-y-6 flex flex-col items-center" style={{ transform: `scale(${scale})`, transformOrigin: 'top center' }}>
            <div
              className="paper-sheet relative"
              style={{
                width: pageWidthPx,
                minHeight: stylesheet.orientation === 'landscape' ? 600 : 880,
                padding: `${stylesheet.marginsMm.top}mm ${stylesheet.marginsMm.right}mm ${stylesheet.marginsMm.bottom}mm ${stylesheet.marginsMm.left}mm`,
                fontFamily: stylesheet.fontFamily,
                fontSize: `${stylesheet.bodyFontSizePt}pt`,
              }}
            >
              <div className="flex justify-between text-[8pt] text-slate-400 border-b border-slate-200 pb-1.5 mb-5">
                <span>{book.title} | {book.code}</span>
                <span>{stylesheet.headerText}</span>
              </div>
              {compiled.nodes.map(renderNode)}
              <div className="flex justify-between text-[8pt] text-slate-400 border-t border-slate-200 pt-1.5 mt-8">
                <span>{stylesheet.footerText}</span>
                <span>Est. {compiled.totalEstimatedPages} pages (Fast Draft View)</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
