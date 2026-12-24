import { generateUuid } from '@/core/id/identity';
import { escapeXml, escapeXmlAttr } from '@/core/security/security';
import { SafetyLevel } from '@/types/domain';

export interface BlockTemplateDef {
  id: string;
  label: string;
  category: 'Basic' | 'Procedures' | 'Safety' | 'Tables' | 'Media' | 'Reference';
  description: string;
  elementTag: string;
  buildXml: (code: string, assetId?: string) => string;
}

export const BLOCK_TEMPLATES: BlockTemplateDef[] = [
  {
    id: 'para',
    label: 'Paragraph',
    category: 'Basic',
    description: 'Standard structured prose paragraph.',
    elementTag: 'para',
    buildXml: () => `<para id="${generateUuid()}">Enter technical description text here.</para>`,
  },
  {
    id: 'intro',
    label: 'Introduction Block',
    category: 'Basic',
    description: 'Semantic introduction with title and summary.',
    elementTag: 'block',
    buildXml: (code) =>
      `<block id="${generateUuid()}" code="${code}" kind="introduction"><title>Introduction</title><para id="${generateUuid()}">Summarize scope, intended audience, and applicability.</para></block>`,
  },
  {
    id: 'spec',
    label: 'Technical Specification',
    category: 'Basic',
    description: 'Key specification block with sample parameter table.',
    elementTag: 'block',
    buildXml: (code) =>
      `<block id="${generateUuid()}" code="${code}" kind="specification"><title>Technical Specification</title><para id="${generateUuid()}">Enter model-approved specification data below.</para></block>`,
  },
  {
    id: 'prereq',
    label: 'Prerequisite & Tools',
    category: 'Procedures',
    description: 'Required tools, materials, and safety prerequisites.',
    elementTag: 'block',
    buildXml: (code) =>
      `<block id="${generateUuid()}" code="${code}" kind="prerequisites"><title>Prerequisites &amp; Required Tools</title><list type="bullet"><item>Park tractor on level ground and engage parking brake.</item><item>Torque wrench (calibrated)</item><item>Protective gloves and safety eyewear</item></list></block>`,
  },
  {
    id: 'procedure',
    label: 'Numbered Procedure',
    category: 'Procedures',
    description: 'Step-by-step procedural instruction with expected result.',
    elementTag: 'procedure',
    buildXml: (code) =>
      `<procedure id="${generateUuid()}" code="${code}" kind="maintenance"><title>Procedure Title</title><prereq>Ensure engine is stopped and cooled before starting.</prereq><step id="${generateUuid()}"><action>Loosen the drain plug carefully and collect fluid in a suitable container.</action><result>Fluid drains completely into the container.</result></step><step id="${generateUuid()}"><action>Inspect the sealing washer and replace if worn.</action><result>Plug seals without leakage.</result></step></procedure>`,
  },
  {
    id: 'removal',
    label: 'Removal / Installation',
    category: 'Procedures',
    description: 'Structured workshop removal & installation steps.',
    elementTag: 'procedure',
    buildXml: (code) =>
      `<procedure id="${generateUuid()}" code="${code}" kind="removal"><title>Component Removal</title><prereq>Disconnect negative battery terminal before servicing electrical assemblies.</prereq><step id="${generateUuid()}"><action>Support the assembly securely before removing mounting fasteners.</action></step><step id="${generateUuid()}"><action>Remove mounting bolts evenly and lift assembly clear.</action></step></procedure>`,
  },
  {
    id: 'safety-danger',
    label: 'DANGER Message',
    category: 'Safety',
    description: 'Imminent hazard leading to death or serious injury.',
    elementTag: 'safety',
    buildXml: (code) =>
      buildSafetyXml(code, 'DANGER', 'Describe the imminent hazard.', 'Could result in death or serious injury.', 'State mandatory avoidance action.'),
  },
  {
    id: 'safety-warning',
    label: 'WARNING Message',
    category: 'Safety',
    description: 'Potential hazard leading to serious injury or death.',
    elementTag: 'safety',
    buildXml: (code) =>
      buildSafetyXml(code, 'WARNING', 'Describe the potential hazard.', 'May result in serious injury.', 'State clear avoidance action.'),
  },
  {
    id: 'safety-caution',
    label: 'CAUTION Message',
    category: 'Safety',
    description: 'Potential hazard leading to minor injury or equipment damage.',
    elementTag: 'safety',
    buildXml: (code) =>
      buildSafetyXml(code, 'CAUTION', 'Describe the hazard or misuse.', 'May cause minor injury or component damage.', 'State required precaution.'),
  },
  {
    id: 'safety-notice',
    label: 'NOTICE',
    category: 'Safety',
    description: 'Property damage or operational notice.',
    elementTag: 'safety',
    buildXml: (code) =>
      buildSafetyXml(code, 'NOTICE', 'Describe the equipment risk.', 'Component damage may occur.', 'Follow specified operating limit.'),
  },
  {
    id: 'safety-note',
    label: 'NOTE / TIP',
    category: 'Safety',
    description: 'Helpful supplemental engineering note.',
    elementTag: 'safety',
    buildXml: (code) =>
      buildSafetyXml(code, 'NOTE', 'Supplemental technical note.', '', 'Confirm exact value in model specification chart.'),
  },
  {
    id: 'table-spec',
    label: 'Torque Specification Table',
    category: 'Tables',
    description: 'Structured fastener torque values table (sample placeholder).',
    elementTag: 'table',
    buildXml: (code) =>
      `<table id="${generateUuid()}" code="${code}" repeat-header="true" template="torque"><caption>Sample Fastener Torque Values (Demo)</caption><thead><row><cell>Fastener</cell><cell>Size</cell><cell>Torque (Nm)</cell><cell>Notes</cell></row></thead><tbody><row><cell>Wheel hub bolt</cell><cell>M16</cell><cell>VERIFY</cell><cell>Confirm engineering spec</cell></row><row><cell>Oil pan plug</cell><cell>M18</cell><cell>VERIFY</cell><cell>New crush washer</cell></row></tbody></table>`,
  },
  {
    id: 'table-maint',
    label: 'Service Interval Table',
    category: 'Tables',
    description: 'Periodic maintenance schedule table.',
    elementTag: 'table',
    buildXml: (code) =>
      `<table id="${generateUuid()}" code="${code}" repeat-header="true" template="maintenance"><caption>Periodic Maintenance Schedule (Demo)</caption><thead><row><cell>Interval (Hours)</cell><cell>System</cell><cell>Action</cell></row></thead><tbody><row><cell>Daily / 10 h</cell><cell>Engine</cell><cell>Check oil level and coolant</cell></row><row><cell>250 h</cell><cell>Filters</cell><cell>Replace primary fuel filter</cell></row></tbody></table>`,
  },
  {
    id: 'table-trouble',
    label: 'Troubleshooting Table',
    category: 'Tables',
    description: 'Symptom, probable cause and remedy table.',
    elementTag: 'table',
    buildXml: (code) =>
      `<table id="${generateUuid()}" code="${code}" repeat-header="true" template="troubleshooting"><caption>Troubleshooting Guide (Demo)</caption><thead><row><cell>Symptom</cell><cell>Probable Cause</cell><cell>Remedy</cell></row></thead><tbody><row><cell>Hard starting</cell><cell>Low battery voltage</cell><cell>Check battery state of charge and terminals</cell></row></tbody></table>`,
  },
  {
    id: 'figure',
    label: 'Figure with Caption',
    category: 'Media',
    description: 'Illustration reference with caption and alt text.',
    elementTag: 'figure',
    buildXml: (code, assetId) =>
      `<figure id="${generateUuid()}" code="${code}" asset-id="${escapeXmlAttr(assetId ?? generateUuid())}" align="center" width-pct="80"><caption>Illustration Caption</caption><alt>Technical illustration description for accessibility.</alt></figure>`,
  },
  {
    id: 'group-2col',
    label: 'Two-Column Group',
    category: 'Basic',
    description: 'Grouped content container arranged in two columns.',
    elementTag: 'group',
    buildXml: (code) =>
      `<group id="${generateUuid()}" code="${code}" layout="two-column"><title>Grouped Information</title><para id="${generateUuid()}">Left column content.</para><para id="${generateUuid()}">Right column content.</para></group>`,
  },
  {
    id: 'bullet-list',
    label: 'Bullet List',
    category: 'Basic',
    description: 'Unordered list of technical items.',
    elementTag: 'list',
    buildXml: () =>
      `<list type="bullet"><item>First item</item><item>Second item</item></list>`,
  },
];

export function buildSafetyXml(
  code: string,
  level: SafetyLevel,
  hazard: string,
  consequence: string,
  avoidance: string,
): string {
  return `<safety id="${generateUuid()}" code="${code}" level="${level}"><hazard>${escapeXml(
    hazard,
  )}</hazard>${consequence ? `<consequence>${escapeXml(consequence)}</consequence>` : ''}<avoidance>${escapeXml(
    avoidance,
  )}</avoidance></safety>`;
}

export function buildSectionXml(id: string, code: string, title: string, bodyXml?: string): string {
  return `<section id="${id}" code="${code}"><title>${escapeXml(title)}</title>${
    bodyXml ?? `<para id="${generateUuid()}">Enter content for ${escapeXml(title)} here.</para>`
  }</section>`;
}

export function buildChapterXml(id: string, code: string, title: string, childrenXml?: string): string {
  return `<chapter id="${id}" code="${code}"><title>${escapeXml(title)}</title>${childrenXml ?? ''}</chapter>`;
}
