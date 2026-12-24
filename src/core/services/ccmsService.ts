import {
  BookPlacement,
  BookRecord,
  ContentObject,
  PublicationRelease,
  WhereUsedEntry,
} from '@/types/domain';

/**
 * Computes direct and indirect publication dependencies (Where Used) for a component.
 */
export function getWhereUsed(
  objectId: string,
  placements: BookPlacement[],
  books: BookRecord[],
): WhereUsedEntry[] {
  const bookMap = new Map(books.map((b) => [b.id, b]));
  const placementById = new Map(placements.map((p) => [p.placementId, p]));

  return placements
    .filter((p) => p.objectId === objectId)
    .map((p) => {
      const book = bookMap.get(p.bookId);
      const parent = p.parentPlacementId ? placementById.get(p.parentPlacementId) : null;
      return {
        bookId: p.bookId,
        bookCode: book?.code ?? 'UNKNOWN',
        bookTitle: book?.title ?? 'Unknown Book',
        bookStatus: book?.status ?? 'draft',
        placementId: p.placementId,
        reuseMode: p.reuseMode,
        pinnedRevisionNumber: p.pinnedRevisionNumber,
        parentObjectId: parent?.objectId ?? null,
      };
    });
}

/**
 * Checks whether deleting a content object is blocked by released publications
 * or active book placements.
 */
export function checkDeletionImpact(
  objectId: string,
  placements: BookPlacement[],
  books: BookRecord[],
  releases: PublicationRelease[],
): { canDelete: boolean; reason: string; usedInBooks: WhereUsedEntry[]; usedInReleases: string[] } {
  const usedInBooks = getWhereUsed(objectId, placements, books);
  const usedInReleases = releases
    .filter((rel) => rel.manifest.some((m) => m.objectId === objectId))
    .map((rel) => `${rel.code} (${rel.bookCode})`);

  if (usedInReleases.length > 0) {
    return {
      canDelete: false,
      reason: `Protected: required by released publication(s): ${usedInReleases.join(', ')}.`,
      usedInBooks,
      usedInReleases,
    };
  }
  if (usedInBooks.some((u) => u.bookStatus === 'released')) {
    return {
      canDelete: false,
      reason: 'Protected: referenced by one or more released books.',
      usedInBooks,
      usedInReleases,
    };
  }
  if (usedInBooks.length > 0) {
    return {
      canDelete: false,
      reason: `Referenced in ${usedInBooks.length} book placement(s). Remove placements first.`,
      usedInBooks,
      usedInReleases,
    };
  }
  return {
    canDelete: true,
    reason: 'Safe to delete (no active references).',
    usedInBooks,
    usedInReleases,
  };
}

/**
 * Searches content library objects across code, title, description, tags,
 * technical system, author, model applicability, and full text of revisions.
 */
export function searchLibrary(
  query: string,
  objects: ContentObject[],
  plainTextByObjectId: Map<string, string>,
  filters?: {
    type?: string;
    status?: string;
    brand?: string;
    model?: string;
    language?: string;
    favouritesOnly?: boolean;
  },
  statusByObjectId?: Map<string, string>,
): ContentObject[] {
  const q = query.trim().toLowerCase();
  return objects.filter((obj) => {
    if (filters?.type && filters.type !== 'all' && obj.type !== filters.type) return false;
    if (filters?.language && filters.language !== 'all' && obj.language !== filters.language) return false;
    if (filters?.favouritesOnly && !obj.isFavourite) return false;
    if (filters?.status && filters.status !== 'all') {
      const st = statusByObjectId?.get(obj.id) ?? 'draft';
      if (st !== filters.status) return false;
    }
    if (filters?.brand && filters.brand !== 'all') {
      if (obj.applicability.brand?.length && !obj.applicability.brand.includes(filters.brand)) {
        return false;
      }
    }
    if (filters?.model && filters.model !== 'all') {
      if (obj.applicability.tractorModel?.length && !obj.applicability.tractorModel.includes(filters.model)) {
        return false;
      }
    }
    if (!q) return true;
    const text = (plainTextByObjectId.get(obj.id) ?? '').toLowerCase();
    return (
      obj.code.toLowerCase().includes(q) ||
      obj.id.toLowerCase().includes(q) ||
      obj.title.toLowerCase().includes(q) ||
      obj.description.toLowerCase().includes(q) ||
      obj.technicalSystem.toLowerCase().includes(q) ||
      obj.author.toLowerCase().includes(q) ||
      obj.tags.some((t) => t.toLowerCase().includes(q)) ||
      text.includes(q)
    );
  });
}

/**
 * Checks whether adding `targetObjectId` under `parentPlacementId` in a book
 * would create a direct or indirect circular dependency.
 */
export function wouldCreateCycle(
  parentPlacementId: string | null,
  targetObjectId: string,
  placements: BookPlacement[],
): boolean {
  if (!parentPlacementId) return false;
  const map = new Map(placements.map((p) => [p.placementId, p]));
  let cursor: BookPlacement | undefined = map.get(parentPlacementId);
  const visited = new Set<string>();
  while (cursor) {
    if (visited.has(cursor.placementId)) return true;
    visited.add(cursor.placementId);
    if (cursor.objectId === targetObjectId) return true;
    cursor = cursor.parentPlacementId ? map.get(cursor.parentPlacementId) : undefined;
  }
  return false;
}
