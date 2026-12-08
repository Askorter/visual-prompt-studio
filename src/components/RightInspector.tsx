import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  Ban,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Crosshair,
  FolderPlus,
  Info,
  Layers,
  Lock,
  Plus,
  Save,
  Sliders,
  Trash2,
  Unlock,
  Wand2,
  X,
} from 'lucide-react';
import type {
  IntensityLevel,
  OutputFormat,
  OutputLanguage,
  SelectedParameter,
} from '../domain';
import { getScopeById, getScopeDepth } from '../domain';
import { PRESET_DOMAIN_META, type ModularPresetDomain } from '../interaction';
import { compilePrompt, validatePromptConfig } from '../engine';
import { useStudioStore } from '../store';

const FORMAT_OPTIONS: Array<{ id: OutputFormat; label: string }> = [
  { id: 'keywords', label: '关键词' },
  { id: 'structured', label: '结构化' },
  { id: 'natural', label: '自然语言' },
  { id: 'json', label: 'JSON' },
];

const LANGUAGE_OPTIONS: Array<{ id: OutputLanguage; label: string }> = [
  { id: 'zh', label: '中文' },
  { id: 'en', label: 'English' },
  { id: 'bilingual', label: '中英双语' },
  { id: 'zh_subject_en_terms', label: '中主+英术' },
];

const INTENSITY_OPTIONS: Array<{ id: IntensityLevel; label: string; title: string }> = [
  { id: 'subtle', label: '微', title: '微弱强度 (subtle)' },
  { id: 'normal', label: '中', title: '标准强度 (normal)' },
  { id: 'strong', label: '强', title: '显著增强 (strong)' },
];

