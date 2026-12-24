import React, { useState } from 'react';
import { Upload, Plus, ShieldCheck, AlertTriangle } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { computeSha256Hex, sanitizeSvg } from '@/core/security/security';
import { generateUuid } from '@/core/id/identity';
import { formatBytes, StatusBadge, cn } from '@/components/common/ui';

export function IllustrationsView() {
  const store = useStudioStore();
  const [selectedId, setSelectedId] = useState<string | null>(store.assets[0]?.id ?? null);
  const [newLabel, setNewLabel] = useState('');
  const [newNumber, setNewNumber] = useState('3');

  const selected = store.assets.find((a) => a.id === selectedId);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    for (const file of files) {
      const ext = file.name.split('.').pop()?.toLowerCase() ?? 'bin';
      const isSvg = file.type === 'image/svg+xml' || ext === 'svg';
      let dataUrl = '';
      let rawTextForHash = '';

      if (isSvg) {
        const rawSvg = await file.text();
        const { sanitized, removedCount } = sanitizeSvg(rawSvg);
        rawTextForHash = sanitized;
        dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(sanitized)}`;
        if (removedCount > 0) {
          store.pushToast('warning', `Sanitized ${removedCount} unsafe element(s)/attribute(s) from ${file.name}.`);
        }
      } else {
        dataUrl = await new Promise<string>((resolve) => {
          const reader = new FileReader();
          reader.onload = () => resolve(String(reader.result));
          reader.readAsDataURL(file);
        });
        rawTextForHash = dataUrl;
      }

      const checksum = await computeSha256Hex(rawTextForHash);
      const dup = store.assets.find((a) => a.checksumSha256 === checksum);
      if (dup) {
        store.pushToast('warning', `Duplicate asset detected: matches ${dup.code} ("${dup.title}").`);
        continue;
      }

      const created = store.addAsset({
        title: file.name.replace(/\.[^.]+$/, ''),
        description: `Imported ${ext.toUpperCase()} asset`,
        mimeType: file.type || (isSvg ? 'image/svg+xml' : 'image/png'),
        extension: ext,
        fileSize: file.size,
        widthPx: 800,
        heightPx: 500,
        dpi: isSvg ? 300 : 150,
        checksumSha256: checksum,
        dataUrl,
        annotations: [],
        rotationDeg: 0,
        language: 'neutral',
        applicability: {},
        status: 'draft',
        author: store.settings.defaultAuthor,
      });
      setSelectedId(created.id);
      store.pushToast('success', `Imported ${created.code} (${file.name}).`);
    }
    e.target.value = '';
  };

  const addCallout = () => {
    if (!selected || !newLabel.trim()) return;
    const next = [
      ...selected.annotations,
      {
        id: generateUuid(),
        number: newNumber.trim() || String(selected.annotations.length + 1),
        label: newLabel.trim(),
        xPct: 50,
        yPct: 50,
        leaderXPct: 62,
        leaderYPct: 35,
        color: '#c62828',
      },
    ];
    store.updateAsset(selected.id, { annotations: next });
    setNewLabel('');
    setNewNumber(String(next.length + 1));
    store.pushToast('success', 'Callout stored non-destructively in annotation layer.');
  };

  const usedInCount = (assetId: string) =>
    store.contentRevisions.filter((r) => r.xmlPayload.includes(`asset-id="${assetId}"`)).length;

  return (
    <div className="h-full flex overflow-hidden">
      <div className="flex-1 flex flex-col p-4 overflow-hidden gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h1 className="text-base font-semibold text-navy-900 dark:text-white">Illustration &amp; Image Library</h1>
            <p className="text-xs text-slate-500">Centralized SVG &amp; raster assets with SHA-256 duplicate detection, SVG sanitization, and non-destructive callout overlays.</p>
          </div>
          <label className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-navy-800 text-white rounded hover:bg-navy-700 cursor-pointer">
            <Upload className="w-3.5 h-3.5" /> Import Images / SVG
            <input type="file" multiple accept="image/*,.svg" onChange={(e) => void handleUpload(e)} className="hidden" />
          </label>
        </div>

        <div className="flex-1 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 content-start">
          {store.assets.map((asset) => (
            <button
              key={asset.id}
              type="button"
              onClick={() => setSelectedId(asset.id)}
              className={cn(
                'text-left bg-white dark:bg-navy-900 border rounded overflow-hidden flex flex-col transition-colors',
                selectedId === asset.id ? 'border-navy-700 ring-1 ring-navy-700' : 'border-steel-200 dark:border-navy-800 hover:border-steel-400',
              )}
            >
              <div className="h-36 bg-steel-50 dark:bg-navy-950 flex items-center justify-center p-2 border-b border-steel-100 dark:border-navy-800">
                <img
                  src={asset.dataUrl}
                  alt={asset.title}
                  className="max-h-full max-w-full object-contain"
                  style={{ transform: `rotate(${asset.rotationDeg}deg)` }}
                />
              </div>
              <div className="p-2.5 space-y-1 text-xs">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-[10.5px] text-steel-600 dark:text-steel-300">{asset.code}</span>
                  <StatusBadge status={asset.status} />
                </div>
                <div className="font-medium text-navy-900 dark:text-white truncate">{asset.title}</div>
                <div className="text-[10.5px] text-slate-500 flex justify-between">
                  <span>{asset.extension.toUpperCase()} • {formatBytes(asset.fileSize)}</span>
                  <span>{usedInCount(asset.id)} ref(s)</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      {selected && (
        <div className="w-80 border-l border-steel-200 dark:border-navy-800 bg-white dark:bg-navy-900 p-4 overflow-y-auto shrink-0 space-y-3 text-xs">
          <div>
            <div className="font-mono text-[11px] text-steel-600">{selected.code} • r{selected.revision}</div>
            <h2 className="text-sm font-semibold text-navy-900 dark:text-white mt-0.5">{selected.title}</h2>
            <p className="text-[11px] text-slate-500 mt-1">{selected.description}</p>
          </div>

          <div className="relative bg-steel-50 dark:bg-navy-950 border border-steel-200 dark:border-navy-800 rounded p-2 overflow-hidden">
            <img
              src={selected.dataUrl}
              alt={selected.title}
              className="w-full max-h-48 object-contain"
              style={{ transform: `rotate(${selected.rotationDeg}deg)` }}
            />
            {selected.annotations.map((ann) => (
              <div
                key={ann.id}
                style={{ left: `${ann.leaderXPct}%`, top: `${ann.leaderYPct}%`, background: ann.color }}
                className="absolute w-5 h-5 -translate-x-1/2 -translate-y-1/2 rounded-full text-white text-[10px] font-bold flex items-center justify-center shadow"
                title={ann.label}
              >
                {ann.number}
              </div>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => store.updateAsset(selected.id, { rotationDeg: (selected.rotationDeg + 90) % 360 })}
              className="flex-1 py-1 border border-steel-300 dark:border-navy-700 rounded hover:bg-steel-50"
            >
              Rotate 90°
            </button>
            <button
              type="button"
              onClick={() => store.updateAsset(selected.id, { rotationDeg: 0 })}
              className="px-2.5 py-1 border border-steel-300 dark:border-navy-700 rounded"
            >
              Reset
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px] border-y border-steel-100 dark:border-navy-800 py-2.5">
            <div><span className="text-slate-400 block">Dimensions</span>{selected.widthPx}×{selected.heightPx} px</div>
            <div><span className="text-slate-400 block">Print DPI</span>{selected.dpi} dpi</div>
            <div className="col-span-2 flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
              <ShieldCheck className="w-3.5 h-3.5" /> Original asset immutable
            </div>
            {selected.dpi < 150 && (
              <div className="col-span-2 flex items-center gap-1 text-amber-700">
                <AlertTriangle className="w-3.5 h-3.5" /> Low resolution for print ({selected.dpi} dpi)
              </div>
            )}
            <div className="col-span-2 font-mono text-[9.5px] text-slate-400 break-all">
              SHA-256: {selected.checksumSha256}
            </div>
          </div>

          <div className="space-y-2">
            <div className="font-semibold text-[11px] uppercase tracking-wider text-slate-500">
              Non-Destructive Callouts ({selected.annotations.length})
            </div>
            {selected.annotations.map((ann) => (
              <div key={ann.id} className="flex items-center justify-between px-2 py-1 bg-steel-50 dark:bg-navy-800 rounded text-[11px]">
                <span><strong>{ann.number}:</strong> {ann.label}</span>
              </div>
            ))}
            <div className="flex gap-1">
              <input value={newNumber} onChange={(e) => setNewNumber(e.target.value)} className="w-10 px-1.5 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" placeholder="#" />
              <input value={newLabel} onChange={(e) => setNewLabel(e.target.value)} className="flex-1 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" placeholder="Callout label…" />
              <button type="button" onClick={addCallout} className="px-2 py-1 bg-navy-800 text-white rounded"><Plus className="w-3.5 h-3.5" /></button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
