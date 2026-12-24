import React from 'react';
import { ClipboardCheck, CheckCircle2, MessageSquare } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { StatusBadge, formatShortDate } from '@/components/common/ui';

export function ReviewWorkflowView() {
  const store = useStudioStore();

  const items = store.contentObjects.map((obj) => {
    const rev = store.contentRevisions
      .filter((r) => r.objectId === obj.id)
      .sort((a, b) => b.revisionNumber - a.revisionNumber)[0];
    return { obj, rev };
  });

  return (
    <div className="h-full overflow-y-auto p-5 space-y-5">
      <div>
        <h1 className="text-base font-semibold text-navy-900 dark:text-white flex items-center gap-2">
          <ClipboardCheck className="w-4 h-4 text-navy-700" /> Review &amp; Approval Workflow
        </h1>
        <p className="text-xs text-slate-500">
          Draft → Technical Review → Language Review → Approved → Released → Superseded. Standalone local workflow records are audit-logged (not multi-user enterprise authentication).
        </p>
      </div>

      <div className="bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-steel-50 dark:bg-navy-950 text-left text-[11px] text-slate-600">
            <tr>
              <th className="px-3 py-2">Code</th>
              <th className="px-3 py-2">Title</th>
              <th className="px-3 py-2">Latest Rev</th>
              <th className="px-3 py-2">Safety</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2">Workflow Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel-100 dark:divide-navy-800">
            {items.map(({ obj, rev }) => {
              if (!rev) return null;
              return (
                <tr key={obj.id}>
                  <td className="px-3 py-2 font-mono text-[11px]">{obj.code}</td>
                  <td className="px-3 py-2 font-medium">{obj.title}</td>
                  <td className="px-3 py-2 font-mono">r{rev.revisionNumber}</td>
                  <td className="px-3 py-2">{obj.isSafetyCritical ? <span className="text-[10px] font-bold text-red-700">CRITICAL</span> : '—'}</td>
                  <td className="px-3 py-2"><StatusBadge status={rev.status} /></td>
                  <td className="px-3 py-2">
                    <div className="flex flex-wrap gap-1">
                      {rev.status === 'draft' && (
                        <button type="button" onClick={() => store.transitionRevisionStatus(obj.id, rev.revisionNumber, 'technical_review')} className="px-2 py-0.5 text-[10.5px] border border-amber-400 text-amber-800 rounded">
                          → Tech Review
                        </button>
                      )}
                      {rev.status === 'technical_review' && (
                        <button type="button" onClick={() => store.transitionRevisionStatus(obj.id, rev.revisionNumber, 'language_review')} className="px-2 py-0.5 text-[10.5px] border border-sky-400 text-sky-800 rounded">
                          → Lang Review
                        </button>
                      )}
                      {(rev.status === 'draft' || rev.status === 'technical_review' || rev.status === 'language_review') && (
                        <button type="button" onClick={() => store.transitionRevisionStatus(obj.id, rev.revisionNumber, 'approved')} className="px-2 py-0.5 text-[10.5px] bg-emerald-700 text-white rounded flex items-center gap-0.5">
                          <CheckCircle2 className="w-3 h-3" /> Approve
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded">
        <div className="px-3 py-2 border-b border-steel-200 dark:border-navy-800 text-xs font-semibold flex items-center gap-1.5">
          <MessageSquare className="w-3.5 h-3.5" /> Reviewer Comments ({store.comments.length})
        </div>
        <div className="divide-y divide-steel-100 dark:divide-navy-800">
          {store.comments.map((c) => {
            const obj = store.contentObjects.find((o) => o.id === c.objectId);
            return (
              <div key={c.id} className="px-3 py-2.5 flex items-start justify-between gap-3 text-xs">
                <div>
                  <div className="font-medium text-navy-900 dark:text-white">
                    {obj?.code ?? c.objectId} (r{c.revisionNumber}) — {c.author}
                  </div>
                  <div className="text-slate-600 dark:text-slate-300 mt-0.5">{c.text}</div>
                  <div className="text-[10px] text-slate-400 mt-0.5">{formatShortDate(c.createdAt)}</div>
                </div>
                <button
                  type="button"
                  onClick={() => store.toggleCommentResolved(c.id)}
                  className="px-2 py-0.5 text-[10.5px] border border-steel-300 dark:border-navy-700 rounded shrink-0"
                >
                  {c.resolved ? 'Resolved ✓' : 'Mark Resolved'}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
