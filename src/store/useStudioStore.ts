import { create } from 'zustand';
import {
  ApplicabilityRule,
  ApprovalStatus,
  AppSettings,
  AssetObject,
  AuditEvent,
  BookPlacement,
  BookRecord,
  ContentObject,
  ContentRevision,
  ContentType,
  EditorMode,
  NavSection,
  PublicationRelease,
  ReuseMode,
  ReviewComment,
  RibbonTab,
  SchemaProfile,
  StylesheetConfig,
  TerminologyEntry,
  TranslationRecord,
  WorkspaceSnapshot,
} from '@/types/domain';
import { createDemoWorkspace, DEFAULT_SETTINGS } from '@/core/demo/demoWorkspace';
import { createRepositoryAdapter } from '@/core/services/repository';
import { generatePlacementId, generateUuid, SequenceAllocator } from '@/core/id/identity';
import { extractPlainTextFromXml } from '@/core/xml/ast';
import { PROVISIONAL_SCHEMA_ID } from '@/core/xml/schema';
import { checkDeletionImpact, wouldCreateCycle } from '@/core/services/ccmsService';

const repo = createRepositoryAdapter();

interface ToastMessage {
  id: string;
  kind: 'success' | 'info' | 'warning' | 'error';
  text: string;
}

interface StudioState {
  initialized: boolean;
  showSplash: boolean;
  activeNav: NavSection;
  activeRibbonTab: RibbonTab;
  editorMode: EditorMode;
  activeBookId: string | null;
  openBookIds: string[];
  activeObjectId: string | null;
  activePlacementId: string | null;
  commandPaletteOpen: boolean;
  zoomPct: number;
  fullScreenAuthor: boolean;
  globalSearchQuery: string;
  saveStatus: 'saved' | 'dirty' | 'saving';
  lastSavedAt: string | null;
  toasts: ToastMessage[];
  ignoredQualityRules: string[];
  repositoryMode: 'local-browser' | 'tauri-sqlite';

  // Undo / Redo history for active XML editing
  xmlUndoStack: { objectId: string; xml: string }[];
  xmlRedoStack: { objectId: string; xml: string }[];

  // Repository data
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

  // Actions
  init: () => Promise<void>;
  dismissSplash: () => void;
  setActiveNav: (nav: NavSection) => void;
  setActiveRibbonTab: (tab: RibbonTab) => void;
  setEditorMode: (mode: EditorMode) => void;
  openBook: (bookId: string) => void;
  closeBookTab: (bookId: string) => void;
  selectObject: (objectId: string | null, placementId?: string | null) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  setZoomPct: (zoom: number) => void;
  toggleFullScreenAuthor: () => void;
  setGlobalSearchQuery: (q: string) => void;
  updateSettings: (partial: Partial<AppSettings>) => void;
  pushToast: (kind: ToastMessage['kind'], text: string) => void;
  dismissToast: (id: string) => void;
  ignoreQualityRule: (ruleId: string) => void;
  persist: () => Promise<void>;
  loadSnapshot: (snapshot: WorkspaceSnapshot) => Promise<void>;
  resetDemoWorkspace: () => Promise<void>;

  // Content & CCMS CRUD
  createContentObject: (params: {
    type: ContentType;
    title: string;
    description?: string;
    xmlPayload: string;
    technicalSystem?: string;
    tags?: string[];
    isSafetyCritical?: boolean;
    applicability?: ApplicabilityRule;
    language?: string;
  }) => ContentObject;
  updateObjectXml: (objectId: string, xmlPayload: string, changeNote?: string) => { createdNewRevision: boolean; revisionNumber: number };
  undoXml: () => void;
  redoXml: () => void;
  updateObjectMetadata: (objectId: string, partial: Partial<ContentObject>) => void;
  toggleFavourite: (objectId: string) => void;
  transitionRevisionStatus: (objectId: string, revisionNumber: number, nextStatus: ApprovalStatus, note?: string) => void;
  deleteContentObject: (objectId: string) => { ok: boolean; reason: string };

  // Books & Placements
  createBook: (params: {
    title: string;
    bookKind: BookRecord['bookKind'];
    brandName: string;
    tractorModel: string;
    market: string;
    language: string;
    stylesheetId?: string;
    cloneFromBookId?: string;
    includeDefaultChapters?: boolean;
  }) => BookRecord;
  updateBook: (bookId: string, partial: Partial<BookRecord>) => void;
  placeComponentInBook: (params: {
    bookId: string;
    objectId: string;
    parentPlacementId?: string | null;
    slot?: BookPlacement['slot'];
    reuseMode: ReuseMode;
    pinnedRevisionNumber?: number | null;
    titleOverride?: string | null;
  }) => { ok: boolean; reason?: string; placement?: BookPlacement };
  removePlacement: (placementId: string) => void;
  reorderPlacements: (bookId: string, orderedRootPlacementIds: string[]) => void;
  updatePlacement: (placementId: string, partial: Partial<BookPlacement>) => void;

