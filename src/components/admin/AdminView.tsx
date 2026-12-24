import React, { useState } from 'react';
import { Archive, Upload, RotateCcw, Shield, Database } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { exportWorkspacePackage, importWorkspacePackage } from '@/core/backup/workspaceBackup';
import { triggerDownload } from '@/core/publishing/publishingEngine';
import { DEFAULT_BRANDING } from '@/core/branding';

export function AdminView() {
  const store = useStudioStore();
  const [restoreErrors, setRestoreErrors] = useState<string[]>([]);

  const handleBackup = async () => {
    const { blob, fileName } = await exportWorkspacePackage(store.exportSnapshot(), DEFAULT_BRANDING.version);
    triggerDownload({ blob, fileName });
    store.logAudit('BACKUP_CREATED', 'workspace', store.settings.workspaceName, `Exported verified archive ${fileName}.`);
    store.pushToast('success', `Backup created: ${fileName}`);
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreErrors([]);
    const res = await importWorkspacePackage(file);
    if (!res.ok || !res.snapshot) {
      setRestoreErrors(res.errors);
      store.pushToast('error', 'Backup integrity verification failed.');
      return;
    }
    await store.loadSnapshot(res.snapshot);
    e.target.value = '';
  };

  return (
    <div className="h-full overflow-y-auto p-5 space-y-5">
      <div>
        <h1 className="text-base font-semibold text-navy-900 dark:text-white flex items-center gap-2">
          <Shield className="w-4 h-4 text-navy-700" /> Administration, Schema Manager &amp; Backup
        </h1>
        <p className="text-xs text-slate-500">Manage XML schema profiles, portable .itlworkspace backups, repository storage mode, and audit history.</p>
      </div>

      {/* Backup & Recovery */}
      <div className="p-4 bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded space-y-3 text-xs">
        <div className="font-semibold text-navy-900 dark:text-white flex items-center gap-1.5">
          <Database className="w-4 h-4" /> Workspace Backup &amp; Recovery (.itlworkspace)
        </div>
        <p className="text-slate-600 dark:text-slate-300">
          Creates a SHA-256 verified ZIP package containing the normalized workspace snapshot, all XML revision payloads, schemas, assets, and manifest. Restores validate Zip Slip, Zip Bomb, and checksum integrity before replacing active data.
        </p>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => void handleBackup()} className="flex items-center gap-1.5 px-3 py-1.5 bg-navy-800 text-white rounded hover:bg-navy-700">
            <Archive className="w-3.5 h-3.5" /> Export .itlworkspace Backup
          </button>
          <label className="flex items-center gap-1.5 px-3 py-1.5 border border-steel-300 dark:border-navy-700 rounded cursor-pointer hover:bg-steel-50 dark:hover:bg-navy-800">
            <Upload className="w-3.5 h-3.5" /> Restore Backup Package
            <input type="file" accept=".itlworkspace,.zip" onChange={(e) => void handleRestore(e)} className="hidden" />
          </label>
          <button type="button" onClick={() => void store.resetDemoWorkspace()} className="flex items-center gap-1.5 px-3 py-1.5 border border-amber-400 text-amber-800 dark:text-amber-300 rounded hover:bg-amber-50 dark:hover:bg-amber-950/30">
            <RotateCcw className="w-3.5 h-3.5" /> Reset to Demonstration Workspace
          </button>
        </div>
        {restoreErrors.length > 0 && (
          <div className="p-2 bg-red-50 border border-red-300 text-red-800 rounded space-y-0.5">
            {restoreErrors.map((err, i) => <div key={i}>• {err}</div>)}
          </div>
        )}
        <div className="text-[11px] text-slate-500">
          Active Repository Adapter: <span className="font-mono font-semibold">{store.repositoryMode}</span>
        </div>
      </div>

      {/* Schema Manager */}
      <div className="bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded">
        <div className="px-3 py-2 border-b border-steel-200 dark:border-navy-800 text-xs font-semibold flex items-center justify-between">
          <span>Registered Schema Profiles ({store.schemas.length})</span>
          <label className="flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium border border-steel-300 dark:border-navy-700 rounded cursor-pointer hover:bg-steel-50 dark:hover:bg-navy-800">
            <Upload className="w-3 h-3" /> Import XSD / DTD
            <input
              type="file"
              accept=".xsd,.dtd,.rng,.xml"
              className="hidden"
              onChange={async (ev) => {
                const file = ev.target.files?.[0];
                if (!file) return;
                const content = await file.text();
                const nsMatch = /targetNamespace="([^"]+)"/.exec(content);
                const id = `custom-${file.name.replace(/[^a-zA-Z0-9_-]/g, '-').toLowerCase()}`;
                const elMatches = Array.from(content.matchAll(/<xs:element\s+name="([^"]+)"/g)).map((m) => m[1]);
                store.addSchemaProfile({
                  id,
                  name: `${file.name} (Imported)`,
                  version: 'imported',
                  namespace: nsMatch?.[1] ?? 'urn:itl:imported',
                  isProvisional: true,
                  description: `Imported from local file "${file.name}". Verify element mappings before production use.`,
                  allowedElements: elMatches.length ? Array.from(new Set(elMatches)) : store.schemas[0]?.allowedElements ?? [],
                  requiredAttributes: {},
                  allowedChildren: {},
                  xsdContent: content,
                });
                store.pushToast('success', `Imported schema profile "${file.name}" (${elMatches.length} element(s) detected).`);
                ev.target.value = '';
              }}
            />
          </label>
        </div>
        <div className="divide-y divide-steel-100 dark:divide-navy-800 text-xs">
          {store.schemas.map((sch) => (
            <div key={sch.id} className="p-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-navy-900 dark:text-white">{sch.name}</span>
                {sch.isProvisional && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold bg-amber-100 text-amber-900 border border-amber-300 rounded">
                    PROVISIONAL
                  </span>
                )}
              </div>
              <div className="font-mono text-[10.5px] text-slate-500">
                ID: {sch.id} • Version: {sch.version} • Namespace: {sch.namespace}
              </div>
              <p className="text-slate-600 dark:text-slate-300 text-[11px]">{sch.description}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Audit History */}
      <div className="bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded overflow-x-auto">
        <div className="px-3 py-2 border-b border-steel-200 dark:border-navy-800 text-xs font-semibold">
          Audit Trail ({store.auditEvents.length})
        </div>
        <table className="w-full text-[11px]">
          <thead className="bg-steel-50 dark:bg-navy-950 text-left text-slate-500">
            <tr>
              <th className="px-3 py-1.5">Timestamp</th>
              <th className="px-3 py-1.5">Actor</th>
              <th className="px-3 py-1.5">Action</th>
              <th className="px-3 py-1.5">Entity</th>
              <th className="px-3 py-1.5">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-steel-100 dark:divide-navy-800">
            {store.auditEvents.slice(0, 40).map((evt) => (
              <tr key={evt.id}>
                <td className="px-3 py-1.5 font-mono text-slate-500 whitespace-nowrap">{evt.timestamp.slice(0, 19).replace('T', ' ')}</td>
                <td className="px-3 py-1.5">{evt.actor}</td>
                <td className="px-3 py-1.5 font-mono font-medium">{evt.action}</td>
                <td className="px-3 py-1.5 font-mono">{evt.entityId}</td>
                <td className="px-3 py-1.5 text-slate-600 dark:text-slate-300">{evt.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
