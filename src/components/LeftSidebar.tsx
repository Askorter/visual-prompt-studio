import React, { useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { ConcreteMedium, LayerId } from '../domain';
import { getScopeById, LAYER_METADATA, MEDIUM_METADATA } from '../domain';
import { BUILTIN_PRESETS } from '../lexicon';
import { useStudioStore } from '../store';

const CONCRETE_MEDIA = MEDIUM_METADATA.filter((m) => m.id !== 'unrestricted') as Array<
  (typeof MEDIUM_METADATA)[number] & { id: ConcreteMedium }
>;

export const LeftSidebar: React.FC = () => {
  const lexicon = useStudioStore((s) => s.lexicon);
  const config = useStudioStore((s) => s.config);
  const activeCategoryId = useStudioStore((s) => s.activeCategoryId);
  const activeScopeFilter = useStudioStore((s) => s.activeScopeFilter);
  const searchQuery = useStudioStore((s) => s.searchQuery);
  const viewTier = useStudioStore((s) => s.viewTier);

  const setSearchQuery = useStudioStore((s) => s.setSearchQuery);
  const setActiveCategoryId = useStudioStore((s) => s.setActiveCategoryId);
  const setPrimaryMedium = useStudioStore((s) => s.setPrimaryMedium);
  const addAuxiliaryMedium = useStudioStore((s) => s.addAuxiliaryMedium);
  const removeAuxiliaryMedium = useStudioStore((s) => s.removeAuxiliaryMedium);
  const openPresetModal = useStudioStore((s) => s.openPresetModal);
  const getActiveWorkspace = useStudioStore((s) => s.getActiveWorkspace);
  const setMobileTab = useStudioStore((s) => s.setMobileTab);
  const activeWorkspace = getActiveWorkspace();

  const [collapsedLayers, setCollapsedLayers] = useState<Record<string, boolean>>({});
  const [showAuxPicker, setShowAuxPicker] = useState(false);
  const [auxMediumDraft, setAuxMediumDraft] = useState<ConcreteMedium>('painting_2d');
  const [auxScopeDraft, setAuxScopeDraft] = useState<string>('background');

  const toggleLayerCollapse = (layerId: LayerId) => {
    setCollapsedLayers((prev) => ({ ...prev, [layerId]: !prev[layerId] }));
  };

  // Count selected entries per category
  const selectedCountByCategory = new Map<string, number>();
  for (const param of config.parameters) {
    const entry = lexicon.getEntry(param.entryId);
    if (!entry) continue;
    selectedCountByCategory.set(
      entry.categoryId,
      (selectedCountByCategory.get(entry.categoryId) ?? 0) + 1,
    );
  }

  const auxMediumIds = config.auxiliaryMedia.map((a) => a.medium);

  return (
    <aside className="h-full flex flex-col bg-zinc-950 border-r border-zinc-800/90 overflow-hidden">
      {/* Global Search */}
      <div className="p-2.5 border-b border-zinc-800/80">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="检索术语 / 拼音..."
            aria-label="全局检索词条"
            className="w-full bg-zinc-900 border border-zinc-800 focus:border-indigo-500/70 focus:outline-none rounded-md pl-8 pr-7 py-1.5 text-xs text-zinc-100 placeholder:text-zinc-500"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="清空搜索"
              className="absolute right-2 top-1/2 -translate-y-1/2 text-zinc-500 hover:text-zinc-300 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto px-2.5 py-2.5 space-y-4">
        {/* Primary & Auxiliary Media Selector */}
        <section>
          <div className="flex items-center justify-between mb-1.5">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              主表现媒介
            </h2>
          </div>

          <div className="grid grid-cols-2 gap-1">
            {MEDIUM_METADATA.map((m) => {
              const active = config.primaryMedium === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  title={m.description}
                  onClick={() => setPrimaryMedium(m.id)}
                  className={`px-2 py-1.5 rounded text-left text-[11px] border transition-colors cursor-pointer ${
                    active
                      ? 'bg-indigo-500/15 border-indigo-500/50 text-indigo-200 font-medium'
                      : 'bg-zinc-900/60 border-zinc-800/90 text-zinc-400 hover:text-zinc-200 hover:border-zinc-700'
                  }`}
                >
                  {m.shortName}
                </button>
              );
            })}
          </div>

          {/* Auxiliary Media (Cross-media fusion) */}
          <div className="mt-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-zinc-500">跨媒介绑定</span>
              <button
                type="button"
                onClick={() => setShowAuxPicker((v) => !v)}
                className="text-[10px] text-indigo-400 hover:text-indigo-300 flex items-center gap-0.5 cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                绑定
              </button>
            </div>

            {config.auxiliaryMedia.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-1.5">
                {config.auxiliaryMedia.map((aux) => {
                  const mName =
                    MEDIUM_METADATA.find((x) => x.id === aux.medium)?.shortName ?? aux.medium;
                  const sName = getScopeById(config.scopes, aux.scopeId)?.name.zh ?? aux.scopeId;
                  return (
                    <span
                      key={`${aux.medium}@${aux.scopeId}`}
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/10 border border-amber-500/30 text-[10px] text-amber-200"
                    >
                      {mName}
                      <span className="text-amber-400/70">@{sName}</span>
                      <button
                        type="button"
                        onClick={() => removeAuxiliaryMedium(aux.medium, aux.scopeId)}
                        className="hover:text-white cursor-pointer"
                        aria-label={`移除辅助媒介 ${mName}`}
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </span>
                  );
                })}
              </div>
            )}

            {showAuxPicker && (
              <div className="mt-1.5 p-2 rounded-md bg-zinc-900 border border-zinc-800 space-y-1.5">
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={auxMediumDraft}
                    onChange={(e) => setAuxMediumDraft(e.target.value as ConcreteMedium)}
                    className="bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-[11px] text-zinc-200 focus:outline-none"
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
                    className="bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-[11px] text-zinc-200 focus:outline-none"
                  >
                    {config.scopes.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        @{sc.name.zh}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex justify-end gap-1">
                  <button
                    type="button"
                    onClick={() => setShowAuxPicker(false)}
                    className="px-2 py-0.5 text-[10px] text-zinc-400 hover:text-zinc-200 cursor-pointer"
                  >
                    取消
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      addAuxiliaryMedium(auxMediumDraft, auxScopeDraft);
                      setShowAuxPicker(false);
                    }}
                    className="px-2 py-0.5 text-[10px] rounded bg-indigo-500/25 border border-indigo-500/40 text-indigo-200 hover:bg-indigo-500/35 cursor-pointer"
                  >
                    添加跨媒介
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* 5-Layer Collapsible Category Tree */}
        <section>
          <div className="flex items-center justify-between mb-1.5">
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              五层视觉参数体系
            </h2>
            <span className="text-[10px] text-zinc-500">
              {lexicon.dimensions.length}维 · {lexicon.entries.length}词
            </span>
          </div>

          <div className="space-y-1">
            {LAYER_METADATA.map((layer) => {
              const categories = lexicon.getCategoriesByLayer(layer.id);
              const collapsed = Boolean(collapsedLayers[layer.id]);
              return (
                <div
                  key={layer.id}
                  className="rounded-md border border-zinc-800/70 bg-zinc-900/30 overflow-hidden"
                >
                  <button
                    type="button"
                    title={layer.question}
                    onClick={() => toggleLayerCollapse(layer.id)}
                    className="w-full px-2 py-1.5 flex items-center justify-between text-left hover:bg-zinc-900/80 transition-colors cursor-pointer"
                  >
                    <div className="min-w-0">
                      <div className="text-[11px] font-medium text-zinc-200 truncate">
                        {layer.name.zh}
                      </div>
                    </div>
                    {collapsed ? (
                      <ChevronRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                    ) : (
                      <ChevronDown className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                    )}
                  </button>

                  {!collapsed && (
                    <div className="border-t border-zinc-800/60 py-1 px-1 space-y-0.5">
                      {categories.map((cat) => {
                        const isActive = !searchQuery && activeCategoryId === cat.id;
                        const entryCount = lexicon.getEntriesByCategory(cat.id, viewTier).length;
                        const selectedCount = selectedCountByCategory.get(cat.id) ?? 0;

                        const isDimmedForMedium =
                          cat.applicableMedia !== 'all' &&
                          config.primaryMedium !== 'unrestricted' &&
                          !cat.applicableMedia.includes(config.primaryMedium) &&
                          !auxMediumIds.some((m) => cat.applicableMedia.includes(m));

                        const isDimmedForScope =
                          activeScopeFilter !== 'all' &&
                          cat.applicableScopes &&
                          cat.applicableScopes !== 'all' &&
                          !cat.applicableScopes.includes(activeScopeFilter as never);

                        const isDimmed = isDimmedForMedium || Boolean(isDimmedForScope);

                        const isWorkspaceBoosted = activeWorkspace.boostedCategoryIds.includes(cat.id);

                        return (
                          <button
                            key={cat.id}
                            type="button"
                            onClick={() => {
                              setActiveCategoryId(cat.id);
                              setMobileTab('browse');
                            }}
                            className={`w-full px-2 py-1 rounded text-left flex items-center justify-between gap-1.5 text-[11px] transition-colors cursor-pointer ${
                              isActive
                                ? 'bg-indigo-500/20 text-indigo-200 font-medium'
                                : isDimmed
                                  ? 'text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/40'
                                  : 'text-zinc-300 hover:bg-zinc-800/60'
                            }`}
                          >
                            <span className="truncate flex items-center gap-1.5">
                              {isWorkspaceBoosted && (
                                <span
                                  title={`当前工作空间「${activeWorkspace.name.zh}」高频优先分类`}
                                  className="w-1.5 h-1.5 rounded-full bg-indigo-400 shrink-0"
                                />
                              )}
                              <span className="text-[9px] font-mono text-zinc-600 shrink-0">
                                {cat.sectionCode}
                              </span>
                              <span className="truncate">{cat.name.zh}</span>
                              {cat.isCompositeCategory && (
                                <span
                                  title="复合快捷概念，支持一键展开为原子参数"
                                  className="text-[9px] px-1 rounded bg-amber-500/15 text-amber-300/90 shrink-0"
                                >
                                  复合
                                </span>
                              )}
                              {isDimmedForMedium && (
                                <span
                                  title="该分类为其他媒介专属，仍可点击查看或跨媒介混用"
                                  className="text-[9px] px-1 rounded bg-zinc-800 text-zinc-500 shrink-0"
                                >
                                  跨媒介
                                </span>
                              )}
                            </span>
                            <span className="flex items-center gap-1 shrink-0">
                              {selectedCount > 0 && (
                                <span className="text-[10px] px-1.5 rounded-full bg-indigo-500/30 text-indigo-200">
                                  {selectedCount}
                                </span>
                              )}
                              <span className="text-[10px] text-zinc-500">{entryCount}</span>
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </section>

        {/* Built-in Example Recipes */}
        <section className="pb-2">
          <div className="flex items-center gap-1.5 mb-1.5">
            <Sparkles className="w-3 h-3 text-amber-400" />
            <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              示例配方
            </h2>
          </div>
          <div className="space-y-1.5">
            {BUILTIN_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  openPresetModal(`mod_${preset.id}`);
                  setMobileTab('output');
                }}
                className="w-full p-2 rounded-md border border-zinc-800/80 bg-zinc-900/40 hover:bg-zinc-900 hover:border-indigo-500/40 text-left transition-colors cursor-pointer group"
              >
                <div className="flex items-start justify-between gap-1">
                  <span className="text-[11px] font-medium text-zinc-200 group-hover:text-indigo-200 leading-snug">
                    {preset.title}
                  </span>
                  <BookOpen className="w-3 h-3 text-zinc-600 group-hover:text-indigo-400 shrink-0 mt-0.5" />
                </div>
                <p className="text-[10px] text-zinc-500 mt-1 line-clamp-2 leading-relaxed">
                  {preset.subtitle}
                </p>
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {preset.tags.map((t) => (
                    <span
                      key={t}
                      className="text-[9px] px-1.5 py-0.5 rounded bg-zinc-800/90 text-zinc-400"
                    >
                      {t}
                    </span>
                  ))}
                </div>
              </button>
            ))}
          </div>
        </section>
      </div>
    </aside>
  );
};
