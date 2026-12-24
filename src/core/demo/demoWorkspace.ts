import {
  AppSettings,
  AssetObject,
  BookPlacement,
  BookRecord,
  ContentObject,
  ContentRevision,
  StylesheetConfig,
  TerminologyEntry,
  TranslationRecord,
  WorkspaceSnapshot,
} from '@/types/domain';
import { ITL_CORE_SCHEMA, PROVISIONAL_SCHEMA_ID } from '@/core/xml/schema';
import { extractPlainTextFromXml } from '@/core/xml/ast';
import { SequenceAllocator } from '@/core/id/identity';

const NOW = '2026-12-20T09:00:00.000Z';

function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

// Clean vector technical diagrams (synthetic demonstration assets)
const TRACTOR_OVERVIEW_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 340" width="640" height="340">
  <rect width="640" height="340" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
  <text x="16" y="24" font-family="Arial" font-size="11" fill="#64748b">SYNTHETIC DEMO ILLUSTRATION — NOT AN ENGINEERING DRAWING</text>
  <!-- Ground line -->
  <line x1="40" y1="286" x2="600" y2="286" stroke="#334155" stroke-width="2"/>
  <!-- Chassis & Hood -->
  <rect x="160" y="140" width="230" height="72" rx="6" fill="#e2e8f0" stroke="#162844" stroke-width="2.5"/>
  <polygon points="390,148 486,158 492,208 390,212" fill="#2f5182" stroke="#162844" stroke-width="2.5"/>
  <!-- Exhaust stack -->
  <rect x="352" y="88" width="12" height="52" rx="2" fill="#334155"/>
  <!-- Cab / ROPS Frame -->
  <polygon points="175,140 198,64 316,64 334,140" fill="none" stroke="#162844" stroke-width="6"/>
  <polygon points="198,64 316,64 330,136 182,136" fill="#dbeafe" fill-opacity="0.45"/>
  <!-- Rear Wheel -->
  <circle cx="215" cy="222" r="64" fill="#1e293b" stroke="#0f172a" stroke-width="3"/>
  <circle cx="215" cy="222" r="32" fill="#cbd5e1" stroke="#334155" stroke-width="2.5"/>
  <circle cx="215" cy="222" r="9" fill="#162844"/>
  <!-- Front Wheel -->
  <circle cx="456" cy="242" r="44" fill="#1e293b" stroke="#0f172a" stroke-width="3"/>
  <circle cx="456" cy="242" r="22" fill="#cbd5e1" stroke="#334155" stroke-width="2.5"/>
  <circle cx="456" cy="242" r="7" fill="#162844"/>
  <!-- Three-point hitch -->
  <line x1="152" y1="204" x2="104" y2="236" stroke="#162844" stroke-width="5"/>
  <line x1="156" y1="168" x2="118" y2="206" stroke="#475569" stroke-width="4"/>
  <!-- Callouts -->
  <g font-family="Arial" font-size="12" font-weight="bold">
    <line x1="256" y1="64" x2="256" y2="42" stroke="#c62828" stroke-width="1.5"/>
    <circle cx="256" cy="36" r="11" fill="#c62828"/><text x="256" y="40" text-anchor="middle" fill="#fff">1</text>
    <line x1="440" y1="154" x2="478" y2="104" stroke="#c62828" stroke-width="1.5"/>
    <circle cx="486" cy="96" r="11" fill="#c62828"/><text x="486" y="100" text-anchor="middle" fill="#fff">2</text>
    <line x1="112" y1="226" x2="74" y2="180" stroke="#c62828" stroke-width="1.5"/>
    <circle cx="68" cy="172" r="11" fill="#c62828"/><text x="68" y="176" text-anchor="middle" fill="#fff">3</text>
    <line x1="358" y1="88" x2="394" y2="56" stroke="#c62828" stroke-width="1.5"/>
    <circle cx="402" cy="50" r="11" fill="#c62828"/><text x="402" y="54" text-anchor="middle" fill="#fff">4</text>
  </g>
  <text x="16" y="324" font-family="Arial" font-size="11" fill="#334155">1: ROPS / Cab Frame   2: Engine Hood   3: 3-Point Linkage   4: Exhaust Stack</text>
</svg>`;

const HYDRAULIC_CIRCUIT_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 300" width="640" height="300">
  <rect width="640" height="300" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
  <text x="16" y="24" font-family="Arial" font-size="11" fill="#64748b">SYNTHETIC DEMO SCHEMATIC — HYDRAULIC FLOW OVERVIEW</text>
  <!-- Reservoir -->
  <rect x="46" y="180" width="120" height="72" fill="#dbeafe" stroke="#162844" stroke-width="2.5"/>
  <text x="106" y="220" text-anchor="middle" font-family="Arial" font-size="12" font-weight="bold" fill="#162844">RESERVOIR</text>
  <!-- Filter -->
  <rect x="196" y="196" width="58" height="40" fill="#fef3c7" stroke="#b45309" stroke-width="2"/>
  <text x="225" y="220" text-anchor="middle" font-family="Arial" font-size="10" font-weight="bold" fill="#92400e">FILTER</text>
  <!-- Pump -->
  <circle cx="316" cy="216" r="28" fill="#e2e8f0" stroke="#162844" stroke-width="2.5"/>
  <polygon points="316,192 332,218 300,218" fill="#162844"/>
  <text x="316" y="262" text-anchor="middle" font-family="Arial" font-size="11" font-weight="bold" fill="#162844">GEAR PUMP</text>
  <!-- Control Valve -->
  <rect x="396" y="92" width="110" height="70" fill="#e2e8f0" stroke="#162844" stroke-width="2.5"/>
  <text x="451" y="131" text-anchor="middle" font-family="Arial" font-size="11" font-weight="bold" fill="#162844">CONTROL VALVE</text>
  <!-- Cylinder -->
  <rect x="528" y="88" width="76" height="80" fill="#f1f5f9" stroke="#162844" stroke-width="2.5"/>
  <line x1="566" y1="60" x2="566" y2="128" stroke="#162844" stroke-width="5"/>
  <rect x="536" y="128" width="60" height="10" fill="#2f5182"/>
  <text x="566" y="186" text-anchor="middle" font-family="Arial" font-size="10" font-weight="bold" fill="#162844">LIFT CYL.</text>
  <!-- Piping -->
  <polyline points="166,216 196,216" fill="none" stroke="#162844" stroke-width="2.5"/>
  <polyline points="254,216 288,216" fill="none" stroke="#162844" stroke-width="2.5"/>
  <polyline points="344,216 376,216 376,126 396,126" fill="none" stroke="#c62828" stroke-width="2.5"/>
  <polyline points="506,126 528,126" fill="none" stroke="#c62828" stroke-width="2.5"/>
  <polyline points="451,162 451,180 106,180" fill="none" stroke="#1565c0" stroke-width="2" stroke-dasharray="6,4"/>
  <text x="275" y="172" font-family="Arial" font-size="10" fill="#1565c0">RETURN LINE</text>
  <text x="380" y="82" font-family="Arial" font-size="10" fill="#c62828">PRESSURE LINE</text>
</svg>`;

