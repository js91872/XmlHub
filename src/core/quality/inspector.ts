import { DiagnosticIssue, TerminologyEntry } from '@/types/domain';
import { getAttr, getTextContent, parseXmlLossless, walkElements } from '@/core/xml/ast';
import { validateXmlAgainstSchema } from '@/core/xml/schema';

export interface QualityReport {
  objectId: string;
  objectCode: string;
  score: number; // 0-100 advisory score
  wordCount: number;
  sentenceCount: number;
  avgSentenceLength: number;
  issues: DiagnosticIssue[];
  fiveCScores: {
    correct: number;
    clear: number;
    consistent: number;
    controlled: number;
    careful: number;
  };
}

const PASSIVE_PATTERNS = /\b(?:is|are|was|were|be|been|being)\s+(?:\w+ed|broken|driven|removed|installed|checked|tightened|replaced|lubricated|adjusted)\b/gi;
const AMBIGUOUS_WORDS = ['approximately', 'maybe', 'somehow', 'properly', 'adequately', 'sufficiently', 'etc.', 'stuff', 'things'];
const DUPLICATE_WORD_RE = /\b([A-Za-z]+)\s+\1\b/gi;
const UNIT_INCONSISTENCY_PATTERNS: { re: RegExp; rule: string; message: string; suggestion: string }[] = [
  { re: /\b\d+\s?(?:n\.?m|NM|nM)\b/g, rule: 'UNIT-TORQUE', message: 'Non-standard torque unit capitalization.', suggestion: 'Use SI symbol "Nm" (with space, e.g., 45 Nm).' },
  { re: /\b\d+\s?(?:kgf-m|KG)\b/g, rule: 'UNIT-MASS', message: 'Check unit consistency.', suggestion: 'Prefer lowercase "kg" or SI "Nm".' },
  { re: /\b\d+\s?(?:HRS|Hrs|hr\.)\b/g, rule: 'UNIT-TIME', message: 'Inconsistent hour unit.', suggestion: 'Use standardized "h" (e.g., 250 h).' },
];

/**
 * Runs ITL's 5-C technical writing quality audit (Correct, Clear, Consistent,
 * Controlled, Careful) plus terminology enforcement and safety checks.
 * All writing suggestions are advisory unless configured otherwise; never rewrites engineering values.
 */
