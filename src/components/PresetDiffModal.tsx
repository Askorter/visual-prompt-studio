import React, { useMemo, useState } from 'react';
import {
  Check,
  Lock,
  Plus,
  RefreshCw,
  Sparkles,
  X,
} from 'lucide-react';
import { getScopeById, MEDIUM_METADATA } from '../domain';
import {
  computePresetDiff,
  PRESET_DOMAIN_META,
  type PresetApplyMode,
} from '../interaction';
import { useStudioStore } from '../store';

export const PresetDiffModal: React.FC = () => {
  const presetId = useStudioStore((s) => s.presetModalPresetId);
  const openPresetModal = useStudioStore((s) => s.openPresetModal);
  const lexicon = useStudioStore((s) => s.lexicon);
  const config = useStudioStore((s) => s.config);
  const getAllModularPresets = useStudioStore((s) => s.getAllModularPresets);
  const applyModularPreset = useStudioStore((s) => s.applyModularPreset);

  const preset = useMemo(
    () => (presetId ? getAllModularPresets().find((p) => p.id === presetId) : undefined),
    [presetId, getAllModularPresets],
  );

  const [mode, setMode] = useState<PresetApplyMode>('replace_module');
  const [targetScopeOverride, setTargetScopeOverride] = useState<string>('');
  const [applyMediaHints, setApplyMediaHints] = useState<boolean>(true);
  const [applyContentHints, setApplyContentHints] = useState<boolean>(false);

  const diff = useMemo(() => {
    if (!preset) return null;
    return computePresetDiff(
      config,
      preset,
      {
        mode,
        targetScopeOverride: targetScopeOverride || undefined,
        applyMediaHints: preset.domain === 'full' ? applyMediaHints : false,
        applyContentHints: preset.domain === 'full' ? applyContentHints : false,
      },
      lexicon,
    );
  }, [preset, config, mode, targetScopeOverride, applyMediaHints, applyContentHints, lexicon]);

  if (!preset || !diff) return null;

  const handleApply = () => {
    applyModularPreset(preset.id, {
      mode,
      targetScopeOverride: targetScopeOverride || undefined,
      applyMediaHints: preset.domain === 'full' ? applyMediaHints : false,
      applyContentHints: preset.domain === 'full' ? applyContentHints : false,
    });
    setTargetScopeOverride('');
    openPresetModal(null);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-xs"
        onClick={() => openPresetModal(null)}
      />
      <div className="relative z-10 w-full max-w-lg max-h-[85vh] flex flex-col rounded-xl border border-zinc-700/90 bg-zinc-950 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-zinc-800 flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-1.5 text-[10px] text-amber-300">
              <Sparkles className="w-3 h-3" />
              <span>可编辑模块预设 · {PRESET_DOMAIN_META[preset.domain].zh}</span>
            </div>
            <h3 className="text-sm font-semibold text-zinc-100 mt-0.5">{preset.title}</h3>
            <p className="text-[11px] text-zinc-400 mt-0.5">{preset.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => openPresetModal(null)}
            className="p-1 rounded text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Options + Live Diff */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* Apply Mode */}
          <div className="space-y-1.5">
            <label className="text-[10px] uppercase tracking-wider text-zinc-500">
              应用方式
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {(
                [
                  { id: 'overlay', label: '叠加合并', desc: '保留全部现有项，仅追加' },
                  { id: 'replace_module', label: '局部覆盖', desc: '仅替换同维度冲突项' },
                  { id: 'replace_all', label: '整单替换', desc: '清空未锁定参数后应用' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setMode(opt.id)}
                  className={`p-2 rounded-md border text-left transition-colors cursor-pointer ${
                    mode === opt.id
                      ? 'bg-indigo-500/20 border-indigo-500/60 text-indigo-100'
                      : 'bg-zinc-900/60 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <div className="text-[11px] font-medium">{opt.label}</div>
                  <div className="text-[9px] opacity-75 mt-0.5">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Local Scope Override */}
          {preset.supportsLocalScope && (
            <div className="space-y-1.5">
              <label className="text-[10px] uppercase tracking-wider text-zinc-500">
                目标作用域
              </label>
              <select
                value={targetScopeOverride}
                onChange={(e) => setTargetScopeOverride(e.target.value)}
                className="w-full bg-zinc-900 border border-zinc-800 rounded px-2.5 py-1.5 text-xs text-zinc-200 focus:outline-none focus:border-indigo-500"
              >
                <option value="">
                  使用预设默认作用域（{getScopeById(config.scopes, preset.defaultTargetScope)?.name.zh ?? preset.defaultTargetScope}）
                </option>
                {config.scopes.map((sc) => (
                  <option key={sc.id} value={sc.id}>
                    局部应用至：{sc.name.zh} ({sc.name.en})
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Full Recipe optional toggles */}
          {preset.domain === 'full' && (
            <div className="flex flex-wrap gap-3 text-[11px] text-zinc-300">
              {preset.primaryMediumHint && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyMediaHints}
                    onChange={(e) => setApplyMediaHints(e.target.checked)}
                    className="accent-indigo-500"
                  />
                  同步主/辅媒介（
                  {MEDIUM_METADATA.find((m) => m.id === preset.primaryMediumHint)?.shortName}）
                </label>
              )}
              {preset.contentHint && (
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={applyContentHints}
                    onChange={(e) => setApplyContentHints(e.target.checked)}
                    className="accent-indigo-500"
                  />
                  若主体/环境为空，填入示例文案
                </label>
              )}
            </div>
          )}

          {/* Live Diff Preview */}
          <div className="space-y-2 rounded-lg border border-zinc-800 bg-zinc-900/40 p-3">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-zinc-200">变更差异预览</span>
              <div className="flex items-center gap-2 text-[10px]">
                <span className="text-emerald-300">+{diff.added.length} 新增</span>
                <span className="text-amber-300">↻{diff.overridden.length} 覆盖</span>
                {diff.skippedLocked.length > 0 && (
                  <span className="text-sky-300">🔒{diff.skippedLocked.length} 锁定保护</span>
                )}
              </div>
            </div>

            {diff.mediumChange && (
              <div className="text-[11px] px-2 py-1 rounded bg-indigo-500/10 border border-indigo-500/25 text-indigo-200">
                主媒介切换：
                {MEDIUM_METADATA.find((m) => m.id === diff.mediumChange?.from)?.shortName} →{' '}
                {MEDIUM_METADATA.find((m) => m.id === diff.mediumChange?.to)?.shortName}
              </div>
            )}

            {diff.added.length > 0 && (
              <div className="space-y-1">
                {diff.added.map((item) => {
                  const e = lexicon.getEntry(item.entryId);
                  const sc = getScopeById(config.scopes, item.scopeId)?.name.zh ?? item.scopeId;
                  return (
                    <div
                      key={`add-${item.entryId}-${item.scopeId}`}
                      className="flex items-center justify-between text-[11px] px-2 py-1 rounded bg-emerald-500/10 text-emerald-200"
                    >
                      <span className="flex items-center gap-1.5">
                        <Plus className="w-3 h-3 shrink-0" />
                        {e?.name.zh ?? item.entryId}
                      </span>
                      <span className="text-[10px] opacity-80">@{sc}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {diff.overridden.length > 0 && (
              <div className="space-y-1">
                {diff.overridden.map((item) => {
                  const e = lexicon.getEntry(item.entryId);
                  const oldE = item.replacedParam
                    ? lexicon.getEntry(item.replacedParam.entryId)
                    : undefined;
                  const sc = getScopeById(config.scopes, item.scopeId)?.name.zh ?? item.scopeId;
                  return (
                    <div
                      key={`ovr-${item.entryId}-${item.scopeId}`}
                      className="flex items-center justify-between text-[11px] px-2 py-1 rounded bg-amber-500/10 text-amber-200"
                    >
                      <span className="flex items-center gap-1.5">
                        <RefreshCw className="w-3 h-3 shrink-0" />
                        {oldE ? `${oldE.name.zh} → ` : ''}
                        {e?.name.zh ?? item.entryId}
                      </span>
                      <span className="text-[10px] opacity-80">@{sc}</span>
                    </div>
                  );
                })}
              </div>
            )}

            {diff.skippedLocked.length > 0 && (
              <div className="space-y-1">
                {diff.skippedLocked.map((item) => {
                  const lockedE = lexicon.getEntry(item.lockedParam.entryId);
                  const incomingE = lexicon.getEntry(item.incoming.entryId);
                  return (
                    <div
                      key={`lock-${item.lockedParam.uid}`}
                      className="flex items-center justify-between text-[11px] px-2 py-1 rounded bg-sky-500/10 border border-sky-500/25 text-sky-200"
                    >
                      <span className="flex items-center gap-1.5">
                        <Lock className="w-3 h-3 shrink-0" />
                        已保护「{lockedE?.name.zh ?? item.lockedParam.entryId}」（跳过「
                        {incomingE?.name.zh ?? item.incoming.entryId}」）
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {diff.added.length === 0 && diff.overridden.length === 0 && (
              <div className="text-[11px] text-zinc-500 py-1">
                当前配置已包含该预设的全部非锁定参数。
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-zinc-800 bg-zinc-900/50 flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => openPresetModal(null)}
            className="px-3 py-1.5 rounded text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
          >
            取消
          </button>
          <button
            type="button"
            onClick={handleApply}
            className="px-4 py-1.5 rounded bg-indigo-500 hover:bg-indigo-400 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-3.5 h-3.5" />
            确认应用（可撤销）
          </button>
        </div>
      </div>
    </div>
  );
};
