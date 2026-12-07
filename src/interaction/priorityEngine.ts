import type {
  ConcreteMedium,
  ControlDimensionMeta,
  LexiconEntry,
  PrimaryMedium,
  PromptConfig,
} from '../domain';
import type {
  InteractionPriority,
  UserInteractionPrefs,
  WorkspaceProfile,
} from './types';

export interface PriorityContext {
  workspace: WorkspaceProfile;
  primaryMedium: PrimaryMedium;
  auxiliaryMedia: ConcreteMedium[];
  config: PromptConfig;
  prefs: UserInteractionPrefs;
}

export interface ScoredEntry {
  entry: LexiconEntry;
  priority: InteractionPriority;
  score: number;
  reasons: string[];
}

export interface ScoredDimension {
  dimension: ControlDimensionMeta;
  priority: InteractionPriority;
  score: number;
}

type DetectedSubjectKind = 'character' | 'environment' | 'object' | 'unknown';

/**
 * Lightweight, read-only subject hint detection for display ranking ONLY.
 * Strictly never mutates PromptConfig or influences prompt compilation.
 */
function detectSubjectKind(config: PromptConfig): DetectedSubjectKind {
  const entryIds = new Set(config.parameters.map((p) => p.entryId));
  if (entryIds.has('subj-human') || entryIds.has('subj-creature') || entryIds.has('subj-fantasy-creature')) {
    return 'character';
  }
  if (entryIds.has('subj-architecture')) {
    return 'environment';
  }
  if (
    entryIds.has('subj-everyday-object') ||
    entryIds.has('subj-vehicle') ||
    entryIds.has('subj-machine')
  ) {
    return 'object';
  }
  const text = `${config.content.subject} ${config.content.environment}`.toLowerCase();
  if (/人物|角色|少女|男性|女性|肖像|模特|character|portrait|girl|man|woman/.test(text)) {
    return 'character';
  }
  if (/建筑|城|森林|山|街道|风景|室内|architecture|landscape|forest|city|street/.test(text)) {
    return 'environment';
  }
  if (/器物|静物|产品|机械|茶壶|载具|product|still life|machine|vehicle/.test(text)) {
    return 'object';
  }
  return 'unknown';
}

const CHARACTER_BOOST_DIMS = new Set([
  'age_stage',
  'hair_length',
  'hairstyle_structure',
  'face_shape',
  'base_posture',
  'facial_emotion',
  'garment_shortcut',
  'head_to_body_ratio',
]);

const ENV_BOOST_DIMS = new Set([
  'environment_type',
  'architectural_style',
  'time_of_day',
  'fog_density',
  'spatial_organization',
  'lighting_spatial_fx',
]);

const OBJECT_BOOST_DIMS = new Set([
  'material_shortcut',
  'base_material',
  'surface_gloss',
  'surface_roughness',
  'form_generation_tendency',
  'lighting_scheme',
]);

function scoreToPriority(score: number): InteractionPriority {
  if (score >= 70) return 'core';
  if (score >= 42) return 'common';
  if (score >= 18) return 'pro';
  return 'advanced';
}

/**
 * Computes dynamic interaction priority for a ControlDimension.
 * Purely affects UI presentation ordering & visibility.
 */
export function scoreDimension(
  dimension: ControlDimensionMeta,
  ctx: PriorityContext,
): ScoredDimension {
  let score = 20;

  if (dimension.type === 'C') score += 30;
  if (dimension.isProductionProcess) score -= 12;

  if (ctx.workspace.boostedDimensionIds.includes(dimension.id)) {
    score += 40;
  }
  if (ctx.workspace.boostedCategoryIds.includes(dimension.categoryId)) {
    score += 20;
  }

  // Medium match
  if (ctx.primaryMedium !== 'unrestricted' && dimension.applicableMedia !== 'all') {
    if (dimension.applicableMedia.includes(ctx.primaryMedium)) {
      score += 22;
    } else if (ctx.auxiliaryMedia.some((m) => dimension.applicableMedia.includes(m))) {
      score += 10;
    } else {
      score -= 22;
    }
  }

  // Subject hint boost
  const subjectKind = detectSubjectKind(ctx.config);
  if (subjectKind === 'character' && CHARACTER_BOOST_DIMS.has(dimension.id)) score += 16;
  if (subjectKind === 'environment' && ENV_BOOST_DIMS.has(dimension.id)) score += 16;
  if (subjectKind === 'object' && OBJECT_BOOST_DIMS.has(dimension.id)) score += 16;

  return {
    dimension,
    priority: scoreToPriority(score),
    score,
  };
}

