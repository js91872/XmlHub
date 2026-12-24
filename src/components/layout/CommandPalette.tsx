import React, { useEffect, useMemo, useState } from 'react';
import { BookOpen, FileText, Search, Layers, Printer, ShieldCheck, Palette, Settings, Plus } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { cn } from '@/components/common/ui';

export function CommandPalette({ onNewBook }: { onNewBook: () => void }) {
  const open = useStudioStore((s) => s.commandPaletteOpen);
  const setOpen = useStudioStore((s) => s.setCommandPaletteOpen);
  const books = useStudioStore((s) => s.books);
  const objects = useStudioStore((s) => s.contentObjects);
  const openBook = useStudioStore((s) => s.openBook);
  const selectObject = useStudioStore((s) => s.selectObject);
  const setActiveNav = useStudioStore((s) => s.setActiveNav);
  const setEditorMode = useStudioStore((s) => s.setEditorMode);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen(!open);
      } else if (e.key === 'Escape' && open) {
        setOpen(false);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open, setOpen]);

  const items = useMemo(() => {
    const actions = [
      { id: 'act-newbook', label: 'Create New Book', meta: 'Action', icon: Plus, run: () => onNewBook() },
      { id: 'act-pub', label: 'Open Publishing Center', meta: 'Module', icon: Printer, run: () => setActiveNav('publishing') },
      { id: 'act-qa', label: 'Open Quality Inspector (5-C)', meta: 'Module', icon: ShieldCheck, run: () => setActiveNav('quality') },
      { id: 'act-sty', label: 'Open Stylesheet Studio', meta: 'Module', icon: Palette, run: () => setActiveNav('stylesheet') },
      { id: 'act-xml', label: 'Switch to XML Source View', meta: 'Editor Mode', icon: Layers, run: () => { setActiveNav('books'); setEditorMode('xml'); } },
      { id: 'act-set', label: 'Open Settings & Theme', meta: 'System', icon: Settings, run: () => setActiveNav('settings') },
    ];
    const bookItems = books.map((b) => ({
      id: `bk-${b.id}`,
      label: `${b.code} — ${b.title}`,
      meta: 'Book',
      icon: BookOpen,
      run: () => openBook(b.id),
    }));
    const objItems = objects.map((o) => ({
      id: `obj-${o.id}`,
      label: `${o.code} — ${o.title}`,
      meta: o.type,
      icon: FileText,
      run: () => {
        selectObject(o.id);
        setActiveNav('books');
      },
    }));
    const all = [...actions, ...bookItems, ...objItems];
    const q = query.trim().toLowerCase();
    if (!q) return all.slice(0, 18);
    return all.filter((it) => it.label.toLowerCase().includes(q) || it.meta.toLowerCase().includes(q)).slice(0, 20);
  }, [books, objects, query, onNewBook, openBook, selectObject, setActiveNav, setEditorMode]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-navy-950/50 flex items-start justify-center pt-24 px-4"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl bg-white dark:bg-navy-900 border border-steel-300 dark:border-navy-700 rounded shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-3 py-2.5 border-b border-steel-200 dark:border-navy-700">
          <Search className="w-4 h-4 text-steel-500" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search books, ITL codes, components, or commands…"
            className="w-full bg-transparent text-sm outline-none text-slate-900 dark:text-white"
          />
          <kbd className="text-[10px] font-mono px-1.5 py-0.5 bg-steel-100 dark:bg-navy-800 rounded text-slate-500">ESC</kbd>
        </div>
        <div className="max-h-80 overflow-y-auto divide-y divide-steel-100 dark:divide-navy-800">
          {items.map((item, idx) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  item.run();
                  setOpen(false);
                  setQuery('');
                }}
                className={cn(
                  'w-full flex items-center gap-2.5 px-3 py-2 text-left text-xs hover:bg-navy-50 dark:hover:bg-navy-800',
                  idx === 0 && 'bg-steel-50/70 dark:bg-navy-800/40',
                )}
              >
                <Icon className="w-3.5 h-3.5 text-steel-500 shrink-0" />
                <span className="flex-1 truncate text-slate-800 dark:text-slate-100">{item.label}</span>
                <span className="text-[10px] uppercase tracking-wider text-slate-400">{item.meta}</span>
              </button>
            );
          })}
          {items.length === 0 && (
            <div className="p-6 text-center text-xs text-slate-500">No matching commands or components.</div>
          )}
        </div>
      </div>
    </div>
  );
}
