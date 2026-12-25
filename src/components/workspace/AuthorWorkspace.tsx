import React, { useMemo, useState } from 'react';
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import {
  GripVertical,
  BookOpen,
  FileText,
  Layers,
  Link2,
  Pin,
  Plus,
  Trash2,
  X,
  PanelLeftClose,
  PanelRightClose,
  PanelLeftOpen,
  PanelRightOpen,
  Eye,
  FileCode2,
  LayoutList,
  AlertTriangle,
  ShieldCheck,
  History,
  CheckCircle2,
} from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { BookPlacement, EditorMode } from '@/types/domain';
import { VisualBlockEditor } from '@/components/editor/VisualBlockEditor';
import { XmlSourceEditor } from '@/components/editor/XmlSourceEditor';
import { StructuredTreeEditor } from '@/components/editor/StructuredTreeEditor';
import { BookPagePreview } from '@/components/preview/BookPagePreview';
import { getWhereUsed } from '@/core/services/ccmsService';
import { inspectQuality } from '@/core/quality/inspector';
import { formatApplicabilitySummary } from '@/core/compiler/applicability';
import { StatusBadge, cn, EmptyState } from '@/components/common/ui';
import { BLOCK_TEMPLATES } from '@/core/xml/templates';
import { SequenceAllocator, generateUuid } from '@/core/id/identity';
import { canInsertChild, ITL_CORE_SCHEMA } from '@/core/xml/schema';
import { parseXmlLossless } from '@/core/xml/ast';

function SortablePlacementRow({
  placement,
  childrenOf,
  depth = 0,
}: {
  placement: BookPlacement;
  childrenOf: (parentId: string) => BookPlacement[];
  depth?: number;
}) {
  const store = useStudioStore();
  const obj = store.contentObjects.find((o) => o.id === placement.objectId);
  const { attributes, listeners, setNodeRef, transform, transition } = useSortable({
    id: placement.placementId,
    disabled: depth > 0,
  });

  if (!obj) return null;
  const usedCount = store.placements.filter((p) => p.objectId === obj.id).length;
  const isSelected = store.activePlacementId === placement.placementId || (!store.activePlacementId && store.activeObjectId === obj.id);
  const style = { transform: CSS.Transform.toString(transform), transition };
  const kids = childrenOf(placement.placementId);

  return (
    <div ref={setNodeRef} style={style}>
      <div
        onClick={() => store.selectObject(obj.id, placement.placementId)}
        style={{ paddingLeft: 6 + depth * 14 }}
        className={cn(
          'group flex items-center gap-1 pr-1.5 py-1.5 text-xs cursor-pointer border-l-2 transition-colors',
          isSelected
            ? 'bg-navy-50 dark:bg-navy-800 border-navy-800 dark:border-steel-400 text-navy-900 dark:text-white font-medium'
            : 'border-transparent hover:bg-steel-100/70 dark:hover:bg-navy-800/40 text-slate-700 dark:text-slate-200',
        )}
      >
        {depth === 0 ? (
          <span {...attributes} {...listeners} className="cursor-grab text-slate-400 hover:text-slate-600 p-0.5" title="Drag to reorder">
            <GripVertical className="w-3 h-3" />
          </span>
        ) : (
          <span className="w-3.5 shrink-0" />
        )}
        {obj.type === 'chapter' ? (
          <BookOpen className="w-3.5 h-3.5 text-navy-700 dark:text-steel-300 shrink-0" />
        ) : (
          <FileText className="w-3.5 h-3.5 text-steel-500 shrink-0" />
        )}
        <span className="truncate flex-1" title={`${obj.code} — ${obj.title}`}>
          {placement.titleOverride ?? obj.title}
        </span>
        {placement.reuseMode === 'pinned' && (
          <span className="text-[9px] px-1 rounded bg-navy-100 dark:bg-navy-700 text-navy-800 dark:text-steel-100 flex items-center gap-0.5 shrink-0" title={`Pinned to r${placement.pinnedRevisionNumber}`}>
            <Pin className="w-2.5 h-2.5" />r{placement.pinnedRevisionNumber}
          </span>
        )}
        {usedCount > 1 && (
          <span title={`Reused in ${usedCount} placements`} className="text-steel-500 shrink-0">
            <Link2 className="w-3 h-3" />
          </span>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            store.removePlacement(placement.placementId);
          }}
          className="opacity-0 group-hover:opacity-100 text-slate-400 hover:text-red-600 p-0.5"
          title="Remove from book (keeps object in library)"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
      {kids.map((k) => (
        <SortablePlacementRow key={k.placementId} placement={k} childrenOf={childrenOf} depth={depth + 1} />
      ))}
    </div>
  );
}

