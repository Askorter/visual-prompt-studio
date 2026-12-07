import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Ban,
  Check,
  ChevronDown,
  ChevronUp,
  Info,
  Layers,
  Plus,
  Sparkles,
  Star,
  Tag,
  Wrench,
  X,
} from 'lucide-react';
import type { ControlDimensionMeta, DimensionType, LexiconEntry } from '../domain';
import { getScopeById, isScopeApplicable, LAYER_METADATA } from '../domain';
import { scoreDimension, type PriorityContext } from '../interaction';
import { useStudioStore } from '../store';

const DIM_TYPE_LABEL: Record<DimensionType, { badge: string; title: string; cls: string }> = {
  S: { badge: '[S] 单选', title: '单选枚举：同作用域内互斥', cls: 'bg-sky-500/15 text-sky-300 border-sky-500/30' },
  M: { badge: '[M] 多选', title: '多选集合：同作用域可自由叠加', cls: 'bg-zinc-800 text-zinc-300 border-zinc-700' },
  O: { badge: '[O] 有序', title: '有序等级：同作用域内单选分档', cls: 'bg-violet-500/15 text-violet-300 border-violet-500/30' },
  H: { badge: '[H] 层级', title: '层级分类：按父子类目组织', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  N: { badge: '[N] 数值', title: '数值或等效量化参数', cls: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  T: { badge: '[T] 文本', title: '自由文本扩展项', cls: 'bg-zinc-800 text-zinc-300 border-zinc-700' },
  R: { badge: '[R] 关系', title: '对象引用或空间关系', cls: 'bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-500/30' },
  C: { badge: '[C] 复合', title: '复合概念/快捷预设：支持一键展开为原子参数', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/35' },
};

const QUICK_SCOPE_FILTERS = [
  { id: 'all', label: '全部作用域' },
  { id: 'global', label: '全局' },
  { id: 'subject', label: '主体' },
  { id: 'character', label: '角色' },
  { id: 'face', label: '面部' },
  { id: 'hair', label: '头发' },
  { id: 'skin', label: '皮肤' },
  { id: 'outfit', label: '服装' },
  { id: 'environment', label: '环境' },
];

export const CenterWorkspace: React.FC = () => {
  const lexicon = useStudioStore((s) => s.lexicon);
  const config = useStudioStore((s) => s.config);
  const activeCategoryId = useStudioStore((s) => s.activeCategoryId);
  const activeScopeFilter = useStudioStore((s) => s.activeScopeFilter);
  const searchQuery = useStudioStore((s) => s.searchQuery);
  const viewTier = useStudioStore((s) => s.viewTier);
  const prefs = useStudioStore((s) => s.prefs);
  const locatedEntryId = useStudioStore((s) => s.locatedEntryId);
  const quickReturnContext = useStudioStore((s) => s.quickReturnContext);
  const getActiveWorkspace = useStudioStore((s) => s.getActiveWorkspace);

  const updateContentSlot = useStudioStore((s) => s.updateContentSlot);
  const addNegativeFreeText = useStudioStore((s) => s.addNegativeFreeText);
  const removeNegativeFreeText = useStudioStore((s) => s.removeNegativeFreeText);
  const toggleEntry = useStudioStore((s) => s.toggleEntry);
  const toggleFavoriteEntry = useStudioStore((s) => s.toggleFavoriteEntry);
  const addEntryAtScope = useStudioStore((s) => s.addEntryAtScope);
  const setInspectedEntryId = useStudioStore((s) => s.setInspectedEntryId);
  const setActiveScopeFilter = useStudioStore((s) => s.setActiveScopeFilter);
  const clearLocatedEntry = useStudioStore((s) => s.clearLocatedEntry);
  const returnToQuickWorkbench = useStudioStore((s) => s.returnToQuickWorkbench);

  const [contentExpanded, setContentExpanded] = useState(true);
  const [negDraft, setNegDraft] = useState('');
  const [scopeMenuEntryId, setScopeMenuEntryId] = useState<string | null>(null);
  const [listFilter, setListFilter] = useState<'all' | 'fit' | 'selected'>('all');

  const auxMediumIds = useMemo(
    () => config.auxiliaryMedia.map((a) => a.medium),
    [config.auxiliaryMedia],
  );

  const activeCategory = lexicon.getCategory(activeCategoryId);

  const selectedByEntryId = useMemo(() => {
    const map = new Map<string, Array<{ uid: string; scopeId: string; polarity: string }>>();
    for (const p of config.parameters) {
      const resolvedId = lexicon.getEntry(p.entryId)?.id ?? p.entryId;
      const list = map.get(resolvedId) ?? [];
      list.push({ uid: p.uid, scopeId: p.scopeId, polarity: p.polarity });
      map.set(resolvedId, list);
    }
    return map;
  }, [config.parameters, lexicon]);

  const rawEntries: LexiconEntry[] = useMemo(() => {
    if (searchQuery.trim()) {
      return lexicon.search(searchQuery, { tier: viewTier });
    }
    if (!activeCategoryId) return [];
    return lexicon.getEntriesByCategory(activeCategoryId, viewTier);
  }, [lexicon, searchQuery, activeCategoryId, viewTier]);

  const visibleEntries: LexiconEntry[] = useMemo(() => {
    let list = rawEntries;
    if (activeScopeFilter !== 'all') {
      list = list.filter((e) =>
        isScopeApplicable(config.scopes, activeScopeFilter, e.applicableScopes),
      );
    }
    if (listFilter === 'selected') {
      return list.filter((e) => selectedByEntryId.has(e.id));
    }
    if (listFilter === 'fit') {
      return list.filter(
        (e) =>
          lexicon.isEntryApplicableToMedia(e, config.primaryMedium, auxMediumIds).status !==
          'inapplicable',
      );
    }
    return list;
  }, [
    rawEntries,
    activeScopeFilter,
    config.scopes,
    listFilter,
    selectedByEntryId,
    lexicon,
    config.primaryMedium,
    auxMediumIds,
  ]);

  const activeWorkspace = getActiveWorkspace();
  const priorityCtx: PriorityContext = useMemo(
    () => ({
      workspace: activeWorkspace,
      primaryMedium: config.primaryMedium,
      auxiliaryMedia: auxMediumIds,
      config,
      prefs,
    }),
    [activeWorkspace, config, auxMediumIds, prefs],
  );

  // Group entries by ControlDimension in category browse mode, ranked by dynamic priority
  const dimensionGroups = useMemo(() => {
    if (searchQuery.trim()) return null;
    const grouped = new Map<string, { meta?: ControlDimensionMeta; entries: LexiconEntry[] }>();
    for (const entry of visibleEntries) {
      const existing = grouped.get(entry.controlDimension);
      if (existing) {
        existing.entries.push(entry);
      } else {
        grouped.set(entry.controlDimension, {
          meta: lexicon.getDimension(entry.controlDimension),
          entries: [entry],
        });
      }
    }
    return [...grouped.entries()]
      .map(([dimId, val]) => {
        const scored = val.meta ? scoreDimension(val.meta, priorityCtx) : undefined;
        return {
          dimId,
          meta: val.meta,
          entries: val.entries,
          priority: scored?.priority ?? 'pro',
          score: scored?.score ?? 0,
        };
      })
      .sort((a, b) => b.score - a.score);
  }, [visibleEntries, searchQuery, lexicon, priorityCtx]);

  const handleAddNeg = () => {
    if (!negDraft.trim()) return;
    addNegativeFreeText(negDraft);
    setNegDraft('');
  };

  const renderEntryCard = (entry: LexiconEntry) => {
    const bindings = selectedByEntryId.get(entry.id) ?? [];
    const isSelected = bindings.length > 0;
    const mediaFit = lexicon.isEntryApplicableToMedia(
      entry,
      config.primaryMedium,
      auxMediumIds,
    );
    const layerMeta = LAYER_METADATA.find((l) => l.id === entry.layer);
    const preferredClickScope =
      activeScopeFilter !== 'all' &&
      isScopeApplicable(config.scopes, activeScopeFilter, entry.applicableScopes)
        ? activeScopeFilter
        : undefined;

    const isLocated = locatedEntryId === entry.id;
    const isFav = prefs.favoriteEntryIds.includes(entry.id);

    return (
      <div
        key={entry.id}
        className={`relative rounded-lg border p-2.5 transition-all flex flex-col justify-between gap-2 ${
          isLocated
            ? 'bg-indigo-500/20 border-indigo-400 ring-2 ring-indigo-400/50 shadow-md shadow-indigo-950/50'
            : isSelected
              ? 'bg-indigo-500/10 border-indigo-500/60 shadow-sm shadow-indigo-950/30'
              : mediaFit.status === 'inapplicable'
                ? 'bg-zinc-900/30 border-zinc-800/70 opacity-75 hover:opacity-100 hover:border-zinc-700'
                : 'bg-zinc-900/60 border-zinc-800/90 hover:border-zinc-600 hover:bg-zinc-900'
        }`}
      >
        {isLocated && (
          <div className="flex items-center justify-between text-[10px] text-indigo-200 pb-1 border-b border-indigo-500/30">
            <span>已定位到此参数</span>
            <button
              type="button"
              onClick={clearLocatedEntry}
              className="text-indigo-300 hover:text-white cursor-pointer"
            >
              清除高亮
            </button>
          </div>
        )}
        <div
          role="button"
          tabIndex={0}
          onClick={() => toggleEntry(entry.id, preferredClickScope)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              toggleEntry(entry.id, preferredClickScope);
            }
          }}
          className="cursor-pointer focus:outline-none"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-xs font-semibold text-zinc-100">{entry.name.zh}</span>
                {entry.granularity === 'composite' && entry.composedOf && entry.composedOf.length > 0 && (
                  <span
                    title={`复合概念：含 ${entry.composedOf.length} 个原子参数，选中后可一键展开`}
                    className="inline-flex items-center gap-0.5 text-[9px] px-1 py-0.2 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300"
                  >
                    <Layers className="w-2.5 h-2.5" />
                    {entry.composedOf.length}项
                  </span>
                )}
                {entry.hierarchyGroup && (
                  <span className="text-[9px] px-1 rounded bg-zinc-800/90 text-zinc-400">
                    {entry.hierarchyGroup.zh}
                  </span>
                )}
                {isSelected && (
                  <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.2 rounded-full bg-indigo-500/25 text-indigo-200">
                    <Check className="w-2.5 h-2.5" />
                    {bindings
                      .map(
                        (b) =>
                          `${b.polarity === 'negative' ? '排除·' : ''}${
                            getScopeById(config.scopes, b.scopeId)?.name.zh ?? b.scopeId
                          }`,
                      )
                      .join(', ')}
                  </span>
                )}
              </div>
              <div className="text-[10px] text-zinc-500 font-mono truncate mt-0.5">
                {entry.name.en}
              </div>
            </div>

            {/* Media applicability badge */}
            <div className="shrink-0">
              {mediaFit.status === 'recommended' && (
                <span className="inline-flex items-center gap-0.5 text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                  <Sparkles className="w-2.5 h-2.5" />
                  推荐
                </span>
              )}
              {mediaFit.status === 'auxiliary_match' && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300">
                  跨媒介
                </span>
              )}
              {mediaFit.status === 'inapplicable' && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 border border-zinc-700 text-zinc-400">
                  非当前主媒介
                </span>
              )}
            </div>
          </div>

          <p
            title={`${entry.summary.concept}\n视觉效果：${entry.summary.visualEffect}`}
            className="text-[10px] text-zinc-400/90 mt-1 line-clamp-1 leading-relaxed"
          >
            {entry.summary.concept}
          </p>
        </div>

        {/* Footer meta + non-blocking micro actions */}
        <div className="flex items-center justify-between gap-2 pt-1.5 border-t border-zinc-800/70 text-[10px]">
          <div className="flex items-center gap-1.5 text-zinc-500 min-w-0 truncate">
            <Tag className="w-2.5 h-2.5 shrink-0" />
            <span className="truncate">
              @{getScopeById(config.scopes, preferredClickScope ?? entry.defaultScope)?.name.zh ?? entry.defaultScope}
            </span>
            {searchQuery.trim() && layerMeta && (
              <span className="px-1 rounded bg-zinc-800/80 text-zinc-400 shrink-0">
                L{layerMeta.order} · [{entry.dimensionType}]
              </span>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setScopeMenuEntryId(scopeMenuEntryId === entry.id ? null : entry.id);
              }}
              title="绑定到指定作用域"
              className="px-1.5 py-0.5 rounded bg-zinc-800/80 hover:bg-zinc-700 text-zinc-300 flex items-center gap-0.5 cursor-pointer"
            >
              <Plus className="w-2.5 h-2.5" />
              作用域
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                addEntryAtScope(entry.id, preferredClickScope ?? entry.defaultScope, 'negative');
              }}
              title="作为负向排除项添加"
              className="px-1.5 py-0.5 rounded bg-zinc-800/80 hover:bg-rose-500/20 hover:text-rose-300 text-zinc-400 cursor-pointer"
            >
              排除
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                toggleFavoriteEntry(entry.id);
              }}
              title={isFav ? '取消收藏' : '加入收藏'}
              className={`p-1 rounded bg-zinc-800/80 hover:bg-amber-500/20 cursor-pointer ${
                isFav ? 'text-amber-400' : 'text-zinc-400 hover:text-amber-300'
              }`}
            >
              <Star className={`w-3 h-3 ${isFav ? 'fill-amber-400' : ''}`} />
            </button>

            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setInspectedEntryId(entry.id);
              }}
              title="查看概念解释、原子构成与关联术语"
              className="p-1 rounded bg-zinc-800/80 hover:bg-indigo-500/25 hover:text-indigo-200 text-zinc-400 cursor-pointer"
            >
              <Info className="w-3 h-3" />
            </button>
          </div>
        </div>

        {/* Lightweight inline scope binding popover */}
        {scopeMenuEntryId === entry.id && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="mt-1 p-2 rounded-md bg-zinc-950 border border-zinc-700 shadow-lg"
          >
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-[10px] text-zinc-400">选择绑定作用域：</span>
              <button
                type="button"
                onClick={() => setScopeMenuEntryId(null)}
                className="text-zinc-500 hover:text-zinc-300 cursor-pointer"
              >
                <X className="w-3 h-3" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1">
              {config.scopes.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    addEntryAtScope(entry.id, sc.id, 'positive');
                    setScopeMenuEntryId(null);
                  }}
                  className="px-1.5 py-0.5 rounded text-[10px] bg-zinc-900 border border-zinc-800 hover:border-indigo-500/60 hover:text-indigo-200 text-zinc-300 cursor-pointer"
                >
                  {sc.name.zh}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <main className="h-full flex flex-col bg-zinc-950/60 overflow-hidden">
      {/* Layer 1 Open Content Slots */}
      <section className="shrink-0 border-b border-zinc-800/90 bg-zinc-900/35">
        <button
          type="button"
          onClick={() => setContentExpanded((v) => !v)}
          className="w-full px-4 py-2 flex items-center justify-between text-left hover:bg-zinc-900/60 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-semibold text-zinc-200">
              内容描述
            </span>
            {(config.content.subject || config.content.environment) && (
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                已填写
              </span>
            )}
          </div>
          {contentExpanded ? (
            <ChevronUp className="w-3.5 h-3.5 text-zinc-400" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
          )}
        </button>

        {contentExpanded && (
          <div className="px-4 pb-3 pt-1 space-y-2">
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
                自由排除项:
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
                    aria-label={`移除排除项 ${item}`}
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                </span>
              ))}
              <div className="inline-flex items-center gap-1">
                <input
                  type="text"
                  value={negDraft}
                  onChange={(e) => setNegDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddNeg();
                    }
                  }}
                  placeholder="输入要排除的元素后回车..."
                  className="bg-zinc-950 border border-zinc-800 focus:border-rose-500/60 focus:outline-none rounded px-2 py-0.5 text-[11px] text-zinc-200 placeholder:text-zinc-600 w-44"
                />
                <button
                  type="button"
                  onClick={handleAddNeg}
                  className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-[10px] text-zinc-300 cursor-pointer"
                >
                  添加
                </button>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Active Category / Search Header + Conditional Scope & Media Filters */}
      <div className="shrink-0 px-4 py-2.5 border-b border-zinc-800/70 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2.5">
            {quickReturnContext && (
              <button
                type="button"
                onClick={returnToQuickWorkbench}
                className="px-2 py-1 rounded-md bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/40 text-[11px] text-indigo-200 flex items-center gap-1 shrink-0 transition-colors cursor-pointer"
              >
                <ArrowLeft className="w-3 h-3" />
                {quickReturnContext.label}
              </button>
            )}
            {searchQuery.trim() ? (
              <h1 className="text-sm font-semibold text-zinc-100">
                检索：「{searchQuery}」
                <span className="ml-2 text-xs font-normal text-zinc-500">
                  {visibleEntries.length} 条
                </span>
              </h1>
            ) : activeCategory ? (
              <div className="flex items-center gap-2" title={activeCategory.description}>
                <span className="text-[11px] font-mono px-1.5 py-0.5 rounded bg-zinc-900 border border-zinc-800 text-zinc-400">
                  {activeCategory.sectionCode}
                </span>
                <h1 className="text-sm font-semibold text-zinc-100">{activeCategory.name.zh}</h1>
                <span className="text-xs text-zinc-500 font-mono">{activeCategory.name.en}</span>
              </div>
            ) : (
              <h1 className="text-sm font-semibold text-zinc-100">请选择左侧分类</h1>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="inline-flex bg-zinc-900 border border-zinc-800 rounded p-0.5 text-[10px]">
              {(
                [
                  { id: 'all', label: `全部 (${rawEntries.length})` },
                  { id: 'fit', label: '适用媒介' },
                  { id: 'selected', label: '已选' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setListFilter(opt.id)}
                  className={`px-2 py-0.5 rounded transition-colors cursor-pointer ${
                    listFilter === opt.id
                      ? 'bg-zinc-800 text-zinc-100 font-medium'
                      : 'text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Conditional scope focus bar (avoids dumping irrelevant parameters when editing a specific object/part) */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          <span className="text-[10px] text-zinc-500 shrink-0 mr-1">聚焦作用域:</span>
          {QUICK_SCOPE_FILTERS.map((sf) => {
            const active = activeScopeFilter === sf.id;
            return (
              <button
                key={sf.id}
                type="button"
                onClick={() => setActiveScopeFilter(sf.id)}
                className={`px-2 py-0.5 rounded text-[10px] border shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-200 font-medium'
                    : 'bg-zinc-900/60 border-zinc-800/80 text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {sf.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* Entry Cards Area (Grouped by ControlDimension in category view) */}
      <div className="flex-1 overflow-y-auto p-4">
        {visibleEntries.length === 0 ? (
          <div className="h-48 flex flex-col items-center justify-center text-zinc-500 text-xs gap-1.5">
            <span>未找到匹配的视觉参数词条</span>
            {viewTier === 'quick' && (
              <span className="text-[11px] text-amber-300/80">
                当前为“快速风格模式”，可切换顶部至“专业参数模式”浏览全部原子控制维度
              </span>
            )}
            {activeScopeFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setActiveScopeFilter('all')}
                className="text-[11px] text-indigo-400 hover:text-indigo-300 underline cursor-pointer"
              >
                重置作用域筛选
              </button>
            )}
          </div>
        ) : dimensionGroups ? (
          <div className="space-y-5">
            {dimensionGroups.map(({ dimId, meta, entries }) => {
              const typeKey: DimensionType = meta?.type ?? entries[0]!.dimensionType;
              const typeBadge = DIM_TYPE_LABEL[typeKey];
              return (
                <section key={dimId} className="space-y-2">
                  <div className="flex items-center justify-between gap-2 pb-1 border-b border-zinc-800/80">
                    <div className="flex items-center gap-2 min-w-0 flex-wrap" title={meta?.description}>
                      <h2 className="text-xs font-semibold text-zinc-200">
                        {meta?.name.zh ?? dimId}
                      </h2>
                      {meta?.name.en && (
                        <span className="text-[10px] font-mono text-zinc-500">
                          {meta.name.en}
                        </span>
                      )}
                      <span
                        title={typeBadge.title}
                        className={`text-[9px] px-1.5 py-0.2 rounded border ${typeBadge.cls}`}
                      >
                        {typeBadge.badge}
                      </span>
                      {meta?.isProductionProcess && (
                        <span
                          title="制作/加工工艺维度（与最终视觉外观属性独立管理）"
                          className="inline-flex items-center gap-0.5 text-[9px] px-1.5 py-0.2 rounded bg-orange-500/15 border border-orange-500/30 text-orange-300"
                        >
                          <Wrench className="w-2.5 h-2.5" />
                          工艺
                        </span>
                      )}
                    </div>
                    <span className="text-[10px] text-zinc-500 shrink-0">{entries.length}</span>
                  </div>
                  <div className="grid grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3 gap-2">
                    {entries.map(renderEntryCard)}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-2 2xl:grid-cols-3 gap-2.5">
            {visibleEntries.map(renderEntryCard)}
          </div>
        )}
      </div>
    </main>
  );
};
