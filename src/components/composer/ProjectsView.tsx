import React from 'react';
import { FolderKanban, Plus, BookOpen } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { StatusBadge } from '@/components/common/ui';

export function ProjectsView({ onNewBook }: { onNewBook: () => void }) {
  const store = useStudioStore();
  const platforms = Array.from(new Set(store.books.map((b) => b.variables.brandName || 'General')));

  return (
    <div className="h-full overflow-y-auto p-5 space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-base font-semibold text-navy-900 dark:text-white flex items-center gap-2">
            <FolderKanban className="w-4 h-4 text-navy-700" /> My Projects &amp; Product Platforms
          </h1>
          <p className="text-xs text-slate-500">Publications grouped by brand / tractor platform.</p>
        </div>
        <button type="button" onClick={onNewBook} className="flex items-center gap-1.5 px-3 py-1.5 text-xs bg-navy-800 text-white rounded">
          <Plus className="w-3.5 h-3.5" /> New Book
        </button>
      </div>
      {platforms.map((platform) => (
        <section key={platform} className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-steel-700 dark:text-steel-300">{platform} Platform</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {store.books
              .filter((b) => (b.variables.brandName || 'General') === platform)
              .map((book) => (
                <button
                  key={book.id}
                  type="button"
                  onClick={() => store.openBook(book.id)}
                  className="text-left p-3 bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded hover:border-navy-600 space-y-1.5 text-xs"
                >
                  <div className="flex justify-between items-center">
                    <span className="font-mono text-[10.5px] text-steel-600">{book.code}</span>
                    <StatusBadge status={book.status} />
                  </div>
                  <div className="font-semibold text-navy-900 dark:text-white flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-steel-500 shrink-0" />
                    <span className="truncate">{book.title}</span>
                  </div>
                  <div className="text-[11px] text-slate-500">{book.variables.tractorModel} • {book.variables.market}</div>
                </button>
              ))}
          </div>
        </section>
      ))}
    </div>
  );
}