export const RightInspector: React.FC = () => {
  const lexicon = useStudioStore((s) => s.lexicon);
  const config = useStudioStore((s) => s.config);
  const compileOptions = useStudioStore((s) => s.compileOptions);

  const setOutputFormat = useStudioStore((s) => s.setOutputFormat);
  const setOutputLanguage = useStudioStore((s) => s.setOutputLanguage);
  const setIncludeWeights = useStudioStore((s) => s.setIncludeWeights);
  const updateParameterScope = useStudioStore((s) => s.updateParameterScope);
  const updateParameterIntensity = useStudioStore((s) => s.updateParameterIntensity);
  const toggleParameterPolarity = useStudioStore((s) => s.toggleParameterPolarity);
  const toggleParameterLock = useStudioStore((s) => s.toggleParameterLock);
  const unpackComposite = useStudioStore((s) => s.unpackComposite);
  const locateParameter = useStudioStore((s) => s.locateParameter);
  const saveCurrentAsModularPreset = useStudioStore((s) => s.saveCurrentAsModularPreset);
  const removeParameter = useStudioStore((s) => s.removeParameter);
  const addCustomScope = useStudioStore((s) => s.addCustomScope);
  const removeCustomScope = useStudioStore((s) => s.removeCustomScope);
  const applyDiagnosticAction = useStudioStore((s) => s.applyDiagnosticAction);
  const setInspectedEntryId = useStudioStore((s) => s.setInspectedEntryId);
  const notify = useStudioStore((s) => s.notify);

  const [copied, setCopied] = useState(false);
  const [showAddScope, setShowAddScope] = useState(false);
  const [showSavePreset, setShowSavePreset] = useState(false);
  const [presetTitleDraft, setPresetTitleDraft] = useState('');
  const [presetDomainDraft, setPresetDomainDraft] = useState<ModularPresetDomain>('full');
  const [newScopeZh, setNewScopeZh] = useState('');
  const [newScopeEn, setNewScopeEn] = useState('');
  const [newScopeParent, setNewScopeParent] = useState('global');
  const [freeDiagnosticsExpanded, setFreeDiagnosticsExpanded] = useState(false);

  const validation = useMemo(
    () => validatePromptConfig(config, lexicon),
    [config, lexicon],
  );

  const compiled = useMemo(
    () => compilePrompt(config, lexicon, compileOptions),
    [config, lexicon, compileOptions],
  );

  // Map affected param uid -> worst severity
  const paramSeverityMap = useMemo(() => {
    const map = new Map<string, 'error' | 'warning' | 'info'>();
    const rank = { error: 3, warning: 2, info: 1 };
    for (const d of validation.diagnostics) {
      for (const uid of d.affectedParamUids) {
        const prev = map.get(uid);
        if (!prev || rank[d.severity] > rank[prev]) {
          map.set(uid, d.severity);
        }
      }
    }
    return map;
  }, [validation.diagnostics]);

  // Group selected parameters by scope (in scope tree order)
  const groupedParams = useMemo(() => {
    const groups: Array<{ scopeId: string; params: SelectedParameter[] }> = [];
    const byScope = new Map<string, SelectedParameter[]>();
    for (const p of config.parameters) {
      const list = byScope.get(p.scopeId) ?? [];
      list.push(p);
      byScope.set(p.scopeId, list);
    }
    for (const sc of config.scopes) {
      const list = byScope.get(sc.id);
      if (list && list.length > 0) {
        groups.push({ scopeId: sc.id, params: list });
        byScope.delete(sc.id);
      }
    }
    for (const [scopeId, params] of byScope.entries()) {
      groups.push({ scopeId, params });
    }
    return groups;
  }, [config.parameters, config.scopes]);

  const handleCopy = async () => {
    if (!compiled.text) return;
    try {
      await navigator.clipboard.writeText(compiled.text);
      setCopied(true);
      notify('success', '已复制编译后的提示词到剪贴板');
      setTimeout(() => setCopied(false), 1800);
    } catch {
      notify('error', '无法访问剪贴板，请手动全选复制');
    }
  };

  const handleCreateScope = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newScopeZh.trim()) return;
    addCustomScope(newScopeZh.trim(), newScopeEn.trim(), newScopeParent);
    setNewScopeZh('');
    setNewScopeEn('');
    setShowAddScope(false);
  };

  const handleSavePreset = (e: React.FormEvent) => {
    e.preventDefault();
    if (!presetTitleDraft.trim()) return;
    const saved = saveCurrentAsModularPreset({
      title: presetTitleDraft.trim(),
      domain: presetDomainDraft,
    });
    if (saved) {
      setPresetTitleDraft('');
      setShowSavePreset(false);
    }
  };

  const showDiagnosticsBody =
    config.constraintMode !== 'free' || freeDiagnosticsExpanded;

  return (
    <aside className="h-full flex flex-col bg-zinc-950 border-l border-zinc-800/90 overflow-hidden">
      {/* Upper Scrollable Area: Selected Parameters + Diagnostics */}
      <div className="flex-1 overflow-y-auto divide-y divide-zinc-800/80">
        {/* Section 1: Selected Parameters by Scope */}
        <section className="p-3">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-1.5">
              <Sliders className="w-3.5 h-3.5 text-indigo-400" />
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                已选参数与作用域
              </h2>
              <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-zinc-800 text-zinc-300">
                {config.parameters.length}
              </span>
            </div>

            <div className="flex items-center gap-2">
              {config.parameters.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowSavePreset((v) => !v)}
                  className="text-[10px] text-amber-300/90 hover:text-amber-200 flex items-center gap-0.5 cursor-pointer"
                  title="将当前已选参数保存为可复用模块预设"
                >
                  <Save className="w-3 h-3" />
                  存预设
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowAddScope((v) => !v)}
                className="text-[10px] text-indigo-400 hover:text-indigo-300 flex items-center gap-1 cursor-pointer"
              >
                <FolderPlus className="w-3 h-3" />
                自定义作用域
              </button>
            </div>
          </div>

          {/* Inline Save Modular Preset Form */}
          {showSavePreset && (
            <form
              onSubmit={handleSavePreset}
              className="mb-2.5 p-2 rounded-md bg-zinc-900 border border-amber-500/35 space-y-1.5"
            >
              <div className="text-[10px] text-amber-200 font-medium">
                保存当前 {config.parameters.length} 项参数为可复用模块预设
              </div>
              <input
                type="text"
                value={presetTitleDraft}
                onChange={(e) => setPresetTitleDraft(e.target.value)}
                placeholder="预设名称（如：冷调胶片肖像布光）"
                className="w-full bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-[11px] text-zinc-200 focus:outline-none focus:border-amber-500"
              />
              <div className="flex items-center gap-1.5">
                <select
                  value={presetDomainDraft}
                  onChange={(e) => setPresetDomainDraft(e.target.value as ModularPresetDomain)}
                  className="bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-[10px] text-zinc-300 flex-1"
                >
                  {(Object.keys(PRESET_DOMAIN_META) as ModularPresetDomain[]).map((d) => (
                    <option key={d} value={d}>
                      模块分类：{PRESET_DOMAIN_META[d].zh}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-2 py-1 rounded bg-amber-500/20 border border-amber-500/40 text-[10px] text-amber-200 hover:bg-amber-500/30 cursor-pointer"
                >
                  保存
                </button>
              </div>
            </form>
          )}

          {/* Inline Custom Scope Creator */}
          {showAddScope && (
            <form
              onSubmit={handleCreateScope}
              className="mb-2.5 p-2 rounded-md bg-zinc-900 border border-zinc-800 space-y-1.5"
            >
              <div className="grid grid-cols-2 gap-1.5">
                <input
                  type="text"
                  value={newScopeZh}
                  onChange={(e) => setNewScopeZh(e.target.value)}
                  placeholder="中文名（如：第二主体 / 左臂）"
                  className="bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-[11px] text-zinc-200 focus:outline-none focus:border-indigo-500"
                />
                <input
                  type="text"
                  value={newScopeEn}
                  onChange={(e) => setNewScopeEn(e.target.value)}
                  placeholder="英文名（可选，如 subject 2）"
                  className="bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-[11px] text-zinc-200 focus:outline-none focus:border-indigo-500"
                />
              </div>
              <div className="flex items-center justify-between gap-2">
                <select
                  value={newScopeParent}
                  onChange={(e) => setNewScopeParent(e.target.value)}
                  className="bg-zinc-950 border border-zinc-800 rounded px-1.5 py-1 text-[10px] text-zinc-300 flex-1"
                >
                  {config.scopes.map((sc) => (
                    <option key={sc.id} value={sc.id}>
                      挂载至：{sc.name.zh}
                    </option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="px-2 py-1 rounded bg-indigo-500/25 border border-indigo-500/40 text-[10px] text-indigo-200 hover:bg-indigo-500/35 cursor-pointer flex items-center gap-0.5"
                >
                  <Plus className="w-3 h-3" />
                  新增
                </button>
              </div>

              {/* Quick layered sub-scope presets */}
              <div className="pt-1.5 border-t border-zinc-800/90 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-zinc-400">快捷分层子作用域（精准绑色/材质）</span>
                  <button
                    type="button"
                    onClick={() => {
                      const outfitPresets = [
                        { zh: '外套', en: 'outerwear', parentId: 'outfit' },
                        { zh: '上装', en: 'top', parentId: 'outfit' },
                        { zh: '下装', en: 'bottom', parentId: 'outfit' },
                        { zh: '鞋袜', en: 'footwear and hosiery', parentId: 'outfit' },
                      ];
                      let added = 0;
                      for (const p of outfitPresets) {
                        const exists = config.scopes.some(
                          (s) => s.parentId === p.parentId && s.name.zh === p.zh,
                        );
                        if (!exists) {
                          addCustomScope(p.zh, p.en, p.parentId);
                          added++;
                        }
                      }
                      if (added > 0) {
                        notify('success', `已添加 ${added} 个穿搭分层子作用域`);
                      }
                    }}
                    className="text-[10px] text-indigo-400 hover:text-indigo-300 cursor-pointer"
                  >
                    + 一键全套穿搭分层
                  </button>
                </div>
                <div className="flex flex-wrap gap-1">
                  {[
                    { zh: '外套', en: 'outerwear', parentId: 'outfit' },
                    { zh: '上装', en: 'top', parentId: 'outfit' },
                    { zh: '下装', en: 'bottom', parentId: 'outfit' },
                    { zh: '鞋袜', en: 'footwear and hosiery', parentId: 'outfit' },
                    { zh: '第二主体', en: 'second subject', parentId: 'global' },
                  ].map((preset) => {
                    const exists = config.scopes.some(
                      (s) => s.parentId === preset.parentId && s.name.zh === preset.zh,
                    );
                    return (
                      <button
                        key={`${preset.parentId}:${preset.zh}`}
                        type="button"
                        disabled={exists}
                        onClick={() => {
                          addCustomScope(preset.zh, preset.en, preset.parentId);
                        }}
                        className={`text-[10px] px-1.5 py-0.5 rounded border transition-colors ${
                          exists
                            ? 'bg-zinc-900 border-zinc-800 text-zinc-600 cursor-default'
                            : 'bg-zinc-950 border-zinc-800 text-zinc-300 hover:border-indigo-500/60 hover:text-indigo-200 cursor-pointer'
                        }`}
                      >
                        {exists ? `✓ ${preset.zh}` : `+ ${preset.zh}`}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Existing custom scopes list */}
              {config.scopes.some((s) => !s.builtIn) && (
                <div className="pt-1 border-t border-zinc-800 flex flex-wrap gap-1">
                  {config.scopes
                    .filter((s) => !s.builtIn)
                    .map((s) => (
                      <span
                        key={s.id}
                        className="inline-flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300"
                      >
                        {s.name.zh}
                        <button
                          type="button"
                          onClick={() => removeCustomScope(s.id)}
                          className="text-zinc-500 hover:text-rose-300 cursor-pointer"
                          title="删除该自定义作用域"
                        >
                          <X className="w-2.5 h-2.5" />
                        </button>
                      </span>
                    ))}
                </div>
              )}
            </form>
          )}

          {groupedParams.length === 0 ? (
            <div className="py-5 px-3 text-center rounded-md border border-dashed border-zinc-800 text-[11px] text-zinc-500">
              尚未选择参数
            </div>
          ) : (
            <div className="space-y-2.5">
              {groupedParams.map(({ scopeId, params }) => {
                const scopeNode = getScopeById(config.scopes, scopeId);
                return (
                  <div
                    key={scopeId}
                    className="rounded-md border border-zinc-800/80 bg-zinc-900/35 overflow-hidden"
                  >
                    <div className="px-2.5 py-1 bg-zinc-900/80 border-b border-zinc-800/70 flex items-center justify-between">
                      <span className="text-[11px] font-medium text-zinc-300">
                        {scopeNode?.name.zh ?? scopeId}
                        <span className="ml-1.5 text-[10px] font-mono text-zinc-500">
                          {scopeNode?.name.en ?? scopeId}
                        </span>
                      </span>
                      <span className="text-[10px] text-zinc-500">{params.length}</span>
                    </div>

                    <div className="divide-y divide-zinc-800/50">
                      {params.map((param) => {
                        const entry = lexicon.getEntry(param.entryId);
                        if (!entry) return null;
                        const sev = paramSeverityMap.get(param.uid);
                        const isNeg = param.polarity === 'negative';

                        return (
                          <div
                            key={param.uid}
                            className={`px-2.5 py-2 space-y-1.5 ${
                              isNeg ? 'bg-rose-950/15' : ''
                            }`}
                          >
                            {/* Top row: name + info + lock + delete */}
                            <div className="flex items-center justify-between gap-1.5">
                              <button
                                type="button"
                                onClick={() => setInspectedEntryId(entry.id)}
                                className="text-left min-w-0 flex items-center gap-1.5 group cursor-pointer"
                              >
                                {sev === 'error' && (
                                  <AlertCircle className="w-3 h-3 text-rose-400 shrink-0" />
                                )}
                                {sev === 'warning' && (
                                  <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                                )}
                                {isNeg && (
                                  <span className="text-[9px] px-1 py-0.2 rounded bg-rose-500/20 text-rose-300 border border-rose-500/30 shrink-0">
                                    排除
                                  </span>
                                )}
                                {param.source === 'preset' && (
                                  <span
                                    title={param.sourceLabel ? `来自预设「${param.sourceLabel}」` : '来自预设'}
                                    className="text-[9px] px-1 py-0.2 rounded bg-violet-500/15 text-violet-300 border border-violet-500/30 shrink-0"
                                  >
                                    预设
                                  </span>
                                )}
                                {param.source === 'derived' && (
                                  <span
                                    title={param.sourceLabel ?? '由复合词展开'}
                                    className="text-[9px] px-1 py-0.2 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30 shrink-0"
                                  >
                                    推导
                                  </span>
                                )}
                                <span
                                  className={`text-xs truncate group-hover:text-indigo-300 transition-colors ${
                                    isNeg ? 'text-rose-200 line-through decoration-rose-400/60' : 'text-zinc-100'
                                  }`}
                                >
                                  {entry.name.zh}
                                </span>
                              </button>

                              <div className="flex items-center gap-0.5 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => locateParameter(param.uid)}
                                  title="定位到该参数所属分类与维度"
                                  className="p-1 rounded text-zinc-500 hover:text-indigo-300 hover:bg-indigo-500/10 cursor-pointer"
                                >
                                  <Crosshair className="w-3 h-3" />
                                </button>
                                {entry.composedOf && entry.composedOf.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() => unpackComposite(param.uid)}
                                    title={`一键展开为 ${entry.composedOf.length} 个独立原子参数以便精细编辑`}
                                    className="px-1.5 py-0.5 rounded text-[10px] bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-200 flex items-center gap-0.5 transition-colors cursor-pointer"
                                  >
                                    <Layers className="w-2.5 h-2.5" />
                                    展开
                                  </button>
                                )}
                                <button
                                  type="button"
                                  onClick={() => toggleParameterLock(param.uid)}
                                  title={
                                    param.locked
                                      ? '已锁定（为后续控制变量实验预留）'
                                      : '锁定该参数'
                                  }
                                  className={`p-1 rounded transition-colors cursor-pointer ${
                                    param.locked
                                      ? 'text-amber-300 bg-amber-500/15'
                                      : 'text-zinc-500 hover:text-zinc-300'
                                  }`}
                                >
                                  {param.locked ? (
                                    <Lock className="w-3 h-3" />
                                  ) : (
                                    <Unlock className="w-3 h-3" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeParameter(param.uid)}
                                  title="移除此参数"
                                  className="p-1 rounded text-zinc-500 hover:text-rose-300 hover:bg-rose-500/10 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>

                            {/* Controls row: 1-step inline scope switch + intensity + polarity */}
                            <div className="flex items-center justify-between gap-1.5 flex-wrap">
                              <select
                                value={param.scopeId}
                                onChange={(e) => updateParameterScope(param.uid, e.target.value)}
                                aria-label={`${entry.name.zh} 作用域`}
                                className="bg-zinc-950 border border-zinc-800 hover:border-zinc-700 rounded px-1.5 py-0.5 text-[10px] text-zinc-300 focus:outline-none focus:border-indigo-500 max-w-[125px]"
                              >
                                {config.scopes.map((sc) => {
                                  const depth = getScopeDepth(config.scopes, sc.id);
                                  const prefix = depth > 0 ? `${'· '.repeat(depth)}` : '';
                                  return (
                                    <option key={sc.id} value={sc.id}>
                                      {prefix}
                                      {sc.name.zh}
                                    </option>
                                  );
                                })}
                              </select>

                              <div className="flex items-center gap-1">
                                {/* Intensity pills */}
                                {!isNeg && (
                                  <div className="inline-flex rounded bg-zinc-950 border border-zinc-800 p-0.5">
                                    {INTENSITY_OPTIONS.map((opt) => (
                                      <button
                                        key={opt.id}
                                        type="button"
                                        title={opt.title}
                                        onClick={() =>
                                          updateParameterIntensity(param.uid, opt.id)
                                        }
                                        className={`px-1.5 py-0.2 rounded text-[10px] transition-colors cursor-pointer ${
                                          param.intensity === opt.id
                                            ? 'bg-indigo-500/30 text-indigo-200 font-medium'
                                            : 'text-zinc-500 hover:text-zinc-300'
                                        }`}
                                      >
                                        {opt.label}
                                      </button>
                                    ))}
                                  </div>
                                )}

                                {/* Polarity toggle */}
                                <button
                                  type="button"
                                  onClick={() => toggleParameterPolarity(param.uid)}
                                  title={isNeg ? '切回正向参数' : '转为负向排除项'}
                                  className={`px-1.5 py-0.5 rounded text-[10px] border flex items-center gap-0.5 transition-colors cursor-pointer ${
                                    isNeg
                                      ? 'bg-rose-500/20 border-rose-500/40 text-rose-200'
                                      : 'bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-rose-300 hover:border-rose-500/40'
                                  }`}
                                >
                                  <Ban className="w-2.5 h-2.5" />
                                  {isNeg ? '切正向' : '排除'}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Section 2: Real-time Rules & Conflict Diagnostics */}
        <section className="p-3">
          <div className="flex items-center justify-between mb-2">
            <button
              type="button"
              onClick={() =>
                config.constraintMode === 'free' &&
                setFreeDiagnosticsExpanded((v) => !v)
              }
              className="flex items-center gap-1.5 text-left cursor-pointer"
            >
              {config.constraintMode === 'free' &&
                (freeDiagnosticsExpanded ? (
                  <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
                ) : (
                  <ChevronRight className="w-3.5 h-3.5 text-zinc-400" />
                ))}
              <Wand2 className="w-3.5 h-3.5 text-amber-400" />
              <h2 className="text-[11px] font-semibold uppercase tracking-wider text-zinc-300">
                实时校验与建议
              </h2>
            </button>

            <div className="flex items-center gap-1 text-[10px]">
              {validation.counts.error > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30">
                  {validation.counts.error} 冲突
                </span>
              )}
              {validation.counts.warning > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  {validation.counts.warning} 提示
                </span>
              )}
              {validation.counts.info > 0 && (
                <span className="px-1.5 py-0.5 rounded bg-sky-500/15 text-sky-300 border border-sky-500/30">
                  {validation.counts.info} 说明
                </span>
              )}
              {validation.diagnostics.length === 0 && (
                <span className="text-emerald-400/90">状态清晰</span>
              )}
            </div>
          </div>

          {config.constraintMode === 'free' && !freeDiagnosticsExpanded ? (
            <div className="text-[11px] text-zinc-500 bg-zinc-900/40 rounded p-2 border border-zinc-800/70">
              自由模式 · 已折叠 {validation.diagnostics.length} 条提示
            </div>
          ) : showDiagnosticsBody && validation.diagnostics.length > 0 ? (
            <div className="space-y-1.5">
              {validation.diagnostics.map((diag) => (
                <div
                  key={diag.id}
                  className={`p-2 rounded-md border text-[11px] space-y-1.5 ${
                    diag.severity === 'error'
                      ? 'bg-rose-950/20 border-rose-500/35 text-rose-200'
                      : diag.severity === 'warning'
                        ? 'bg-amber-950/20 border-amber-500/30 text-amber-200'
                        : 'bg-sky-950/15 border-sky-500/25 text-sky-200'
                  }`}
                >
                  <div className="flex items-start gap-1.5">
                    {diag.severity === 'error' ? (
                      <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5" />
                    ) : diag.severity === 'warning' ? (
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-400 shrink-0 mt-0.5" />
                    ) : (
                      <Info className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="font-medium leading-snug flex items-center gap-1.5 flex-wrap">
                        <span>{diag.title}</span>
                        {diag.isExperimentalTension && (
                          <span className="text-[9px] px-1 py-0.2 rounded bg-zinc-900/80 border border-current/25 opacity-85">
                            实验性张力
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] opacity-80 mt-0.5 leading-relaxed">
                        {diag.message}
                      </p>
                    </div>
                  </div>

                  {diag.actions && diag.actions.length > 0 && (
                    <div className="flex flex-wrap gap-1 pl-5">
                      {diag.actions.map((act, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => applyDiagnosticAction(act)}
                          className="px-2 py-0.5 rounded text-[10px] bg-zinc-950/80 hover:bg-zinc-900 border border-current/30 transition-colors cursor-pointer"
                        >
                          {act.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="text-[11px] text-zinc-500">无冲突</div>
          )}
        </section>
      </div>

      {/* Bottom Docked Area: Deterministic Real-Time Compiled Output */}
      <section className="shrink-0 border-t border-zinc-800 bg-zinc-900/60 p-3 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-200">
              实时编译预览
            </span>
            <span className="text-[10px] text-zinc-500">
              {compiled.metadata.parameterCount} 正 / {compiled.metadata.negativeCount} 排
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {compileOptions.format !== 'natural' && compileOptions.format !== 'json' && (
              <label className="inline-flex items-center gap-1 text-[10px] text-zinc-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={compileOptions.includeWeights ?? true}
                  onChange={(e) => setIncludeWeights(e.target.checked)}
                  className="accent-indigo-500 rounded"
                />
                权重标记
              </label>
            )}
            <button
              type="button"
              onClick={() => void handleCopy()}
              disabled={!compiled.text}
              className="px-2 py-1 rounded bg-indigo-500/20 hover:bg-indigo-500/30 border border-indigo-500/40 text-[11px] text-indigo-200 disabled:opacity-35 flex items-center gap-1 transition-colors cursor-pointer"
            >
              {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
              {copied ? '已复制' : '复制'}
            </button>
          </div>
        </div>

        {/* Format & Language Switchers */}
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <div className="inline-flex bg-zinc-950 border border-zinc-800 rounded p-0.5">
            {FORMAT_OPTIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setOutputFormat(f.id)}
                className={`px-2 py-0.5 rounded text-[10px] transition-colors cursor-pointer ${
                  compileOptions.format === f.id
                    ? 'bg-zinc-800 text-zinc-100 font-medium'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="inline-flex bg-zinc-950 border border-zinc-800 rounded p-0.5">
            {LANGUAGE_OPTIONS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setOutputLanguage(l.id)}
                className={`px-1.5 py-0.5 rounded text-[10px] transition-colors cursor-pointer ${
                  compileOptions.language === l.id
                    ? 'bg-zinc-800 text-zinc-100 font-medium'
                    : 'text-zinc-500 hover:text-zinc-300'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
        </div>

        {/* Compiled Prompt Output Box */}
        <div className="relative">
          <pre className="h-44 overflow-y-auto rounded-md bg-zinc-950 border border-zinc-800 p-2.5 text-[11px] leading-relaxed text-zinc-200 whitespace-pre-wrap break-words font-mono select-all">
            {compiled.text || (
              <span className="text-zinc-600 italic font-sans">
                输入内容或选择参数后实时编译...
              </span>
            )}
          </pre>
        </div>
      </section>
    </aside>
  );
};
