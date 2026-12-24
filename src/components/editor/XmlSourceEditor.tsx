import React, { useMemo, useState } from 'react';
import { Sparkles, CheckCircle2, AlertCircle, Search } from 'lucide-react';
import { formatXml } from '@/core/xml/ast';
import { validateXmlAgainstSchema } from '@/core/xml/schema';

export function XmlSourceEditor({
  xml,
  objectId,
  objectCode,
  onChangeXml,
}: {
  xml: string;
  objectId: string;
  objectCode: string;
  onChangeXml: (nextXml: string, note?: string) => void;
}) {
  const [findTerm, setFindTerm] = useState('');
  const [replaceTerm, setReplaceTerm] = useState('');
  const [showFind, setShowFind] = useState(false);

  const diagnostics = useMemo(
    () => validateXmlAgainstSchema(xml, undefined, { objectId, objectCode, allowCustomElements: true }),
    [xml, objectId, objectCode],
  );
  const errors = diagnostics.filter((d) => d.severity === 'error');
  const lines = xml.split('\n');

  const handleFormat = () => {
    const res = formatXml(xml);
    if (res.ok) {
      onChangeXml(res.formatted, 'Formatted XML');
    }
  };

  const handleReplaceAll = () => {
    if (!findTerm) return;
    const next = xml.split(findTerm).join(replaceTerm);
    if (next !== xml) onChangeXml(next, `Replaced "${findTerm}"`);
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-navy-950">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-steel-200 dark:border-navy-800 bg-steel-50 dark:bg-navy-900 text-xs">
        <div className="flex items-center gap-2">
          <span className="font-mono text-[11px] font-semibold text-navy-800 dark:text-steel-200">
            {objectCode}.xml
          </span>
          {errors.length === 0 ? (
            <span className="flex items-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400">
              <CheckCircle2 className="w-3.5 h-3.5" /> Valid XML ({diagnostics.length} advisory)
            </span>
          ) : (
            <span className="flex items-center gap-1 text-[11px] text-red-700 dark:text-red-400 font-medium">
              <AlertCircle className="w-3.5 h-3.5" /> {errors.length} error(s)
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowFind((v) => !v)}
            className="flex items-center gap-1 px-2 py-1 text-[11px] border border-steel-300 dark:border-navy-700 rounded hover:bg-steel-100 dark:hover:bg-navy-800"
          >
            <Search className="w-3 h-3" /> Find / Replace
          </button>
          <button
            type="button"
            onClick={handleFormat}
            className="flex items-center gap-1 px-2 py-1 text-[11px] border border-steel-300 dark:border-navy-700 rounded hover:bg-steel-100 dark:hover:bg-navy-800"
          >
            <Sparkles className="w-3 h-3" /> Format XML
          </button>
        </div>
      </div>

      {showFind && (
        <div className="flex flex-wrap items-center gap-2 px-3 py-1.5 border-b border-steel-200 dark:border-navy-800 bg-navy-50/50 dark:bg-navy-900/60 text-xs">
          <input
            value={findTerm}
            onChange={(e) => setFindTerm(e.target.value)}
            placeholder="Find…"
            className="px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950 w-40"
          />
          <input
            value={replaceTerm}
            onChange={(e) => setReplaceTerm(e.target.value)}
            placeholder="Replace with…"
            className="px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950 w-40"
          />
          <button type="button" onClick={handleReplaceAll} className="px-2.5 py-1 bg-navy-800 text-white rounded text-[11px]">
            Replace All
          </button>
        </div>
      )}

      <div className="flex-1 flex overflow-hidden font-mono text-[12px] leading-5">
        <div className="py-3 px-2 bg-steel-50 dark:bg-navy-900 text-slate-400 text-right select-none border-r border-steel-200 dark:border-navy-800 overflow-hidden min-w-[44px]">
          {lines.map((_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>
        <textarea
          value={xml}
          onChange={(e) => onChangeXml(e.target.value, 'XML source edit')}
          spellCheck={false}
          className="flex-1 p-3 bg-white dark:bg-navy-950 text-slate-900 dark:text-steel-100 outline-none resize-none overflow-auto whitespace-pre"
        />
      </div>

      {diagnostics.length > 0 && (
        <div className="max-h-32 overflow-y-auto border-t border-steel-200 dark:border-navy-800 bg-steel-50 dark:bg-navy-900 divide-y divide-steel-200 dark:divide-navy-800 text-[11px]">
          {diagnostics.map((d) => (
            <div key={d.id} className="px-3 py-1 flex items-center gap-2">
              <span
                className={
                  d.severity === 'error'
                    ? 'text-red-700 dark:text-red-400 font-bold uppercase text-[9.5px]'
                    : d.severity === 'warning'
                      ? 'text-amber-700 dark:text-amber-400 font-bold uppercase text-[9.5px]'
                      : 'text-sky-700 dark:text-sky-400 font-bold uppercase text-[9.5px]'
                }
              >
                {d.severity}
              </span>
              <span className="font-mono text-slate-500">[{d.ruleId}]</span>
              <span className="text-slate-700 dark:text-slate-200 flex-1">{d.message}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
