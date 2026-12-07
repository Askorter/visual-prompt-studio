import type {
  BuiltinScopeId,
  ConceptGranularity,
  ConcreteMedium,
  ControlDimensionMeta,
  DimensionType,
  DisclosureTier,
  InputType,
  LayerId,
  LexiconEntry,
  LexiconRelations,
  LocalizedText,
  MediaVariant,
  ReviewStatus,
} from '../domain';
import { LEXICON_VERSION } from '../domain';

export interface EntrySeed {
  id: string;
  zh: string;
  en: string;
  promptZh?: string;
  promptEn?: string;
  concept?: string;
  visualEffect?: string;
  aliases?: string[];
  tags?: string[];
  secondaryCategoryIds?: string[];
  parentEntryId?: string;
  hierarchyGroup?: LocalizedText;
  composedOf?: string[];
  typicalAssociations?: string[];
  occupiesDimensions?: string[];
  recommendedMedia?: ConcreteMedium[];
  applicableMedia?: 'all' | ConcreteMedium[];
  applicableScopes?: 'all' | BuiltinScopeId[];
  defaultScope?: BuiltinScopeId;
  tier?: DisclosureTier;
  relations?: LexiconRelations;
  mediaVariants?: Partial<Record<ConcreteMedium, MediaVariant>>;
  ambiguityNote?: string;
  granularity?: ConceptGranularity;
  conflictSeverity?: 'error' | 'warning';
  reviewStatus?: ReviewStatus;
}

export interface DimensionJsonSpec {
  id: string;
  name: LocalizedText;
  layer: LayerId;
  categoryId: string;
  type: DimensionType;
  secondaryTypes?: DimensionType[];
  exclusiveInScope?: boolean;
  conflictSeverity?: 'error' | 'warning';
  applicableMedia?: 'all' | ConcreteMedium[];
  applicableScopes?: 'all' | BuiltinScopeId[];
  defaultScope?: BuiltinScopeId;
  isProductionProcess?: boolean;
  granularity?: ConceptGranularity;
  tier?: DisclosureTier;
  description?: string;
  entries: EntrySeed[];
}

export interface LexiconModuleJson {
  $schema?: string;
  module: string;
  version: string;
  dimensions: DimensionJsonSpec[];
}

export interface DimensionBundle {
  dimension: ControlDimensionMeta;
  entries: LexiconEntry[];
}

function defaultInputTypeFor(type: DimensionType): InputType {
  switch (type) {
    case 'S':
    case 'O':
      return 'single';
    case 'N':
      return 'numeric';
    case 'T':
      return 'free_text';
    default:
      return 'multi';
  }
}

function defaultGranularityFor(type: DimensionType): ConceptGranularity {
  if (type === 'C') return 'composite';
  return 'atomic';
}

/**
 * Defines a ControlDimensionMeta and its canonical LexiconEntries together so
 * dimension registry and entries stay 100% synchronized.
 * Enforces Requirement #12: all newly built entries default to 'pending_review'.
 */
export function defineDim(
  config: {
    id: string;
    name: LocalizedText;
    layer: LayerId;
    categoryId: string;
    type: DimensionType;
    secondaryTypes?: DimensionType[];
    exclusiveInScope?: boolean;
    conflictSeverity?: 'error' | 'warning';
    applicableMedia?: 'all' | ConcreteMedium[];
    applicableScopes?: 'all' | BuiltinScopeId[];
    defaultScope?: BuiltinScopeId;
    isProductionProcess?: boolean;
    granularity?: ConceptGranularity;
    tier?: DisclosureTier;
    description?: string;
  },
  seeds: EntrySeed[],
): DimensionBundle {
  const exclusive = config.exclusiveInScope ?? (config.type === 'S' || config.type === 'O');
  const applicableMedia = config.applicableMedia ?? 'all';
  const applicableScopes = config.applicableScopes ?? 'all';
  const defaultScope = config.defaultScope ?? 'global';

  const dimension: ControlDimensionMeta = {
    id: config.id,
    name: config.name,
    layer: config.layer,
    categoryId: config.categoryId,
    type: config.type,
    secondaryTypes: config.secondaryTypes,
    exclusiveInScope: exclusive,
    conflictSeverity: config.conflictSeverity ?? (exclusive ? 'error' : 'warning'),
    applicableMedia,
    applicableScopes,
    defaultScope,
    isProductionProcess: config.isProductionProcess,
    description: config.description,
  };

  const entries: LexiconEntry[] = seeds.map((s, idx) => {
    const gran = s.granularity ?? config.granularity ?? defaultGranularityFor(config.type);
    const dimLabelZh = config.name.zh;
    const concept =
      s.concept ??
      (s.hierarchyGroup
        ? `属于「${dimLabelZh} · ${s.hierarchyGroup.zh}」维度的专业视觉概念：${s.zh}（${s.en}）。`
        : `属于「${dimLabelZh}」维度的专业视觉参数：${s.zh}（${s.en}）。`);
    const visualEffect =
      s.visualEffect ?? `在绑定作用域内明确呈现「${s.zh}」对应的视觉特征。`;

    return {
      id: s.id,
      version: LEXICON_VERSION,
      name: { zh: s.zh, en: s.en },
      layer: config.layer,
      categoryId: config.categoryId,
      secondaryCategoryIds: s.secondaryCategoryIds,
      controlDimension: config.id,
      dimensionType: config.type,
      granularity: gran,
      parentEntryId: s.parentEntryId,
      hierarchyGroup: s.hierarchyGroup,
      orderIndex: config.type === 'O' ? idx : undefined,
      composedOf: s.composedOf,
      typicalAssociations: s.typicalAssociations,
      occupiesDimensions: s.occupiesDimensions,
      isProductionProcess: config.isProductionProcess,
      exclusiveInScope: exclusive,
      conflictSeverity: s.conflictSeverity ?? dimension.conflictSeverity,
      summary: { concept, visualEffect },
      prompt: {
        zh: s.promptZh ?? s.zh,
        en: s.promptEn ?? s.en,
      },
      aliases: s.aliases ?? [],
      searchTags: [
        dimLabelZh,
        config.name.en,
        ...(s.hierarchyGroup ? [s.hierarchyGroup.zh, s.hierarchyGroup.en] : []),
        ...(s.tags ?? []),
      ],
      applicableMedia: s.applicableMedia ?? applicableMedia,
      recommendedMedia: s.recommendedMedia,
      applicableScopes: s.applicableScopes ?? applicableScopes,
      defaultScope: s.defaultScope ?? defaultScope,
      inputType: defaultInputTypeFor(config.type),
      tier: s.tier ?? config.tier ?? (config.type === 'C' ? 'quick' : 'pro'),
      relations: s.relations,
      mediaVariants: s.mediaVariants,
      ambiguityNote: s.ambiguityNote,
      reviewStatus: s.reviewStatus ?? 'pending_review',
    };
  });

  return { dimension, entries };
}

export function hydrateLexiconModule(mod: LexiconModuleJson): {
  dimensions: ControlDimensionMeta[];
  entries: LexiconEntry[];
} {
  const bundles = mod.dimensions.map(({ entries, ...dimCfg }) => defineDim(dimCfg, entries));
  return flattenBundles(bundles);
}

export function flattenBundles(bundles: DimensionBundle[]): {
  dimensions: ControlDimensionMeta[];
  entries: LexiconEntry[];
} {
  return {
    dimensions: bundles.map((b) => b.dimension),
    entries: bundles.flatMap((b) => b.entries),
  };
}
