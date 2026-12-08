export const SCHEMA_VERSION = '2.0.0';
export const LEXICON_VERSION = '2.0.0';

export type LayerId =
  | 'content'
  | 'art_direction'
  | 'form_structure'
  | 'visual_expression'
  | 'composition_presentation';

export type ConcreteMedium =
  | 'painting_2d'
  | 'graphic_art'
  | 'printmaking'
  | 'cg_3d'
  | 'physical_sculpture'
  | 'photography'
  | 'mixed_media';

export type PrimaryMedium = 'unrestricted' | ConcreteMedium;

/** v2.0 Dimension Type Tags */
export type DimensionType = 'S' | 'M' | 'O' | 'H' | 'N' | 'T' | 'R' | 'C';

/** Conceptual granularity */
export type ConceptGranularity = 'atomic' | 'high_level' | 'composite';

export type BuiltinScopeId =
  | 'global'
  | 'subject'
  | 'character'
  | 'face'
  | 'eyes'
  | 'skin'
  | 'hair'
  | 'body'
  | 'outfit'
  | 'accessories'
  | 'props'
  | 'background'
  | 'environment';

export type ScopeKind = BuiltinScopeId | 'custom';

export type IntensityLevel = 'subtle' | 'normal' | 'strong';
export type Polarity = 'positive' | 'negative';
export type ConstraintMode = 'guided' | 'strict' | 'free';

export type OutputFormat = 'keywords' | 'structured' | 'natural' | 'json';
export type OutputLanguage = 'zh' | 'en' | 'bilingual' | 'zh_subject_en_terms';

export type InputType = 'single' | 'multi' | 'intensity' | 'numeric' | 'free_text';
export type ReviewStatus = 'verified' | 'draft' | 'pending_review';
export type DisclosureTier = 'quick' | 'pro';

export interface LocalizedText {
  zh: string;
  en: string;
}

export interface ScopeNode {
  id: string;
  name: LocalizedText;
  parentId: string | null;
  kind: ScopeKind;
  builtIn: boolean;
  compileLabel?: LocalizedText;
}

export interface LexiconRelations {
  requires?: string[];
  conflictsWith?: string[];
  overlapsWith?: string[];
  related?: string[];
}

export interface MediaVariant {
  prompt?: LocalizedText;
  note?: string;
}

export interface LexiconReference {
  title: string;
  url?: string;
  note?: string;
}

/** First-class Control Dimension metadata (decoupled from UI taxonomy categories) */
export interface ControlDimensionMeta {
  id: string;
  name: LocalizedText;
  layer: LayerId;
  categoryId: string;
  type: DimensionType;
  /** Secondary types e.g. [T/H], [O/N], [S/M] */
  secondaryTypes?: DimensionType[];
  exclusiveInScope: boolean;
  conflictSeverity?: 'error' | 'warning';
  applicableMedia: 'all' | ConcreteMedium[];
  applicableScopes: 'all' | BuiltinScopeId[];
  defaultScope: BuiltinScopeId;
  /** True for production/craft process dimensions distinct from final visual attributes */
  isProductionProcess?: boolean;
  description?: string;
}

export interface LexiconCategory {
  id: string;
  layer: LayerId;
  sectionCode: string;
  name: LocalizedText;
  description: string;
  order: number;
  applicableMedia: 'all' | ConcreteMedium[];
  applicableScopes?: 'all' | BuiltinScopeId[];
  /** Whether this category primarily holds quick/composite presets */
  isCompositeCategory?: boolean;
  exclusiveDimensions?: string[];
}

export interface LexiconEntry {
  id: string;
  version: string;
  name: LocalizedText;
  layer: LayerId;
  categoryId: string;
  /** Cross-category mounting without duplicating entity */
  secondaryCategoryIds?: string[];
  controlDimension: string;
  dimensionType: DimensionType;
  granularity: ConceptGranularity;
  /** Parent entry ID for [H] hierarchical classification */
  parentEntryId?: string;
  /** Group label for [H] hierarchy sub-branches */
  hierarchyGroup?: LocalizedText;
  /** Ordinal rank for [O] ordered scales */
  orderIndex?: number;
  /** For [C] composite concepts: required constituent atomic entry IDs (supports 1-click unpack) */
  composedOf?: string[];
  /** For [C] or high-level concepts: typical associated entry IDs (non-mandatory) */
  typicalAssociations?: string[];
  /** For [C] composite concepts: controlDimensions implicitly occupied in same scope */
  occupiesDimensions?: string[];
  /** True if this entry describes production/craft process rather than final visual attribute */
  isProductionProcess?: boolean;
  exclusiveInScope?: boolean;
  conflictSeverity?: 'error' | 'warning';
  summary: {
    concept: string;
    visualEffect: string;
  };
  prompt: LocalizedText;
  aliases: string[];
  searchTags: string[];
  applicableMedia: 'all' | ConcreteMedium[];
  recommendedMedia?: ConcreteMedium[];
  applicableScopes: 'all' | BuiltinScopeId[];
  defaultScope: BuiltinScopeId;
  inputType: InputType;
  /** 'quick' appears in Quick Style Mode + Pro Mode; 'pro' appears in Pro Parameter Mode */
  tier?: DisclosureTier;
  relations?: LexiconRelations;
  mediaVariants?: Partial<Record<ConcreteMedium, MediaVariant>>;
  compileTemplate?: Partial<LocalizedText>;
  ambiguityNote?: string;
  references?: LexiconReference[];
  /** Requirement #12: entries without actual image-gen validation must NOT be marked 'verified' */
  reviewStatus: ReviewStatus;
}

