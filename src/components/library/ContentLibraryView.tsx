import React, { useMemo, useState } from 'react';
import { Search, Plus, Link2, Star, Trash2, LayoutGrid, List, Pin, Copy } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { checkDeletionImpact, getWhereUsed, searchLibrary } from '@/core/services/ccmsService';
import { ContentType, ReuseMode } from '@/types/domain';
import { StatusBadge, cn } from '@/components/common/ui';
import { generateUuid } from '@/core/id/identity';

export function ContentLibraryView() {
  const store = useStudioStore();
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [favOnly, setFavOnly] = useState(false);
  const [viewMode, setViewMode] = useState<'list' | 'grid'>('list');
  const [selectedId, setSelectedId] = useState<string | null>(store.contentObjects[0]?.id ?? null);
  const [reuseMode, setReuseMode] = useState<ReuseMode>('linked');
  const [targetBookId, setTargetBookId] = useState(store.activeBookId ?? store.books[0]?.id ?? '');
  const [showNew, setShowNew] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newType, setNewType] = useState<ContentType>('block');

  const plainTextMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of store.contentRevisions) {
      map.set(r.objectId, `${map.get(r.objectId) ?? ''} ${r.plainTextIndex}`);
    }
    return map;
  }, [store.contentRevisions]);

  const statusMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const o of store.contentObjects) {
      const latest = store.contentRevisions
        .filter((r) => r.objectId === o.id)
        .sort((a, b) => b.revisionNumber - a.revisionNumber)[0];
      if (latest) map.set(o.id, latest.status);
    }
    return map;
  }, [store.contentObjects, store.contentRevisions]);

  const filtered = useMemo(
    () =>
      searchLibrary(
        query,
        store.contentObjects,
        plainTextMap,
        { type: typeFilter, favouritesOnly: favOnly },
        statusMap,
      ),
    [query, store.contentObjects, plainTextMap, typeFilter, favOnly, statusMap],
  );

  const selectedObj = store.contentObjects.find((o) => o.id === selectedId);
  const whereUsed = selectedObj ? getWhereUsed(selectedObj.id, store.placements, store.books) : [];
  const delImpact = selectedObj
    ? checkDeletionImpact(selectedObj.id, store.placements, store.books, store.releases)
    : null;
  const selectedLatestRev = selectedObj
    ? store.contentRevisions
        .filter((r) => r.objectId === selectedObj.id)
        .sort((a, b) => b.revisionNumber - a.revisionNumber)[0]
    : undefined;

  const handleInsert = () => {
    if (!selectedObj || !targetBookId) return;
    const res = store.placeComponentInBook({
      bookId: targetBookId,
      objectId: selectedObj.id,
      reuseMode,
      pinnedRevisionNumber: reuseMode === 'pinned' ? (selectedLatestRev?.revisionNumber ?? 1) : null,
    });
    if (!res.ok) {
      store.pushToast('error', res.reason ?? 'Could not insert component.');
      return;
    }
    store.pushToast('success', `Inserted ${selectedObj.code} (${reuseMode.replace('_', ' ')}) into book.`);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const tag = newType === 'chapter' ? 'chapter' : newType === 'section' ? 'section' : 'block';
    const created = store.createContentObject({
      type: newType,
      title: newTitle.trim(),
      xmlPayload: `<${tag} id="__ID__" code="__CODE__"><title>${newTitle.trim()}</title><para id="${generateUuid()}">Enter reusable technical content here.</para></${tag}>`,
    });
    setSelectedId(created.id);
    setNewTitle('');
    setShowNew(false);
    store.pushToast('success', `Created reusable component ${created.code}.`);
  };

  return (
    <div className="h-full flex overflow-hidden">
      <div className="flex-1 flex flex-col p-4 overflow-hidden gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-semibold text-navy-900 dark:text-white">Content Library (CCMS Repository)</h1>
            <p className="text-xs text-slate-500">Manage reusable chapters, sections, procedures, safety messages &amp; tables independently of individual books.</p>
          </div>
          <button
            type="button"
            onClick={() => setShowNew((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-navy-800 text-white rounded hover:bg-navy-700"
          >
            <Plus className="w-3.5 h-3.5" /> New Reusable Component
          </button>
        </div>

        {showNew && (
          <form onSubmit={handleCreate} className="flex flex-wrap items-center gap-2 p-2.5 bg-navy-50 dark:bg-navy-900 border border-navy-200 dark:border-navy-700 rounded text-xs">
            <input
              required
              autoFocus
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Component title…"
              className="flex-1 min-w-[200px] px-2.5 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950"
            />
            <select value={newType} onChange={(e) => setNewType(e.target.value as ContentType)} className="px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950">
              <option value="chapter">Chapter</option>
              <option value="section">Section</option>
              <option value="block">Information Block</option>
              <option value="procedure">Procedure</option>
              <option value="safety">Safety Message</option>
              <option value="table">Table</option>
            </select>
            <button type="submit" className="px-3 py-1 bg-navy-800 text-white rounded">Create</button>
          </form>
        )}

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by code (ITL-CH-000001), UUID, title, full text, tag, system…"
              className="w-full pl-8 pr-3 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-900"
            />
          </div>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} className="px-2 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-900">
            <option value="all">All Types</option>
            <option value="chapter">Chapters</option>
            <option value="section">Sections</option>
            <option value="block">Blocks</option>
            <option value="procedure">Procedures</option>
            <option value="safety">Safety</option>
            <option value="table">Tables</option>
          </select>
          <button
            type="button"
            onClick={() => setFavOnly((v) => !v)}
            className={cn('px-2.5 py-1.5 border rounded flex items-center gap-1', favOnly ? 'bg-amber-100 border-amber-400 text-amber-900' : 'border-steel-300 dark:border-navy-700 bg-white dark:bg-navy-900')}
          >
            <Star className="w-3.5 h-3.5" /> Favourites
          </button>
          <div className="flex border border-steel-300 dark:border-navy-700 rounded overflow-hidden">
            <button type="button" onClick={() => setViewMode('list')} className={cn('p-1.5', viewMode === 'list' ? 'bg-navy-800 text-white' : 'bg-white dark:bg-navy-900')}><List className="w-3.5 h-3.5" /></button>
            <button type="button" onClick={() => setViewMode('grid')} className={cn('p-1.5', viewMode === 'grid' ? 'bg-navy-800 text-white' : 'bg-white dark:bg-navy-900')}><LayoutGrid className="w-3.5 h-3.5" /></button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto border border-steel-200 dark:border-navy-800 rounded bg-white dark:bg-navy-900">
          {viewMode === 'list' ? (
            <table className="w-full text-xs">
              <thead className="bg-steel-50 dark:bg-navy-950 sticky top-0 border-b border-steel-200 dark:border-navy-800 text-left text-[11px] text-slate-600 dark:text-slate-400">
                <tr>
                  <th className="px-3 py-2 w-8"></th>
                  <th className="px-3 py-2">Code</th>
                  <th className="px-3 py-2">Title</th>
                  <th className="px-3 py-2">Type</th>
                  <th className="px-3 py-2">System</th>
                  <th className="px-3 py-2">Used In</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-steel-100 dark:divide-navy-800">
                {filtered.map((obj) => {
                  const used = getWhereUsed(obj.id, store.placements, store.books).length;
                  const status = (statusMap.get(obj.id) ?? 'draft') as 'draft';
                  return (
                    <tr
                      key={obj.id}
                      onClick={() => setSelectedId(obj.id)}
                      className={cn(
                        'cursor-pointer hover:bg-navy-50/50 dark:hover:bg-navy-800/50',
                        selectedId === obj.id && 'bg-navy-50 dark:bg-navy-800',
                      )}
                    >
                      <td className="px-3 py-2">
                        <button type="button" onClick={(e) => { e.stopPropagation(); store.toggleFavourite(obj.id); }}>
                          <Star className={cn('w-3.5 h-3.5', obj.isFavourite ? 'fill-amber-400 text-amber-500' : 'text-slate-300')} />
                        </button>
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px]">{obj.code}</td>
                      <td className="px-3 py-2 font-medium text-navy-900 dark:text-white">{obj.title}</td>
                      <td className="px-3 py-2 capitalize">{obj.type}</td>
                      <td className="px-3 py-2 text-slate-500">{obj.technicalSystem}</td>
                      <td className="px-3 py-2 font-mono">
                        {used > 0 ? <span className="inline-flex items-center gap-1 text-navy-700 dark:text-steel-300"><Link2 className="w-3 h-3" />{used}</span> : '—'}
                      </td>
                      <td className="px-3 py-2"><StatusBadge status={status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 p-3">
              {filtered.map((obj) => (
                <button
                  key={obj.id}
                  type="button"
                  onClick={() => setSelectedId(obj.id)}
                  className={cn(
                    'text-left p-3 border rounded space-y-1',
                    selectedId === obj.id ? 'border-navy-700 bg-navy-50 dark:bg-navy-800' : 'border-steel-200 dark:border-navy-700',
                  )}
                >
                  <div className="flex justify-between items-center">
                    <span className="font-mono text-[10.5px] text-steel-600">{obj.code}</span>
                    <span className="text-[10px] uppercase text-slate-400">{obj.type}</span>
                  </div>
                  <div className="text-xs font-semibold text-navy-900 dark:text-white">{obj.title}</div>
                  <div className="text-[11px] text-slate-500 line-clamp-2">{obj.description}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Right Preview & Reuse Panel */}
      {selectedObj && (
        <div className="w-80 border-l border-steel-200 dark:border-navy-800 bg-white dark:bg-navy-900 p-4 overflow-y-auto shrink-0 space-y-4 text-xs">
          <div>
            <div className="font-mono text-[11px] text-steel-600 dark:text-steel-300">{selectedObj.code}</div>
            <h2 className="text-sm font-semibold text-navy-900 dark:text-white mt-0.5">{selectedObj.title}</h2>
            <p className="text-slate-500 mt-1">{selectedObj.description}</p>
            <div className="mt-2 font-mono text-[10px] text-slate-400 break-all">UUID: {selectedObj.id}</div>
          </div>

          <div className="p-3 bg-steel-50 dark:bg-navy-950 border border-steel-200 dark:border-navy-800 rounded space-y-2.5">
            <div className="font-semibold text-navy-900 dark:text-white flex items-center gap-1.5">
              <Copy className="w-3.5 h-3.5" /> Insert into Publication
            </div>
            <label className="block">
              <span className="text-slate-500">Target Book</span>
              <select value={targetBookId} onChange={(e) => setTargetBookId(e.target.value)} className="w-full mt-0.5 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-900">
                {store.books.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.title}</option>)}
              </select>
            </label>
            <label className="block">
              <span className="text-slate-500">Reuse Mode</span>
              <select value={reuseMode} onChange={(e) => setReuseMode(e.target.value as ReuseMode)} className="w-full mt-0.5 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-900">
                <option value="linked">A. Linked reusable content</option>
                <option value="pinned">B. Revision-pinned (r{selectedLatestRev?.revisionNumber ?? 1})</option>
                <option value="latest_approved">C. Follow latest approved revision</option>
                <option value="independent_copy">D. Independent copy (new UUID)</option>
                <option value="template_copy">E. Reuse as template (new UUID)</option>
              </select>
            </label>
            <div className="flex gap-2">
              <button type="button" onClick={handleInsert} className="flex-1 py-1.5 bg-navy-800 text-white font-medium rounded hover:bg-navy-700">
                Insert into Book
              </button>
              <button
                type="button"
                onClick={() => {
                  store.selectObject(selectedObj.id);
                  store.setActiveNav('books');
                }}
                className="px-2.5 py-1.5 border border-steel-300 dark:border-navy-700 rounded"
              >
                Edit
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="font-semibold text-[11px] uppercase tracking-wider text-slate-500">
              Where Used ({whereUsed.length})
            </div>
            {whereUsed.map((w) => (
              <button
                key={w.placementId}
                type="button"
                onClick={() => store.openBook(w.bookId)}
                className="w-full text-left p-2 border border-steel-200 dark:border-navy-700 rounded hover:bg-steel-50 dark:hover:bg-navy-800"
              >
                <div className="font-medium text-navy-900 dark:text-white">{w.bookTitle}</div>
                <div className="text-[10.5px] font-mono text-slate-500 flex items-center gap-1.5">
                  <span>{w.bookCode}</span>
                  <span>•</span>
                  {w.reuseMode === 'pinned' ? <span className="inline-flex items-center gap-0.5"><Pin className="w-2.5 h-2.5" />Pinned r{w.pinnedRevisionNumber}</span> : w.reuseMode}
                </div>
              </button>
            ))}
            {whereUsed.length === 0 && <div className="text-slate-400">Not currently placed in any book.</div>}
          </div>

          {delImpact && (
            <div className="pt-2 border-t border-steel-100 dark:border-navy-800 space-y-1.5">
              <div className="text-[10.5px] text-slate-500">{delImpact.reason}</div>
              <button
                type="button"
                disabled={!delImpact.canDelete}
                onClick={() => {
                  const res = store.deleteContentObject(selectedObj.id);
                  store.pushToast(res.ok ? 'success' : 'error', res.reason);
                  if (res.ok) setSelectedId(null);
                }}
                className="flex items-center gap-1 px-2.5 py-1 text-red-700 border border-red-300 rounded disabled:opacity-40"
              >
                <Trash2 className="w-3 h-3" /> Delete Component
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
