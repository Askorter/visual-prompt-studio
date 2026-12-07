export type {
  ControlGranularity,
  InteractionPriority,
  ModularPreset,
  ModularPresetDomain,
  ModularPresetParameter,
  PresetApplyMode,
  PresetApplyOptions,
  PresetDiffItem,
  PresetDiffPreview,
  UserInteractionPrefs,
  WorkbenchModuleConfig,
  WorkbenchModuleId,
  WorkspaceProfile,
} from './types';

export { WORKBENCH_MODULE_MAP, WORKBENCH_MODULES } from './modules';
export { BUILTIN_WORKSPACES, createCustomWorkspace } from './workspaces';
export {
  scoreDimension,
  scoreEntry,
  sortDimensionsByPriority,
  sortEntriesByPriority,
} from './priorityEngine';
export type { PriorityContext, ScoredDimension, ScoredEntry } from './priorityEngine';
export {
  applyModularPresetToConfig,
  BUILTIN_MODULAR_PRESETS,
  computePresetDiff,
  createUserModularPreset,
  PRESET_DOMAIN_META,
} from './modularPresets';
export { runQuickSearch } from './searchEngine';
export type { QuickSearchResult } from './searchEngine';
