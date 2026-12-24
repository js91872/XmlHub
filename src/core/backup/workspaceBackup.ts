import JSZip from 'jszip';
import { WorkspaceSnapshot } from '@/types/domain';
import { computeSha256Hex, validateArchiveEntries, validateSafePath } from '@/core/security/security';

export interface WorkspaceBackupManifest {
  format: 'itlworkspace';
  formatVersion: 1;
  appVersion: string;
  workspaceName: string;
  createdAt: string;
  checksums: Record<string, string>;
  counts: {
    books: number;
    contentObjects: number;
    revisions: number;
    assets: number;
    releases: number;
  };
}

/**
 * Exports the entire workspace as a verified portable `.itlworkspace` ZIP archive.
 */
export async function exportWorkspacePackage(
  snapshot: WorkspaceSnapshot,
  appVersion = '0.1.0-alpha.1',
): Promise<{ blob: Blob; fileName: string; manifest: WorkspaceBackupManifest }> {
  const zip = new JSZip();
  const checksums: Record<string, string> = {};

  const snapshotJson = JSON.stringify(snapshot, null, 2);
  zip.file('workspace.json', snapshotJson);
  checksums['workspace.json'] = await computeSha256Hex(snapshotJson);

  // Also export individual XML revision files for traceability & human inspection
  for (const rev of snapshot.contentRevisions) {
    const obj = snapshot.contentObjects.find((o) => o.id === rev.objectId);
    const code = obj?.code ?? rev.objectId;
    const relPath = `xml/${code}/r${rev.revisionNumber}.xml`;
    if (validateSafePath(relPath).safe) {
      zip.file(relPath, rev.xmlPayload);
      checksums[relPath] = await computeSha256Hex(rev.xmlPayload);
    }
  }

  // Export schemas
  for (const sch of snapshot.schemas) {
    const relPath = `schemas/${sch.id}.xsd`;
    if (validateSafePath(relPath).safe) {
      zip.file(relPath, sch.xsdContent);
      checksums[relPath] = await computeSha256Hex(sch.xsdContent);
    }
  }

  const manifest: WorkspaceBackupManifest = {
    format: 'itlworkspace',
    formatVersion: 1,
    appVersion,
    workspaceName: snapshot.workspaceName,
    createdAt: new Date().toISOString(),
    checksums,
    counts: {
      books: snapshot.books.length,
      contentObjects: snapshot.contentObjects.length,
      revisions: snapshot.contentRevisions.length,
      assets: snapshot.assets.length,
      releases: snapshot.releases.length,
    },
  };

  zip.file('manifest.json', JSON.stringify(manifest, null, 2));

  const blob = await zip.generateAsync({ type: 'blob', compression: 'DEFLATE' });
  const safeName = snapshot.workspaceName.replace(/[^a-zA-Z0-9_-]/g, '_') || 'itl-workspace';
  return {
    blob,
    fileName: `${safeName}_${new Date().toISOString().slice(0, 10)}.itlworkspace`,
    manifest,
  };
}

/**
 * Validates integrity (Zip Slip, Zip Bomb, SHA-256 checksums) before restoring
 * a `.itlworkspace` archive.
 */
export async function importWorkspacePackage(
  data: ArrayBuffer | Uint8Array | Blob,
): Promise<{ ok: boolean; snapshot?: WorkspaceSnapshot; manifest?: WorkspaceBackupManifest; errors: string[] }> {
  const errors: string[] = [];
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch (err) {
    return { ok: false, errors: [`Invalid or corrupted archive: ${err instanceof Error ? err.message : String(err)}`] };
  }

  // Security validation: Zip Slip & Zip Bomb guards
  const entries: { name: string; uncompressedSize: number }[] = [];
  zip.forEach((relativePath, file) => {
    const internalSize =
      (file as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? 0;
    entries.push({ name: relativePath, uncompressedSize: internalSize });
  });
  const sec = validateArchiveEntries(entries);
  if (!sec.safe) {
    return { ok: false, errors: sec.reasons };
  }

  const manifestFile = zip.file('manifest.json');
  const workspaceFile = zip.file('workspace.json');
  if (!manifestFile || !workspaceFile) {
    return { ok: false, errors: ['Missing required manifest.json or workspace.json in package.'] };
  }

  let manifest: WorkspaceBackupManifest;
  try {
    manifest = JSON.parse(await manifestFile.async('string')) as WorkspaceBackupManifest;
  } catch {
    return { ok: false, errors: ['manifest.json is not valid JSON.'] };
  }
  if (manifest.format !== 'itlworkspace') {
    return { ok: false, errors: [`Unsupported backup format: "${manifest.format}".`] };
  }

  const workspaceRaw = await workspaceFile.async('string');
  const expectedWorkspaceSum = manifest.checksums['workspace.json'];
  if (expectedWorkspaceSum) {
    const actualSum = await computeSha256Hex(workspaceRaw);
    if (actualSum !== expectedWorkspaceSum) {
      errors.push('Checksum verification failed for workspace.json — archive may be tampered or corrupted.');
      return { ok: false, errors };
    }
  }

  let snapshot: WorkspaceSnapshot;
  try {
    snapshot = JSON.parse(workspaceRaw) as WorkspaceSnapshot;
  } catch {
    return { ok: false, errors: ['workspace.json is not valid JSON.'] };
  }

  if (!Array.isArray(snapshot.contentObjects) || !Array.isArray(snapshot.books)) {
    return { ok: false, errors: ['workspace.json is missing required repository collections.'] };
  }

  return { ok: true, snapshot, manifest, errors: [] };
}
