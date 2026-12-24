import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  FilePlus,
  Upload,
  FolderOpen,
  Search,
  LayoutGrid,
  List,
  AlertTriangle,
  CheckCircle2,
  Library,
  Clock,
  Printer,
  Link2,
} from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { DEFAULT_BRANDING } from '@/core/branding';
import { StatusBadge, formatShortDate, cn } from '@/components/common/ui';

export function HomeView({
  onNewBook,
  onImportXml,
}: {
  onNewBook: () => void;
  onImportXml: () => void;
}) {
  const store = useStudioStore();
  const [viewMode, setViewMode] = useState<'list' | 'cards'>('list');
  const [search, setSearch] = useState('');

  const filteredBooks = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return store.books;
    return store.books.filter(
      (b) =>
        b.title.toLowerCase().includes(q) ||
        b.code.toLowerCase().includes(q) ||
        b.variables.tractorModel.toLowerCase().includes(q) ||
        b.variables.brandName.toLowerCase().includes(q),
    );
  }, [store.books, search]);

  const draftReviewCount = store.contentRevisions.filter(
    (r) => r.status === 'technical_review' || r.status === 'language_review',
  ).length;
  const outdatedTranslations = store.translations.filter((t) => t.status === 'outdated').length;
  const reusedObjectCount = useMemo(() => {
    const counts = new Map<string, Set<string>>();
    for (const p of store.placements) {
      const s = counts.get(p.objectId) ?? new Set<string>();
      s.add(p.bookId);
      counts.set(p.objectId, s);
    }
    return Array.from(counts.values()).filter((s) => s.size > 1).length;
  }, [store.placements]);

  return (
    <div className="h-full overflow-y-auto p-5 space-y-5">
      {/* Compact enterprise header bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-steel-200 dark:border-navy-800 pb-3">
        <div>
          <h1 className="text-base font-semibold text-navy-900 dark:text-white tracking-tight">
            {store.settings.workspaceName}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {DEFAULT_BRANDING.subtitle} • Offline-First Standalone Repository
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onNewBook}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-navy-800 text-white rounded hover:bg-navy-700"
          >
            <FilePlus className="w-3.5 h-3.5" /> New Book
          </button>
          <button
            type="button"
            onClick={() => store.setActiveNav('books')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-steel-300 dark:border-navy-700 bg-white dark:bg-navy-900 rounded hover:bg-steel-50 dark:hover:bg-navy-800"
          >
            <FolderOpen className="w-3.5 h-3.5" /> Open Book
          </button>
          <button
            type="button"
            onClick={onImportXml}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-steel-300 dark:border-navy-700 bg-white dark:bg-navy-900 rounded hover:bg-steel-50 dark:hover:bg-navy-800"
          >
            <Upload className="w-3.5 h-3.5" /> Import XML
          </button>
          <button
            type="button"
            onClick={() => store.setActiveNav('library')}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-steel-300 dark:border-navy-700 bg-white dark:bg-navy-900 rounded hover:bg-steel-50 dark:hover:bg-navy-800"
          >
            <Library className="w-3.5 h-3.5" /> Create Component
          </button>
        </div>
      </div>

      {/* Synthetic Demo & Provisional Schema Banner */}
      <div className="flex flex-wrap items-center gap-2 px-3 py-2 text-[11px] bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200 rounded">
        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
        <span className="font-semibold">DEMONSTRATION WORKSPACE:</span>
        <span>
          Sample tractor manuals, specs, and illustrations are synthetic demo data — not approved engineering information. Active schema: ITL Core XML v0.1 (Provisional).
        </span>
      </div>

      {/* Compact Workspace Health Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-2.5">
        {[
          { label: 'Books', value: store.books.length, icon: BookOpen, nav: 'books' as const },
          { label: 'Library Components', value: store.contentObjects.length, icon: Library, nav: 'library' as const },
          { label: 'Reused Across Books', value: reusedObjectCount, icon: Link2, nav: 'library' as const },
          { label: 'Awaiting Review', value: draftReviewCount, icon: Clock, nav: 'review' as const },
          { label: 'Outdated Translations', value: outdatedTranslations, icon: AlertTriangle, nav: 'translations' as const },
          { label: 'Published Releases', value: store.releases.length, icon: Printer, nav: 'publishing' as const },
        ].map((metric) => {
          const Icon = metric.icon;
          return (
            <button
              key={metric.label}
              type="button"
              onClick={() => store.setActiveNav(metric.nav)}
              className="flex items-center justify-between px-3 py-2.5 bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded text-left hover:border-steel-400 dark:hover:border-steel-600 transition-colors"
            >
              <div>
                <div className="text-[10.5px] text-slate-500 dark:text-slate-400">{metric.label}</div>
                <div className="text-lg font-bold text-navy-900 dark:text-white leading-tight mt-0.5">
                  {metric.value}
                </div>
              </div>
              <Icon className="w-4 h-4 text-steel-500 shrink-0" />
            </button>
          );
        })}
      </div>

      {/* Publications browser */}
      <section className="space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-steel-700 dark:text-steel-300">
            Recent Publications
          </h2>
          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Quick search books…"
                className="pl-7 pr-2 py-1 text-xs border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-900 w-52 focus:outline-none focus:border-navy-600"
              />
            </div>
            <div className="flex border border-steel-300 dark:border-navy-700 rounded overflow-hidden">
              <button
                type="button"
                onClick={() => setViewMode('list')}
                className={cn('p-1.5', viewMode === 'list' ? 'bg-navy-800 text-white' : 'bg-white dark:bg-navy-900 text-slate-600')}
                title="List view"
              >
                <List className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={cn('p-1.5', viewMode === 'cards' ? 'bg-navy-800 text-white' : 'bg-white dark:bg-navy-900 text-slate-600')}
                title="Compact card view"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {viewMode === 'list' ? (
          <div className="bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-steel-50 dark:bg-navy-950 text-left text-[11px] text-slate-600 dark:text-slate-400 border-b border-steel-200 dark:border-navy-800">
                <tr>
                  <th className="px-3 py-2 font-semibold">Code</th>
                  <th className="px-3 py-2 font-semibold">Publication Title</th>
                  <th className="px-3 py-2 font-semibold">Type</th>
                  <th className="px-3 py-2 font-semibold">Model</th>
                  <th className="px-3 py-2 font-semibold">Components</th>
                  <th className="px-3 py-2 font-semibold">Status</th>
                  <th className="px-3 py-2 font-semibold">Updated</th>
                  <th className="px-3 py-2 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-steel-100 dark:divide-navy-800">
                {filteredBooks.map((book) => {
                  const placementCount = store.placements.filter((p) => p.bookId === book.id).length;
                  return (
                    <tr
                      key={book.id}
                      className="hover:bg-navy-50/50 dark:hover:bg-navy-800/50 cursor-pointer"
                      onClick={() => store.openBook(book.id)}
                    >
                      <td className="px-3 py-2 font-mono text-[11px] text-navy-700 dark:text-steel-300">{book.code}</td>
                      <td className="px-3 py-2 font-medium text-navy-900 dark:text-white">{book.title}</td>
                      <td className="px-3 py-2 capitalize text-slate-600 dark:text-slate-300">
                        {book.bookKind.replace(/_/g, ' ')}
                      </td>
                      <td className="px-3 py-2 text-slate-600 dark:text-slate-300">{book.variables.tractorModel}</td>
                      <td className="px-3 py-2 font-mono text-slate-600 dark:text-slate-300">{placementCount}</td>
                      <td className="px-3 py-2"><StatusBadge status={book.status} /></td>
                      <td className="px-3 py-2 text-slate-500">{formatShortDate(book.updatedAt)}</td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            store.openBook(book.id);
                          }}
                          className="text-navy-700 dark:text-steel-300 hover:underline font-medium"
                        >
                          Open
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            {filteredBooks.map((book) => {
              const placementCount = store.placements.filter((p) => p.bookId === book.id).length;
              return (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => store.openBook(book.id)}
                  className="text-left p-3 bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded hover:border-navy-500 transition-colors flex flex-col justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono text-[10.5px] text-steel-600 dark:text-steel-300">{book.code}</span>
                      <StatusBadge status={book.status} />
                    </div>
                    <div className="text-xs font-semibold text-navy-900 dark:text-white line-clamp-2">{book.title}</div>
                    <div className="text-[11px] text-slate-500 mt-1">{book.variables.tractorModel}</div>
                  </div>
                  <div className="text-[10.5px] text-slate-400 border-t border-steel-100 dark:border-navy-800 pt-1.5 flex justify-between">
                    <span>{placementCount} placed items</span>
                    <span>{book.language.toUpperCase()}</span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Bottom 2-column summary: Recent Components & Releases */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded">
          <div className="px-3 py-2 border-b border-steel-200 dark:border-navy-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-navy-900 dark:text-white">Recently Edited Components</span>
            <button type="button" onClick={() => store.setActiveNav('library')} className="text-[11px] text-navy-700 dark:text-steel-300 hover:underline">
              View All
            </button>
          </div>
          <div className="divide-y divide-steel-100 dark:divide-navy-800">
            {store.contentObjects.slice(0, 5).map((obj) => (
              <div
                key={obj.id}
                onClick={() => {
                  store.selectObject(obj.id);
                  store.setActiveNav('books');
                }}
                className="px-3 py-2 flex items-center justify-between gap-2 text-xs hover:bg-steel-50 dark:hover:bg-navy-800/50 cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="font-medium text-slate-800 dark:text-slate-100 truncate">{obj.title}</div>
                  <div className="text-[10.5px] font-mono text-slate-500">
                    {obj.code} • {obj.type}
                  </div>
                </div>
                {obj.isSafetyCritical && (
                  <span className="px-1.5 py-0.5 text-[9.5px] font-semibold bg-red-50 text-red-700 border border-red-200 rounded shrink-0">
                    SAFETY
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded">
          <div className="px-3 py-2 border-b border-steel-200 dark:border-navy-800 flex items-center justify-between">
            <span className="text-xs font-semibold text-navy-900 dark:text-white">Publication History &amp; Health</span>
            <span className="flex items-center gap-1 text-[10.5px] text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-3 h-3" /> Local DB Healthy
            </span>
          </div>
          <div className="divide-y divide-steel-100 dark:divide-navy-800">
            {store.releases.slice(0, 5).map((rel) => (
              <div key={rel.id} className="px-3 py-2 flex items-center justify-between text-xs gap-2">
                <div className="min-w-0">
                  <div className="font-medium text-slate-800 dark:text-slate-100 truncate">{rel.fileName}</div>
                  <div className="text-[10.5px] text-slate-500">
                    {rel.code} • {rel.bookCode} • {rel.format.toUpperCase()} • {rel.manifest.length} manifest item(s)
                  </div>
                </div>
                <span className="text-[10.5px] text-slate-400 shrink-0">{formatShortDate(rel.publishedAt)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
