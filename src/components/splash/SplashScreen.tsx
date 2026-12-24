import React, { useEffect } from 'react';
import { DEFAULT_BRANDING } from '@/core/branding';

export function SplashScreen({ onFinish }: { onFinish: () => void }) {
  useEffect(() => {
    const timer = setTimeout(onFinish, 1250);
    return () => clearTimeout(timer);
  }, [onFinish]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-navy-950/80 backdrop-blur-[2px]"
      onClick={onFinish}
      role="dialog"
      aria-label="ITL XML Studio Splash Screen"
    >
      <div className="w-[490px] max-w-[92vw] bg-white dark:bg-navy-900 border border-navy-200 dark:border-navy-700 shadow-2xl overflow-hidden rounded-sm">
        <div className="h-2 bg-gradient-to-r from-navy-900 via-steel-600 to-navy-800" />
        <div className="px-9 py-8">
          <div className="flex items-start justify-between mb-6">
            <div>
              <div className="inline-block px-2 py-0.5 mb-2 text-[10px] font-semibold tracking-widest uppercase bg-navy-50 text-navy-800 border border-navy-200 rounded-sm">
                Enterprise CCMS Edition
              </div>
              <h1 className="text-[26px] font-bold tracking-tight text-navy-900 dark:text-white leading-none">
                {DEFAULT_BRANDING.appName}
              </h1>
              <p className="text-xs font-medium text-steel-600 dark:text-steel-300 mt-1.5">
                {DEFAULT_BRANDING.subtitle}
              </p>
            </div>
            <div className="w-11 h-11 border-2 border-navy-800 dark:border-steel-300 rounded-sm flex items-center justify-center text-[11px] font-bold tracking-wider text-navy-900 dark:text-steel-100 select-none">
              XML
            </div>
          </div>

          <div className="border-t border-b border-steel-200 dark:border-navy-700 py-4 my-4 text-xs text-slate-700 dark:text-slate-300 space-y-0.5">
            <div className="text-[11px] text-slate-500 dark:text-slate-400">
              {DEFAULT_BRANDING.initiativeTitle}
            </div>
            <div className="text-sm font-semibold text-navy-900 dark:text-white">
              {DEFAULT_BRANDING.initiativeBy}
            </div>
            <div>Employee Code: {DEFAULT_BRANDING.employeeCode}</div>
            <div>Department: {DEFAULT_BRANDING.department}</div>
          </div>

          <div className="mt-5">
            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400 mb-1.5">
              <span>Initializing local repository &amp; XML engine…</span>
              <span className="font-mono">v{DEFAULT_BRANDING.version}</span>
            </div>
            <div className="w-full h-1.5 bg-steel-100 dark:bg-navy-800 rounded-full overflow-hidden">
              <div className="h-full bg-navy-800 dark:bg-steel-400 animate-itl-progress" />
            </div>
          </div>

          <div className="mt-4 flex items-center justify-between text-[10px] text-slate-400">
            <span>{DEFAULT_BRANDING.buildChannel}</span>
            <button
              type="button"
              onClick={onFinish}
              className="text-navy-700 dark:text-steel-300 hover:underline font-medium"
            >
              Continue →
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
