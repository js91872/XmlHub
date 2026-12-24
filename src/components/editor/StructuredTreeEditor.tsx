import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { parseXmlLossless, XmlNode } from '@/core/xml/ast';

function TreeNode({ node, depth }: { node: XmlNode; depth: number }) {
  const [open, setOpen] = useState(depth < 3);

  if (node.kind === 'text') {
    const trimmed = node.value.trim();
    if (!trimmed) return null;
    return (
      <div style={{ paddingLeft: depth * 16 }} className="py-0.5 text-[11.5px] text-slate-700 dark:text-slate-300 truncate">
        “{trimmed}”
      </div>
    );
  }
  if (node.kind === 'comment') {
    return (
      <div style={{ paddingLeft: depth * 16 }} className="py-0.5 font-mono text-[11px] xml-syntax-comment">
        &lt;!-- {node.value.trim()} --&gt;
      </div>
    );
  }
  if (node.kind === 'pi') {
    return (
      <div style={{ paddingLeft: depth * 16 }} className="py-0.5 font-mono text-[11px] text-purple-700 dark:text-purple-300">
        &lt;?{node.target} {node.data}?&gt;
      </div>
    );
  }
  if (node.kind === 'cdata') {
    return (
      <div style={{ paddingLeft: depth * 16 }} className="py-0.5 font-mono text-[11px] text-amber-700">
        &lt;![CDATA[{node.value.slice(0, 80)}]]&gt;
      </div>
    );
  }

  const hasChildren = node.children.some((c) => c.kind !== 'text' || c.value.trim().length > 0);
  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        style={{ paddingLeft: depth * 14 }}
        className="w-full flex items-center gap-1 py-1 px-2 text-left hover:bg-steel-100 dark:hover:bg-navy-800 rounded font-mono text-[11.5px]"
      >
        {hasChildren ? (
          open ? <ChevronDown className="w-3 h-3 text-slate-400 shrink-0" /> : <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
        ) : (
          <span className="w-3 shrink-0" />
        )}
        <span className="xml-syntax-tag font-semibold">&lt;{node.name}&gt;</span>
        {node.attributes.map((a) => (
          <span key={a.name} className="ml-1 text-[10.5px]">
            <span className="xml-syntax-attr">{a.name}</span>=<span className="xml-syntax-val">"{a.value.length > 20 ? `${a.value.slice(0, 18)}…` : a.value}"</span>
          </span>
        ))}
      </button>
      {open && node.children.map((c, i) => <TreeNode key={i} node={c} depth={depth + 1} />)}
    </div>
  );
}

export function StructuredTreeEditor({ xml }: { xml: string }) {
  const parsed = useMemo(() => parseXmlLossless(xml), [xml]);

  if (!parsed.ok || !parsed.doc?.root) {
    return <div className="p-6 text-xs text-red-600">Unable to display structured tree: XML contains syntax errors.</div>;
  }

  return (
    <div className="max-w-4xl mx-auto p-5">
      <div className="bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded p-3">
        <div className="text-[10.5px] text-slate-500 uppercase tracking-wider font-semibold px-2 pb-2 border-b border-steel-100 dark:border-navy-800 mb-2">
          Lossless XML AST Structure (namespaces, comments, PIs &amp; attribute order preserved)
        </div>
        {parsed.doc.declaration && (
          <div className="px-2 py-0.5 font-mono text-[11px] text-slate-400">{parsed.doc.declaration}</div>
        )}
        {parsed.doc.prolog.map((n, i) => <TreeNode key={`p-${i}`} node={n} depth={0} />)}
        <TreeNode node={parsed.doc.root} depth={0} />
        {parsed.doc.epilog.map((n, i) => <TreeNode key={`e-${i}`} node={n} depth={0} />)}
      </div>
    </div>
  );
}
