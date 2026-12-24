import { DiagnosticIssue, SchemaProfile } from '@/types/domain';
import { getAttr, parseXmlLossless, walkElements, XmlElementNode } from './ast';
import { isValidHumanCode, isValidUuid } from '@/core/id/identity';

export const PROVISIONAL_SCHEMA_ID = 'itl-core-v0.1';
export const PROVISIONAL_NAMESPACE = 'https://itl-xml-studio.local/schema/core/0.1';

export const PROVISIONAL_SCHEMA_XSD = `<?xml version="1.0" encoding="UTF-8"?>
<!-- PROVISIONAL DEVELOPMENT SCHEMA — ITL Core XML v0.1 (Not yet matched to ITL production XML) -->
<xs:schema xmlns:xs="http://www.w3.org/2001/XMLSchema"
           targetNamespace="${PROVISIONAL_NAMESPACE}"
           xmlns:itl="${PROVISIONAL_NAMESPACE}"
           elementFormDefault="qualified">
  <!-- Full XSD maintained in schemas/itl-core-v0.1.xsd -->
</xs:schema>`;

export const ITL_CORE_SCHEMA: SchemaProfile = {
  id: PROVISIONAL_SCHEMA_ID,
  name: 'ITL Core XML (Provisional)',
  version: '0.1.0-provisional',
  namespace: PROVISIONAL_NAMESPACE,
  isProvisional: true,
  description:
    'Provisional development XML schema for ITL XML Studio. Replace or extend with an adapter once representative ITL production XML, DTD/XSD, stylesheet and PDF samples are provided.',
  allowedElements: [
    'book',
    'title',
    'meta',
    'var',
    'chapter',
    'appendix',
    'section',
    'group',
    'block',
    'para',
    'list',
    'item',
    'procedure',
    'prereq',
    'step',
    'action',
    'result',
    'safety',
    'hazard',
    'consequence',
    'avoidance',
    'table',
    'caption',
    'thead',
    'tbody',
    'row',
    'cell',
    'figure',
    'alt',
    'ref',
    'b',
    'i',
    'u',
    'sup',
    'sub',
    'term',
    'varref',
    'xref',
    'glossary',
    'entry',
    'definition',
  ],
  requiredAttributes: {
    book: ['id', 'code'],
    chapter: ['id', 'code'],
    section: ['id', 'code'],
    block: ['id', 'code'],
    group: ['id', 'code'],
    procedure: ['id', 'code'],
    safety: ['id', 'code', 'level'],
    table: ['id', 'code'],
    figure: ['id', 'code', 'asset-id'],
    ref: ['placement-id', 'target-id', 'mode'],
    xref: ['target'],
    var: ['name'],
  },
  allowedChildren: {
    book: ['title', 'meta', 'chapter', 'appendix'],
    meta: ['var'],
    chapter: ['title', 'section', 'block', 'group', 'ref', 'para', 'safety', 'table', 'figure', 'procedure', 'list'],
    appendix: ['title', 'section', 'block', 'group', 'ref', 'para', 'safety', 'table', 'figure', 'procedure', 'list'],
    section: ['title', 'section', 'group', 'block', 'para', 'list', 'procedure', 'safety', 'table', 'figure', 'ref'],
    group: ['title', 'para', 'list', 'procedure', 'safety', 'table', 'figure', 'ref', 'block'],
    block: ['title', 'para', 'list', 'procedure', 'safety', 'table', 'figure'],
    list: ['item'],
    procedure: ['title', 'prereq', 'step'],
    step: ['action', 'result', 'safety', 'figure'],
    safety: ['hazard', 'consequence', 'avoidance'],
    table: ['caption', 'thead', 'tbody'],
    thead: ['row'],
    tbody: ['row'],
    row: ['cell'],
    figure: ['caption', 'alt'],
    glossary: ['title', 'entry'],
    entry: ['term', 'definition'],
  },
  xsdContent: PROVISIONAL_SCHEMA_XSD,
};

