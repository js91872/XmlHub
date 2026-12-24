// Core shared domain model for ITL XML Studio

export type ContentType =
  | 'book'
  | 'chapter'
  | 'section'
  | 'subsection'
  | 'block'
  | 'group'
  | 'procedure'
  | 'step'
  | 'safety'
  | 'table'
  | 'figure'
  | 'template'
  | 'stylesheet'
  | 'glossary'
  | 'translation'
  | 'release';

export type HumanCodePrefix =
  | 'BK'
  | 'CH'
  | 'SEC'
  | 'SUB'
  | 'BLK'
  | 'GRP'
  | 'PRC'
  | 'STP'
  | 'WRN'
  | 'TBL'
  | 'FIG'
  | 'IMG'
  | 'TPL'
  | 'STY'
  | 'TRM'
  | 'TRN'
  | 'REL';

export type ApprovalStatus =
  | 'draft'
  | 'technical_review'
  | 'language_review'
  | 'approved'
  | 'released'
  | 'superseded'
  | 'archived';

export type ReuseMode =
  | 'linked'
  | 'pinned'
  | 'latest_approved'
  | 'independent_copy'
  | 'template_copy';

export type SafetyLevel = 'DANGER' | 'WARNING' | 'CAUTION' | 'NOTICE' | 'NOTE' | 'TIP';

export type EditorMode = 'visual' | 'tree' | 'xml' | 'preview';

export type NavSection =
  | 'home'
  | 'projects'
  | 'books'
  | 'library'
  | 'illustrations'
  | 'templates'
  | 'terminology'
  | 'translations'
  | 'review'
  | 'publishing'
  | 'stylesheet'
  | 'quality'
  | 'admin'
  | 'settings'
  | 'help';

export type RibbonTab = 'File' | 'Home' | 'Insert' | 'Layout' | 'Library' | 'Review' | 'Publish';

export interface ApplicabilityRule {
  brand?: string[];
  productFamily?: string[];
  tractorModel?: string[];
  engine?: string[];
  transmission?: string[];
  hydraulic?: string[];
  cabOrRops?: string[];
  emissionStage?: string[];
  market?: string[];
  country?: string[];
  serialRange?: string;
  manufacturingPeriod?: string;
  optionalEquipment?: string[];
  oemCustomer?: string[];
  excludeModels?: string[];
}

