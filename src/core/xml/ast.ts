import { escapeXml, escapeXmlAttr, inspectXmlSecurity } from '@/core/security/security';

export type XmlNode =
  | XmlElementNode
  | XmlTextNode
  | XmlCommentNode
  | XmlProcessingInstructionNode
  | XmlCdataNode;

export interface XmlAttribute {
  name: string;
  value: string;
}

export interface XmlElementNode {
  kind: 'element';
  name: string;
  attributes: XmlAttribute[]; // Array preserves exact attribute order
  children: XmlNode[];
}

export interface XmlTextNode {
  kind: 'text';
  value: string;
}

export interface XmlCommentNode {
  kind: 'comment';
  value: string;
}

export interface XmlProcessingInstructionNode {
  kind: 'pi';
  target: string;
  data: string;
}

export interface XmlCdataNode {
  kind: 'cdata';
  value: string;
}

export interface XmlDocumentAst {
  declaration: string | null;
  prolog: XmlNode[];
  root: XmlElementNode | null;
  epilog: XmlNode[];
}

export interface XmlParseError {
  message: string;
  line: number;
  column: number;
}

export interface XmlParseResult {
  ok: boolean;
  doc: XmlDocumentAst | null;
  errors: XmlParseError[];
}

function lineColAt(source: string, index: number): { line: number; column: number } {
  let line = 1;
  let lastNl = -1;
  for (let i = 0; i < index && i < source.length; i += 1) {
    if (source.charCodeAt(i) === 10) {
      line += 1;
      lastNl = i;
    }
  }
  return { line, column: index - lastNl };
}

function decodeEntities(raw: string): string {
  return raw
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(Number.parseInt(dec, 10)))
    .replace(/&amp;/g, '&');
}

/**
 * Lossless, XXE-safe pure TypeScript XML parser preserving:
 * - XML declaration
 * - Namespaces & prefixes
 * - Attribute ordering
 * - Comments & processing instructions
 * - CDATA sections
 * - Mixed content
 * - Unknown custom elements (never silently dropped)
 */