/**
 * Computes dynamic interaction priority for a LexiconEntry.
 * Factors: base granularity/tier, workspace, primary/aux media, subject type, favorites, recency & frequency.
 * Purely display-only; never alters lexicon semantics or compilation output.
 */
export function scoreEntry(entry: LexiconEntry, ctx: PriorityContext): ScoredEntry {
  let score = 15;
  const reasons: string[] = [];

  // Base granularity & tier
  if (entry.granularity === 'composite') {
    score += 34;
  } else if (entry.granularity === 'high_level') {
    score += 30;
  } else if (entry.tier === 'quick') {
    score += 26;
  }
  if (entry.isProductionProcess) {
    score -= 10;
  }

  // Workspace boost
  if (ctx.workspace.boostedEntryIds.includes(entry.id)) {
    score += 36;
    reasons.push(`${ctx.workspace.name.zh}精选`);
  } else if (ctx.workspace.boostedDimensionIds.includes(entry.controlDimension)) {
    score += 20;
    reasons.push(`${ctx.workspace.name.zh}高频`);
  } else if (ctx.workspace.boostedCategoryIds.includes(entry.categoryId)) {
    score += 12;
  }

  // Medium fit
  if (ctx.primaryMedium !== 'unrestricted') {
    if (entry.recommendedMedia?.includes(ctx.primaryMedium)) {
      score += 18;
      reasons.push('媒介推荐');
    } else if (entry.applicableMedia !== 'all') {
      if (entry.applicableMedia.includes(ctx.primaryMedium)) {
        score += 12;
      } else if (ctx.auxiliaryMedia.some((m) => entry.applicableMedia.includes(m))) {
        score += 6;
      } else {
        score -= 24;
      }
    }
  }

  // Subject hint
  const subjectKind = detectSubjectKind(ctx.config);
  if (subjectKind === 'character' && CHARACTER_BOOST_DIMS.has(entry.controlDimension)) {
    score += 10;
  } else if (subjectKind === 'environment' && ENV_BOOST_DIMS.has(entry.controlDimension)) {
    score += 10;
  } else if (subjectKind === 'object' && OBJECT_BOOST_DIMS.has(entry.controlDimension)) {
    score += 10;
  }

  // User preferences & historical frequency
  if (ctx.prefs.favoriteEntryIds.includes(entry.id)) {
    score += 28;
    reasons.push('已收藏');
  }
  const usage = ctx.prefs.usageCounts[entry.id] ?? 0;
  if (usage > 0) {
    score += Math.min(20, usage * 4);
    if (usage >= 2) reasons.push('常用');
  }
  const recentIdx = ctx.prefs.recentEntryIds.indexOf(entry.id);
  if (recentIdx >= 0 && recentIdx < 10) {
    score += Math.max(4, 12 - recentIdx);
  }

  return {
    entry,
    priority: scoreToPriority(score),
    score,
    reasons,
  };
}

export function sortEntriesByPriority(
  entries: LexiconEntry[],
  ctx: PriorityContext,
): ScoredEntry[] {
  return entries
    .map((e) => scoreEntry(e, ctx))
    .sort((a, b) => b.score - a.score || a.entry.name.zh.localeCompare(b.entry.name.zh, 'zh-CN'));
}

export function sortDimensionsByPriority(
  dimensions: ControlDimensionMeta[],
  ctx: PriorityContext,
): ScoredDimension[] {
  return dimensions
    .map((d) => scoreDimension(d, ctx))
    .sort((a, b) => b.score - a.score);
}
