import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { useStudioStore } from '@/store/useStudioStore';
import { SplashScreen } from '@/components/splash/SplashScreen';
import { SidebarNav } from '@/components/layout/SidebarNav';
import { RibbonToolbar } from '@/components/layout/RibbonToolbar';
import { CommandPalette } from '@/components/layout/CommandPalette';
import { HomeView } from '@/components/home/HomeView';
import { AuthorWorkspace } from '@/components/workspace/AuthorWorkspace';
import { ContentLibraryView } from '@/components/library/ContentLibraryView';
import { IllustrationsView } from '@/components/illustrations/IllustrationsView';
import { StylesheetStudioView } from '@/components/stylesheet/StylesheetStudioView';
import { PublishingView } from '@/components/publishing/PublishingView';
import { QualityInspectorView } from '@/components/quality/QualityInspectorView';
import { TerminologyView } from '@/components/terminology/TerminologyView';
import { TranslationsView } from '@/components/translations/TranslationsView';
import { ReviewWorkflowView } from '@/components/review/ReviewWorkflowView';
import { AdminView } from '@/components/admin/AdminView';
import { SettingsView } from '@/components/settings/SettingsView';
import { HelpAboutView } from '@/components/settings/HelpAboutView';
import { TemplatesView } from '@/components/composer/TemplatesView';
import { ProjectsView } from '@/components/composer/ProjectsView';
import { NewBookModal } from '@/components/composer/NewBookModal';
import { ImportXmlModal } from '@/components/workspace/ImportXmlModal';
import { ImportDocxModal } from '@/components/workspace/ImportDocxModal';
import { OnboardingModal } from '@/components/help/OnboardingModal';
import { cn } from '@/components/common/ui';

export function App() {
  const store = useStudioStore();
  const [newBookOpen, setNewBookOpen] = useState(false);
  const [importXmlOpen, setImportXmlOpen] = useState(false);
  const [importDocxOpen, setImportDocxOpen] = useState(false);
  const [tutorialOpen, setTutorialOpen] = useState(false);

  useEffect(() => {
    void store.init();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const renderMain = () => {
    switch (store.activeNav) {
      case 'home':
        return <HomeView onNewBook={() => setNewBookOpen(true)} onImportXml={() => setImportXmlOpen(true)} />;
      case 'projects':
        return <ProjectsView onNewBook={() => setNewBookOpen(true)} />;
      case 'books':
        return <AuthorWorkspace onNewBook={() => setNewBookOpen(true)} />;
      case 'library':
        return <ContentLibraryView />;
      case 'illustrations':
        return <IllustrationsView />;
      case 'templates':
        return <TemplatesView />;
      case 'terminology':
        return <TerminologyView />;
      case 'translations':
        return <TranslationsView />;
      case 'review':
        return <ReviewWorkflowView />;
      case 'quality':
        return <QualityInspectorView />;
      case 'stylesheet':
        return <StylesheetStudioView />;
      case 'publishing':
        return <PublishingView />;
      case 'admin':
        return <AdminView />;
      case 'settings':
        return <SettingsView />;
      case 'help':
        return <HelpAboutView onStartTutorial={() => setTutorialOpen(true)} />;
      default:
        return <HomeView onNewBook={() => setNewBookOpen(true)} onImportXml={() => setImportXmlOpen(true)} />;
    }
  };

  return (
    <div className="h-screen w-screen flex overflow-hidden bg-steel-50 dark:bg-navy-950 text-slate-900 dark:text-slate-100">
      {store.showSplash && <SplashScreen onFinish={store.dismissSplash} />}
      {!store.fullScreenAuthor && <SidebarNav />}

      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        {!store.fullScreenAuthor && (
          <RibbonToolbar
            onNewBook={() => setNewBookOpen(true)}
            onImportXml={() => setImportXmlOpen(true)}
            onImportDocx={() => setImportDocxOpen(true)}
          />
        )}
        <main className="flex-1 overflow-hidden">{renderMain()}</main>
        {/* Compact Status Bar */}
        <footer className="no-print h-6 px-3 bg-navy-900 text-steel-200 text-[10.5px] flex items-center justify-between shrink-0 select-none">
          <div className="flex items-center gap-3">
            <span>ITL XML Studio</span>
            <span className="opacity-50">|</span>
            <span>{store.books.length} books • {store.contentObjects.length} components • {store.assets.length} assets</span>
            <span className="opacity-50 hidden sm:inline">|</span>
            <span className="hidden sm:inline text-amber-300">Demo Data • Provisional Schema v0.1</span>
          </div>
          <div className="flex items-center gap-3">
            {store.fullScreenAuthor && (
              <button type="button" onClick={store.toggleFullScreenAuthor} className="underline text-white">
                Exit Full Screen
              </button>
            )}
            <span className="font-mono">{store.zoomPct}%</span>
            <span className="opacity-70">{store.repositoryMode}</span>
          </div>
        </footer>
      </div>

      <CommandPalette onNewBook={() => setNewBookOpen(true)} />
      <NewBookModal open={newBookOpen} onClose={() => setNewBookOpen(false)} />
      <ImportXmlModal open={importXmlOpen} onClose={() => setImportXmlOpen(false)} />
      <ImportDocxModal open={importDocxOpen} onClose={() => setImportDocxOpen(false)} />
      <OnboardingModal open={tutorialOpen} onClose={() => setTutorialOpen(false)} />

      {/* Toast Notifications */}
      <div className="no-print fixed bottom-8 right-4 z-50 space-y-1.5 max-w-sm">
        {store.toasts.map((t) => (
          <div
            key={t.id}
            className={cn(
              'flex items-center justify-between gap-2 px-3 py-2 text-xs rounded shadow-lg border',
              t.kind === 'success' && 'bg-emerald-900 text-white border-emerald-700',
              t.kind === 'error' && 'bg-red-900 text-white border-red-700',
              t.kind === 'warning' && 'bg-amber-800 text-white border-amber-600',
              t.kind === 'info' && 'bg-navy-800 text-white border-navy-600',
            )}
          >
            <span>{t.text}</span>
            <button type="button" onClick={() => store.dismissToast(t.id)} className="opacity-80 hover:opacity-100">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;
