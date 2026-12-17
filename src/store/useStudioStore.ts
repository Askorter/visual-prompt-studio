import { create } from 'zustand';
import type {
  BuiltinScopeId,
  CompileOptions,
  ConcreteMedium,
  ConstraintMode,
  ContentSlots,
  DiagnosticAction,
  DisclosureTier,
  HistoryRecord,
  IntensityLevel,
  LayerId,
  OutputFormat,
  OutputLanguage,
  Polarity,
  PrimaryMedium,
  PromptConfig,
  SelectedParameter,
} from '../domain';
import { createCustomScopeNode, createEmptyPromptConfig } from '../domain';
import { BUILTIN_PRESETS, defaultLexicon, type LexiconRegistry } from '../lexicon';
import {
  applyModularPresetToConfig,
  BUILTIN_MODULAR_PRESETS,
  BUILTIN_WORKSPACES,
  createCustomWorkspace,
  createUserModularPreset,
  type ModularPreset,
  type ModularPresetDomain,
  type PresetApplyOptions,
  type UserInteractionPrefs,
  type WorkbenchModuleId,
  type WorkspaceProfile,
} from '../interaction';
import {
  checkStrictModeAddition,
  compilePrompt,
  randomizePromptInspiration,
  randomizeSingleModule,
  type RandomizeOptions,
  type RandomizerDivergence,
  type RandomizerSlotId,
} from '../engine';
import {
  DEFAULT_INTERACTION_PREFS,
  defaultStorage,
  importConfigFromJson,
  type StudioStorage,
} from '../storage';

const MAX_UNDO_HISTORY = 60;
const MAX_RECENT_ENTRIES = 20;

export interface ToastMessage {
  id: number;
  type: 'info' | 'warning' | 'error' | 'success';
  message: string;
}

export interface StudioState {
  lexicon: LexiconRegistry;
  storage: StudioStorage;
  config: PromptConfig;
  past: PromptConfig[];
  future: PromptConfig[];

  // Progressive Interaction View State (STRICTLY decoupled from PromptConfig!)
  viewTier: DisclosureTier; // 'quick' = Quick Workbench, 'pro' = Full Pro Research Mode
  prefs: UserInteractionPrefs;
  activeLayer: LayerId;
  activeCategoryId: string;
  activeScopeFilter: string;
  searchQuery: string;
  commandSearchOpen: boolean;
  promptImportOpen: boolean;
  presetModalPresetId: string | null;
  locatedEntryId: string | null;
  quickReturnContext: { label: string; moduleId?: WorkbenchModuleId } | null;
  randomizerDivergence: RandomizerDivergence;
  randomizerSlots: RandomizerSlotId[];
  compileOptions: CompileOptions;
  inspectedEntryId: string | null;
  historyDrawerOpen: boolean;
  historyRecords: HistoryRecord[];
  hydrated: boolean;
  toast: ToastMessage | null;
  mobileTab: 'nav' | 'browse' | 'output';

  // Derived helpers
  getActiveWorkspace: () => WorkspaceProfile;
  getAllWorkspaces: () => WorkspaceProfile[];
  getAllModularPresets: () => ModularPreset[];

  // Lifecycle & persistence
  hydrateFromStorage: () => Promise<void>;
  saveSnapshotToHistory: (name?: string) => Promise<void>;
  loadHistoryRecord: (id: string) => void;
  deleteHistoryRecord: (id: string) => Promise<void>;

  // Navigation, workspaces & progressive view controls (NEVER mutate PromptConfig)
  setActiveLayer: (layer: LayerId) => void;
  setActiveCategoryId: (categoryId: string) => void;
  setActiveScopeFilter: (scopeId: string) => void;
  setSearchQuery: (query: string) => void;
  setViewTier: (tier: DisclosureTier) => void;
  setActiveWorkspace: (workspaceId: string) => void;
  addCustomWorkspace: (input: {
    nameZh: string;
    nameEn?: string;
    description?: string;
    moduleOrder: WorkbenchModuleId[];
    defaultExpandedModules: WorkbenchModuleId[];
    boostedDimensionIds?: string[];
    preferredScopes?: BuiltinScopeId[];
  }) => WorkspaceProfile;
  deleteCustomWorkspace: (workspaceId: string) => void;
  toggleFavoriteEntry: (entryId: string) => void;
  setCommandSearchOpen: (open: boolean) => void;
  setPromptImportOpen: (open: boolean) => void;
  openPresetModal: (presetId: string | null) => void;
  jumpToProCategory: (
    categoryId: string,
    highlightEntryId?: string,
    returnContext?: { label: string; moduleId?: WorkbenchModuleId },
  ) => void;
  returnToQuickWorkbench: () => void;
  locateParameter: (paramUid: string) => void;
  clearLocatedEntry: () => void;
  setInspectedEntryId: (entryId: string | null) => void;
  setHistoryDrawerOpen: (open: boolean) => void;
  setMobileTab: (tab: 'nav' | 'browse' | 'output') => void;
  clearToast: () => void;
  notify: (type: ToastMessage['type'], message: string) => void;