export function parseXmlLossless(source: string): XmlParseResult {
  const security = inspectXmlSecurity(source);
  if (!security.safe) {
    return {
      ok: false,
      doc: null,
      errors: security.reasons.map((message) => ({ message, line: 1, column: 1 })),
    };
  }

  const trimmed = source.replace(/^\uFEFF/, '');
  const len = trimmed.length;
  let pos = 0;
  let declaration: string | null = null;
  const prolog: XmlNode[] = [];
  const epilog: XmlNode[] = [];
  const errors: XmlParseError[] = [];
  const stack: XmlElementNode[] = [];
  let root: XmlElementNode | null = null;

  const pushNode = (node: XmlNode) => {
    if (stack.length > 0) {
      stack[stack.length - 1].children.push(node);
    } else if (!root) {
      if (node.kind === 'element') {
        root = node;
      } else {
        prolog.push(node);
      }
    } else if (node.kind === 'element') {
      const lc = lineColAt(trimmed, pos);
      errors.push({ message: `Multiple root elements detected: <${node.name}>.`, ...lc });
    } else {
      epilog.push(node);
    }
  };

  while (pos < len) {
    const lt = trimmed.indexOf('<', pos);
    if (lt === -1) {
      const text = trimmed.slice(pos);
      if (text.length > 0) {
        if (stack.length > 0) {
          stack[stack.length - 1].children.push({ kind: 'text', value: decodeEntities(text) });
        } else if (text.trim().length > 0) {
          const lc = lineColAt(trimmed, pos);
          errors.push({ message: 'Unexpected text outside root element.', ...lc });
        }
      }
      break;
    }

    if (lt > pos) {
      const text = trimmed.slice(pos, lt);
      if (stack.length > 0) {
        stack[stack.length - 1].children.push({ kind: 'text', value: decodeEntities(text) });
      } else if (text.trim().length > 0) {
        const lc = lineColAt(trimmed, pos);
        errors.push({ message: 'Unexpected text outside root element.', ...lc });
      }
      pos = lt;
    }

    // Comment
    if (trimmed.startsWith('<!--', pos)) {
      const end = trimmed.indexOf('-->', pos + 4);
      if (end === -1) {
        errors.push({ message: 'Unterminated XML comment.', ...lineColAt(trimmed, pos) });
        break;
      }
      pushNode({ kind: 'comment', value: trimmed.slice(pos + 4, end) });
      pos = end + 3;
      continue;
    }

    // CDATA
    if (trimmed.startsWith('<![CDATA[', pos)) {
      const end = trimmed.indexOf(']]>', pos + 9);
      if (end === -1) {
        errors.push({ message: 'Unterminated CDATA section.', ...lineColAt(trimmed, pos) });
        break;
      }
      pushNode({ kind: 'cdata', value: trimmed.slice(pos + 9, end) });
      pos = end + 3;
      continue;
    }

    // Processing Instruction / XML declaration
    if (trimmed.startsWith('<?', pos)) {
      const end = trimmed.indexOf('?>', pos + 2);
      if (end === -1) {
        errors.push({ message: 'Unterminated processing instruction.', ...lineColAt(trimmed, pos) });
        break;
      }
      const inner = trimmed.slice(pos + 2, end);
      if (inner.startsWith('xml') && (inner.length === 3 || /\s/.test(inner[3]))) {
        declaration = `<?${inner}?>`;
      } else {
        const ws = inner.search(/\s/);
        const target = ws === -1 ? inner : inner.slice(0, ws);
        const data = ws === -1 ? '' : inner.slice(ws + 1);
        pushNode({ kind: 'pi', target, data });
      }
      pos = end + 2;
      continue;
    }

    // Closing tag
    if (trimmed.startsWith('</', pos)) {
      const gt = trimmed.indexOf('>', pos + 2);
      if (gt === -1) {
        errors.push({ message: 'Unterminated closing tag.', ...lineColAt(trimmed, pos) });
        break;
      }
      const closeName = trimmed.slice(pos + 2, gt).trim();
      const top = stack[stack.length - 1];
      if (!top) {
        errors.push({ message: `Unexpected closing tag </${closeName}>.`, ...lineColAt(trimmed, pos) });
      } else if (top.name !== closeName) {
        errors.push({
          message: `Mismatched closing tag: expected </${top.name}>, found </${closeName}>.`,
          ...lineColAt(trimmed, pos),
        });
        // Attempt graceful recovery by popping if ancestor matches
        const idx = stack.map((n) => n.name).lastIndexOf(closeName);
        if (idx >= 0) {
          stack.length = idx;
        }
      } else {
        stack.pop();
      }
      pos = gt + 1;
      continue;
    }

    // Opening or self-closing tag
    let cursor = pos + 1;
    const nameMatch = /^[A-Za-z_][\w:.-]*/.exec(trimmed.slice(cursor));
    if (!nameMatch) {
      errors.push({ message: 'Malformed XML start tag.', ...lineColAt(trimmed, pos) });
      break;
    }
    const tagName = nameMatch[0];
    cursor += tagName.length;

    const attributes: XmlAttribute[] = [];
    const seenAttrs = new Set<string>();
    let selfClosing = false;

    while (cursor < len) {
      while (cursor < len && /\s/.test(trimmed[cursor])) cursor += 1;
      if (cursor >= len) {
        errors.push({ message: `Unterminated start tag <${tagName}>.`, ...lineColAt(trimmed, pos) });
        break;
      }
      if (trimmed.startsWith('/>', cursor)) {
        selfClosing = true;
        cursor += 2;
        break;
      }
      if (trimmed[cursor] === '>') {
        cursor += 1;
        break;
      }
      const attrNameMatch = /^[A-Za-z_][\w:.-]*/.exec(trimmed.slice(cursor));
      if (!attrNameMatch) {
        errors.push({ message: `Invalid attribute syntax in <${tagName}>.`, ...lineColAt(trimmed, cursor) });
        cursor += 1;
        continue;
      }
      const attrName = attrNameMatch[0];
      cursor += attrName.length;
      while (cursor < len && /\s/.test(trimmed[cursor])) cursor += 1;
      if (trimmed[cursor] !== '=') {
        errors.push({ message: `Missing "=" for attribute "${attrName}" in <${tagName}>.`, ...lineColAt(trimmed, cursor) });
        continue;
      }
      cursor += 1;
      while (cursor < len && /\s/.test(trimmed[cursor])) cursor += 1;
      const quote = trimmed[cursor];
      if (quote !== '"' && quote !== "'") {
        errors.push({ message: `Expected quoted value for attribute "${attrName}".`, ...lineColAt(trimmed, cursor) });
        continue;
      }
      cursor += 1;
      const endQuote = trimmed.indexOf(quote, cursor);
      if (endQuote === -1) {
        errors.push({ message: `Unterminated attribute value for "${attrName}".`, ...lineColAt(trimmed, cursor) });
        break;
      }
      const rawVal = trimmed.slice(cursor, endQuote);
      if (seenAttrs.has(attrName)) {
        errors.push({ message: `Duplicate attribute "${attrName}" on <${tagName}>.`, ...lineColAt(trimmed, cursor) });
      } else {
        seenAttrs.add(attrName);
        attributes.push({ name: attrName, value: decodeEntities(rawVal) });
      }
      cursor = endQuote + 1;
    }

    const elem: XmlElementNode = { kind: 'element', name: tagName, attributes, children: [] };
    pushNode(elem);
    if (!selfClosing) {
      stack.push(elem);
    }
    pos = cursor;
  }

  while (stack.length > 0) {
    const unclosed = stack.pop()!;
    errors.push({ message: `Unclosed element <${unclosed.name}>.`, line: 1, column: 1 });
  }

  if (!root && errors.length === 0) {
    errors.push({ message: 'XML document has no root element.', line: 1, column: 1 });
  }

  return {
    ok: errors.length === 0 && root !== null,
    doc: root ? { declaration, prolog, root, epilog } : null,
    errors,
  };
}

