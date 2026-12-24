import React, { useState } from 'react';
import { X, BookOpen } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { BookRecord } from '@/types/domain';

export function NewBookModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const store = useStudioStore();
  const [title, setTitle] = useState('');
  const [bookKind, setBookKind] = useState<BookRecord['bookKind']>('operators_manual');
  const [brandName, setBrandName] = useState('Solis');
  const [tractorModel, setTractorModel] = useState('Solis 5015 E');
  const [market, setMarket] = useState('Export / Global');
  const [language, setLanguage] = useState('en');
  const [stylesheetId, setStylesheetId] = useState(store.stylesheets[0]?.id ?? 'sty-solis-op');
  const [cloneFromBookId, setCloneFromBookId] = useState('');
  const [includeSafety, setIncludeSafety] = useState(true);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const book = store.createBook({
      title: title.trim(),
      bookKind,
      brandName,
      tractorModel,
      market,
      language,
      stylesheetId,
      cloneFromBookId: cloneFromBookId || undefined,
      includeDefaultChapters: !cloneFromBookId && includeSafety,
    });
    store.pushToast('success', `Created book ${book.code} — "${book.title}".`);
    setTitle('');
    setCloneFromBookId('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-navy-950/60 flex items-center justify-center p-4" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-white dark:bg-navy-900 border border-steel-300 dark:border-navy-700 rounded shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 bg-navy-900 text-white">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <BookOpen className="w-4 h-4" /> New Book Wizard
          </div>
          <button type="button" onClick={onClose} className="text-steel-300 hover:text-white">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Publication Title *</label>
            <input
              required
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Solis 6024 S Operator's Manual"
              className="w-full px-2.5 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Publication Type</label>
              <select
                value={bookKind}
                onChange={(e) => setBookKind(e.target.value as BookRecord['bookKind'])}
                className="w-full px-2 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950"
              >
                <option value="operators_manual">Operator's Manual</option>
                <option value="workshop_manual">Workshop Manual</option>
                <option value="service_manual">Service Manual</option>
                <option value="repair_manual">Repair Manual</option>
                <option value="service_bulletin">Technical Service Bulletin</option>
                <option value="installation">Installation Instructions</option>
                <option value="training">Training Document</option>
                <option value="oem">OEM / White-Label</option>
                <option value="specification">Product Specification</option>
              </select>
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Stylesheet Template</label>
              <select
                value={stylesheetId}
                onChange={(e) => setStylesheetId(e.target.value)}
                className="w-full px-2 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950"
              >
                {store.stylesheets.map((st) => (
                  <option key={st.id} value={st.id}>{st.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Brand</label>
              <input value={brandName} onChange={(e) => setBrandName(e.target.value)} className="w-full px-2 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Tractor Model</label>
              <input value={tractorModel} onChange={(e) => setTractorModel(e.target.value)} className="w-full px-2 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Language</label>
              <select value={language} onChange={(e) => setLanguage(e.target.value)} className="w-full px-2 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950">
                <option value="en">English (en)</option>
                <option value="de">German (de)</option>
                <option value="fr">French (fr)</option>
                <option value="es">Spanish (es)</option>
                <option value="hi">Hindi (hi)</option>
                <option value="pa">Punjabi (pa)</option>
                <option value="ar">Arabic (ar)</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">Market / Region</label>
            <input value={market} onChange={(e) => setMarket(e.target.value)} className="w-full px-2.5 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" />
          </div>

          <div className="border-t border-steel-200 dark:border-navy-700 pt-3">
            <label className="block font-medium text-slate-700 dark:text-slate-200 mb-1">
              Clone Structure from Existing Book (retains linked references)
            </label>
            <select
              value={cloneFromBookId}
              onChange={(e) => setCloneFromBookId(e.target.value)}
              className="w-full px-2 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950"
            >
              <option value="">— Start blank / from template —</option>
              {store.books.map((b) => (
                <option key={b.id} value={b.id}>{b.code} — {b.title}</option>
              ))}
            </select>
          </div>

          {!cloneFromBookId && (
            <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
              <input type="checkbox" checked={includeSafety} onChange={(e) => setIncludeSafety(e.target.checked)} />
              Insert shared "General Safety Guidelines" (ITL-CH-000001) as linked latest-approved chapter
            </label>
          )}
        </div>

        <div className="px-4 py-3 bg-steel-50 dark:bg-navy-950 border-t border-steel-200 dark:border-navy-800 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs border border-steel-300 dark:border-navy-700 rounded">
            Cancel
          </button>
          <button type="submit" className="px-4 py-1.5 text-xs font-medium bg-navy-800 text-white rounded hover:bg-navy-700">
            Create Book
          </button>
        </div>
      </form>
    </div>
  );
}
