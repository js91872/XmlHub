import React from 'react';
import {
  FilePlus,
  FolderOpen,
  Save,
  Upload,
  Download,
  Printer,
  Undo2,
  Redo2,
  Bold,
  Italic,
  Underline,
  Superscript,
  Subscript,
  List,
  BookOpen,
  FileText,
  Table2,
  Image as ImageIcon,
  AlertTriangle,
  ShieldAlert,
  AlertOctagon,
  Info,
  ListOrdered,
  Link2,
  Search,
  CheckCircle2,
  GitBranch,
  Eye,
  FileCode2,
  Globe,
  FileType,
  Layers,
  Archive,
  Maximize2,
  Sparkles,
} from 'lucide-react';
import { RibbonTab } from '@/types/domain';
import { useStudioStore } from '@/store/useStudioStore';
import { BLOCK_TEMPLATES } from '@/core/xml/templates';
import { generateUuid, SequenceAllocator } from '@/core/id/identity';
import { compileBook } from '@/core/compiler/compiler';
import {
  generateConsolidatedXml,
  generateDocxPublication,
  generateHtmlPublication,
  generateModularXmlPackage,
  generatePdfPublication,
  triggerDownload,
} from '@/core/publishing/publishingEngine';
import { exportWorkspacePackage } from '@/core/backup/workspaceBackup';
import { cn } from '@/components/common/ui';

const TABS: RibbonTab[] = ['File', 'Home', 'Insert', 'Layout', 'Library', 'Review', 'Publish'];

function RibbonBtn({
  icon: Icon,
  label,
  onClick,
  disabled,
  title,
  highlight,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  title?: string;
  highlight?: boolean;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      title={title ?? label}
      onClick={onClick}
      className={cn(
        'flex flex-col items-center justify-center gap-0.5 px-2 py-1 rounded text-[10.5px] min-w-[46px] transition-colors',
        highlight
          ? 'bg-navy-800 text-white hover:bg-navy-700 dark:bg-steel-600 dark:hover:bg-steel-500'
          : 'text-slate-700 dark:text-slate-200 hover:bg-steel-100 dark:hover:bg-navy-800',
        disabled && 'opacity-40 cursor-not-allowed hover:bg-transparent',
      )}
    >
      <Icon className="w-3.5 h-3.5 shrink-0" />
      <span className="leading-tight whitespace-nowrap">{label}</span>
    </button>
  );
}

function RibbonSep() {
  return <div className="w-px h-8 bg-steel-200 dark:bg-navy-700 mx-1" />;
}

