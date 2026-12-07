import React, { useEffect } from 'react';
import { X } from 'lucide-react';
import { TopToolbar } from './components/TopToolbar';
import { LeftSidebar } from './components/LeftSidebar';
import { CenterWorkspace } from './components/CenterWorkspace';
import { QuickWorkbench } from './components/QuickWorkbench';
import { RightInspector } from './components/RightInspector';
import { ConceptDetailDrawer } from './components/ConceptDetailDrawer';
import { HistoryDrawer } from './components/HistoryDrawer';
import { CommandSearchModal } from './components/CommandSearchModal';
import { PresetDiffModal } from './components/PresetDiffModal';
import { PromptImportModal } from './components/PromptImportModal';
import { useStudioStore } from './store';

export const App: React.FC = () => {
  const hydrateFromStorage = useStudioStore((s) => s.hydrateFromStorage);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);
  const viewTier = useStudioStore((s) => s.viewTier);
  const commandSearchOpen = useStudioStore((s) => s.commandSearchOpen);
  const setCommandSearchOpen = useStudioStore((s) => s.setCommandSearchOpen);
  const toast = useStudioStore((s) => s.toast);
  const clearToast = useStudioStore((s) => s.clearToast);
  const mobileTab = useStudioStore((s) => s.mobileTab);
  const setMobileTab = useStudioStore((s) => s.setMobileTab);
  const paramCount = useStudioStore((s) => s.config.parameters.length);

  // Hydrate persisted draft, interaction prefs & history from IndexedDB on startup
  useEffect(() => {
    void hydrateFromStorage();
  }, [hydrateFromStorage]);

  // Global keyboard shortcuts: Cmd/Ctrl+K (Quick Search), Cmd/Ctrl+Z (Undo/Redo)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const meta = e.metaKey || e.ctrlKey;
      if (meta && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCommandSearchOpen(!commandSearchOpen);
        return;
      }

      const target = e.target as HTMLElement | null;
      const isEditingInput =
        target &&
        (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable);
      if (isEditingInput) return;

      if (meta && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          redo();
        } else {
          undo();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [undo, redo, commandSearchOpen, setCommandSearchOpen]);

  // Auto-dismiss toast notifications
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => clearToast(), 3600);
    return () => clearTimeout(timer);
  }, [toast, clearToast]);

  const isProMode = viewTier === 'pro';

  return (
    <div className="h-screen w-screen flex flex-col bg-zinc-950 text-zinc-100 overflow-hidden">
      <TopToolbar />

      {/* Mobile responsive tab switcher (< lg screens) */}
      <div
        className={`lg:hidden shrink-0 grid ${
          isProMode ? 'grid-cols-3' : 'grid-cols-2'
        } border-b border-zinc-800 bg-zinc-900/70 text-xs`}
      >
        {isProMode && (
          <button
            type="button"
            onClick={() => setMobileTab('nav')}
            className={`py-2 text-center border-b-2 transition-colors ${
              mobileTab === 'nav'
                ? 'border-indigo-400 text-indigo-200 font-medium'
                : 'border-transparent text-zinc-400'
            }`}
          >
            媒介与分类
          </button>
        )}
        <button
          type="button"
          onClick={() => setMobileTab('browse')}
          className={`py-2 text-center border-b-2 transition-colors ${
            mobileTab === 'browse' || (!isProMode && mobileTab === 'nav')
              ? 'border-indigo-400 text-indigo-200 font-medium'
              : 'border-transparent text-zinc-400'
          }`}
        >
          {isProMode ? '内容与全量词条' : '快捷工作台'}
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('output')}
          className={`py-2 text-center border-b-2 transition-colors ${
            mobileTab === 'output'
              ? 'border-indigo-400 text-indigo-200 font-medium'
              : 'border-transparent text-zinc-400'
          }`}
        >
          已选与编译 ({paramCount})
        </button>
      </div>

      {/* Desktop Adaptive Workbench: Calm 2-Pane Quick Workbench vs Full 3-Pane Pro Research Mode */}
      <div
        className={`flex-1 min-h-0 grid grid-cols-1 ${
          isProMode
            ? 'lg:grid-cols-[270px_minmax(0,1fr)_390px] xl:grid-cols-[285px_minmax(0,1fr)_420px]'
            : 'lg:grid-cols-[minmax(0,1fr)_400px] xl:grid-cols-[minmax(0,1fr)_430px]'
        }`}
      >
        {isProMode && (
          <div className={`min-h-0 ${mobileTab === 'nav' ? 'block' : 'hidden'} lg:block`}>
            <LeftSidebar />
          </div>
        )}
        <div
          className={`min-h-0 ${
            mobileTab === 'browse' || (!isProMode && mobileTab === 'nav') ? 'block' : 'hidden'
          } lg:block`}
        >
          {isProMode ? <CenterWorkspace /> : <QuickWorkbench />}
        </div>
        <div className={`min-h-0 ${mobileTab === 'output' ? 'block' : 'hidden'} lg:block`}>
          <RightInspector />
        </div>
      </div>

      {/* Non-blocking Overlays & Drawers */}
      <CommandSearchModal />
      <PresetDiffModal />
      <PromptImportModal />
      <ConceptDetailDrawer />
      <HistoryDrawer />

      {/* Subtle Toast Feedback */}
      {toast && (
        <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 max-w-md px-3.5 py-2 rounded-lg shadow-xl border text-xs flex items-center gap-2.5 backdrop-blur bg-zinc-900/95 border-zinc-700 text-zinc-100">
          <span
            className={`w-2 h-2 rounded-full shrink-0 ${
              toast.type === 'error'
                ? 'bg-rose-400'
                : toast.type === 'warning'
                  ? 'bg-amber-400'
                  : toast.type === 'success'
                    ? 'bg-emerald-400'
                    : 'bg-indigo-400'
            }`}
          />
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={clearToast}
            className="text-zinc-400 hover:text-zinc-200 cursor-pointer"
            aria-label="关闭通知"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </div>
  );
};

export default App;