export interface ContentObject {
  id: string; // Immutable UUID v4
  code: string; // Immutable human-readable code e.g. ITL-CH-000001
  type: ContentType;
  title: string;
  description: string;
  language: string;
  schemaId: string;
  technicalSystem: string;
  tags: string[];
  author: string;
  isSafetyCritical: boolean;
  isFavourite: boolean;
  isDemo: boolean;
  provenanceSourceId: string | null;
  applicability: ApplicabilityRule;
  currentRevisionId: string | null;
  latestApprovedRevisionId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ContentRevision {
  id: string; // UUID v4
  objectId: string;
  revisionNumber: number;
  status: ApprovalStatus;
  xmlPayload: string;
  plainTextIndex: string;
  changeDescription: string;
  author: string;
  approvedBy: string | null;
  approvedAt: string | null;
  previousRevisionId: string | null;
  createdAt: string;
}

export interface BookPlacement {
  placementId: string; // Unique UUID per placement even for reused objects
  bookId: string;
  parentPlacementId: string | null;
  objectId: string;
  reuseMode: ReuseMode;
  pinnedRevisionNumber: number | null;
  sortOrder: number;
  slot: 'front_matter' | 'body' | 'appendix' | 'back_matter';
  titleOverride: string | null;
  applicabilityOverride: ApplicabilityRule | null;
}

export interface BookVariables {
  brandName: string;
  tractorModel: string;
  productSeries: string;
  publicationNumber: string;
  engineDesignation: string;
  transmissionDesignation: string;
  market: string;
  language: string;
  publicationDate: string;
  revision: string;
  copyright: string;
  companyAddress: string;
  distributorInfo: string;
  [key: string]: string;
}

export interface BookRecord {
  id: string; // Same UUID as its ContentObject of type 'book'
  code: string;
  title: string;
  bookKind:
    | 'operators_manual'
    | 'workshop_manual'
    | 'service_manual'
    | 'repair_manual'
    | 'service_bulletin'
    | 'installation'
    | 'training'
    | 'oem'
    | 'specification';
  schemaId: string;
  stylesheetId: string;
  language: string;
  status: ApprovalStatus;
  targetApplicability: ApplicabilityRule;
  variables: BookVariables;
  frontMatter: {
    coverSubtitle: string;
    foreword: string;
    copyrightPage?: string;
    includeToc: boolean;
    includeGlossary: boolean;
    includeIndex: boolean;
    includeRevisionHistory: boolean;
  };
  isDemo: boolean;
  author: string;
  createdAt: string;
  updatedAt: string;
}

export interface CalloutAnnotation {
  id: string;
  number: string;
  label: string;
  xPct: number;
  yPct: number;
  leaderXPct: number;
  leaderYPct: number;
  color: string;
}

export interface AssetObject {
  id: string; // UUID v4
  code: string; // ITL-IMG-000001
  title: string;
  description: string;
  mimeType: string;
  extension: string;
  fileSize: number;
  widthPx: number;
  heightPx: number;
  dpi: number;
  checksumSha256: string;
  dataUrl: string; // Content-addressed payload (SVG or base64 raster)
  annotations: CalloutAnnotation[];
  cropRect?: { x: number; y: number; w: number; h: number } | null;
  rotationDeg: number;
  language: string; // 'neutral' or ISO code
  applicability: ApplicabilityRule;
  status: ApprovalStatus;
  author: string;
  revision: number;
  isDemo: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface StylesheetConfig {
  id: string;
  code: string;
  name: string;
  revision: number;
  category:
    | 'solis_operator'
    | 'sonalika_operator'
    | 'workshop'
    | 'service_bulletin'
    | 'oem'
    | 'training'
    | 'custom';
  pageSize: 'A4' | 'A5' | 'Letter' | 'Custom';
  customWidthMm: number;
  customHeightMm: number;
  orientation: 'portrait' | 'landscape';
  marginsMm: { top: number; bottom: number; left: number; right: number; binding: number };
  columns: 1 | 2;
  facingPages: boolean;
  fontFamily: string;
  bodyFontSizePt: number;
  lineHeight: number;
  paragraphSpacingPt: number;
  headingColor: string;
  accentColor: string;
  primaryColor: string;
  headerText: string;
  footerText: string;
  pageNumberStyle: 'numeric' | 'roman' | 'chapter-page';
  watermarkText: string;
  keepWithNext: boolean;
  avoidSplitTables: boolean;
  repeatTableHeaders: boolean;
  widowOrphanLines: number;
  safetyBorderStyle: 'solid' | 'left-bar' | 'box-header';
  chapterStartPage: 'any' | 'new' | 'odd';
  updatedAt: string;
}

export interface TerminologyEntry {
  id: string;
  code: string; // ITL-TRM-000001
  preferredTerm: string;
  definition: string;
  synonyms: string[];
  prohibitedTerms: string[];
  abbreviation: string;
  category: string;
  source: string;
  standardRef: string;
  language: string;
  translations: Record<string, string>;
  status: ApprovalStatus;
  revision: number;
  updatedAt: string;
}

export interface TranslationRecord {
  id: string;
  sourceObjectId: string;
  sourceRevisionNumber: number;
  targetLanguage: string;
  translatedTitle: string;
  translatedXml: string;
  translationRevision: number;
  status: 'pending' | 'in_progress' | 'review' | 'approved' | 'outdated';
  translator: string;
  reviewer: string;
  updatedAt: string;
}

export interface ReviewComment {
  id: string;
  objectId: string;
  revisionNumber: number;
  author: string;
  role: string;
  text: string;
  resolved: boolean;
  createdAt: string;
}

export interface AuditEvent {
  id: string;
  timestamp: string;
  actor: string;
  role: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
}

export interface PublicationManifestItem {
  placementId: string;
  objectId: string;
  objectCode: string;
  title: string;
  revisionId: string;
  revisionNumber: number;
  reuseMode: ReuseMode;
}

export interface PublicationRelease {
  id: string;
  code: string; // ITL-REL-000001
  bookId: string;
  bookCode: string;
  bookTitle: string;
  format: 'pdf' | 'docx' | 'xml-consolidated' | 'xml-modular' | 'html' | 'batch';
  stylesheetId: string;
  stylesheetRevision: number;
  language: string;
  applicabilityFilter: ApplicabilityRule;
  status: 'success' | 'warning' | 'failed';
  warningCount: number;
  errorCount: number;
  fileSizeBytes: number;
  fileName: string;
  manifest: PublicationManifestItem[];
  assetChecksums: Record<string, string>;
  publishedBy: string;
  publishedAt: string;
  notes: string;
}

export interface SchemaProfile {
  id: string;
  name: string;
  version: string;
  namespace: string;
  isProvisional: boolean;
  description: string;
  allowedElements: string[];
  requiredAttributes: Record<string, string[]>;
  allowedChildren: Record<string, string[]>;
  xsdContent: string;
}

export interface DiagnosticIssue {
  id: string;
  severity: 'error' | 'warning' | 'info';
  source: 'xml' | 'schema' | 'compiler' | 'quality' | 'terminology' | 'safety' | 'applicability' | 'translation';
  ruleId: string;
  objectId?: string;
  objectCode?: string;
  line?: number;
  message: string;
  suggestion?: string;
}

export interface CompiledNode {
  placementId: string;
  objectId: string;
  objectCode: string;
  revisionId: string;
  revisionNumber: number;
  reuseMode: ReuseMode;
  type: ContentType;
  title: string;
  numberLabel: string;
  slot: BookPlacement['slot'];
  xml: string;
  depth: number;
  isSafetyCritical: boolean;
  language: string;
  children: CompiledNode[];
}

export interface CompilationReport {
  totalChapters: number;
  totalSections: number;
  totalBlocks: number;
  totalIllustrations: number;
  totalTables: number;
  reusedComponents: number;
  resolvedReferences: number;
  missingReferences: number;
  missingAssets: number;
  validationErrors: number;
  validationWarnings: number;
  excludedApplicabilityCount: number;
  excludedApplicabilityItems: { objectCode: string; title: string; reason: string }[];
}

export interface CompiledBook {
  book: BookRecord;
  stylesheet: StylesheetConfig;
  language: string;
  applicabilityFilter: ApplicabilityRule;
  nodes: CompiledNode[];
  figures: { number: number; assetId: string; caption: string; objectCode: string; widthPct?: number; align?: string }[];
  tables: { number: number; caption: string; objectCode: string }[];
  toc: { level: number; numberLabel: string; title: string; anchorId: string; estimatedPage: number }[];
  manifest: PublicationManifestItem[];
  assetChecksums: Record<string, string>;
  diagnostics: DiagnosticIssue[];
  report: CompilationReport;
  compiledAt: string;
  totalEstimatedPages: number;
}

export interface WhereUsedEntry {
  bookId: string;
  bookCode: string;
  bookTitle: string;
  bookStatus: ApprovalStatus;
  placementId: string;
  reuseMode: ReuseMode;
  pinnedRevisionNumber: number | null;
  parentObjectId: string | null;
}

export interface WorkspaceStats {
  books: number;
  components: number;
  assets: number;
  draftsInReview: number;
  releases: number;
  terminologyCount: number;
  translationsCount: number;
  outdatedTranslations: number;
}

export interface AppSettings {
  theme: 'light' | 'dark';
  compactNav: boolean;
  leftPanelWidth: number;
  rightPanelWidth: number;
  leftPanelCollapsed: boolean;
  rightPanelCollapsed: boolean;
  defaultAuthor: string;
  defaultRole: 'author' | 'illustrator' | 'technical_reviewer' | 'language_reviewer' | 'translator' | 'approver' | 'publication_manager' | 'admin';
  autoSaveIntervalSec: number;
  defaultLanguage: string;
  enableGrammarChecks: boolean;
  showSplashOnStart: boolean;
  workspaceName: string;
}

export interface WorkspaceSnapshot {
  schemaVersion: number;
  exportedAt: string;
  workspaceName: string;
  sequences: Record<string, number>;
  contentObjects: ContentObject[];
  contentRevisions: ContentRevision[];
  books: BookRecord[];
  placements: BookPlacement[];
  assets: AssetObject[];
  stylesheets: StylesheetConfig[];
  terminology: TerminologyEntry[];
  translations: TranslationRecord[];
  comments: ReviewComment[];
  releases: PublicationRelease[];
  auditEvents: AuditEvent[];
  schemas: SchemaProfile[];
  settings: AppSettings;
}
