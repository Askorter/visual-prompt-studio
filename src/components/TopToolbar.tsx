import React, { useRef, useState } from 'react';
import {
  BookmarkPlus,
  ChevronDown,
  Dices,
  Download,
  FileText,
  History,
  Layers,
  Microscope,
  Redo2,
  RotateCcw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Undo2,
  Upload,
  Zap,
} from 'lucide-react';
import type { ConstraintMode } from '../domain';
import { ALL_RANDOMIZER_SLOTS, type RandomizerDivergence } from '../engine';
import { exportConfigToJson } from '../storage';
import { useStudioStore } from '../store';

const CONSTRAINT_MODES: Array<{
  id: ConstraintMode;
  label: string;
  title: string;
}> = [
  { id: 'guided', label: '引导', title: '允许全部组合，在右侧提供清晰冲突解释与一键调整建议' },
  { id: 'strict', label: '严格', title: '阻止同作用域强冲突组合，保证物理与结构一致性' },
  { id: 'free', label: '自由', title: '静默折叠提示，最大化保留艺术实验自由' },
];

export const TopToolbar: React.FC = () => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [knobOpen, setKnobOpen] = useState(false);

  const config = useStudioStore((s) => s.config);
  const pastLen = useStudioStore((s) => s.past.length);
  const futureLen = useStudioStore((s) => s.future.length);
  const viewTier = useStudioStore((s) => s.viewTier);
  const historyCount = useStudioStore((s) => s.historyRecords.length);
  const randomizerDivergence = useStudioStore((s) => s.randomizerDivergence);
  const randomizerSlots = useStudioStore((s) => s.randomizerSlots);

  const setConfigName = useStudioStore((s) => s.setConfigName);
  const setConstraintMode = useStudioStore((s) => s.setConstraintMode);
  const setViewTier = useStudioStore((s) => s.setViewTier);
  const setCommandSearchOpen = useStudioStore((s) => s.setCommandSearchOpen);
  const setPromptImportOpen = useStudioStore((s) => s.setPromptImportOpen);
  const setRandomizerDivergence = useStudioStore((s) => s.setRandomizerDivergence);
  const toggleRandomizerSlot = useStudioStore((s) => s.toggleRandomizerSlot);
  const randomizeInspiration = useStudioStore((s) => s.randomizeInspiration);
  const undo = useStudioStore((s) => s.undo);
  const redo = useStudioStore((s) => s.redo);
  const saveSnapshotToHistory = useStudioStore((s) => s.saveSnapshotToHistory);
  const setHistoryDrawerOpen = useStudioStore((s) => s.setHistoryDrawerOpen);
  const importConfigJson = useStudioStore((s) => s.importConfigJson);
  const resetConfig = useStudioStore((s) => s.resetConfig);
  const notify = useStudioStore((s) => s.notify);

  const handleExport = () => {
    const json = exportConfigToJson(config);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const safeName = (config.name || 'visual-prompt-config').replace(/[^\w\u4e00-\u9fa5-]+/g, '_');
    a.href = url;
    a.download = `${safeName}.vps.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify('success', '已导出完整结构化配置 JSON（含 schemaVersion 与 lexiconVersion）');
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      importConfigJson(text);
    } finally {
      e.target.value = '';
    }
  };

  return (
    <header className="h-12 shrink-0 border-b border-zinc-800 bg-zinc-950/95 px-3 flex items-center justify-between gap-2 select-none">
      {/* Brand + Editable Config Name */}
      <div className="flex items-center gap-2.5 min-w-0">
        <div className="flex items-center gap-2 shrink-0">
          <div className="w-7 h-7 rounded-md bg-indigo-500/15 border border-indigo-500/40 flex items-center justify-center text-indigo-400">
            <Layers className="w-4 h-4" />
          </div>
          <div className="hidden sm:flex items-center">
            <span className="text-xs font-semibold tracking-wide text-zinc-100">
              Visual Prompt Studio
            </span>
          </div>
        </div>

        <span className="text-zinc-700 hidden sm:inline">/</span>

        <input
          type="text"
          value={config.name}
          onChange={(e) => setConfigName(e.target.value)}
          aria-label="当前配方名称"
          placeholder="未命名视觉方案"
          className="bg-zinc-900/80 border border-zinc-800 hover:border-zinc-700 focus:border-indigo-500/70 focus:outline-none rounded px-2 py-1 text-xs text-zinc-200 w-36 md:w-48 truncate transition-colors"
        />
      </div>

      {/* Middle: Workbench Mode Switcher + Constraint Mode + Global Search */}
      <div className="flex items-center gap-2">
        <div
          className="flex items-center bg-zinc-900 border border-zinc-800 rounded-md p-0.5"
          role="group"
          aria-label="交互工作台模式"
        >
          <button
            type="button"
            onClick={() => setViewTier('quick')}
            title="快捷工作台：高阶概念与常用参数优先，降低日常创作操作成本"
            className={`px-2.5 py-1 text-[11px] rounded flex items-center gap-1 transition-colors cursor-pointer ${
              viewTier === 'quick'
                ? 'bg-indigo-500/20 text-indigo-200 border border-indigo-500/45 font-medium'
                : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            <Zap className="w-3 h-3" />
            快捷工作台
          </button>
          <button
            type="button"
            onClick={() => setViewTier('pro')}
            title="专业研究模式：完整 5 层 221 维原子参数树与语义约束"
            className={`px-2.5 py-1 text-[11px] rounded flex items-center gap-1 transition-colors cursor-pointer ${
              viewTier === 'pro'
                ? 'bg-amber-500/20 text-amber-200 border border-amber-500/45 font-medium'
                : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
            }`}
          >
            <Microscope className="w-3 h-3" />
            专业研究
          </button>
        </div>

        <button
          type="button"
          onClick={() => setCommandSearchOpen(true)}
          title="打开全局快捷检索面板 (Cmd/Ctrl+K)"
          className="hidden md:flex items-center gap-1.5 px-2.5 py-1 text-[11px] rounded-md border border-zinc-800 bg-zinc-900 hover:border-indigo-500/50 text-zinc-300 transition-colors cursor-pointer"
        >
          <Search className="w-3 h-3 text-indigo-400" />
          <span>检索</span>
          <kbd className="text-[9px] px-1 rounded bg-zinc-800 text-zinc-400 font-mono">⌘K</kbd>
        </button>

        {/* Inspiration Randomizer Knob Split Button */}
        <div className="relative">
          <div className="inline-flex items-stretch h-[26px] rounded-md border border-fuchsia-500/40 bg-fuchsia-500/15 divide-x divide-fuchsia-500/30 overflow-hidden">
            <button
              type="button"
              onClick={() => randomizeInspiration()}
              title="随机组合正交视觉维度获取灵感（保留主体文本与已锁定参数，支持 Cmd+Z 撤销）"
              className="flex items-center gap-1.5 pl-2.5 pr-2 text-[11px] leading-none hover:bg-fuchsia-500/20 text-fuchsia-200 transition-colors cursor-pointer"
            >
              <Dices className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">随机灵感</span>
            </button>
            <button
              type="button"
              onClick={() => setKnobOpen((v) => !v)}
              title="调节随机发散度与参与维度"
              aria-label="随机旋钮设置"
              className="px-1.5 flex items-center justify-center hover:bg-fuchsia-500/20 text-fuchsia-200 transition-colors cursor-pointer"
            >
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
          </div>

          {knobOpen && (
            <>
              <div className="fixed inset-0 z-30" onClick={() => setKnobOpen(false)} />
              <div className="absolute right-0 top-full mt-1.5 z-40 w-64 rounded-lg border border-zinc-700 bg-zinc-950 shadow-2xl p-3 space-y-3">
                <div className="space-y-1.5">
                  <div className="text-[10px] font-medium text-zinc-400">创意发散度</div>
                  <div className="grid grid-cols-3 gap-1">
                    {(
                      [
                        { id: 'coherent', label: '克制', title: '严循当前媒介与工作空间，画面和谐' },
                        { id: 'balanced', label: '平衡', title: '兼顾工作空间与灵感惊喜' },
                        { id: 'wild', label: '实验跨界', title: '打破媒介边界、多作用域材质碰撞' },
                      ] as Array<{ id: RandomizerDivergence; label: string; title: string }>
                    ).map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        title={opt.title}
                        onClick={() => setRandomizerDivergence(opt.id)}
                        className={`px-2 py-1 rounded text-[11px] border transition-colors cursor-pointer ${
                          randomizerDivergence === opt.id
                            ? 'bg-fuchsia-500/20 border-fuchsia-500/50 text-fuchsia-200 font-medium'
                            : 'bg-zinc-900 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <div className="text-[10px] font-medium text-zinc-400">参与随机维度</div>
                  <div className="flex flex-wrap gap-1">
                    {ALL_RANDOMIZER_SLOTS.map((slot) => {
                      const active = randomizerSlots.includes(slot.id);
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          onClick={() => toggleRandomizerSlot(slot.id)}
                          className={`px-2 py-0.5 rounded text-[10px] border transition-colors cursor-pointer ${
                            active
                              ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-200'
                              : 'bg-zinc-900 border-zinc-800 text-zinc-500 hover:text-zinc-300'
                          }`}
                        >
                          {slot.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-zinc-800">
                  <span className="text-[10px] text-zinc-500">已锁定参数自动保留</span>
                  <button
                    type="button"
                    onClick={() => randomizeInspiration()}
                    className="px-2.5 py-1 rounded bg-fuchsia-500/25 hover:bg-fuchsia-500/35 border border-fuchsia-500/50 text-[11px] font-medium text-fuchsia-100 flex items-center gap-1 cursor-pointer"
                  >
                    <Dices className="w-3 h-3" />
                    摇一次
                  </button>
                </div>
              </div>
            </>
          )}
        </div>

        <div
          className="hidden xl:flex items-center bg-zinc-900 border border-zinc-800 rounded-md p-0.5"
          role="group"
          aria-label="约束模式"
        >
          {CONSTRAINT_MODES.map((m) => {
            const active = config.constraintMode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                title={m.title}
                onClick={() => setConstraintMode(m.id)}
                className={`px-2 py-1 text-[11px] rounded flex items-center gap-1 transition-colors cursor-pointer ${
                  active
                    ? m.id === 'strict'
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      : m.id === 'free'
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        : 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                    : 'text-zinc-400 hover:text-zinc-200 border border-transparent'
                }`}
              >
                {m.id === 'strict' ? (
                  <ShieldAlert className="w-3 h-3" />
                ) : m.id === 'free' ? (
                  <Sparkles className="w-3 h-3" />
                ) : (
                  <ShieldCheck className="w-3 h-3" />
                )}
                {m.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Right: Undo/Redo, History, Import/Export, Reset */}
      <div className="flex items-center gap-1">
        <button
          type="button"
          onClick={undo}
          disabled={pastLen === 0}
          title="撤销 (Cmd/Ctrl+Z)"
          className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer"
        >
          <Undo2 className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={redo}
          disabled={futureLen === 0}
          title="重做 (Cmd/Ctrl+Shift+Z)"
          className="p-1.5 rounded hover:bg-zinc-800 text-zinc-300 disabled:opacity-35 disabled:hover:bg-transparent transition-colors cursor-pointer"
        >
          <Redo2 className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-zinc-800 mx-1" />

        <button
          type="button"
          onClick={() => void saveSnapshotToHistory()}
          title="保存当前配置快照到本地历史"
          className="px-2 py-1 text-[11px] rounded hover:bg-zinc-800 text-zinc-300 flex items-center gap-1 transition-colors cursor-pointer"
        >
          <BookmarkPlus className="w-3.5 h-3.5 text-indigo-400" />
          <span className="hidden md:inline">存快照</span>
        </button>

        <button
          type="button"
          onClick={() => setHistoryDrawerOpen(true)}
          title="打开本地历史记录"
          className="px-2 py-1 text-[11px] rounded hover:bg-zinc-800 text-zinc-300 flex items-center gap-1 transition-colors cursor-pointer"
        >
          <History className="w-3.5 h-3.5 text-zinc-400" />
          <span className="hidden md:inline">历史</span>
          {historyCount > 0 && (
            <span className="text-[10px] px-1 rounded bg-zinc-800 text-zinc-400">
              {historyCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setPromptImportOpen(true)}
          title="粘贴中英文提示词，自动拆解并匹配系统词条"
          className="px-2 py-1 text-[11px] rounded hover:bg-zinc-800 text-indigo-300 flex items-center gap-1 transition-colors cursor-pointer"
        >
          <FileText className="w-3.5 h-3.5" />
          <span className="hidden lg:inline">导入提示词</span>
        </button>

        <input
          ref={fileInputRef}
          type="file"
          accept=".json,application/json"
          className="hidden"
          onChange={(e) => void handleImportFile(e)}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          title="从 JSON 文件导入结构化配置"
          className="px-2 py-1 text-[11px] rounded hover:bg-zinc-800 text-zinc-300 flex items-center gap-1 transition-colors cursor-pointer"
        >
          <Upload className="w-3.5 h-3.5 text-zinc-400" />
          <span className="hidden xl:inline">导入</span>
        </button>

        <button
          type="button"
          onClick={handleExport}
          title="导出结构化配置 JSON"
          className="px-2 py-1 text-[11px] rounded hover:bg-zinc-800 text-zinc-300 flex items-center gap-1 transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-zinc-400" />
          <span className="hidden xl:inline">导出</span>
        </button>

        <button
          type="button"
          onClick={resetConfig}
          title="重置当前工作台"
          className="p-1.5 rounded hover:bg-rose-500/15 hover:text-rose-300 text-zinc-400 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
};
