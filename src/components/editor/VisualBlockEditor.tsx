import React, { useMemo, useState } from 'react';
import {
  ArrowUp,
  ArrowDown,
  Trash2,
  Plus,
  AlertTriangle,
  AlertOctagon,
  ShieldAlert,
  Info,
  Table2,
  ListOrdered,
  Image as ImageIcon,
  FileCode2,
  Lock,
  Search,
} from 'lucide-react';
import {
  findChildElements,
  findFirstChild,
  getAttr,
  getTextContent,
  parseXmlLossless,
  serializeXmlLossless,
  setAttr,
  XmlElementNode,
  XmlNode,
} from '@/core/xml/ast';
import { canInsertChild, ITL_CORE_SCHEMA } from '@/core/xml/schema';
import { BLOCK_TEMPLATES } from '@/core/xml/templates';
import { generateUuid, SequenceAllocator } from '@/core/id/identity';
import { useStudioStore } from '@/store/useStudioStore';
import { SafetyLevel } from '@/types/domain';
import { cn, SafetyLevelBadge } from '@/components/common/ui';
import { ProseMirrorParaEditor } from './ProseMirrorParaEditor';

function setTextChild(el: XmlElementNode, text: string) {
  el.children = [{ kind: 'text', value: text }];
}

function ensureChild(el: XmlElementNode, tag: string, initialText = ''): XmlElementNode {
  let child = findFirstChild(el, tag);
  if (!child) {
    child = { kind: 'element', name: tag, attributes: [], children: initialText ? [{ kind: 'text', value: initialText }] : [] };
    el.children.push(child);
  }
  return child;
}

