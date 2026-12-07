import type {
  BuiltinScopeId,
  ConcreteMedium,
  IntensityLevel,
  LayerId,
  LocalizedText,
  Polarity,
  PrimaryMedium,
  SelectedParameter,
} from '../domain';

/**
 * 交互优先级（仅控制展示顺序、默认折叠与推荐权重，严禁改变词库定义或编译语义）
 */
export type InteractionPriority = 'core' | 'common' | 'pro' | 'advanced';

/**
 * 四级渐进式控制粒度：
 * 1. recipe: 完整视觉风格配方
 * 2. high_level: 高阶艺术与视觉概念（保留语义，不强制拆解）
 * 3. common_param: 常用视觉参数 / 快捷复合词
 * 4. atomic: 原子级专业参数
 */
export type ControlGranularity = 'recipe' | 'high_level' | 'common_param' | 'atomic';

/** 快捷工作台 8 大核心模块 ID */
export type WorkbenchModuleId =
  | 'subject_content'
  | 'expression_medium'
  | 'art_style'
  | 'form_expression'
  | 'content_design'
  | 'material_texture'
  | 'lighting_color'
  | 'composition_camera';

/** 独立于知识分类树的快捷工作台模块视图配置 */
export interface WorkbenchModuleConfig {
  id: WorkbenchModuleId;
  name: LocalizedText;
  shortDesc: string;
  /** 默认控制粒度提示 */
  primaryGranularity: ControlGranularity;
  /** 关联的底层知识分类 ID（用于“进一步细化”跳转至专业视图） */
  refineLayer: LayerId;
  refineCategoryId: string;
  /** 模块内可渐进展开的常用控制维度 ID */
  expandableDimensionIds: string[];
  /** 模块默认首屏展示的精选高频/高阶词条 ID（保持精简低认知负荷） */
  curatedEntryIds: string[];
  /** 默认绑定作用域建议 */
  defaultScope: BuiltinScopeId;
}

/** 创作场景工作空间配置（仅控制展示优先级与组织方式，切换绝不删除配置） */
export interface WorkspaceProfile {
  id: string;
  name: LocalizedText;
  description: string;
  icon: string;
  builtIn: boolean;
  /** 快捷工作台模块的展示顺序 */
  moduleOrder: WorkbenchModuleId[];
  /** 默认展开的模块（其余折叠以降低认知负担） */
  defaultExpandedModules: WorkbenchModuleId[];
  /** 可选隐藏/收起的次要模块（仍可随时展开或通过全局搜索添加） */
  deemphasizedModules?: WorkbenchModuleId[];
  /** 场景优先提升的底层控制维度（仅影响排序与优先级标签） */
  boostedDimensionIds: string[];
  /** 场景优先提升的分类 ID */
  boostedCategoryIds: string[];
  /** 场景在各模块内优先置顶的精选词条 ID */
  boostedEntryIds: string[];
  /** 场景常用作用域快捷提示 */
  preferredScopes: BuiltinScopeId[];
  /** 仅作视觉提示的主媒介建议（严禁静默修改用户配置） */
  suggestedMediumHint?: PrimaryMedium;
}

/** 模块化预设覆盖域 */
export type ModularPresetDomain =
  | 'full'
  | 'art_direction'
  | 'form'
  | 'garment'
  | 'material'
  | 'rendering'
  | 'lighting'
  | 'color'
  | 'composition';

export interface ModularPresetParameter {
  entryId: string;
  scopeId: string;
  intensity: IntensityLevel;
  polarity: Polarity;
}

/**
 * 模块化风格/视觉预设（区别于高阶语义词条：预设是一组可编辑、可叠加、可局部应用的参数配方）
 */
export interface ModularPreset {
  id: string;
  title: string;
  subtitle: string;
  domain: ModularPresetDomain;
  tags: string[];
  builtIn: boolean;
  /** 是否支持应用到用户指定的局部作用域（如材质预设应用于皮肤/服装/配饰） */
  supportsLocalScope: boolean;
  defaultTargetScope: BuiltinScopeId;
  /** 仅在全局配方且用户确认时可选应用 */
  primaryMediumHint?: PrimaryMedium;
  auxiliaryMediaHint?: Array<{ medium: ConcreteMedium; scopeId: string }>;
  contentHint?: {
    subject?: string;
    action?: string;
    environment?: string;
    negativeFreeText?: string[];
  };
  parameters: ModularPresetParameter[];
  createdAt?: number;
}

export type PresetApplyMode = 'overlay' | 'replace_module' | 'replace_all';

export interface PresetApplyOptions {
  mode: PresetApplyMode;
  /** 局部覆盖作用域：若指定，则把预设内参数统一映射到该作用域 */
  targetScopeOverride?: string;
  /** 是否同步更新主/辅媒介（仅对 full 配方有效） */
  applyMediaHints?: boolean;
  /** 是否同步填充示例内容描述（默认 false，绝不覆盖用户已写内容） */
  applyContentHints?: boolean;
}

export interface PresetDiffItem {
  entryId: string;
  scopeId: string;
  intensity: IntensityLevel;
  polarity: Polarity;
  replacedParam?: SelectedParameter;
  reason?: string;
}

export interface PresetDiffPreview {
  presetId: string;
  presetTitle: string;
  mode: PresetApplyMode;
  added: PresetDiffItem[];
  overridden: PresetDiffItem[];
  skippedLocked: Array<{
    incoming: ModularPresetParameter;
    lockedParam: SelectedParameter;
    reason: string;
  }>;
  unchanged: PresetDiffItem[];
  mediumChange?: { from: PrimaryMedium; to: PrimaryMedium };
}

/** 本地持久化的用户交互偏好（独立于 PromptConfig，不影响提示词编译） */
export interface UserInteractionPrefs {
  activeWorkspaceId: string;
  favoriteEntryIds: string[];
  recentEntryIds: string[];
  usageCounts: Record<string, number>;
  customWorkspaces: WorkspaceProfile[];
  customPresets: ModularPreset[];
}
