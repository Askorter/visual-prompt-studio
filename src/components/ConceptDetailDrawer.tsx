import React, { useState } from 'react';
import { AlertCircle, ArrowUpRight, Ban, BookOpen, Plus, X } from 'lucide-react';
import { getScopeById, LAYER_METADATA, MEDIUM_METADATA } from '../domain';
import { useStudioStore } from '../store';

export const ConceptDetailDrawer: React.FC = () => {
  const lexicon = useStudioStore((s) => s.lexicon);
  const config = useStudioStore((s) => s.config);
  const inspectedEntryId = useStudioStore((s) => s.inspectedEntryId);
  const setInspectedEntryId = useStudioStore((s) => s.setInspectedEntryId);
  const addEntryAtScope = useStudioStore((s) => s.addEntryAtScope);

  const entry = inspectedEntryId ? lexicon.getEntry(inspectedEntryId) : undefined;
  const [targetScope, setTargetScope] = useState<string>('');

  if (!entry) return null;

  const effectiveScope = targetScope || entry.defaultScope;
  const category = lexicon.getCategory(entry.categoryId);
  const dimMeta = lexicon.getDimension(entry.controlDimension);
  const layer = LAYER_METADATA.find((l) => l.id === entry.layer);

  const reviewBadge =
    entry.reviewStatus === 'verified'
      ? { label: '已实测验证', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' }
      : entry.reviewStatus === 'draft'
        ? { label: '草稿', cls: 'bg-zinc-800 text-zinc-400 border-zinc-700' }
        : { label: '待实测验证', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' };

  const granularityLabel =
    entry.granularity === 'composite'
      ? '复合快捷概念 [C]'
      : entry.granularity === 'high_level'
        ? '高阶艺术概念'
        : '原子视觉参数';

  const mediaLabels =
    entry.applicableMedia === 'all'
      ? ['全媒介通用']
      : entry.applicableMedia.map(
          (m) => MEDIUM_METADATA.find((x) => x.id === m)?.name.zh ?? m,
        );

  const renderRelationGroup = (title: string, ids?: string[], badgeClass = 'bg-zinc-800 text-zinc-300') => {
    if (!ids || ids.length === 0) return null;
    return (
      <div>
        <h4 className="text-[10px] uppercase tracking-wider text-zinc-500 mb-1.5">{title}</h4>
        <div className="flex flex-wrap gap-1.5">
          {ids.map((id) => {
            const rel = lexicon.getEntry(id);
            if (!rel) return null;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setTargetScope('');
                  setInspectedEntryId(rel.id);
                }}
                className={`px-2 py-1 rounded text-[11px] inline-flex items-center gap-1 hover:brightness-125 transition cursor-pointer ${badgeClass}`}
              >
                {rel.name.zh}
                <ArrowUpRight className="w-3 h-3 opacity-70" />
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className="fixed inset-0 z-40 flex justify-end pointer-events-none">
      <div
        className="fixed inset-0 bg-black/40 pointer-events-auto"
        onClick={() => setInspectedEntryId(null)}
      />
      <div className="relative z-10 w-full max-w-md h-full bg-zinc-950 border-l border-zinc-800 shadow-2xl flex flex-col pointer-events-auto">
        <div className="px-4 py-3 border-b border-zinc-800 flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 flex-wrap text-[10px] text-indigo-400 mb-1">
              <BookOpen className="w-3 h-3" />
              <span>{layer?.name.zh}</span>
              <span>/</span>
              <span>{category?.name.zh}</span>
              <span className={`px-1.5 py-0.2 rounded border text-[9px] ${reviewBadge.cls}`}>
                {reviewBadge.label}
              </span>
            </div>
            <h3 className="text-base font-semibold text-zinc-100">{entry.name.zh}</h3>
            <div className="text-xs font-mono text-zinc-400 mt-0.5">{entry.name.en}</div>
          </div>
          <button
            type="button"
            onClick={() => setInspectedEntryId(null)}
            className="p-1 rounded hover:bg-zinc-800 text-zinc-400 hover:text-zinc-200 cursor-pointer"
            aria-label="关闭词条详情"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* Concept & Visual Effect */}
          <div className="space-y-3">
            <div className="p-3 rounded-lg bg-zinc-900/70 border border-zinc-800">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
                艺术概念解释
              </div>
              <p className="text-zinc-200 leading-relaxed">{entry.summary.concept}</p>
            </div>
            <div className="p-3 rounded-lg bg-zinc-900/70 border border-zinc-800">
              <div className="text-[10px] uppercase tracking-wider text-zinc-500 mb-1">
                预期视觉效果
              </div>
              <p className="text-zinc-200 leading-relaxed">{entry.summary.visualEffect}</p>
            </div>
          </div>

          {/* Ambiguity Note */}
          {entry.ambiguityNote && (
            <div className="p-3 rounded-lg bg-amber-950/20 border border-amber-500/30 text-amber-200 flex gap-2">
              <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <div className="text-[11px] font-medium">术语歧义与边界提示</div>
                <p className="text-[11px] opacity-85 mt-0.5 leading-relaxed">
                  {entry.ambiguityNote}
                </p>
              </div>
            </div>
          )}

          {/* Effective Prompt Expressions */}
          <div className="space-y-1.5">
            <h4 className="text-[10px] uppercase tracking-wider text-zinc-500">
              生图有效视觉表达（区别于学术术语名）
            </h4>
            <div className="p-2.5 rounded bg-zinc-900 border border-zinc-800 space-y-1.5 font-mono text-[11px]">
              <div>
                <span className="text-zinc-500 mr-2">ZH:</span>
                <span className="text-zinc-200">{entry.prompt.zh}</span>
              </div>
              <div>
                <span className="text-zinc-500 mr-2">EN:</span>
                <span className="text-indigo-200">{entry.prompt.en}</span>
              </div>
            </div>
          </div>

          {/* Metadata table */}
          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="p-2 rounded bg-zinc-900/50 border border-zinc-800/80">
              <div className="text-[10px] text-zinc-500">正交控制维度</div>
              <div className="text-zinc-200 mt-0.5">
                {dimMeta?.name.zh ?? entry.controlDimension}{' '}
                <span className="font-mono text-[10px] text-zinc-500">[{entry.dimensionType}]</span>
              </div>
            </div>
            <div className="p-2 rounded bg-zinc-900/50 border border-zinc-800/80">
              <div className="text-[10px] text-zinc-500">概念粒度 / 作用域</div>
              <div className="text-zinc-300 mt-0.5">
                {granularityLabel} ·{' '}
                {getScopeById(config.scopes, entry.defaultScope)?.name.zh ?? entry.defaultScope}
              </div>
            </div>
            <div className="col-span-2 p-2 rounded bg-zinc-900/50 border border-zinc-800/80">
              <div className="text-[10px] text-zinc-500 mb-1">适用媒介</div>
              <div className="flex flex-wrap gap-1">
                {mediaLabels.map((m) => (
                  <span key={m} className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 text-[10px]">
                    {m}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Composite breakdown & Semantic relations */}
          <div className="space-y-3">
            {renderRelationGroup('核心原子构成 (Composed Of · 支持一键展开)', entry.composedOf, 'bg-amber-500/15 border border-amber-500/35 text-amber-200')}
            {renderRelationGroup('典型关联参数 (Typical Associations · 非强制)', entry.typicalAssociations, 'bg-emerald-500/15 border border-emerald-500/30 text-emerald-200')}
            {renderRelationGroup('前置依赖 (Requires)', entry.relations?.requires, 'bg-amber-500/15 border border-amber-500/30 text-amber-200')}
            {renderRelationGroup('关联概念 (Related)', entry.relations?.related, 'bg-indigo-500/15 border border-indigo-500/30 text-indigo-200')}
            {renderRelationGroup('语义重叠 (Overlaps)', entry.relations?.overlapsWith, 'bg-sky-500/15 border border-sky-500/30 text-sky-200')}
            {renderRelationGroup('潜在冲突 / 张力 (Conflicts)', entry.relations?.conflictsWith, 'bg-rose-500/15 border border-rose-500/30 text-rose-200')}
          </div>
        </div>

        {/* Footer quick bind */}
        <div className="p-3 border-t border-zinc-800 bg-zinc-900/60 flex items-center gap-2">
          <select
            value={effectiveScope}
            onChange={(e) => setTargetScope(e.target.value)}
            className="bg-zinc-950 border border-zinc-800 rounded px-2 py-1.5 text-xs text-zinc-200 flex-1"
          >
            {config.scopes.map((sc) => (
              <option key={sc.id} value={sc.id}>
                绑定至：{sc.name.zh}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => addEntryAtScope(entry.id, effectiveScope, 'positive')}
            className="px-3 py-1.5 rounded bg-indigo-500 hover:bg-indigo-400 text-xs font-medium text-white flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            添加
          </button>
          <button
            type="button"
            onClick={() => addEntryAtScope(entry.id, effectiveScope, 'negative')}
            className="px-2.5 py-1.5 rounded bg-rose-500/20 hover:bg-rose-500/30 border border-rose-500/40 text-xs text-rose-200 flex items-center gap-1 cursor-pointer"
          >
            <Ban className="w-3.5 h-3.5" />
            排除
          </button>
        </div>
      </div>
    </div>
  );
};
