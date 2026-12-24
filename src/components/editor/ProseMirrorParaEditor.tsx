import React, { useEffect, useRef } from 'react';
import { EditorState } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { history, undo, redo } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import { baseKeymap, toggleMark } from 'prosemirror-commands';
import { ITL_PM_SCHEMA, xmlParaToPmDoc, pmDocToXmlChildren } from '@/core/editor/prosemirrorXml';
import { XmlElementNode, XmlNode } from '@/core/xml/ast';
import { Bold, Italic, Underline, Superscript, Subscript, AlignLeft, AlignCenter, AlignRight, Link2, BookMarked, Undo2, Redo2 } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';

export function ProseMirrorParaEditor({
  element,
  onCommit,
  onPasteTable,
}: {
  element: XmlElementNode;
  onCommit: (children: XmlNode[], align: string | null) => void;
  onPasteTable?: (text: string) => boolean;
}) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const commitRef = useRef(onCommit);
  const pasteRef = useRef(onPasteTable);
  const books = useStudioStore((s) => s.books);
  const objects = useStudioStore((s) => s.contentObjects);
  commitRef.current = onCommit;
  pasteRef.current = onPasteTable;

  useEffect(() => {
    if (!hostRef.current) return;
    const doc = xmlParaToPmDoc(element);
    const state = EditorState.create({
      doc,
      plugins: [
        history(),
        keymap({
          'Mod-z': undo,
          'Mod-y': redo,
          'Shift-Mod-z': redo,
          'Mod-b': toggleMark(ITL_PM_SCHEMA.marks.b),
          'Mod-i': toggleMark(ITL_PM_SCHEMA.marks.i),
          'Mod-u': toggleMark(ITL_PM_SCHEMA.marks.u),
        }),
        keymap(baseKeymap),
      ],
    });

    const view = new EditorView(hostRef.current, {
      state,
      attributes: {
        class:
          'ProseMirror outline-none text-[13px] leading-relaxed text-slate-800 dark:text-slate-100 min-h-[28px] px-1 py-0.5',
      },
      handlePaste: (_view, event) => {
        const plain = event.clipboardData?.getData('text/plain') ?? '';
        if (pasteRef.current && pasteRef.current(plain)) {
          return true;
        }
        return false;
      },
      dispatchTransaction(tr) {
        const nextState = view.state.apply(tr);
        view.updateState(nextState);
        if (tr.docChanged) {
          const { children, align } = pmDocToXmlChildren(nextState.doc);
          commitRef.current(children, align);
        }
      },
    });
    viewRef.current = view;

    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Intentionally initialize per element identity; live typing stays smooth inside ProseMirror state
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [element.attributes.find((a) => a.name === 'id')?.value ?? element.name]);

  const execMark = (name: string, attrs?: Record<string, unknown>) => {
    const view = viewRef.current;
    if (!view) return;
    const markType = ITL_PM_SCHEMA.marks[name];
    if (!markType) return;
    toggleMark(markType, attrs)(view.state, view.dispatch);
    view.focus();
  };

  const setAlign = (align: 'left' | 'center' | 'right') => {
    const view = viewRef.current;
    if (!view) return;
    const tr = view.state.tr.setNodeMarkup(0, undefined, { ...view.state.doc.firstChild?.attrs, align });
    view.dispatch(tr);
    view.focus();
  };

  const insertSymbol = (sym: string) => {
    const view = viewRef.current;
    if (!view) return;
    view.dispatch(view.state.tr.insertText(sym));
    view.focus();
  };

  const insertXref = () => {
    const view = viewRef.current;
    if (!view) return;
    const target = objects[0]?.code ?? books[0]?.code ?? 'ITL-CH-000001';
    const sel = view.state.selection;
    if (sel.empty) {
      const tr = view.state.tr.insertText(target);
      view.dispatch(tr);
      const from = sel.from;
      view.dispatch(view.state.tr.addMark(from, from + target.length, ITL_PM_SCHEMA.marks.xref.create({ target })));
    } else {
      execMark('xref', { target });
    }
    view.focus();
  };

  return (
    <div className="space-y-1">
      {/* Context-sensitive rich-text XML formatting toolbar */}
      <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity flex flex-wrap items-center gap-0.5 text-[10px] text-slate-600 dark:text-slate-300 bg-steel-50 dark:bg-navy-950 border border-steel-200 dark:border-navy-700 rounded px-1 py-0.5">
        <button type="button" onMouseDown={(e) => { e.preventDefault(); const v = viewRef.current; if (v) undo(v.state, v.dispatch); }} className="p-1 hover:bg-steel-200 dark:hover:bg-navy-800 rounded" title="Undo (Ctrl+Z)"><Undo2 className="w-3 h-3" /></button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); const v = viewRef.current; if (v) redo(v.state, v.dispatch); }} className="p-1 hover:bg-steel-200 dark:hover:bg-navy-800 rounded" title="Redo (Ctrl+Y)"><Redo2 className="w-3 h-3" /></button>
        <span className="w-px h-3.5 bg-steel-300 dark:bg-navy-700 mx-0.5" />
        <button type="button" onMouseDown={(e) => { e.preventDefault(); execMark('b'); }} className="p-1 hover:bg-steel-200 dark:hover:bg-navy-800 rounded" title="Bold <b> (Ctrl+B)"><Bold className="w-3 h-3" /></button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); execMark('i'); }} className="p-1 hover:bg-steel-200 dark:hover:bg-navy-800 rounded" title="Italic <i> (Ctrl+I)"><Italic className="w-3 h-3" /></button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); execMark('u'); }} className="p-1 hover:bg-steel-200 dark:hover:bg-navy-800 rounded" title="Underline <u> (Ctrl+U)"><Underline className="w-3 h-3" /></button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); execMark('sup'); }} className="p-1 hover:bg-steel-200 dark:hover:bg-navy-800 rounded" title="Superscript <sup>"><Superscript className="w-3 h-3" /></button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); execMark('sub'); }} className="p-1 hover:bg-steel-200 dark:hover:bg-navy-800 rounded" title="Subscript <sub>"><Subscript className="w-3 h-3" /></button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); execMark('term'); }} className="p-1 hover:bg-steel-200 dark:hover:bg-navy-800 rounded" title="Technical Term <term>"><BookMarked className="w-3 h-3" /></button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); insertXref(); }} className="p-1 hover:bg-steel-200 dark:hover:bg-navy-800 rounded" title="Cross-reference <xref>"><Link2 className="w-3 h-3" /></button>
        <span className="w-px h-3.5 bg-steel-300 dark:bg-navy-700 mx-0.5" />
        <button type="button" onMouseDown={(e) => { e.preventDefault(); setAlign('left'); }} className="p-1 hover:bg-steel-200 dark:hover:bg-navy-800 rounded" title="Align left"><AlignLeft className="w-3 h-3" /></button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); setAlign('center'); }} className="p-1 hover:bg-steel-200 dark:hover:bg-navy-800 rounded" title="Align center"><AlignCenter className="w-3 h-3" /></button>
        <button type="button" onMouseDown={(e) => { e.preventDefault(); setAlign('right'); }} className="p-1 hover:bg-steel-200 dark:hover:bg-navy-800 rounded" title="Align right"><AlignRight className="w-3 h-3" /></button>
        <span className="w-px h-3.5 bg-steel-300 dark:bg-navy-700 mx-0.5" />
        {['°', '±', '×', '≤', '≥', 'µ', 'Nm', '→'].map((sym) => (
          <button
            key={sym}
            type="button"
            onMouseDown={(e) => { e.preventDefault(); insertSymbol(sym); }}
            className="px-1 py-0.5 hover:bg-steel-200 dark:hover:bg-navy-800 rounded font-mono"
            title={`Insert ${sym}`}
          >
            {sym}
          </button>
        ))}
      </div>
      <div ref={hostRef} />
    </div>
  );
}
