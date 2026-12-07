import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  Check,
  ChevronDown,
  ChevronRight,
  Dices,
  FileText,
  Info,
  Layers,
  Plus,
  Search,
  Sliders,
  Sparkles,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import type { ConcreteMedium, LexiconEntry } from '../domain';
import { getScopeById, MEDIUM_METADATA } from '../domain';
import {
  PRESET_DOMAIN_META,
  sortEntriesByPriority,
  WORKBENCH_MODULE_MAP,
  WORKBENCH_MODULES,
  type ModularPresetDomain,
  type PriorityContext,
  type WorkbenchModuleConfig,
  type WorkbenchModuleId,
} from '../interaction';
import { useStudioStore } from '../store';

const CONCRETE_MEDIA = MEDIUM_METADATA.filter((m) => m.id !== 'unrestricted') as Array<
  (typeof MEDIUM_METADATA)[number] & { id: ConcreteMedium }
>;

const PRESET_DOMAINS: Array<{ id: 'all' | ModularPresetDomain; label: string }> = [
  { id: 'all', label: '全部预设' },
  { id: 'full', label: '完整配方' },
  { id: 'art_direction', label: '艺术方向' },
  { id: 'form', label: '造型' },
  { id: 'garment', label: '服装' },
  { id: 'material', label: '材质' },
  { id: 'rendering', label: '渲染' },
  { id: 'lighting', label: '光影' },
  { id: 'color', label: '色彩' },
  { id: 'composition', label: '构图镜头' },
];