  // Assets
  addAsset: (asset: Omit<AssetObject, 'id' | 'code' | 'createdAt' | 'updatedAt' | 'revision' | 'isDemo'>) => AssetObject;
  updateAsset: (assetId: string, partial: Partial<AssetObject>) => void;

  // Stylesheets
  updateStylesheet: (stylesheetId: string, partial: Partial<StylesheetConfig>) => void;
  duplicateStylesheet: (stylesheetId: string, newName: string) => StylesheetConfig | null;

  // Terminology, Translations, Comments, Schemas, Releases
  addTerminologyEntry: (entry: Omit<TerminologyEntry, 'id' | 'code' | 'revision' | 'updatedAt'>) => TerminologyEntry;
  deleteTerminologyEntry: (id: string) => void;
  upsertTranslation: (record: Omit<TranslationRecord, 'id' | 'updatedAt'>) => TranslationRecord;
  addComment: (objectId: string, revisionNumber: number, text: string) => void;
  toggleCommentResolved: (commentId: string) => void;
  addSchemaProfile: (profile: SchemaProfile) => void;
  recordPublicationRelease: (release: Omit<PublicationRelease, 'id' | 'code' | 'publishedAt'>) => PublicationRelease;
  exportSnapshot: () => WorkspaceSnapshot;
  logAudit: (action: string, entityType: string, entityId: string, details: string) => void;
}

const seed = createDemoWorkspace();

