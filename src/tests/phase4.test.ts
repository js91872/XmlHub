import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { parseXmlLossless, serializeXmlLossless } from '@/core/xml/ast';
import { xmlParaToPmDoc, pmDocToXmlChildren } from '@/core/editor/prosemirrorXml';
import { TauriSqliteRepositoryAdapter } from '@/core/services/repository';
import { DEFAULT_BRANDING } from '@/core/branding';

describe('Phase 4 — ProseMirror XML, Strict Native Persistence & Version Consistency', () => {
  it('round-trips mixed inline XML marks, xref, symbols & Unicode through ProseMirror losslessly', () => {
    const raw = `<para id="11111111-1111-4111-8111-000000000001" align="left">Tighten bolt to <b>45 Nm</b> ± 2° (see <xref target="ITL-CH-000001">Safety</xref>), verify <i>ROPS</i> <sup>2</sup>/<sub>a</sub> <u>seal</u>, DE: Überrollschutz, HI: सुरक्षा.</para>`;
    const parsed = parseXmlLossless(raw);
    expect(parsed.ok).toBe(true);
    const el = parsed.doc!.root!;

    const pmDoc = xmlParaToPmDoc(el);
    const out = pmDocToXmlChildren(pmDoc);
    expect(out.align).toBe('left');
    el.children = out.children;

    const xmlOut = serializeXmlLossless(parsed.doc!);
    expect(xmlOut).toContain('<b>45 Nm</b>');
    expect(xmlOut).toContain('<xref target="ITL-CH-000001">Safety</xref>');
    expect(xmlOut).toContain('<i>ROPS</i>');
    expect(xmlOut).toContain('<sup>2</sup>');
    expect(xmlOut).toContain('<sub>a</sub>');
    expect(xmlOut).toContain('<u>seal</u>');
    expect(xmlOut).toContain('± 2°');
    expect(xmlOut).toContain('Überrollschutz');
    expect(xmlOut).toContain('सुरक्षा');
    expect(xmlOut).not.toContain('<strong>');
    expect(xmlOut).not.toContain('<span');
  });

  it('TauriSqliteRepositoryAdapter fails loudly instead of silently falling back to localStorage', async () => {
    const adapter = new TauriSqliteRepositoryAdapter();
    await expect(adapter.loadWorkspace()).rejects.toThrow(/native runtime not detected/i);
  });

  it('keeps application version 0.4.0 consistent across package.json, Cargo.toml, tauri.conf.json, and branding', () => {
    const root = process.cwd();
    const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8')) as { version: string };
    const tauri = JSON.parse(fs.readFileSync(path.join(root, 'src-tauri/tauri.conf.json'), 'utf8')) as { version: string };
    const cargo = fs.readFileSync(path.join(root, 'src-tauri/Cargo.toml'), 'utf8');

    expect(pkg.version).toBe('0.5.0');
    expect(tauri.version).toBe('0.5.0');
    expect(cargo).toContain('version = "0.5.0"');
    expect(DEFAULT_BRANDING.version.startsWith('0.5.0')).toBe(true);
  });
});
