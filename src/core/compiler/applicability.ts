import { ApplicabilityRule } from '@/types/domain';

export interface ApplicabilityEvalResult {
  included: boolean;
  reason: string;
  hasConflict: boolean;
  isUnknownSafetyApplicability: boolean;
}

function overlaps(ruleVals: string[] | undefined, filterVals: string[] | undefined): boolean {
  if (!ruleVals || ruleVals.length === 0) return true;
  if (!filterVals || filterVals.length === 0) return true;
  const set = new Set(filterVals.map((v) => v.toLowerCase().trim()));
  return ruleVals.some((v) => v.toLowerCase().trim() === 'all' || set.has(v.toLowerCase().trim()));
}

export function isEmptyRule(rule: ApplicabilityRule | undefined | null): boolean {
  if (!rule) return true;
  const listFields: (keyof ApplicabilityRule)[] = [
    'brand',
    'productFamily',
    'tractorModel',
    'engine',
    'transmission',
    'hydraulic',
    'cabOrRops',
    'emissionStage',
    'market',
    'country',
    'optionalEquipment',
    'oemCustomer',
    'excludeModels',
  ];
  for (const key of listFields) {
    const val = rule[key];
    if (Array.isArray(val) && val.length > 0) return false;
  }
  return !rule.serialRange && !rule.manufacturingPeriod;
}

/**
 * Evaluates whether a component with `itemRule` applies to a target publication `filter`.
 * Never silently approves safety-critical content when applicability is explicitly conflicted.
 */
export function evaluateApplicability(
  itemRule: ApplicabilityRule | undefined | null,
  filter: ApplicabilityRule | undefined | null,
  isSafetyCritical = false,
): ApplicabilityEvalResult {
  if (!filter || isEmptyRule(filter)) {
    return {
      included: true,
      reason: 'No variant filter applied.',
      hasConflict: false,
      isUnknownSafetyApplicability: false,
    };
  }

  if (!itemRule || isEmptyRule(itemRule)) {
    return {
      included: true,
      reason: isSafetyCritical
        ? 'Universal/unspecified applicability on safety-critical item — verify before release.'
        : 'Applies to all variants.',
      hasConflict: false,
      isUnknownSafetyApplicability: isSafetyCritical && Boolean(filter.tractorModel?.length),
    };
  }

  // Conflict check: a model listed in both tractorModel and excludeModels
  if (itemRule.tractorModel?.length && itemRule.excludeModels?.length) {
    const excl = new Set(itemRule.excludeModels.map((m) => m.toLowerCase()));
    const clash = itemRule.tractorModel.find((m) => excl.has(m.toLowerCase()));
    if (clash) {
      return {
        included: false,
        reason: `Conflicting rule: "${clash}" is both included and excluded.`,
        hasConflict: true,
        isUnknownSafetyApplicability: isSafetyCritical,
      };
    }
  }

  // Exclusion check
  if (itemRule.excludeModels?.length && filter.tractorModel?.length) {
    const exclSet = new Set(itemRule.excludeModels.map((m) => m.toLowerCase()));
    if (filter.tractorModel.some((m) => exclSet.has(m.toLowerCase()))) {
      return {
        included: false,
        reason: `Excluded for model(s): ${filter.tractorModel.join(', ')}.`,
        hasConflict: false,
        isUnknownSafetyApplicability: false,
      };
    }
  }

  const checks: { label: string; key: keyof ApplicabilityRule }[] = [
    { label: 'brand', key: 'brand' },
    { label: 'productFamily', key: 'productFamily' },
    { label: 'tractorModel', key: 'tractorModel' },
    { label: 'engine', key: 'engine' },
    { label: 'transmission', key: 'transmission' },
    { label: 'hydraulic', key: 'hydraulic' },
    { label: 'cabOrRops', key: 'cabOrRops' },
    { label: 'emissionStage', key: 'emissionStage' },
    { label: 'market', key: 'market' },
    { label: 'country', key: 'country' },
    { label: 'oemCustomer', key: 'oemCustomer' },
  ];

  for (const chk of checks) {
    const r = itemRule[chk.key];
    const f = filter[chk.key];
    if (Array.isArray(r) && Array.isArray(f) && !overlaps(r, f)) {
      return {
        included: false,
        reason: `Does not match ${chk.label} filter (${f.join(', ')}).`,
        hasConflict: false,
        isUnknownSafetyApplicability: false,
      };
    }
  }

  return {
    included: true,
    reason: 'Matches variant applicability.',
    hasConflict: false,
    isUnknownSafetyApplicability: false,
  };
}

export function formatApplicabilitySummary(rule: ApplicabilityRule | undefined | null): string {
  if (!rule || isEmptyRule(rule)) return 'All models / markets';
  const parts: string[] = [];
  if (rule.brand?.length) parts.push(`Brand: ${rule.brand.join(', ')}`);
  if (rule.tractorModel?.length) parts.push(`Model: ${rule.tractorModel.join(', ')}`);
  if (rule.engine?.length) parts.push(`Engine: ${rule.engine.join(', ')}`);
  if (rule.market?.length) parts.push(`Market: ${rule.market.join(', ')}`);
  if (rule.emissionStage?.length) parts.push(`Emission: ${rule.emissionStage.join(', ')}`);
  if (rule.excludeModels?.length) parts.push(`Excl: ${rule.excludeModels.join(', ')}`);
  return parts.join(' • ') || 'Custom rule';
}