export function inspectQuality(
  xml: string,
  objectId: string,
  objectCode: string,
  terminology: TerminologyEntry[] = [],
  ignoredRuleIds: Set<string> = new Set(),
): QualityReport {
  const issues: DiagnosticIssue[] = [];

  // 1. Structural & XML correctness
  const schemaIssues = validateXmlAgainstSchema(xml, undefined, { objectId, objectCode });
  issues.push(...schemaIssues);

  const parsed = parseXmlLossless(xml);
  let fullText = '';
  let figureCount = 0;
  let safetyCount = 0;

  if (parsed.doc?.root) {
    walkElements(parsed.doc.root, (el) => {
      if (el.name === 'para' || el.name === 'action' || el.name === 'item' || el.name === 'hazard' || el.name === 'avoidance') {
        const text = getTextContent(el).trim();
        if (text) {
          fullText += ` ${text}`;
        }

        // One primary action per step hint
        if (el.name === 'action' && (text.match(/\band\s+then\b|;/gi)?.length ?? 0) >= 2) {
          issues.push({
            id: `qa-step-${issues.length}`,
            severity: 'info',
            source: 'quality',
            ruleId: '5C-CLEAR-STEP',
            objectId,
            objectCode,
            message: 'Procedural step may contain multiple chained actions.',
            suggestion: 'Split complex instructions into one primary action per step.',
          });
        }
      }

      if (el.name === 'figure') {
        figureCount += 1;
        const caption = el.children.find((c) => c.kind === 'element' && c.name === 'caption');
        const alt = el.children.find((c) => c.kind === 'element' && c.name === 'alt');
        if (!caption || !getTextContent(caption).trim()) {
          issues.push({
            id: `qa-fig-cap-${issues.length}`,
            severity: 'warning',
            source: 'quality',
            ruleId: '5C-COMPLETE-CAPTION',
            objectId,
            objectCode,
            message: 'Figure is missing a descriptive caption.',
            suggestion: 'Add a concise caption for automatic figure numbering and list of figures.',
          });
        }
        if (!alt || !getTextContent(alt).trim()) {
          issues.push({
            id: `qa-fig-alt-${issues.length}`,
            severity: 'info',
            source: 'quality',
            ruleId: '5C-ACCESS-ALT',
            objectId,
            objectCode,
            message: 'Figure is missing alternative text (<alt>).',
          });
        }
      }

      if (el.name === 'safety') {
        safetyCount += 1;
        const level = getAttr(el, 'level') ?? '';
        const text = getTextContent(el);
        if (text.includes('VERIFY') || text.includes('TBD')) {
          issues.push({
            id: `qa-safe-tbd-${issues.length}`,
            severity: 'warning',
            source: 'safety',
            ruleId: '5C-CAREFUL-PLACEHOLDER',
            objectId,
            objectCode,
            message: `Safety message (${level}) contains placeholder text ("VERIFY"/"TBD").`,
            suggestion: 'Confirm approved engineering values before releasing.',
          });
        }
      }

      if (el.name === 'table') {
        const cap = el.children.find((c) => c.kind === 'element' && c.name === 'caption');
        if (!cap || !getTextContent(cap).trim()) {
          issues.push({
            id: `qa-tbl-cap-${issues.length}`,
            severity: 'warning',
            source: 'quality',
            ruleId: '5C-COMPLETE-TBL-CAP',
            objectId,
            objectCode,
            message: 'Table is missing a caption.',
          });
        }
      }
    });
  }

  const trimmedText = fullText.trim();
  const words = trimmedText ? trimmedText.split(/\s+/).filter(Boolean) : [];
  const sentences = trimmedText ? trimmedText.split(/[.!?]+/).map((s) => s.trim()).filter(Boolean) : [];
  const wordCount = words.length;
  const sentenceCount = sentences.length;
  const avgSentenceLength = sentenceCount > 0 ? Math.round((wordCount / sentenceCount) * 10) / 10 : 0;

  // Duplicate words
  let dupMatch: RegExpExecArray | null;
  DUPLICATE_WORD_RE.lastIndex = 0;
  while ((dupMatch = DUPLICATE_WORD_RE.exec(trimmedText)) !== null) {
    issues.push({
      id: `qa-dup-${issues.length}`,
      severity: 'warning',
      source: 'quality',
      ruleId: '5C-CORRECT-DUPWORD',
      objectId,
      objectCode,
      message: `Duplicate consecutive word detected: "${dupMatch[0]}".`,
      suggestion: `Remove repeated word "${dupMatch[1]}".`,
    });
  }

  // Long sentences (> 25 words)
  for (const s of sentences) {
    const wc = s.split(/\s+/).length;
    if (wc > 25) {
      issues.push({
        id: `qa-len-${issues.length}`,
        severity: 'info',
        source: 'quality',
        ruleId: '5C-CLEAR-LENGTH',
        objectId,
        objectCode,
        message: `Long sentence (${wc} words): "${s.slice(0, 60)}..."`,
        suggestion: 'Keep technical sentences concise (recommended ≤ 25 words).',
      });
    }
  }

  // Passive voice advisory
  const passiveHits = trimmedText.match(PASSIVE_PATTERNS) ?? [];
  if (passiveHits.length > 0) {
    issues.push({
      id: `qa-passive-${issues.length}`,
      severity: 'info',
      source: 'quality',
      ruleId: '5C-CLEAR-PASSIVE',
      objectId,
      objectCode,
      message: `Possible passive voice detected (${passiveHits.length} occurrence(s)): ${passiveHits.slice(0, 3).join(', ')}.`,
      suggestion: 'Use active, direct imperative phrasing in instructions.',
    });
  }

  // Ambiguous wording
  const lowerText = trimmedText.toLowerCase();
  for (const word of AMBIGUOUS_WORDS) {
    if (lowerText.includes(word)) {
      issues.push({
        id: `qa-amb-${word}-${issues.length}`,
        severity: 'info',
        source: 'quality',
        ruleId: '5C-CONTROLLED-AMBIG',
        objectId,
        objectCode,
        message: `Ambiguous term "${word}" found.`,
        suggestion: 'Replace with precise, measurable engineering language.',
      });
    }
  }

  // Unit consistency
  for (const u of UNIT_INCONSISTENCY_PATTERNS) {
    u.re.lastIndex = 0;
    const hit = u.re.exec(trimmedText);
    if (hit) {
      issues.push({
        id: `qa-unit-${u.rule}-${issues.length}`,
        severity: 'warning',
        source: 'quality',
        ruleId: u.rule,
        objectId,
        objectCode,
        message: `${u.message} Found "${hit[0]}".`,
        suggestion: u.suggestion,
      });
    }
  }

  // Terminology enforcement (prohibited terms)
  for (const term of terminology) {
    for (const prohibited of term.prohibitedTerms) {
      const clean = prohibited.trim();
      if (!clean) continue;
      const re = new RegExp(`\\b${clean.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i');
      if (re.test(trimmedText)) {
        issues.push({
          id: `qa-term-${term.id}-${clean}`,
          severity: 'warning',
          source: 'terminology',
          ruleId: 'TERM-PROHIBITED',
          objectId,
          objectCode,
          message: `Prohibited/non-preferred term "${clean}" found (Code: ${term.code}).`,
          suggestion: `Use approved preferred term "${term.preferredTerm}".`,
        });
      }
    }
  }

  const filteredIssues = issues.filter((i) => !ignoredRuleIds.has(i.ruleId));

  const errCount = filteredIssues.filter((i) => i.severity === 'error').length;
  const warnCount = filteredIssues.filter((i) => i.severity === 'warning').length;
  const infoCount = filteredIssues.filter((i) => i.severity === 'info').length;

  const penalty = (src: DiagnosticIssue['source'], rulePrefix?: string) => {
    const matched = filteredIssues.filter(
      (i) => i.source === src && (!rulePrefix || i.ruleId.startsWith(rulePrefix)),
    );
    return matched.reduce((acc, i) => acc + (i.severity === 'error' ? 25 : i.severity === 'warning' ? 10 : 3), 0);
  };

  void figureCount;
  void safetyCount;

  const clamp = (n: number) => Math.max(0, Math.min(100, n));
  const fiveCScores = {
    correct: clamp(100 - penalty('xml') - penalty('schema') - penalty('quality', '5C-CORRECT')),
    clear: clamp(100 - penalty('quality', '5C-CLEAR')),
    consistent: clamp(100 - penalty('terminology') - penalty('quality', 'UNIT-')),
    controlled: clamp(100 - penalty('quality', '5C-CONTROLLED') - penalty('quality', '5C-COMPLETE')),
    careful: clamp(100 - penalty('safety') - penalty('quality', '5C-CAREFUL')),
  };

  const score = clamp(100 - errCount * 20 - warnCount * 8 - infoCount * 2);

  return {
    objectId,
    objectCode,
    score,
    wordCount,
    sentenceCount,
    avgSentenceLength,
    issues: filteredIssues,
    fiveCScores,
  };
}
