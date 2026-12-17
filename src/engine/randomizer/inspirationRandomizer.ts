import type {
  LexiconEntry,
  PrimaryMedium,
  PromptConfig,
  SelectedParameter,
} from '../../domain';
import type { LexiconRegistry } from '../../lexicon';
import type { WorkbenchModuleId, WorkspaceProfile } from '../../interaction';
import { WORKBENCH_MODULE_MAP } from '../../interaction';

export type RandomizerDivergence = 'coherent' | 'balanced' | 'wild';

export type RandomizerSlotId =
  | 'art_style'
  | 'form_expression'
  | 'content_design'
  | 'material_texture'
  | 'lighting'
  | 'color'
  | 'composition_camera';

export interface RandomizeOptions {
  divergence: RandomizerDivergence;
  /** Which orthogonal slots participate in full randomization (defaults to smart set for divergence) */
  slots?: RandomizerSlotId[];
  /** Optional deterministic RNG (0..1) for reproducible testing */
  rng?: () => number;
}

export interface RandomizeResult {
  nextConfig: PromptConfig;
  addedCount: number;
  keptLockedCount: number;
}

const SLOT_CONFIGS: Record<
  RandomizerSlotId,
  {
    dimensions: string[];
    categoryIds: string[];
    defaultScope: string;
    wildScopes?: string[];
  }
> = {
  art_style: {
    dimensions: [
      'historical_art_movement',
      'regional_art_tradition',
      'comics_animation_aesthetic',
      'illustration_tradition',
      'worldview_subculture',
      'fashion_aesthetic',
      'overall_mood',
    ],
    categoryIds: [
      'l2-historical-movements',
      'l2-regional-traditions',
      'l2-comics-animation',
      'l2-illustration-traditions',
      'l2-digital-game-aesthetics',
      'l2-worldview-subculture',
      'l2-fashion-aesthetics',
      'l2-sculpture-product',
      'l2-mood-atmosphere',
    ],
    defaultScope: 'global',
  },
  form_expression: {
    dimensions: [
      'render_shortcut',
      'painting_shortcut',
      'representation_level',
      'modeling_aesthetic',
      'shading_style',
      'printmaking_process',
      'photo_medium_type',
    ],
    categoryIds: [
      'l3-representation-level',
      'l3-shape-language',
      'l3-human-anatomy',
      'l3-complexity-detail',
      'l4-painting-materials',
      'l4-painting-techniques',
      'l4-line-graphic',
      'l4-printmaking',
      'l4-3d-modeling',
      'l4-3d-rendering',
      'l4-photography-process',
      'l4-painting-render-shortcuts',
    ],
    defaultScope: 'subject',
    wildScopes: ['subject', 'background', 'global'],
  },
  content_design: {
    dimensions: [
      'garment_shortcut',
      'base_posture',
      'facial_emotion',
      'environment_type',
      'time_of_day',
    ],
    categoryIds: [
      'l1-subject-content',
      'l1-character-base',
      'l1-hair-design',
      'l1-face-design',
      'l1-garment-object',
      'l1-action-pose',
      'l1-gaze-expression',
      'l1-environment-scene',
      'l1-garment-shortcuts',
    ],
    defaultScope: 'outfit',
  },
  material_texture: {
    dimensions: ['material_shortcut', 'base_material', 'optical_phenomena', 'wear_level'],
    categoryIds: [
      'l4-base-materials',
      'l4-textile-structure',
      'l4-processing-finish',
      'l4-surface-visual',
      'l4-material-mechanics',
      'l4-ornament-patterns',
      'l4-material-shortcuts',
    ],
    defaultScope: 'subject',
    wildScopes: ['skin', 'outfit', 'accessories', 'props', 'subject'],
  },
  lighting: {
    dimensions: ['lighting_scheme', 'lighting_spatial_fx', 'light_azimuth', 'light_hardness'],
    categoryIds: ['l5-light-sources', 'l5-lighting-relations'],
    defaultScope: 'global',
  },
  color: {
    dimensions: ['named_color_palette', 'palette_structure', 'palette_warm_cool_balance'],
    categoryIds: ['l5-base-color', 'l5-palette-grading'],
    defaultScope: 'global',
  },
  composition_camera: {
    dimensions: [
      'shot_scale',
      'camera_elevation',
      'depth_of_field',
      'composition_rule_preset',
      'spatial_organization',
      'presentation_format',
      'aspect_ratio',
    ],
    categoryIds: ['l5-composition', 'l5-camera-view', 'l5-post-fx', 'l5-purpose-format'],
    defaultScope: 'global',
  },
};