export function RibbonToolbar({
  onNewBook,
  onImportXml,
  onImportDocx,
}: {
  onNewBook: () => void;
  onImportXml: () => void;
  onImportDocx: () => void;
}) {
  const store = useStudioStore();
  const { activeRibbonTab, setActiveRibbonTab } = store;

  const activeObj = store.contentObjects.find((o) => o.id === store.activeObjectId);
  const activeBook = store.books.find((b) => b.id === store.activeBookId);
  const activeRev = activeObj
    ? store.contentRevisions
        .filter((r) => r.objectId === activeObj.id)
        .sort((a, b) => b.revisionNumber - a.revisionNumber)[0]
    : undefined;

  const insertSnippet = (templateId: string) => {
    if (!activeObj || !activeRev) {
      store.pushToast('warning', 'Select a chapter, section, or block first.');
      return;
    }
    const tpl = BLOCK_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    const alloc = new SequenceAllocator(store.sequences);
    const code = alloc.next(
      tpl.elementTag === 'safety'
        ? 'WRN'
        : tpl.elementTag === 'table'
          ? 'TBL'
          : tpl.elementTag === 'procedure'
            ? 'PRC'
            : tpl.elementTag === 'figure'
              ? 'FIG'
              : 'BLK',
    );
    const snippet = tpl.buildXml(code, store.assets[0]?.id);
    const closingMatch = activeRev.xmlPayload.match(/<\/([a-zA-Z][\w:.-]*)>\s*$/);
    const nextXml = closingMatch
      ? `${activeRev.xmlPayload.slice(0, closingMatch.index)}${snippet}${closingMatch[0]}`
      : `${activeRev.xmlPayload}\n${snippet}`;
    const res = store.updateObjectXml(activeObj.id, nextXml, `Inserted ${tpl.label}`);
    store.setActiveNav('books');
    store.pushToast(
      'success',
      `Inserted ${tpl.label}${res.createdNewRevision ? ` (created draft r${res.revisionNumber})` : ''}.`,
    );
  };

  const quickPublish = async (format: 'pdf' | 'docx' | 'xml-consolidated' | 'xml-modular' | 'html') => {
    if (!activeBook) {
      store.pushToast('warning', 'Open a book first.');
      return;
    }
    const sheet = store.stylesheets.find((s) => s.id === activeBook.stylesheetId) ?? store.stylesheets[0];
    const compiled = compileBook({
      book: activeBook,
      placements: store.placements,
      contentObjects: store.contentObjects,
      contentRevisions: store.contentRevisions,
      assets: store.assets,
      stylesheet: sheet,
      translations: store.translations,
      allowUnapproved: true,
    });
    const errors = compiled.diagnostics.filter((d) => d.severity === 'error');
    if (errors.some((e) => e.ruleId === 'CMP-CIRCULAR-REF')) {
      store.pushToast('error', 'Circular reference detected — publishing blocked.');
      store.setActiveNav('publishing');
      return;
    }
    try {
      const pubOpts = { assets: store.assets, terminology: store.terminology, embedAssetsInXml: true, targetDpi: 300 };
      const res =
        format === 'pdf'
          ? await generatePdfPublication(compiled, store.assets, pubOpts)
          : format === 'docx'
            ? await generateDocxPublication(compiled, store.assets, pubOpts)
            : format === 'xml-consolidated'
              ? generateConsolidatedXml(compiled, pubOpts)
              : format === 'xml-modular'
                ? await generateModularXmlPackage(compiled, store.assets, pubOpts)
                : generateHtmlPublication(compiled, store.assets, pubOpts);

      triggerDownload(res);
      store.recordPublicationRelease({
        bookId: activeBook.id,
        bookCode: activeBook.code,
        bookTitle: activeBook.title,
        format,
        stylesheetId: sheet.id,
        stylesheetRevision: sheet.revision,
        language: compiled.language,
        applicabilityFilter: compiled.applicabilityFilter,
        status: errors.length > 0 ? 'warning' : 'success',
        warningCount: compiled.diagnostics.filter((d) => d.severity === 'warning').length,
        errorCount: errors.length,
        fileSizeBytes: res.sizeBytes,
        fileName: res.fileName,
        manifest: res.manifest,
        assetChecksums: compiled.assetChecksums,
        publishedBy: store.settings.defaultAuthor,
        notes: `Exported via Ribbon (${format}).`,
      });
      store.pushToast('success', `Published ${res.fileName} (${(res.sizeBytes / 1024).toFixed(1)} KB).`);
    } catch (err) {
      store.pushToast('error', `Export failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  const handleBackup = async () => {
    const { blob, fileName } = await exportWorkspacePackage(store.exportSnapshot());
    triggerDownload({ blob, fileName });
    store.pushToast('success', `Workspace backup created: ${fileName}`);
  };

  return (
    <div className="no-print bg-white dark:bg-navy-900 border-b border-steel-200 dark:border-navy-800 shrink-0 select-none">
      {/* Tab strip */}
      <div className="flex items-center justify-between px-2 border-b border-steel-100 dark:border-navy-800 bg-steel-50 dark:bg-navy-950/60 h-7">
        <div className="flex items-center gap-0.5">
          {TABS.map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveRibbonTab(tab)}
              className={cn(
                'px-3 h-7 text-[11px] font-medium border-b-2 transition-colors',
                activeRibbonTab === tab
                  ? 'border-navy-800 text-navy-900 bg-white dark:bg-navy-900 dark:text-white dark:border-steel-400'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-navy-900 dark:hover:text-white',
              )}
            >
              {tab}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2 text-[10.5px] text-slate-500 dark:text-slate-400 pr-1">
          <button
            type="button"
            onClick={() => store.setCommandPaletteOpen(true)}
            className="flex items-center gap-1.5 px-2 py-0.5 rounded border border-steel-200 dark:border-navy-700 bg-white dark:bg-navy-900 hover:border-steel-400 text-[10.5px]"
          >
            <Search className="w-3 h-3" />
            <span>Quick Command…</span>
            <kbd className="px-1 bg-steel-100 dark:bg-navy-800 rounded text-[9.5px] font-mono">Ctrl+K</kbd>
          </button>
          <span
            className={cn(
              'px-1.5 py-0.5 rounded text-[10px] font-medium',
              store.saveStatus === 'saved'
                ? 'text-emerald-700 dark:text-emerald-400'
                : 'text-amber-700 dark:text-amber-400',
            )}
          >
            {store.saveStatus === 'saved' ? '● Saved' : store.saveStatus === 'saving' ? '● Saving…' : '● Unsaved'}
          </span>
        </div>
      </div>

      {/* Ribbon commands */}
      <div className="flex items-center gap-0.5 px-2 py-1 overflow-x-auto h-12">
        {activeRibbonTab === 'File' && (
          <>
            <RibbonBtn icon={FilePlus} label="New Book" onClick={onNewBook} highlight />
            <RibbonBtn icon={FolderOpen} label="Open" onClick={() => store.setActiveNav('books')} />
            <RibbonBtn icon={Save} label="Save" onClick={() => void store.persist().then(() => store.pushToast('success', 'Workspace saved.'))} />
            <RibbonSep />
            <RibbonBtn icon={Upload} label="Import XML" onClick={onImportXml} />
            <RibbonBtn icon={FileType} label="Import DOCX" onClick={onImportDocx} />
            <RibbonBtn icon={Download} label="Export" onClick={() => store.setActiveNav('publishing')} />
            <RibbonBtn icon={Printer} label="Print" onClick={() => { store.setActiveNav('books'); store.setEditorMode('preview'); setTimeout(() => window.print(), 250); }} />
            <RibbonSep />
            <RibbonBtn icon={Archive} label="Backup" onClick={() => void handleBackup()} />
            <RibbonBtn icon={Sparkles} label="Demo Reset" onClick={() => store.setActiveNav('admin')} />
          </>
        )}

        {activeRibbonTab === 'Home' && (
          <>
            <RibbonBtn icon={Undo2} label="Undo" onClick={store.undoXml} disabled={store.xmlUndoStack.length === 0} />
            <RibbonBtn icon={Redo2} label="Redo" onClick={store.redoXml} disabled={store.xmlRedoStack.length === 0} />
            <RibbonSep />
            <RibbonBtn icon={Bold} label="Bold" onClick={() => document.execCommand('bold')} title="Bold inline text" />
            <RibbonBtn icon={Italic} label="Italic" onClick={() => document.execCommand('italic')} title="Italic inline text" />
            <RibbonBtn icon={Underline} label="Underline" onClick={() => document.execCommand('underline')} title="Underline" />
            <RibbonBtn icon={Superscript} label="Sup" onClick={() => document.execCommand('superscript')} title="Superscript" />
            <RibbonBtn icon={Subscript} label="Sub" onClick={() => document.execCommand('subscript')} title="Subscript" />
            <RibbonSep />
            <RibbonBtn icon={Search} label="Find" onClick={() => store.setCommandPaletteOpen(true)} />
            <RibbonBtn icon={BookOpen} label="Visual" onClick={() => { store.setActiveNav('books'); store.setEditorMode('visual'); }} />
            <RibbonBtn icon={Layers} label="Tree" onClick={() => { store.setActiveNav('books'); store.setEditorMode('tree'); }} />
            <RibbonBtn icon={FileCode2} label="XML" onClick={() => { store.setActiveNav('books'); store.setEditorMode('xml'); }} />
            <RibbonBtn icon={Eye} label="Preview" onClick={() => { store.setActiveNav('books'); store.setEditorMode('preview'); }} />
            <RibbonSep />
            <RibbonBtn icon={Maximize2} label="Full Screen" onClick={store.toggleFullScreenAuthor} />
          </>
        )}

        {activeRibbonTab === 'Insert' && (
          <>
            <RibbonBtn
              icon={BookOpen}
              label="Chapter"
              onClick={() => {
                const obj = store.createContentObject({
                  type: 'chapter',
                  title: 'New Chapter',
                  xmlPayload: `<chapter id="__ID__" code="__CODE__"><title>New Chapter</title><para id="${generateUuid()}">Introduce chapter scope here.</para></chapter>`,
                });
                if (store.activeBookId) {
                  store.placeComponentInBook({ bookId: store.activeBookId, objectId: obj.id, reuseMode: 'linked', slot: 'body' });
                }
                store.selectObject(obj.id);
                store.setActiveNav('books');
              }}
              highlight
            />
            <RibbonBtn
              icon={FileText}
              label="Section"
              onClick={() => {
                const obj = store.createContentObject({
                  type: 'section',
                  title: 'New Section',
                  xmlPayload: `<section id="__ID__" code="__CODE__"><title>New Section</title><para id="${generateUuid()}">Enter technical instructions here.</para></section>`,
                });
                if (store.activeBookId) {
                  store.placeComponentInBook({
                    bookId: store.activeBookId,
                    objectId: obj.id,
                    parentPlacementId: store.activePlacementId,
                    reuseMode: 'linked',
                  });
                }
                store.selectObject(obj.id);
                store.setActiveNav('books');
              }}
            />
            <RibbonSep />
            <RibbonBtn icon={FileText} label="Paragraph" onClick={() => insertSnippet('para')} />
            <RibbonBtn icon={List} label="List" onClick={() => insertSnippet('bullet-list')} />
            <RibbonBtn icon={ListOrdered} label="Procedure" onClick={() => insertSnippet('procedure')} />
            <RibbonBtn icon={Table2} label="Table" onClick={() => insertSnippet('table-spec')} />
            <RibbonBtn icon={ImageIcon} label="Figure" onClick={() => insertSnippet('figure')} />
            <RibbonSep />
            <RibbonBtn icon={AlertOctagon} label="Danger" onClick={() => insertSnippet('safety-danger')} />
            <RibbonBtn icon={AlertTriangle} label="Warning" onClick={() => insertSnippet('safety-warning')} />
            <RibbonBtn icon={ShieldAlert} label="Caution" onClick={() => insertSnippet('safety-caution')} />
            <RibbonBtn icon={Info} label="Note" onClick={() => insertSnippet('safety-note')} />
          </>
        )}

        {activeRibbonTab === 'Layout' && (
          <>
            <RibbonBtn icon={Layers} label="Stylesheet" onClick={() => store.setActiveNav('stylesheet')} highlight />
            <RibbonBtn icon={Eye} label="Page View" onClick={() => { store.setActiveNav('books'); store.setEditorMode('preview'); }} />
            <RibbonSep />
            <RibbonBtn icon={FileText} label="Zoom −" onClick={() => store.setZoomPct(store.zoomPct - 10)} />
            <span className="text-[11px] font-mono px-1.5 text-slate-600 dark:text-slate-300">{store.zoomPct}%</span>
            <RibbonBtn icon={FileText} label="Zoom +" onClick={() => store.setZoomPct(store.zoomPct + 10)} />
          </>
        )}

        {activeRibbonTab === 'Library' && (
          <>
            <RibbonBtn icon={Search} label="Browse" onClick={() => store.setActiveNav('library')} highlight />
            <RibbonBtn icon={ImageIcon} label="Illustrations" onClick={() => store.setActiveNav('illustrations')} />
            <RibbonBtn icon={Link2} label="Templates" onClick={() => store.setActiveNav('templates')} />
            <RibbonBtn icon={GitBranch} label="Where Used" onClick={() => store.setActiveNav('library')} />
          </>
        )}

        {activeRibbonTab === 'Review' && (
          <>
            <RibbonBtn icon={CheckCircle2} label="Quality" onClick={() => store.setActiveNav('quality')} highlight />
            <RibbonBtn icon={BookOpen} label="Terminology" onClick={() => store.setActiveNav('terminology')} />
            <RibbonBtn icon={Globe} label="Translations" onClick={() => store.setActiveNav('translations')} />
            <RibbonBtn icon={GitBranch} label="Workflow" onClick={() => store.setActiveNav('review')} />
            <RibbonSep />
            <RibbonBtn
              icon={CheckCircle2}
              label="Submit Review"
              disabled={!activeObj || !activeRev}
              onClick={() => {
                if (activeObj && activeRev) {
                  store.transitionRevisionStatus(activeObj.id, activeRev.revisionNumber, 'technical_review', 'Submitted via ribbon');
                  store.pushToast('success', `${activeObj.code} r${activeRev.revisionNumber} submitted for Technical Review.`);
                }
              }}
            />
          </>
        )}

        {activeRibbonTab === 'Publish' && (
          <>
            <RibbonBtn icon={Eye} label="Preview Book" onClick={() => { store.setActiveNav('books'); store.setEditorMode('preview'); }} highlight />
            <RibbonSep />
            <RibbonBtn icon={FileText} label="PDF" onClick={() => void quickPublish('pdf')} />
            <RibbonBtn icon={FileType} label="Word DOCX" onClick={() => void quickPublish('docx')} />
            <RibbonBtn icon={FileCode2} label="XML Book" onClick={() => void quickPublish('xml-consolidated')} />
            <RibbonBtn icon={Archive} label="XML Pkg" onClick={() => void quickPublish('xml-modular')} />
            <RibbonBtn icon={Globe} label="HTML" onClick={() => void quickPublish('html')} />
            <RibbonSep />
            <RibbonBtn icon={Printer} label="Batch / Hist" onClick={() => store.setActiveNav('publishing')} />
          </>
        )}
      </div>
    </div>
  );
}
