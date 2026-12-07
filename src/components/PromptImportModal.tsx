import React, { useMemo, useState } from 'react';
import { Check, FileText, Sparkles, X } from 'lucide-react';
import { LAYER_METADATA } from '../domain';
import { parseRawPrompt } from '../engine';
import { useStudioStore } from '../store';

const MATCH_BADGE = {
  exact: { label: '精确', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  alias: { label: '别名', cls: 'bg-indigo-500/15 text-indigo-300 border-indigo-500/30' },
  fuzzy: { label: '相似', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
};

export const PromptImportModal: React.FC = () => {
  const open = useStudioStore((s) => s.promptImportOpen);
  const setOpen = useStudioStore((s) => s.setPromptImportOpen);
  const lexicon = useStudioStore((s) => s.lexicon);
  const config = useStudioStore((s) => s.config);
  const applyParsedPromptImport = useStudioStore((s) => s.applyParsedPromptImport);

  const [rawText, setRawText] = useState('');
  const [importMode, setImportMode] = useState<'append' | 'replace'>('replace');
  const [includeSubject, setIncludeSubject] = useState(true);
  const [includeUnmatched, setIncludeUnmatched] = useState(true);
  const [excludedKeys, setExcludedKeys] = useState<Set<string>>(new Set());
  const [selectedHintIds, setSelectedHintIds] = useState<Set<string>>(new Set());
  const [scopeOverrides, setScopeOverrides] = useState<Record<string, string>>({});

  const parsed = useMemo(
    () => parseRawPrompt(rawText, lexicon, config.scopes),
    [rawText, lexicon, config.scopes],
  );

  if (!open) return null;

  const activeMatched = parsed.matchedParams.filter((m) => !excludedKeys.has(m.key));
  const activeHints = parsed.subjectHints.filter((h) => selectedHintIds.has(h.entry.id));

  const toggleMatchedKey = (key: string) => {
    setExcludedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const toggleHintId = (id: string) => {
    setSelectedHintIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleConfirm = () => {
    const items = [
      ...activeMatched.map((m) => ({
        entryId: m.entry.id,
        scopeId: scopeOverrides[m.key] ?? m.scopeId,
        intensity: m.intensity,
        polarity: m.polarity,
      })),
      ...activeHints.map((h) => ({
        entryId: h.entry.id,
        scopeId: h.scopeId,
        intensity: 'normal' as const,
        polarity: 'positive' as const,
      })),
    ];

    applyParsedPromptImport({
      mode: importMode,
      subjectText: includeSubject ? parsed.subjectText : undefined,
      additionalText: includeUnmatched ? parsed.additionalTexts.join('，') : undefined,
      negativeFreeTexts: parsed.negativeFreeTexts,
      items,
    });
    setRawText('');
    setExcludedKeys(new Set());
    setSelectedHintIds(new Set());
    setScopeOverrides({});
    setOpen(false);
  };

  const canImport =
    activeMatched.length > 0 ||
    activeHints.length > 0 ||
    (includeSubject && Boolean(parsed.subjectText)) ||
    (includeUnmatched && parsed.additionalTexts.length > 0) ||
    parsed.negativeFreeTexts.length > 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-black/65 backdrop-blur-xs"
        onClick={() => setOpen(false)}
      />
      <div className="relative z-10 w-full max-w-2xl max-h-[86vh] flex flex-col rounded-xl border border-zinc-700/90 bg-zinc-950 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-indigo-400" />
            <h3 className="text-sm font-semibold text-zinc-100">导入文本提示词并自动拆解</h3>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="p-1 rounded text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Input + Live Parse Preview */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-[11px] text-zinc-400">粘贴中英文提示词</label>
              <button
                type="button"
                onClick={() =>
                  setRawText(
                    '一位身着泳装的成年女性角色, Photorealism, Hard surface modeling, Physically based materials, Physically based rendering, Cinematic lighting, Naturalistic colors',
                  )
                }
                className="text-[10px] text-indigo-400 hover:text-indigo-300 cursor-pointer"
              >
                填入示例
              </button>
            </div>
            <textarea
              rows={4}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                setExcludedKeys(new Set());
                setSelectedHintIds(new Set());
              }}
              placeholder="例如：一位身着泳装的成年女性角色, Photorealism, Hard surface modeling, Physically based rendering, Cinematic lighting, Naturalistic colors"
              className="w-full bg-zinc-900 border border-zinc-800 focus:border-indigo-500/70 focus:outline-none rounded-lg p-2.5 text-xs text-zinc-100 placeholder:text-zinc-600 resize-y font-mono leading-relaxed"
            />
          </div>

          {rawText.trim() && (
            <div className="space-y-3">
              {/* Subject free text */}
              {parsed.subjectText && (
                <div className="p-2.5 rounded-lg border border-zinc-800 bg-zinc-900/50 space-y-1.5">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="text-[11px] font-medium text-zinc-200 flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={includeSubject}
                        onChange={(e) => setIncludeSubject(e.target.checked)}
                        className="accent-indigo-500"
                      />
                      主体内容
                    </span>
                    <span className="text-[10px] text-zinc-500">写入主体槽位</span>
                  </label>
                  <div className="pl-5 text-xs text-emerald-200/95">{parsed.subjectText}</div>

                  {/* Optional extracted hints from subject sentence */}
                  {parsed.subjectHints.length > 0 && (
                    <div className="pl-5 pt-1.5 flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] text-zinc-500 flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-400" />
                        可选补充标签:
                      </span>
                      {parsed.subjectHints.map((hint) => {
                        const checked = selectedHintIds.has(hint.entry.id);
                        return (
                          <button
                            key={hint.entry.id}
                            type="button"
                            onClick={() => toggleHintId(hint.entry.id)}
                            className={`px-2 py-0.5 rounded text-[10px] border transition-colors cursor-pointer ${
                              checked
                                ? 'bg-indigo-500/20 border-indigo-500/50 text-indigo-200'
                                : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            {checked ? '✓ ' : '+ '}
                            {hint.entry.name.zh}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              {/* Matched structured lexicon entries */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-medium text-zinc-200">
                    已匹配词条（{activeMatched.length}/{parsed.matchedParams.length}）
                  </span>
                </div>

                {parsed.matchedParams.length === 0 ? (
                  <div className="p-3 rounded-lg border border-dashed border-zinc-800 text-zinc-500 text-[11px] text-center">
                    暂未识别到系统词条，可将片段作为自由文本导入
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {parsed.matchedParams.map((m) => {
                      const checked = !excludedKeys.has(m.key);
                      const badge = MATCH_BADGE[m.matchType];
                      const layer = LAYER_METADATA.find((l) => l.id === m.entry.layer);
                      return (
                        <div
                          key={m.key}
                          className={`p-2 rounded-md border flex items-center justify-between gap-2 transition-colors ${
                            checked
                              ? 'bg-indigo-500/10 border-indigo-500/40'
                              : 'bg-zinc-900/30 border-zinc-800/70 opacity-60'
                          }`}
                        >
                          <label className="flex items-start gap-2 min-w-0 flex-1 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleMatchedKey(m.key)}
                              className="accent-indigo-500 mt-0.5 shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-medium text-zinc-100">{m.entry.name.zh}</span>
                                <span className="font-mono text-[10px] text-zinc-400">
                                  {m.entry.name.en}
                                </span>
                                <span className={`text-[9px] px-1 rounded border ${badge.cls}`}>
                                  {badge.label}
                                </span>
                                {m.polarity === 'negative' && (
                                  <span className="text-[9px] px-1 rounded bg-rose-500/20 text-rose-300">
                                    排除
                                  </span>
                                )}
                                {layer && (
                                  <span className="text-[9px] px-1 rounded bg-zinc-800 text-zinc-400">
                                    L{layer.order}
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-zinc-500 mt-0.5 truncate">
                                原文：{m.rawSegment}
                                {m.mergedRawSegments && m.mergedRawSegments.length > 0
                                  ? `（已合并：${m.mergedRawSegments.join('、')}）`
                                  : ''}
                              </div>
                            </div>
                          </label>

                          <select
                            value={scopeOverrides[m.key] ?? m.scopeId}
                            onChange={(e) =>
                              setScopeOverrides((prev) => ({ ...prev, [m.key]: e.target.value }))
                            }
                            className="bg-zinc-950 border border-zinc-800 rounded px-1.5 py-0.5 text-[10px] text-zinc-300 shrink-0"
                          >
                            {config.scopes.map((sc) => (
                              <option key={sc.id} value={sc.id}>
                                @{sc.name.zh}
                              </option>
                            ))}
                          </select>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Unmatched additional fragments */}
              {parsed.additionalTexts.length > 0 && (
                <div className="p-2.5 rounded-lg border border-zinc-800 bg-zinc-900/40 space-y-1">
                  <label className="flex items-center gap-1.5 text-[11px] text-zinc-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={includeUnmatched}
                      onChange={(e) => setIncludeUnmatched(e.target.checked)}
                      className="accent-indigo-500"
                    />
                    未匹配片段（写入补充说明：{parsed.additionalTexts.length} 项）
                  </label>
                  <div className="pl-5 text-[11px] text-zinc-400">
                    {parsed.additionalTexts.join('，')}
                  </div>
                </div>
              )}

              {/* Unmatched negative free text */}
              {parsed.negativeFreeTexts.length > 0 && (
                <div className="p-2.5 rounded-lg border border-rose-500/25 bg-rose-950/15 space-y-1">
                  <div className="text-[11px] text-rose-300">
                    自由排除项（{parsed.negativeFreeTexts.length}）
                  </div>
                  <div className="text-[11px] text-rose-200/90">
                    {parsed.negativeFreeTexts.join('，')}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 py-3 border-t border-zinc-800 bg-zinc-900/50 flex items-center justify-between gap-2">
          <div className="inline-flex bg-zinc-950 border border-zinc-800 rounded p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setImportMode('replace')}
              className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
                importMode === 'replace'
                  ? 'bg-zinc-800 text-zinc-100 font-medium'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              替换当前配置
            </button>
            <button
              type="button"
              onClick={() => setImportMode('append')}
              className={`px-2.5 py-1 rounded transition-colors cursor-pointer ${
                importMode === 'append'
                  ? 'bg-zinc-800 text-zinc-100 font-medium'
                  : 'text-zinc-500 hover:text-zinc-300'
              }`}
            >
              追加合并
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="px-3 py-1.5 rounded text-xs text-zinc-400 hover:text-zinc-200 cursor-pointer"
            >
              取消
            </button>
            <button
              type="button"
              disabled={!canImport}
              onClick={handleConfirm}
              className="px-4 py-1.5 rounded bg-indigo-500 hover:bg-indigo-400 disabled:opacity-40 text-xs font-medium text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" />
              确认导入
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
