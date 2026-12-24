import React from 'react';
import { LayoutTemplate, Plus } from 'lucide-react';
import { BLOCK_TEMPLATES } from '@/core/xml/templates';
import { useStudioStore } from '@/store/useStudioStore';
import { SequenceAllocator } from '@/core/id/identity';

export function TemplatesView() {
  const store = useStudioStore();
  const categories = Array.from(new Set(BLOCK_TEMPLATES.map((t) => t.category)));

  const createFromTemplate = (tplId: string) => {
    const tpl = BLOCK_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    const alloc = new SequenceAllocator(store.sequences);
    const code = alloc.next(tpl.elementTag === 'safety' ? 'WRN' : tpl.elementTag === 'table' ? 'TBL' : tpl.elementTag === 'procedure' ? 'PRC' : 'BLK');
    const xml = tpl.buildXml(code, store.assets[0]?.id);
    const obj = store.createContentObject({
      type: tpl.elementTag === 'safety' ? 'safety' : tpl.elementTag === 'procedure' ? 'procedure' : tpl.elementTag === 'table' ? 'table' : 'block',
      title: `${tpl.label} Component`,
      description: tpl.description,
      xmlPayload: `<block id="__ID__" code="__CODE__"><title>${tpl.label}</title>${xml}</block>`,
      isSafetyCritical: tpl.category === 'Safety',
    });
    store.selectObject(obj.id);
    store.setActiveNav('books');
    store.pushToast('success', `Created reusable component ${obj.code} from "${tpl.label}" template.`);
  };

  return (
    <div className="h-full overflow-y-auto p-5 space-y-5">
      <div>
        <h1 className="text-base font-semibold text-navy-900 dark:text-white flex items-center gap-2">
          <LayoutTemplate className="w-4 h-4 text-navy-700" /> Information Block Templates
        </h1>
        <p className="text-xs text-slate-500">Semantic content block templates mapped to the provisional ITL Core XML schema.</p>
      </div>
      {categories.map((cat) => (
        <section key={cat} className="space-y-2">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-steel-700 dark:text-steel-300">{cat}</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
            {BLOCK_TEMPLATES.filter((t) => t.category === cat).map((tpl) => (
              <div key={tpl.id} className="p-3 bg-white dark:bg-navy-900 border border-steel-200 dark:border-navy-800 rounded flex flex-col justify-between gap-2">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-navy-900 dark:text-white">{tpl.label}</span>
                    <span className="font-mono text-[10px] text-slate-400">&lt;{tpl.elementTag}&gt;</span>
                  </div>
                  <p className="text-[11px] text-slate-500 mt-1">{tpl.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => createFromTemplate(tpl.id)}
                  className="self-start flex items-center gap-1 px-2.5 py-1 text-[11px] bg-navy-800 text-white rounded hover:bg-navy-700"
                >
                  <Plus className="w-3 h-3" /> Create Component
                </button>
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
