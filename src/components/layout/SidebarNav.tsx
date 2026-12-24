import React from 'react';
import {
  Home,
  FolderKanban,
  BookOpen,
  Library,
  Image as ImageIcon,
  LayoutTemplate,
  BookMarked,
  Languages,
  ClipboardCheck,
  Printer,
  Palette,
  ShieldCheck,
  Shield,
  Settings,
  HelpCircle,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { NavSection } from '@/types/domain';
import { useStudioStore } from '@/store/useStudioStore';
import { cn } from '@/components/common/ui';

interface NavItem {
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  group: 'main' | 'manage' | 'system';
}

const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', icon: Home, group: 'main' },
  { id: 'projects', label: 'My Projects', icon: FolderKanban, group: 'main' },
  { id: 'books', label: 'Books', icon: BookOpen, group: 'main' },
  { id: 'library', label: 'Content Library', icon: Library, group: 'main' },
  { id: 'illustrations', label: 'Illustrations', icon: ImageIcon, group: 'main' },
  { id: 'templates', label: 'Templates', icon: LayoutTemplate, group: 'main' },
  { id: 'terminology', label: 'Terminology', icon: BookMarked, group: 'manage' },
  { id: 'translations', label: 'Translations', icon: Languages, group: 'manage' },
  { id: 'review', label: 'Review', icon: ClipboardCheck, group: 'manage' },
  { id: 'quality', label: 'Quality Inspector', icon: ShieldCheck, group: 'manage' },
  { id: 'stylesheet', label: 'Stylesheet Studio', icon: Palette, group: 'manage' },
  { id: 'publishing', label: 'Publishing', icon: Printer, group: 'manage' },
  { id: 'admin', label: 'Administration', icon: Shield, group: 'system' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'system' },
  { id: 'help', label: 'Help & About', icon: HelpCircle, group: 'system' },
];

export function SidebarNav() {
  const activeNav = useStudioStore((s) => s.activeNav);
  const setActiveNav = useStudioStore((s) => s.setActiveNav);
  const compact = useStudioStore((s) => s.settings.compactNav);
  const updateSettings = useStudioStore((s) => s.updateSettings);
  const outdatedCount = useStudioStore(
    (s) => s.translations.filter((t) => t.status === 'outdated').length,
  );
  const pendingReviewCount = useStudioStore(
    (s) =>
      s.contentRevisions.filter((r) => r.status === 'technical_review' || r.status === 'language_review').length,
  );

  const renderGroup = (group: NavItem['group'], heading?: string) => (
    <div className="mb-2">
      {heading && !compact && (
        <div className="px-3 pt-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-steel-300/70">
          {heading}
        </div>
      )}
      {NAV_ITEMS.filter((i) => i.group === group).map((item) => {
        const Icon = item.icon;
        const active = activeNav === item.id;
        const badge =
          item.id === 'translations' && outdatedCount > 0
            ? outdatedCount
            : item.id === 'review' && pendingReviewCount > 0
              ? pendingReviewCount
              : 0;
        return (
          <button
            key={item.id}
            type="button"
            title={compact ? item.label : undefined}
            onClick={() => setActiveNav(item.id)}
            className={cn(
              'w-full flex items-center gap-2.5 px-3 py-1.5 text-left text-xs transition-colors relative border-l-[3px]',
              active
                ? 'bg-navy-800 text-white border-steel-300 font-medium'
                : 'text-steel-200 border-transparent hover:bg-navy-800/60 hover:text-white',
              compact && 'justify-center px-0',
            )}
          >
            <Icon className="w-4 h-4 shrink-0" />
            {!compact && <span className="truncate flex-1">{item.label}</span>}
            {!compact && badge > 0 && (
              <span className="px-1.5 py-0.2 bg-amber-500 text-navy-950 rounded-full text-[10px] font-bold">
                {badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );

  return (
    <aside
      className={cn(
        'no-print h-full bg-navy-900 text-steel-100 flex flex-col border-r border-navy-950 shrink-0 transition-all select-none',
        compact ? 'w-12' : 'w-48',
      )}
    >
      <div className="h-10 px-3 flex items-center justify-between border-b border-navy-800">
        {!compact && (
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-5 h-5 rounded-sm bg-steel-600 text-[9px] font-bold flex items-center justify-center text-white shrink-0">
              ITL
            </span>
            <span className="text-xs font-semibold tracking-wide truncate text-white">
              XML STUDIO
            </span>
          </div>
        )}
        <button
          type="button"
          onClick={() => updateSettings({ compactNav: !compact })}
          className={cn('p-1 rounded hover:bg-navy-800 text-steel-300 hover:text-white', compact && 'mx-auto')}
          title={compact ? 'Expand navigation' : 'Collapse navigation'}
          aria-label={compact ? 'Expand navigation' : 'Collapse navigation'}
        >
          {compact ? <PanelLeftOpen className="w-3.5 h-3.5" /> : <PanelLeftClose className="w-3.5 h-3.5" />}
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto py-2" aria-label="Main navigation">
        {renderGroup('main')}
        {renderGroup('manage', 'Quality & Output')}
        {renderGroup('system', 'System')}
      </nav>

      {!compact && (
        <div className="px-3 py-2 border-t border-navy-800 text-[10px] text-steel-300/75">
          <div className="truncate font-medium text-steel-200">Offline-First Mode</div>
          <div className="truncate">Schema: ITL Core v0.1*</div>
        </div>
      )}
    </aside>
  );
}
