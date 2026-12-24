import { WorkspaceSnapshot } from '@/types/domain';
import { SequenceAllocator } from '@/core/id/identity';

export interface WorkspaceMergeResult {
  merged: WorkspaceSnapshot;
  addedObjects: number;
  skippedDuplicateUuids: number;
  remappedCodes: { uuid: string; oldCode: string; newCode: string }[];
  addedAssets: number;
  addedBooks: number;
}

/**
 * Merges an incoming workspace snapshot into the active workspace without
 * overwriting existing UUIDs or creating duplicate human-readable codes.
 * When a human-readable code collides across independent workspaces, UUID
 * identity is preserved and a new collision-safe code is allocated with a
 * recorded remapping table.
 */
export function mergeWorkspaces(
  base: WorkspaceSnapshot,
  incoming: WorkspaceSnapshot,
): WorkspaceMergeResult {
  const alloc = new SequenceAllocator(base.sequences);
  const existingUuids = new Set(base.contentObjects.map((o) => o.id));
  const existingCodes = new Set(base.contentObjects.map((o) => o.code));
  const existingBookIds = new Set(base.books.map((b) => b.id));
  const existingBookCodes = new Set(base.books.map((b) => b.code));
  const existingAssetIds = new Set(base.assets.map((a) => a.id));
  const existingAssetChecksums = new Map(base.assets.map((a) => [a.checksumSha256, a.id]));
  const existingPlacementIds = new Set(base.placements.map((p) => p.placementId));

  // Observe all existing codes first
  for (const c of existingCodes) alloc.observe(c);
  for (const c of existingBookCodes) alloc.observe(c);

  const remappedCodes: WorkspaceMergeResult['remappedCodes'] = [];
  const nextObjects = [...base.contentObjects];
  const nextRevs = [...base.contentRevisions];
  let addedObjects = 0;
  let skippedDuplicateUuids = 0;

  for (const obj of incoming.contentObjects) {
    if (existingUuids.has(obj.id)) {
      skippedDuplicateUuids += 1;
      continue;
    }
    let finalCode = obj.code;
    if (existingCodes.has(finalCode)) {
      finalCode = alloc.nextForType(obj.type);
      remappedCodes.push({ uuid: obj.id, oldCode: obj.code, newCode: finalCode });
    } else {
      alloc.observe(finalCode);
    }
    existingUuids.add(obj.id);
    existingCodes.add(finalCode);
    nextObjects.push({ ...obj, code: finalCode });
    addedObjects += 1;

    const objRevs = incoming.contentRevisions.filter((r) => r.objectId === obj.id);
    for (const r of objRevs) {
      if (!nextRevs.some((x) => x.id === r.id)) {
        nextRevs.push(finalCode !== obj.code ? { ...r, xmlPayload: r.xmlPayload.replace(new RegExp(`code="${obj.code}"`, 'g'), `code="${finalCode}"`) } : r);
      }
    }
  }

  const nextAssets = [...base.assets];
  let addedAssets = 0;
  for (const asset of incoming.assets) {
    if (existingAssetIds.has(asset.id) || existingAssetChecksums.has(asset.checksumSha256)) {
      continue;
    }
    let code = asset.code;
    if (nextAssets.some((a) => a.code === code)) {
      const old = code;
      code = alloc.next('IMG');
      remappedCodes.push({ uuid: asset.id, oldCode: old, newCode: code });
    } else {
      alloc.observe(code);
    }
    existingAssetIds.add(asset.id);
    existingAssetChecksums.set(asset.checksumSha256, asset.id);
    nextAssets.push({ ...asset, code });
    addedAssets += 1;
  }

  const nextBooks = [...base.books];
  let addedBooks = 0;
  for (const book of incoming.books) {
    if (existingBookIds.has(book.id)) continue;
    let code = book.code;
    if (existingBookCodes.has(code)) {
      const old = code;
      code = alloc.next('BK');
      remappedCodes.push({ uuid: book.id, oldCode: old, newCode: code });
    } else {
      alloc.observe(code);
    }
    existingBookIds.add(book.id);
    existingBookCodes.add(code);
    nextBooks.push({ ...book, code });
    addedBooks += 1;
  }

  const nextPlacements = [...base.placements];
  for (const p of incoming.placements) {
    if (existingPlacementIds.has(p.placementId)) continue;
    existingPlacementIds.add(p.placementId);
    nextPlacements.push(p);
  }

  return {
    merged: {
      ...base,
      sequences: alloc.snapshot(),
      contentObjects: nextObjects,
      contentRevisions: nextRevs,
      books: nextBooks,
      placements: nextPlacements,
      assets: nextAssets,
      exportedAt: new Date().toISOString(),
    },
    addedObjects,
    skippedDuplicateUuids,
    remappedCodes,
    addedAssets,
    addedBooks,
  };
}
