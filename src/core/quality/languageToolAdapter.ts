import { DiagnosticIssue } from '@/types/domain';

export interface LanguageToolConfig {
  enabled: boolean;
  endpointUrl: string; // e.g., http://localhost:8081/v2/check (local offline LanguageTool server)
  language: string;
}

export const DEFAULT_LANGUAGETOOL_CONFIG: LanguageToolConfig = {
  enabled: false, // Disabled by default — requires explicit opt-in & local server
  endpointUrl: 'http://127.0.0.1:8081/v2/check',
  language: 'en-US',
};

interface LtMatch {
  message: string;
  rule?: { id?: string; description?: string };
  replacements?: { value: string }[];
  offset: number;
  length: number;
}

/**
 * Optional local LanguageTool HTTP adapter for offline grammar checking.
 * Rejects non-localhost endpoints unless explicitly overridden by administrator policy.
 */
export async function checkWithLocalLanguageTool(
  plainText: string,
  objectId: string,
  objectCode: string,
  config: LanguageToolConfig,
): Promise<{ ok: boolean; issues: DiagnosticIssue[]; error?: string }> {
  if (!config.enabled) {
    return { ok: true, issues: [] };
  }
  try {
    const parsed = new URL(config.endpointUrl);
    const isLocal = parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1' || parsed.hostname === '::1';
    if (!isLocal) {
      return {
        ok: false,
        issues: [],
        error: 'Blocked non-local LanguageTool endpoint. External document transmission requires explicit administrator authorization.',
      };
    }
    const body = new URLSearchParams({
      text: plainText,
      language: config.language || 'en-US',
    });
    const res = await fetch(config.endpointUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    });
    if (!res.ok) {
      return { ok: false, issues: [], error: `LanguageTool returned HTTP ${res.status}` };
    }
    const data = (await res.json()) as { matches?: LtMatch[] };
    const issues: DiagnosticIssue[] = (data.matches ?? []).map((m, idx) => ({
      id: `lt-${objectCode}-${idx}`,
      severity: 'info',
      source: 'quality',
      ruleId: m.rule?.id ?? 'LT-GRAMMAR',
      objectId,
      objectCode,
      message: m.message,
      suggestion: m.replacements?.slice(0, 3).map((r) => r.value).join(' / ') || undefined,
    }));
    return { ok: true, issues };
  } catch (err) {
    return {
      ok: false,
      issues: [],
      error: `Local LanguageTool server unreachable (${err instanceof Error ? err.message : String(err)}). Built-in 5-C rules remain active.`,
    };
  }
}
