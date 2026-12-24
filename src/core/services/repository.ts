import { WorkspaceSnapshot } from '@/types/domain';
import { createDemoWorkspace } from '@/core/demo/demoWorkspace';

const STORAGE_KEY = 'itl_xml_studio_workspace_v1';
const RECOVERY_KEY = 'itl_xml_studio_recovery_draft_v1';

export interface IRepositoryAdapter {
  readonly mode: 'local-browser' | 'tauri-sqlite';
  loadWorkspace(): Promise<WorkspaceSnapshot>;
  saveWorkspace(snapshot: WorkspaceSnapshot): Promise<void>;
  saveRecoveryDraft(objectId: string, xml: string): Promise<void>;
  loadRecoveryDraft(): Promise<{ objectId: string; xml: string; savedAt: string } | null>;
  clearRecoveryDraft(): Promise<void>;
  resetToDemo(): Promise<WorkspaceSnapshot>;
}

/**
 * Offline-first local persistence adapter using Web Storage / IndexedDB fallback.
 * Enables full standalone operation without a backend server or cloud account.
 */
export class LocalBrowserRepositoryAdapter implements IRepositoryAdapter {
  readonly mode = 'local-browser' as const;

  async loadWorkspace(): Promise<WorkspaceSnapshot> {
    try {
      const raw = globalThis.localStorage?.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as WorkspaceSnapshot;
        if (Array.isArray(parsed.books) && Array.isArray(parsed.contentObjects)) {
          return parsed;
        }
      }
    } catch {
      // Fallback to demo seed on corrupt/empty storage
    }
    const demo = createDemoWorkspace();
    await this.saveWorkspace(demo);
    return demo;
  }

  async saveWorkspace(snapshot: WorkspaceSnapshot): Promise<void> {
    try {
      globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch (err) {
      console.warn('[ITL Repository] Failed to persist workspace snapshot:', err);
    }
  }

  async saveRecoveryDraft(objectId: string, xml: string): Promise<void> {
    try {
      globalThis.localStorage?.setItem(
        RECOVERY_KEY,
        JSON.stringify({ objectId, xml, savedAt: new Date().toISOString() }),
      );
    } catch {
      // Ignore quota errors on transient recovery key
    }
  }

  async loadRecoveryDraft(): Promise<{ objectId: string; xml: string; savedAt: string } | null> {
    try {
      const raw = globalThis.localStorage?.getItem(RECOVERY_KEY);
      if (!raw) return null;
      return JSON.parse(raw) as { objectId: string; xml: string; savedAt: string };
    } catch {
      return null;
    }
  }

  async clearRecoveryDraft(): Promise<void> {
    try {
      globalThis.localStorage?.removeItem(RECOVERY_KEY);
    } catch {
      // ignore
    }
  }

  async resetToDemo(): Promise<WorkspaceSnapshot> {
    const demo = createDemoWorkspace();
    await this.saveWorkspace(demo);
    await this.clearRecoveryDraft();
    return demo;
  }
}

/**
 * Tauri 2 native SQLite adapter.
 * Activated when running inside the Tauri desktop shell (`__TAURI_INTERNALS__`).
 * IMPORTANT: Never silently falls back to browser localStorage in native desktop mode —
 * database failures surface loudly so authors cannot unknowingly lose work.
 */
export class TauriSqliteRepositoryAdapter implements IRepositoryAdapter {
  readonly mode = 'tauri-sqlite' as const;
  private recoveryFallback = new LocalBrowserRepositoryAdapter();

  private async invokeTauri<T>(cmd: string, args?: Record<string, unknown>): Promise<T> {
    const internals = (globalThis as unknown as {
      __TAURI_INTERNALS__?: { invoke: (c: string, a?: Record<string, unknown>) => Promise<T> };
    }).__TAURI_INTERNALS__;
    if (!internals) throw new Error('Tauri native runtime not detected.');
    return internals.invoke(cmd, args);
  }

  async loadWorkspace(): Promise<WorkspaceSnapshot> {
    const raw = await this.invokeTauri<string | null>('db_load_snapshot');
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceSnapshot;
      if (!Array.isArray(parsed.books) || !Array.isArray(parsed.contentObjects)) {
        throw new Error('Native SQLite snapshot is corrupted or missing required collections.');
      }
      return parsed;
    }
    const demo = createDemoWorkspace();
    await this.saveWorkspace(demo);
    return demo;
  }

  async saveWorkspace(snapshot: WorkspaceSnapshot): Promise<void> {
    await this.invokeTauri('db_save_snapshot', { snapshotJson: JSON.stringify(snapshot) });
  }

  async getDbInfo(): Promise<{ path: string; integrity: string }> {
    return this.invokeTauri('db_get_info');
  }

  async searchFts(query: string): Promise<string[]> {
    return this.invokeTauri('db_search_fts', { query });
  }

  async saveRecoveryDraft(objectId: string, xml: string): Promise<void> {
    return this.recoveryFallback.saveRecoveryDraft(objectId, xml);
  }

  async loadRecoveryDraft() {
    return this.recoveryFallback.loadRecoveryDraft();
  }

  async clearRecoveryDraft() {
    return this.recoveryFallback.clearRecoveryDraft();
  }

  async resetToDemo(): Promise<WorkspaceSnapshot> {
    const demo = createDemoWorkspace();
    await this.saveWorkspace(demo);
    return demo;
  }
}

export function createRepositoryAdapter(): IRepositoryAdapter {
  const isTauri =
    typeof globalThis !== 'undefined' &&
    Boolean((globalThis as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__);
  return isTauri ? new TauriSqliteRepositoryAdapter() : new LocalBrowserRepositoryAdapter();
}