export function AuthorWorkspace({ onNewBook }: { onNewBook: () => void }) {
  const store = useStudioStore();
  const [treeFilter, setTreeFilter] = useState('');
  const [leftTab, setLeftTab] = useState<'tree' | 'palette'>('tree');
  const [rightTab, setRightTab] = useState<'props' | 'revs' | 'quality' | 'vars'>('props');
  const [commentText, setCommentText] = useState('');
  const [contextMenu, setContextMenu] = useState<{ x: number; y: number; placement: BookPlacement } | null>(null);

  const startResize = (side: 'left' | 'right') => (e: React.MouseEvent) => {
    e.preventDefault();
    const startX = e.clientX;
    const initial = side === 'left' ? store.settings.leftPanelWidth : store.settings.rightPanelWidth;
    const onMove = (ev: MouseEvent) => {
      const delta = side === 'left' ? ev.clientX - startX : startX - ev.clientX;
      const clamped = Math.max(210, Math.min(480, initial + delta));
      store.updateSettings(side === 'left' ? { leftPanelWidth: clamped } : { rightPanelWidth: clamped });
    };
    const onUp = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
  };

  const insertPaletteIntoActive = (templateId: string) => {
    const activeO = store.contentObjects.find((o) => o.id === store.activeObjectId);
    if (!activeO) {
      store.pushToast('warning', 'Select a chapter or section first.');
      return;
    }
    const rev = store.contentRevisions
      .filter((r) => r.objectId === activeO.id)
      .sort((a, b) => b.revisionNumber - a.revisionNumber)[0];
    const tpl = BLOCK_TEMPLATES.find((t) => t.id === templateId);
    if (!rev || !tpl) return;
    const parsedRev = parseXmlLossless(rev.xmlPayload);
    const parentTag = parsedRev.doc?.root?.name;
    if (parentTag && !canInsertChild(parentTag, tpl.elementTag, ITL_CORE_SCHEMA)) {
      const allowed = ITL_CORE_SCHEMA.allowedChildren[parentTag]?.join(', ') ?? 'none';
      store.pushToast(
        'warning',
        `Invalid nesting rejected: <${tpl.elementTag}> is not permitted directly inside <${parentTag}>. Allowed: ${allowed}.`,
      );
      return;
    }
    const alloc = new SequenceAllocator(store.sequences);
    const code = alloc.next(
      tpl.elementTag === 'safety' ? 'WRN' : tpl.elementTag === 'table' ? 'TBL' : tpl.elementTag === 'procedure' ? 'PRC' : tpl.elementTag === 'figure' ? 'FIG' : 'BLK',
    );
    const snippet = tpl.buildXml(code, store.assets[0]?.id);
    const closingMatch = rev.xmlPayload.match(/<\/([a-zA-Z][\w:.-]*)>\s*$/);
    const nextXml = closingMatch
      ? `${rev.xmlPayload.slice(0, closingMatch.index)}${snippet}${closingMatch[0]}`
      : `${rev.xmlPayload}\n${snippet}`;
    store.updateObjectXml(activeO.id, nextXml, `Inserted ${tpl.label}`);
    store.setEditorMode('visual');
    store.pushToast('success', `Inserted ${tpl.label}.`);
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const activeBook = store.books.find((b) => b.id === store.activeBookId);
  const activeObj = store.contentObjects.find((o) => o.id === store.activeObjectId);
  const activePlacement = store.placements.find((p) => p.placementId === store.activePlacementId);

  const objectRevs = useMemo(() => {
    if (!activeObj) return [];
    return store.contentRevisions
      .filter((r) => r.objectId === activeObj.id)
      .sort((a, b) => b.revisionNumber - a.revisionNumber);
  }, [activeObj, store.contentRevisions]);

  // Resolve exact revision shown (pinned placement shows pinned revision!)
  const displayedRev = useMemo(() => {
    if (!activeObj) return undefined;
    if (activePlacement?.reuseMode === 'pinned' && activePlacement.pinnedRevisionNumber != null) {
      return objectRevs.find((r) => r.revisionNumber === activePlacement.pinnedRevisionNumber) ?? objectRevs[0];
    }
    return objectRevs[0];
  }, [activeObj, activePlacement, objectRevs]);

  const whereUsed = useMemo(
    () => (activeObj ? getWhereUsed(activeObj.id, store.placements, store.books) : []),
    [activeObj, store.placements, store.books],
  );

  const qualityReport = useMemo(() => {
    if (!activeObj || !displayedRev) return null;
    return inspectQuality(
      displayedRev.xmlPayload,
      activeObj.id,
      activeObj.code,
      store.terminology,
      new Set(store.ignoredQualityRules),
    );
  }, [activeObj, displayedRev, store.terminology, store.ignoredQualityRules]);

  const bookPlacements = useMemo(() => {
    if (!activeBook) return [];
    return store.placements
      .filter((p) => p.bookId === activeBook.id)
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [activeBook, store.placements]);

  const rootPlacements = useMemo(() => {
    const roots = bookPlacements.filter((p) => !p.parentPlacementId);
    const q = treeFilter.trim().toLowerCase();
    if (!q) return roots;
    return roots.filter((p) => {
      const o = store.contentObjects.find((x) => x.id === p.objectId);
      return o && (o.title.toLowerCase().includes(q) || o.code.toLowerCase().includes(q));
    });
  }, [bookPlacements, treeFilter, store.contentObjects]);

  const childrenOf = (parentId: string) => bookPlacements.filter((p) => p.parentPlacementId === parentId);

  const handleDragEnd = (event: DragEndEvent) => {
    if (!activeBook) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const ids = rootPlacements.map((p) => p.placementId);
    const oldIdx = ids.indexOf(String(active.id));
    const newIdx = ids.indexOf(String(over.id));
    if (oldIdx === -1 || newIdx === -1) return;
    store.reorderPlacements(activeBook.id, arrayMove(ids, oldIdx, newIdx));
  };

  const modes: { id: EditorMode; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'visual', label: 'Visual Author', icon: LayoutList },
    { id: 'tree', label: 'Structured Tree', icon: Layers },
    { id: 'xml', label: 'XML Source', icon: FileCode2 },
    { id: 'preview', label: 'Page Preview', icon: Eye },
  ];

  return (
    <div className="h-full flex flex-col overflow-hidden">
      {/* Open Book Tabs + Editor Mode Bar */}
      <div className="no-print flex items-center justify-between bg-steel-100 dark:bg-navy-950 border-b border-steel-200 dark:border-navy-800 px-2 h-8 shrink-0 gap-2">
        <div className="flex items-center gap-1 overflow-x-auto min-w-0">
          {store.openBookIds.map((bid) => {
            const b = store.books.find((x) => x.id === bid);
            if (!b) return null;
            const active = bid === store.activeBookId;
            return (
              <div
                key={bid}
                onClick={() => store.openBook(bid)}
                className={cn(
                  'flex items-center gap-1.5 px-2.5 h-6 rounded-t text-[11px] cursor-pointer border-t border-l border-r shrink-0 max-w-[200px]',
                  active
                    ? 'bg-white dark:bg-navy-900 border-steel-300 dark:border-navy-700 text-navy-900 dark:text-white font-medium'
                    : 'bg-steel-200/60 dark:bg-navy-950 border-transparent text-slate-600 dark:text-slate-400 hover:bg-steel-200',
                )}
              >
                <BookOpen className="w-3 h-3 shrink-0" />
                <span className="truncate">{b.code}: {b.title}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    store.closeBookTab(bid);
                  }}
                  className="hover:text-red-600"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
          <button
            type="button"
            onClick={onNewBook}
            className="p-1 text-slate-500 hover:text-navy-900 dark:hover:text-white"
            title="New book"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="flex items-center gap-0.5 shrink-0">
          {modes.map((m) => {
            const Icon = m.icon;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => store.setEditorMode(m.id)}
                className={cn(
                  'flex items-center gap-1 px-2 py-1 text-[11px] rounded transition-colors',
                  store.editorMode === m.id
                    ? 'bg-navy-800 text-white font-medium'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-steel-200 dark:hover:bg-navy-800',
                )}
              >
                <Icon className="w-3 h-3" />
                <span className="hidden sm:inline">{m.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Three-panel body */}
      <div className="flex-1 flex overflow-hidden">
        {/* LEFT PANEL — Book Hierarchy & Draggable Component Palette */}
        {!store.fullScreenAuthor && !store.settings.leftPanelCollapsed && (
          <>
          <div
            style={{ width: store.settings.leftPanelWidth }}
            className="no-print h-full flex flex-col bg-white dark:bg-navy-900 border-r border-steel-200 dark:border-navy-800 shrink-0"
            onClick={() => setContextMenu(null)}
          >
            <div className="px-2 py-1.5 border-b border-steel-200 dark:border-navy-800 flex items-center justify-between gap-1">
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() => setLeftTab('tree')}
                  className={cn(
                    'px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider rounded',
                    leftTab === 'tree' ? 'bg-navy-800 text-white' : 'text-steel-600 dark:text-steel-300 hover:bg-steel-100',
                  )}
                >
                  Hierarchy
                </button>
                <button
                  type="button"
                  onClick={() => setLeftTab('palette')}
                  className={cn(
                    'px-2 py-0.5 text-[10.5px] font-semibold uppercase tracking-wider rounded',
                    leftTab === 'palette' ? 'bg-navy-800 text-white' : 'text-steel-600 dark:text-steel-300 hover:bg-steel-100',
                  )}
                >
                  Palette
                </button>
              </div>
              <button
                type="button"
                onClick={() => store.updateSettings({ leftPanelCollapsed: true })}
                className="p-0.5 text-slate-400 hover:text-navy-900 dark:hover:text-white"
                title="Collapse panel"
              >
                <PanelLeftClose className="w-3.5 h-3.5" />
              </button>
            </div>

            {leftTab === 'palette' ? (
              <div className="flex-1 overflow-y-auto p-2 space-y-1.5 text-xs">
                <div className="text-[10.5px] text-slate-500 px-1 pb-1">
                  Drag any block into the Visual Editor, or click to insert into the selected section.
                </div>
                {BLOCK_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    draggable
                    onDragStart={(e) => e.dataTransfer.setData('application/x-itl-template', tpl.id)}
                    onClick={() => insertPaletteIntoActive(tpl.id)}
                    className="w-full text-left px-2.5 py-1.5 rounded border border-steel-200 dark:border-navy-700 bg-steel-50/50 dark:bg-navy-950/50 hover:border-navy-600 cursor-grab active:cursor-grabbing flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-navy-900 dark:text-white truncate">{tpl.label}</div>
                      <div className="text-[9.5px] text-slate-400">{tpl.category}</div>
                    </div>
                    <GripVertical className="w-3 h-3 text-slate-400 shrink-0" />
                  </button>
                ))}
              </div>
            ) : (
              <>
            <div className="p-2 border-b border-steel-100 dark:border-navy-800 space-y-1.5">
              <input
                type="search"
                value={treeFilter}
                onChange={(e) => setTreeFilter(e.target.value)}
                placeholder="Filter chapters/sections…"
                className="w-full px-2 py-1 text-xs border border-steel-300 dark:border-navy-700 rounded bg-steel-50 dark:bg-navy-950"
              />
              <div className="flex gap-1">
                <button
                  type="button"
                  disabled={!activeBook}
                  onClick={() => {
                    if (!activeBook) return;
                    const ch = store.createContentObject({
                      type: 'chapter',
                      title: 'New Chapter',
                      xmlPayload: `<chapter id="__ID__" code="__CODE__"><title>New Chapter</title><para id="${generateUuid()}">Chapter introduction.</para></chapter>`,
                    });
                    store.placeComponentInBook({ bookId: activeBook.id, objectId: ch.id, reuseMode: 'linked', slot: 'body' });
                    store.selectObject(ch.id);
                  }}
                  className="flex-1 flex items-center justify-center gap-1 py-1 text-[10.5px] font-medium bg-navy-800 text-white rounded hover:bg-navy-700 disabled:opacity-40"
                >
                  <Plus className="w-3 h-3" /> Chapter
                </button>
                <button
                  type="button"
                  onClick={() => store.setActiveNav('library')}
                  className="flex-1 flex items-center justify-center gap-1 py-1 text-[10.5px] font-medium border border-steel-300 dark:border-navy-700 rounded hover:bg-steel-50 dark:hover:bg-navy-800"
                >
                  <Link2 className="w-3 h-3" /> Reuse
                </button>
              </div>
            </div>

            <div
              className="flex-1 overflow-y-auto py-1"
              onContextMenu={(e) => {
                e.preventDefault();
                if (activePlacement) setContextMenu({ x: e.clientX, y: e.clientY, placement: activePlacement });
              }}
            >
              {activeBook ? (
                <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={handleDragEnd}>
                  <SortableContext items={rootPlacements.map((p) => p.placementId)} strategy={verticalListSortingStrategy}>
                    {rootPlacements.map((p) => (
                      <SortablePlacementRow key={p.placementId} placement={p} childrenOf={childrenOf} />
                    ))}
                  </SortableContext>
                </DndContext>
              ) : (
                <div className="p-4 text-xs text-slate-400">Open or create a book to view its hierarchy.</div>
              )}
              {activeBook && rootPlacements.length === 0 && (
                <div className="p-4 text-xs text-slate-400 text-center">No chapters placed yet. Add a chapter or insert from Content Library.</div>
              )}
            </div>
              </>
            )}
          </div>
          {/* Draggable splitter */}
          <div
            onMouseDown={startResize('left')}
            title="Drag to resize hierarchy panel"
            className="no-print w-1 bg-transparent hover:bg-steel-400/70 cursor-col-resize shrink-0 transition-colors"
          />
          </>
        )}

        {/* CENTRE PANEL — Editor / Preview */}
        <div className="flex-1 flex flex-col overflow-hidden bg-steel-50 dark:bg-navy-950 min-w-0">
          {/* Breadcrumb + panel restore controls */}
          <div className="no-print h-7 px-2.5 flex items-center justify-between border-b border-steel-200 dark:border-navy-800 bg-white dark:bg-navy-900 text-[11px] text-slate-500 shrink-0">
            <div className="flex items-center gap-1.5 min-w-0 truncate">
              {store.settings.leftPanelCollapsed && !store.fullScreenAuthor && (
                <button type="button" onClick={() => store.updateSettings({ leftPanelCollapsed: false })} className="p-0.5 hover:text-navy-900" title="Show Book Hierarchy">
                  <PanelLeftOpen className="w-3.5 h-3.5" />
                </button>
              )}
              {activeBook && <span className="font-medium text-navy-800 dark:text-steel-200 truncate">{activeBook.code}</span>}
              {activeObj && (
                <>
                  <span>/</span>
                  <span className="font-mono text-[10.5px]">{activeObj.code}</span>
                  <span>/</span>
                  <span className="truncate text-slate-800 dark:text-slate-100">{activeObj.title}</span>
                  {displayedRev && <StatusBadge status={displayedRev.status} />}
                </>
              )}
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {activeObj && displayedRev && (
                <span className="font-mono text-[10.5px]">r{displayedRev.revisionNumber}</span>
              )}
              {store.settings.rightPanelCollapsed && !store.fullScreenAuthor && (
                <button type="button" onClick={() => store.updateSettings({ rightPanelCollapsed: false })} className="p-0.5 hover:text-navy-900" title="Show Inspector Panel">
                  <PanelRightOpen className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {store.editorMode === 'preview' ? (
              <BookPagePreview />
            ) : !activeObj || !displayedRev ? (
              <div className="p-8">
                <EmptyState
                  icon={<BookOpen className="w-8 h-8" />}
                  title="Select a component to start authoring"
                  description="Choose any chapter, section, or reusable block from the Book Hierarchy on the left, or create a new book."
                  action={
                    <button type="button" onClick={onNewBook} className="px-3 py-1.5 text-xs bg-navy-800 text-white rounded">
                      Create New Book
                    </button>
                  }
                />
              </div>
            ) : store.editorMode === 'visual' ? (
              <VisualBlockEditor
                xml={displayedRev.xmlPayload}
                objectId={activeObj.id}
                objectCode={activeObj.code}
                isApproved={displayedRev.status === 'approved' || displayedRev.status === 'released'}
                revisionNumber={displayedRev.revisionNumber}
                onChangeXml={(next, note) => {
                  const res = store.updateObjectXml(activeObj.id, next, note);
                  if (res.createdNewRevision) {
                    store.pushToast('info', `Branched new draft r${res.revisionNumber} (approved revision preserved).`);
                  }
                }}
                onSwitchToXml={() => store.setEditorMode('xml')}
              />
            ) : store.editorMode === 'tree' ? (
              <StructuredTreeEditor xml={displayedRev.xmlPayload} />
            ) : (
              <XmlSourceEditor
                xml={displayedRev.xmlPayload}
                objectId={activeObj.id}
                objectCode={activeObj.code}
                onChangeXml={(next, note) => store.updateObjectXml(activeObj.id, next, note)}
              />
            )}
          </div>
        </div>

        {/* RIGHT PANEL — Inspector */}
        {!store.fullScreenAuthor && !store.settings.rightPanelCollapsed && (
          <>
          <div
            onMouseDown={startResize('right')}
            title="Drag to resize inspector panel"
            className="no-print w-1 bg-transparent hover:bg-steel-400/70 cursor-col-resize shrink-0 transition-colors"
          />
          <div
            style={{ width: store.settings.rightPanelWidth }}
            className="no-print h-full flex flex-col bg-white dark:bg-navy-900 border-l border-steel-200 dark:border-navy-800 shrink-0"
          >
            <div className="px-2.5 py-2 border-b border-steel-200 dark:border-navy-800 flex items-center justify-between">
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'props', label: 'Props' },
                    { id: 'revs', label: 'Revs' },
                    { id: 'quality', label: 'QA' },
                    { id: 'vars', label: 'Vars' },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setRightTab(t.id)}
                    className={cn(
                      'px-2 py-0.5 text-[11px] rounded',
                      rightTab === t.id
                        ? 'bg-navy-800 text-white font-medium'
                        : 'text-slate-600 dark:text-slate-300 hover:bg-steel-100 dark:hover:bg-navy-800',
                    )}
                  >
                    {t.label}
                    {t.id === 'quality' && qualityReport && qualityReport.issues.length > 0 && (
                      <span className="ml-1 text-[9.5px] opacity-80">({qualityReport.issues.length})</span>
                    )}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => store.updateSettings({ rightPanelCollapsed: true })}
                className="p-0.5 text-slate-400 hover:text-navy-900 dark:hover:text-white"
              >
                <PanelRightClose className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-3 text-xs space-y-3">
              {rightTab === 'props' && activeObj && displayedRev && (
                <>
                  <div className="space-y-1.5 border-b border-steel-100 dark:border-navy-800 pb-3">
                    <div className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Permanent Identity</div>
                    <div className="font-mono text-xs font-semibold text-navy-900 dark:text-white">{activeObj.code}</div>
                    <div className="font-mono text-[10px] text-slate-500 break-all">{activeObj.id}</div>
                    {activePlacement && (
                      <div className="text-[10px] text-slate-500 pt-1">
                        Placement ID: <span className="font-mono">{activePlacement.placementId.slice(0, 13)}…</span>
                      </div>
                    )}
                  </div>

                  <div className="space-y-2 border-b border-steel-100 dark:border-navy-800 pb-3">
                    <div className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Metadata</div>
                    <label className="block">
                      <span className="text-slate-500">Title</span>
                      <input
                        value={activeObj.title}
                        onChange={(e) => store.updateObjectMetadata(activeObj.id, { title: e.target.value })}
                        className="w-full mt-0.5 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950"
                      />
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-slate-500 block">Type</span>
                        <span className="font-medium capitalize">{activeObj.type}</span>
                      </div>
                      <div>
                        <span className="text-slate-500 block">Language</span>
                        <span className="font-mono uppercase">{activeObj.language}</span>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-500">Status (r{displayedRev.revisionNumber})</span>
                      <StatusBadge status={displayedRev.status} />
                    </div>
                    <label className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                      <input
                        type="checkbox"
                        checked={activeObj.isSafetyCritical}
                        onChange={(e) => store.updateObjectMetadata(activeObj.id, { isSafetyCritical: e.target.checked })}
                      />
                      Safety-critical content (human approval required)
                    </label>
                  </div>

                  {activePlacement && (
                    <div className="space-y-1.5 border-b border-steel-100 dark:border-navy-800 pb-3">
                      <div className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Placement Reuse Mode</div>
                      <select
                        value={activePlacement.reuseMode}
                        onChange={(e) => {
                          const mode = e.target.value as BookPlacement['reuseMode'];
                          store.updatePlacement(activePlacement.placementId, {
                            reuseMode: mode,
                            pinnedRevisionNumber: mode === 'pinned' ? displayedRev.revisionNumber : null,
                          });
                        }}
                        className="w-full px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950"
                      >
                        <option value="linked">Linked reusable (latest)</option>
                        <option value="pinned">Pinned revision (r{activePlacement.pinnedRevisionNumber ?? displayedRev.revisionNumber})</option>
                        <option value="latest_approved">Follow latest approved</option>
                      </select>
                    </div>
                  )}

                  <div className="space-y-1.5 border-b border-steel-100 dark:border-navy-800 pb-3">
                    <div className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Product Applicability</div>
                    <div className="text-[11px] text-slate-700 dark:text-slate-300">
                      {formatApplicabilitySummary(activeObj.applicability)}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider flex items-center justify-between">
                      <span>Where Used ({whereUsed.length})</span>
                      <Link2 className="w-3 h-3" />
                    </div>
                    {whereUsed.map((w) => (
                      <button
                        key={w.placementId}
                        type="button"
                        onClick={() => store.openBook(w.bookId)}
                        className="w-full text-left p-1.5 rounded bg-steel-50 dark:bg-navy-800 hover:bg-navy-50 text-[11px]"
                      >
                        <div className="font-medium truncate">{w.bookTitle}</div>
                        <div className="text-[10px] text-slate-500 font-mono">
                          {w.bookCode} • {w.reuseMode}{w.pinnedRevisionNumber ? ` r${w.pinnedRevisionNumber}` : ''}
                        </div>
                      </button>
                    ))}
                  </div>
                </>
              )}

              {rightTab === 'revs' && activeObj && (
                <div className="space-y-3">
                  <div className="flex items-center gap-1.5 font-semibold text-navy-900 dark:text-white">
                    <History className="w-3.5 h-3.5" /> Revision History
                  </div>
                  {objectRevs.map((rev) => (
                    <div key={rev.id} className="p-2 border border-steel-200 dark:border-navy-700 rounded space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="font-mono font-bold">r{rev.revisionNumber}</span>
                        <StatusBadge status={rev.status} />
                      </div>
                      <div className="text-[11px] text-slate-600 dark:text-slate-300">{rev.changeDescription}</div>
                      <div className="text-[10px] text-slate-400">{rev.author} • {rev.createdAt.slice(0, 10)}</div>
                      {rev.status !== 'approved' && rev.status !== 'released' && (
                        <div className="flex gap-1 pt-1">
                          <button
                            type="button"
                            onClick={() => store.transitionRevisionStatus(activeObj.id, rev.revisionNumber, 'technical_review')}
                            className="px-1.5 py-0.5 text-[10px] border border-amber-400 text-amber-800 rounded"
                          >
                            Review
                          </button>
                          <button
                            type="button"
                            onClick={() => store.transitionRevisionStatus(activeObj.id, rev.revisionNumber, 'approved', 'Approved in inspector')}
                            className="px-1.5 py-0.5 text-[10px] bg-emerald-700 text-white rounded flex items-center gap-0.5"
                          >
                            <CheckCircle2 className="w-2.5 h-2.5" /> Approve
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                  <div className="pt-2 border-t border-steel-100 dark:border-navy-800 space-y-1.5">
                    <div className="font-semibold text-[11px]">Add Review Comment</div>
                    <textarea
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      rows={2}
                      placeholder="Reviewer note…"
                      className="w-full p-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950"
                    />
                    <button
                      type="button"
                      disabled={!commentText.trim()}
                      onClick={() => {
                        if (!displayedRev) return;
                        store.addComment(activeObj.id, displayedRev.revisionNumber, commentText.trim());
                        setCommentText('');
                      }}
                      className="px-2.5 py-1 bg-navy-800 text-white rounded text-[11px] disabled:opacity-40"
                    >
                      Post Comment
                    </button>
                  </div>
                </div>
              )}

              {rightTab === 'quality' && qualityReport && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-navy-700" /> 5-C Score
                    </span>
                    <span className="text-base font-bold text-navy-900 dark:text-white">{qualityReport.score}/100</span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 text-[10.5px]">
                    {Object.entries(qualityReport.fiveCScores).map(([k, v]) => (
                      <div key={k} className="flex justify-between px-2 py-1 bg-steel-50 dark:bg-navy-800 rounded capitalize">
                        <span>{k}</span>
                        <span className="font-mono font-semibold">{v}</span>
                      </div>
                    ))}
                  </div>
                  <div className="space-y-1.5">
                    {qualityReport.issues.map((iss) => (
                      <div key={iss.id} className="p-2 border border-steel-200 dark:border-navy-700 rounded space-y-1 text-[11px]">
                        <div className="flex items-center justify-between">
                          <span className={cn('font-bold uppercase text-[9.5px] flex items-center gap-1', iss.severity === 'error' ? 'text-red-600' : iss.severity === 'warning' ? 'text-amber-600' : 'text-sky-600')}>
                            <AlertTriangle className="w-3 h-3" /> {iss.ruleId}
                          </span>
                          <button type="button" onClick={() => store.ignoreQualityRule(iss.ruleId)} className="text-[10px] text-slate-400 hover:underline">
                            Ignore
                          </button>
                        </div>
                        <div className="text-slate-700 dark:text-slate-200">{iss.message}</div>
                        {iss.suggestion && <div className="text-[10px] text-slate-500 italic">{iss.suggestion}</div>}
                      </div>
                    ))}
                    {qualityReport.issues.length === 0 && (
                      <div className="text-emerald-700 dark:text-emerald-400 text-[11px]">No quality issues detected.</div>
                    )}
                  </div>
                </div>
              )}

              {rightTab === 'vars' && activeBook && (
                <div className="space-y-2">
                  <div className="text-[10px] uppercase font-semibold text-slate-400 tracking-wider">Book-Level Variables</div>
                  <p className="text-[10.5px] text-slate-500">Use <code className="font-mono">{`{{tractorModel}}`}</code> inside content to substitute automatically on preview and publish.</p>
                  {Object.entries(activeBook.variables).map(([key, value]) => (
                    <label key={key} className="block">
                      <span className="text-[10.5px] font-mono text-slate-500">{key}</span>
                      <input
                        value={value}
                        onChange={(e) =>
                          store.updateBook(activeBook.id, {
                            variables: { ...activeBook.variables, [key]: e.target.value },
                          })
                        }
                        className="w-full mt-0.5 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950"
                      />
                    </label>
                  ))}
                </div>
              )}
            </div>
          </div>
          </>
        )}
      </div>

      {/* Right-click contextual menu */}
      {contextMenu && (
        <div
          className="fixed inset-0 z-40"
          onClick={() => setContextMenu(null)}
        >
          <div
            style={{ left: contextMenu.x, top: contextMenu.y }}
            onClick={(e) => e.stopPropagation()}
            className="fixed bg-white dark:bg-navy-900 border border-steel-300 dark:border-navy-700 rounded shadow-xl py-1 w-48 text-xs"
          >
            <button
              type="button"
              className="w-full text-left px-3 py-1.5 hover:bg-navy-50 dark:hover:bg-navy-800"
              onClick={() => {
                const sec = store.createContentObject({
                  type: 'section',
                  title: 'New Child Section',
                  xmlPayload: `<section id="__ID__" code="__CODE__"><title>New Child Section</title><para id="${generateUuid()}">Section content.</para></section>`,
                });
                store.placeComponentInBook({
                  bookId: contextMenu.placement.bookId,
                  objectId: sec.id,
                  parentPlacementId: contextMenu.placement.placementId,
                  reuseMode: 'linked',
                });
                store.selectObject(sec.id);
                setContextMenu(null);
              }}
            >
              Insert Child Section
            </button>
            <button
              type="button"
              className="w-full text-left px-3 py-1.5 hover:bg-navy-50 dark:hover:bg-navy-800"
              onClick={() => {
                store.setActiveNav('library');
                setContextMenu(null);
              }}
            >
              Open Where Used in Library
            </button>
            <button
              type="button"
              className="w-full text-left px-3 py-1.5 hover:bg-red-50 text-red-700"
              onClick={() => {
                store.removePlacement(contextMenu.placement.placementId);
                setContextMenu(null);
              }}
            >
              Remove Placement (Keep Source)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
