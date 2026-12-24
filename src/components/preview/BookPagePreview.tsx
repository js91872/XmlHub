import React, { useMemo } from 'react';
import { Printer, AlertTriangle } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { compileBook } from '@/core/compiler/compiler';
import { findChildElements, findFirstChild, getAttr, getTextContent, parseXmlLossless, XmlElementNode } from '@/core/xml/ast';
import { CompiledNode } from '@/types/domain';

export function BookPagePreview() {
  const store = useStudioStore();
  const book = store.books.find((b) => b.id === store.activeBookId) ?? store.books[0];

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
      allowUnapproved: true,
    });
  }, [book, store.placements, store.contentObjects, store.contentRevisions, store.assets, store.stylesheets, store.translations]);

  if (!book || !compiled) {
    return <div className="p-8 text-xs text-slate-500">Select or create a book to preview pagination.</div>;
  }

  const assetMap = new Map(store.assets.map((a) => [a.id, a]));
  const { stylesheet } = compiled;
  let figCounter = 0;
  let tblCounter = 0;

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
          level === 'DANGER'
            ? '#c62828'
            : level === 'WARNING'
              ? '#e65100'
              : level === 'CAUTION'
                ? '#d97706'
                : level === 'NOTICE'
                  ? '#1565c0'
                  : '#2e7d32';
        const hazard = findFirstChild(el, 'hazard');
        const conseq = findFirstChild(el, 'consequence');
        const avoid = findFirstChild(el, 'avoidance');
        return (
          <div key={key} className="my-3 rounded overflow-hidden" style={{ border: `1.5px solid ${color}` }}>
            <div className="px-3 py-1 font-bold text-white text-[11px] tracking-wider" style={{ background: color }}>
              ⚠ {level}
            </div>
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
                        <th key={ci} className="text-left text-white px-2 py-1 border border-slate-300" style={{ background: stylesheet.primaryColor }}>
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
                        <td key={ci} className="px-2 py-1 border border-slate-300">{getTextContent(c)}</td>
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
        return (
          <figure key={key} className="my-3 text-center">
            {asset ? (
              <img src={asset.dataUrl} alt={asset.title} className="mx-auto max-h-56 object-contain border border-slate-200 p-1 bg-white" />
            ) : (
              <div className="p-4 border border-dashed border-red-300 text-red-600 text-xs">Missing illustration</div>
            )}
            <figcaption className="text-[10.5px] text-slate-700 mt-1">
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
  const errCount = compiled.diagnostics.filter((d) => d.severity === 'error').length;

  return (
    <div className="print-only-area h-full overflow-y-auto bg-steel-200/70 dark:bg-navy-950 p-6">
      <div className="no-print max-w-4xl mx-auto mb-3 flex flex-wrap items-center justify-between gap-2 bg-white dark:bg-navy-900 px-3 py-2 rounded border border-steel-300 dark:border-navy-700 text-xs">
        <div className="flex items-center gap-3">
          <span className="font-semibold text-navy-900 dark:text-white">{stylesheet.name}</span>
          <span className="text-slate-500">{stylesheet.pageSize} {stylesheet.orientation}</span>
          <span className="text-slate-500">Est. {compiled.totalEstimatedPages} pages • {compiled.figures.length} fig • {compiled.tables.length} tbl</span>
          {errCount > 0 && (
            <span className="flex items-center gap-1 text-red-600 font-medium">
              <AlertTriangle className="w-3.5 h-3.5" /> {errCount} compilation error(s)
            </span>
          )}
        </div>
        <div className="flex items-center gap-2">
          <button type="button" onClick={() => window.print()} className="flex items-center gap-1 px-2.5 py-1 bg-navy-800 text-white rounded text-[11px]">
            <Printer className="w-3 h-3" /> Print Preview
          </button>
        </div>
      </div>

      <div className="space-y-6 flex flex-col items-center" style={{ transform: `scale(${scale})`, transformOrigin: 'top center' }}>
        {/* Cover Page */}
        <div
          className="paper-sheet relative overflow-hidden"
          style={{ width: pageWidthPx, minHeight: stylesheet.orientation === 'landscape' ? 600 : 880, fontFamily: stylesheet.fontFamily }}
        >
          <div className="p-10 text-white" style={{ background: stylesheet.primaryColor }}>
            <div className="text-[11px] uppercase tracking-widest opacity-85 font-semibold">
              {book.variables.brandName} • {book.variables.publicationNumber} • {book.code}
            </div>
            <h1 className="text-[28pt] font-bold mt-4 leading-tight">{book.title}</h1>
            <div className="text-[13pt] opacity-90 mt-2">{book.frontMatter.coverSubtitle}</div>
          </div>
          <div className="p-10 space-y-2 text-[11pt] text-slate-800">
            <div><strong>Tractor Model:</strong> {book.variables.tractorModel}</div>
            <div><strong>Engine:</strong> {book.variables.engineDesignation}</div>
            <div><strong>Transmission:</strong> {book.variables.transmissionDesignation}</div>
            <div><strong>Market / Language:</strong> {book.variables.market} / {compiled.language.toUpperCase()}</div>
            <div><strong>Revision:</strong> {book.variables.revision} &nbsp;|&nbsp; <strong>Date:</strong> {book.variables.publicationDate}</div>
            <div className="mt-10 p-3 bg-amber-50 border border-amber-400 text-amber-900 text-[9.5pt] rounded">
              DEMONSTRATION DATA — Synthetic sample specifications and procedures. Not approved engineering documentation.
            </div>
          </div>
          {stylesheet.watermarkText && (
            <div className="pointer-events-none select-none absolute bottom-16 right-10 text-[64pt] font-bold tracking-widest text-slate-200/70 -rotate-12">
              {stylesheet.watermarkText}
            </div>
          )}
        </div>

        {/* Content Sheet */}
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

          {book.frontMatter.includeToc && (
            <div className="mb-6 pb-4 border-b border-slate-200">
              <h2 className="text-[14pt] font-bold mb-2" style={{ color: stylesheet.headingColor }}>Table of Contents</h2>
              <div className="space-y-1 text-[9.5pt]">
                {compiled.toc.map((t, i) => (
                  <div key={i} className="flex justify-between" style={{ paddingLeft: (t.level - 1) * 14 }}>
                    <span>{t.numberLabel ? `${t.numberLabel}. ` : ''}{t.title}</span>
                    <span className="text-slate-400">p. {t.estimatedPage}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {compiled.nodes.map(renderNode)}

          <div className="flex justify-between text-[8pt] text-slate-400 border-t border-slate-200 pt-1.5 mt-8">
            <span>{stylesheet.footerText}</span>
            <span>Est. {compiled.totalEstimatedPages} pages</span>
          </div>
        </div>
      </div>
    </div>
  );
}