export const useStudioStore = create<StudioState>((set, get) => {
  const buildSnapshot = (state: StudioState): WorkspaceSnapshot => ({
    schemaVersion: 1,
    exportedAt: new Date().toISOString(),
    workspaceName: state.settings.workspaceName,
    sequences: state.sequences,
    contentObjects: state.contentObjects,
    contentRevisions: state.contentRevisions,
    books: state.books,
    placements: state.placements,
    assets: state.assets,
    stylesheets: state.stylesheets,
    terminology: state.terminology,
    translations: state.translations,
    comments: state.comments,
    releases: state.releases,
    auditEvents: state.auditEvents,
    schemas: state.schemas,
    settings: state.settings,
  });

  let persistTimer: ReturnType<typeof setTimeout> | null = null;
  const schedulePersist = () => {
    set({ saveStatus: 'dirty' });
    if (persistTimer) clearTimeout(persistTimer);
    persistTimer = setTimeout(() => {
      void get().persist();
    }, 350);
  };

  return {
    initialized: false,
    showSplash: true,
    activeNav: 'home',
    activeRibbonTab: 'Home',
    editorMode: 'visual',
    activeBookId: seed.books[0]?.id ?? null,
    openBookIds: seed.books[0] ? [seed.books[0].id] : [],
    activeObjectId: seed.contentObjects[0]?.id ?? null,
    activePlacementId: seed.placements[0]?.placementId ?? null,
    commandPaletteOpen: false,
    zoomPct: 100,
    fullScreenAuthor: false,
    globalSearchQuery: '',
    saveStatus: 'saved',
    lastSavedAt: seed.exportedAt,
    toasts: [],
    ignoredQualityRules: [],
    repositoryMode: repo.mode,
    xmlUndoStack: [],
    xmlRedoStack: [],

    sequences: seed.sequences,
    contentObjects: seed.contentObjects,
    contentRevisions: seed.contentRevisions,
    books: seed.books,
    placements: seed.placements,
    assets: seed.assets,
    stylesheets: seed.stylesheets,
    terminology: seed.terminology,
    translations: seed.translations,
    comments: seed.comments,
    releases: seed.releases,
    auditEvents: seed.auditEvents,
    schemas: seed.schemas,
    settings: DEFAULT_SETTINGS,

    init: async () => {
      const snap = await repo.loadWorkspace();
      const isDark = snap.settings?.theme === 'dark';
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', isDark);
      }
      set({
        ...snap,
        initialized: true,
        showSplash: snap.settings?.showSplashOnStart ?? true,
        activeBookId: snap.books[0]?.id ?? null,
        openBookIds: snap.books[0] ? [snap.books[0].id] : [],
        activeObjectId: snap.contentObjects[0]?.id ?? null,
        activePlacementId: snap.placements[0]?.placementId ?? null,
        saveStatus: 'saved',
        lastSavedAt: snap.exportedAt,
      });
    },

    dismissSplash: () => set({ showSplash: false }),
    setActiveNav: (nav) => set({ activeNav: nav }),
    setActiveRibbonTab: (tab) => set({ activeRibbonTab: tab }),
    setEditorMode: (mode) => set({ editorMode: mode }),

    openBook: (bookId) => {
      const state = get();
      const firstPlacement = state.placements
        .filter((p) => p.bookId === bookId && !p.parentPlacementId)
        .sort((a, b) => a.sortOrder - b.sortOrder)[0];
      set({
        activeBookId: bookId,
        openBookIds: state.openBookIds.includes(bookId)
          ? state.openBookIds
          : [...state.openBookIds, bookId],
        activeNav: 'books',
        activePlacementId: firstPlacement?.placementId ?? null,
        activeObjectId: firstPlacement?.objectId ?? state.activeObjectId,
      });
    },

    closeBookTab: (bookId) => {
      const state = get();
      const remaining = state.openBookIds.filter((id) => id !== bookId);
      set({
        openBookIds: remaining,
        activeBookId: state.activeBookId === bookId ? (remaining[0] ?? null) : state.activeBookId,
      });
    },

    selectObject: (objectId, placementId = null) => set({ activeObjectId: objectId, activePlacementId: placementId }),
    setCommandPaletteOpen: (open) => set({ commandPaletteOpen: open }),
    setZoomPct: (zoom) => set({ zoomPct: Math.max(50, Math.min(200, zoom)) }),
    toggleFullScreenAuthor: () => set((s) => ({ fullScreenAuthor: !s.fullScreenAuthor })),
    setGlobalSearchQuery: (q) => set({ globalSearchQuery: q }),

    updateSettings: (partial) => {
      const next = { ...get().settings, ...partial };
      if (typeof document !== 'undefined' && partial.theme !== undefined) {
        document.documentElement.classList.toggle('dark', partial.theme === 'dark');
      }
      set({ settings: next });
      schedulePersist();
    },

    pushToast: (kind, text) => {
      const id = generateUuid();
      set((s) => ({ toasts: [...s.toasts.slice(-4), { id, kind, text }] }));
      setTimeout(() => get().dismissToast(id), 4500);
    },

    dismissToast: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
    ignoreQualityRule: (ruleId) =>
      set((s) => ({
        ignoredQualityRules: s.ignoredQualityRules.includes(ruleId)
          ? s.ignoredQualityRules
          : [...s.ignoredQualityRules, ruleId],
      })),

    persist: async () => {
      set({ saveStatus: 'saving' });
      const snap = buildSnapshot(get());
      await repo.saveWorkspace(snap);
      await repo.clearRecoveryDraft();
      set({ saveStatus: 'saved', lastSavedAt: new Date().toISOString() });
    },

    loadSnapshot: async (snapshot) => {
      if (typeof document !== 'undefined') {
        document.documentElement.classList.toggle('dark', snapshot.settings?.theme === 'dark');
      }
      set({
        ...snapshot,
        activeBookId: snapshot.books[0]?.id ?? null,
        openBookIds: snapshot.books[0] ? [snapshot.books[0].id] : [],
        activeObjectId: snapshot.contentObjects[0]?.id ?? null,
        activePlacementId: snapshot.placements[0]?.placementId ?? null,
        xmlUndoStack: [],
        xmlRedoStack: [],
      });
      await repo.saveWorkspace(snapshot);
      get().pushToast('success', `Workspace "${snapshot.workspaceName}" loaded.`);
    },

    resetDemoWorkspace: async () => {
      const demo = await repo.resetToDemo();
      await get().loadSnapshot(demo);
      get().pushToast('info', 'Demonstration workspace restored.');
    },

    logAudit: (action, entityType, entityId, details) => {
      const s = get();
      const evt: AuditEvent = {
        id: generateUuid(),
        timestamp: new Date().toISOString(),
        actor: s.settings.defaultAuthor,
        role: s.settings.defaultRole,
        action,
        entityType,
        entityId,
        details,
      };
      set({ auditEvents: [evt, ...s.auditEvents].slice(0, 500) });
    },

    createContentObject: (params) => {
      const s = get();
      const alloc = new SequenceAllocator(s.sequences);
      const id = generateUuid();
      const code = alloc.nextForType(params.type);
      const revId = generateUuid();
      const now = new Date().toISOString();

      const finalXml = params.xmlPayload.replace(/__ID__/g, id).replace(/__CODE__/g, code);
      const obj: ContentObject = {
        id,
        code,
        type: params.type,
        title: params.title,
        description: params.description ?? '',
        language: params.language ?? s.settings.defaultLanguage,
        schemaId: PROVISIONAL_SCHEMA_ID,
        technicalSystem: params.technicalSystem ?? 'General',
        tags: params.tags ?? [],
        author: s.settings.defaultAuthor,
        isSafetyCritical: params.isSafetyCritical ?? params.type === 'safety',
        isFavourite: false,
        isDemo: false,
        provenanceSourceId: null,
        applicability: params.applicability ?? {},
        currentRevisionId: revId,
        latestApprovedRevisionId: null,
        createdAt: now,
        updatedAt: now,
      };
      const rev: ContentRevision = {
        id: revId,
        objectId: id,
        revisionNumber: 1,
        status: 'draft',
        xmlPayload: finalXml,
        plainTextIndex: extractPlainTextFromXml(finalXml),
        changeDescription: 'Initial draft created.',
        author: s.settings.defaultAuthor,
        approvedBy: null,
        approvedAt: null,
        previousRevisionId: null,
        createdAt: now,
      };
      set({
        sequences: alloc.snapshot(),
        contentObjects: [obj, ...s.contentObjects],
        contentRevisions: [rev, ...s.contentRevisions],
      });
      get().logAudit('COMPONENT_CREATED', 'content', code, `Created ${params.type} "${params.title}".`);
      schedulePersist();
      return obj;
    },

    updateObjectXml: (objectId, xmlPayload, changeNote) => {
      const s = get();
      const obj = s.contentObjects.find((o) => o.id === objectId);
      if (!obj) return { createdNewRevision: false, revisionNumber: 0 };

      const objRevs = s.contentRevisions
        .filter((r) => r.objectId === objectId)
        .sort((a, b) => b.revisionNumber - a.revisionNumber);
      const latest = objRevs[0];
      if (!latest) return { createdNewRevision: false, revisionNumber: 0 };

      if (latest.xmlPayload === xmlPayload) {
        return { createdNewRevision: false, revisionNumber: latest.revisionNumber };
      }

      // Push previous XML to undo stack
      const undo = [...s.xmlUndoStack.slice(-29), { objectId, xml: latest.xmlPayload }];
      const now = new Date().toISOString();
      const plainText = extractPlainTextFromXml(xmlPayload);
      void repo.saveRecoveryDraft(objectId, xmlPayload);

      // Never modify an approved or released revision in place!
      if (latest.status === 'approved' || latest.status === 'released' || latest.status === 'superseded') {
        const nextNum = latest.revisionNumber + 1;
        const newRevId = generateUuid();
        const newRev: ContentRevision = {
          id: newRevId,
          objectId,
          revisionNumber: nextNum,
          status: 'draft',
          xmlPayload,
          plainTextIndex: plainText,
          changeDescription: changeNote ?? `New draft branched from approved r${latest.revisionNumber}.`,
          author: s.settings.defaultAuthor,
          approvedBy: null,
          approvedAt: null,
          previousRevisionId: latest.id,
          createdAt: now,
        };
        // Mark translations as outdated when source content changes
        const updatedTranslations = s.translations.map((tr) =>
          tr.sourceObjectId === objectId && tr.sourceRevisionNumber < nextNum
            ? { ...tr, status: 'outdated' as const }
            : tr,
        );
        set({
          contentRevisions: [newRev, ...s.contentRevisions],
          contentObjects: s.contentObjects.map((o) =>
            o.id === objectId ? { ...o, currentRevisionId: newRevId, updatedAt: now } : o,
          ),
          translations: updatedTranslations,
          xmlUndoStack: undo,
          xmlRedoStack: [],
        });
        get().logAudit('REVISION_BRANCHED', 'content', obj.code, `Created draft r${nextNum} (approved r${latest.revisionNumber} preserved).`);
        schedulePersist();
        return { createdNewRevision: true, revisionNumber: nextNum };
      }

      // Update draft revision in place
      const updatedTranslations = s.translations.map((tr) =>
        tr.sourceObjectId === objectId ? { ...tr, status: 'outdated' as const } : tr,
      );
      set({
        contentRevisions: s.contentRevisions.map((r) =>
          r.id === latest.id
            ? {
                ...r,
                xmlPayload,
                plainTextIndex: plainText,
                changeDescription: changeNote ?? r.changeDescription,
              }
            : r,
        ),
        contentObjects: s.contentObjects.map((o) => (o.id === objectId ? { ...o, updatedAt: now } : o)),
        translations: updatedTranslations,
        xmlUndoStack: undo,
        xmlRedoStack: [],
      });
      schedulePersist();
      return { createdNewRevision: false, revisionNumber: latest.revisionNumber };
    },

    undoXml: () => {
      const s = get();
      if (s.xmlUndoStack.length === 0) return;
      const last = s.xmlUndoStack[s.xmlUndoStack.length - 1];
      const objRevs = s.contentRevisions
        .filter((r) => r.objectId === last.objectId)
        .sort((a, b) => b.revisionNumber - a.revisionNumber);
      const current = objRevs[0];
      if (!current) return;
      set({
        xmlUndoStack: s.xmlUndoStack.slice(0, -1),
        xmlRedoStack: [...s.xmlRedoStack, { objectId: last.objectId, xml: current.xmlPayload }],
        contentRevisions: s.contentRevisions.map((r) =>
          r.id === current.id ? { ...r, xmlPayload: last.xml, plainTextIndex: extractPlainTextFromXml(last.xml) } : r,
        ),
      });
      schedulePersist();
    },

    redoXml: () => {
      const s = get();
      if (s.xmlRedoStack.length === 0) return;
      const next = s.xmlRedoStack[s.xmlRedoStack.length - 1];
      const objRevs = s.contentRevisions
        .filter((r) => r.objectId === next.objectId)
        .sort((a, b) => b.revisionNumber - a.revisionNumber);
      const current = objRevs[0];
      if (!current) return;
      set({
        xmlRedoStack: s.xmlRedoStack.slice(0, -1),
        xmlUndoStack: [...s.xmlUndoStack, { objectId: next.objectId, xml: current.xmlPayload }],
        contentRevisions: s.contentRevisions.map((r) =>
          r.id === current.id ? { ...r, xmlPayload: next.xml, plainTextIndex: extractPlainTextFromXml(next.xml) } : r,
        ),
      });
      schedulePersist();
    },

    updateObjectMetadata: (objectId, partial) => {
      const now = new Date().toISOString();
      set((s) => ({
        contentObjects: s.contentObjects.map((o) =>
          // Protect immutable id & code
          o.id === objectId ? { ...o, ...partial, id: o.id, code: o.code, updatedAt: now } : o,
        ),
      }));
      schedulePersist();
    },

    toggleFavourite: (objectId) => {
      set((s) => ({
        contentObjects: s.contentObjects.map((o) =>
          o.id === objectId ? { ...o, isFavourite: !o.isFavourite } : o,
        ),
      }));
      schedulePersist();
    },

    transitionRevisionStatus: (objectId, revisionNumber, nextStatus, note) => {
      const s = get();
      const targetRev = s.contentRevisions.find(
        (r) => r.objectId === objectId && r.revisionNumber === revisionNumber,
      );
      const obj = s.contentObjects.find((o) => o.id === objectId);
      if (!targetRev || !obj) return;
      const now = new Date().toISOString();
      const isApproval = nextStatus === 'approved' || nextStatus === 'released';

      set({
        contentRevisions: s.contentRevisions.map((r) => {
          if (r.id === targetRev.id) {
            return {
              ...r,
              status: nextStatus,
              approvedBy: isApproval ? s.settings.defaultAuthor : r.approvedBy,
              approvedAt: isApproval ? now : r.approvedAt,
              changeDescription: note ?? r.changeDescription,
            };
          }
          return r;
        }),
        contentObjects: s.contentObjects.map((o) =>
          o.id === objectId
            ? {
                ...o,
                latestApprovedRevisionId: isApproval ? targetRev.id : o.latestApprovedRevisionId,
                updatedAt: now,
              }
            : o,
        ),
      });
      get().logAudit('WORKFLOW_TRANSITION', 'content', obj.code, `r${revisionNumber} → ${nextStatus}${note ? `: ${note}` : ''}`);
      schedulePersist();
    },

    deleteContentObject: (objectId) => {
      const s = get();
      const impact = checkDeletionImpact(objectId, s.placements, s.books, s.releases);
      if (!impact.canDelete) return { ok: false, reason: impact.reason };
      const obj = s.contentObjects.find((o) => o.id === objectId);
      set({
        contentObjects: s.contentObjects.filter((o) => o.id !== objectId),
        contentRevisions: s.contentRevisions.filter((r) => r.objectId !== objectId),
        activeObjectId: s.activeObjectId === objectId ? null : s.activeObjectId,
      });
      if (obj) get().logAudit('COMPONENT_DELETED', 'content', obj.code, `Deleted unreferenced component "${obj.title}".`);
      schedulePersist();
      return { ok: true, reason: 'Deleted.' };
    },

    createBook: (params) => {
      const s = get();
      const alloc = new SequenceAllocator(s.sequences);
      const id = generateUuid();
      const code = alloc.next('BK');
      const now = new Date().toISOString();

      const book: BookRecord = {
        id,
        code,
        title: params.title,
        bookKind: params.bookKind,
        schemaId: PROVISIONAL_SCHEMA_ID,
        stylesheetId: params.stylesheetId ?? s.stylesheets[0]?.id ?? 'sty-solis-op',
        language: params.language,
        status: 'draft',
        targetApplicability: {
          brand: params.brandName ? [params.brandName] : [],
          tractorModel: params.tractorModel ? [params.tractorModel] : [],
          market: params.market ? [params.market] : [],
        },
        variables: {
          brandName: params.brandName || 'Solis',
          tractorModel: params.tractorModel || 'Model TBD',
          productSeries: 'Series TBD',
          publicationNumber: `PUB-${code}`,
          engineDesignation: 'Engine TBD',
          transmissionDesignation: 'Transmission TBD',
          market: params.market || 'Global',
          language: params.language,
          publicationDate: now.slice(0, 7),
          revision: '0.1',
          copyright: '© International Tractors Limited',
          companyAddress: 'Hoshiarpur, Punjab, India',
          distributorInfo: 'Authorized Dealer',
        },
        frontMatter: {
          coverSubtitle: `${params.bookKind.replace(/_/g, ' ').toUpperCase()}`,
          foreword: 'Created in ITL XML Studio.',
          includeToc: true,
          includeGlossary: false,
          includeIndex: false,
          includeRevisionHistory: true,
        },
        isDemo: false,
        author: s.settings.defaultAuthor,
        createdAt: now,
        updatedAt: now,
      };

      const newPlacements: BookPlacement[] = [];
      if (params.cloneFromBookId) {
        const srcPlacements = s.placements.filter((p) => p.bookId === params.cloneFromBookId);
        const idMap = new Map<string, string>();
        for (const sp of srcPlacements) idMap.set(sp.placementId, generatePlacementId());
        for (const sp of srcPlacements) {
          newPlacements.push({
            ...sp,
            placementId: idMap.get(sp.placementId)!,
            bookId: id,
            parentPlacementId: sp.parentPlacementId ? (idMap.get(sp.parentPlacementId) ?? null) : null,
          });
        }
      } else if (params.includeDefaultChapters) {
        const sharedSafety = s.contentObjects.find((o) => o.code === 'ITL-CH-000001');
        if (sharedSafety) {
          newPlacements.push({
            placementId: generatePlacementId(),
            bookId: id,
            parentPlacementId: null,
            objectId: sharedSafety.id,
            reuseMode: 'latest_approved',
            pinnedRevisionNumber: null,
            sortOrder: 1,
            slot: 'body',
            titleOverride: null,
            applicabilityOverride: null,
          });
        }
      }

      set({
        sequences: alloc.snapshot(),
        books: [book, ...s.books],
        placements: [...s.placements, ...newPlacements],
        activeBookId: id,
        openBookIds: [...s.openBookIds, id],
        activeNav: 'books',
      });
      get().logAudit('BOOK_CREATED', 'book', code, `Created book "${params.title}"${params.cloneFromBookId ? ' (cloned structure with linked components)' : ''}.`);
      schedulePersist();
      return book;
    },

    updateBook: (bookId, partial) => {
      const now = new Date().toISOString();
      set((s) => ({
        books: s.books.map((b) =>
          b.id === bookId ? { ...b, ...partial, id: b.id, code: b.code, updatedAt: now } : b,
        ),
      }));
      schedulePersist();
    },

    placeComponentInBook: (params) => {
      const s = get();
      const sourceObj = s.contentObjects.find((o) => o.id === params.objectId);
      if (!sourceObj) return { ok: false, reason: 'Source component not found.' };

      if (wouldCreateCycle(params.parentPlacementId ?? null, params.objectId, s.placements)) {
        return {
          ok: false,
          reason: `Circular reference blocked: "${sourceObj.code}" is already an ancestor in this hierarchy.`,
        };
      }

      let targetObjectId = params.objectId;
      // Independent copy or template copy creates a brand-new object identity with provenance!
      if (params.reuseMode === 'independent_copy' || params.reuseMode === 'template_copy') {
        const latestRev = s.contentRevisions
          .filter((r) => r.objectId === sourceObj.id)
          .sort((a, b) => b.revisionNumber - a.revisionNumber)[0];
        const cloned = get().createContentObject({
          type: sourceObj.type,
          title: params.reuseMode === 'template_copy' ? `${sourceObj.title} (New)` : `${sourceObj.title} (Copy)`,
          description: sourceObj.description,
          xmlPayload: latestRev?.xmlPayload ?? `<section id="__ID__" code="__CODE__"><title>${sourceObj.title}</title></section>`,
          technicalSystem: sourceObj.technicalSystem,
          tags: [...sourceObj.tags],
          isSafetyCritical: sourceObj.isSafetyCritical,
          applicability: { ...sourceObj.applicability },
          language: sourceObj.language,
        });
        // Update provenance + swap internal root id/code
        const refreshed = get().contentRevisions.find((r) => r.objectId === cloned.id);
        if (refreshed) {
          const rewritten = refreshed.xmlPayload
            .replace(new RegExp(`id="${sourceObj.id}"`), `id="${cloned.id}"`)
            .replace(new RegExp(`code="${sourceObj.code}"`), `code="${cloned.code}"`);
          get().updateObjectXml(cloned.id, rewritten, `Copied from ${sourceObj.code}`);
        }
        get().updateObjectMetadata(cloned.id, { provenanceSourceId: sourceObj.id });
        targetObjectId = cloned.id;
      }

      const fresh = get();
      const siblings = fresh.placements.filter(
        (p) => p.bookId === params.bookId && p.parentPlacementId === (params.parentPlacementId ?? null),
      );
      const maxSort = siblings.reduce((m, p) => Math.max(m, p.sortOrder), 0);

      const placement: BookPlacement = {
        placementId: generatePlacementId(),
        bookId: params.bookId,
        parentPlacementId: params.parentPlacementId ?? null,
        objectId: targetObjectId,
        reuseMode: params.reuseMode === 'independent_copy' || params.reuseMode === 'template_copy' ? 'linked' : params.reuseMode,
        pinnedRevisionNumber: params.reuseMode === 'pinned' ? (params.pinnedRevisionNumber ?? 1) : null,
        sortOrder: maxSort + 1,
        slot: params.slot ?? 'body',
        titleOverride: params.titleOverride ?? null,
        applicabilityOverride: null,
      };
      set({ placements: [...fresh.placements, placement] });
      get().logAudit('COMPONENT_PLACED', 'book', params.bookId, `Placed ${sourceObj.code} using mode "${params.reuseMode}".`);
      schedulePersist();
      return { ok: true, placement };
    },

    removePlacement: (placementId) => {
      const s = get();
      const toRemove = new Set<string>([placementId]);
      let changed = true;
      while (changed) {
        changed = false;
        for (const p of s.placements) {
          if (p.parentPlacementId && toRemove.has(p.parentPlacementId) && !toRemove.has(p.placementId)) {
            toRemove.add(p.placementId);
            changed = true;
          }
        }
      }
      set({
        placements: s.placements.filter((p) => !toRemove.has(p.placementId)),
        activePlacementId: s.activePlacementId && toRemove.has(s.activePlacementId) ? null : s.activePlacementId,
      });
      schedulePersist();
    },

    reorderPlacements: (bookId, orderedRootPlacementIds) => {
      const orderMap = new Map(orderedRootPlacementIds.map((id, idx) => [id, idx + 1]));
      set((s) => ({
        placements: s.placements.map((p) =>
          p.bookId === bookId && orderMap.has(p.placementId)
            ? { ...p, sortOrder: orderMap.get(p.placementId)! }
            : p,
        ),
      }));
      schedulePersist();
    },

    updatePlacement: (placementId, partial) => {
      set((s) => ({
        placements: s.placements.map((p) => (p.placementId === placementId ? { ...p, ...partial, placementId: p.placementId } : p)),
      }));
      schedulePersist();
    },

    addAsset: (asset) => {
      const s = get();
      const alloc = new SequenceAllocator(s.sequences);
      const now = new Date().toISOString();
      const created: AssetObject = {
        ...asset,
        id: generateUuid(),
        code: alloc.next('IMG'),
        revision: 1,
        isDemo: false,
        createdAt: now,
        updatedAt: now,
      };
      set({ sequences: alloc.snapshot(), assets: [created, ...s.assets] });
      get().logAudit('ASSET_IMPORTED', 'asset', created.code, `Imported illustration "${created.title}".`);
      schedulePersist();
      return created;
    },

    updateAsset: (assetId, partial) => {
      const now = new Date().toISOString();
      set((s) => ({
        assets: s.assets.map((a) => (a.id === assetId ? { ...a, ...partial, id: a.id, code: a.code, updatedAt: now } : a)),
      }));
      schedulePersist();
    },

    updateStylesheet: (stylesheetId, partial) => {
      const now = new Date().toISOString();
      set((s) => ({
        stylesheets: s.stylesheets.map((st) =>
          st.id === stylesheetId ? { ...st, ...partial, id: st.id, code: st.code, revision: st.revision + 1, updatedAt: now } : st,
        ),
      }));
      schedulePersist();
    },

    duplicateStylesheet: (stylesheetId, newName) => {
      const s = get();
      const src = s.stylesheets.find((st) => st.id === stylesheetId);
      if (!src) return null;
      const alloc = new SequenceAllocator(s.sequences);
      const copy: StylesheetConfig = {
        ...src,
        id: generateUuid(),
        code: alloc.next('STY'),
        name: newName,
        revision: 1,
        category: 'custom',
        updatedAt: new Date().toISOString(),
      };
      set({ sequences: alloc.snapshot(), stylesheets: [...s.stylesheets, copy] });
      schedulePersist();
      return copy;
    },

    addTerminologyEntry: (entry) => {
      const s = get();
      const alloc = new SequenceAllocator(s.sequences);
      const created: TerminologyEntry = {
        ...entry,
        id: generateUuid(),
        code: alloc.next('TRM'),
        revision: 1,
        updatedAt: new Date().toISOString(),
      };
      set({ sequences: alloc.snapshot(), terminology: [created, ...s.terminology] });
      schedulePersist();
      return created;
    },

    deleteTerminologyEntry: (id) => {
      set((s) => ({ terminology: s.terminology.filter((t) => t.id !== id) }));
      schedulePersist();
    },

    upsertTranslation: (record) => {
      const s = get();
      const existing = s.translations.find(
        (t) => t.sourceObjectId === record.sourceObjectId && t.targetLanguage === record.targetLanguage,
      );
      const now = new Date().toISOString();
      if (existing) {
        const updated: TranslationRecord = { ...existing, ...record, id: existing.id, updatedAt: now };
        set({ translations: s.translations.map((t) => (t.id === existing.id ? updated : t)) });
        schedulePersist();
        return updated;
      }
      const created: TranslationRecord = { ...record, id: generateUuid(), updatedAt: now };
      set({ translations: [created, ...s.translations] });
      schedulePersist();
      return created;
    },

    addComment: (objectId, revisionNumber, text) => {
      const s = get();
      const comment: ReviewComment = {
        id: generateUuid(),
        objectId,
        revisionNumber,
        author: s.settings.defaultAuthor,
        role: s.settings.defaultRole,
        text,
        resolved: false,
        createdAt: new Date().toISOString(),
      };
      set({ comments: [comment, ...s.comments] });
      schedulePersist();
    },

    toggleCommentResolved: (commentId) => {
      set((s) => ({
        comments: s.comments.map((c) => (c.id === commentId ? { ...c, resolved: !c.resolved } : c)),
      }));
      schedulePersist();
    },

    addSchemaProfile: (profile) => {
      set((s) => ({
        schemas: [...s.schemas.filter((x) => x.id !== profile.id), profile],
      }));
      get().logAudit('SCHEMA_REGISTERED', 'schema', profile.id, `Registered schema "${profile.name}" (${profile.version}).`);
      schedulePersist();
    },

    recordPublicationRelease: (release) => {
      const s = get();
      const alloc = new SequenceAllocator(s.sequences);
      const created: PublicationRelease = {
        ...release,
        id: generateUuid(),
        code: alloc.next('REL'),
        publishedAt: new Date().toISOString(),
      };
      set({ sequences: alloc.snapshot(), releases: [created, ...s.releases] });
      get().logAudit('PUBLICATION_RELEASED', 'release', created.code, `Published ${release.bookCode} as ${release.format.toUpperCase()} (${release.fileName}).`);
      schedulePersist();
      return created;
    },

    exportSnapshot: () => buildSnapshot(get()),
  };
});
