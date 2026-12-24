import React from 'react';
import { HelpCircle } from 'lucide-react';
import { DEFAULT_BRANDING } from '@/core/branding';

export function HelpAboutView({ onStartTutorial }: { onStartTutorial?: () => void }) {
  return (
    <div className="h-full overflow-y-auto p-5 max-w-3xl space-y-5 text-xs">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-base font-semibold text-navy-900 dark:text-white flex items-center gap-2">
          <HelpCircle className="w-4 h-4 text-navy-700" /> Help, About &amp; Open-Source Notices
        </h1>
        {onStartTutorial && (
          <button type="button" onClick={onStartTutorial} className="px-3 py-1.5 bg-navy-800 text-white rounded text-xs font-medium hover:bg-navy-700">
            Start Guided Tutorial
          </button>
        )}
      </div>

      <div className="p-5 bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded space-y-3">
        <div>
          <h2 className="text-lg font-bold text-navy-900 dark:text-white">{DEFAULT_BRANDING.appName}</h2>
          <p className="text-steel-600 dark:text-steel-300 font-medium">{DEFAULT_BRANDING.subtitle}</p>
          <p className="font-mono text-[11px] text-slate-500 mt-1">
            Version {DEFAULT_BRANDING.version} • {DEFAULT_BRANDING.buildChannel}
          </p>
        </div>

        <div className="border-t border-b border-steel-100 dark:border-navy-800 py-3 space-y-0.5">
          <div className="text-slate-500">{DEFAULT_BRANDING.initiativeTitle}</div>
          <div className="text-sm font-semibold text-navy-900 dark:text-white">{DEFAULT_BRANDING.initiativeBy}</div>
          <div>Employee Code: {DEFAULT_BRANDING.employeeCode}</div>
          <div>Department: {DEFAULT_BRANDING.department}</div>
        </div>

        <p className="text-slate-600 dark:text-slate-300">{DEFAULT_BRANDING.copyrightNotice}</p>
        <p className="text-[11px] text-slate-500 italic">{DEFAULT_BRANDING.ownershipDisclaimer}</p>
      </div>

      <div className="p-4 bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded space-y-2">
        <h3 className="font-semibold text-navy-900 dark:text-white">Quick Keyboard Shortcuts</h3>
        <div className="grid grid-cols-2 gap-2 text-[11px]">
          <div><kbd className="px-1.5 py-0.5 bg-steel-100 dark:bg-navy-800 rounded font-mono">Ctrl+K</kbd> Open Quick Command Palette</div>
          <div><kbd className="px-1.5 py-0.5 bg-steel-100 dark:bg-navy-800 rounded font-mono">Esc</kbd> Close Dialog / Palette</div>
        </div>
      </div>

      <div className="p-4 bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded space-y-2">
        <h3 className="font-semibold text-navy-900 dark:text-white">Open-Source Dependency Notices</h3>
        <p className="text-slate-600 dark:text-slate-300">
          All bundled runtime dependencies use permissive open-source licenses (MIT, Apache-2.0, ISC, BSD). No paid APIs, proprietary publishing engines, or commercial Tiptap extensions are used.
        </p>
        <ul className="list-disc pl-5 text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5 font-mono">
          <li>React 18 / React DOM — MIT</li>
          <li>Zustand — MIT</li>
          <li>Tailwind CSS — MIT</li>
          <li>dnd-kit — MIT</li>
          <li>lucide-react — ISC</li>
          <li>docx (OOXML Word Generator) — MIT</li>
          <li>jsPDF &amp; jspdf-autotable — MIT</li>
          <li>JSZip — MIT / GPLv3 (dual, used under MIT)</li>
          <li>sql.js (SQLite WASM) — MIT</li>
          <li>Tauri 2 (native desktop shell) — MIT / Apache-2.0</li>
        </ul>
      </div>
    </div>
  );
}
