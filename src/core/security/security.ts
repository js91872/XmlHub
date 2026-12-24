/**
 * Security utilities for ITL XML Studio.
 * Enforces XXE prevention, XML bomb limits, path traversal protection,
 * safe ZIP extraction checks, and SVG/HTML sanitization.
 */

export interface SecurityCheckResult {
  safe: boolean;
  reasons: string[];
}

const MAX_XML_BYTES = 25 * 1024 * 1024; // 25 MB hard safety cap per component
const MAX_ENTITY_DECLS = 0;

/**
 * Inspects raw XML input before parsing to block XXE, DTD external entity
 * fetches, Billion Laughs entity expansion attacks, and unsafe XSLT/external refs.
 */
export function inspectXmlSecurity(xml: string): SecurityCheckResult {
  const reasons: string[] = [];

  if (xml.length > MAX_XML_BYTES) {
    reasons.push(`XML payload exceeds maximum permitted size (${MAX_XML_BYTES} bytes).`);
  }

  // Block DOCTYPE / ENTITY / SYSTEM / PUBLIC declarations that enable XXE or entity bombs
  if (/<!\s*ENTITY\b/i.test(xml)) {
    const count = (xml.match(/<!\s*ENTITY\b/gi) ?? []).length;
    if (count > MAX_ENTITY_DECLS) {
      reasons.push(`Blocked ${count} <!ENTITY> declaration(s) to prevent XXE / entity-expansion attacks.`);
    }
  }

  if (/<!\s*DOCTYPE\b[^>]*\b(SYSTEM|PUBLIC)\b/i.test(xml)) {
    reasons.push('Blocked external DTD reference (<!DOCTYPE ... SYSTEM/PUBLIC>) for XXE protection.');
  }

  if (/<!\s*DOCTYPE\b[^>]*\[/i.test(xml)) {
    reasons.push('Blocked internal DTD subset to prevent entity-expansion bombs.');
  }

  // Block unsafe XSLT / external filesystem or network document access
  if (/xsl:result-document|document\s*\(\s*['"](?:file|https?|ftp):/i.test(xml)) {
    reasons.push('Blocked unsafe XSLT external document or filesystem directive.');
  }

  if (/xi:include\b/i.test(xml)) {
    reasons.push('Blocked XInclude directive; use repository references instead.');
  }

  // Block script tags inside XML content
  if (/<\s*script\b/i.test(xml)) {
    reasons.push('Blocked <script> element inside XML payload.');
  }

  // Check for excessive nesting depth (stack exhaustion guard)
  let maxDepth = 0;
  let depth = 0;
  const tagRegex = /<\/?([A-Za-z_][\w:.-]*)(?:\s[^>]*)?(\/?)>/g;
  let m: RegExpExecArray | null;
  while ((m = tagRegex.exec(xml)) !== null) {
    const full = m[0];
    if (full.startsWith('</')) {
      depth = Math.max(0, depth - 1);
    } else if (m[2] !== '/') {
      depth += 1;
      if (depth > maxDepth) maxDepth = depth;
      if (depth > 200) {
        reasons.push('XML nesting depth exceeds maximum safety limit (200 levels).');
        break;
      }
    }
  }

  return { safe: reasons.length === 0, reasons };
}

/**
 * Prevents directory traversal attacks (`../`, leading slashes, null bytes, Windows drive paths).
 */
export function validateSafePath(entryPath: string): SecurityCheckResult {
  const reasons: string[] = [];
  if (!entryPath || typeof entryPath !== 'string') {
    reasons.push('Empty or invalid file path.');
    return { safe: false, reasons };
  }
  if (entryPath.includes('\0')) {
    reasons.push('Path contains null byte.');
  }
  const normalized = entryPath.replace(/\\/g, '/');
  if (normalized.startsWith('/') || /^[A-Za-z]:/.test(normalized)) {
    reasons.push(`Absolute path rejected: "${entryPath}".`);
  }
  const segments = normalized.split('/');
  if (segments.some((s) => s === '..')) {
    reasons.push(`Path traversal sequence ("..") rejected: "${entryPath}".`);
  }
  return { safe: reasons.length === 0, reasons };
}

/**
 * Validates archive metadata before extraction to prevent Zip Slip and Zip Bomb attacks.
 */
export function validateArchiveEntries(
  entries: { name: string; uncompressedSize: number }[],
  maxTotalBytes = 200 * 1024 * 1024,
  maxEntries = 5000,
): SecurityCheckResult {
  const reasons: string[] = [];
  if (entries.length > maxEntries) {
    reasons.push(`Archive contains ${entries.length} entries (max ${maxEntries}).`);
  }
  let total = 0;
  for (const entry of entries) {
    const pathCheck = validateSafePath(entry.name);
    if (!pathCheck.safe) {
      reasons.push(...pathCheck.reasons);
    }
    if (entry.uncompressedSize < 0) {
      reasons.push(`Invalid negative size for "${entry.name}".`);
    }
    total += Math.max(0, entry.uncompressedSize);
    if (total > maxTotalBytes) {
      reasons.push(`Archive uncompressed size exceeds safety cap (${maxTotalBytes} bytes).`);
      break;
    }
  }
  return { safe: reasons.length === 0, reasons };
}

/**
 * Sanitizes imported SVG markup to remove active scripts, event handlers,
 * foreignObject HTML embeddings, and javascript:/data:text/html URIs.
 */
export function sanitizeSvg(rawSvg: string): { sanitized: string; removedCount: number } {
  let removedCount = 0;
  let output = rawSvg;

  // Strip DTD / ENTITY / XML processing instructions that aren't xml declaration
  output = output.replace(/<!\s*DOCTYPE[\s\S]*?>/gi, () => {
    removedCount += 1;
    return '';
  });
  output = output.replace(/<!\s*ENTITY[\s\S]*?>/gi, () => {
    removedCount += 1;
    return '';
  });

  // Remove dangerous elements
  const dangerousTags = ['script', 'foreignObject', 'iframe', 'object', 'embed', 'link', 'meta', 'style'];
  for (const tag of dangerousTags) {
    const pairRe = new RegExp(`<\\s*${tag}\\b[\\s\\S]*?<\\/\\s*${tag}\\s*>`, 'gi');
    const selfRe = new RegExp(`<\\s*${tag}\\b[^>]*\\/?>`, 'gi');
    output = output.replace(pairRe, () => {
      removedCount += 1;
      return '';
    });
    output = output.replace(selfRe, () => {
      removedCount += 1;
      return '';
    });
  }

  // Remove on* event handler attributes
  output = output.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, () => {
    removedCount += 1;
    return '';
  });

  // Remove javascript:, vbscript:, data:text/html in href / xlink:href / src
  output = output.replace(
    /\s+(?:xlink:)?(?:href|src)\s*=\s*("(?:\s*(?:javascript|vbscript):|\s*data:text\/html)[^"]*"|'(?:\s*(?:javascript|vbscript):|\s*data:text\/html)[^']*')/gi,
    () => {
      removedCount += 1;
      return '';
    },
  );

  // Strip external http(s) url() references inside SVG attributes
  output = output.replace(/url\(\s*['"]?https?:\/\/[^)]+\)/gi, () => {
    removedCount += 1;
    return 'none';
  });

  return { sanitized: output.trim(), removedCount };
}

/**
 * Sanitizes pasted/imported HTML snippets into safe plain-structured HTML.
 */
export function sanitizeHtml(rawHtml: string): string {
  let out = rawHtml;
  const blocked = ['script', 'style', 'iframe', 'object', 'embed', 'form', 'input', 'button', 'meta', 'link'];
  for (const tag of blocked) {
    out = out.replace(new RegExp(`<\\s*${tag}\\b[\\s\\S]*?<\\/\\s*${tag}\\s*>`, 'gi'), '');
    out = out.replace(new RegExp(`<\\s*${tag}\\b[^>]*\\/?>`, 'gi'), '');
  }
  out = out.replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  out = out.replace(/\s+style\s*=\s*(?:"[^"]*"|'[^']*')/gi, '');
  out = out.replace(/\s+(?:href|src)\s*=\s*("(?:\s*javascript:)[^"]*"|'(?:\s*javascript:)[^']*')/gi, '');
  return out;
}

/**
 * Escapes text for safe XML element content.
 */
export function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

/**
 * Escapes text for safe XML attribute values.
 */
export function escapeXmlAttr(value: string): string {
  return escapeXml(value).replace(/"/g, '&quot;').replace(/'/g, '&apos;');
}

/**
 * Escapes text for safe HTML output.
 */
export function escapeHtml(text: string): string {
  return escapeXml(text).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/**
 * Computes SHA-256 hex digest using Web Crypto API (with FNV-1a deterministic fallback
 * only for environments without SubtleCrypto).
 */
export async function computeSha256Hex(content: string | Uint8Array): Promise<string> {
  const bytes = typeof content === 'string' ? new TextEncoder().encode(content) : content;
  if (typeof globalThis.crypto !== 'undefined' && globalThis.crypto.subtle) {
    const buffer = new ArrayBuffer(bytes.byteLength);
    new Uint8Array(buffer).set(bytes);
    const hash = await globalThis.crypto.subtle.digest('SHA-256', buffer);
    return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, '0')).join('');
  }
  // Deterministic 256-bit fallback digest (clearly non-cryptographic)
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193;
  for (let i = 0; i < bytes.length; i += 1) {
    h1 ^= bytes[i];
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= bytes[i] ^ (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  return `fb-${h1.toString(16).padStart(8, '0')}${h2.toString(16).padStart(8, '0')}${bytes.length
    .toString(16)
    .padStart(8, '0')}`;
}
