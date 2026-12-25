import PROVISIONAL_FULL_XSD from '../../../schemas/itl-core-v0.1.xsd?raw';
import { validateXmlAgainstSchema, ITL_CORE_SCHEMA } from './schema';
import type { SchemaProfile } from '@/types/domain';

export type NativeSchemaMode = 'xsd' | 'dtd' | 'relaxng' | 'well-formed';

export interface NativeDiagnosticDto {
  severity: 'error' | 'warning' | 'info' | string;
  line: number;
  column: number;
  element: string;
  rule_id: string;
  message: string;
  suggestion: string;
}

export interface NativeValidationReportDto {
  ok: boolean;
  engine: string;
  schema_mode: string;
  full_standards_available: boolean;
  element_count: number;
  diagnostics: NativeDiagnosticDto[];
}

export interface ValidatorStatusDto {
  full_standards_available: boolean;
  engine: string;
  source: string;
}

export interface LocalSchemaFileDto {
  relative_path: string;
  content: string;
}

export { PROVISIONAL_FULL_XSD };

interface TauriInternals {
  invoke: <T>(cmd: string, args?: Record<string, unknown>) => Promise<T>;
}

export function isTauriRuntime(): boolean {
  return (
    typeof globalThis !== 'undefined' &&
    Boolean((globalThis as unknown as { __TAURI_INTERNALS__?: TauriInternals }).__TAURI_INTERNALS__)
  );
}

function getTauriInternals(): TauriInternals | null {
  if (typeof globalThis === 'undefined') return null;
  return (globalThis as unknown as { __TAURI_INTERNALS__?: TauriInternals }).__TAURI_INTERNALS__ ?? null;
}

/**
 * Queries whether the packaged Tauri desktop application has bundled libxml2/xmllint available
 * inside its trusted application resource directory.
 */
export async function getNativeValidatorStatus(): Promise<ValidatorStatusDto> {
  const internals = getTauriInternals();
  if (!internals) {
    return {
      full_standards_available: false,
      engine: 'browser-subset',
      source: 'browser-preview',
    };
  }
  try {
    return await internals.invoke<ValidatorStatusDto>('get_validator_status_cmd');
  } catch {
    return {
      full_standards_available: false,
      engine: 'unavailable',
      source: 'ipc-error',
    };
  }
}

/**
 * Invokes the native Rust dual-tier XML validator (bundled libxml2/xmllint --noout --nonet
 * with strict resource resolution, falling back transparently to quick-xml subset checks).
 * In browser preview mode, transparently reports `full_standards_available: false`.
 */
export async function validateXmlNative(
  xml: string,
  options?: {
    schemaContent?: string;
    schemaMode?: NativeSchemaMode;
    schemaProfile?: SchemaProfile;
    objectId?: string;
    objectCode?: string;
    localImports?: LocalSchemaFileDto[];
  },
): Promise<NativeValidationReportDto> {
  const internals = getTauriInternals();
  const mode: NativeSchemaMode = options?.schemaMode ?? 'xsd';
  const schemaContent =
    options?.schemaContent ??
    (mode === 'xsd' ? PROVISIONAL_FULL_XSD : undefined);

  if (internals) {
    return internals.invoke<NativeValidationReportDto>('validate_xml_native_cmd', {
      xml,
      xsdContent: schemaContent ?? null,
      schemaMode: mode,
      localImports: options?.localImports ?? null,
    });
  }

  // Browser preview fallback — strictly labeled as subset validation, never misrepresented as W3C XSD 1.0
  const issues = validateXmlAgainstSchema(xml, options?.schemaProfile ?? ITL_CORE_SCHEMA, {
    objectId: options?.objectId,
    objectCode: options?.objectCode,
    allowCustomElements: true,
  });
  const diagnostics: NativeDiagnosticDto[] = issues.map((i) => ({
    severity: i.severity,
    line: i.line ?? 1,
    column: 1,
    element: 'xml',
    rule_id: i.ruleId,
    message: i.message,
    suggestion: i.suggestion ?? 'Review document structure in XML Source Mode.',
  }));
  const hasError = diagnostics.some((d) => d.severity === 'error');
  return {
    ok: !hasError,
    engine: 'browser-subset',
    schema_mode: mode === 'xsd' ? 'xsd-subset' : mode,
    full_standards_available: false,
    element_count: (xml.match(/<[a-zA-Z]/g) ?? []).length,
    diagnostics,
  };
}