export function VisualBlockEditor({
  xml,
  objectId,
  objectCode,
  isApproved,
  revisionNumber,
  onChangeXml,
  onSwitchToXml,
}: {
  xml: string;
  objectId: string;
  objectCode: string;
  isApproved: boolean;
  revisionNumber: number;
  onChangeXml: (nextXml: string, note?: string) => void;
  onSwitchToXml: () => void;
}) {
  const assets = useStudioStore((s) => s.assets);
  const sequences = useStudioStore((s) => s.sequences);
  const activeBook = useStudioStore((s) => s.books.find((b) => b.id === s.activeBookId));
  const [showAddMenu, setShowAddMenu] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [insertAtIdx, setInsertAtIdx] = useState<number | null>(null);
  const [showFind, setShowFind] = useState(false);
  const [findTerm, setFindTerm] = useState('');
  const [replaceTerm, setReplaceTerm] = useState('');
  const [findMsg, setFindMsg] = useState('');
  const [nestingError, setNestingError] = useState('');

  const parsed = useMemo(() => parseXmlLossless(xml), [xml]);

  const mutateDoc = (mutator: (root: XmlElementNode) => void, note?: string) => {
    const fresh = parseXmlLossless(xml);
    if (!fresh.ok || !fresh.doc?.root) return;
    mutator(fresh.doc.root);
    onChangeXml(serializeXmlLossless(fresh.doc), note);
  };

  if (!parsed.ok || !parsed.doc?.root) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="p-4 bg-red-50 dark:bg-red-950/30 border border-red-300 dark:border-red-800 rounded space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-red-800 dark:text-red-300">
            <AlertOctagon className="w-4 h-4" /> XML Syntax Error — Visual Mode Paused
          </div>
          <p className="text-xs text-red-700 dark:text-red-200">
            To protect your content from silent data loss, Visual Author Mode is paused until the XML syntax error is fixed.
          </p>
          <ul className="text-xs font-mono text-red-700 dark:text-red-300 list-disc pl-5">
            {parsed.errors.map((e, i) => (
              <li key={i}>Line {e.line}: {e.message}</li>
            ))}
          </ul>
          <button
            type="button"
            onClick={onSwitchToXml}
            className="mt-2 px-3 py-1.5 text-xs font-medium bg-red-700 text-white rounded hover:bg-red-800"
          >
            Open XML Source Mode to Fix
          </button>
        </div>
      </div>
    );
  }

  const root = parsed.doc.root;
  const titleEl = findFirstChild(root, 'title');
  const titleText = titleEl ? getTextContent(titleEl) : '';
  const bodyChildren = root.children
    .map((node, idx) => ({ node, idx }))
    .filter(({ node }) => node.kind === 'element' && node.name !== 'title' && node.name !== 'meta') as {
      node: XmlElementNode;
      idx: number;
    }[];

  const moveChild = (arrayIdx: number, dir: -1 | 1) => {
    const pos = bodyChildren.findIndex((b) => b.idx === arrayIdx);
    const target = bodyChildren[pos + dir];
    if (pos === -1 || !target) return;
    mutateDoc((r) => {
      const a = r.children[arrayIdx];
      r.children[arrayIdx] = r.children[target.idx];
      r.children[target.idx] = a;
    }, 'Reordered block');
  };

  const removeChild = (arrayIdx: number) => {
    mutateDoc((r) => {
      r.children.splice(arrayIdx, 1);
    }, 'Removed block');
  };

  const insertBlockTemplate = (templateId: string, atArrayIdx?: number) => {
    const tpl = BLOCK_TEMPLATES.find((t) => t.id === templateId);
    if (!tpl) return;
    if (!canInsertChild(root.name, tpl.elementTag, ITL_CORE_SCHEMA)) {
      const allowed = ITL_CORE_SCHEMA.allowedChildren[root.name]?.join(', ') ?? 'none';
      setNestingError(`Cannot insert <${tpl.elementTag}> directly inside <${root.name}>. Allowed: ${allowed}.`);
      return;
    }
    setNestingError('');
    const alloc = new SequenceAllocator(sequences);
    const code = alloc.next(
      tpl.elementTag === 'safety'
        ? 'WRN'
        : tpl.elementTag === 'table'
          ? 'TBL'
          : tpl.elementTag === 'procedure'
            ? 'PRC'
            : tpl.elementTag === 'figure'
              ? 'FIG'
              : 'BLK',
    );
    const snippetXml = tpl.buildXml(code, assets[0]?.id);
    const snippetParsed = parseXmlLossless(snippetXml);
    if (!snippetParsed.ok || !snippetParsed.doc?.root) return;
    mutateDoc((r) => {
      if (atArrayIdx !== undefined && atArrayIdx >= 0 && atArrayIdx <= r.children.length) {
        r.children.splice(atArrayIdx, 0, snippetParsed.doc!.root!);
      } else {
        r.children.push(snippetParsed.doc!.root!);
      }
    }, `Inserted ${tpl.label}`);
    setShowAddMenu(false);
    setInsertAtIdx(null);
  };

  const handlePasteTableText = (text: string, atArrayIdx: number): boolean => {
    if (!text.includes('\t') || !text.includes('\n')) return false;
    const rows = text
      .trim()
      .split(/\r?\n/)
      .map((line) => line.split('\t').map((c) => c.trim()))
      .filter((r) => r.length >= 2);
    if (rows.length < 2) return false;
    const alloc = new SequenceAllocator(sequences);
    const code = alloc.next('TBL');
    const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const [head, ...body] = rows;
    const tblXml = `<table id="${generateUuid()}" code="${code}" repeat-header="true"><caption>Pasted Table</caption><thead><row>${head
      .map((c) => `<cell>${esc(c)}</cell>`)
      .join('')}</row></thead><tbody>${body
      .map((rw) => `<row>${rw.map((c) => `<cell>${esc(c)}</cell>`).join('')}</row>`)
      .join('')}</tbody></table>`;
    const parsedTbl = parseXmlLossless(tblXml);
    if (parsedTbl.ok && parsedTbl.doc?.root) {
      mutateDoc((r) => {
        r.children.splice(atArrayIdx + 1, 0, parsedTbl.doc!.root!);
      }, 'Pasted Excel/TSV table');
      return true;
    }
    return false;
  };

  const renderBlock = (el: XmlElementNode, childIdx: number, orderPos: number) => {
    const controls = (
      <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity absolute -top-2.5 right-2 flex items-center gap-0.5 bg-white dark:bg-navy-800 border border-steel-300 dark:border-navy-600 rounded shadow-sm px-1 py-0.5 z-10">
        <span className="text-[9.5px] font-mono text-slate-400 px-1">&lt;{el.name}&gt;</span>
        <button type="button" onClick={() => moveChild(childIdx, -1)} disabled={orderPos === 0} className="p-0.5 hover:bg-steel-100 dark:hover:bg-navy-700 rounded disabled:opacity-30" title="Move up"><ArrowUp className="w-3 h-3" /></button>
        <button type="button" onClick={() => moveChild(childIdx, 1)} disabled={orderPos === bodyChildren.length - 1} className="p-0.5 hover:bg-steel-100 dark:hover:bg-navy-700 rounded disabled:opacity-30" title="Move down"><ArrowDown className="w-3 h-3" /></button>
        <button type="button" onClick={() => removeChild(childIdx)} className="p-0.5 hover:bg-red-50 text-red-600 rounded" title="Delete block"><Trash2 className="w-3 h-3" /></button>
      </div>
    );

    if (el.name === 'para') {
      return (
        <div key={childIdx} className="group relative border border-transparent hover:border-steel-300 dark:hover:border-navy-600 rounded p-1.5 -mx-1.5 transition-colors">
          {controls}
          <ProseMirrorParaEditor
            element={el}
            onPasteTable={(plain) => handlePasteTableText(plain, childIdx)}
            onCommit={(children, align) => {
              mutateDoc((r) => {
                const target = r.children[childIdx];
                if (target?.kind === 'element') {
                  target.children = children;
                  if (align) setAttr(target, 'align', align);
                }
              });
            }}
          />
          {activeBook && getTextContent(el).includes('{{') && (
            <div className="text-[10px] text-steel-600 dark:text-steel-400 mt-0.5">
              Resolved preview: {getTextContent(el).replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (m, k) => activeBook.variables[k] ?? m)}
            </div>
          )}
        </div>
      );
    }

    if (el.name === 'safety') {
      const level = ((getAttr(el, 'level') ?? 'NOTE').toUpperCase()) as SafetyLevel;
      const hazardEl = findFirstChild(el, 'hazard');
      const conseqEl = findFirstChild(el, 'consequence');
      const avoidEl = findFirstChild(el, 'avoidance');
      const borderMap: Record<SafetyLevel, string> = {
        DANGER: 'border-safety-danger bg-red-50/70 dark:bg-red-950/20',
        WARNING: 'border-safety-warning bg-orange-50/70 dark:bg-orange-950/20',
        CAUTION: 'border-safety-caution bg-yellow-50/70 dark:bg-yellow-950/20',
        NOTICE: 'border-safety-notice bg-blue-50/70 dark:bg-blue-950/20',
        NOTE: 'border-safety-note bg-emerald-50/70 dark:bg-emerald-950/20',
        TIP: 'border-sky-600 bg-sky-50/70 dark:bg-sky-950/20',
      };
      const Icon = level === 'DANGER' ? AlertOctagon : level === 'WARNING' ? AlertTriangle : level === 'CAUTION' ? ShieldAlert : Info;
      return (
        <div key={childIdx} className={cn('group relative border-l-4 border rounded p-3 space-y-2', borderMap[level] ?? borderMap.NOTE)}>
          {controls}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Icon className="w-4 h-4 shrink-0" />
              <SafetyLevelBadge level={level} />
              <span className="text-[10px] font-mono text-slate-500">{getAttr(el, 'code') ?? ''}</span>
            </div>
            <select
              value={level}
              onChange={(e) => {
                const nextLvl = e.target.value;
                mutateDoc((r) => {
                  const t = r.children[childIdx];
                  if (t?.kind === 'element') setAttr(t, 'level', nextLvl);
                }, 'Changed safety signal word');
              }}
              className="text-[11px] px-1.5 py-0.5 border border-steel-300 dark:border-navy-600 rounded bg-white dark:bg-navy-900"
            >
              {(['DANGER', 'WARNING', 'CAUTION', 'NOTICE', 'NOTE', 'TIP'] as SafetyLevel[]).map((lv) => (
                <option key={lv} value={lv}>{lv}</option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5 text-xs">
            <label className="block">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Hazard:</span>
              <input
                value={hazardEl ? getTextContent(hazardEl) : ''}
                onChange={(e) => {
                  const v = e.target.value;
                  mutateDoc((r) => {
                    const t = r.children[childIdx];
                    if (t?.kind === 'element') setTextChild(ensureChild(t, 'hazard'), v);
                  });
                }}
                className="w-full mt-0.5 px-2 py-1 bg-white/80 dark:bg-navy-900/70 border border-steel-200 dark:border-navy-700 rounded"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Potential Consequence:</span>
              <input
                value={conseqEl ? getTextContent(conseqEl) : ''}
                onChange={(e) => {
                  const v = e.target.value;
                  mutateDoc((r) => {
                    const t = r.children[childIdx];
                    if (t?.kind === 'element') setTextChild(ensureChild(t, 'consequence'), v);
                  });
                }}
                placeholder="Optional consequence statement"
                className="w-full mt-0.5 px-2 py-1 bg-white/80 dark:bg-navy-900/70 border border-steel-200 dark:border-navy-700 rounded"
              />
            </label>
            <label className="block">
              <span className="font-semibold text-slate-700 dark:text-slate-200">Avoidance Instruction:</span>
              <input
                value={avoidEl ? getTextContent(avoidEl) : ''}
                onChange={(e) => {
                  const v = e.target.value;
                  mutateDoc((r) => {
                    const t = r.children[childIdx];
                    if (t?.kind === 'element') setTextChild(ensureChild(t, 'avoidance'), v);
                  });
                }}
                className="w-full mt-0.5 px-2 py-1 bg-white/80 dark:bg-navy-900/70 border border-steel-200 dark:border-navy-700 rounded"
              />
            </label>
          </div>
        </div>
      );
    }

    if (el.name === 'list') {
      const items = findChildElements(el, 'item');
      const isOrdered = getAttr(el, 'type') === 'ordered';
      return (
        <div key={childIdx} className="group relative border border-steel-200 dark:border-navy-700 rounded p-2.5 bg-steel-50/40 dark:bg-navy-950/30 space-y-1.5">
          {controls}
          <div className="flex items-center justify-between text-[10.5px] text-slate-500">
            <span>{isOrdered ? 'Ordered List' : 'Bullet List'}</span>
            <button
              type="button"
              onClick={() => mutateDoc((r) => {
                const t = r.children[childIdx];
                if (t?.kind === 'element') {
                  t.children.push({ kind: 'element', name: 'item', attributes: [], children: [{ kind: 'text', value: 'New list item' }] });
                }
              })}
              className="text-navy-700 dark:text-steel-300 hover:underline flex items-center gap-0.5"
            >
              <Plus className="w-3 h-3" /> Add Item
            </button>
          </div>
          {items.map((it, i) => (
            <div key={i} className="flex items-center gap-2">
              <span className="text-xs font-mono text-slate-500 w-4 text-right">{isOrdered ? `${i + 1}.` : '•'}</span>
              <input
                value={getTextContent(it)}
                onChange={(e) => {
                  const v = e.target.value;
                  mutateDoc((r) => {
                    const t = r.children[childIdx];
                    if (t?.kind === 'element') {
                      const listItems = findChildElements(t, 'item');
                      if (listItems[i]) setTextChild(listItems[i], v);
                    }
                  });
                }}
                className="flex-1 px-2 py-1 text-xs bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-700 rounded"
              />
              <button
                type="button"
                onClick={() => mutateDoc((r) => {
                  const t = r.children[childIdx];
                  if (t?.kind === 'element') {
                    const listItems = findChildElements(t, 'item');
                    if (listItems.length > 1) {
                      const target = listItems[i];
                      const idx = t.children.indexOf(target);
                      if (idx !== -1) t.children.splice(idx, 1);
                    }
                  }
                })}
                className="text-slate-400 hover:text-red-600"
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>
          ))}
        </div>
      );
    }

    if (el.name === 'procedure') {
      const pTitle = findFirstChild(el, 'title');
      const prereq = findFirstChild(el, 'prereq');
      const steps = findChildElements(el, 'step');
      return (
        <div key={childIdx} className="group relative border border-steel-300 dark:border-navy-700 rounded p-3 bg-steel-50/50 dark:bg-navy-950/30 space-y-2">
          {controls}
          <div className="flex items-center gap-2">
            <ListOrdered className="w-4 h-4 text-navy-700 dark:text-steel-300" />
            <input
              value={pTitle ? getTextContent(pTitle) : ''}
              placeholder="Procedure Title"
              onChange={(e) => {
                const v = e.target.value;
                mutateDoc((r) => {
                  const t = r.children[childIdx];
                  if (t?.kind === 'element') setTextChild(ensureChild(t, 'title'), v);
                });
              }}
              className="flex-1 font-semibold text-xs bg-transparent border-b border-transparent focus:border-navy-500 outline-none"
            />
            <button
              type="button"
              onClick={() => mutateDoc((r) => {
                const t = r.children[childIdx];
                if (t?.kind === 'element') {
                  t.children.push({
                    kind: 'element',
                    name: 'step',
                    attributes: [{ name: 'id', value: generateUuid() }],
                    children: [
                      { kind: 'element', name: 'action', attributes: [], children: [{ kind: 'text', value: 'Describe action.' }] },
                    ],
                  });
                }
              })}
              className="text-[11px] px-2 py-0.5 bg-navy-800 text-white rounded flex items-center gap-1"
            >
              <Plus className="w-3 h-3" /> Step
            </button>
          </div>
          {prereq && (
            <div className="text-xs flex items-center gap-2">
              <span className="font-semibold text-slate-600 dark:text-slate-400 shrink-0">Prerequisite:</span>
              <input
                value={getTextContent(prereq)}
                onChange={(e) => {
                  const v = e.target.value;
                  mutateDoc((r) => {
                    const t = r.children[childIdx];
                    if (t?.kind === 'element') setTextChild(ensureChild(t, 'prereq'), v);
                  });
                }}
                className="flex-1 px-2 py-0.5 bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-700 rounded text-xs"
              />
            </div>
          )}
          <div className="space-y-2">
            {steps.map((st, idx) => {
              const action = findFirstChild(st, 'action');
              const result = findFirstChild(st, 'result');
              return (
                <div key={idx} className="flex gap-2 items-start bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-700 rounded p-2">
                  <span className="w-5 h-5 rounded-full bg-navy-800 text-white text-[10px] font-bold flex items-center justify-center shrink-0 mt-0.5">
                    {idx + 1}
                  </span>
                  <div className="flex-1 space-y-1">
                    <input
                      value={action ? getTextContent(action) : ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        mutateDoc((r) => {
                          const t = r.children[childIdx];
                          if (t?.kind === 'element') {
                            const sts = findChildElements(t, 'step');
                            if (sts[idx]) setTextChild(ensureChild(sts[idx], 'action'), v);
                          }
                        });
                      }}
                      className="w-full text-xs outline-none bg-transparent"
                      placeholder="Primary action (one action per step)"
                    />
                    <input
                      value={result ? getTextContent(result) : ''}
                      onChange={(e) => {
                        const v = e.target.value;
                        mutateDoc((r) => {
                          const t = r.children[childIdx];
                          if (t?.kind === 'element') {
                            const sts = findChildElements(t, 'step');
                            if (sts[idx]) setTextChild(ensureChild(sts[idx], 'result'), v);
                          }
                        });
                      }}
                      className="w-full text-[11px] italic text-slate-500 outline-none bg-transparent"
                      placeholder="Expected result (optional)"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => mutateDoc((r) => {
                      const t = r.children[childIdx];
                      if (t?.kind === 'element') {
                        const sts = findChildElements(t, 'step');
                        if (sts.length > 1) {
                          const pos = t.children.indexOf(sts[idx]);
                          if (pos !== -1) t.children.splice(pos, 1);
                        }
                      }
                    })}
                    className="text-slate-400 hover:text-red-600"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (el.name === 'table') {
      const cap = findFirstChild(el, 'caption');
      const thead = findFirstChild(el, 'thead');
      const tbody = findFirstChild(el, 'tbody');
      const headRow = thead ? findChildElements(thead, 'row')[0] : undefined;
      const bodyRows = tbody ? findChildElements(tbody, 'row') : [];
      const colCount = headRow ? findChildElements(headRow, 'cell').length : (bodyRows[0] ? findChildElements(bodyRows[0], 'cell').length : 2);

      return (
        <div key={childIdx} className="group relative border border-steel-300 dark:border-navy-700 rounded p-2.5 bg-white dark:bg-navy-900 space-y-2">
          {controls}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-1">
              <Table2 className="w-3.5 h-3.5 text-navy-700 dark:text-steel-300" />
              <input
                value={cap ? getTextContent(cap) : ''}
                placeholder="Table caption…"
                onChange={(e) => {
                  const v = e.target.value;
                  mutateDoc((r) => {
                    const t = r.children[childIdx];
                    if (t?.kind === 'element') setTextChild(ensureChild(t, 'caption'), v);
                  });
                }}
                className="flex-1 text-xs font-semibold bg-transparent outline-none"
              />
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => mutateDoc((r) => {
                  const t = r.children[childIdx];
                  if (t?.kind !== 'element') return;
                  const tb = ensureChild(t, 'tbody');
                  tb.children.push({
                    kind: 'element',
                    name: 'row',
                    attributes: [],
                    children: Array.from({ length: colCount }, () => ({
                      kind: 'element' as const,
                      name: 'cell',
                      attributes: [],
                      children: [{ kind: 'text' as const, value: '' }],
                    })),
                  });
                })}
                className="px-1.5 py-0.5 text-[10.5px] border border-steel-300 dark:border-navy-600 rounded hover:bg-steel-50"
              >
                + Row
              </button>
              <button
                type="button"
                onClick={() => mutateDoc((r) => {
                  const t = r.children[childIdx];
                  if (t?.kind !== 'element') return;
                  const th = findFirstChild(t, 'thead');
                  if (th) {
                    findChildElements(th, 'row').forEach((rw) =>
                      rw.children.push({ kind: 'element', name: 'cell', attributes: [], children: [{ kind: 'text', value: 'Col' }] }),
                    );
                  }
                  const tb = findFirstChild(t, 'tbody');
                  if (tb) {
                    findChildElements(tb, 'row').forEach((rw) =>
                      rw.children.push({ kind: 'element', name: 'cell', attributes: [], children: [{ kind: 'text', value: '' }] }),
                    );
                  }
                })}
                className="px-1.5 py-0.5 text-[10.5px] border border-steel-300 dark:border-navy-600 rounded hover:bg-steel-50"
              >
                + Col
              </button>
              <button
                type="button"
                onClick={() => mutateDoc((r) => {
                  const t = r.children[childIdx];
                  if (t?.kind !== 'element') return;
                  const tb = findFirstChild(t, 'tbody');
                  if (tb && findChildElements(tb, 'row').length > 1) {
                    const last = findChildElements(tb, 'row').pop()!;
                    const pos = tb.children.indexOf(last);
                    if (pos !== -1) tb.children.splice(pos, 1);
                  }
                })}
                className="px-1.5 py-0.5 text-[10.5px] border border-steel-300 dark:border-navy-600 rounded hover:bg-red-50 text-red-700"
                title="Delete last body row"
              >
                − Row
              </button>
              <button
                type="button"
                onClick={() => mutateDoc((r) => {
                  const t = r.children[childIdx];
                  if (t?.kind !== 'element') return;
                  const tb = findFirstChild(t, 'tbody');
                  const firstRow = tb ? findChildElements(tb, 'row')[0] : undefined;
                  if (firstRow && findChildElements(firstRow, 'cell').length >= 2) {
                    const cells = findChildElements(firstRow, 'cell');
                    const curSpan = Number(getAttr(cells[0], 'colspan') ?? '1') || 1;
                    const nextSpan = Number(getAttr(cells[1], 'colspan') ?? '1') || 1;
                    setAttr(cells[0], 'colspan', String(curSpan + nextSpan));
                    const pos = firstRow.children.indexOf(cells[1]);
                    if (pos !== -1) firstRow.children.splice(pos, 1);
                  }
                })}
                className="px-1.5 py-0.5 text-[10.5px] border border-steel-300 dark:border-navy-600 rounded hover:bg-steel-50"
                title="Merge first two cells of row 1"
              >
                Merge
              </button>
              <label className="px-1.5 py-0.5 text-[10.5px] border border-steel-300 dark:border-navy-600 rounded hover:bg-steel-50 cursor-pointer" title="Import CSV into table">
                CSV
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={async (ev) => {
                    const file = ev.target.files?.[0];
                    if (!file) return;
                    const text = await file.text();
                    const parsedRows = text
                      .trim()
                      .split(/\r?\n/)
                      .map((line) => line.split(',').map((c) => c.trim().replace(/^"|"$/g, '')))
                      .filter((rw) => rw.length > 0);
                    if (parsedRows.length === 0) return;
                    mutateDoc((r) => {
                      const t = r.children[childIdx];
                      if (t?.kind !== 'element') return;
                      const [head, ...body] = parsedRows;
                      const mkRow = (vals: string[]): XmlElementNode => ({
                        kind: 'element',
                        name: 'row',
                        attributes: [],
                        children: vals.map((v) => ({
                          kind: 'element',
                          name: 'cell',
                          attributes: [],
                          children: [{ kind: 'text', value: v }],
                        })),
                      });
                      const th = ensureChild(t, 'thead');
                      th.children = [mkRow(head)];
                      const tb = ensureChild(t, 'tbody');
                      tb.children = (body.length ? body : [head]).map(mkRow);
                    }, 'Imported CSV table');
                    ev.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              {headRow && (
                <thead>
                  <tr>
                    {findChildElements(headRow, 'cell').map((cell, ci) => (
                      <th key={ci} className="bg-navy-900 text-white border border-navy-800 p-0">
                        <input
                          value={getTextContent(cell)}
                          onChange={(e) => {
                            const v = e.target.value;
                            mutateDoc((r) => {
                              const t = r.children[childIdx];
                              if (t?.kind !== 'element') return;
                              const hr = findFirstChild(findFirstChild(t, 'thead')!, 'row');
                              const c = hr ? findChildElements(hr, 'cell')[ci] : undefined;
                              if (c) setTextChild(c, v);
                            });
                          }}
                          className="w-full px-2 py-1 bg-transparent text-white font-semibold outline-none"
                        />
                      </th>
                    ))}
                  </tr>
                </thead>
              )}
              <tbody>
                {bodyRows.map((rw, ri) => (
                  <tr key={ri}>
                    {findChildElements(rw, 'cell').map((cell, ci) => (
                      <td key={ci} className="border border-steel-300 dark:border-navy-700 p-0">
                        <input
                          value={getTextContent(cell)}
                          onChange={(e) => {
                            const v = e.target.value;
                            mutateDoc((r) => {
                              const t = r.children[childIdx];
                              if (t?.kind !== 'element') return;
                              const tb = findFirstChild(t, 'tbody');
                              const rEl = tb ? findChildElements(tb, 'row')[ri] : undefined;
                              const c = rEl ? findChildElements(rEl, 'cell')[ci] : undefined;
                              if (c) setTextChild(c, v);
                            });
                          }}
                          className="w-full px-2 py-1 bg-transparent outline-none"
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    if (el.name === 'figure') {
      const assetId = getAttr(el, 'asset-id') ?? '';
      const asset = assets.find((a) => a.id === assetId);
      const cap = findFirstChild(el, 'caption');
      return (
        <div key={childIdx} className="group relative border border-steel-300 dark:border-navy-700 rounded p-3 bg-steel-50/40 dark:bg-navy-950/30 space-y-2">
          {controls}
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="flex items-center gap-1.5 font-medium text-navy-900 dark:text-slate-100">
              <ImageIcon className="w-3.5 h-3.5" /> Figure Asset
            </span>
            <select
              value={assetId}
              onChange={(e) => {
                const nextId = e.target.value;
                mutateDoc((r) => {
                  const t = r.children[childIdx];
                  if (t?.kind === 'element') setAttr(t, 'asset-id', nextId);
                }, 'Changed figure asset');
              }}
              className="text-xs px-2 py-0.5 border border-steel-300 dark:border-navy-600 rounded bg-white dark:bg-navy-900 max-w-xs"
            >
              {assets.map((a) => (
                <option key={a.id} value={a.id}>{a.code} — {a.title}</option>
              ))}
            </select>
          </div>
          {asset ? (
            <div className="flex justify-center bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded p-2">
              <img src={asset.dataUrl} alt={asset.title} className="max-h-56 object-contain" />
            </div>
          ) : (
            <div className="p-4 text-center text-xs text-red-600 border border-dashed border-red-300 rounded">
              Missing asset reference: {assetId}
            </div>
          )}
          <input
            value={cap ? getTextContent(cap) : ''}
            onChange={(e) => {
              const v = e.target.value;
              mutateDoc((r) => {
                const t = r.children[childIdx];
                if (t?.kind === 'element') setTextChild(ensureChild(t, 'caption'), v);
              });
            }}
            placeholder="Figure caption…"
            className="w-full px-2 py-1 text-xs font-medium text-center border border-steel-200 dark:border-navy-700 rounded bg-white dark:bg-navy-900"
          />
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 pt-1">
            <label className="flex items-center gap-1.5">
              <span>Size:</span>
              <input
                type="range"
                min={25}
                max={100}
                step={5}
                value={Number(getAttr(el, 'width-pct') ?? '85') || 85}
                onChange={(e) => {
                  const pct = e.target.value;
                  mutateDoc((r) => {
                    const t = r.children[childIdx];
                    if (t?.kind === 'element') setAttr(t, 'width-pct', pct);
                  }, 'Resized figure');
                }}
              />
              <span className="font-mono w-9">{getAttr(el, 'width-pct') ?? '85'}%</span>
            </label>
            <div className="flex items-center gap-1">
              <span>Align:</span>
              {(['left', 'center', 'right'] as const).map((al) => (
                <button
                  key={al}
                  type="button"
                  onClick={() => mutateDoc((r) => {
                    const t = r.children[childIdx];
                    if (t?.kind === 'element') setAttr(t, 'align', al);
                  }, 'Aligned figure')}
                  className={cn(
                    'px-1.5 py-0.5 border rounded capitalize',
                    (getAttr(el, 'align') ?? 'center') === al
                      ? 'bg-navy-800 text-white border-navy-800'
                      : 'border-steel-300 dark:border-navy-700',
                  )}
                >
                  {al}
                </button>
              ))}
            </div>
          </div>
        </div>
      );
    }

    // Fallback for preserved custom / unknown XML elements — NEVER silently dropped!
    return (
      <div key={childIdx} className="group relative border border-dashed border-steel-400 dark:border-navy-600 rounded p-2.5 bg-steel-50 dark:bg-navy-950/50 text-xs">
        {controls}
        <div className="flex items-center justify-between mb-1">
          <span className="font-mono text-[10.5px] font-semibold text-steel-700 dark:text-steel-300">
            Preserved XML Element: &lt;{el.name}&gt;
          </span>
          <button type="button" onClick={onSwitchToXml} className="text-[10.5px] text-navy-700 dark:text-steel-300 hover:underline flex items-center gap-1">
            <FileCode2 className="w-3 h-3" /> Edit in XML Mode
          </button>
        </div>
        <div className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-3 font-mono">
          {getTextContent(el).trim() || '(empty / structured children)'}
        </div>
      </div>
    );
  };

  const replaceInTextNodes = (nodes: XmlNode[], needle: string, repl: string): number => {
    let count = 0;
    for (const n of nodes) {
      if (n.kind === 'text' && n.value.includes(needle)) {
        const parts = n.value.split(needle);
        count += parts.length - 1;
        n.value = parts.join(repl);
      } else if (n.kind === 'element') {
        count += replaceInTextNodes(n.children, needle, repl);
      }
    }
    return count;
  };

  const handleFindReplace = () => {
    if (!findTerm) return;
    let total = 0;
    mutateDoc((r) => {
      total = replaceInTextNodes(r.children, findTerm, replaceTerm);
    }, `Replaced "${findTerm}"`);
    setFindMsg(total > 0 ? `Replaced ${total} occurrence(s).` : 'No matches found.');
  };

  return (
    <div className="max-w-3xl mx-auto py-5 px-6 space-y-4">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="text-slate-500">
          Rich-text <code className="font-mono">&lt;para&gt;</code> powered by ProseMirror XML (no HTML storage).
        </span>
        <button
          type="button"
          onClick={() => { setShowFind((v) => !v); setFindMsg(''); }}
          className="flex items-center gap-1 px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-white dark:bg-navy-900 hover:bg-steel-50"
        >
          <Search className="w-3 h-3" /> Find / Replace
        </button>
      </div>
      {showFind && (
        <div className="flex flex-wrap items-center gap-2 p-2 bg-white dark:bg-navy-900 border border-steel-300 dark:border-navy-700 rounded text-xs">
          <input
            value={findTerm}
            onChange={(e) => setFindTerm(e.target.value)}
            placeholder="Find in text…"
            className="px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-steel-50 dark:bg-navy-950 w-40"
          />
          <input
            value={replaceTerm}
            onChange={(e) => setReplaceTerm(e.target.value)}
            placeholder="Replace with…"
            className="px-2 py-1 border border-steel-300 dark:border-navy-700 rounded bg-steel-50 dark:bg-navy-950 w-40"
          />
          <button
            type="button"
            onClick={handleFindReplace}
            className="px-2.5 py-1 bg-navy-800 text-white rounded text-[11px]"
          >
            Replace All
          </button>
          {findMsg && <span className="text-[11px] text-slate-600 dark:text-slate-300">{findMsg}</span>}
        </div>
      )}
      {nestingError && (
        <div className="flex items-center justify-between gap-2 px-3 py-2 text-[11px] bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 rounded">
          <span>{nestingError}</span>
          <button type="button" onClick={() => setNestingError('')} className="underline text-[10.5px]">Dismiss</button>
        </div>
      )}
      {isApproved && (
        <div className="flex items-center gap-2 px-3 py-2 text-[11px] bg-navy-50 dark:bg-navy-800/80 border border-navy-200 dark:border-navy-600 text-navy-900 dark:text-steel-100 rounded">
          <Lock className="w-3.5 h-3.5 shrink-0" />
          <span>
            Viewing approved revision <strong>r{revisionNumber}</strong>. Editing will automatically branch a new <strong>Draft r{revisionNumber + 1}</strong> — released publications remain protected.
          </span>
        </div>
      )}

      {/* Document paper card (accepts drops from Component Palette) */}
      <div
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('application/x-itl-template')) {
            e.preventDefault();
            setDragOver(true);
          }
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          const tplId = e.dataTransfer.getData('application/x-itl-template');
          setDragOver(false);
          if (tplId) {
            e.preventDefault();
            insertBlockTemplate(tplId);
          }
        }}
        className={cn(
          'bg-white dark:bg-navy-900 border rounded shadow-sm p-6 space-y-2 transition-colors',
          dragOver
            ? 'border-navy-600 ring-2 ring-navy-300 dark:ring-steel-600 bg-navy-50/30'
            : 'border-steel-200 dark:border-navy-800',
        )}
      >
        <div className="border-b border-steel-200 dark:border-navy-700 pb-3">
          <div className="flex items-center gap-2 text-[10px] font-mono text-steel-500 mb-1">
            <span>{objectCode}</span>
            <span>•</span>
            <span>&lt;{root.name}&gt;</span>
            <span>•</span>
            <span>UUID: {objectId.slice(0, 8)}…</span>
          </div>
          <input
            value={titleText}
            onChange={(e) => {
              const v = e.target.value;
              mutateDoc((r) => {
                setTextChild(ensureChild(r, 'title'), v);
              }, 'Updated title');
            }}
            placeholder="Document / Section Title"
            className="w-full text-xl font-bold text-navy-900 dark:text-white bg-transparent outline-none"
          />
        </div>

        <div className="space-y-1">
          {bodyChildren.map(({ node, idx }, pos) => (
            <React.Fragment key={idx}>
              {renderBlock(node, idx, pos)}
              <div className="group/ins h-3 flex items-center justify-center relative">
                <button
                  type="button"
                  onClick={() => setInsertAtIdx(insertAtIdx === idx + 1 ? null : idx + 1)}
                  className="opacity-0 group-hover/ins:opacity-100 focus:opacity-100 text-[9.5px] px-2 py-0.2 bg-navy-50 dark:bg-navy-800 text-navy-700 dark:text-steel-200 border border-navy-200 dark:border-navy-600 rounded-full transition-opacity"
                >
                  + Insert here
                </button>
              </div>
              {insertAtIdx === idx + 1 && (
                <div className="p-2 bg-steel-50 dark:bg-navy-950 border border-steel-300 dark:border-navy-700 rounded flex flex-wrap gap-1">
                  {BLOCK_TEMPLATES.slice(0, 12).map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => insertBlockTemplate(tpl.id, idx + 1)}
                      className="text-[10.5px] px-2 py-0.5 rounded bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-700 hover:border-navy-600"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>
              )}
            </React.Fragment>
          ))}
          {bodyChildren.length === 0 && (
            <div className="text-center py-6 text-xs text-slate-400">
              Drag a block from the palette on the left or click "+ Insert Content Block" below.
            </div>
          )}
        </div>

        {/* Inline Insert Block Palette */}
        <div className="pt-3 border-t border-steel-100 dark:border-navy-800 relative">
          <button
            type="button"
            onClick={() => setShowAddMenu((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-navy-800 dark:text-steel-200 border border-dashed border-steel-400 dark:border-navy-600 rounded hover:bg-navy-50 dark:hover:bg-navy-800"
          >
            <Plus className="w-3.5 h-3.5" /> Insert Content Block
          </button>

          {showAddMenu && (
            <div className="mt-2 p-2.5 bg-steel-50 dark:bg-navy-950 border border-steel-300 dark:border-navy-700 rounded grid grid-cols-2 sm:grid-cols-3 gap-1.5">
              {BLOCK_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => insertBlockTemplate(tpl.id)}
                  className="text-left px-2 py-1.5 rounded bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-700 hover:border-navy-600 text-xs"
                >
                  <div className="font-medium text-navy-900 dark:text-white">{tpl.label}</div>
                  <div className="text-[10px] text-slate-500">{tpl.category}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
