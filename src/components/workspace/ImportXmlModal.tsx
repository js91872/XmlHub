import React, { useState } from 'react';
import { X, Upload, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { getAttr, parseXmlLossless } from '@/core/xml/ast';
import { validateXmlAgainstSchema } from '@/core/xml/schema';
import { inspectXmlSecurity } from '@/core/security/security';
import { ContentType } from '@/types/domain';

export function ImportXmlModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const store = useStudioStore();
  const [rawXml, setRawXml] = useState('');
  const [title, setTitle] = useState('');
  const [type, setType] = useState<ContentType>('section');
  const [errors, setErrors] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [analyzed, setAnalyzed] = useState(false);

  if (!open) return null;

  const analyze = (xml: string) => {
    setAnalyzed(true);
    const sec = inspectXmlSecurity(xml);
    if (!sec.safe) {
      setErrors(sec.reasons);
      setWarnings([]);
      return;
    }
    const parsed = parseXmlLossless(xml);
    if (!parsed.ok || !parsed.doc?.root) {
      setErrors(parsed.errors.map((e) => `Line ${e.line}: ${e.message}`));
      setWarnings([]);
      return;
    }
    const root = parsed.doc.root;
    const issues = validateXmlAgainstSchema(xml, undefined, { allowCustomElements: true });
    setErrors(issues.filter((i) => i.severity === 'error').map((i) => i.message));
    setWarnings(issues.filter((i) => i.severity !== 'error').map((i) => i.message));
    const tEl = root.children.find((c) => c.kind === 'element' && c.name === 'title');
    if (tEl && tEl.kind === 'element' && !title) {
      const txt = tEl.children.map((c) => (c.kind === 'text' ? c.value : '')).join('');
      setTitle(txt);
    }
    const existingId = getAttr(root, 'id');
    if (existingId && store.contentObjects.some((o) => o.id === existingId)) {
      setWarnings((w) => [
        ...w,
        `Conflict detected: ID "${existingId}" already exists in repository. A new permanent UUID will be allocated on import.`,
      ]);
    }
  };

  const handleFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setRawXml(text);
    setTitle(file.name.replace(/\.(xml|txt)$/i, ''));
    analyze(text);
  };

  const handleImport = () => {
    const sec = inspectXmlSecurity(rawXml);
    if (!sec.safe) {
      setErrors(sec.reasons);
      return;
    }
    const obj = store.createContentObject({
      type,
      title: title.trim() || 'Imported XML Component',
      xmlPayload: rawXml,
      description: 'Imported via secure XML Import Manager (unknown custom elements preserved).',
    });
    if (store.activeBookId) {
      store.placeComponentInBook({ bookId: store.activeBookId, objectId: obj.id, reuseMode: 'linked' });
    }
    store.selectObject(obj.id);
    store.setActiveNav('books');
    store.pushToast('success', `Imported ${obj.code} — "${obj.title}".`);
    setRawXml('');
    setTitle('');
    setAnalyzed(false);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-navy-950/60 flex items-center justify-center p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl bg-white dark:bg-navy-900 border border-steel-300 dark:border-navy-700 rounded shadow-2xl overflow-hidden"
      >
        <div className="flex items-center justify-between px-4 py-3 bg-navy-900 text-white">
          <div className="flex items-center gap-2 text-sm font-semibold">
            <Upload className="w-4 h-4" /> Secure XML Import Manager
          </div>
          <button type="button" onClick={onClose} className="text-steel-300 hover:text-white"><X className="w-4 h-4" /></button>
        </div>
        <div className="p-4 space-y-3 text-xs">
          <p className="text-slate-600 dark:text-slate-300">
            All XML imports are scanned for XXE, external DTD references, entity-expansion bombs, and unsafe XSLT instructions before parsing. Unknown namespaces and custom elements are preserved safely.
          </p>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block font-medium mb-1">Component Title</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full px-2.5 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" />
            </div>
            <div>
              <label className="block font-medium mb-1">Object Type</label>
              <select value={type} onChange={(e) => setType(e.target.value as ContentType)} className="w-full px-2 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950">
                <option value="chapter">Chapter</option>
                <option value="section">Section</option>
                <option value="block">Information Block</option>
                <option value="procedure">Procedure</option>
                <option value="safety">Safety Message</option>
              </select>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <label className="px-3 py-1.5 border border-steel-300 dark:border-navy-700 rounded cursor-pointer hover:bg-steel-50 dark:hover:bg-navy-800">
              Choose XML File…
              <input type="file" accept=".xml,text/xml,application/xml" onChange={(e) => void handleFile(e)} className="hidden" />
            </label>
            <button type="button" onClick={() => analyze(rawXml)} disabled={!rawXml.trim()} className="px-3 py-1.5 border border-steel-300 dark:border-navy-700 rounded disabled:opacity-40">
              Validate &amp; Scan
            </button>
          </div>

          <textarea
            value={rawXml}
            onChange={(e) => setRawXml(e.target.value)}
            rows={9}
            placeholder="Paste XML here or choose a file..."
            className="w-full font-mono text-[11px] p-2.5 border border-steel-300 dark:border-navy-700 rounded bg-steel-50 dark:bg-navy-950"
          />

          {analyzed && errors.length === 0 && (
            <div className="flex items-center gap-2 p-2 bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 rounded">
              <CheckCircle2 className="w-4 h-4 shrink-0" /> Security scan passed. Ready for lossless import.
            </div>
          )}
          {errors.length > 0 && (
            <div className="p-2 bg-red-50 dark:bg-red-950/40 border border-red-300 text-red-800 dark:text-red-300 rounded space-y-1">
              <div className="flex items-center gap-1.5 font-semibold"><ShieldAlert className="w-4 h-4" /> Security / Parse Errors</div>
              {errors.map((e, i) => <div key={i}>• {e}</div>)}
            </div>
          )}
          {warnings.length > 0 && (
            <div className="p-2 bg-amber-50 dark:bg-amber-950/30 border border-amber-300 text-amber-900 dark:text-amber-200 rounded space-y-0.5 max-h-24 overflow-y-auto">
              {warnings.map((w, i) => <div key={i}>⚠ {w}</div>)}
            </div>
          )}
        </div>
        <div className="px-4 py-3 bg-steel-50 dark:bg-navy-950 border-t border-steel-200 dark:border-navy-800 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1.5 text-xs border border-steel-300 dark:border-navy-700 rounded">Cancel</button>
          <button
            type="button"
            disabled={!rawXml.trim() || errors.length > 0}
            onClick={handleImport}
            className="px-4 py-1.5 text-xs font-medium bg-navy-800 text-white rounded hover:bg-navy-700 disabled:opacity-40"
          >
            Import Component
          </button>
        </div>
      </div>
    </div>
  );
}