export const ALL_RANDOMIZER_SLOTS: Array<{ id: RandomizerSlotId; label: string }> = [
  { id: 'art_style', label: '艺术风格' },
  { id: 'form_expression', label: '造型表现' },
  { id: 'material_texture', label: '材质质感' },
  { id: 'content_design', label: '服装场景' },
  { id: 'lighting', label: '光影布光' },
  { id: 'color', label: '色彩色板' },
  { id: 'composition_camera', label: '构图镜头' },
];

function pickRandom<T>(list: T[], rng: () => number): T | undefined {
  if (list.length === 0) return undefined;
  const idx = Math.floor(rng() * list.length);
  return list[Math.min(idx, list.length - 1)];
}

function makeRandUid(entryId: string, scopeId: string, existing: SelectedParameter[]): string {
  const base = `${entryId}@${scopeId}`;
  if (!existing.some((p) => p.uid === base)) return base;
  let i = 2;
  while (existing.some((p) => p.uid === `${base}#${i}`)) i++;
  return `${base}#${i}`;
}

function conflictsWithExisting(
  candidate: LexiconEntry,
  targetScope: string,
  chosen: SelectedParameter[],
  lexicon: LexiconRegistry,
): boolean {
  const candDim = lexicon.getDimension(candidate.controlDimension);
  const isExclusive = candDim?.exclusiveInScope ?? Boolean(candidate.exclusiveInScope);
  const candConflicts = new Set(candidate.relations?.conflictsWith ?? []);
  const candOccupies = new Set(candidate.occupiesDimensions ?? []);

  for (const p of chosen) {
    if (p.polarity !== 'positive') continue;
    const other = lexicon.getEntry(p.entryId);
    if (!other) continue;

    if (p.scopeId === targetScope) {
      if (other.id === candidate.id) return true;
      if (isExclusive && other.controlDimension === candidate.controlDimension) return true;
      if (candConflicts.has(other.id)) return true;
      if (other.relations?.conflictsWith?.includes(candidate.id)) return true;
      if (candOccupies.has(other.controlDimension)) return true;
      if (other.occupiesDimensions?.includes(candidate.controlDimension)) return true;
      if (other.occupiesDimensions?.some((dimId) => candOccupies.has(dimId))) return true;
    }
  }
  return false;
}

function isMediaAcceptable(
  entry: LexiconEntry,
  primaryMedium: PrimaryMedium,
  divergence: RandomizerDivergence,
): boolean {
  if (divergence === 'wild') return true;
  if (entry.applicableMedia === 'all') return true;
  if (primaryMedium === 'unrestricted' || primaryMedium === 'mixed_media') return true;
  return entry.applicableMedia.includes(primaryMedium);
}

function countLockedInSlot(
  keptLocked: SelectedParameter[],
  slotCfg: { dimensions: string[]; categoryIds: string[] },
  lexicon: LexiconRegistry,
): number {
  const slotDims = new Set(slotCfg.dimensions);
  const slotCats = new Set(slotCfg.categoryIds);
  let count = 0;
  for (const p of keptLocked) {
    if (!p.locked || p.polarity !== 'positive') continue;
    const entry = lexicon.getEntry(p.entryId);
    if (!entry) continue;
    if (
      slotDims.has(entry.controlDimension) ||
      slotCats.has(entry.categoryId) ||
      Boolean(entry.occupiesDimensions?.some((dimId) => slotDims.has(dimId)))
    ) {
      count++;
    }
  }
  return count;
}

