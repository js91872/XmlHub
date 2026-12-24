import React, { useState } from 'react';
import { Copy, Palette } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { StylesheetConfig } from '@/types/domain';
import { cn } from '@/components/common/ui';

export function StylesheetStudioView() {
  const store = useStudioStore();
  const [selectedId, setSelectedId] = useState(store.stylesheets[0]?.id ?? '');
  const sheet = store.stylesheets.find((s) => s.id === selectedId) ?? store.stylesheets[0];

  if (!sheet) return null;

  const update = (partial: Partial<StylesheetConfig>) => {
    store.updateStylesheet(sheet.id, partial);
  };

  return (
    <div className="h-full flex overflow-hidden">
      {/* Left list of templates */}
      <div className="w-60 border-r border-steel-200 dark:border-navy-800 bg-white dark:bg-navy-900 p-3 flex flex-col gap-2 shrink-0 overflow-y-auto">
        <div className="flex items-center justify-between mb-1">
          <span className="text-[11px] font-semibold uppercase tracking-wider text-steel-700 dark:text-steel-300">
            Stylesheets
          </span>
          <button
            type="button"
            onClick={() => {
              const copy = store.duplicateStylesheet(sheet.id, `${sheet.name} (Copy)`);
              if (copy) {
                setSelectedId(copy.id);
                store.pushToast('success', `Duplicated stylesheet ${copy.code}.`);
              }
            }}
            className="text-[10.5px] text-navy-700 dark:text-steel-300 hover:underline flex items-center gap-0.5"
          >
            <Copy className="w-3 h-3" /> Clone
          </button>
        </div>
        {store.stylesheets.map((st) => (
          <button
            key={st.id}
            type="button"
            onClick={() => setSelectedId(st.id)}
            className={cn(
              'text-left p-2 rounded border text-xs',
              st.id === sheet.id
                ? 'bg-navy-50 dark:bg-navy-800 border-navy-700 text-navy-900 dark:text-white'
                : 'border-steel-200 dark:border-navy-700 hover:bg-steel-50 dark:hover:bg-navy-800/50',
            )}
          >
            <div className="font-medium truncate">{st.name}</div>
            <div className="text-[10px] font-mono text-slate-500">{st.code} • r{st.revision}</div>
          </button>
        ))}
      </div>

      {/* Controls */}
      <div className="w-80 border-r border-steel-200 dark:border-navy-800 bg-white dark:bg-navy-900 p-4 overflow-y-auto shrink-0 space-y-4 text-xs">
        <div className="flex items-center gap-2 font-semibold text-navy-900 dark:text-white">
          <Palette className="w-4 h-4" /> Visual Controls
        </div>

        <label className="block">
          <span className="text-slate-500">Template Name</span>
          <input value={sheet.name} onChange={(e) => update({ name: e.target.value })} className="w-full mt-0.5 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" />
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-slate-500">Page Size</span>
            <select value={sheet.pageSize} onChange={(e) => update({ pageSize: e.target.value as StylesheetConfig['pageSize'] })} className="w-full mt-0.5 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950">
              <option value="A4">A4 (210×297 mm)</option>
              <option value="A5">A5 (148×210 mm)</option>
              <option value="Letter">Letter</option>
              <option value="Custom">Custom</option>
            </select>
          </label>
          <label className="block">
            <span className="text-slate-500">Orientation</span>
            <select value={sheet.orientation} onChange={(e) => update({ orientation: e.target.value as StylesheetConfig['orientation'] })} className="w-full mt-0.5 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950">
              <option value="portrait">Portrait</option>
              <option value="landscape">Landscape</option>
            </select>
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-slate-500">Top / Bottom (mm)</span>
            <input type="number" min={6} max={40} value={sheet.marginsMm.top} onChange={(e) => update({ marginsMm: { ...sheet.marginsMm, top: Number(e.target.value), bottom: Number(e.target.value) } })} className="w-full mt-0.5 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" />
          </label>
          <label className="block">
            <span className="text-slate-500">Left / Right (mm)</span>
            <input type="number" min={6} max={40} value={sheet.marginsMm.left} onChange={(e) => update({ marginsMm: { ...sheet.marginsMm, left: Number(e.target.value), right: Number(e.target.value) } })} className="w-full mt-0.5 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-slate-500">Body Size (pt)</span>
            <input type="number" step="0.5" min={7} max={14} value={sheet.bodyFontSizePt} onChange={(e) => update({ bodyFontSizePt: Number(e.target.value) })} className="w-full mt-0.5 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" />
          </label>
          <label className="block">
            <span className="text-slate-500">Line Height</span>
            <input type="number" step="0.05" min={1.1} max={2} value={sheet.lineHeight} onChange={(e) => update({ lineHeight: Number(e.target.value) })} className="w-full mt-0.5 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" />
          </label>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="block">
            <span className="text-slate-500">Primary Color</span>
            <input type="color" value={sheet.primaryColor} onChange={(e) => update({ primaryColor: e.target.value, headingColor: e.target.value })} className="w-full h-8 mt-0.5 rounded border border-steel-300 cursor-pointer" />
          </label>
          <label className="block">
            <span className="text-slate-500">Accent Color</span>
            <input type="color" value={sheet.accentColor} onChange={(e) => update({ accentColor: e.target.value })} className="w-full h-8 mt-0.5 rounded border border-steel-300 cursor-pointer" />
          </label>
        </div>

        <label className="block">
          <span className="text-slate-500">Header Text</span>
          <input value={sheet.headerText} onChange={(e) => update({ headerText: e.target.value })} className="w-full mt-0.5 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" />
        </label>
        <label className="block">
          <span className="text-slate-500">Footer Text</span>
          <input value={sheet.footerText} onChange={(e) => update({ footerText: e.target.value })} className="w-full mt-0.5 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" />
        </label>
        <label className="block">
          <span className="text-slate-500">Watermark Text (optional)</span>
          <input value={sheet.watermarkText} onChange={(e) => update({ watermarkText: e.target.value })} placeholder="e.g. DRAFT or DEMO" className="w-full mt-0.5 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950" />
        </label>

        <div className="space-y-1.5 pt-2 border-t border-steel-100 dark:border-navy-800">
          <div className="font-semibold text-[11px] uppercase tracking-wider text-slate-500">Pagination Controls</div>
          <label className="flex items-center gap-2"><input type="checkbox" checked={sheet.keepWithNext} onChange={(e) => update({ keepWithNext: e.target.checked })} /> Keep headings with next paragraph</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={sheet.avoidSplitTables} onChange={(e) => update({ avoidSplitTables: e.target.checked })} /> Avoid splitting short tables</label>
          <label className="flex items-center gap-2"><input type="checkbox" checked={sheet.repeatTableHeaders} onChange={(e) => update({ repeatTableHeaders: e.target.checked })} /> Repeat table headers across pages</label>
          <label className="block pt-1">
            <span className="text-slate-500">Chapter Start Page</span>
            <select value={sheet.chapterStartPage} onChange={(e) => update({ chapterStartPage: e.target.value as StylesheetConfig['chapterStartPage'] })} className="w-full mt-0.5 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950">
              <option value="any">Continue immediately</option>
              <option value="new">Start on new page</option>
              <option value="odd">Start on odd (recto) page</option>
            </select>
          </label>
        </div>
      </div>

      {/* Live Sample Preview */}
      <div className="flex-1 overflow-y-auto bg-steel-200/70 dark:bg-navy-950 p-6 flex justify-center">
        <div
          className="paper-sheet relative overflow-hidden"
          style={{
            width: sheet.orientation === 'landscape' ? 680 : 500,
            minHeight: sheet.orientation === 'landscape' ? 460 : 660,
            padding: `${sheet.marginsMm.top}mm ${sheet.marginsMm.right}mm ${sheet.marginsMm.bottom}mm ${sheet.marginsMm.left}mm`,
            fontFamily: sheet.fontFamily,
            fontSize: `${sheet.bodyFontSizePt}pt`,
            lineHeight: sheet.lineHeight,
          }}
        >
          <div className="flex justify-between text-[7.5pt] text-slate-400 border-b border-slate-200 pb-1 mb-4">
            <span>Sample Publication | ITL-BK-000001</span>
            <span>{sheet.headerText}</span>
          </div>
          <h2 className="text-[15pt] font-bold pb-1 mb-3 border-b-2" style={{ color: sheet.headingColor, borderColor: sheet.accentColor }}>
            1. Sample Chapter Title
          </h2>
          <p className="mb-3 text-slate-800">
            This live preview updates immediately as you adjust page geometry, typography, margins, brand colours, headers, footers, and safety box rules — no XML editing required.
          </p>
          <div className="border-l-4 border-safety-warning bg-orange-50 p-2.5 my-3 rounded-r text-[8.5pt]">
            <div className="font-bold text-safety-warning">⚠ WARNING</div>
            <div>Ensure all safety guards are secured before operating the tractor.</div>
          </div>
          <table className="w-full border-collapse text-[8.5pt] mt-3">
            <thead>
              <tr>
                <th className="text-left text-white px-2 py-1" style={{ background: sheet.primaryColor }}>Interval</th>
                <th className="text-left text-white px-2 py-1" style={{ background: sheet.primaryColor }}>Service Action</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-slate-300 px-2 py-1">Daily / 10 h</td>
                <td className="border border-slate-300 px-2 py-1">Check engine oil level</td>
              </tr>
              <tr className="bg-slate-50">
                <td className="border border-slate-300 px-2 py-1">250 h</td>
                <td className="border border-slate-300 px-2 py-1">Replace primary fuel filter</td>
              </tr>
            </tbody>
          </table>
          {sheet.watermarkText && (
            <div className="pointer-events-none select-none absolute bottom-12 right-6 text-[48pt] font-bold text-slate-200/70 -rotate-12">
              {sheet.watermarkText}
            </div>
          )}
          <div className="absolute bottom-4 left-6 right-6 flex justify-between text-[7.5pt] text-slate-400 border-t border-slate-200 pt-1">
            <span>{sheet.footerText}</span>
            <span>Page 1</span>
          </div>
        </div>
      </div>
    </div>
  );
}