export const QuickWorkbench: React.FC = () => {
  const lexicon = useStudioStore((s) => s.lexicon);
  const config = useStudioStore((s) => s.config);
  const prefs = useStudioStore((s) => s.prefs);
  const getActiveWorkspace = useStudioStore((s) => s.getActiveWorkspace);
  const getAllWorkspaces = useStudioStore((s) => s.getAllWorkspaces);
  const getAllModularPresets = useStudioStore((s) => s.getAllModularPresets);

  const setActiveWorkspace = useStudioStore((s) => s.setActiveWorkspace);
  const addCustomWorkspace = useStudioStore((s) => s.addCustomWorkspace);
  const deleteCustomWorkspace = useStudioStore((s) => s.deleteCustomWorkspace);
  const setPrimaryMedium = useStudioStore((s) => s.setPrimaryMedium);
  const addAuxiliaryMedium = useStudioStore((s) => s.addAuxiliaryMedium);
  const removeAuxiliaryMedium = useStudioStore((s) => s.removeAuxiliaryMedium);
  const updateContentSlot = useStudioStore((s) => s.updateContentSlot);
  const addNegativeFreeText = useStudioStore((s) => s.addNegativeFreeText);
  const removeNegativeFreeText = useStudioStore((s) => s.removeNegativeFreeText);
  const toggleEntry = useStudioStore((s) => s.toggleEntry);
  const toggleFavoriteEntry = useStudioStore((s) => s.toggleFavoriteEntry);
  const setInspectedEntryId = useStudioStore((s) => s.setInspectedEntryId);
  const jumpToProCategory = useStudioStore((s) => s.jumpToProCategory);
  const setCommandSearchOpen = useStudioStore((s) => s.setCommandSearchOpen);
  const setPromptImportOpen = useStudioStore((s) => s.setPromptImportOpen);
  const openPresetModal = useStudioStore((s) => s.openPresetModal);
  const deleteCustomPreset = useStudioStore((s) => s.deleteCustomPreset);
  const randomizeModule = useStudioStore((s) => s.randomizeModule);

  const activeWorkspace = getActiveWorkspace();
  const allWorkspaces = getAllWorkspaces();
  const allPresets = getAllModularPresets();

  // Per-module collapse & Level-2 progressive dimension expansion state
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({});
  const [expandedDimsModules, setExpandedDimsModules] = useState<Record<string, boolean>>({});
  const [moduleScopeOverrides, setModuleScopeOverrides] = useState<Record<string, string>>({});
  const [presetDomainFilter, setPresetDomainFilter] = useState<'all' | ModularPresetDomain>('all');
  const [presetsExpanded, setPresetsExpanded] = useState(true);
  const [negDraft, setNegDraft] = useState('');
  const [showAuxPicker, setShowAuxPicker] = useState(false);
  const [auxMediumDraft, setAuxMediumDraft] = useState<ConcreteMedium>('painting_2d');
  const [auxScopeDraft, setAuxScopeDraft] = useState<string>('background');

  // Custom workspace creator dialog state
  const [showCustomWsForm, setShowCustomWsForm] = useState(false);
  const [customWsName, setCustomWsName] = useState('');
  const [customWsExpanded, setCustomWsExpanded] = useState<WorkbenchModuleId[]>([
    'subject_content',
    'art_style',
    'lighting_color',
    'composition_camera',
  ]);

  // Sync default expanded modules whenever active workspace changes (non-destructive to config!)
  useEffect(() => {
    const next: Record<string, boolean> = {};
    for (const m of WORKBENCH_MODULES) {
      next[m.id] = activeWorkspace.defaultExpandedModules.includes(m.id);
    }
    setExpandedModules(next);
  }, [activeWorkspace.id, activeWorkspace.defaultExpandedModules]);

  const priorityCtx: PriorityContext = useMemo(
    () => ({
      workspace: activeWorkspace,
      primaryMedium: config.primaryMedium,
      auxiliaryMedia: config.auxiliaryMedia.map((a) => a.medium),
      config,
      prefs,
    }),
    [activeWorkspace, config, prefs],
  );

  const selectedByEntryId = useMemo(() => {
    const map = new Map<string, Array<{ uid: string; scopeId: string; polarity: string }>>();
    for (const p of config.parameters) {
      const id = lexicon.getEntry(p.entryId)?.id ?? p.entryId;
      const list = map.get(id) ?? [];
      list.push({ uid: p.uid, scopeId: p.scopeId, polarity: p.polarity });
      map.set(id, list);
    }
    return map;
  }, [config.parameters, lexicon]);

  const orderedModules: WorkbenchModuleConfig[] = useMemo(() => {
    const seen = new Set<WorkbenchModuleId>();
    const list: WorkbenchModuleConfig[] = [];
    for (const id of activeWorkspace.moduleOrder) {
      const mod = WORKBENCH_MODULE_MAP.get(id);
      if (mod && !seen.has(id)) {
        seen.add(id);
        list.push(mod);
      }
    }
    for (const mod of WORKBENCH_MODULES) {
      if (!seen.has(mod.id)) list.push(mod);
    }
    return list;
  }, [activeWorkspace.moduleOrder]);

  const filteredPresets = useMemo(() => {
    if (presetDomainFilter === 'all') return allPresets;
    return allPresets.filter((p) => p.domain === presetDomainFilter);
  }, [allPresets, presetDomainFilter]);

  const handleCreateCustomWorkspace = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customWsName.trim()) return;
    const expanded = customWsExpanded.length > 0 ? customWsExpanded : (['subject_content'] as WorkbenchModuleId[]);
    const rest = WORKBENCH_MODULES.map((m) => m.id).filter((id) => !expanded.includes(id));
    addCustomWorkspace({
      nameZh: customWsName.trim(),
      moduleOrder: [...expanded, ...rest],
      defaultExpandedModules: expanded,
    });
    setCustomWsName('');
    setShowCustomWsForm(false);
  };

  const renderEntryChip = (entry: LexiconEntry, targetScope?: string) => {
    const bindings = selectedByEntryId.get(entry.id) ?? [];
    const isSelected = bindings.length > 0;
    const isFav = prefs.favoriteEntryIds.includes(entry.id);

    return (
      <div
        key={entry.id}
        className={`group inline-flex items-center rounded-md border text-[11px] transition-all ${
          isSelected
            ? 'bg-indigo-500/20 border-indigo-500/60 text-indigo-100 shadow-xs shadow-indigo-950/40'
            : 'bg-zinc-900/70 border-zinc-800 hover:border-zinc-600 text-zinc-300 hover:text-zinc-100'
        }`}
      >
        <button
          type="button"
          onClick={() => toggleEntry(entry.id, targetScope)}
          title={`${entry.name.zh} (${entry.name.en})\n概念：${entry.summary.concept}\n效果：${entry.summary.visualEffect}`}
          className="px-2.5 py-1 flex items-center gap-1.5 cursor-pointer"
        >
          {isSelected && <Check className="w-3 h-3 text-indigo-300 shrink-0" />}
          <span>{entry.name.zh}</span>
          {entry.granularity === 'composite' && !isSelected && (
            <span className="w-1.5 h-1.5 rounded-full bg-amber-400/75 shrink-0" />
          )}
          {isSelected && bindings.some((b) => b.scopeId !== 'global') && (
            <span className="text-[9px] text-indigo-300/80">
              @{bindings.map((b) => getScopeById(config.scopes, b.scopeId)?.name.zh ?? b.scopeId).join('/')}
            </span>
          )}
        </button>

        <div className="flex items-center pr-1 gap-0.5 opacity-60 group-hover:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              toggleFavoriteEntry(entry.id);
            }}
            title={isFav ? '取消收藏' : '加入收藏'}
            className={`p-0.5 rounded cursor-pointer ${
              isFav ? 'text-amber-400' : 'text-zinc-500 hover:text-amber-300'
            }`}
          >
            <Star className={`w-2.5 h-2.5 ${isFav ? 'fill-amber-400' : ''}`} />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setInspectedEntryId(entry.id);
            }}
            title="查看概念解释与关联术语"
            className="p-0.5 rounded text-zinc-500 hover:text-indigo-300 cursor-pointer"
          >
            <Info className="w-2.5 h-2.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <main className="h-full flex flex-col bg-zinc-950/60 overflow-hidden">
      {/* Top Bar: Creation Workspace Switcher + Cmd+K Search Trigger */}
      <div className="shrink-0 px-4 py-2.5 border-b border-zinc-800/80 bg-zinc-900/40 space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <span className="text-[10px] font-semibold uppercase tracking-wider text-zinc-500 shrink-0 mr-1">
              创作场景:
            </span>
            {allWorkspaces.map((ws) => {
              const active = ws.id === activeWorkspace.id;
              return (
                <div key={ws.id} className="inline-flex items-center shrink-0">
                  <button
                    type="button"
                    onClick={() => setActiveWorkspace(ws.id)}
                    title={`${ws.description}（切换绝不丢失已有配置）`}
                    className={`px-2.5 py-1 rounded-md text-[11px] border transition-colors cursor-pointer ${
                      active
                        ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-200 font-medium'
                        : 'bg-zinc-900/70 border-zinc-800 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                    }`}
                  >
                    {ws.name.zh}
                  </button>
                  {!ws.builtIn && (
                    <button
                      type="button"
                      onClick={() => deleteCustomWorkspace(ws.id)}
                      title="删除该自定义工作空间"
                      className="ml-0.5 p-1 text-zinc-600 hover:text-rose-400 cursor-pointer"
                    >
                      <Trash2 className="w-2.5 h-2.5" />
                    </button>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={() => setShowCustomWsForm((v) => !v)}
              className="px-2 py-1 rounded-md text-[10px] border border-dashed border-zinc-700 text-zinc-400 hover:text-indigo-300 hover:border-indigo-500/50 flex items-center gap-1 shrink-0 cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              自定义场景
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setPromptImportOpen(true)}
              title="粘贴文本提示词并自动拆解匹配词条"
              className="px-2.5 py-1 rounded-md bg-zinc-950 border border-zinc-800 hover:border-indigo-500/60 text-[11px] text-indigo-300 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <FileText className="w-3 h-3" />
              <span>导入提示词</span>
            </button>
            <button
              type="button"
              onClick={() => setCommandSearchOpen(true)}
              title="搜索全部词条与预设 (Cmd/Ctrl+K)"
              className="px-2.5 py-1 rounded-md bg-zinc-950 border border-zinc-700/80 hover:border-indigo-500/60 text-[11px] text-zinc-300 flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Search className="w-3 h-3 text-indigo-400" />
              <span>快捷检索...</span>
              <kbd className="text-[9px] px-1 py-0.2 rounded bg-zinc-800 text-zinc-400 font-mono">
                ⌘K
              </kbd>
            </button>
          </div>
        </div>

        {/* Non-intrusive medium hint (only shown when workspace suggests a different medium) */}
        {activeWorkspace.suggestedMediumHint &&
          config.primaryMedium !== activeWorkspace.suggestedMediumHint && (
            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={() => setPrimaryMedium(activeWorkspace.suggestedMediumHint!)}
                title="点击切换主媒介（不会自动改写已有参数）"
                className="text-[10px] px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-200 hover:bg-amber-500/20 cursor-pointer"
              >
                建议媒介：{MEDIUM_METADATA.find((m) => m.id === activeWorkspace.suggestedMediumHint)?.shortName}
              </button>
            </div>
          )}

        {/* Inline Custom Workspace Creator */}
        {showCustomWsForm && (
          <form
            onSubmit={handleCreateCustomWorkspace}
            className="p-2.5 rounded-lg bg-zinc-950 border border-zinc-800 space-y-2"
          >
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-medium text-zinc-200">新建自定义创作工作空间</span>
              <button
                type="button"
                onClick={() => setShowCustomWsForm(false)}
                className="text-zinc-500 hover:text-zinc-300 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <input
              type="text"
              value={customWsName}
              onChange={(e) => setCustomWsName(e.target.value)}
              placeholder="输入工作空间名称（如：国风游戏概念 / 商业静物产品）"
              className="w-full bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5 text-xs text-zinc-100 focus:outline-none focus:border-indigo-500"
            />
            <div>
              <div className="text-[10px] text-zinc-500 mb-1">勾选默认置顶并展开的模块：</div>
              <div className="flex flex-wrap gap-1">
                {WORKBENCH_MODULES.map((m) => {
                  const checked = customWsExpanded.includes(m.id);
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        setCustomWsExpanded((prev) =>
                          prev.includes(m.id) ? prev.filter((x) => x !== m.id) : [...prev, m.id],
                        )
                      }
                      className={`px-2 py-0.5 rounded text-[10px] border cursor-pointer ${
                        checked
                          ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-200'
                          : 'bg-zinc-900 border-zinc-800 text-zinc-400'
                      }`}
                    >
                      {m.name.zh}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end gap-1.5">
              <button
                type="button"
                onClick={() => setShowCustomWsForm(false)}
                className="px-2.5 py-1 text-[11px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
              >
                取消
              </button>
              <button
                type="submit"
                className="px-3 py-1 rounded bg-indigo-500 hover:bg-indigo-400 text-[11px] font-medium text-white cursor-pointer"
              >
                保存并使用
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Scrollable Progressive Workbench Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3">
        {/* Level 1 Entry: Modular Presets & Full Recipes (distinct from single high-level semantic terms) */}
        <section className="rounded-lg border border-zinc-800/90 bg-zinc-900/35 overflow-hidden">
          <div className="px-3.5 py-2 flex items-center justify-between gap-2 bg-zinc-900/60">
            <button
              type="button"
              onClick={() => setPresetsExpanded((v) => !v)}
              className="flex items-center gap-2 text-left cursor-pointer"
            >
              {presetsExpanded ? (
                <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
              ) : (
                <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
              )}
              <Sparkles className="w-3.5 h-3.5 text-amber-400" />
              <span
                title="可编辑配方：支持叠加、局部作用域覆盖、锁定保护与差异预览"
                className="text-xs font-semibold text-zinc-100"
              >
                模块化风格预设
              </span>
            </button>
            <span className="text-[10px] text-zinc-500 shrink-0">{filteredPresets.length}</span>
          </div>

          {presetsExpanded && (
            <div className="p-3 space-y-2.5 border-t border-zinc-800/70">
              <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                {PRESET_DOMAINS.map((d) => (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => setPresetDomainFilter(d.id)}
                    className={`px-2 py-0.5 rounded text-[10px] border shrink-0 transition-colors cursor-pointer ${
                      presetDomainFilter === d.id
                        ? 'bg-amber-500/20 border-amber-500/45 text-amber-200 font-medium'
                        : 'bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
                {filteredPresets.slice(0, 9).map((preset) => (
                  <div
                    key={preset.id}
                    className="rounded-md border border-zinc-800/90 bg-zinc-950/70 hover:border-amber-500/45 p-2.5 flex flex-col justify-between gap-1.5 transition-colors group"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-1.5">
                        <span className="text-[11px] font-medium text-zinc-100 group-hover:text-amber-200 leading-snug">
                          {preset.title}
                        </span>
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-zinc-800 text-zinc-400 shrink-0">
                          {PRESET_DOMAIN_META[preset.domain].zh}
                        </span>
                      </div>
                      <p className="text-[10px] text-zinc-500 mt-0.5 line-clamp-1">
                        {preset.subtitle}
                      </p>
                    </div>
                    <div className="flex items-center justify-between pt-1 border-t border-zinc-800/60 text-[10px]">
                      <span className="text-zinc-500">
                        {preset.parameters.length} 项
                        {preset.supportsLocalScope ? ' · 可局部' : ''}
                      </span>
                      <div className="flex items-center gap-1">
                        {!preset.builtIn && (
                          <button
                            type="button"
                            onClick={() => deleteCustomPreset(preset.id)}
                            title="删除自定义预设"
                            className="p-0.5 text-zinc-500 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => openPresetModal(preset.id)}
                          className="px-2 py-0.5 rounded bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-200 cursor-pointer"
                        >
                          应用
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>

        {/* Core 8 Workbench Modules ordered & prioritized by Active Workspace */}
        {orderedModules.map((mod) => {
          const isExpanded = Boolean(expandedModules[mod.id]);
          const isDimsExpanded = Boolean(expandedDimsModules[mod.id]);
          const isDeemphasized = activeWorkspace.deemphasizedModules?.includes(mod.id);
          const moduleScope = moduleScopeOverrides[mod.id] ?? mod.defaultScope;

          // Build dynamically prioritized curated entries for this module
          const candidateIds = new Set<string>([
            ...mod.curatedEntryIds,
            ...activeWorkspace.boostedEntryIds.filter((id) => {
              const e = lexicon.getEntry(id);
              return e && (mod.expandableDimensionIds.includes(e.controlDimension) || mod.curatedEntryIds.includes(id));
            }),
          ]);
          const curatedEntries = [...candidateIds]
            .map((id) => lexicon.getEntry(id))
            .filter((e): e is LexiconEntry => Boolean(e));
          const rankedCurated = sortEntriesByPriority(curatedEntries, priorityCtx).slice(0, 12);

          // Count how many currently selected parameters belong to this module's dimensions/curated set
          const moduleDimSet = new Set(mod.expandableDimensionIds);
          const activeCountInModule = config.parameters.filter((p) => {
            const e = lexicon.getEntry(p.entryId);
            return e && (moduleDimSet.has(e.controlDimension) || candidateIds.has(e.id));
          }).length;

          return (
            <section
              key={mod.id}
              className={`rounded-lg border overflow-hidden transition-colors ${
                isDeemphasized && !isExpanded
                  ? 'border-zinc-800/60 bg-zinc-900/20 opacity-80'
                  : 'border-zinc-800/90 bg-zinc-900/40'
              }`}
            >
              {/* Module Header */}
              <div className="px-3.5 py-2 flex items-center justify-between gap-2 bg-zinc-900/65">
                <button
                  type="button"
                  onClick={() =>
                    setExpandedModules((prev) => ({ ...prev, [mod.id]: !prev[mod.id] }))
                  }
                  className="flex items-center gap-2 min-w-0 text-left flex-1 cursor-pointer"
                >
                  {isExpanded ? (
                    <ChevronDown className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                  )}
                  <span title={mod.shortDesc} className="text-xs font-semibold text-zinc-100 truncate">
                    {mod.name.zh}
                  </span>
                  {activeCountInModule > 0 && (
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-indigo-500/25 text-indigo-200 shrink-0">
                      {activeCountInModule}
                    </span>
                  )}
                </button>

                <div className="flex items-center gap-2 shrink-0">
                  {mod.id !== 'subject_content' && mod.id !== 'expression_medium' && (
                    <button
                      type="button"
                      onClick={() =>
                        randomizeModule(
                          mod.id,
                          mod.id === 'material_texture' || mod.id === 'form_expression'
                            ? moduleScope
                            : undefined,
                        )
                      }
                      title={`随机抽取「${mod.name.zh}」灵感词条`}
                      className="p-1 rounded text-zinc-500 hover:text-fuchsia-300 hover:bg-fuchsia-500/15 transition-colors cursor-pointer"
                    >
                      <Dices className="w-3 h-3" />
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      jumpToProCategory(mod.refineCategoryId, undefined, {
                        label: `返回快捷工作台 · ${mod.name.zh}`,
                        moduleId: mod.id,
                      })
                    }
                    title="进入专业模式查看全部底层原子维度"
                    className="text-[10px] text-zinc-500 hover:text-indigo-300 flex items-center gap-0.5 cursor-pointer"
                  >
                    细化
                    <ArrowRight className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* Module Body */}
              {isExpanded && (
                <div className="p-3.5 border-t border-zinc-800/70 space-y-3">
                  {/* Specialized Body 1: Subject & Content Free-Text Slots */}
                  {mod.id === 'subject_content' && (
                    <div className="space-y-2">
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                        <div>
                          <label className="block text-[10px] text-zinc-500 mb-1">主体</label>
                          <input
                            type="text"
                            value={config.content.subject}
                            onChange={(e) => updateContentSlot('subject', e.target.value)}
                            placeholder="描述角色、物体或核心焦点..."
                            className="w-full bg-zinc-950 border border-zinc-800 focus:border-indigo-500/70 focus:outline-none rounded px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-zinc-500 mb-1">动作</label>
                          <input
                            type="text"
                            value={config.content.action}
                            onChange={(e) => updateContentSlot('action', e.target.value)}
                            placeholder="动作、姿态或神态..."
                            className="w-full bg-zinc-950 border border-zinc-800 focus:border-indigo-500/70 focus:outline-none rounded px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-zinc-500 mb-1">环境</label>
                          <input
                            type="text"
                            value={config.content.environment}
                            onChange={(e) => updateContentSlot('environment', e.target.value)}
                            placeholder="场景、背景或时间氛围..."
                            className="w-full bg-zinc-950 border border-zinc-800 focus:border-indigo-500/70 focus:outline-none rounded px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600"
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] text-zinc-500 mb-1">补充</label>
                          <input
                            type="text"
                            value={config.content.additional}
                            onChange={(e) => updateContentSlot('additional', e.target.value)}
                            placeholder="其他自由补充描述..."
                            className="w-full bg-zinc-950 border border-zinc-800 focus:border-indigo-500/70 focus:outline-none rounded px-2.5 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-600"
                          />
                        </div>
                      </div>

                      {/* Negative free text */}
                      <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                        <span className="text-[10px] text-rose-300/80 flex items-center gap-1 shrink-0">
                          <Ban className="w-3 h-3" />
                          自由排除:
                        </span>
                        {config.content.negativeFreeText.map((item, idx) => (
                          <span
                            key={`${item}-${idx}`}
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-rose-500/10 border border-rose-500/30 text-[11px] text-rose-200"
                          >
                            {item}
                            <button
                              type="button"
                              onClick={() => removeNegativeFreeText(idx)}
                              className="hover:text-white cursor-pointer"
                            >
                              <X className="w-2.5 h-2.5" />
                            </button>
                          </span>
                        ))}
                        <input
                          type="text"
                          value={negDraft}
                          onChange={(e) => setNegDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              if (negDraft.trim()) {
                                addNegativeFreeText(negDraft);
                                setNegDraft('');
                              }
                            }
                          }}
                          placeholder="输入排除元素后回车..."
                          className="bg-zinc-950 border border-zinc-800 focus:border-rose-500/60 focus:outline-none rounded px-2 py-0.5 text-[11px] text-zinc-200 placeholder:text-zinc-600 w-44"
                        />
                      </div>
                    </div>
                  )}

                  {/* Specialized Body 2: Primary & Auxiliary Media */}
                  {mod.id === 'expression_medium' && (
                    <div className="space-y-2.5">
                      <div className="flex flex-wrap gap-1.5">
                        {MEDIUM_METADATA.map((m) => {
                          const active = config.primaryMedium === m.id;
                          return (
                            <button
                              key={m.id}
                              type="button"
                              title={m.description}
                              onClick={() => setPrimaryMedium(m.id)}
                              className={`px-2.5 py-1 rounded-md text-[11px] border transition-colors cursor-pointer ${
                                active
                                  ? 'bg-indigo-500/20 border-indigo-500/60 text-indigo-100 font-medium'
                                  : 'bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                              }`}
                            >
                              {m.shortName}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        <span className="text-zinc-500">跨媒介局部绑定:</span>
                        {config.auxiliaryMedia.map((aux) => {
                          const mName =
                            MEDIUM_METADATA.find((x) => x.id === aux.medium)?.shortName ?? aux.medium;
                          const sName =
                            getScopeById(config.scopes, aux.scopeId)?.name.zh ?? aux.scopeId;
                          return (
                            <span
                              key={`${aux.medium}@${aux.scopeId}`}
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-amber-200"
                            >
                              {mName}@{sName}
                              <button
                                type="button"
                                onClick={() => removeAuxiliaryMedium(aux.medium, aux.scopeId)}
                                className="hover:text-white cursor-pointer"
                              >
                                <X className="w-2.5 h-2.5" />
                              </button>
                            </span>
                          );
                        })}
                        <button
                          type="button"
                          onClick={() => setShowAuxPicker((v) => !v)}
                          className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-indigo-300 flex items-center gap-0.5 cursor-pointer"
                        >
                          <Plus className="w-2.5 h-2.5" />
                          添加跨媒介
                        </button>
                      </div>

                      {showAuxPicker && (
                        <div className="p-2 rounded bg-zinc-950 border border-zinc-800 flex items-center gap-1.5 flex-wrap">
                          <select
                            value={auxMediumDraft}
                            onChange={(e) => setAuxMediumDraft(e.target.value as ConcreteMedium)}
                            className="bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-[11px] text-zinc-200"
                          >
                            {CONCRETE_MEDIA.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.shortName}
                              </option>
                            ))}
                          </select>
                          <select
                            value={auxScopeDraft}
                            onChange={(e) => setAuxScopeDraft(e.target.value)}
                            className="bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-[11px] text-zinc-200"
                          >
                            {config.scopes.map((sc) => (
                              <option key={sc.id} value={sc.id}>
                                @{sc.name.zh}
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={() => {
                              addAuxiliaryMedium(auxMediumDraft, auxScopeDraft);
                              setShowAuxPicker(false);
                            }}
                            className="px-2 py-1 rounded bg-indigo-500/25 border border-indigo-500/40 text-[11px] text-indigo-200 cursor-pointer"
                          >
                            确认绑定
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Optional Local Scope Binding Selector for Scoped Modules (Materials / Content / Form) */}
                  {(mod.id === 'material_texture' ||
                    mod.id === 'content_design' ||
                    mod.id === 'form_expression') && (
                    <div className="flex items-center gap-1.5 text-[10px]">
                      <span className="text-zinc-500">作用域:</span>
                      <select
                        value={moduleScope}
                        onChange={(e) =>
                          setModuleScopeOverrides((prev) => ({
                            ...prev,
                            [mod.id]: e.target.value,
                          }))
                        }
                        className="bg-zinc-950 border border-zinc-800 rounded px-2 py-0.5 text-[10px] text-zinc-200 focus:outline-none focus:border-indigo-500"
                      >
                        {config.scopes.map((sc) => (
                          <option key={sc.id} value={sc.id}>
                            {sc.name.zh}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}

                  {/* Level 1 Curated Chips (Dynamically Prioritized) */}
                  <div className="flex flex-wrap gap-1.5">
                    {rankedCurated.map(({ entry }) =>
                      renderEntryChip(
                        entry,
                        mod.id === 'material_texture' || mod.id === 'form_expression'
                          ? moduleScope
                          : undefined,
                      ),
                    )}
                  </div>

                  {/* Level 2 Progressive Expansion: Inline Common Dimensions */}
                  {mod.expandableDimensionIds.length > 0 && (
                    <div className="pt-1 border-t border-zinc-800/60">
                      <div className="flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedDimsModules((prev) => ({
                              ...prev,
                              [mod.id]: !prev[mod.id],
                            }))
                          }
                          className="text-[11px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
                        >
                          <Sliders className="w-3 h-3" />
                          {isDimsExpanded
                            ? '收起维度'
                            : `更多维度 (${mod.expandableDimensionIds.length})`}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            jumpToProCategory(mod.refineCategoryId, undefined, {
                              label: `返回快捷工作台 · ${mod.name.zh}`,
                              moduleId: mod.id,
                            })
                          }
                          className="text-[10px] text-zinc-500 hover:text-zinc-300 flex items-center gap-1 cursor-pointer"
                        >
                          <Layers className="w-3 h-3" />
                          全部原子 →
                        </button>
                      </div>

                      {isDimsExpanded && (
                        <div className="mt-2.5 space-y-2.5 pl-2.5 border-l border-zinc-800">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] text-zinc-500">常用参数维度</span>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedDimsModules((prev) => ({
                                  ...prev,
                                  [mod.id]: false,
                                }))
                              }
                              className="text-[10px] text-zinc-400 hover:text-zinc-200 flex items-center gap-0.5 cursor-pointer"
                            >
                              <ArrowLeft className="w-2.5 h-2.5" />
                              返回精简
                            </button>
                          </div>
                          {mod.expandableDimensionIds.map((dimId) => {
                            const dim = lexicon.getDimension(dimId);
                            const entries = lexicon.getEntriesByDimension(dimId, 'pro');
                            if (!dim || entries.length === 0) return null;
                            const topEntries = sortEntriesByPriority(entries, priorityCtx).slice(
                              0,
                              12,
                            );
                            return (
                              <div key={dimId} className="space-y-1.5">
                                <div className="flex items-center justify-between text-[10px]">
                                  <span className="font-medium text-zinc-300">
                                    {dim.name.zh}{' '}
                                    <span className="font-mono text-zinc-500">[{dim.type}]</span>
                                  </span>
                                  {entries.length > 12 && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        jumpToProCategory(dim.categoryId, undefined, {
                                          label: `返回快捷工作台 · ${mod.name.zh}`,
                                          moduleId: mod.id,
                                        })
                                      }
                                      className="text-indigo-400 hover:text-indigo-300 cursor-pointer"
                                    >
                                      查看全部 {entries.length} 项 →
                                    </button>
                                  )}
                                </div>
                                <div className="flex flex-wrap gap-1">
                                  {topEntries.map(({ entry }) =>
                                    renderEntryChip(
                                      entry,
                                      mod.id === 'material_texture' || mod.id === 'form_expression'
                                        ? moduleScope
                                        : undefined,
                                    ),
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
};