/**
 * Generates a fresh, conflict-aware inspirational parameter combination.
 * - Strictly preserves ALL `locked: true` parameters & all user free-text content slots.
 * - Counts locked positive entries toward their corresponding slot budget so already-filled slots aren't over-stuffed.
 * - Adapts candidate pool to `divergence` ('coherent' | 'balanced' | 'wild'), active workspace & medium.
 */
export function randomizePromptInspiration(input: {
  config: PromptConfig;
  lexicon: LexiconRegistry;
  workspace: WorkspaceProfile;
  options: RandomizeOptions;
}): RandomizeResult {
  const { config, lexicon, workspace, options } = input;
  const rng = options.rng ?? Math.random;
  const divergence = options.divergence;

  // 1. Preserve ALL locked parameters (and negative parameters so user exclusions stay intact)
  const keptLocked = config.parameters.filter((p) => p.locked || p.polarity === 'negative');
  const nextParams: SelectedParameter[] = [...keptLocked];

  const activeSlots: RandomizerSlotId[] =
    options.slots && options.slots.length > 0
      ? options.slots
      : divergence === 'coherent'
        ? ['art_style', 'form_expression', 'material_texture', 'lighting', 'composition_camera']
        : divergence === 'balanced'
          ? ['art_style', 'form_expression', 'material_texture', 'lighting', 'color', 'composition_camera']
          : ['art_style', 'form_expression', 'material_texture', 'content_design', 'lighting', 'color', 'composition_camera'];

  const now = Date.now();
  let addedCount = 0;
  const divergenceLabel =
    divergence === 'coherent' ? '克制灵感' : divergence === 'wild' ? '实验跨界' : '随机灵感';

  for (const slotId of activeSlots) {
    const slotCfg = SLOT_CONFIGS[slotId];

    // Decide how many picks remain for this slot after counting locked positive entries in the slot
    const slotBudget =
      divergence === 'wild' && (slotId === 'material_texture' || slotId === 'composition_camera')
        ? 2
        : 1;
    const lockedInSlot = countLockedInSlot(keptLocked, slotCfg, lexicon);
    const pickCount = Math.max(0, slotBudget - lockedInSlot);
    if (pickCount === 0) continue;

    // Gather candidate entries across slot dimensions
    let candidates: LexiconEntry[] = [];
    for (const dimId of slotCfg.dimensions) {
      const dimEntries = lexicon.getEntriesByDimension(dimId, 'pro');
      for (const e of dimEntries) {
        if (!isMediaAcceptable(e, config.primaryMedium, divergence)) continue;
        // In coherent mode, strongly prefer high-level, composite, quick, or workspace-boosted terms
        if (
          divergence === 'coherent' &&
          e.granularity === 'atomic' &&
          e.tier !== 'quick' &&
          !workspace.boostedDimensionIds.includes(e.controlDimension) &&
          !workspace.boostedEntryIds.includes(e.id)
        ) {
          continue;
        }
        candidates.push(e);
      }
    }

    // In balanced/coherent mode, give workspace-relevant dimensions a higher sampling weight
    if (divergence !== 'wild') {
      const boosted = candidates.filter(
        (e) =>
          workspace.boostedEntryIds.includes(e.id) ||
          workspace.boostedDimensionIds.includes(e.controlDimension) ||
          workspace.boostedCategoryIds.includes(e.categoryId),
      );
      if (boosted.length >= 3 && rng() < 0.65) {
        candidates = boosted;
      }
    }

    for (let k = 0; k < pickCount; k++) {
      // Shuffle-like attempts to find a non-conflicting entry
      const validPool = candidates.filter((cand) => {
        const targetScope =
          divergence === 'wild' && slotCfg.wildScopes
            ? slotCfg.wildScopes[(k + Math.floor(rng() * slotCfg.wildScopes.length)) % slotCfg.wildScopes.length]!
            : cand.defaultScope;
        return !conflictsWithExisting(cand, targetScope, nextParams, lexicon);
      });

      const chosen = pickRandom(validPool, rng);
      if (!chosen) continue;

      let targetScope: string = chosen.defaultScope;
      if (divergence === 'wild' && slotCfg.wildScopes) {
        const usableScopes = slotCfg.wildScopes.filter(
          (sc) => !conflictsWithExisting(chosen, sc, nextParams, lexicon),
        );
        targetScope = pickRandom(usableScopes, rng) ?? chosen.defaultScope;
      }

      if (conflictsWithExisting(chosen, targetScope, nextParams, lexicon)) continue;

      nextParams.push({
        uid: makeRandUid(chosen.id, targetScope, nextParams),
        entryId: chosen.id,
        scopeId: targetScope,
        intensity: divergence === 'wild' && rng() < 0.3 ? 'strong' : 'normal',
        polarity: 'positive',
        locked: false,
        source: 'derived',
        sourceLabel: divergenceLabel,
        addedAt: now + addedCount,
      });
      addedCount++;
    }
  }

  return {
    nextConfig: {
      ...config,
      parameters: nextParams,
      updatedAt: now,
    },
    addedCount,
    keptLockedCount: keptLocked.filter((p) => p.locked).length,
  };
}

