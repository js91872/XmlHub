import React, { useState } from 'react';
import { X, ChevronLeft, ChevronRight, GraduationCap } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';

const STEPS = [
  { title: '1. Explore Your Workspace', body: 'ITL XML Studio opens with a synthetic Demonstration Workspace containing 3 tractor models and 4 publications. No cloud account or internet connection is required.', nav: 'home' as const },
  { title: '2. Create a New Book', body: 'Click "New Book" from Home or File → New Book to start from scratch, pick a template, or clone an existing manual while keeping linked components.', nav: 'home' as const },
  { title: '3. Open Author Studio', body: 'Click "Books" in the left rail to open the 3-panel workspace: Book Hierarchy / Component Palette on the left, editor in the center, and Inspector on the right. Drag panel borders to resize.', nav: 'books' as const },
  { title: '4. Drag Components from the Palette', body: 'Switch the left panel tab to "Palette" and drag any semantic block (Warning, Procedure, Table, Figure) directly into the Visual Editor — no XML tags required.', nav: 'books' as const },
  { title: '5. Format Text & Symbols', body: 'Use the inline formatting bar above each paragraph to apply bold, italic, underline, superscript, subscript, engineering symbols (° ± Nm), and cross-references (<xref>).', nav: 'books' as const },
  { title: '6. Edit Tables & Paste from Excel', body: 'Paste tab-separated rows directly from Excel into a paragraph to convert them into a structured table, or use +Row / +Col / Align / Merge / CSV import controls.', nav: 'books' as const },
  { title: '7. Manage Reusable Illustrations', body: 'Open "Illustrations" to import PNG, JPEG, or SVG files. Assets are SHA-256 deduplicated, SVGs are sanitized, and callouts are stored non-destructively.', nav: 'illustrations' as const },
  { title: '8. Reuse Content Across Books', body: 'Open "Content Library" to insert shared chapters or blocks as Linked, Revision-Pinned, Latest Approved, Independent Copy, or Template Copy. Check Where Used before editing shared items.', nav: 'library' as const },
  { title: '9. Customize Page Appearance', body: 'Open "Stylesheet Studio" to adjust page size, orientation, margins, brand colors, headers/footers, and watermarks with instant live preview.', nav: 'stylesheet' as const },
  { title: '10. Check ITL 5-C Quality', body: 'Inspect spelling, duplicate words, passive voice, unit consistency, prohibited terminology, and safety placeholders inside the Quality Inspector or the right QA tab.', nav: 'quality' as const },
  { title: '11. Inspect Exact PDF Preview', body: 'Switch the Author Studio mode to "Page Preview" → "Exact PDF" to inspect the real rendered PDF directly from the publishing engine before exporting.', nav: 'books' as const },
  { title: '12. Multi-Format Publishing & Backup', body: 'Open "Publishing" to export PDF, editable Word DOCX, Consolidated XML, Modular XML ZIP, and offline HTML books in one batch. Use Administration → .itlworkspace Backup regularly.', nav: 'publishing' as const },
];

export function OnboardingModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const setActiveNav = useStudioStore((s) => s.setActiveNav);
  const [step, setStep] = useState(0);

  if (!open) return null;
  const cur = STEPS[step];

  const goTo = (idx: number) => {
    setStep(idx);
    setActiveNav(STEPS[idx].nav);
  };

  return (
    <div className="fixed bottom-10 right-5 z-50 w-96 max-w-[92vw] bg-white dark:bg-navy-900 border-2 border-navy-800 dark:border-steel-500 rounded shadow-2xl overflow-hidden text-xs">
      <div className="px-3.5 py-2 bg-navy-900 text-white flex items-center justify-between">
        <div className="flex items-center gap-1.5 font-semibold">
          <GraduationCap className="w-4 h-4" /> Guided Tutorial ({step + 1}/{STEPS.length})
        </div>
        <button type="button" onClick={onClose} className="text-steel-300 hover:text-white" title="Skip Tutorial">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="p-4 space-y-2">
        <h3 className="text-sm font-semibold text-navy-900 dark:text-white">{cur.title}</h3>
        <p className="text-slate-600 dark:text-slate-300 leading-relaxed">{cur.body}</p>
        <div className="h-1 bg-steel-100 dark:bg-navy-800 rounded overflow-hidden mt-3">
          <div className="h-full bg-navy-800 dark:bg-steel-400 transition-all" style={{ width: `${((step + 1) / STEPS.length) * 100}%` }} />
        </div>
      </div>
      <div className="px-3.5 py-2 bg-steel-50 dark:bg-navy-950 border-t border-steel-200 dark:border-navy-800 flex items-center justify-between">
        <button type="button" onClick={onClose} className="text-slate-500 hover:text-slate-800 dark:hover:text-white">
          Skip Tutorial
        </button>
        <div className="flex gap-1.5">
          <button
            type="button"
            disabled={step === 0}
            onClick={() => goTo(step - 1)}
            className="flex items-center gap-0.5 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded disabled:opacity-40"
          >
            <ChevronLeft className="w-3 h-3" /> Prev
          </button>
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={() => goTo(step + 1)}
              className="flex items-center gap-0.5 px-3 py-1 bg-navy-800 text-white rounded hover:bg-navy-700"
            >
              Next <ChevronRight className="w-3 h-3" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1 bg-emerald-700 text-white rounded hover:bg-emerald-800 font-medium"
            >
              Finish
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
