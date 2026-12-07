import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Clock,
  Crosshair,
  Plus,
  Search,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type { LexiconEntry } from '../domain';
import { LAYER_METADATA } from '../domain';
import { PRESET_DOMAIN_META, runQuickSearch } from '../interaction';
import { useStudioStore } from '../store';

const PRIORITY_BADGE = {
  core: { label: '核心', cls: 'bg-indigo-500/20 text-indigo-300' },
  common: { label: '常用', cls: 'bg-emerald-500/15 text-emerald-300' },
  pro: { label: '专业', cls: 'bg-zinc-800 text-zinc-300' },
  advanced: { label: '高级', cls: 'bg-zinc-800/80 text-zinc-400' },
};

export const CommandSearchModal: React.FC = () => {
  const open = useStudioStore((s) => s.commandSearchOpen);
  const setOpen = useStudioStore((s) => s.setCommandSearchOpen);
  const lexicon = useStudioStore((s) => s.lexicon);
  const config = useStudioStore((s) => s.config);
  const prefs = useStudioStore((s) => s.prefs);
  const getActiveWorkspace = useStudioStore((s) => s.getActiveWorkspace);
  const getAllModularPresets = useStudioStore((s) => s.getAllModularPresets);

  const toggleEntry = useStudioStore((s) => s.toggleEntry);
  const toggleFavoriteEntry = useStudioStore((s) => s.toggleFavoriteEntry);
  const jumpToProCategory = useStudioStore((s) => s.jumpToProCategory);
  const openPresetModal = useStudioStore((s) => s.openPresetModal);

  const [query, setQuery] = useState('');
  const [scopeOverride, setScopeOverride] = useState<string>('default');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20);
    } else {
      setQuery('');
    }
  }, [open]);

  const activeWorkspace = getActiveWorkspace();
  const allPresets = getAllModularPresets();

  const results = useMemo(
    () =>
      runQuickSearch({
        query,
        lexicon,
        allPresets,
        config,
        workspace: activeWorkspace,
        prefs,
        limit: 36,
      }),
    [query, lexicon, allPresets, config, activeWorkspace, prefs],
  );

  const selectedIds = useMemo(
    () => new Set(config.parameters.map((p) => lexicon.getEntry(p.entryId)?.id ?? p.entryId)),
    [config.parameters, lexicon],
  );

  if (!open) return null;

  const handleToggle = (entry: LexiconEntry) => {
    toggleEntry(entry.id, scopeOverride === 'default' ? undefined : scopeOverride);
  };

  const renderRow = (entry: LexiconEntry, extraTag?: string, priorityKey?: keyof typeof PRIORITY_BADGE) => {
    const selected = selectedIds.has(entry.id);
    const fav = prefs.favoriteEntryIds.includes(entry.id);
    const layer = LAYER_METADATA.find((l) => l.id === entry.layer);
    const dim = lexicon.getDimension(entry.controlDimension);

    return (
      <div
        key={`${entry.id}-${extraTag ?? 'hit'}`}
        className={`px-3 py-2 rounded-md border flex items-center justify-between gap-2 transition-colors ${
          selected
            ? 'bg-indigo-500/15 border-indigo-500/45'
            : 'bg-zinc-900/50 border-zinc-800/80 hover:border-zinc-700'
        }`}
      >
        <button
          type="button"
          onClick={() => handleToggle(entry)}
          className="flex-1 min-w-0 text-left flex items-center gap-2 cursor-pointer"
        >
          <span
            className={`w-4 h-4 rounded flex items-center justify-center shrink-0 border ${
              selected
                ? 'bg-indigo-500 border-indigo-400 text-white'
                : 'border-zinc-700 text-zinc-500'
            }`}
          >
            {selected ? <Check className="w-3 h-3" /> : <Plus className="w-3 h-3" />}
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-xs font-medium text-zinc-100">{entry.name.zh}</span>
              <span className="text-[10px] font-mono text-zinc-500">{entry.name.en}</span>
              {entry.granularity === 'composite' && (
                <span className="text-[9px] px-1 rounded bg-amber-500/15 text-amber-300">复合</span>
              )}
              {entry.granularity === 'high_level' && (
                <span className="text-[9px] px-1 rounded bg-indigo-500/15 text-indigo-300">高阶</span>
              )}
              {entry.granularity === 'atomic' && (
                <span className="text-[9px] px-1 rounded bg-zinc-800 text-zinc-400">原子</span>
              )}
              {priorityKey && (
                <span className={`text-[9px] px-1 rounded ${PRIORITY_BADGE[priorityKey].cls}`}>
                  {PRIORITY_BADGE[priorityKey].label}
                </span>
              )}
              {extraTag && (
                <span className="text-[9px] px-1 rounded bg-sky-500/15 text-sky-300">
                  {extraTag}
                </span>
              )}
            </div>
            <div className="text-[10px] text-zinc-500 truncate mt-0.5">
              {layer?.name.zh} · {dim?.name.zh ?? entry.controlDimension} [{entry.dimensionType}]
            </div>
          </div>
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => toggleFavoriteEntry(entry.id)}
            title={fav ? '取消收藏' : '收藏词条'}
            className={`p-1 rounded cursor-pointer ${
              fav ? 'text-amber-400' : 'text-zinc-500 hover:text-amber-300'
            }`}
          >
            <Star className={`w-3.5 h-3.5 ${fav ? 'fill-amber-400' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => {
              jumpToProCategory(entry.categoryId, entry.id);
              setOpen(false);
            }}
            title="在专业模式中定位该词条所属维度"
            className="p-1 rounded text-zinc-500 hover:text-indigo-300 hover:bg-zinc-800 cursor-pointer"
          >
            <Crosshair className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center pt-[8vh] px-4">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-xs"
        onClick={() => setOpen(false)}
      />
      <div className="relative z-10 w-full max-w-2xl max-h-[78vh] flex flex-col rounded-xl border border-zinc-700/80 bg-zinc-950 shadow-2xl overflow-hidden">
        {/* Search Header */}
        <div className="px-4 py-3 border-b border-zinc-800 flex items-center gap-2.5">
          <Search className="w-4 h-4 text-indigo-400 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') setOpen(false);
            }}
            placeholder="检索全部词条、同义词或预设..."
            className="flex-1 bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
          />
          <select
            value={scopeOverride}
            onChange={(e) => setScopeOverride(e.target.value)}
            aria-label="快捷添加作用域"
            className="bg-zinc-900 border border-zinc-800 rounded px-2 py-1 text-[11px] text-zinc-300 focus:outline-none"
          >
            <option value="default">按词条默认作用域</option>
            {config.scopes.map((sc) => (
              <option key={sc.id} value={sc.id}>
                强制绑定 @{sc.name.zh}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1 rounded text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Results Body */}
        <div className="flex-1 overflow-y-auto p-3.5 space-y-4">
          {/* Active Query Results */}
          {query.trim() ? (
            <>
              {results.matchingPresets.length > 0 && (
                <section className="space-y-1.5">
                  <h3 className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/90 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    匹配的模块化预设（{results.matchingPresets.length}）
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                    {results.matchingPresets.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          openPresetModal(p.id);
                        }}
                        className="p-2 rounded-md border border-zinc-800 bg-zinc-900/60 hover:border-amber-500/40 text-left cursor-pointer"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="text-xs font-medium text-zinc-100">{p.title}</span>
                          <span className="text-[9px] px-1 rounded bg-zinc-800 text-zinc-400">
                            {PRESET_DOMAIN_META[p.domain].zh}
                          </span>
                        </div>
                        <p className="text-[10px] text-zinc-500 mt-0.5 truncate">{p.subtitle}</p>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              <section className="space-y-1.5">
                <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  全层级词条命中（{results.matchingEntries.length}）
                </h3>
                {results.matchingEntries.length === 0 ? (
                  <div className="py-8 text-center text-xs text-zinc-500">
                    未找到匹配的词条，可尝试切换英文原名或更简短关键词。
                  </div>
                ) : (
                  <div className="space-y-1">
                    {results.matchingEntries.map((item) =>
                      renderRow(item.entry, item.reasons[0], item.priority),
                    )}
                  </div>
                )}
              </section>
            </>
          ) : (
            /* Empty Query Discovery: Recent, Favorites, Related Recommendations, Presets */
            <>
              {results.relatedSuggestions.length > 0 && (
                <section className="space-y-1.5">
                  <h3 className="text-[10px] font-semibold uppercase tracking-wider text-sky-300/90 flex items-center gap-1">
                    <Sparkles className="w-3 h-3" />
                    关联推荐
                  </h3>
                  <div className="space-y-1">
                    {results.relatedSuggestions.map((s) =>
                      renderRow(s.entry, `关联自「${s.fromEntryName}」`),
                    )}
                  </div>
                </section>
              )}

              {results.favoriteEntries.length > 0 && (
                <section className="space-y-1.5">
                  <h3 className="text-[10px] font-semibold uppercase tracking-wider text-amber-300/90 flex items-center gap-1">
                    <Star className="w-3 h-3 fill-amber-400" />
                    我的收藏（{results.favoriteEntries.length}）
                  </h3>
                  <div className="space-y-1">
                    {results.favoriteEntries.map((e) => renderRow(e, '已收藏'))}
                  </div>
                </section>
              )}

              {results.recentEntries.length > 0 && (
                <section className="space-y-1.5">
                  <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    最近使用
                  </h3>
                  <div className="space-y-1">
                    {results.recentEntries.map((e) => renderRow(e, '最近'))}
                  </div>
                </section>
              )}

              <section className="space-y-1.5">
                <h3 className="text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                  常用组合预设
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                  {results.matchingPresets.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        openPresetModal(p.id);
                      }}
                      className="p-2 rounded-md border border-zinc-800 bg-zinc-900/50 hover:border-amber-500/40 text-left cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-medium text-zinc-200">{p.title}</span>
                        <span className="text-[9px] px-1 rounded bg-zinc-800 text-zinc-400">
                          {PRESET_DOMAIN_META[p.domain].zh}
                        </span>
                      </div>
                      <p className="text-[10px] text-zinc-500 mt-0.5 truncate">{p.subtitle}</p>
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