/**
 * Rolls 1 fresh entry ONLY for a single Quick Workbench module, replacing unlocked random/existing
 * entries from that module while leaving all other modules and all locked parameters untouched.
 */
export function randomizeSingleModule(input: {
  config: PromptConfig;
  moduleId: WorkbenchModuleId;
  lexicon: LexiconRegistry;
  divergence?: RandomizerDivergence;
  scopeOverride?: string;
  rng?: () => number;
}): { nextConfig: PromptConfig; pickedEntry?: LexiconEntry } {
  const { config, moduleId, lexicon, divergence = 'balanced', scopeOverride, rng = Math.random } = input;
  const mod = WORKBENCH_MODULE_MAP.get(moduleId);
  if (!mod) return { nextConfig: config };

  const moduleDims = new Set(mod.expandableDimensionIds);
  const curatedSet = new Set(mod.curatedEntryIds);

  // Collect module candidate entries
  const poolMap = new Map<string, LexiconEntry>();
  for (const id of mod.curatedEntryIds) {
    const e = lexicon.getEntry(id);
    if (e && isMediaAcceptable(e, config.primaryMedium, divergence)) poolMap.set(e.id, e);
  }
  for (const dimId of mod.expandableDimensionIds) {
    for (const e of lexicon.getEntriesByDimension(dimId, 'pro')) {
      if (isMediaAcceptable(e, config.primaryMedium, divergence)) poolMap.set(e.id, e);
    }
  }

  // Remember previously selected unlocked entryIds in this module so we avoid picking the exact same one!
  const prevUnlockedInModule = config.parameters.filter((p) => {
    if (p.locked || p.polarity !== 'positive') return false;
    const e = lexicon.getEntry(p.entryId);
    return Boolean(e && (moduleDims.has(e.controlDimension) || curatedSet.has(e.id)));
  });
  const prevIds = new Set(prevUnlockedInModule.map((p) => p.entryId));
  const removeUids = new Set(prevUnlockedInModule.map((p) => p.uid));

  const keptParams = config.parameters.filter((p) => !removeUids.has(p.uid));

  const candidates = [...poolMap.values()].filter((e) => {
    const sc = scopeOverride ?? e.defaultScope;
    return !conflictsWithExisting(e, sc, keptParams, lexicon);
  });

  const freshCandidates = candidates.filter((e) => !prevIds.has(e.id));
  const picked = pickRandom(freshCandidates.length > 0 ? freshCandidates : candidates, rng);
  if (!picked) return { nextConfig: config };

  const targetScope = scopeOverride ?? picked.defaultScope;
  const now = Date.now();
  const nextParams: SelectedParameter[] = [
    ...keptParams,
    {
      uid: makeRandUid(picked.id, targetScope, keptParams),
      entryId: picked.id,
      scopeId: targetScope,
      intensity: 'normal',
      polarity: 'positive',
      locked: false,
      source: 'derived',
      sourceLabel: `局部摇骰 · ${mod.name.zh}`,
      addedAt: now,
    },
  ];

  return {
    nextConfig: {
      ...config,
      parameters: nextParams,
      updatedAt: now,
    },
    pickedEntry: picked,
  };
}