export interface LexiconDataset {
  version: string;
  categories: LexiconCategory[];
  dimensions: ControlDimensionMeta[];
  entries: LexiconEntry[];
}

export interface AuxiliaryMediumBinding {
  medium: ConcreteMedium;
  scopeId: string;
}

export interface ContentSlots {
  subject: string;
  action: string;
  environment: string;
  additional: string;
  negativeFreeText: string[];
}

export type ParameterSource = 'user' | 'preset' | 'derived';

export interface SelectedParameter {
  uid: string;
  entryId: string;
  scopeId: string;
  intensity: IntensityLevel;
  polarity: Polarity;
  locked: boolean;
  /** Transparency provenance: user-selected, preset-applied, or system-derived */
  source?: ParameterSource;
  sourcePresetId?: string;
  sourceLabel?: string;
  /** Optional custom numeric/color/target value for [N]/[T]/[R] dimensions */
  customValue?: string;
  note?: string;
  addedAt: number;
}

export interface LockedParams {
  parameterUids: string[];
  lockMedia?: boolean;
  lockContent?: boolean;
}

export interface ExperimentAxis {
  id: string;
  label: string;
  scopeId: string;
  candidateEntryIds: string[];
}

export interface ExperimentMeta {
  experimentId?: string;
  name?: string;
  axes?: ExperimentAxis[];
  notes?: string;
}

export interface PromptConfig {
  id: string;
  name: string;
  schemaVersion: string;
  lexiconVersion: string;
  primaryMedium: PrimaryMedium;
  auxiliaryMedia: AuxiliaryMediumBinding[];
  scopes: ScopeNode[];
  content: ContentSlots;
  parameters: SelectedParameter[];
  constraintMode: ConstraintMode;
  lockedParams?: LockedParams;
  experimentMeta?: ExperimentMeta;
  updatedAt: number;
}

export type DiagnosticKind =
  | 'redundancy'
  | 'dimension_competition'
  | 'missing_dependency'
  | 'media_mismatch'
  | 'scope_mismatch'
  | 'ambiguity'
  | 'style_tension';

export type DiagnosticSeverity = 'error' | 'warning' | 'info';

export type DiagnosticAction =
  | { type: 'remove_param'; label: string; paramUid: string }
  | { type: 'add_dependency'; label: string; entryId: string; scopeId: string }
  | { type: 'switch_scope'; label: string; paramUid: string; targetScopeId: string }
  | { type: 'add_auxiliary_medium'; label: string; medium: ConcreteMedium; scopeId: string }
  | { type: 'switch_medium'; label: string; medium: PrimaryMedium }
  | { type: 'unpack_composite'; label: string; paramUid: string };

export interface RuleDiagnostic {
  id: string;
  kind: DiagnosticKind;
  severity: DiagnosticSeverity;
  title: string;
  message: string;
  affectedParamUids: string[];
  entryIds: string[];
  scopeId?: string;
  isExperimentalTension?: boolean;
  actions?: DiagnosticAction[];
}

export interface ValidationReport {
  mode: ConstraintMode;
  diagnostics: RuleDiagnostic[];
  blockingErrors: RuleDiagnostic[];
  hasBlockingErrors: boolean;
  counts: {
    error: number;
    warning: number;
    info: number;
  };
}

export interface CompileOptions {
  format: OutputFormat;
  language: OutputLanguage;
  includeWeights?: boolean;
  adapterId?: string;
}

export interface CompiledSection {
  id: string;
  title: LocalizedText;
  items: string[];
}

export interface CompileResult {
  text: string;
  positiveText: string;
  negativeText: string;
  format: OutputFormat;
  language: OutputLanguage;
  sections: CompiledSection[];
  validationSummary: {
    errors: number;
    warnings: number;
    infos: number;
  };
  metadata: {
    schemaVersion: string;
    lexiconVersion: string;
    adapterId: string;
    primaryMedium: PrimaryMedium;
    parameterCount: number;
    negativeCount: number;
  };
}

export interface HistoryRecord {
  id: string;
  name: string;
  savedAt: number;
  config: PromptConfig;
  previewText: string;
}

export interface SerializedConfigEnvelope {
  kind: 'visual-prompt-studio-config';
  schemaVersion: string;
  lexiconVersion: string;
  exportedAt: string;
  config: PromptConfig;
}

export interface LayerMeta {
  id: LayerId;
  order: number;
  name: LocalizedText;
  question: string;
  description: string;
}

export interface MediumMeta {
  id: PrimaryMedium;
  name: LocalizedText;
  shortName: string;
  description: string;
  /** Optional prompt phrase; MUST be omitted for 'unrestricted' and 'mixed_media' */
  promptPhrase?: LocalizedText;
}
