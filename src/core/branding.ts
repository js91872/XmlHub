export interface BrandingConfig {
  appName: string;
  subtitle: string;
  version: string;
  buildChannel: string;
  initiativeTitle: string;
  initiativeBy: string;
  employeeCode: string;
  department: string;
  copyrightNotice: string;
  ownershipDisclaimer: string;
  authorizedLogoAssetPath: string | null;
  demoDataNotice: string;
  provisionalSchemaNotice: string;
}

/**
 * Configurable application branding settings.
 * No corporate logo is fabricated; authorizedLogoAssetPath stays null until an
 * official ITL logo asset is supplied by the organization.
 */
export const DEFAULT_BRANDING: BrandingConfig = {
  appName: 'ITL XML STUDIO',
  subtitle: 'Structured Technical Authoring & Publishing System',
  version: '0.1.0-alpha.1',
  buildChannel: 'Standalone Desktop / Offline-First Edition',
  initiativeTitle: 'Concept & Development Initiative by',
  initiativeBy: 'Jaspal Singh',
  employeeCode: '25971',
  department: 'International Business',
  copyrightNotice: '© 2026 International Tractors Limited (ITL) — Internal Engineering Initiative',
  ownershipDisclaimer:
    'Individual initiative credit acknowledges project conception and development effort and does not imply exclusive ownership of company intellectual property.',
  authorizedLogoAssetPath: null,
  demoDataNotice:
    'DEMONSTRATION DATA — Synthetic sample specifications and procedures. Not approved engineering information.',
  provisionalSchemaNotice:
    'PROVISIONAL DEVELOPMENT SCHEMA (ITL Core XML v0.1) — Not yet verified against ITL production XML/DTD.',
};