const VALID_SAFETY_LEVELS = new Set(['DANGER', 'WARNING', 'CAUTION', 'NOTICE', 'NOTE', 'TIP']);
const VALID_REF_MODES = new Set(['linked', 'pinned', 'latest-approved', 'latest_approved']);

/**
 * Validates an XML document against the active schema profile.
 * Non-destructive: unknown namespaced or custom elements emit an info/warning diagnostic
 * and are preserved rather than stripped.
 */
export function validateXmlAgainstSchema(
  xml: string,
  schema: SchemaProfile = ITL_CORE_SCHEMA,
  options?: { objectId?: string; objectCode?: string; allowCustomElements?: boolean },
): DiagnosticIssue[] {
  const issues: DiagnosticIssue[] = [];
  const parsed = parseXmlLossless(xml);
  const allowedSet = new Set(schema.allowedElements);

  if (!parsed.ok || !parsed.doc?.root) {
    for (const err of parsed.errors) {
      issues.push({
        id: `xml-err-${err.line}-${err.column}-${issues.length}`,
        severity: 'error',
        source: 'xml',
        ruleId: 'XML-SYNTAX',
        objectId: options?.objectId,
        objectCode: options?.objectCode,
        line: err.line,
        message: err.message,
        suggestion: 'Fix XML syntax or switch to Visual Author Mode to edit safely.',
      });
    }
    return issues;
  }

  const seenIds = new Set<string>();
  const seenPlacementIds = new Set<string>();

  const checkElement = (el: XmlElementNode, depth: number) => {
    const isNamespacedCustom = el.name.includes(':');
    if (!allowedSet.has(el.name) && !isNamespacedCustom) {
      issues.push({
        id: `sch-unk-${el.name}-${issues.length}`,
        severity: options?.allowCustomElements ? 'info' : 'warning',
        source: 'schema',
        ruleId: 'SCH-UNKNOWN-ELEM',
        objectId: options?.objectId,
        objectCode: options?.objectCode,
        message: `Element <${el.name}> is not defined in schema "${schema.name}" (preserved safely).`,
        suggestion: 'Verify element name or register it in Schema Manager.',
      });
    }

    const reqAttrs = schema.requiredAttributes[el.name] ?? [];
    for (const attr of reqAttrs) {
      const val = getAttr(el, attr);
      if (!val || val.trim() === '') {
        issues.push({
          id: `sch-req-${el.name}-${attr}-${issues.length}`,
          severity: 'error',
          source: 'schema',
          ruleId: 'SCH-REQ-ATTR',
          objectId: options?.objectId,
          objectCode: options?.objectCode,
          message: `Element <${el.name}> is missing required attribute "${attr}".`,
          suggestion: `Add ${attr}="..." to <${el.name}>.`,
        });
      }
    }

    const idVal = getAttr(el, 'id');
    if (idVal) {
      if (!isValidUuid(idVal)) {
        issues.push({
          id: `sch-uuid-${idVal}-${issues.length}`,
          severity: 'warning',
          source: 'schema',
          ruleId: 'SCH-ID-FORMAT',
          objectId: options?.objectId,
          objectCode: options?.objectCode,
          message: `Attribute id="${idVal}" on <${el.name}> is not a standard UUID v4 (legacy ID preserved).`,
        });
      }
      if (seenIds.has(idVal) && !getAttr(el, 'placement-id')) {
        issues.push({
          id: `sch-dup-id-${idVal}-${issues.length}`,
          severity: 'error',
          source: 'schema',
          ruleId: 'SCH-DUP-ID',
          objectId: options?.objectId,
          objectCode: options?.objectCode,
          message: `Duplicate identifier id="${idVal}" detected inside document.`,
          suggestion: 'Assign a unique UUID or use a placement-id for reused content.',
        });
      }
      seenIds.add(idVal);
    }

    const placementId = getAttr(el, 'placement-id');
    if (placementId) {
      if (seenPlacementIds.has(placementId)) {
        issues.push({
          id: `sch-dup-pid-${placementId}-${issues.length}`,
          severity: 'error',
          source: 'schema',
          ruleId: 'SCH-DUP-PLACEMENT',
          objectId: options?.objectId,
          objectCode: options?.objectCode,
          message: `Duplicate placement-id="${placementId}" detected.`,
        });
      }
      seenPlacementIds.add(placementId);
    }

    const codeVal = getAttr(el, 'code');
    if (codeVal && !isValidHumanCode(codeVal)) {
      issues.push({
        id: `sch-code-${codeVal}-${issues.length}`,
        severity: 'warning',
        source: 'schema',
        ruleId: 'SCH-CODE-FORMAT',
        objectId: options?.objectId,
        objectCode: options?.objectCode,
        message: `Human code "${codeVal}" does not match expected pattern ITL-XX-000000.`,
      });
    }

    if (el.name === 'safety') {
      const level = getAttr(el, 'level');
      if (level && !VALID_SAFETY_LEVELS.has(level.toUpperCase())) {
        issues.push({
          id: `sch-safety-lvl-${issues.length}`,
          severity: 'error',
          source: 'safety',
          ruleId: 'SAFE-LEVEL',
          objectId: options?.objectId,
          objectCode: options?.objectCode,
          message: `Invalid safety signal level "${level}". Use DANGER, WARNING, CAUTION, NOTICE, NOTE, or TIP.`,
        });
      }
      const hazard = el.children.find((c) => c.kind === 'element' && c.name === 'hazard');
      const avoidance = el.children.find((c) => c.kind === 'element' && c.name === 'avoidance');
      if (!hazard) {
        issues.push({
          id: `sch-safety-haz-${issues.length}`,
          severity: 'error',
          source: 'safety',
          ruleId: 'SAFE-HAZARD-REQ',
          objectId: options?.objectId,
          objectCode: options?.objectCode,
          message: '<safety> message must contain a <hazard> description.',
        });
      }
      if (!avoidance) {
        issues.push({
          id: `sch-safety-avd-${issues.length}`,
          severity: 'warning',
          source: 'safety',
          ruleId: 'SAFE-AVOID-REQ',
          objectId: options?.objectId,
          objectCode: options?.objectCode,
          message: '<safety> message should specify an <avoidance> instruction.',
        });
      }
    }

    if (el.name === 'ref') {
      const mode = getAttr(el, 'mode');
      if (mode && !VALID_REF_MODES.has(mode)) {
        issues.push({
          id: `sch-ref-mode-${issues.length}`,
          severity: 'error',
          source: 'schema',
          ruleId: 'SCH-REF-MODE',
          objectId: options?.objectId,
          objectCode: options?.objectCode,
          message: `Invalid reference mode "${mode}".`,
        });
      }
    }

    const allowedChildren = schema.allowedChildren[el.name];
    if (allowedChildren) {
      const allowedChildSet = new Set(allowedChildren);
      for (const child of el.children) {
        if (child.kind !== 'element') continue;
        if (!allowedChildSet.has(child.name) && !child.name.includes(':') && allowedSet.has(child.name)) {
          issues.push({
            id: `sch-nest-${el.name}-${child.name}-${issues.length}`,
            severity: 'error',
            source: 'schema',
            ruleId: 'SCH-INVALID-NESTING',
            objectId: options?.objectId,
            objectCode: options?.objectCode,
            message: `<${child.name}> is not permitted directly inside <${el.name}>.`,
            suggestion: `Allowed children for <${el.name}>: ${allowedChildren.join(', ')}.`,
          });
        }
      }
    }
    void depth;
  };

  walkElements(parsed.doc.root, checkElement);
  return issues;
}

export function canInsertChild(parentTag: string, childTag: string, schema: SchemaProfile = ITL_CORE_SCHEMA): boolean {
  const allowed = schema.allowedChildren[parentTag];
  if (!allowed) return true;
  return allowed.includes(childTag);
}