  // Compile options (NEVER mutates config)
  setOutputFormat: (format: OutputFormat) => void;
  setOutputLanguage: (language: OutputLanguage) => void;
  setIncludeWeights: (include: boolean) => void;

  // Config editing actions (all undoable & auto-persisted)
  setConfigName: (name: string) => void;
  setPrimaryMedium: (medium: PrimaryMedium) => void;
  addAuxiliaryMedium: (medium: ConcreteMedium, scopeId?: string) => void;
  removeAuxiliaryMedium: (medium: ConcreteMedium, scopeId: string) => void;
  setConstraintMode: (mode: ConstraintMode) => void;
  updateContentSlot: (
    field: keyof Omit<ContentSlots, 'negativeFreeText'>,
    value: string,
  ) => void;
  addNegativeFreeText: (text: string) => void;
  removeNegativeFreeText: (index: number) => void;

  toggleEntry: (entryId: string, scopeOverride?: string) => boolean;
  addEntryAtScope: (entryId: string, scopeId: string, polarity?: Polarity) => boolean;
  removeParameter: (uid: string) => void;
  updateParameterScope: (uid: string, targetScopeId: string) => boolean;
  updateParameterIntensity: (uid: string, intensity: IntensityLevel) => void;
  updateParameterCustomValue: (uid: string, customValue: string) => void;
  toggleParameterPolarity: (uid: string) => void;
  toggleParameterLock: (uid: string) => void;
  unpackComposite: (uid: string) => boolean;

  addCustomScope: (zh: string, en: string, parentId: string) => void;
  removeCustomScope: (scopeId: string) => void;

  // Modular Preset application & saving
  applyModularPreset: (presetId: string, options: PresetApplyOptions) => boolean;
  saveCurrentAsModularPreset: (input: {
    title: string;
    subtitle?: string;
    domain: ModularPresetDomain;
    paramUids?: string[];
    defaultTargetScope?: BuiltinScopeId;
  }) => ModularPreset | null;
  deleteCustomPreset: (presetId: string) => void;

  setRandomizerDivergence: (divergence: RandomizerDivergence) => void;
  toggleRandomizerSlot: (slot: RandomizerSlotId) => void;
  randomizeInspiration: (override?: Partial<RandomizeOptions>) => void;
  randomizeModule: (moduleId: WorkbenchModuleId, scopeOverride?: string) => void;
  applyDiagnosticAction: (action: DiagnosticAction) => void;
  applyParsedPromptImport: (input: {
    mode: 'append' | 'replace';
    subjectText?: string;
    additionalText?: string;
    negativeFreeTexts?: string[];
    items: Array<{
      entryId: string;
      scopeId: string;
      intensity: IntensityLevel;
      polarity: Polarity;
    }>;
  }) => void;
  loadPreset: (presetId: string) => void;
  importConfigJson: (rawJson: string) => { ok: boolean; error?: string };
  resetConfig: () => void;

  undo: () => void;
  redo: () => void;
}

function makeUid(entryId: string, scopeId: string, existing: SelectedParameter[]): string {
  const base = `${entryId}@${scopeId}`;
  if (!existing.some((p) => p.uid === base)) return base;
  let i = 2;
  while (existing.some((p) => p.uid === `${base}#${i}`)) i++;
  return `${base}#${i}`;
}

