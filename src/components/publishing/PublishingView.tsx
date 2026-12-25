import React, { useEffect, useMemo, useState } from 'react';
import { FileText, FileType, FileCode2, Archive, Globe, AlertTriangle, CheckCircle2, Layers, ShieldCheck } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { compileBook } from '@/core/compiler/compiler';
import {
  generateConsolidatedXml,
  generateDocxPublication,
  generateHtmlPublication,
  generateModularXmlPackage,
  generatePdfPublication,
  triggerDownload,
} from '@/core/publishing/publishingEngine';
import {
  getNativeValidatorStatus,
  isTauriRuntime,
  validateXmlNative,
  ValidatorStatusDto,
} from '@/core/xml/nativeValidator';
import { formatBytes, formatShortDate } from '@/components/common/ui';

type ExportFmt = 'pdf' | 'docx' | 'xml-consolidated' | 'xml-modular' | 'html';

export function PublishingView() {
  const store = useStudioStore();
  const [bookId, setBookId] = useState(store.activeBookId ?? store.books[0]?.id ?? '');
  const [language, setLanguage] = useState('en');
  const [modelFilter, setModelFilter] = useState('');
  const [selectedFormats, setSelectedFormats] = useState<Record<ExportFmt, boolean>>({
    pdf: true,
    docx: true,
    'xml-consolidated': true,
    'xml-modular': false,
    html: true,
  });
  const [allowMissingAssets, setAllowMissingAssets] = useState(false);
  const [embedAssetsInXml, setEmbedAssetsInXml] = useState(true);
  const [targetDpi, setTargetDpi] = useState(300);
  const [releaseMode, setReleaseMode] = useState<'draft' | 'approved_release'>('draft');
  const [busy, setBusy] = useState(false);
  const [validatorStatus, setValidatorStatus] = useState<ValidatorStatusDto | null>(null);

  useEffect(() => {
    void getNativeValidatorStatus().then(setValidatorStatus);
  }, []);

  const book = store.books.find((b) => b.id === bookId) ?? store.books[0];
  const sheet = book
    ? (store.stylesheets.find((s) => s.id === book.stylesheetId) ?? store.stylesheets[0])
    : store.stylesheets[0];

  const compiled = useMemo(() => {
    if (!book || !sheet) return null;
    return compileBook({
      book,
      placements: store.placements,
      contentObjects: store.contentObjects,
      contentRevisions: store.contentRevisions,
      assets: store.assets,
      stylesheet: sheet,
      translations: store.translations,
      language,
      applicabilityFilter: modelFilter ? { tractorModel: [modelFilter] } : {},
      allowUnapproved: true,
    });
  }, [book, sheet, store.placements, store.contentObjects, store.contentRevisions, store.assets, store.translations, language, modelFilter]);

  const errors = compiled?.diagnostics.filter((d) => d.severity === 'error') ?? [];
  const warnings = compiled?.diagnostics.filter((d) => d.severity === 'warning') ?? [];
  const hasCircularRef = errors.some((e) => e.ruleId === 'CMP-CIRCULAR-REF');

  const runPublish = async (formats: ExportFmt[]) => {
    if (!book || !sheet || !compiled) return;
    if (hasCircularRef) {
      store.pushToast('error', 'Publishing blocked: resolve circular references first.');
      return;
    }
    const missingBlocked = !allowMissingAssets && compiled.report.missingAssets > 0;
    if (missingBlocked) {
      store.pushToast(
        'error',
        `Publishing blocked: ${compiled.report.missingAssets} missing illustration(s). Enable draft override to export anyway.`,
      );
      return;
    }
    if (releaseMode === 'approved_release') {
      const schemaErrors = errors.filter((e) => e.source === 'xml' || e.source === 'schema').length;
      const unapprovedCount = compiled.diagnostics.filter((d) => d.ruleId === 'CMP-UNAPPROVED').length;
      if (schemaErrors > 0 || compiled.report.missingAssets > 0 || unapprovedCount > 0) {
        store.pushToast(
          'error',
          `Approved Release blocked by checklist: ${schemaErrors} schema error(s), ${compiled.report.missingAssets} missing asset(s), ${unapprovedCount} unapproved component(s). Switch to Draft Export to preview.`,
        );
        return;
      }
      // Execute strict native validation against the actual consolidated XML before approving release
      const consolidated = generateConsolidatedXml(compiled, {
        assets: store.assets,
        terminology: store.terminology,
        allowMissingAssets,
        embedAssetsInXml,
        targetDpi,
      });
      const xmlText =
        typeof consolidated.blob.text === 'function'
          ? await consolidated.blob.text()
          : await new Promise<string>((resolve, reject) => {
              const r = new FileReader();
              r.onload = () => resolve(String(r.result ?? ''));
              r.onerror = () => reject(r.error ?? new Error('Failed to read XML blob'));
              r.readAsText(consolidated.blob);
            });
      const nativeRes = await validateXmlNative(xmlText, { schemaMode: 'xsd' });
      if (isTauriRuntime() && !nativeRes.full_standards_available) {
        store.pushToast(
          'error',
          'Approved Release blocked: full standards validation engine (bundled libxml2/xmllint) is unavailable. Switch to Draft Export for preview.',
        );
        return;
      }
      if (!nativeRes.ok) {
        const firstErr = nativeRes.diagnostics.find((d) => d.severity === 'error')?.message ?? 'Schema validation failed.';
        store.pushToast('error', `Approved Release blocked by ${nativeRes.engine}: ${firstErr}`);
        return;
      }
    }
    setBusy(true);
    try {
      const pubOpts = {
        assets: store.assets,
        terminology: store.terminology,
        allowMissingAssets,
        embedAssetsInXml,
        targetDpi,
      };
      for (const fmt of formats) {
        const res =
          fmt === 'pdf'
            ? await generatePdfPublication(compiled, store.assets, pubOpts)
            : fmt === 'docx'
              ? await generateDocxPublication(compiled, store.assets, pubOpts)
              : fmt === 'xml-consolidated'
                ? generateConsolidatedXml(compiled, pubOpts)
                : fmt === 'xml-modular'
                  ? await generateModularXmlPackage(compiled, store.assets, pubOpts)
                  : generateHtmlPublication(compiled, store.assets, pubOpts);
        triggerDownload(res);
        store.recordPublicationRelease({
          bookId: book.id,
          bookCode: book.code,
          bookTitle: book.title,
          format: fmt,
          stylesheetId: sheet.id,
          stylesheetRevision: sheet.revision,
          language,
          applicabilityFilter: modelFilter ? { tractorModel: [modelFilter] } : {},
          status: errors.length > 0 ? 'warning' : 'success',
          warningCount: warnings.length,
          errorCount: errors.length,
          fileSizeBytes: res.sizeBytes,
          fileName: res.fileName,
          manifest: res.manifest,
          assetChecksums: compiled.assetChecksums,
          publishedBy: store.settings.defaultAuthor,
          notes: `Published ${fmt.toUpperCase()} (${modelFilter || 'Master edition'}, ${res.embeddedImagesCount} embedded image(s)).`,
        });
      }
      store.pushToast('success', `Generated ${formats.length} publication output(s) with embedded illustrations.`);
    } catch (err) {
      store.pushToast('error', `Publishing failed: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="h-full overflow-y-auto p-5 space-y-5">
      <div>
        <h1 className="text-base font-semibold text-navy-900 dark:text-white">Multi-Format Publishing Engine</h1>
        <p className="text-xs text-slate-500">Compile and publish reproducible PDF, editable Word DOCX, Consolidated XML, Modular XML ZIP packages, and offline HTML books from the same resolved publication model.</p>
      </div>

      {/* Publication configuration */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3 p-4 bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded text-xs">
        <label className="block md:col-span-2">
          <span className="font-medium text-slate-700 dark:text-slate-200">Select Book</span>
          <select value={bookId} onChange={(e) => setBookId(e.target.value)} className="w-full mt-1 px-2.5 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950">
            {store.books.map((b) => <option key={b.id} value={b.id}>{b.code} — {b.title}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="font-medium text-slate-700 dark:text-slate-200">Language Edition</span>
          <select value={language} onChange={(e) => setLanguage(e.target.value)} className="w-full mt-1 px-2.5 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950">
            <option value="en">English (en)</option>
            <option value="de">German (de)</option>
            <option value="fr">French (fr)</option>
            <option value="hi">Hindi (hi) — PDF font limited</option>
            <option value="pa">Punjabi (pa) — PDF font limited</option>
            <option value="ar">Arabic (ar) — RTL PDF limited</option>
          </select>
        </label>
        <label className="block">
          <span className="font-medium text-slate-700 dark:text-slate-200">Variant Filter (Applicability)</span>
          <select value={modelFilter} onChange={(e) => setModelFilter(e.target.value)} className="w-full mt-1 px-2.5 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950">
            <option value="">Master (All Models)</option>
            <option value="Solis 5015 E">Solis 5015 E</option>
            <option value="Sonalika DI 750 III">Sonalika DI 750 III</option>
            <option value="Solis 9015 CRDi">Solis 9015 CRDi</option>
          </select>
        </label>
      </div>

      {/* Format Cards + Batch Button */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 text-xs">
        {(
          [
            { fmt: 'pdf', label: 'PDF Publication', desc: 'Binary PDF, headers/footers, TOC, selectable text', icon: FileText },
            { fmt: 'docx', label: 'Word (DOCX)', desc: 'Editable OOXML styles, tables & safety boxes', icon: FileType },
            { fmt: 'xml-consolidated', label: 'Consolidated XML', desc: 'Single resolved XML with source provenance', icon: FileCode2 },
            { fmt: 'xml-modular', label: 'Modular XML ZIP', desc: 'Bookmap, components, XSD, assets, manifest', icon: Archive },
            { fmt: 'html', label: 'Offline HTML Book', desc: 'Standalone HTML5 with TOC & live search', icon: Globe },
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.fmt} className="p-3 bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded flex flex-col justify-between gap-2.5">
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <Icon className="w-4 h-4 text-navy-700 dark:text-steel-300" />
                  <input
                    type="checkbox"
                    checked={selectedFormats[item.fmt]}
                    onChange={(e) => setSelectedFormats((s) => ({ ...s, [item.fmt]: e.target.checked }))}
                  />
                </div>
                <div className="font-semibold text-navy-900 dark:text-white">{item.label}</div>
                <div className="text-[10.5px] text-slate-500">{item.desc}</div>
              </div>
              <button
                type="button"
                disabled={busy || hasCircularRef || !compiled}
                onClick={() => void runPublish([item.fmt])}
                className="w-full py-1.5 bg-navy-800 text-white rounded hover:bg-navy-700 disabled:opacity-40 font-medium"
              >
                Export
              </button>
            </div>
          );
        })}
      </div>

      <div className="space-y-2.5 bg-navy-50 dark:bg-navy-900 border border-navy-200 dark:border-navy-700 px-4 py-3 rounded text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <Layers className="w-4 h-4 text-navy-800 dark:text-steel-300" />
            <span>
              <strong>Compilation Report:</strong>{' '}
              {compiled?.report.totalChapters ?? 0} ch •{' '}
              {compiled?.report.totalSections ?? 0} sec •{' '}
              {compiled?.report.totalBlocks ?? 0} blk •{' '}
              {compiled?.report.totalIllustrations ?? 0} fig •{' '}
              {compiled?.report.totalTables ?? 0} tbl •{' '}
              {compiled?.report.reusedComponents ?? 0} reused •{' '}
              {compiled?.report.excludedApplicabilityCount ?? 0} filtered out
            </span>
          </div>
          <button
            type="button"
            disabled={busy || hasCircularRef || !Object.values(selectedFormats).some(Boolean)}
            onClick={() =>
              void runPublish((Object.keys(selectedFormats) as ExportFmt[]).filter((k) => selectedFormats[k]))
            }
            className="px-4 py-1.5 bg-navy-800 text-white font-medium rounded hover:bg-navy-700 disabled:opacity-40"
          >
            {busy ? 'Rendering…' : 'Batch Publish Selected Formats'}
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-4 text-[11px] text-slate-600 dark:text-slate-300 border-t border-navy-100 dark:border-navy-800 pt-2">
          <label className="flex items-center gap-1.5">
            <input type="checkbox" checked={embedAssetsInXml} onChange={(e) => setEmbedAssetsInXml(e.target.checked)} />
            Embed base64 illustrations inside Consolidated XML
          </label>
          <label className="flex items-center gap-1.5">
            <span>Print Raster DPI:</span>
            <select value={targetDpi} onChange={(e) => setTargetDpi(Number(e.target.value))} className="px-1.5 py-0.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950">
              <option value={150}>150 DPI (Draft)</option>
              <option value={300}>300 DPI (Print)</option>
            </select>
          </label>
          <label className="flex items-center gap-1.5 text-amber-800 dark:text-amber-300">
            <input type="checkbox" checked={allowMissingAssets} onChange={(e) => setAllowMissingAssets(e.target.checked)} />
            Allow missing illustrations (draft override)
          </label>
          <div className="flex items-center gap-2 ml-auto">
            {validatorStatus && (
              <span
                className={
                  validatorStatus.full_standards_available
                    ? 'flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 dark:bg-emerald-950 text-emerald-900 dark:text-emerald-200 font-medium'
                    : 'flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-900 dark:text-amber-200 font-medium'
                }
                title={
                  validatorStatus.full_standards_available
                    ? 'Bundled libxml2/xmllint W3C XSD 1.0/DTD/Relax NG engine ready'
                    : 'Full W3C standards validator unavailable in this runtime; Approved Release in desktop mode requires bundled libxml2.'
                }
              >
                <ShieldCheck className="w-3 h-3" />
                {validatorStatus.full_standards_available
                  ? 'Validator: libxml2 (Full W3C)'
                  : `Validator: ${validatorStatus.engine} (Subset)`}
              </span>
            )}
            <span className="font-medium">Mode:</span>
            <select
              value={releaseMode}
              onChange={(e) => setReleaseMode(e.target.value as 'draft' | 'approved_release')}
              className="px-2 py-0.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950 font-medium"
            >
              <option value="draft">Draft Export (Advisory)</option>
              <option value="approved_release">Approved Release (Strict Checklist)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Mandatory Release Checklist */}
      {compiled && (
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2 text-[11px]">
          {[
            { label: 'Chapters', val: compiled.report.totalChapters, ok: compiled.report.totalChapters > 0 },
            { label: 'Sections', val: compiled.report.totalSections, ok: true },
            { label: 'Figures', val: compiled.report.totalIllustrations, ok: true },
            { label: 'Tables', val: compiled.report.totalTables, ok: true },
            { label: 'Missing Assets', val: compiled.report.missingAssets, ok: compiled.report.missingAssets === 0 },
            { label: 'Missing Refs', val: compiled.report.missingReferences, ok: compiled.report.missingReferences === 0 },
            { label: 'Schema Errors', val: errors.filter((e) => e.source === 'xml' || e.source === 'schema').length, ok: errors.filter((e) => e.source === 'xml' || e.source === 'schema').length === 0 },
            { label: 'Warnings', val: warnings.length, ok: warnings.length === 0 },
          ].map((chk) => (
            <div
              key={chk.label}
              className={`px-2.5 py-1.5 rounded border flex flex-col ${
                chk.ok
                  ? 'bg-emerald-50/60 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : 'bg-red-50/70 dark:bg-red-950/25 border-red-300 dark:border-red-800 text-red-900 dark:text-red-200'
              }`}
            >
              <span className="text-[9.5px] uppercase tracking-wider opacity-80">{chk.label}</span>
              <span className="text-sm font-bold font-mono">{chk.val}</span>
            </div>
          ))}
        </div>
      )}

      {/* Pre-flight Diagnostics */}
      <div className="bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded">
        <div className="px-3 py-2 border-b border-steel-200 dark:border-navy-800 flex items-center justify-between text-xs">
          <span className="font-semibold text-navy-900 dark:text-white">Pre-Flight Compilation Diagnostics</span>
          <span className="text-[11px] flex items-center gap-2">
            {errors.length === 0 ? (
              <span className="text-emerald-700 flex items-center gap-1"><CheckCircle2 className="w-3.5 h-3.5" /> 0 Errors</span>
            ) : (
              <span className="text-red-700 font-semibold flex items-center gap-1"><AlertTriangle className="w-3.5 h-3.5" /> {errors.length} Error(s)</span>
            )}
            <span className="text-amber-700">{warnings.length} Warning(s)</span>
          </span>
        </div>
        <div className="max-h-48 overflow-y-auto divide-y divide-steel-100 dark:divide-navy-800 text-[11px]">
          {compiled?.diagnostics.map((d) => (
            <div key={d.id} className="px-3 py-1.5 flex items-center gap-2">
              <span className={d.severity === 'error' ? 'text-red-700 font-bold uppercase w-14' : d.severity === 'warning' ? 'text-amber-700 font-bold uppercase w-14' : 'text-sky-700 uppercase w-14'}>
                {d.severity}
              </span>
              <span className="font-mono text-slate-500">{d.objectCode ?? d.ruleId}</span>
              <span className="flex-1 text-slate-700 dark:text-slate-200">{d.message}</span>
            </div>
          ))}
          {compiled?.diagnostics.length === 0 && (
            <div className="p-3 text-emerald-700">All references, revisions, assets, and metadata validated cleanly.</div>
          )}
        </div>
      </div>

      {/* Publication History & Immutable Manifests */}
      <div className="bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded overflow-x-auto">
        <div className="px-3 py-2 border-b border-steel-200 dark:border-navy-800 text-xs font-semibold text-navy-900 dark:text-white">
          Publication History ({store.releases.length})
        </div>
        <table className="w-full text-xs">
          <thead className="bg-steel-50 dark:bg-navy-950 text-left text-[11px] text-slate-600 dark:text-slate-400">
            <tr>
              <th className="px-3 py-2">Release</th>
              <th className="px-3 py-2">Book</th>
              <th className="px-3 py-2">Format</th>
              <th className="px-3 py-2">File</th>
              <th className="px-3 py-2">Lang</th>
              <th className="px-3 py-2">Manifest Items</th>
              <th className="px-3 py-2">Size</th>
              <th className="px-3 py-2">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel-100 dark:divide-navy-800">
            {store.releases.map((r) => (
              <tr key={r.id}>
                <td className="px-3 py-2 font-mono text-[11px]">{r.code}</td>
                <td className="px-3 py-2">{r.bookCode}</td>
                <td className="px-3 py-2 uppercase font-mono text-[11px]">{r.format}</td>
                <td className="px-3 py-2 font-medium">{r.fileName}</td>
                <td className="px-3 py-2 uppercase">{r.language}</td>
                <td className="px-3 py-2 font-mono">{r.manifest.length}</td>
                <td className="px-3 py-2 font-mono">{formatBytes(r.fileSizeBytes)}</td>
                <td className="px-3 py-2 text-slate-500">{formatShortDate(r.publishedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