const FILTER_SERVICE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 260" width="640" height="260">
  <rect width="640" height="260" fill="#f8fafc" stroke="#cbd5e1" stroke-width="2"/>
  <text x="16" y="24" font-family="Arial" font-size="11" fill="#64748b">SYNTHETIC DEMO DIAGRAM — ENGINE OIL CHECK &amp; FILTER POINTS</text>
  <rect x="140" y="64" width="320" height="140" rx="10" fill="#e2e8f0" stroke="#162844" stroke-width="2.5"/>
  <text x="300" y="140" text-anchor="middle" font-family="Arial" font-size="15" font-weight="bold" fill="#334155">ENGINE BLOCK (SCHEMATIC)</text>
  <!-- Dipstick -->
  <rect x="180" y="40" width="14" height="58" rx="4" fill="#eab308" stroke="#854d0e" stroke-width="2"/>
  <text x="187" y="226" text-anchor="middle" font-family="Arial" font-size="11" fill="#162844">A: Dipstick</text>
  <line x1="187" y1="98" x2="187" y2="210" stroke="#854d0e" stroke-dasharray="4,3"/>
  <!-- Oil filter -->
  <rect x="366" y="128" width="54" height="72" rx="6" fill="#2f5182" stroke="#162844" stroke-width="2"/>
  <text x="393" y="168" text-anchor="middle" font-family="Arial" font-size="9" font-weight="bold" fill="#fff">FILTER</text>
  <text x="393" y="226" text-anchor="middle" font-family="Arial" font-size="11" fill="#162844">B: Spin-on Filter</text>
  <!-- Drain plug -->
  <rect x="278" y="202" width="44" height="14" rx="2" fill="#475569"/>
  <text x="300" y="242" text-anchor="middle" font-family="Arial" font-size="11" fill="#162844">C: Sump Drain Plug</text>
