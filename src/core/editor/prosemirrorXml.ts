import { Schema, Node as PmNode, Fragment } from 'prosemirror-model';
import { XmlElementNode, XmlNode } from '@/core/xml/ast';
import { generateUuid } from '@/core/id/identity';

/**
 * Strict ITL Core XML ProseMirror Schema.
 * Maps directly to schema-valid XML elements (NO uncontrolled HTML storage):
 *   doc -> para+
 *   inline marks -> <b>, <i>, <u>, <sup>, <sub>, <term>, <xref target="..."/>
 */
export const ITL_PM_SCHEMA = new Schema({
  nodes: {
    doc: { content: 'paragraph+' },
    paragraph: {
      content: 'inline*',
      group: 'block',
      attrs: { id: { default: null }, align: { default: null } },
      parseDOM: [
        {
          tag: 'p',
          getAttrs: (dom) => ({
            id: (dom as HTMLElement).getAttribute('data-id') || null,
            align: (dom as HTMLElement).style.textAlign || null,
          }),
        },
      ],
      toDOM: (node) => [
        'p',
        {
          ...(node.attrs.id ? { 'data-id': node.attrs.id } : {}),
          ...(node.attrs.align ? { style: `text-align:${node.attrs.align}` } : {}),
        },
        0,
      ],
    },
    text: { group: 'inline' },
  },
  marks: {
    b: {
      parseDOM: [{ tag: 'b' }, { tag: 'strong' }, { style: 'font-weight=bold' }],
      toDOM: () => ['b', 0],
    },
    i: {
      parseDOM: [{ tag: 'i' }, { tag: 'em' }, { style: 'font-style=italic' }],
      toDOM: () => ['i', 0],
    },
    u: {
      parseDOM: [{ tag: 'u' }, { style: 'text-decoration=underline' }],
      toDOM: () => ['u', 0],
    },
    sup: {
      parseDOM: [{ tag: 'sup' }],
      toDOM: () => ['sup', 0],
    },
    sub: {
      parseDOM: [{ tag: 'sub' }],
      toDOM: () => ['sub', 0],
    },
    term: {
      parseDOM: [{ tag: 'span[data-itl-term]' }],
      toDOM: () => ['span', { 'data-itl-term': 'true', class: 'underline decoration-dotted decoration-steel-500' }, 0],
    },
    xref: {
      attrs: { target: { default: '' } },
      parseDOM: [
        {
          tag: 'a[data-itl-xref]',
          getAttrs: (dom) => ({ target: (dom as HTMLElement).getAttribute('data-itl-xref') || '' }),
        },
      ],
      toDOM: (mark) => [
        'a',
        {
          'data-itl-xref': mark.attrs.target,
          title: `Cross-reference → ${mark.attrs.target}`,
          class: 'text-navy-700 dark:text-steel-300 underline cursor-pointer',
        },
        0,
      ],
    },
  },
});

function xmlInlineToPmNodes(nodes: XmlNode[], activeMarks: readonly import('prosemirror-model').Mark[] = []): PmNode[] {
  const out: PmNode[] = [];
  for (const n of nodes) {
    if (n.kind === 'text') {
      if (n.value.length > 0) {
        out.push(ITL_PM_SCHEMA.text(n.value, activeMarks));
      }
    } else if (n.kind === 'element') {
      const markType = ITL_PM_SCHEMA.marks[n.name];
      if (markType) {
        const attrs =
          n.name === 'xref'
            ? { target: n.attributes.find((a) => a.name === 'target')?.value ?? '' }
            : undefined;
        const nextMark = markType.create(attrs);
        out.push(...xmlInlineToPmNodes(n.children, [...activeMarks, nextMark]));
      } else {
        // Fallback: preserve inner text safely without crashing ProseMirror
        const inner = xmlInlineToPmNodes(n.children, activeMarks);
        out.push(...inner);
      }
    }
  }
  return out;
}

export function xmlParaToPmDoc(el: XmlElementNode): PmNode {
  const inline = xmlInlineToPmNodes(el.children);
  const para = ITL_PM_SCHEMA.nodes.paragraph.create(
    {
      id: el.attributes.find((a) => a.name === 'id')?.value ?? generateUuid(),
      align: el.attributes.find((a) => a.name === 'align')?.value ?? null,
    },
    inline.length > 0 ? Fragment.fromArray(inline) : undefined,
  );
  return ITL_PM_SCHEMA.nodes.doc.create(null, [para]);
}

/**
 * Serializes a ProseMirror paragraph back into schema-valid XML inline nodes
 * (`<b>`, `<i>`, `<u>`, `<sup>`, `<sub>`, `<term>`, `<xref target="..."/>`),
 * preserving mixed content verbatim.
 */
export function pmDocToXmlChildren(doc: PmNode): { children: XmlNode[]; align: string | null } {
  const firstPara = doc.firstChild;
  if (!firstPara) return { children: [], align: null };

  const out: XmlNode[] = [];
  firstPara.forEach((child) => {
    if (!child.isText || !child.text) return;
    let current: XmlNode = { kind: 'text', value: child.text };
    // Wrap text in active inline XML mark elements (deterministic order)
    for (const mark of child.marks) {
      const name = mark.type.name;
      const attrs = name === 'xref' ? [{ name: 'target', value: String(mark.attrs.target ?? '') }] : [];
      current = { kind: 'element', name, attributes: attrs, children: [current] };
    }
    out.push(current);
  });

  // If multi-paragraph paste occurred in ProseMirror, join subsequent paragraphs cleanly with spaces
  if (doc.childCount > 1) {
    for (let i = 1; i < doc.childCount; i += 1) {
      const p = doc.child(i);
      const txt = p.textContent;
      if (txt) {
        out.push({ kind: 'text', value: `\n${txt}` });
      }
    }
  }

  return { children: out, align: (firstPara.attrs.align as string | null) ?? null };
}