function serializeNode(node: XmlNode): string {
  switch (node.kind) {
    case 'text':
      return escapeXml(node.value);
    case 'comment':
      return `<!--${node.value}-->`;
    case 'cdata':
      return `<![CDATA[${node.value}]]>`;
    case 'pi':
      return node.data ? `<?${node.target} ${node.data}?>` : `<?${node.target}?>`;
    case 'element': {
      const attrs = node.attributes
        .map((a) => ` ${a.name}="${escapeXmlAttr(a.value)}"`)
        .join('');
      if (node.children.length === 0) {
        return `<${node.name}${attrs}/>`;
      }
      return `<${node.name}${attrs}>${node.children.map(serializeNode).join('')}</${node.name}>`;
    }
  }
}

export function serializeXmlLossless(doc: XmlDocumentAst): string {
  const parts: string[] = [];
  if (doc.declaration) parts.push(doc.declaration);
  for (const n of doc.prolog) parts.push(serializeNode(n));
  if (doc.root) parts.push(serializeNode(doc.root));
  for (const n of doc.epilog) parts.push(serializeNode(n));
  return parts.join('\n');
}

function hasElementChildren(el: XmlElementNode): boolean {
  return el.children.some((c) => c.kind === 'element');
}

function isInlineOnly(el: XmlElementNode): boolean {
  const inlineNames = new Set(['b', 'i', 'u', 'sup', 'sub', 'term', 'varref', 'xref']);
  return el.children.every((c) => c.kind === 'text' || (c.kind === 'element' && inlineNames.has(c.name)));
}

