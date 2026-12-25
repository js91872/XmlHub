import React, { useMemo, useRef, useState } from 'react';
import { Sparkles, CheckCircle2, AlertCircle, Search, ShieldCheck, AlertTriangle } from 'lucide-react';
import { formatXml } from '@/core/xml/ast';
import { validateXmlAgainstSchema } from '@/core/xml/schema';
import { NativeValidationReportDto, validateXmlNative } from '@/core/xml/nativeValidator';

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
  const [nativeReport, setNativeReport] = useState<NativeValidationReportDto | null>(null);
  const [validating, setValidating] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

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

  const handleStrictValidate = async () => {
    setValidating(true);
    try {
      const rep = await validateXmlNative(xml, {
        schemaMode: 'xsd',
        objectId,
        objectCode,
      });
      setNativeReport(rep);
    } finally {
      setValidating(false);
    }
  };

  const jumpToLine = (lineNum: number) => {
    const ta = textareaRef.current;
    if (!ta) return;
    const allLines = xml.split('\n');
    const clamped = Math.max(1, Math.min(lineNum, allLines.length));
    let start = 0;
    for (let i = 0; i < clamped - 1; i += 1) {
      start += allLines[i].length + 1;
    }
    const end = start + (allLines[clamped - 1]?.length ?? 0);
    ta.focus();
    ta.setSelectionRange(start, end);
    const lineHeight = 20;
    ta.scrollTop = Math.max(0, (clamped - 4) * lineHeight);
  };

  return (
    <div className="h-full flex flex-col bg-white dark:bg-navy-950">
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5 border-b border-steel-200 dark:border-navy-800 bg-steel-50 dark:bg-navy-900 text-xs">
        <div className="flex items-center gap-2 flex-wrap">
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
          {nativeReport && (
            <span
              className={
                nativeReport.full_standards_available
                  ? 'flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-200 font-medium'
                  : 'flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200 font-medium'
              }
              title={
                nativeReport.full_standards_available
                  ? 'Executed bundled libxml2/xmllint --noout --nonet W3C validation'
                  : 'Subset check only — full W3C libxml2/xmllint engine unavailable in this runtime'
              }
            >
              {nativeReport.full_standards_available ? (
                <ShieldCheck className="w-3 h-3" />
              ) : (
                <AlertTriangle className="w-3 h-3" />
              )}
              {nativeReport.engine} ({nativeReport.full_standards_available ? 'Full XSD 1.0' : 'Subset Only'})
            </span>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={validating}
            onClick={() => void handleStrictValidate()}
            className="flex items-center gap-1 px-2 py-1 text-[11px] bg-navy-800 text-white rounded hover:bg-navy-700 disabled:opacity-50"
          >
            <ShieldCheck className="w-3 h-3" /> {validating ? 'Validating…' : 'Strict Validate'}
          </button>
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
          ref={textareaRef}
          value={xml}
          onChange={(e) => {
            onChangeXml(e.target.value, 'XML source edit');
            setNativeReport(null);
          }}
          spellCheck={false}
          className="flex-1 p-3 bg-white dark:bg-navy-950 text-slate-900 dark:text-steel-100 outline-none resize-none overflow-auto whitespace-pre"
        />
      </div>

      {(diagnostics.length > 0 || (nativeReport && nativeReport.diagnostics.length > 0)) && (
        <div className="max-h-36 overflow-y-auto border-t border-steel-200 dark:border-navy-800 bg-steel-50 dark:bg-navy-900 divide-y divide-steel-200 dark:divide-navy-800 text-[11px]">
          {(nativeReport ? nativeReport.diagnostics : diagnostics.map((d) => ({
            severity: d.severity,
            line: d.line ?? 1,
            column: 1,
            element: 'xml',
            rule_id: d.ruleId,
            message: d.message,
            suggestion: d.suggestion ?? '',
          }))).map((d, idx) => (
            <button
              key={`${d.rule_id}-${idx}`}
              type="button"
              onClick={() => jumpToLine(d.line)}
              className="w-full text-left px-3 py-1 flex items-center gap-2 hover:bg-steel-100 dark:hover:bg-navy-800"
              title={d.suggestion || 'Click to jump to line'}
            >
              <span
                className={
                  d.severity === 'error'
                    ? 'text-red-700 dark:text-red-400 font-bold uppercase text-[9.5px] w-14 shrink-0'
                    : d.severity === 'warning'
                      ? 'text-amber-700 dark:text-amber-400 font-bold uppercase text-[9.5px] w-14 shrink-0'
                      : 'text-sky-700 dark:text-sky-400 font-bold uppercase text-[9.5px] w-14 shrink-0'
                }
              >
                {d.severity}
              </span>
              <span className="font-mono text-slate-500 shrink-0">L{d.line} [{d.rule_id}]</span>
              <span className="text-slate-700 dark:text-slate-200 flex-1 truncate">{d.message}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