</svg>`;

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
  compactNav: false,
  leftPanelWidth: 276,
  rightPanelWidth: 288,
  leftPanelCollapsed: false,
  rightPanelCollapsed: false,
  defaultAuthor: 'Jaspal Singh',
  defaultRole: 'author',
  autoSaveIntervalSec: 30,
  defaultLanguage: 'en',
  enableGrammarChecks: true,
  showSplashOnStart: true,
  workspaceName: 'ITL Demonstration Workspace',
};

export const DEFAULT_STYLESHEETS: StylesheetConfig[] = [
  {
    id: 'sty-solis-op',
    code: 'ITL-STY-000001',
    name: 'Solis Operator Manual (A4 Standard)',
    revision: 1,
    category: 'solis_operator',
    pageSize: 'A4',
    customWidthMm: 210,
    customHeightMm: 297,
    orientation: 'portrait',
    marginsMm: { top: 18, bottom: 18, left: 16, right: 16, binding: 4 },
    columns: 1,
    facingPages: true,
    fontFamily: 'Segoe UI',
    bodyFontSizePt: 9.5,
    lineHeight: 1.45,
    paragraphSpacingPt: 6,
    headingColor: '#162844',
    accentColor: '#2f5182',
    primaryColor: '#162844',
    headerText: 'Solis Operator Manual — Demo Template',
    footerText: 'DEMO TEMPLATE — Not Official Brand Artwork',
    pageNumberStyle: 'numeric',
    watermarkText: 'DEMO',
    keepWithNext: true,
    avoidSplitTables: true,
    repeatTableHeaders: true,
    widowOrphanLines: 2,
    safetyBorderStyle: 'box-header',
    chapterStartPage: 'new',
    updatedAt: NOW,
  },
  {
    id: 'sty-sonalika-op',
    code: 'ITL-STY-000002',
    name: 'Sonalika Operator Manual (A4 Standard)',
    revision: 1,
    category: 'sonalika_operator',
    pageSize: 'A4',
    customWidthMm: 210,
    customHeightMm: 297,
    orientation: 'portrait',
    marginsMm: { top: 18, bottom: 18, left: 16, right: 16, binding: 4 },
    columns: 1,
    facingPages: true,
    fontFamily: 'Segoe UI',
    bodyFontSizePt: 9.5,
    lineHeight: 1.45,
    paragraphSpacingPt: 6,
    headingColor: '#0f2947',
    accentColor: '#3d5c80',
    primaryColor: '#0f2947',
    headerText: 'Sonalika Operator Manual — Demo Template',
    footerText: 'DEMO TEMPLATE — Not Official Brand Artwork',
    pageNumberStyle: 'numeric',
    watermarkText: 'DEMO',
    keepWithNext: true,
    avoidSplitTables: true,
    repeatTableHeaders: true,
    widowOrphanLines: 2,
    safetyBorderStyle: 'left-bar',
    chapterStartPage: 'new',
    updatedAt: NOW,
  },
  {
    id: 'sty-workshop',
    code: 'ITL-STY-000003',
    name: 'Workshop / Service Manual (A4 Technical)',
    revision: 1,
    category: 'workshop',
    pageSize: 'A4',
    customWidthMm: 210,
    customHeightMm: 297,
    orientation: 'portrait',
    marginsMm: { top: 16, bottom: 16, left: 14, right: 14, binding: 5 },
    columns: 1,
    facingPages: false,
    fontFamily: 'Segoe UI',
    bodyFontSizePt: 9,
    lineHeight: 1.4,
    paragraphSpacingPt: 5,
    headingColor: '#1f3556',
    accentColor: '#4e749b',
    primaryColor: '#1f3556',
    headerText: 'Workshop Manual — Demo Template',
    footerText: 'DEMO TEMPLATE — Synthetic Engineering Content',
    pageNumberStyle: 'chapter-page',
    watermarkText: 'DEMO',
    keepWithNext: true,
    avoidSplitTables: true,
    repeatTableHeaders: true,
    widowOrphanLines: 2,
    safetyBorderStyle: 'box-header',
    chapterStartPage: 'odd',
    updatedAt: NOW,
  },
  {
    id: 'sty-bulletin',
    code: 'ITL-STY-000004',
    name: 'Technical Service Bulletin (TSB)',
    revision: 1,
    category: 'service_bulletin',
    pageSize: 'A4',
    customWidthMm: 210,
    customHeightMm: 297,
    orientation: 'portrait',
    marginsMm: { top: 14, bottom: 14, left: 15, right: 15, binding: 0 },
    columns: 1,
    facingPages: false,
    fontFamily: 'Segoe UI',
    bodyFontSizePt: 9.5,
    lineHeight: 1.42,
    paragraphSpacingPt: 5,
    headingColor: '#162844',
    accentColor: '#b45309',
    primaryColor: '#162844',
    headerText: 'Technical Service Bulletin — Demo',
    footerText: 'DEMO BULLETIN — Not Approved Service Action',
    pageNumberStyle: 'numeric',
    watermarkText: '',
    keepWithNext: true,
    avoidSplitTables: true,
    repeatTableHeaders: true,
    widowOrphanLines: 2,
    safetyBorderStyle: 'left-bar',
    chapterStartPage: 'any',
    updatedAt: NOW,
  },
];

// Deterministic UUIDs for the demonstration workspace so references & tests are reproducible
const ID = {
  // Assets
  imgTractor: '11111111-1111-4111-8111-000000000001',
  imgHydraulic: '11111111-1111-4111-8111-000000000002',
  imgOilService: '11111111-1111-4111-8111-000000000003',
  // Books
  bkSolis5015: '22222222-2222-4222-8222-000000000001',
  bkSonalika750: '22222222-2222-4222-8222-000000000002',
  bkWorkshop: '22222222-2222-4222-8222-000000000003',
  bkTsb: '22222222-2222-4222-8222-000000000004',
  // Shared reusable chapters & sections
  chSafety: '33333333-3333-4333-8333-000000000001',
  chOverviewSolis: '33333333-3333-4333-8333-000000000002',
  chOverviewSonalika: '33333333-3333-4333-8333-000000000003',
  chMaintenance: '33333333-3333-4333-8333-000000000004',
  chHydraulic: '33333333-3333-4333-8333-000000000005',
  chSpecs: '33333333-3333-4333-8333-000000000006',
  // Reusable blocks / sections
  secRopsSafety: '44444444-4444-4444-8444-000000000001',
  secFuelSafety: '44444444-4444-4444-8444-000000000002',
  blkDailyOil: '44444444-4444-4444-8444-000000000003',
  blkTorqueTable: '44444444-4444-4444-8444-000000000004',
  blkTsbAction: '44444444-4444-4444-8444-000000000005',
  blkSolisSpecOnly: '44444444-4444-4444-8444-000000000006',
  blkSonalikaSpecOnly: '44444444-4444-4444-8444-000000000007',
};

export function createDemoWorkspace(): WorkspaceSnapshot {
  const seq = new SequenceAllocator({
    BK: 4,
    CH: 6,
    SEC: 2,
    BLK: 5,
    IMG: 3,
    STY: 4,
    TRM: 6,
    REL: 1,
  });

  const assets: AssetObject[] = [
    {
      id: ID.imgTractor,
      code: 'ITL-IMG-000001',
      title: 'Tractor General Layout (Synthetic Demo)',
      description: 'Side-profile schematic diagram highlighting ROPS frame, engine hood, 3-point linkage, and exhaust.',
      mimeType: 'image/svg+xml',
      extension: 'svg',
      fileSize: TRACTOR_OVERVIEW_SVG.length,
      widthPx: 640,
      heightPx: 340,
      dpi: 300,
      checksumSha256: 'demo-sha256-tractor-overview-0001',
      dataUrl: svgDataUrl(TRACTOR_OVERVIEW_SVG),
      annotations: [
        { id: 'a1', number: '1', label: 'ROPS / Cab Frame', xPct: 40, yPct: 19, leaderXPct: 40, leaderYPct: 11, color: '#c62828' },
        { id: 'a2', number: '2', label: 'Engine Hood', xPct: 69, yPct: 45, leaderXPct: 76, leaderYPct: 28, color: '#c62828' },
      ],
      rotationDeg: 0,
      language: 'neutral',
      applicability: {},
      status: 'approved',
      author: 'Illustration Team (Demo)',
      revision: 1,
      isDemo: true,
      createdAt: NOW,
      updatedAt: NOW,
    },
    {
      id: ID.imgHydraulic,
      code: 'ITL-IMG-000002',
      title: 'Hydraulic Lift Circuit Schematic (Demo)',
      description: 'Simplified open-center hydraulic flow diagram showing reservoir, filter, gear pump, control valve, and lift cylinder.',
      mimeType: 'image/svg+xml',
      extension: 'svg',
      fileSize: HYDRAULIC_CIRCUIT_SVG.length,
      widthPx: 640,
      heightPx: 300,
      dpi: 300,
      checksumSha256: 'demo-sha256-hydraulic-circuit-0002',
      dataUrl: svgDataUrl(HYDRAULIC_CIRCUIT_SVG),
      annotations: [],
      rotationDeg: 0,
      language: 'neutral',
      applicability: {},
      status: 'approved',
      author: 'Illustration Team (Demo)',
      revision: 1,
      isDemo: true,
      createdAt: NOW,
      updatedAt: NOW,
    },
    {
      id: ID.imgOilService,
      code: 'ITL-IMG-000003',
      title: 'Engine Oil Check & Filter Points (Demo)',
      description: 'Schematic showing dipstick, spin-on oil filter, and sump drain plug.',
      mimeType: 'image/svg+xml',
      extension: 'svg',
      fileSize: FILTER_SERVICE_SVG.length,
      widthPx: 640,
      heightPx: 260,
      dpi: 300,
      checksumSha256: 'demo-sha256-oil-service-0003',
      dataUrl: svgDataUrl(FILTER_SERVICE_SVG),
      annotations: [],
      rotationDeg: 0,
      language: 'neutral',
      applicability: {},
      status: 'approved',
      author: 'Illustration Team (Demo)',
      revision: 1,
      isDemo: true,
      createdAt: NOW,
      updatedAt: NOW,
    },
  ];

  const makeObj = (
    id: string,
    code: string,
    type: ContentObject['type'],
    title: string,
    description: string,
    xmlPayload: string,
    opts?: {
      status?: ContentObject['isSafetyCritical'] extends never ? never : ContentRevision['status'];
      tech?: string;
      tags?: string[];
      safety?: boolean;
      applicability?: ContentObject['applicability'];
    },
  ): { obj: ContentObject; rev: ContentRevision } => {
    const revId = `${id.slice(0, 24)}r1${id.slice(26)}`;
    const safeRevId = revId.replace(/[^0-9a-f-]/gi, 'a');
    const obj: ContentObject = {
      id,
      code,
      type,
      title,
      description,
      language: 'en',
      schemaId: PROVISIONAL_SCHEMA_ID,
      technicalSystem: opts?.tech ?? 'General',
      tags: opts?.tags ?? ['demo'],
      author: 'Jaspal Singh',
      isSafetyCritical: opts?.safety ?? false,
      isFavourite: code === 'ITL-CH-000001' || code === 'ITL-BLK-000001',
      isDemo: true,
      provenanceSourceId: null,
      applicability: opts?.applicability ?? {},
      currentRevisionId: safeRevId,
      latestApprovedRevisionId:
        (opts?.status ?? 'approved') === 'approved' || opts?.status === 'released' ? safeRevId : null,
      createdAt: NOW,
      updatedAt: NOW,
    };
    const rev: ContentRevision = {
      id: safeRevId,
      objectId: id,
      revisionNumber: 1,
      status: opts?.status ?? 'approved',
      xmlPayload,
      plainTextIndex: extractPlainTextFromXml(xmlPayload),
      changeDescription: 'Initial demonstration baseline (r1).',
      author: 'Jaspal Singh',
      approvedBy: (opts?.status ?? 'approved') === 'approved' ? 'Technical Reviewer (Demo)' : null,
      approvedAt: (opts?.status ?? 'approved') === 'approved' ? NOW : null,
      previousRevisionId: null,
      createdAt: NOW,
    };
    return { obj, rev };
  };

  const pairs = [
    makeObj(
      ID.chSafety,
      'ITL-CH-000001',
      'chapter',
      'General Safety Guidelines',
      'Shared safety chapter reused across operator and workshop manuals.',
      `<chapter id="${ID.chSafety}" code="ITL-CH-000001"><title>General Safety Guidelines</title><para id="55555555-5555-4555-8555-000000000001">Read all safety instructions carefully before operating or servicing the {{tractorModel}} tractor. Observe all DANGER, WARNING, CAUTION, and NOTICE messages throughout this publication.</para><safety id="55555555-5555-4555-8555-000000000002" code="ITL-WRN-000001" level="WARNING"><hazard>Operating a tractor without understanding controls and safety decals can lead to roll-over or entanglement.</hazard><consequence>Serious injury or death may occur.</consequence><avoidance>Read the complete operator manual and verify all guards are in place before starting the engine.</avoidance></safety></chapter>`,
      { tech: 'Safety', tags: ['safety', 'common', 'iso-review'], safety: true, status: 'approved' },
    ),
    makeObj(
      ID.secRopsSafety,
      'ITL-SEC-000001',
      'section',
      'ROPS and Seat Belt Safety',
      'Roll-Over Protective Structure guidelines for open-station and cab variants.',
      `<section id="${ID.secRopsSafety}" code="ITL-SEC-000001"><title>ROPS and Seat Belt Safety</title><safety id="55555555-5555-4555-8555-000000000003" code="ITL-WRN-000002" level="DANGER"><hazard>Operating on steep slopes with a folded ROPS frame creates an imminent roll-over crush hazard.</hazard><consequence>Death or severe crushing injury.</consequence><avoidance>Keep the ROPS locked upright and wear the fastened seat belt during all field and road operations.</avoidance></safety><para id="55555555-5555-4555-8555-000000000004">Never weld, drill, or modify the Roll-Over Protective Structure (ROPS). Replace damaged mounting bolts only with manufacturer-specified fasteners.</para></section>`,
      { tech: 'Safety', tags: ['rops', 'safety', 'reusable'], safety: true, status: 'approved' },
    ),
    makeObj(
      ID.secFuelSafety,
      'ITL-SEC-000002',
      'section',
      'Fuel Handling Precautions',
      'Safe diesel refueling and static discharge precautions.',
      `<section id="${ID.secFuelSafety}" code="ITL-SEC-000002"><title>Fuel Handling Precautions</title><safety id="55555555-5555-4555-8555-000000000005" code="ITL-WRN-000003" level="CAUTION"><hazard>Diesel fuel is combustible and hot exhaust components can ignite spilled fuel.</hazard><consequence>Fire hazard or minor burns.</consequence><avoidance>Stop the engine, allow exhaust surfaces to cool, and wipe away spills before restarting.</avoidance></safety><list type="bullet"><item>Always refuel in a well-ventilated area away from open flames.</item><item>Keep the fuel nozzle in contact with the tank neck to prevent static sparks.</item><item>Do not overfill the fuel tank; allow expansion room.</item></list></section>`,
      { tech: 'Fuel System', tags: ['fuel', 'safety'], safety: true, status: 'approved' },
    ),
    makeObj(
      ID.chOverviewSolis,
      'ITL-CH-000002',
      'chapter',
      'Tractor Introduction & Controls',
      'General layout and operator station overview for Solis 5015 E.',
      `<chapter id="${ID.chOverviewSolis}" code="ITL-CH-000002"><title>Tractor Introduction &amp; Controls</title><para id="55555555-5555-4555-8555-000000000006">Welcome to the operator manual for the {{brandName}} {{tractorModel}} ({{productSeries}}). This synthetic demonstration chapter illustrates visual layout editing and figure references.</para><figure id="55555555-5555-4555-8555-000000000007" code="ITL-FIG-000001" asset-id="${ID.imgTractor}" align="center" width-pct="85"><caption>General Tractor Layout — Synthetic Demonstration</caption><alt>Side profile diagram showing ROPS frame, engine hood, 3-point linkage, and exhaust stack.</alt></figure><list type="ordered"><item>Verify wheel lug nut torque before initial operation.</item><item>Adjust operator seat so all pedals can be depressed fully.</item><item>Confirm parking brake engagement prior to engine start.</item></list></chapter>`,
      { tech: 'Controls', tags: ['solis', 'controls', 'intro'], applicability: { brand: ['Solis'], tractorModel: ['Solis 5015 E', 'Solis 9015 CRDi'] } },
    ),
    makeObj(
      ID.chOverviewSonalika,
      'ITL-CH-000003',
      'chapter',
      'Tractor Overview & Instrument Cluster',
      'General layout for Sonalika DI 750 III.',
      `<chapter id="${ID.chOverviewSonalika}" code="ITL-CH-000003"><title>Tractor Overview &amp; Instrument Cluster</title><para id="55555555-5555-4555-8555-000000000008">This manual covers safe operation and routine servicing for the {{brandName}} {{tractorModel}}. Use the shared General Safety Guidelines chapter for common hazards.</para><figure id="55555555-5555-4555-8555-000000000009" code="ITL-FIG-000002" asset-id="${ID.imgTractor}" align="center" width-pct="85"><caption>Sonalika DI 750 III General Profile (Demo)</caption><alt>Schematic tractor overview diagram.</alt></figure></chapter>`,
      { tech: 'Controls', tags: ['sonalika', 'overview'], applicability: { brand: ['Sonalika'], tractorModel: ['Sonalika DI 750 III'] } },
    ),
    makeObj(
      ID.chMaintenance,
      'ITL-CH-000004',
      'chapter',
      'Periodic Maintenance & Lubrication',
      'Common maintenance schedule chapter shared across manuals.',
      `<chapter id="${ID.chMaintenance}" code="ITL-CH-000004"><title>Periodic Maintenance &amp; Lubrication</title><para id="55555555-5555-4555-8555-000000000010">Consistent preventive maintenance extends component service life. All intervals shown below are synthetic demonstration values and must be verified against engineering specifications.</para><table id="55555555-5555-4555-8555-000000000011" code="ITL-TBL-000001" repeat-header="true" template="maintenance"><caption>Sample Periodic Maintenance Schedule (Demo)</caption><thead><row><cell>Interval</cell><cell>System</cell><cell>Service Action</cell></row></thead><tbody><row><cell>Daily / 10 h</cell><cell>Engine</cell><cell>Check engine oil level and coolant reservoir</cell></row><row><cell>50 h</cell><cell>Chassis</cell><cell>Grease front axle pivot and steering joints</cell></row><row><cell>250 h</cell><cell>Fuel System</cell><cell>Replace primary fuel filter element (verify part)</cell></row><row><cell>500 h</cell><cell>Hydraulics</cell><cell>Inspect hydraulic oil level and suction strainer</cell></row></tbody></table></chapter>`,
      { tech: 'Maintenance', tags: ['maintenance', 'common', 'schedule'], status: 'approved' },
    ),
    makeObj(
      ID.blkDailyOil,
      'ITL-BLK-000001',
      'block',
      'Daily Engine Oil Level Check',
      'Reusable daily inspection block used in 3 different publications.',
      `<block id="${ID.blkDailyOil}" code="ITL-BLK-000001" kind="procedure"><title>Daily Engine Oil Level Check</title><figure id="55555555-5555-4555-8555-000000000012" code="ITL-FIG-000003" asset-id="${ID.imgOilService}" align="center" width-pct="80"><caption>Engine Oil Check and Filter Locations (Demo)</caption><alt>Schematic showing dipstick A, spin-on filter B, and drain plug C.</alt></figure><procedure id="55555555-5555-4555-8555-000000000013" code="ITL-PRC-000001" kind="inspection"><title>Check Engine Oil Level</title><prereq>Park tractor on a level surface. Stop the engine and wait 10 minutes.</prereq><step id="55555555-5555-4555-8555-000000000014"><action>Pull out the engine oil dipstick (A) and wipe it clean with a lint-free cloth.</action><result>Dipstick blade is clean and free of oil film.</result></step><step id="55555555-5555-4555-8555-000000000015"><action>Reinsert the dipstick fully, wait two seconds, and withdraw it to read the level.</action><result>Oil level lies between the MIN and MAX marks.</result></step><step id="55555555-5555-4555-8555-000000000016"><action>If below the MIN mark, top up with approved engine oil grade in small increments.</action></step></procedure></block>`,
      { tech: 'Engine', tags: ['engine', 'oil', 'daily', 'reusable'], status: 'approved' },
    ),
    makeObj(
      ID.chHydraulic,
      'ITL-CH-000005',
      'chapter',
      'Hydraulic Lift System Servicing',
      'Workshop schematic and troubleshooting for hydraulic lift circuit.',
      `<chapter id="${ID.chHydraulic}" code="ITL-CH-000005"><title>Hydraulic Lift System Servicing</title><para id="55555555-5555-4555-8555-000000000017">The open-center hydraulic system supplies pressurized fluid from the gear pump through the control valve to the lift cylinder.</para><figure id="55555555-5555-4555-8555-000000000018" code="ITL-FIG-000004" asset-id="${ID.imgHydraulic}" align="center" width-pct="90"><caption>Hydraulic Lift Circuit Flow Schematic (Demo)</caption><alt>Open-center hydraulic circuit diagram.</alt></figure><safety id="55555555-5555-4555-8555-000000000019" code="ITL-WRN-000004" level="DANGER"><hazard>Pressurized hydraulic fluid escaping from pinhole leaks can penetrate skin.</hazard><consequence>Severe tissue injury requiring immediate medical attention.</consequence><avoidance>Relieve system pressure before disconnecting lines and use cardboard, never bare hands, to check for leaks.</avoidance></safety><table id="55555555-5555-4555-8555-000000000020" code="ITL-TBL-000002" repeat-header="true" template="troubleshooting"><caption>Hydraulic Troubleshooting Matrix (Demo)</caption><thead><row><cell>Symptom</cell><cell>Probable Cause</cell><cell>Remedy</cell></row></thead><tbody><row><cell>Slow lift speed</cell><cell>Clogged suction filter</cell><cell>Clean or replace filter element</cell></row><row><cell>Lift drops under load</cell><cell>Internal cylinder seal wear</cell><cell>Inspect and replace piston seals</cell></row></tbody></table></chapter>`,
      { tech: 'Hydraulics', tags: ['hydraulics', 'workshop', 'safety'], safety: true, status: 'approved' },
    ),
    makeObj(
      ID.blkTorqueTable,
      'ITL-BLK-000002',
      'block',
      'Standard Fastener Torque Chart',
      'Reusable torque placeholder table (marked VERIFY for demo safety).',
      `<block id="${ID.blkTorqueTable}" code="ITL-BLK-000002" kind="specification"><title>Standard Fastener Torque Chart (Demo)</title><safety id="55555555-5555-4555-8555-000000000021" code="ITL-WRN-000005" level="NOTICE"><hazard>Values in this sample chart are placeholders only.</hazard><avoidance>VERIFY all torque values against approved engineering drawings prior to servicing.</avoidance></safety><table id="55555555-5555-4555-8555-000000000022" code="ITL-TBL-000003" repeat-header="true" template="torque"><caption>Sample Fastener Torque Values (Nm)</caption><thead><row><cell>Joint / Fastener</cell><cell>Thread</cell><cell>Torque (Nm)</cell><cell>Status</cell></row></thead><tbody><row><cell>Rear wheel disc bolt</cell><cell>M16</cell><cell>VERIFY</cell><cell>Demo placeholder</cell></row><row><cell>Front axle pivot pin clamp</cell><cell>M12</cell><cell>VERIFY</cell><cell>Demo placeholder</cell></row><row><cell>Sump drain plug</cell><cell>M18</cell><cell>VERIFY</cell><cell>Demo placeholder</cell></row></tbody></table></block>`,
      { tech: 'Fasteners', tags: ['torque', 'table', 'demo'], status: 'draft' },
    ),
    makeObj(
      ID.chSpecs,
      'ITL-CH-000006',
      'chapter',
      'Technical Specifications',
      'Master specification chapter hosting model-specific conditional blocks.',
      `<chapter id="${ID.chSpecs}" code="ITL-CH-000006"><title>Technical Specifications</title><para id="55555555-5555-4555-8555-000000000023">Model-specific specification blocks are filtered automatically by product applicability during compilation.</para></chapter>`,
      { tech: 'Specifications', tags: ['specs', 'conditional'], status: 'approved' },
    ),
    makeObj(
      ID.blkSolisSpecOnly,
      'ITL-BLK-000003',
      'block',
      'Solis 5015 E Variant Summary (Demo)',
      'Conditional block included only for Solis 5015 E.',
      `<block id="${ID.blkSolisSpecOnly}" code="ITL-BLK-000003" kind="specification"><title>Solis 5015 E Variant Summary (Demo)</title><table id="55555555-5555-4555-8555-000000000024" code="ITL-TBL-000004" repeat-header="true"><caption>Sample Solis 5015 E Data (Non-Approved Demo)</caption><thead><row><cell>Parameter</cell><cell>Sample Value</cell></row></thead><tbody><row><cell>Model</cell><cell>Solis 5015 E</cell></row><row><cell>Engine Family</cell><cell>3-Cyl Demo Tier</cell></row><row><cell>Transmission</cell><cell>10F + 5R Synchro (Sample)</cell></row></tbody></table></block>`,
      { tech: 'Specifications', tags: ['solis', 'variant'], applicability: { brand: ['Solis'], tractorModel: ['Solis 5015 E'] } },
    ),
    makeObj(
      ID.blkSonalikaSpecOnly,
      'ITL-BLK-000004',
      'block',
      'Sonalika DI 750 III Variant Summary (Demo)',
      'Conditional block included only for Sonalika DI 750 III.',
      `<block id="${ID.blkSonalikaSpecOnly}" code="ITL-BLK-000004" kind="specification"><title>Sonalika DI 750 III Variant Summary (Demo)</title><table id="55555555-5555-4555-8555-000000000025" code="ITL-TBL-000005" repeat-header="true"><caption>Sample Sonalika DI 750 III Data (Non-Approved Demo)</caption><thead><row><cell>Parameter</cell><cell>Sample Value</cell></row></thead><tbody><row><cell>Model</cell><cell>Sonalika DI 750 III</cell></row><row><cell>Engine Family</cell><cell>4-Cyl Demo Tier</cell></row><row><cell>Transmission</cell><cell>8F + 2R Constant Mesh (Sample)</cell></row></tbody></table></block>`,
      { tech: 'Specifications', tags: ['sonalika', 'variant'], applicability: { brand: ['Sonalika'], tractorModel: ['Sonalika DI 750 III'] } },
    ),
    makeObj(
      ID.blkTsbAction,
      'ITL-BLK-000005',
      'block',
      'TSB Inspection & Corrective Action',
      'Sample Technical Service Bulletin procedure block.',
      `<block id="${ID.blkTsbAction}" code="ITL-BLK-000005" kind="procedure"><title>Inspection &amp; Corrective Action (Demo TSB)</title><para id="55555555-5555-4555-8555-000000000026">This synthetic Technical Service Bulletin demonstrates how shared safety and daily inspection blocks are reused alongside bulletin-specific instructions.</para><procedure id="55555555-5555-4555-8555-000000000027" code="ITL-PRC-000002" kind="inspection"><title>Connector Retention Check</title><step id="55555555-5555-4555-8555-000000000028"><action>Disconnect the battery negative terminal before inspecting harness connectors.</action></step><step id="55555555-5555-4555-8555-000000000029"><action>Verify the secondary locking tab is seated firmly until an audible click is heard.</action><result>Connector cannot be pulled free by hand.</result></step></procedure></block>`,
      { tech: 'Electrical', tags: ['tsb', 'bulletin'], status: 'technical_review' },
    ),
  ];

  // Add revision 2 (approved) for ITL-CH-000001 to demonstrate revision protection (Test 4)!
  const safetyRev2Xml = `<chapter id="${ID.chSafety}" code="ITL-CH-000001"><title>General Safety Guidelines</title><para id="55555555-5555-4555-8555-000000000001">Read all safety instructions carefully before operating or servicing the {{tractorModel}} tractor. Revision 2 adds explicit hearing-protection guidance for enclosed-cab and open-station operation.</para><safety id="55555555-5555-4555-8555-000000000002" code="ITL-WRN-000001" level="WARNING"><hazard>Operating a tractor without understanding controls, hearing protection, and safety decals can lead to injury.</hazard><consequence>Serious injury or death may occur.</consequence><avoidance>Read the complete operator manual, wear required PPE, and verify all guards are in place before starting the engine.</avoidance></safety></chapter>`;
  const safetyRev2: ContentRevision = {
    id: '33333333-3333-4333-8333-0000000000r2'.replace('r', 'a'),
    objectId: ID.chSafety,
    revisionNumber: 2,
    status: 'approved',
    xmlPayload: safetyRev2Xml,
    plainTextIndex: extractPlainTextFromXml(safetyRev2Xml),
    changeDescription: 'Added PPE / hearing-protection note (demo revision 2).',
    author: 'Jaspal Singh',
    approvedBy: 'Safety Approver (Demo)',
    approvedAt: '2026-12-22T12:00:00.000Z',
    previousRevisionId: pairs[0].rev.id,
    createdAt: '2026-12-22T10:00:00.000Z',
  };
  // Update pointer so Book A (pinned to r1) stays on r1 while Book B (latest_approved) gets r2!
  pairs[0].obj.currentRevisionId = safetyRev2.id;
  pairs[0].obj.latestApprovedRevisionId = safetyRev2.id;

  const contentObjects: ContentObject[] = pairs.map((p) => p.obj);
  const contentRevisions: ContentRevision[] = [...pairs.map((p) => p.rev), safetyRev2];

  // Book ContentObject entries
  const books: BookRecord[] = [
    {
      id: ID.bkSolis5015,
      code: 'ITL-BK-000001',
      title: "Solis 5015 E Operator's Manual",
      bookKind: 'operators_manual',
      schemaId: PROVISIONAL_SCHEMA_ID,
      stylesheetId: 'sty-solis-op',
      language: 'en',
      status: 'released',
      targetApplicability: { brand: ['Solis'], tractorModel: ['Solis 5015 E'], market: ['Global'] },
      variables: {
        brandName: 'Solis',
        tractorModel: 'Solis 5015 E',
        productSeries: 'Series E (Demo)',
        publicationNumber: 'PUB-SOL-5015-DEMO-01',
        engineDesignation: '3-Cyl DI (Demo)',
        transmissionDesignation: '10F+5R Synchro (Demo)',
        market: 'Export / Global',
        language: 'English',
        publicationDate: '2026-12',
        revision: '1.0',
        copyright: '© ITL — Demonstration Data',
        companyAddress: 'Hoshiarpur, Punjab, India (Demo)',
        distributorInfo: 'Authorized Local Dealer',
      },
      frontMatter: {
        coverSubtitle: "Operator's Manual — Demonstration Edition",
        foreword: 'Synthetic demonstration foreword for ITL XML Studio.',
        includeToc: true,
        includeGlossary: true,
        includeIndex: false,
        includeRevisionHistory: true,
      },
      isDemo: true,
      author: 'Jaspal Singh',
      createdAt: NOW,
      updatedAt: NOW,
    },
    {
      id: ID.bkSonalika750,
      code: 'ITL-BK-000002',
      title: "Sonalika DI 750 III Operator's Manual",
      bookKind: 'operators_manual',
      schemaId: PROVISIONAL_SCHEMA_ID,
      stylesheetId: 'sty-sonalika-op',
      language: 'en',
      status: 'draft',
      targetApplicability: { brand: ['Sonalika'], tractorModel: ['Sonalika DI 750 III'], market: ['India'] },
      variables: {
        brandName: 'Sonalika',
        tractorModel: 'Sonalika DI 750 III',
        productSeries: 'DI Series (Demo)',
        publicationNumber: 'PUB-SON-750-DEMO-01',
        engineDesignation: '4-Cyl DI (Demo)',
        transmissionDesignation: '8F+2R CM (Demo)',
        market: 'Domestic / Demo',
        language: 'English',
        publicationDate: '2026-12',
        revision: '0.9',
        copyright: '© ITL — Demonstration Data',
        companyAddress: 'Hoshiarpur, Punjab, India (Demo)',
        distributorInfo: 'Authorized Local Dealer',
      },
      frontMatter: {
        coverSubtitle: "Operator's Manual — Draft Demo",
        foreword: 'Demonstrates reusing Safety & Maintenance chapters from the central library.',
        includeToc: true,
        includeGlossary: false,
        includeIndex: false,
        includeRevisionHistory: true,
      },
      isDemo: true,
      author: 'Jaspal Singh',
      createdAt: NOW,
      updatedAt: NOW,
    },
    {
      id: ID.bkWorkshop,
      code: 'ITL-BK-000003',
      title: 'Solis 9015 CRDi Workshop Manual',
      bookKind: 'workshop_manual',
      schemaId: PROVISIONAL_SCHEMA_ID,
      stylesheetId: 'sty-workshop',
      language: 'en',
      status: 'technical_review',
      targetApplicability: { brand: ['Solis'], tractorModel: ['Solis 9015 CRDi'], market: ['EU / Export'] },
      variables: {
        brandName: 'Solis',
        tractorModel: 'Solis 9015 CRDi',
        productSeries: 'CRDi Series (Demo)',
        publicationNumber: 'WSM-SOL-9015-DEMO-01',
        engineDesignation: '4-Cyl CRDi (Demo)',
        transmissionDesignation: '12F+12R Shuttle (Demo)',
        market: 'EU / Export',
        language: 'English',
        publicationDate: '2026-12',
        revision: '0.5',
        copyright: '© ITL — Demonstration Data',
        companyAddress: 'Hoshiarpur, Punjab, India (Demo)',
        distributorInfo: 'Service Center Network',
      },
      frontMatter: {
        coverSubtitle: 'Workshop & Repair Manual — Demo',
        foreword: 'Synthetic workshop manual demonstrating hydraulic schematics and torque tables.',
        includeToc: true,
        includeGlossary: false,
        includeIndex: false,
        includeRevisionHistory: true,
      },
      isDemo: true,
      author: 'Jaspal Singh',
      createdAt: NOW,
      updatedAt: NOW,
    },
    {
      id: ID.bkTsb,
      code: 'ITL-BK-000004',
      title: 'TSB-2026-004 Harness Connector Check (Demo)',
      bookKind: 'service_bulletin',
      schemaId: PROVISIONAL_SCHEMA_ID,
      stylesheetId: 'sty-bulletin',
      language: 'en',
      status: 'draft',
      targetApplicability: { brand: ['Solis'], tractorModel: ['Solis 5015 E', 'Solis 9015 CRDi'] },
      variables: {
        brandName: 'Solis',
        tractorModel: 'Solis 5015 E / 9015 CRDi',
        productSeries: 'Multiple (Demo)',
        publicationNumber: 'TSB-2026-004-DEMO',
        engineDesignation: 'All affected units',
        transmissionDesignation: 'N/A',
        market: 'Export',
        language: 'English',
        publicationDate: '2026-12',
        revision: '0.1',
        copyright: '© ITL — Demonstration Data',
        companyAddress: 'Hoshiarpur, Punjab, India (Demo)',
        distributorInfo: 'Dealer Service Bulletin',
      },
      frontMatter: {
        coverSubtitle: 'Technical Service Bulletin — Synthetic Sample',
        foreword: 'Issued for demonstration of TSB layout and block reuse.',
        includeToc: false,
        includeGlossary: false,
        includeIndex: false,
        includeRevisionHistory: false,
      },
      isDemo: true,
      author: 'Jaspal Singh',
      createdAt: NOW,
      updatedAt: NOW,
    },
  ];

  // Placements demonstrating real cross-book reuse + revision pinning!
  const placements: BookPlacement[] = [
    // Book 1: Solis 5015 E (released, pinned to r1 of General Safety Guidelines!)
    { placementId: '66666666-6666-4666-8666-000000000001', bookId: ID.bkSolis5015, parentPlacementId: null, objectId: ID.chSafety, reuseMode: 'pinned', pinnedRevisionNumber: 1, sortOrder: 1, slot: 'body', titleOverride: null, applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000002', bookId: ID.bkSolis5015, parentPlacementId: '66666666-6666-4666-8666-000000000001', objectId: ID.secRopsSafety, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 1, slot: 'body', titleOverride: null, applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000003', bookId: ID.bkSolis5015, parentPlacementId: '66666666-6666-4666-8666-000000000001', objectId: ID.secFuelSafety, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 2, slot: 'body', titleOverride: null, applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000004', bookId: ID.bkSolis5015, parentPlacementId: null, objectId: ID.chOverviewSolis, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 2, slot: 'body', titleOverride: null, applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000005', bookId: ID.bkSolis5015, parentPlacementId: null, objectId: ID.chMaintenance, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 3, slot: 'body', titleOverride: null, applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000006', bookId: ID.bkSolis5015, parentPlacementId: '66666666-6666-4666-8666-000000000005', objectId: ID.blkDailyOil, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 1, slot: 'body', titleOverride: null, applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000007', bookId: ID.bkSolis5015, parentPlacementId: null, objectId: ID.chSpecs, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 4, slot: 'body', titleOverride: null, applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000008', bookId: ID.bkSolis5015, parentPlacementId: '66666666-6666-4666-8666-000000000007', objectId: ID.blkSolisSpecOnly, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 1, slot: 'body', titleOverride: null, applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000009', bookId: ID.bkSolis5015, parentPlacementId: '66666666-6666-4666-8666-000000000007', objectId: ID.blkSonalikaSpecOnly, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 2, slot: 'body', titleOverride: null, applicabilityOverride: null },

    // Book 2: Sonalika DI 750 III (uses latest_approved -> gets r2 of Safety Guidelines!)
    { placementId: '66666666-6666-4666-8666-000000000010', bookId: ID.bkSonalika750, parentPlacementId: null, objectId: ID.chSafety, reuseMode: 'latest_approved', pinnedRevisionNumber: null, sortOrder: 1, slot: 'body', titleOverride: null, applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000011', bookId: ID.bkSonalika750, parentPlacementId: '66666666-6666-4666-8666-000000000010', objectId: ID.secRopsSafety, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 1, slot: 'body', titleOverride: null, applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000012', bookId: ID.bkSonalika750, parentPlacementId: null, objectId: ID.chOverviewSonalika, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 2, slot: 'body', titleOverride: null, applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000013', bookId: ID.bkSonalika750, parentPlacementId: null, objectId: ID.chMaintenance, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 3, slot: 'body', titleOverride: null, applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000014', bookId: ID.bkSonalika750, parentPlacementId: '66666666-6666-4666-8666-000000000013', objectId: ID.blkDailyOil, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 1, slot: 'body', titleOverride: null, applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000015', bookId: ID.bkSonalika750, parentPlacementId: null, objectId: ID.chSpecs, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 4, slot: 'body', titleOverride: null, applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000016', bookId: ID.bkSonalika750, parentPlacementId: '66666666-6666-4666-8666-000000000015', objectId: ID.blkSonalikaSpecOnly, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 1, slot: 'body', titleOverride: null, applicabilityOverride: null },

    // Book 3: Workshop Manual (reuses Safety + Daily Oil + Hydraulic + Torque Table!)
    { placementId: '66666666-6666-4666-8666-000000000017', bookId: ID.bkWorkshop, parentPlacementId: null, objectId: ID.chSafety, reuseMode: 'latest_approved', pinnedRevisionNumber: null, sortOrder: 1, slot: 'body', titleOverride: null, applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000018', bookId: ID.bkWorkshop, parentPlacementId: null, objectId: ID.chHydraulic, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 2, slot: 'body', titleOverride: null, applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000019', bookId: ID.bkWorkshop, parentPlacementId: '66666666-6666-4666-8666-000000000018', objectId: ID.blkDailyOil, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 1, slot: 'body', titleOverride: 'Reference: Oil Check Procedure', applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000020', bookId: ID.bkWorkshop, parentPlacementId: null, objectId: ID.blkTorqueTable, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 1, slot: 'appendix', titleOverride: null, applicabilityOverride: null },

    // Book 4: TSB
    { placementId: '66666666-6666-4666-8666-000000000021', bookId: ID.bkTsb, parentPlacementId: null, objectId: ID.secRopsSafety, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 1, slot: 'body', titleOverride: null, applicabilityOverride: null },
    { placementId: '66666666-6666-4666-8666-000000000022', bookId: ID.bkTsb, parentPlacementId: null, objectId: ID.blkTsbAction, reuseMode: 'linked', pinnedRevisionNumber: null, sortOrder: 2, slot: 'body', titleOverride: null, applicabilityOverride: null },
  ];

  const terminology: TerminologyEntry[] = [
    {
      id: 'trm-1',
      code: 'ITL-TRM-000001',
      preferredTerm: 'Roll-Over Protective Structure',
      definition: 'Company-approved term for cab/frame structure designed to protect the operator during a roll-over event. (Demo entry — verify authorized standard.)',
      synonyms: ['ROPS frame'],
      prohibitedTerms: ['rollbar', 'roll bar', 'safety hoop'],
      abbreviation: 'ROPS',
      category: 'Safety',
      source: 'Internal Glossary (Demo)',
      standardRef: 'Verify authorized ISO standard',
      language: 'en',
      translations: { de: 'Überrollschutzaufbau (ROPS)', hi: 'रोल-ओवर सुरक्षात्मक संरचना (ROPS)' },
      status: 'approved',
      revision: 1,
      updatedAt: NOW,
    },
    {
      id: 'trm-2',
      code: 'ITL-TRM-000002',
      preferredTerm: 'Power Take-Off',
      definition: 'Spline shaft transmitting engine power to implements. (Demo entry)',
      synonyms: ['PTO shaft'],
      prohibitedTerms: ['power output stick', 'rear drive peg'],
      abbreviation: 'PTO',
      category: 'Transmission',
      source: 'Internal Glossary (Demo)',
      standardRef: 'Verify authorized ISO standard',
      language: 'en',
      translations: { de: 'Zapfwelle (PTO)', hi: 'पावर टेक-ऑफ (PTO)' },
      status: 'approved',
      revision: 1,
      updatedAt: NOW,
    },
    {
      id: 'trm-3',
      code: 'ITL-TRM-000003',
      preferredTerm: 'parking brake',
      definition: 'Brake system used to hold a stationary tractor. (Demo entry)',
      synonyms: [],
      prohibitedTerms: ['handbreak', 'emergency stick'],
      abbreviation: '',
      category: 'Braking',
      source: 'Internal Glossary (Demo)',
      standardRef: 'Internal Style Guide',
      language: 'en',
      translations: { de: 'Feststellbremse', hi: 'पार्किंग ब्रेक' },
      status: 'approved',
      revision: 1,
      updatedAt: NOW,
    },
    {
      id: 'trm-4',
      code: 'ITL-TRM-000004',
      preferredTerm: 'tighten',
      definition: 'Apply specified torque to a threaded fastener.',
      synonyms: ['torque'],
      prohibitedTerms: ['crank down', 'cinch up'],
      abbreviation: '',
      category: 'Workshop Verbs',
      source: 'ITL 5-C Controlled Language (Demo)',
      standardRef: '5-C Style',
      language: 'en',
      translations: { de: 'anziehen', hi: 'कसें' },
      status: 'approved',
      revision: 1,
      updatedAt: NOW,
    },
  ];

  const translations: TranslationRecord[] = [
    {
      id: 'trn-1',
      sourceObjectId: ID.chSafety,
      sourceRevisionNumber: 1, // Outdated because chSafety is now r2!
      targetLanguage: 'de',
      translatedTitle: 'Allgemeine Sicherheitshinweise',
      translatedXml: `<chapter id="${ID.chSafety}" code="ITL-CH-000001" lang="de"><title>Allgemeine Sicherheitshinweise</title><para id="55555555-5555-4555-8555-000000000001">Lesen Sie alle Sicherheitshinweise sorgfältig durch, bevor Sie den Traktor bedienen oder warten.</para></chapter>`,
      translationRevision: 1,
      status: 'outdated',
      translator: 'Language Team DE (Demo)',
      reviewer: 'DE Reviewer (Demo)',
      updatedAt: '2026-12-20T14:00:00.000Z',
    },
    {
      id: 'trn-2',
      sourceObjectId: ID.secFuelSafety,
      sourceRevisionNumber: 1,
      targetLanguage: 'hi',
      translatedTitle: 'ईंधन प्रबंधन सावधानियां',
      translatedXml: `<section id="${ID.secFuelSafety}" code="ITL-SEC-000002" lang="hi"><title>ईंधन प्रबंधन सावधानियां</title><para id="55555555-5555-4555-8555-000000000005">इंजन बंद करने और ठंडा होने के बाद ही ईंधन भरें।</para></section>`,
      translationRevision: 1,
      status: 'approved',
      translator: 'Language Team HI (Demo)',
      reviewer: 'HI Reviewer (Demo)',
      updatedAt: NOW,
    },
  ];

  return {
    schemaVersion: 1,
    exportedAt: NOW,
    workspaceName: DEFAULT_SETTINGS.workspaceName,
    sequences: seq.snapshot(),
    contentObjects,
    contentRevisions,
    books,
    placements,
    assets,
    stylesheets: DEFAULT_STYLESHEETS,
    terminology,
    translations,
    comments: [
      {
        id: 'cmt-1',
        objectId: ID.blkTorqueTable,
        revisionNumber: 1,
        author: 'Technical Reviewer (Demo)',
        role: 'technical_reviewer',
        text: 'Confirm final torque values with Design Engineering before moving from Draft to Approved.',
        resolved: false,
        createdAt: NOW,
      },
    ],
    releases: [
      {
        id: '77777777-7777-4777-8777-000000000001',
        code: 'ITL-REL-000001',
        bookId: ID.bkSolis5015,
        bookCode: 'ITL-BK-000001',
        bookTitle: "Solis 5015 E Operator's Manual",
        format: 'pdf',
        stylesheetId: 'sty-solis-op',
        stylesheetRevision: 1,
        language: 'en',
        applicabilityFilter: { brand: ['Solis'], tractorModel: ['Solis 5015 E'] },
        status: 'success',
        warningCount: 0,
        errorCount: 0,
        fileSizeBytes: 184320,
        fileName: 'itl-bk-000001-en.pdf',
        manifest: [
          {
            placementId: '66666666-6666-4666-8666-000000000001',
            objectId: ID.chSafety,
            objectCode: 'ITL-CH-000001',
            title: 'General Safety Guidelines',
            revisionId: pairs[0].rev.id,
            revisionNumber: 1,
            reuseMode: 'pinned',
          },
        ],
        assetChecksums: { [ID.imgTractor]: 'demo-sha256-tractor-overview-0001' },
        publishedBy: 'Jaspal Singh',
        publishedAt: NOW,
        notes: 'Initial baseline release pinned to ITL-CH-000001 r1 (demonstration record).',
      },
    ],
    auditEvents: [
      {
        id: 'aud-1',
        timestamp: NOW,
        actor: 'System',
        role: 'admin',
        action: 'WORKSPACE_SEEDED',
        entityType: 'workspace',
        entityId: 'demo',
        details: 'Initialized synthetic ITL Demonstration Workspace (not approved engineering data).',
      },
      {
        id: 'aud-2',
        timestamp: '2026-12-22T12:00:00.000Z',
        actor: 'Safety Approver (Demo)',
        role: 'approver',
        action: 'REVISION_APPROVED',
        entityType: 'content',
        entityId: 'ITL-CH-000001',
        details: 'Approved r2 of General Safety Guidelines; Book A (pinned r1) unaffected; DE translation marked outdated.',
      },
    ],
    schemas: [ITL_CORE_SCHEMA],
    settings: DEFAULT_SETTINGS,
  };
}
