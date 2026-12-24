import React, { useState } from 'react';
import { Languages, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';

export function TranslationsView() {
  const store = useStudioStore();
  const [selectedObjId, setSelectedObjId] = useState(store.contentObjects[0]?.id ?? '');
  const [targetLang, setTargetLang] = useState('de');

  const sourceObj = store.contentObjects.find((o) => o.id === selectedObjId);
  const sourceRev = sourceObj
    ? store.contentRevisions
        .filter((r) => r.objectId === sourceObj.id)
        .sort((a, b) => b.revisionNumber - a.revisionNumber)[0]
    : undefined;
  const existingTr = sourceObj
    ? store.translations.find((t) => t.sourceObjectId === sourceObj.id && t.targetLanguage === targetLang)
    : undefined;

  const [trTitle, setTrTitle] = useState(existingTr?.translatedTitle ?? '');
  const [trXml, setTrXml] = useState(existingTr?.translatedXml ?? '');

  const loadPair = (objId: string, lang: string) => {
    setSelectedObjId(objId);
    setTargetLang(lang);
    const found = store.translations.find((t) => t.sourceObjectId === objId && t.targetLanguage === lang);
    setTrTitle(found?.translatedTitle ?? '');
    setTrXml(found?.translatedXml ?? '');
  };

  const saveTranslation = (status: 'in_progress' | 'approved') => {
    if (!sourceObj || !sourceRev) return;
    store.upsertTranslation({
      sourceObjectId: sourceObj.id,
      sourceRevisionNumber: sourceRev.revisionNumber,
      targetLanguage: targetLang,
      translatedTitle: trTitle || sourceObj.title,
      translatedXml: trXml || sourceRev.xmlPayload,
      translationRevision: (existingTr?.translationRevision ?? 0) + 1,
      status,
      translator: store.settings.defaultAuthor,
      reviewer: status === 'approved' ? store.settings.defaultAuthor : '',
    });
    store.pushToast('success', `Saved ${targetLang.toUpperCase()} translation (${status}) synced to source r${sourceRev.revisionNumber}.`);
  };

  return (
    <div className="h-full flex flex-col p-5 gap-4 overflow-y-auto">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-base font-semibold text-navy-900 dark:text-white flex items-center gap-2">
            <Languages className="w-4 h-4 text-navy-700" /> Multilingual Authoring &amp; Translation Tracker
          </h1>
          <p className="text-xs text-slate-500">Full Unicode &amp; RTL-ready side-by-side translation editor. Source edits automatically mark linked translations as outdated.</p>
        </div>
        <div className="flex gap-2 text-xs">
          <select value={selectedObjId} onChange={(e) => loadPair(e.target.value, targetLang)} className="px-2.5 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-900">
            {store.contentObjects.map((o) => <option key={o.id} value={o.id}>{o.code} — {o.title}</option>)}
          </select>
          <select value={targetLang} onChange={(e) => loadPair(selectedObjId, e.target.value)} className="px-2.5 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-900">
            <option value="de">German (de)</option>
            <option value="fr">French (fr)</option>
            <option value="es">Spanish (es)</option>
            <option value="it">Italian (it)</option>
            <option value="hi">Hindi (hi)</option>
            <option value="pa">Punjabi (pa)</option>
            <option value="ar">Arabic (ar — RTL)</option>
            <option value="ru">Russian (ru)</option>
          </select>
        </div>
      </div>

      {/* Side-by-side Editor */}
      {sourceObj && sourceRev && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
          <div className="p-3 bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded space-y-2">
            <div className="flex justify-between font-semibold text-navy-900 dark:text-white">
              <span>Source ({sourceObj.language.toUpperCase()}) — {sourceObj.code}</span>
              <span className="font-mono text-slate-500">r{sourceRev.revisionNumber}</span>
            </div>
            <div className="px-2 py-1 bg-steel-50 dark:bg-navy-950 rounded font-medium">{sourceObj.title}</div>
            <textarea readOnly value={sourceRev.xmlPayload} rows={10} className="w-full p-2 font-mono text-[11px] bg-steel-50 dark:bg-navy-950 border border-steel-200 dark:border-navy-800 rounded" />
          </div>

          <div className="p-3 bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded space-y-2">
            <div className="flex justify-between items-center font-semibold text-navy-900 dark:text-white">
              <span>Target ({targetLang.toUpperCase()})</span>
              {existingTr?.status === 'outdated' ? (
                <span className="flex items-center gap-1 text-amber-700 text-[11px]"><AlertTriangle className="w-3.5 h-3.5" /> Outdated (was r{existingTr.sourceRevisionNumber})</span>
              ) : existingTr?.status === 'approved' ? (
                <span className="flex items-center gap-1 text-emerald-700 text-[11px]"><CheckCircle2 className="w-3.5 h-3.5" /> Approved (r{existingTr.sourceRevisionNumber})</span>
              ) : (
                <span className="text-slate-400 text-[11px]">Not yet approved</span>
              )}
            </div>
            <input
              dir={targetLang === 'ar' ? 'rtl' : 'ltr'}
              value={trTitle}
              onChange={(e) => setTrTitle(e.target.value)}
              placeholder={`Translated title (${targetLang})…`}
              className="w-full px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950"
            />
            <textarea
              dir={targetLang === 'ar' ? 'rtl' : 'ltr'}
              value={trXml}
              onChange={(e) => setTrXml(e.target.value)}
              rows={10}
              placeholder="Translated XML payload (preserve structure & IDs)…"
              className="w-full p-2 font-mono text-[11px] border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950"
            />
            <div className="flex gap-2 justify-end">
              <button type="button" onClick={() => saveTranslation('in_progress')} className="px-3 py-1.5 border border-steel-300 dark:border-navy-700 rounded">Save Draft</button>
              <button type="button" onClick={() => saveTranslation('approved')} className="px-3 py-1.5 bg-emerald-700 text-white rounded">Approve Translation</button>
            </div>
          </div>
        </div>
      )}

      {/* Status Table */}
      <div className="bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded overflow-x-auto">
        <div className="px-3 py-2 border-b border-steel-200 dark:border-navy-800 text-xs font-semibold">Translation Memory &amp; Status ({store.translations.length})</div>
        <table className="w-full text-xs">
          <thead className="bg-steel-50 dark:bg-navy-950 text-left text-[11px] text-slate-600">
            <tr>
              <th className="px-3 py-2">Source</th>
              <th className="px-3 py-2">Lang</th>
              <th className="px-3 py-2">Translated Title</th>
              <th className="px-3 py-2">Source Rev</th>
              <th className="px-3 py-2">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel-100 dark:divide-navy-800">
            {store.translations.map((tr) => {
              const src = store.contentObjects.find((o) => o.id === tr.sourceObjectId);
              return (
                <tr key={tr.id} className="cursor-pointer hover:bg-steel-50 dark:hover:bg-navy-800" onClick={() => loadPair(tr.sourceObjectId, tr.targetLanguage)}>
                  <td className="px-3 py-2 font-mono text-[11px]">{src?.code ?? tr.sourceObjectId}</td>
                  <td className="px-3 py-2 uppercase font-mono">{tr.targetLanguage}</td>
                  <td className="px-3 py-2">{tr.translatedTitle}</td>
                  <td className="px-3 py-2 font-mono">r{tr.sourceRevisionNumber}</td>
                  <td className="px-3 py-2 capitalize font-medium">
                    <span className={tr.status === 'outdated' ? 'text-amber-700' : tr.status === 'approved' ? 'text-emerald-700' : 'text-slate-600'}>
                      {tr.status}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
