import {
  ApplicabilityRule,
  AssetObject,
  BookPlacement,
  BookRecord,
  CompiledBook,
  CompiledNode,
  ContentObject,
  ContentRevision,
  DiagnosticIssue,
  PublicationManifestItem,
  StylesheetConfig,
  TranslationRecord,
} from '@/types/domain';
import { getAttr, parseXmlLossless, replaceElementVariables, walkElements } from '@/core/xml/ast';
import { ITL_CORE_SCHEMA, validateXmlAgainstSchema } from '@/core/xml/schema';
import { evaluateApplicability } from './applicability';

export interface CompileInput {
  book: BookRecord;
  placements: BookPlacement[];
  contentObjects: ContentObject[];
  contentRevisions: ContentRevision[];
  assets: AssetObject[];
  stylesheet: StylesheetConfig;
  translations?: TranslationRecord[];
  language?: string;
  applicabilityFilter?: ApplicabilityRule;
  selectedChapterIds?: string[];
  allowUnapproved?: boolean;
}

/**
 * Compiles a complete book (or selected chapters/variants/languages) into a
 * reproducible CompiledBook intermediate model used by Page Preview, PDF, DOCX,
 * Consolidated XML, Modular XML, and HTML exporters.
 */
export function compileBook(input: CompileInput): CompiledBook {
  const language = input.language ?? input.book.language ?? 'en';
  const applicabilityFilter = input.applicabilityFilter ?? input.book.targetApplicability ?? {};
  const diagnostics: DiagnosticIssue[] = [];
  const manifest: PublicationManifestItem[] = [];
  const assetChecksums: Record<string, string> = {};
  const figures: CompiledBook['figures'] = [];
  const tables: CompiledBook['tables'] = [];
  const toc: CompiledBook['toc'] = [];
  const excludedApplicabilityItems: { objectCode: string; title: string; reason: string }[] = [];
  const objectPlacementCounts = new Map<string, number>();
  let resolvedReferences = 0;
  let missingReferences = 0;
  let missingAssets = 0;
  let totalChapters = 0;
  let totalSections = 0;
  let totalBlocks = 0;

  const objectMap = new Map(input.contentObjects.map((o) => [o.id, o]));
  const assetMap = new Map(input.assets.map((a) => [a.id, a]));
  const revById = new Map(input.contentRevisions.map((r) => [r.id, r]));
  const revsByObject = new Map<string, ContentRevision[]>();

  for (const rev of input.contentRevisions) {
    const arr = revsByObject.get(rev.objectId) ?? [];
    arr.push(rev);
    revsByObject.set(rev.objectId, arr);
  }
  for (const arr of revsByObject.values()) {
    arr.sort((a, b) => b.revisionNumber - a.revisionNumber);
  }

  // Book placements grouped by parentPlacementId
  const bookPlacements = input.placements
    .filter((p) => p.bookId === input.book.id)
    .sort((a, b) => {
      const slotOrder = { front_matter: 0, body: 1, appendix: 2, back_matter: 3 };
      const diff = slotOrder[a.slot] - slotOrder[b.slot];
      return diff !== 0 ? diff : a.sortOrder - b.sortOrder;
    });

  // Check duplicate placement IDs
  const seenPlacements = new Set<string>();
  for (const p of bookPlacements) {
    if (seenPlacements.has(p.placementId)) {
      diagnostics.push({
        id: `cmp-dup-pid-${p.placementId}`,
        severity: 'error',
        source: 'compiler',
        ruleId: 'CMP-DUP-PLACEMENT',
        objectId: p.objectId,
        message: `Duplicate placement ID "${p.placementId}" detected in book ${input.book.code}.`,
      });
    }
    seenPlacements.add(p.placementId);
  }

  const childrenMap = new Map<string, BookPlacement[]>();
  for (const p of bookPlacements) {
    const key = p.parentPlacementId ?? '__ROOT__';
    const arr = childrenMap.get(key) ?? [];
    arr.push(p);
    childrenMap.set(key, arr);
  }

  // Translation lookup by (sourceObjectId, targetLanguage)
  const translationMap = new Map<string, TranslationRecord>();
  for (const tr of input.translations ?? []) {
    if (tr.targetLanguage === language) {
      translationMap.set(tr.sourceObjectId, tr);
    }
  }

  let chapterCounter = 0;
  let appendixCounter = 0;
  let estimatedPage = 2; // Page 1 is cover, TOC follows

  const resolveRevision = (obj: ContentObject, p: BookPlacement): ContentRevision | null => {
    const objRevs = revsByObject.get(obj.id) ?? [];
    if (p.reuseMode === 'pinned' && p.pinnedRevisionNumber != null) {
      const exact = objRevs.find((r) => r.revisionNumber === p.pinnedRevisionNumber);
      if (!exact) {
        diagnostics.push({
          id: `cmp-miss-pin-${p.placementId}`,
          severity: 'error',
          source: 'compiler',
          ruleId: 'CMP-MISSING-REV',
          objectId: obj.id,
          objectCode: obj.code,
          message: `Pinned revision r${p.pinnedRevisionNumber} not found for ${obj.code} ("${obj.title}").`,
        });
      }
      return exact ?? null;
    }
    if (p.reuseMode === 'latest_approved') {
      const approved =
        (obj.latestApprovedRevisionId ? revById.get(obj.latestApprovedRevisionId) : undefined) ??
        objRevs.find((r) => r.status === 'approved' || r.status === 'released');
      if (approved) return approved;
      diagnostics.push({
        id: `cmp-no-app-${p.placementId}`,
        severity: 'warning',
        source: 'compiler',
        ruleId: 'CMP-UNAPPROVED',
        objectId: obj.id,
        objectCode: obj.code,
        message: `No approved revision exists for ${obj.code}; falling back to latest draft.`,
      });
      return objRevs[0] ?? null;
    }
    return (obj.currentRevisionId ? revById.get(obj.currentRevisionId) : undefined) ?? objRevs[0] ?? null;
  };

  const inspectEmbeddedXml = (
    xml: string,
    obj: ContentObject,
    knownObjectIds: Set<string>,
  ) => {
    const valIssues = validateXmlAgainstSchema(xml, ITL_CORE_SCHEMA, {
      objectId: obj.id,
      objectCode: obj.code,
      allowCustomElements: true,
    });
    diagnostics.push(...valIssues);

    const parsed = parseXmlLossless(xml);
    if (!parsed.doc?.root) return;

    walkElements(parsed.doc.root, (el) => {
      if (el.name === 'figure') {
        const assetId = getAttr(el, 'asset-id');
        if (!assetId) {
          diagnostics.push({
            id: `cmp-fig-noasset-${obj.id}-${figures.length}`,
            severity: 'error',
            source: 'compiler',
            ruleId: 'CMP-MISSING-ASSET',
            objectId: obj.id,
            objectCode: obj.code,
            message: `Figure in ${obj.code} has no asset-id reference.`,
          });
        } else {
          const asset = assetMap.get(assetId);
          if (!asset) {
            missingAssets += 1;
            diagnostics.push({
              id: `cmp-miss-asset-${assetId}-${figures.length}`,
              severity: 'error',
              source: 'compiler',
              ruleId: 'CMP-MISSING-ASSET',
              objectId: obj.id,
              objectCode: obj.code,
              message: `Referenced image asset "${assetId}" was not found in Illustration Library (used in ${obj.code}).`,
            });
          } else {
            assetChecksums[asset.id] = asset.checksumSha256;
            const capNode = el.children.find((c) => c.kind === 'element' && c.name === 'caption');
            const caption =
              capNode && capNode.kind === 'element'
                ? capNode.children.map((c) => (c.kind === 'text' ? c.value : '')).join('')
                : asset.title;
            figures.push({
              number: figures.length + 1,
              assetId: asset.id,
              caption,
              objectCode: obj.code,
              widthPct: Number(getAttr(el, 'width-pct') ?? '85') || 85,
              align: getAttr(el, 'align') ?? 'center',
            });
          }
        }
      }
      if (el.name === 'table') {
        const capNode = el.children.find((c) => c.kind === 'element' && c.name === 'caption');
        const caption =
          capNode && capNode.kind === 'element'
            ? capNode.children.map((c) => (c.kind === 'text' ? c.value : '')).join('')
            : 'Table';
        tables.push({
          number: tables.length + 1,
          caption,
          objectCode: obj.code,
        });
      }
      if (el.name === 'xref') {
        const target = getAttr(el, 'target');
        if (target && !knownObjectIds.has(target)) {
          missingReferences += 1;
          diagnostics.push({
            id: `cmp-xref-${obj.id}-${target}`,
            severity: 'warning',
            source: 'compiler',
            ruleId: 'CMP-BROKEN-XREF',
            objectId: obj.id,
            objectCode: obj.code,
            message: `Cross-reference target "${target}" not found in compiled book.`,
          });
        } else if (target) {
          resolvedReferences += 1;
        }
      }
    });
  };

  // Track all object IDs present in this book for xref resolution
  const knownObjectIds = new Set<string>(bookPlacements.map((p) => p.objectId));
  for (const o of input.contentObjects) {
    knownObjectIds.add(o.code);
  }

  const walkPlacement = (
    p: BookPlacement,
    depth: number,
    ancestorObjectIds: Set<string>,
    parentNumberPrefix: string,
    siblingIdx: number,
  ): CompiledNode | null => {
    // Filter selected chapters if requested
    if (
      depth === 0 &&
      input.selectedChapterIds &&
      input.selectedChapterIds.length > 0 &&
      !input.selectedChapterIds.includes(p.objectId) &&
      !input.selectedChapterIds.includes(p.placementId)
    ) {
      return null;
    }

    const obj = objectMap.get(p.objectId);
    if (!obj) {
      diagnostics.push({
        id: `cmp-miss-obj-${p.placementId}`,
        severity: 'error',
        source: 'compiler',
        ruleId: 'CMP-MISSING-CONTENT',
        objectId: p.objectId,
        message: `Missing referenced content object "${p.objectId}" at placement "${p.placementId}".`,
      });
      return null;
    }

    // Circular reference check
    if (ancestorObjectIds.has(obj.id)) {
      diagnostics.push({
        id: `cmp-cycle-${obj.id}-${p.placementId}`,
        severity: 'error',
        source: 'compiler',
        ruleId: 'CMP-CIRCULAR-REF',
        objectId: obj.id,
        objectCode: obj.code,
        message: `Circular reference detected: ${obj.code} ("${obj.title}") references itself directly or indirectly.`,
        suggestion: 'Remove the recursive reference before publishing.',
      });
      return null;
    }

    // Applicability check
    const effectiveRule = p.applicabilityOverride ?? obj.applicability;
    const appEval = evaluateApplicability(effectiveRule, applicabilityFilter, obj.isSafetyCritical);
    if (appEval.hasConflict) {
      diagnostics.push({
        id: `cmp-app-clash-${obj.id}`,
        severity: 'error',
        source: 'applicability',
        ruleId: 'APP-CONFLICT',
        objectId: obj.id,
        objectCode: obj.code,
        message: `${obj.code}: ${appEval.reason}`,
      });
    }
    if (!appEval.included) {
      excludedApplicabilityItems.push({
        objectCode: obj.code,
        title: obj.title,
        reason: appEval.reason,
      });
      return null;
    }
    if (appEval.isUnknownSafetyApplicability) {
      diagnostics.push({
        id: `cmp-app-safety-${obj.id}`,
        severity: 'warning',
        source: 'safety',
        ruleId: 'APP-SAFETY-REVIEW',
        objectId: obj.id,
        objectCode: obj.code,
        message: `${obj.code}: ${appEval.reason}`,
      });
    }

    const rev = resolveRevision(obj, p);
    if (!rev) {
      diagnostics.push({
        id: `cmp-norev-${obj.id}`,
        severity: 'error',
        source: 'compiler',
        ruleId: 'CMP-MISSING-REV',
        objectId: obj.id,
        objectCode: obj.code,
        message: `Content object ${obj.code} has no available revision payload.`,
      });
      return null;
    }

    if (
      !input.allowUnapproved &&
      rev.status !== 'approved' &&
      rev.status !== 'released'
    ) {
      diagnostics.push({
        id: `cmp-unapproved-${obj.id}-${rev.revisionNumber}`,
        severity: obj.isSafetyCritical ? 'warning' : 'info',
        source: 'compiler',
        ruleId: 'CMP-UNAPPROVED',
        objectId: obj.id,
        objectCode: obj.code,
        message: `${obj.code} (r${rev.revisionNumber}) is in "${rev.status}" status (not yet approved).`,
      });
    }

    // Apply translation if target language differs from source language
    let resolvedTitle = p.titleOverride ?? obj.title;
    let resolvedXml = rev.xmlPayload;
    let resolvedLanguage = obj.language;

    if (language !== obj.language) {
      const tr = translationMap.get(obj.id);
      if (tr) {
        resolvedTitle = tr.translatedTitle || resolvedTitle;
        resolvedXml = tr.translatedXml || resolvedXml;
        resolvedLanguage = tr.targetLanguage;
        if (tr.status === 'outdated' || tr.sourceRevisionNumber < rev.revisionNumber) {
          diagnostics.push({
            id: `cmp-tr-outdated-${obj.id}-${language}`,
            severity: obj.isSafetyCritical ? 'error' : 'warning',
            source: 'translation',
            ruleId: 'TRN-OUTDATED',
            objectId: obj.id,
            objectCode: obj.code,
            message: `${language.toUpperCase()} translation for ${obj.code} is outdated (translated from r${tr.sourceRevisionNumber}, source is r${rev.revisionNumber}).`,
          });
        }
      } else {
        diagnostics.push({
          id: `cmp-tr-miss-${obj.id}-${language}`,
          severity: obj.isSafetyCritical ? 'error' : 'warning',
          source: 'translation',
          ruleId: 'TRN-MISSING',
          objectId: obj.id,
          objectCode: obj.code,
          message: `Missing ${language.toUpperCase()} translation for ${obj.code} ("${obj.title}").${obj.isSafetyCritical ? ' Safety-critical content requires approved translation.' : ''}`,
        });
      }
    }

    // Resolve book-level variables
    resolvedXml = replaceElementVariables(resolvedXml, input.book.variables);

    // Numbering
    let numberLabel = '';
    if (depth === 0) {
      if (p.slot === 'appendix') {
        appendixCounter += 1;
        numberLabel = `Appendix ${String.fromCharCode(64 + ((appendixCounter - 1) % 26) + 1)}`;
      } else if (p.slot === 'body') {
        chapterCounter += 1;
        numberLabel = `${chapterCounter}`;
      }
    } else if (obj.type === 'section' || obj.type === 'subsection') {
      numberLabel = parentNumberPrefix ? `${parentNumberPrefix}.${siblingIdx}` : `${siblingIdx}`;
    }

    if (depth === 0 && p.slot === 'body' && input.stylesheet.chapterStartPage !== 'any') {
      estimatedPage += 1;
    }

    if (depth <= 2 && (obj.type === 'chapter' || obj.type === 'section' || obj.type === 'subsection' || p.slot === 'appendix')) {
      toc.push({
        level: depth + 1,
        numberLabel,
        title: resolvedTitle,
        anchorId: `sec-${p.placementId}`,
        estimatedPage,
      });
    }

    // Estimate page contribution by text length
    const textWeight = resolvedXml.length;
    if (textWeight > 2800) {
      estimatedPage += Math.ceil(textWeight / 2800) - 1;
    }

    inspectEmbeddedXml(resolvedXml, obj, knownObjectIds);

    if (obj.type === 'chapter' || p.slot === 'appendix') totalChapters += 1;
    else if (obj.type === 'section' || obj.type === 'subsection') totalSections += 1;
    else totalBlocks += 1;

    objectPlacementCounts.set(obj.id, (objectPlacementCounts.get(obj.id) ?? 0) + 1);
    resolvedReferences += 1;

    manifest.push({
      placementId: p.placementId,
      objectId: obj.id,
      objectCode: obj.code,
      title: resolvedTitle,
      revisionId: rev.id,
      revisionNumber: rev.revisionNumber,
      reuseMode: p.reuseMode,
    });

    // Recurse into child placements AND inline <ref target-id="..."/> inside XML
    const nextAncestors = new Set(ancestorObjectIds);
    nextAncestors.add(obj.id);

    const childPlacements = childrenMap.get(p.placementId) ?? [];
    const childNodes: CompiledNode[] = [];
    let secIdx = 0;
    for (const cp of childPlacements) {
      const cObj = objectMap.get(cp.objectId);
      if (cObj && (cObj.type === 'section' || cObj.type === 'subsection')) {
        secIdx += 1;
      }
      const compiledChild = walkPlacement(cp, depth + 1, nextAncestors, numberLabel, secIdx);
      if (compiledChild) childNodes.push(compiledChild);
    }

    // Check inline XML <ref> targets for circular dependency detection too
    const parsed = parseXmlLossless(resolvedXml);
    if (parsed.doc?.root) {
      walkElements(parsed.doc.root, (el) => {
        if (el.name === 'ref') {
          const targetId = getAttr(el, 'target-id');
          if (targetId && nextAncestors.has(targetId)) {
            diagnostics.push({
              id: `cmp-inline-cycle-${obj.id}-${targetId}`,
              severity: 'error',
              source: 'compiler',
              ruleId: 'CMP-CIRCULAR-REF',
              objectId: obj.id,
              objectCode: obj.code,
              message: `Circular inline <ref> detected from ${obj.code} to "${targetId}".`,
            });
          } else if (targetId && !objectMap.has(targetId)) {
            diagnostics.push({
              id: `cmp-inline-miss-${obj.id}-${targetId}`,
              severity: 'error',
              source: 'compiler',
              ruleId: 'CMP-MISSING-CONTENT',
              objectId: obj.id,
              objectCode: obj.code,
              message: `Inline <ref> target "${targetId}" missing (in ${obj.code}).`,
            });
          }
        }
      });
    }

    return {
      placementId: p.placementId,
      objectId: obj.id,
      objectCode: obj.code,
      revisionId: rev.id,
      revisionNumber: rev.revisionNumber,
      reuseMode: p.reuseMode,
      type: obj.type,
      title: resolvedTitle,
      numberLabel,
      slot: p.slot,
      xml: resolvedXml,
      depth,
      isSafetyCritical: obj.isSafetyCritical,
      language: resolvedLanguage,
      children: childNodes,
    };
  };

  // Validate mandatory book metadata
  if (!input.book.title.trim()) {
    diagnostics.push({
      id: 'cmp-meta-title',
      severity: 'error',
      source: 'compiler',
      ruleId: 'CMP-MISSING-META',
      objectId: input.book.id,
      objectCode: input.book.code,
      message: 'Book title is mandatory.',
    });
  }
  if (!input.book.variables.publicationNumber?.trim()) {
    diagnostics.push({
      id: 'cmp-meta-pubno',
      severity: 'warning',
      source: 'compiler',
      ruleId: 'CMP-MISSING-META',
      objectId: input.book.id,
      objectCode: input.book.code,
      message: 'Publication number metadata is blank.',
    });
  }

  const rootPlacements = childrenMap.get('__ROOT__') ?? [];
  const nodes: CompiledNode[] = [];
  for (let i = 0; i < rootPlacements.length; i += 1) {
    const n = walkPlacement(rootPlacements[i], 0, new Set(), '', i + 1);
    if (n) nodes.push(n);
  }

  const reusedComponents = Array.from(objectPlacementCounts.values()).filter((c) => c > 1).length;
  const globalReuseCount = manifest.filter((m) =>
    input.placements.filter((p) => p.objectId === m.objectId).length > 1,
  ).length;

  return {
    book: input.book,
    stylesheet: input.stylesheet,
    language,
    applicabilityFilter,
    nodes,
    figures,
    tables,
    toc,
    manifest,
    assetChecksums,
    diagnostics,
    report: {
      totalChapters,
      totalSections,
      totalBlocks,
      totalIllustrations: figures.length,
      totalTables: tables.length,
      reusedComponents: Math.max(reusedComponents, globalReuseCount),
      resolvedReferences,
      missingReferences,
      missingAssets,
      validationErrors: diagnostics.filter((d) => d.severity === 'error').length,
      validationWarnings: diagnostics.filter((d) => d.severity === 'warning').length,
      excludedApplicabilityCount: excludedApplicabilityItems.length,
      excludedApplicabilityItems,
    },
    compiledAt: new Date().toISOString(),
    totalEstimatedPages: Math.max(2, estimatedPage + (input.book.frontMatter.includeToc ? 1 : 0)),
  };
}
