import React from 'react';
import { Settings as SettingsIcon, Sun, Moon } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { AppSettings } from '@/types/domain';

export function SettingsView() {
  const settings = useStudioStore((s) => s.settings);
  const update = useStudioStore((s) => s.updateSettings);

  return (
    <div className="h-full overflow-y-auto p-5 max-w-2xl space-y-5">
      <div>
        <h1 className="text-base font-semibold text-navy-900 dark:text-white flex items-center gap-2">
          <SettingsIcon className="w-4 h-4 text-navy-700" /> Application Settings
        </h1>
        <p className="text-xs text-slate-500">Preferences are persisted locally for offline desktop use.</p>
      </div>

      <div className="p-4 bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded space-y-4 text-xs">
        <div className="flex items-center justify-between">
          <div>
            <div className="font-semibold text-navy-900 dark:text-white">Interface Theme</div>
            <div className="text-slate-500">Switch between light and dark enterprise palettes.</div>
          </div>
          <div className="flex border border-steel-300 dark:border-navy-700 rounded overflow-hidden">
            <button
              type="button"
              onClick={() => update({ theme: 'light' })}
              className={`flex items-center gap-1 px-3 py-1.5 ${settings.theme === 'light' ? 'bg-navy-800 text-white' : ''}`}
            >
              <Sun className="w-3.5 h-3.5" /> Light
            </button>
            <button
              type="button"
              onClick={() => update({ theme: 'dark' })}
              className={`flex items-center gap-1 px-3 py-1.5 ${settings.theme === 'dark' ? 'bg-navy-800 text-white' : ''}`}
            >
              <Moon className="w-3.5 h-3.5" /> Dark
            </button>
          </div>
        </div>

        <label className="block">
          <span className="font-medium text-slate-700 dark:text-slate-200">Workspace Name</span>
          <input
            value={settings.workspaceName}
            onChange={(e) => update({ workspaceName: e.target.value })}
            className="w-full mt-1 px-2.5 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950"
          />
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="font-medium text-slate-700 dark:text-slate-200">Default Author Name</span>
            <input
              value={settings.defaultAuthor}
              onChange={(e) => update({ defaultAuthor: e.target.value })}
              className="w-full mt-1 px-2.5 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950"
            />
          </label>
          <label className="block">
            <span className="font-medium text-slate-700 dark:text-slate-200">Default Workflow Role</span>
            <select
              value={settings.defaultRole}
              onChange={(e) => update({ defaultRole: e.target.value as AppSettings['defaultRole'] })}
              className="w-full mt-1 px-2 py-1.5 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-950"
            >
              <option value="author">Author</option>
              <option value="illustrator">Illustrator</option>
              <option value="technical_reviewer">Technical Reviewer</option>
              <option value="language_reviewer">Language Reviewer</option>
              <option value="translator">Translator</option>
              <option value="approver">Approver</option>
              <option value="publication_manager">Publication Manager</option>
              <option value="admin">Administrator</option>
            </select>
          </label>
        </div>

        <div className="space-y-2 pt-2 border-t border-steel-100 dark:border-navy-800">
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={settings.showSplashOnStart} onChange={(e) => update({ showSplashOnStart: e.target.checked })} />
            Show splash screen on startup
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={settings.enableGrammarChecks} onChange={(e) => update({ enableGrammarChecks: e.target.checked })} />
            Enable live advisory ITL 5-C technical writing checks
          </label>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={settings.compactNav} onChange={(e) => update({ compactNav: e.target.checked })} />
            Use compact left navigation rail
          </label>
        </div>
      </div>
    </div>
  );
}
