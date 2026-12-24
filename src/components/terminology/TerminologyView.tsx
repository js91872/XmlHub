import React, { useState } from 'react';
import { Plus, Trash2, Download } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { StatusBadge } from '@/components/common/ui';
import { triggerDownload } from '@/core/publishing/publishingEngine';

export function TerminologyView() {
  const store = useStudioStore();
  const [term, setTerm] = useState('');
  const [def, setDef] = useState('');
  const [prohibited, setProhibited] = useState('');
  const [abbr, setAbbr] = useState('');
  const [cat, setCat] = useState('General');
  const [deTrans, setDeTrans] = useState('');
  const [hiTrans, setHiTrans] = useState('');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!term.trim() || !def.trim()) return;
    store.addTerminologyEntry({
      preferredTerm: term.trim(),
      definition: def.trim(),
      synonyms: [],
      prohibitedTerms: prohibited.split(',').map((s) => s.trim()).filter(Boolean),
      abbreviation: abbr.trim(),
      category: cat,
      source: 'Company Dictionary',
      standardRef: 'Internal (verify authorized ISO source)',
      language: 'en',
      translations: { ...(deTrans ? { de: deTrans } : {}), ...(hiTrans ? { hi: hiTrans } : {}) },
      status: 'draft',
    });
    setTerm('');
    setDef('');
    setProhibited('');
    setAbbr('');
    setDeTrans('');
    setHiTrans('');
    store.pushToast('success', 'Added terminology entry.');
  };

  const exportCsv = () => {
    const header = 'code,preferred_term,abbreviation,category,prohibited_terms,definition\n';
    const rows = store.terminology
      .map(
        (t) =>
          `"${t.code}","${t.preferredTerm.replace(/"/g, '""')}","${t.abbreviation}","${t.category}","${t.prohibitedTerms.join('; ')}","${t.definition.replace(/"/g, '""')}"`,
      )
      .join('\n');
    const blob = new Blob([header + rows], { type: 'text/csv;charset=utf-8' });
    triggerDownload({ blob, fileName: 'itl-terminology.csv' });
  };

  return (
    <div className="h-full overflow-y-auto p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold text-navy-900 dark:text-white">Terminology Manager &amp; ISO Audit</h1>
          <p className="text-xs text-slate-500">Centralized preferred terms, prohibited alternatives, and multilingual equivalents enforced by the Quality Inspector. Do not fabricate ISO definitions.</p>
        </div>
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-900 cursor-pointer hover:bg-steel-50 dark:hover:bg-navy-800">
            Import CSV
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={async (ev) => {
                const file = ev.target.files?.[0];
                if (!file) return;
                const text = await file.text();
                const lines = text.trim().split(/\r?\n/).slice(1);
                let added = 0;
                for (const line of lines) {
                  const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
                  if (!cols[0]) continue;
                  const termName = cols[1] || cols[0];
                  if (store.terminology.some((t) => t.preferredTerm.toLowerCase() === termName.toLowerCase())) continue;
                  store.addTerminologyEntry({
                    preferredTerm: termName,
                    abbreviation: cols[2] ?? '',
                    category: cols[3] ?? 'Imported',
                    prohibitedTerms: (cols[4] ?? '').split(';').map((s) => s.trim()).filter(Boolean),
                    definition: cols[5] ?? 'Imported from CSV.',
                    synonyms: [],
                    source: file.name,
                    standardRef: 'Verify authorized standard',
                    language: 'en',
                    translations: {},
                    status: 'draft',
                  });
                  added += 1;
                }
                store.pushToast('success', `Imported ${added} terminology entry/entries from ${file.name}.`);
                ev.target.value = '';
              }}
            />
          </label>
          <button type="button" onClick={exportCsv} className="flex items-center gap-1.5 px-3 py-1.5 text-xs border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-900">
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
        </div>
      </div>

      <form onSubmit={handleAdd} className="p-3 bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded grid grid-cols-1 md:grid-cols-6 gap-2 text-xs">
        <input required value={term} onChange={(e) => setTerm(e.target.value)} placeholder="Preferred term *" className="px-2 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" />
        <input value={abbr} onChange={(e) => setAbbr(e.target.value)} placeholder="Abbr." className="px-2 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" />
        <input value={prohibited} onChange={(e) => setProhibited(e.target.value)} placeholder="Prohibited (comma sep.)" className="px-2 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950 md:col-span-2" />
        <input value={cat} onChange={(e) => setCat(e.target.value)} placeholder="Category" className="px-2 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" />
        <button type="submit" className="px-3 py-1.5 bg-navy-800 text-white rounded flex items-center justify-center gap-1 font-medium"><Plus className="w-3.5 h-3.5" /> Add Term</button>
        <input required value={def} onChange={(e) => setDef(e.target.value)} placeholder="Approved definition *" className="px-2 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950 md:col-span-3" />
        <input value={deTrans} onChange={(e) => setDeTrans(e.target.value)} placeholder="German (de)" className="px-2 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" />
        <input value={hiTrans} onChange={(e) => setHiTrans(e.target.value)} placeholder="Hindi (hi)" className="px-2 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950 md:col-span-2" />
      </form>

      <div className="bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="bg-steel-50 dark:bg-navy-950 text-left text-[11px] text-slate-600 dark:text-slate-400">
            <tr>
              <th className="px-3 py-2">Code</th>
              <th className="px-3 py-2">Preferred Term</th>
              <th className="px-3 py-2">Abbr</th>
              <th className="px-3 py-2">Prohibited</th>
              <th className="px-3 py-2">DE / HI</th>
              <th className="px-3 py-2">Status</th>
              <th className="px-3 py-2"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel-100 dark:divide-navy-800">
            {store.terminology.map((t) => (
              <tr key={t.id}>
                <td className="px-3 py-2 font-mono text-[11px]">{t.code}</td>
                <td className="px-3 py-2">
                  <div className="font-semibold text-navy-900 dark:text-white">{t.preferredTerm}</div>
                  <div className="text-[10.5px] text-slate-500">{t.definition}</div>
                </td>
                <td className="px-3 py-2 font-mono">{t.abbreviation || '—'}</td>
                <td className="px-3 py-2 text-red-700 dark:text-red-400">{t.prohibitedTerms.join(', ') || '—'}</td>
                <td className="px-3 py-2 text-[11px] text-slate-600 dark:text-slate-300">
                  {t.translations.de ? <div>DE: {t.translations.de}</div> : null}
                  {t.translations.hi ? <div>HI: {t.translations.hi}</div> : null}
                </td>
                <td className="px-3 py-2"><StatusBadge status={t.status} /></td>
                <td className="px-3 py-2 text-right">
                  <button type="button" onClick={() => store.deleteTerminologyEntry(t.id)} className="text-slate-400 hover:text-red-600">
                    <Trash2 className="w-3.5 h-3.5" />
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