export function createStudioStore(
  lexicon: LexiconRegistry = defaultLexicon,
  storage: StudioStorage = defaultStorage,
) {
  const initialCategory =
    lexicon.getCategoriesByLayer('visual_expression')[0]?.id ??
    lexicon.categories[0]?.id ??
    '';

  const commitConfig = (
    set: (partial: Partial<StudioState> | ((s: StudioState) => Partial<StudioState>)) => void,
    get: () => StudioState,
    updater: (prev: PromptConfig) => PromptConfig,
  ) => {
    const prev = get().config;
    const nextRaw = updater(prev);
    const next: PromptConfig = {
      ...nextRaw,
      updatedAt: Date.now(),
    };
    const nextPast = [...get().past, prev].slice(-MAX_UNDO_HISTORY);
    set({
      config: next,
      past: nextPast,
      future: [],
    });
    void get().storage.saveActiveConfig(next);
  };

  const commitPrefs = (
    set: (partial: Partial<StudioState> | ((s: StudioState) => Partial<StudioState>)) => void,
    get: () => StudioState,
    updater: (prev: UserInteractionPrefs) => UserInteractionPrefs,
  ) => {
    const next = updater(get().prefs);
    set({ prefs: next });
    void get().storage.saveInteractionPrefs(next);
  };

  const recordUsage = (
    set: (partial: Partial<StudioState> | ((s: StudioState) => Partial<StudioState>)) => void,
    get: () => StudioState,
    canonicalEntryId: string,
  ) => {
    commitPrefs(set, get, (prev) => ({
      ...prev,
      recentEntryIds: [
        canonicalEntryId,
        ...prev.recentEntryIds.filter((id) => id !== canonicalEntryId),
      ].slice(0, MAX_RECENT_ENTRIES),
      usageCounts: {
        ...prev.usageCounts,
        [canonicalEntryId]: (prev.usageCounts[canonicalEntryId] ?? 0) + 1,
      },
    }));
  };

  return create<StudioState>((set, get) => ({
    lexicon,
    storage,
    config: createEmptyPromptConfig('未命名视觉方案'),
    past: [],
    future: [],

    // Default to Quick Workbench for calm daily creation (Pro Mode is 1 click away)
    viewTier: 'quick',
    prefs: structuredClone(DEFAULT_INTERACTION_PREFS),
    activeLayer: 'visual_expression',
    activeCategoryId: initialCategory,
    activeScopeFilter: 'all',
    searchQuery: '',
    commandSearchOpen: false,
    promptImportOpen: false,
    presetModalPresetId: null,
    locatedEntryId: null,
    quickReturnContext: null,
    randomizerDivergence: 'balanced',
    randomizerSlots: [
      'art_style',
      'form_expression',
      'material_texture',
      'lighting',
      'color',
      'composition_camera',
    ],
    compileOptions: {
      format: 'structured',
      language: 'zh',
      includeWeights: true,
    },
    inspectedEntryId: null,
    historyDrawerOpen: false,
    historyRecords: [],
    hydrated: false,
    toast: null,
    mobileTab: 'browse',

    getAllWorkspaces() {
      return [...BUILTIN_WORKSPACES, ...get().prefs.customWorkspaces];
    },

    getActiveWorkspace() {
      const all = get().getAllWorkspaces();
      return all.find((w) => w.id === get().prefs.activeWorkspaceId) ?? BUILTIN_WORKSPACES[0]!;
    },

    getAllModularPresets() {
      return [...get().prefs.customPresets, ...BUILTIN_MODULAR_PRESETS];
    },

    notify(type, message) {
      set({ toast: { id: Date.now(), type, message } });
    },

    clearToast() {
      set({ toast: null });
    },

    async hydrateFromStorage() {
      const [savedConfig, history, savedPrefs] = await Promise.all([
        get().storage.loadActiveConfig(),
        get().storage.listHistory(),
        get().storage.loadInteractionPrefs(),
      ]);
      set({
        config: savedConfig ?? get().config,
        historyRecords: history,
        prefs: savedPrefs,
        hydrated: true,
      });
    },

    async saveSnapshotToHistory(customName) {
      const { config, lexicon: lex, compileOptions, storage: st } = get();
      const compiled = compilePrompt(config, lex, compileOptions);
      const record: HistoryRecord = {
        id: `hist_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        name: customName?.trim() || config.name || '未命名快照',
        savedAt: Date.now(),
        config: structuredClone(config),
        previewText: compiled.text.slice(0, 180),
      };
      const updated = await st.saveHistoryRecord(record);
      set({ historyRecords: updated });
      get().notify('success', `已保存快照「${record.name}」到本地历史`);
    },

    loadHistoryRecord(id) {
      const target = get().historyRecords.find((r) => r.id === id);
      if (!target) return;
      commitConfig(set, get, () => structuredClone(target.config));
      set({ historyDrawerOpen: false });
      get().notify('info', `已恢复历史快照「${target.name}」`);
    },

    async deleteHistoryRecord(id) {
      const updated = await get().storage.deleteHistoryRecord(id);
      set({ historyRecords: updated });
    },

    setActiveLayer(layer) {
      const cats = get().lexicon.getCategoriesByLayer(layer);
      set({
        activeLayer: layer,
        activeCategoryId: cats[0]?.id ?? '',
        searchQuery: '',
      });
    },

    setActiveCategoryId(categoryId) {
      const cat = get().lexicon.getCategory(categoryId);
      set({
        activeCategoryId: categoryId,
        activeLayer: cat?.layer ?? get().activeLayer,
        searchQuery: '',
      });
    },

    setActiveScopeFilter(scopeId) {
      set({ activeScopeFilter: scopeId });
    },

    setSearchQuery(query) {
      set({ searchQuery: query });
    },

    setViewTier(tier) {
      set({
        viewTier: tier,
        ...(tier === 'quick' ? { quickReturnContext: null, locatedEntryId: null } : {}),
      });
    },

    setActiveWorkspace(workspaceId) {
      // Strictly non-destructive: NEVER modifies PromptConfig or deletes parameters!
      const all = get().getAllWorkspaces();
      const target = all.find((w) => w.id === workspaceId);
      if (!target) return;
      commitPrefs(set, get, (prev) => ({
        ...prev,
        activeWorkspaceId: workspaceId,
      }));
      get().notify('info', `已切换至「${target.name.zh}」工作空间（已保留全部已有配置）`);
    },

    addCustomWorkspace(input) {
      const ws = createCustomWorkspace(input);
      commitPrefs(set, get, (prev) => ({
        ...prev,
        activeWorkspaceId: ws.id,
        customWorkspaces: [...prev.customWorkspaces, ws],
      }));
      get().notify('success', `已创建并切换至自定义工作空间「${ws.name.zh}」`);
      return ws;
    },

    deleteCustomWorkspace(workspaceId) {
      commitPrefs(set, get, (prev) => {
        const nextCustom = prev.customWorkspaces.filter((w) => w.id !== workspaceId);
        return {
          ...prev,
          customWorkspaces: nextCustom,
          activeWorkspaceId:
            prev.activeWorkspaceId === workspaceId ? 'general' : prev.activeWorkspaceId,
        };
      });
      get().notify('info', '已删除自定义工作空间');
    },

    toggleFavoriteEntry(entryId) {
      const canonicalId = get().lexicon.getEntry(entryId)?.id ?? entryId;
      commitPrefs(set, get, (prev) => {
        const exists = prev.favoriteEntryIds.includes(canonicalId);
        return {
          ...prev,
          favoriteEntryIds: exists
            ? prev.favoriteEntryIds.filter((id) => id !== canonicalId)
            : [canonicalId, ...prev.favoriteEntryIds],
        };
      });
    },

    setCommandSearchOpen(open) {
      set({ commandSearchOpen: open });
    },

    setPromptImportOpen(open) {
      set({ promptImportOpen: open });
    },

    openPresetModal(presetId) {
      set({ presetModalPresetId: presetId });
    },

    jumpToProCategory(categoryId, highlightEntryId, returnContext) {
      const cat = get().lexicon.getCategory(categoryId);
      const cameFromQuick = get().viewTier === 'quick';
      set({
        viewTier: 'pro',
        activeCategoryId: categoryId,
        activeLayer: cat?.layer ?? get().activeLayer,
        searchQuery: '',
        activeScopeFilter: 'all',
        locatedEntryId: highlightEntryId ?? null,
        quickReturnContext:
          returnContext ??
          (cameFromQuick ? { label: '返回快捷工作台' } : get().quickReturnContext),
        mobileTab: 'browse',
      });
    },

    returnToQuickWorkbench() {
      set({
        viewTier: 'quick',
        quickReturnContext: null,
        locatedEntryId: null,
        mobileTab: 'browse',
      });
    },

    locateParameter(paramUid) {
      const param = get().config.parameters.find((p) => p.uid === paramUid);
      if (!param) return;
      const entry = get().lexicon.getEntry(param.entryId);
      if (!entry) return;
      const cameFromQuick = get().viewTier === 'quick';
      get().jumpToProCategory(
        entry.categoryId,
        entry.id,
        cameFromQuick ? { label: '返回快捷工作台' } : undefined,
      );
    },

    clearLocatedEntry() {
      set({ locatedEntryId: null });
    },

    setInspectedEntryId(entryId) {
      set({ inspectedEntryId: entryId });
    },

    setHistoryDrawerOpen(open) {
      set({ historyDrawerOpen: open });
    },

    setMobileTab(tab) {
      set({ mobileTab: tab });
    },

    setOutputFormat(format) {
      set((s) => ({ compileOptions: { ...s.compileOptions, format } }));
    },

    setOutputLanguage(language) {
      set((s) => ({ compileOptions: { ...s.compileOptions, language } }));
    },

    setIncludeWeights(includeWeights) {
      set((s) => ({ compileOptions: { ...s.compileOptions, includeWeights } }));
    },

    setConfigName(name) {
      commitConfig(set, get, (prev) => ({ ...prev, name }));
    },

    setPrimaryMedium(medium) {
      // Non-destructive switch: strictly preserves ALL existing parameters
      commitConfig(set, get, (prev) => ({
        ...prev,
        primaryMedium: medium,
      }));
    },

    addAuxiliaryMedium(medium, scopeId = 'global') {
      commitConfig(set, get, (prev) => {
        if (prev.auxiliaryMedia.some((a) => a.medium === medium && a.scopeId === scopeId)) {
          return prev;
        }
        return {
          ...prev,
          auxiliaryMedia: [...prev.auxiliaryMedia, { medium, scopeId }],
        };
      });
    },

    removeAuxiliaryMedium(medium, scopeId) {
      commitConfig(set, get, (prev) => ({
        ...prev,
        auxiliaryMedia: prev.auxiliaryMedia.filter(
          (a) => !(a.medium === medium && a.scopeId === scopeId),
        ),
      }));
    },

    setConstraintMode(mode) {
      commitConfig(set, get, (prev) => ({ ...prev, constraintMode: mode }));
    },

    updateContentSlot(field, value) {
      commitConfig(set, get, (prev) => ({
        ...prev,
        content: {
          ...prev.content,
          [field]: value,
        },
      }));
    },

    addNegativeFreeText(text) {
      const trimmed = text.trim();
      if (!trimmed) return;
      commitConfig(set, get, (prev) => {
        if (prev.content.negativeFreeText.includes(trimmed)) return prev;
        return {
          ...prev,
          content: {
            ...prev.content,
            negativeFreeText: [...prev.content.negativeFreeText, trimmed],
          },
        };
      });
    },

    removeNegativeFreeText(index) {
      commitConfig(set, get, (prev) => ({
        ...prev,
        content: {
          ...prev.content,
          negativeFreeText: prev.content.negativeFreeText.filter((_, i) => i !== index),
        },
      }));
    },

    toggleEntry(entryId, scopeOverride) {
      const { config, lexicon: lex } = get();
      const entry = lex.getEntry(entryId);
      if (!entry) return false;
      const canonicalId = entry.id;

      const targetScope = scopeOverride ?? entry.defaultScope;
      const existing = config.parameters.find(
        (p) => p.entryId === canonicalId && p.scopeId === targetScope,
      );

      if (existing) {
        commitConfig(set, get, (prev) => ({
          ...prev,
          parameters: prev.parameters.filter((p) => p.uid !== existing.uid),
        }));
        return true;
      }

      return get().addEntryAtScope(canonicalId, targetScope, 'positive');
    },

    addEntryAtScope(entryId, scopeId, polarity = 'positive') {
      const { config, lexicon: lex } = get();
      const entry = lex.getEntry(entryId);
      if (!entry) return false;
      const canonicalId = entry.id;

      if (
        config.parameters.some(
          (p) => p.entryId === canonicalId && p.scopeId === scopeId && p.polarity === polarity,
        )
      ) {
        return true;
      }

      const candidate: SelectedParameter = {
        uid: makeUid(canonicalId, scopeId, config.parameters),
        entryId: canonicalId,
        scopeId,
        intensity: 'normal',
        polarity,
        locked: false,
        source: 'user',
        addedAt: Date.now(),
      };

      const check = checkStrictModeAddition(config, candidate, lex);
      if (!check.allowed) {
        const reason = check.blockingDiagnostics[0]?.title ?? '存在同作用域强冲突';
        get().notify('error', `严格模式已阻止：${reason}（可切至引导模式或更换作用域）`);
        return false;
      }

      commitConfig(set, get, (prev) => ({
        ...prev,
        parameters: [...prev.parameters, candidate],
      }));
      recordUsage(set, get, canonicalId);
      return true;
    },

    removeParameter(uid) {
      commitConfig(set, get, (prev) => ({
        ...prev,
        parameters: prev.parameters.filter((p) => p.uid !== uid),
      }));
    },

    updateParameterScope(uid, targetScopeId) {
      const { config, lexicon: lex } = get();
      const current = config.parameters.find((p) => p.uid === uid);
      if (!current || current.scopeId === targetScopeId) return true;

      const updated: SelectedParameter = { ...current, scopeId: targetScopeId };
      const check = checkStrictModeAddition(config, updated, lex);
      if (!check.allowed) {
        const reason = check.blockingDiagnostics[0]?.title ?? '目标作用域存在强冲突';
        get().notify('error', `严格模式已阻止改绑：${reason}`);
        return false;
      }

      commitConfig(set, get, (prev) => ({
        ...prev,
        parameters: prev.parameters.map((p) => (p.uid === uid ? updated : p)),
      }));
      return true;
    },

    updateParameterIntensity(uid, intensity) {
      commitConfig(set, get, (prev) => ({
        ...prev,
        parameters: prev.parameters.map((p) => (p.uid === uid ? { ...p, intensity } : p)),
      }));
    },

    updateParameterCustomValue(uid, customValue) {
      commitConfig(set, get, (prev) => ({
        ...prev,
        parameters: prev.parameters.map((p) =>
          p.uid === uid ? { ...p, customValue: customValue || undefined } : p,
        ),
      }));
    },

    toggleParameterPolarity(uid) {
      commitConfig(set, get, (prev) => ({
        ...prev,
        parameters: prev.parameters.map((p) =>
          p.uid === uid
            ? { ...p, polarity: p.polarity === 'positive' ? 'negative' : 'positive' }
            : p,
        ),
      }));
    },

    toggleParameterLock(uid) {
      commitConfig(set, get, (prev) => ({
        ...prev,
        parameters: prev.parameters.map((p) =>
          p.uid === uid ? { ...p, locked: !p.locked } : p,
        ),
      }));
    },

    unpackComposite(uid) {
      const { config, lexicon: lex } = get();
      const target = config.parameters.find((p) => p.uid === uid);
      if (!target) return false;
      const entry = lex.getEntry(target.entryId);
      if (!entry?.composedOf || entry.composedOf.length === 0) return false;

      const constituentEntries = entry.composedOf
        .map((id) => lex.getEntry(id))
        .filter((e): e is NonNullable<typeof e> => Boolean(e));
      if (constituentEntries.length === 0) return false;

      commitConfig(set, get, (prev) => {
        const remaining = prev.parameters.filter((p) => p.uid !== uid);
        const added: SelectedParameter[] = [...remaining];
        const now = Date.now();
        for (const child of constituentEntries) {
          const exists = added.some(
            (p) =>
              p.entryId === child.id &&
              p.scopeId === target.scopeId &&
              p.polarity === target.polarity,
          );
          if (!exists) {
            added.push({
              uid: makeUid(child.id, target.scopeId, added),
              entryId: child.id,
              scopeId: target.scopeId,
              intensity: target.intensity,
              polarity: target.polarity,
              locked: target.locked,
              source: 'derived',
              sourceLabel: `展开自「${entry.name.zh}」`,
              addedAt: now,
            });
          }
        }
        return { ...prev, parameters: added };
      });
      get().notify(
        'success',
        `已将复合词「${entry.name.zh}」展开为 ${constituentEntries.length} 个独立原子参数`,
      );
      return true;
    },

    addCustomScope(zh, en, parentId) {
      if (!zh.trim()) return;
      commitConfig(set, get, (prev) => {
        const newNode = createCustomScopeNode(prev.scopes, { zh, en, parentId });
        return {
          ...prev,
          scopes: [...prev.scopes, newNode],
        };
      });
      get().notify('success', `已添加自定义作用域「${zh.trim()}」`);
    },

    removeCustomScope(scopeId) {
      commitConfig(set, get, (prev) => {
        const target = prev.scopes.find((s) => s.id === scopeId);
        if (!target || target.builtIn) return prev;
        const fallbackScope = target.parentId ?? 'global';
        return {
          ...prev,
          scopes: prev.scopes.filter((s) => s.id !== scopeId),
          parameters: prev.parameters.map((p) =>
            p.scopeId === scopeId ? { ...p, scopeId: fallbackScope } : p,
          ),
          auxiliaryMedia: prev.auxiliaryMedia.map((a) =>
            a.scopeId === scopeId ? { ...a, scopeId: fallbackScope } : a,
          ),
        };
      });
    },

    applyModularPreset(presetId, options) {
      const preset = get()
        .getAllModularPresets()
        .find((p) => p.id === presetId);
      if (!preset) return false;

      const { config, lexicon: lex } = get();
      const { nextConfig, diff } = applyModularPresetToConfig(config, preset, options, lex);
      commitConfig(set, get, () => nextConfig);

      const skippedMsg =
        diff.skippedLocked.length > 0 ? `，保护 ${diff.skippedLocked.length} 项已锁定参数` : '';
      get().notify(
        'success',
        `已应用「${preset.title}」（新增 ${diff.added.length}、覆盖 ${diff.overridden.length}${skippedMsg}，可随时撤销）`,
      );
      return true;
    },

    saveCurrentAsModularPreset(input) {
      const { config } = get();
      const selected = input.paramUids
        ? config.parameters.filter((p) => input.paramUids!.includes(p.uid))
        : config.parameters;
      if (selected.length === 0) {
        get().notify('warning', '请先选择至少 1 个参数再保存为模块预设');
        return null;
      }
      const preset = createUserModularPreset({
        title: input.title,
        subtitle: input.subtitle,
        domain: input.domain,
        parameters: selected,
        defaultTargetScope: input.defaultTargetScope,
        primaryMediumHint: config.primaryMedium,
      });
      commitPrefs(set, get, (prev) => ({
        ...prev,
        customPresets: [preset, ...prev.customPresets],
      }));
      get().notify('success', `已保存自定义模块预设「${preset.title}」`);
      return preset;
    },

    deleteCustomPreset(presetId) {
      commitPrefs(set, get, (prev) => ({
        ...prev,
        customPresets: prev.customPresets.filter((p) => p.id !== presetId),
      }));
      get().notify('info', '已删除自定义模块预设');
    },

    setRandomizerDivergence(divergence) {
      set({ randomizerDivergence: divergence });
    },

    toggleRandomizerSlot(slot) {
      set((s) => {
        const exists = s.randomizerSlots.includes(slot);
        if (exists && s.randomizerSlots.length <= 1) return s;
        return {
          randomizerSlots: exists
            ? s.randomizerSlots.filter((x) => x !== slot)
            : [...s.randomizerSlots, slot],
        };
      });
    },

    randomizeInspiration(override) {
      const { config, lexicon: lex, randomizerDivergence, randomizerSlots } = get();
      const workspace = get().getActiveWorkspace();
      const res = randomizePromptInspiration({
        config,
        lexicon: lex,
        workspace,
        options: {
          divergence: override?.divergence ?? randomizerDivergence,
          slots: override?.slots ?? randomizerSlots,
          rng: override?.rng,
        },
      });
      commitConfig(set, get, () => res.nextConfig);
      if (res.addedCount === 0 && res.keptLockedCount > 0) {
        get().notify('info', `参与随机的槽位已由 ${res.keptLockedCount} 项锁定参数占满`);
      } else {
        const lockNote = res.keptLockedCount > 0 ? `（保留 ${res.keptLockedCount} 项锁定）` : '';
        get().notify('success', `已生成 ${res.addedCount} 项灵感组合${lockNote}`);
      }
    },

    randomizeModule(moduleId, scopeOverride) {
      const { config, lexicon: lex, randomizerDivergence } = get();
      const res = randomizeSingleModule({
        config,
        moduleId,
        lexicon: lex,
        divergence: randomizerDivergence,
        scopeOverride,
      });
      if (!res.pickedEntry) return;
      commitConfig(set, get, () => res.nextConfig);
      get().notify('info', `局部随机：${res.pickedEntry.name.zh}`);
    },

    applyDiagnosticAction(action) {
      switch (action.type) {
        case 'remove_param':
          get().removeParameter(action.paramUid);
          break;
        case 'add_dependency':
          get().addEntryAtScope(action.entryId, action.scopeId, 'positive');
          break;
        case 'switch_scope':
          get().updateParameterScope(action.paramUid, action.targetScopeId);
          break;
        case 'add_auxiliary_medium':
          get().addAuxiliaryMedium(action.medium, action.scopeId);
          break;
        case 'switch_medium':
          get().setPrimaryMedium(action.medium);
          break;
        case 'unpack_composite':
          get().unpackComposite(action.paramUid);
          break;
      }
    },

    applyParsedPromptImport(input) {
      const lex = get().lexicon;
      const now = Date.now();
      let importedParamCount = 0;

      commitConfig(set, get, (prev) => {
        const baseParams = input.mode === 'replace' ? [] : [...prev.parameters];
        const nextParams: SelectedParameter[] = [...baseParams];

        for (const item of input.items) {
          const entry = lex.getEntry(item.entryId);
          if (!entry) continue;
          const exists = nextParams.some(
            (p) =>
              p.entryId === entry.id &&
              p.scopeId === item.scopeId &&
              p.polarity === item.polarity,
          );
          if (!exists) {
            nextParams.push({
              uid: makeUid(entry.id, item.scopeId, nextParams),
              entryId: entry.id,
              scopeId: item.scopeId,
              intensity: item.intensity,
              polarity: item.polarity,
              locked: false,
              source: 'user',
              addedAt: now,
            });
            importedParamCount++;
          }
        }

        const nextSubject =
          input.mode === 'replace'
            ? input.subjectText?.trim() ?? ''
            : input.subjectText?.trim()
              ? prev.content.subject
                ? `${prev.content.subject}，${input.subjectText.trim()}`
                : input.subjectText.trim()
              : prev.content.subject;

        const nextAdditional =
          input.mode === 'replace'
            ? input.additionalText?.trim() ?? ''
            : input.additionalText?.trim()
              ? prev.content.additional
                ? `${prev.content.additional}，${input.additionalText.trim()}`
                : input.additionalText.trim()
              : prev.content.additional;

        const incomingNegs = (input.negativeFreeTexts ?? []).map((t) => t.trim()).filter(Boolean);
        const nextNegFreeText =
          input.mode === 'replace'
            ? incomingNegs
            : [...new Set([...prev.content.negativeFreeText, ...incomingNegs])];

        return {
          ...prev,
          content: {
            ...prev.content,
            subject: nextSubject,
            action: input.mode === 'replace' ? '' : prev.content.action,
            environment: input.mode === 'replace' ? '' : prev.content.environment,
            additional: nextAdditional,
            negativeFreeText: nextNegFreeText,
          },
          parameters: nextParams,
        };
      });

      get().notify(
        'success',
        `已解析并导入 ${importedParamCount} 个结构化词条（可随时撤销）`,
      );
    },

    loadPreset(presetId) {
      const preset = BUILTIN_PRESETS.find((p) => p.id === presetId);
      if (!preset) return;
      commitConfig(set, get, () => {
        const built = preset.buildConfig();
        return {
          ...built,
          parameters: built.parameters.map((p) => ({
            ...p,
            source: 'preset' as const,
            sourcePresetId: preset.id,
            sourceLabel: preset.title,
          })),
        };
      });
      get().notify('success', `已载入示例配方：${preset.title}`);
    },

    importConfigJson(rawJson) {
      const result = importConfigFromJson(rawJson);
      if (!result.ok) {
        get().notify('error', result.error);
        return { ok: false, error: result.error };
      }
      commitConfig(set, get, () => result.config);
      const warnText = result.warnings.length > 0 ? `（${result.warnings[0]}）` : '';
      get().notify('success', `成功导入配置「${result.config.name}」${warnText}`);
      return { ok: true };
    },

    resetConfig() {
      commitConfig(set, get, () => createEmptyPromptConfig('未命名视觉方案'));
      get().notify('info', '已清空当前工作台配置');
    },

    undo() {
      const { past, config, future, storage: st } = get();
      if (past.length === 0) return;
      const previous = past[past.length - 1]!;
      const nextPast = past.slice(0, -1);
      set({
        config: previous,
        past: nextPast,
        future: [config, ...future].slice(0, MAX_UNDO_HISTORY),
      });
      void st.saveActiveConfig(previous);
    },

    redo() {
      const { past, config, future, storage: st } = get();
      if (future.length === 0) return;
      const next = future[0]!;
      const nextFuture = future.slice(1);
      set({
        config: next,
        past: [...past, config].slice(-MAX_UNDO_HISTORY),
        future: nextFuture,
      });
      void st.saveActiveConfig(next);
    },
  }));
}

export const useStudioStore = createStudioStore();