function formatNode(node: XmlNode, indent: string, depth: number): string {
  const pad = indent.repeat(depth);
  switch (node.kind) {
    case 'text':
      return escapeXml(node.value);
    case 'comment':
      return `${pad}<!--${node.value}-->`;
    case 'cdata':
      return `${pad}<![CDATA[${node.value}]]>`;
    case 'pi':
      return `${pad}${node.data ? `<?${node.target} ${node.data}?>` : `<?${node.target}?>`}`;
    case 'element': {
      const attrs = node.attributes
        .map((a) => ` ${a.name}="${escapeXmlAttr(a.value)}"`)
        .join('');
      if (node.children.length === 0) {
        return `${pad}<${node.name}${attrs}/>`;
      }
      if (!hasElementChildren(node) || isInlineOnly(node)) {
        const inner = node.children
          .map((c) => (c.kind === 'element' ? serializeNode(c) : c.kind === 'text' ? escapeXml(c.value) : serializeNode(c)))
          .join('');
        return `${pad}<${node.name}${attrs}>${inner}</${node.name}>`;
      }
      const lines = node.children
        .filter((c) => !(c.kind === 'text' && c.value.trim() === ''))
        .map((c) => (c.kind === 'text' ? `${indent.repeat(depth + 1)}${escapeXml(c.value.trim())}` : formatNode(c, indent, depth + 1)));
      return `${pad}<${node.name}${attrs}>\n${lines.join('\n')}\n${pad}</${node.name}>`;
    }
  }
}

export function formatXml(source: string, indent = '  '): { ok: boolean; formatted: string; errors: XmlParseError[] } {
  const parsed = parseXmlLossless(source);
  if (!parsed.ok || !parsed.doc) {
    return { ok: false, formatted: source, errors: parsed.errors };
  }
  const parts: string[] = [];
  if (parsed.doc.declaration) parts.push(parsed.doc.declaration);
  for (const n of parsed.doc.prolog) {
    if (n.kind === 'text' && n.value.trim() === '') continue;
    parts.push(formatNode(n, indent, 0));
  }
  if (parsed.doc.root) parts.push(formatNode(parsed.doc.root, indent, 0));
  for (const n of parsed.doc.epilog) {
    if (n.kind === 'text' && n.value.trim() === '') continue;
    parts.push(formatNode(n, indent, 0));
  }
  return { ok: true, formatted: parts.join('\n'), errors: [] };
}

export function getAttr(el: XmlElementNode, name: string): string | undefined {
  return el.attributes.find((a) => a.name === name)?.value;
}

export function setAttr(el: XmlElementNode, name: string, value: string): void {
  const existing = el.attributes.find((a) => a.name === name);
  if (existing) {
    existing.value = value;
  } else {
    el.attributes.push({ name, value });
  }
}

export function getTextContent(node: XmlNode): string {
  switch (node.kind) {
    case 'text':
    case 'cdata':
      return node.value;
    case 'comment':
    case 'pi':
      return '';
    case 'element':
      return node.children.map(getTextContent).join('');
  }
}

export function findChildElements(el: XmlElementNode, name?: string): XmlElementNode[] {
  return el.children.filter(
    (c): c is XmlElementNode => c.kind === 'element' && (name === undefined || c.name === name),
  );
}

export function findFirstChild(el: XmlElementNode, name: string): XmlElementNode | undefined {
  return el.children.find((c): c is XmlElementNode => c.kind === 'element' && c.name === name);
}

export function extractPlainTextFromXml(xml: string): string {
  const parsed = parseXmlLossless(xml);
  if (!parsed.doc?.root) {
    return xml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  const collect = (node: XmlNode): string => {
    if (node.kind === 'text' || node.kind === 'cdata') return node.value;
    if (node.kind === 'element') {
      const inner = node.children.map(collect).join(' ');
      return ` ${inner} `;
    }
    return '';
  };
  return collect(parsed.doc.root).replace(/\s+/g, ' ').trim();
}

export function replaceElementVariables(xml: string, variables: Record<string, string>): string {
  return xml.replace(/<varref\s+name="([^"]+)"\s*(?:\/>|>[^<]*<\/varref>)/g, (match, name: string) => {
    const val = variables[name];
    return val !== undefined ? escapeXml(val) : match;
  }).replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (match, name: string) => {
    const val = variables[name];
    return val !== undefined ? escapeXml(val) : match;
  });
}

export function walkElements(el: XmlElementNode, visitor: (node: XmlElementNode, depth: number) => void, depth = 0): void {
  visitor(el, depth);
  for (const child of el.children) {
    if (child.kind === 'element') {
      walkElements(child, visitor, depth + 1);
    }
  }
}

export function isKnownElementName(name: string, allowed: Set<string>): boolean {
  return allowed.has(name);
}
