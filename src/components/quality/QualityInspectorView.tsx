import React, { useMemo } from 'react';
import { ShieldCheck, AlertTriangle } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { inspectQuality } from '@/core/quality/inspector';

export function QualityInspectorView() {
  const store = useStudioStore();
  const reports = useMemo(() => {
    const ignored = new Set(store.ignoredQualityRules);
    return store.contentObjects.map((obj) => {
      const latest = store.contentRevisions
        .filter((r) => r.objectId === obj.id)
        .sort((a, b) => b.revisionNumber - a.revisionNumber)[0];
      return {
        obj,
        report: inspectQuality(latest?.xmlPayload ?? '<para/>', obj.id, obj.code, store.terminology, ignored),
      };
    });
  }, [store.contentObjects, store.contentRevisions, store.terminology, store.ignoredQualityRules]);

  const avgScore = reports.length
    ? Math.round(reports.reduce((acc, r) => acc + r.report.score, 0) / reports.length)
    : 100;

  return (
    <div className="h-full overflow-y-auto p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold text-navy-900 dark:text-white flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-navy-700" /> Technical Writing Quality Inspector (ITL 5-C)
          </h1>
          <p className="text-xs text-slate-500">Advisory checks for Correct, Clear, Consistent, Controlled, and Careful writing, terminology compliance, units, captions, and safety placeholders.</p>
        </div>
        <div className="px-3 py-1.5 bg-white dark:bg-navy-900 border border-steel-300 dark:border-navy-700 rounded text-xs">
          Repository Avg Score: <strong className="text-navy-900 dark:text-white font-mono">{avgScore}/100</strong>
        </div>
      </div>

      <div className="bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-steel-50 dark:bg-navy-950 text-left text-[11px] text-slate-600 dark:text-slate-400">
            <tr>
              <th className="px-3 py-2">Code</th>
              <th className="px-3 py-2">Title</th>
              <th className="px-3 py-2">Score</th>
              <th className="px-3 py-2">Words</th>
              <th className="px-3 py-2">Avg Sent.</th>
              <th className="px-3 py-2">Issues</th>
              <th className="px-3 py-2">Open</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel-100 dark:divide-navy-800">
            {reports.map(({ obj, report }) => (
              <tr key={obj.id}>
                <td className="px-3 py-2 font-mono text-[11px]">{obj.code}</td>
                <td className="px-3 py-2 font-medium">{obj.title}</td>
                <td className="px-3 py-2 font-mono font-bold">{report.score}</td>
                <td className="px-3 py-2 font-mono">{report.wordCount}</td>
                <td className="px-3 py-2 font-mono">{report.avgSentenceLength}</td>
                <td className="px-3 py-2">
                  {report.issues.length === 0 ? (
                    <span className="text-emerald-700">Clean</span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-amber-700">
                      <AlertTriangle className="w-3 h-3" /> {report.issues.length}
                    </span>
                  )}
                </td>
                <td className="px-3 py-2">
                  <button
                    type="button"
                    onClick={() => {
                      store.selectObject(obj.id);
                      store.setActiveNav('books');
                    }}
                    className="text-navy-700 dark:text-steel-300 hover:underline"
                  >
                    Inspect
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
