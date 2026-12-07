import type {
  ConcreteMedium,
  ControlDimensionMeta,
  DisclosureTier,
  LayerId,
  LexiconCategory,
  LexiconDataset,
  LexiconEntry,
  PrimaryMedium,
} from '../domain';
import { LEXICON_VERSION, lexiconDatasetSchema } from '../domain';
import { LEXICON_CATEGORIES } from './categories';
import { hydrateLexiconModule, type LexiconModuleJson } from './builders';
import l1SubjectCharacterJson from '../../data/lexicon/l1_subject_character.json';
import l1GarmentActionEnvJson from '../../data/lexicon/l1_garment_action_env.json';
import l2ArtDirectionJson from '../../data/lexicon/l2_art_direction.json';
import l3FormStructureJson from '../../data/lexicon/l3_form_structure.json';
import l4MediaTechniquesJson from '../../data/lexicon/l4_media_techniques.json';
import l4MaterialsSurfacesJson from '../../data/lexicon/l4_materials_surfaces.json';
import l5LightingColorJson from '../../data/lexicon/l5_lighting_color.json';
import l5CompositionCameraOutputJson from '../../data/lexicon/l5_composition_camera_output.json';
import l6CompositesJson from '../../data/lexicon/l6_composites.json';
import { LEGACY_ID_MAP, resolveLegacyEntryId } from './legacyMigration';

export interface LexiconIntegrityResult {
  valid: boolean;
  errors: string[];
}

export interface LexiconRegistry {
  version: string;
  categories: LexiconCategory[];
  dimensions: ControlDimensionMeta[];
  entries: LexiconEntry[];
  categoryMap: Map<string, LexiconCategory>;
  dimensionMap: Map<string, ControlDimensionMeta>;
  entryMap: Map<string, LexiconEntry>;
  getEntry(id: string): LexiconEntry | undefined;
  resolveEntry(id: string): { entry: LexiconEntry | undefined; migratedFrom?: string };
  getCategory(id: string): LexiconCategory | undefined;
  getDimension(id: string): ControlDimensionMeta | undefined;
  getDimensionsByCategory(categoryId: string): ControlDimensionMeta[];
  getCategoriesByLayer(layer: LayerId): LexiconCategory[];
  getEntriesByCategory(categoryId: string, tier?: DisclosureTier): LexiconEntry[];
  getEntriesByDimension(dimensionId: string, tier?: DisclosureTier): LexiconEntry[];
  getEntriesByLayer(layer: LayerId, tier?: DisclosureTier): LexiconEntry[];
  search(query: string, options?: { layer?: LayerId; tier?: DisclosureTier }): LexiconEntry[];
  isEntryApplicableToMedia(
    entry: LexiconEntry,
    primaryMedium: PrimaryMedium,
    auxiliaryMedia: ConcreteMedium[],
  ): {
    status: 'applicable' | 'auxiliary_match' | 'recommended' | 'inapplicable';
  };
}

const ALL_MODULES = [
  hydrateLexiconModule(l1SubjectCharacterJson as unknown as LexiconModuleJson),
  hydrateLexiconModule(l1GarmentActionEnvJson as unknown as LexiconModuleJson),
  hydrateLexiconModule(l2ArtDirectionJson as unknown as LexiconModuleJson),
  hydrateLexiconModule(l3FormStructureJson as unknown as LexiconModuleJson),
  hydrateLexiconModule(l4MediaTechniquesJson as unknown as LexiconModuleJson),
  hydrateLexiconModule(l4MaterialsSurfacesJson as unknown as LexiconModuleJson),
  hydrateLexiconModule(l5LightingColorJson as unknown as LexiconModuleJson),
  hydrateLexiconModule(l5CompositionCameraOutputJson as unknown as LexiconModuleJson),
  hydrateLexiconModule(l6CompositesJson as unknown as LexiconModuleJson),
];

export const DEFAULT_LEXICON_DATASET: LexiconDataset = {
  version: LEXICON_VERSION,
  categories: LEXICON_CATEGORIES,
  dimensions: ALL_MODULES.flatMap((m) => m.dimensions),
  entries: ALL_MODULES.flatMap((m) => m.entries),
};

export function validateLexiconDataset(dataset: LexiconDataset): LexiconIntegrityResult {
  const errors: string[] = [];
  const parsed = lexiconDatasetSchema.safeParse(dataset);
  if (!parsed.success) {
    for (const issue of parsed.error.issues) {
      errors.push(`${issue.path.join('.')}: ${issue.message}`);
    }
    return { valid: false, errors };
  }

  const categoryIds = new Set<string>();
  const categoryMap = new Map<string, LexiconCategory>();
  for (const cat of dataset.categories) {
    if (categoryIds.has(cat.id)) {
      errors.push(`Duplicate category id: ${cat.id}`);
    }
    categoryIds.add(cat.id);
    categoryMap.set(cat.id, cat);
  }

  const dimensionIds = new Set<string>();
  for (const dim of dataset.dimensions) {
    if (dimensionIds.has(dim.id)) {
      errors.push(`Duplicate controlDimension id: ${dim.id}`);
    }
    dimensionIds.add(dim.id);
    if (!categoryMap.has(dim.categoryId)) {
      errors.push(`Dimension "${dim.id}" references missing categoryId "${dim.categoryId}"`);
    }
  }

  const entryIds = new Set<string>();
  for (const entry of dataset.entries) {
    if (entryIds.has(entry.id)) {
      errors.push(`Duplicate entry id: ${entry.id}`);
    }
    entryIds.add(entry.id);

    const primaryCat = categoryMap.get(entry.categoryId);
    if (!primaryCat) {
      errors.push(`Entry "${entry.id}" references missing categoryId "${entry.categoryId}"`);
    } else if (primaryCat.layer !== entry.layer) {
      errors.push(
        `Entry "${entry.id}" layer "${entry.layer}" does not match category "${entry.categoryId}" layer "${primaryCat.layer}"`,
      );
    }

    for (const secId of entry.secondaryCategoryIds ?? []) {
      if (!categoryMap.has(secId)) {
        errors.push(`Entry "${entry.id}" references missing secondaryCategoryId "${secId}"`);
      }
    }
  }

  // Referential integrity on relations, hierarchy, composite composition, and occupiesDimensions
  for (const entry of dataset.entries) {
    if (entry.parentEntryId) {
      if (entry.parentEntryId === entry.id) {
        errors.push(`Entry "${entry.id}" has self-referential parentEntryId`);
      } else if (!entryIds.has(entry.parentEntryId)) {
        errors.push(`Entry "${entry.id}" references unknown parentEntryId "${entry.parentEntryId}"`);
      }
    }

    for (const compId of entry.composedOf ?? []) {
      if (compId === entry.id) {
        errors.push(`Entry "${entry.id}" composedOf references itself`);
      } else if (!entryIds.has(compId)) {
        errors.push(`Entry "${entry.id}" composedOf references unknown entry "${compId}"`);
      }
    }

    for (const assocId of entry.typicalAssociations ?? []) {
      if (assocId === entry.id) {
        errors.push(`Entry "${entry.id}" typicalAssociations references itself`);
      } else if (!entryIds.has(assocId)) {
        errors.push(`Entry "${entry.id}" typicalAssociations references unknown entry "${assocId}"`);
      }
    }

    for (const occDim of entry.occupiesDimensions ?? []) {
      if (dataset.dimensions.length > 0 && !dimensionIds.has(occDim)) {
        errors.push(`Entry "${entry.id}" occupiesDimensions references unknown dimension "${occDim}"`);
      }
    }

    const rel = entry.relations;
    if (!rel) continue;
    const allRefs = [
      ...(rel.requires ?? []),
      ...(rel.conflictsWith ?? []),
      ...(rel.overlapsWith ?? []),
      ...(rel.related ?? []),
    ];
    for (const targetId of allRefs) {
      if (targetId === entry.id) {
        errors.push(`Entry "${entry.id}" has self-referential relation`);
      } else if (!entryIds.has(targetId)) {
        errors.push(`Entry "${entry.id}" references unknown related entry "${targetId}"`);
      }
    }
  }

  return { valid: errors.length === 0, errors };
}

function normalizeQuery(text: string): string {
  return text.trim().toLowerCase();
}

export function createLexiconRegistry(dataset: LexiconDataset = DEFAULT_LEXICON_DATASET): LexiconRegistry {
  const categoryMap = new Map<string, LexiconCategory>();
  const dimensionMap = new Map<string, ControlDimensionMeta>();
  const dimensionsByCategory = new Map<string, ControlDimensionMeta[]>();
  const entryMap = new Map<string, LexiconEntry>();
  const entriesByCategory = new Map<string, LexiconEntry[]>();
  const entriesByDimension = new Map<string, LexiconEntry[]>();
  const searchCorpus = new Map<string, string>();

  for (const cat of dataset.categories) {
    categoryMap.set(cat.id, cat);
    dimensionsByCategory.set(cat.id, []);
    entriesByCategory.set(cat.id, []);
  }

  for (const dim of dataset.dimensions) {
    dimensionMap.set(dim.id, dim);
    const bucket = dimensionsByCategory.get(dim.categoryId);
    if (bucket) {
      bucket.push(dim);
    }
    entriesByDimension.set(dim.id, []);
  }

  for (const entry of dataset.entries) {
    entryMap.set(entry.id, entry);

    const mountIds = new Set<string>([entry.categoryId, ...(entry.secondaryCategoryIds ?? [])]);
    for (const cid of mountIds) {
      const bucket = entriesByCategory.get(cid);
      if (bucket) {
        bucket.push(entry);
      }
    }

    const dimBucket = entriesByDimension.get(entry.controlDimension);
    if (dimBucket) {
      dimBucket.push(entry);
    } else {
      entriesByDimension.set(entry.controlDimension, [entry]);
    }

    const haystack = [
      entry.id,
      entry.name.zh,
      entry.name.en,
      entry.prompt.zh,
      entry.prompt.en,
      entry.summary.concept,
      entry.summary.visualEffect,
      entry.controlDimension,
      entry.hierarchyGroup?.zh ?? '',
      entry.hierarchyGroup?.en ?? '',
      ...entry.aliases,
      ...entry.searchTags,
    ]
      .join(' ')
      .toLowerCase();
    searchCorpus.set(entry.id, haystack);
  }

  const sortedCategories = [...dataset.categories].sort((a, b) => a.order - b.order);

  const filterByTier = (list: LexiconEntry[], tier?: DisclosureTier) => {
    if (!tier || tier === 'pro') return list;
    return list.filter((e) => e.tier === 'quick' || e.granularity === 'composite');
  };

  return {
    version: dataset.version,
    categories: sortedCategories,
    dimensions: dataset.dimensions,
    entries: dataset.entries,
    categoryMap,
    dimensionMap,
    entryMap,

    getEntry(id: string) {
      const direct = entryMap.get(id);
      if (direct) return direct;
      const { resolvedId, migrated } = resolveLegacyEntryId(id);
      return migrated ? entryMap.get(resolvedId) : undefined;
    },

    resolveEntry(id: string) {
      const direct = entryMap.get(id);
      if (direct) return { entry: direct };
      const { resolvedId, migrated } = resolveLegacyEntryId(id);
      if (migrated) {
        return { entry: entryMap.get(resolvedId), migratedFrom: id };
      }
      return { entry: undefined };
    },

    getCategory(id: string) {
      return categoryMap.get(id);
    },

    getDimension(id: string) {
      return dimensionMap.get(id);
    },

    getDimensionsByCategory(categoryId: string) {
      return dimensionsByCategory.get(categoryId) ?? [];
    },

    getCategoriesByLayer(layer: LayerId) {
      return sortedCategories.filter((c) => c.layer === layer);
    },

    getEntriesByCategory(categoryId: string, tier?: DisclosureTier) {
      return filterByTier(entriesByCategory.get(categoryId) ?? [], tier);
    },

    getEntriesByDimension(dimensionId: string, tier?: DisclosureTier) {
      return filterByTier(entriesByDimension.get(dimensionId) ?? [], tier);
    },

    getEntriesByLayer(layer: LayerId, tier?: DisclosureTier) {
      return filterByTier(
        dataset.entries.filter((e) => e.layer === layer),
        tier,
      );
    },

    search(query: string, options?: { layer?: LayerId; tier?: DisclosureTier }) {
      const normalized = normalizeQuery(query);
      const base = filterByTier(
        options?.layer ? dataset.entries.filter((e) => e.layer === options.layer) : dataset.entries,
        options?.tier,
      );
      if (!normalized) return base;

      const tokens = normalized.split(/\s+/).filter(Boolean);
      const scored: Array<{ entry: LexiconEntry; score: number }> = [];

      for (const entry of base) {
        const corpus = searchCorpus.get(entry.id) ?? '';
        if (!tokens.every((t) => corpus.includes(t))) continue;

        let score = 1;
        const zhLower = entry.name.zh.toLowerCase();
        const enLower = entry.name.en.toLowerCase();
        if (zhLower === normalized || enLower === normalized || entry.id === normalized) {
          score += 100;
        } else if (zhLower.includes(normalized) || enLower.includes(normalized)) {
          score += 40;
        } else if (entry.aliases.some((a) => a.toLowerCase().includes(normalized))) {
          score += 25;
        } else if (entry.searchTags.some((t) => t.toLowerCase().includes(normalized))) {
          score += 15;
        }
        if (entry.tier === 'quick') score += 4;
        scored.push({ entry, score });
      }

      scored.sort((a, b) => b.score - a.score || a.entry.name.zh.localeCompare(b.entry.name.zh, 'zh-CN'));
      return scored.map((s) => s.entry);
    },

    isEntryApplicableToMedia(
      entry: LexiconEntry,
      primaryMedium: PrimaryMedium,
      auxiliaryMedia: ConcreteMedium[],
    ) {
      if (entry.applicableMedia === 'all') {
        if (primaryMedium !== 'unrestricted' && entry.recommendedMedia?.includes(primaryMedium)) {
          return { status: 'recommended' };
        }
        return { status: 'applicable' };
      }

      if (primaryMedium === 'unrestricted') {
        return { status: 'applicable' };
      }

      if (entry.applicableMedia.includes(primaryMedium)) {
        if (entry.recommendedMedia?.includes(primaryMedium)) {
          return { status: 'recommended' };
        }
        return { status: 'applicable' };
      }

      if (auxiliaryMedia.some((m) => entry.applicableMedia !== 'all' && entry.applicableMedia.includes(m))) {
        return { status: 'auxiliary_match' };
      }

      return { status: 'inapplicable' };
    },
  };
}

export const defaultLexicon = createLexiconRegistry(DEFAULT_LEXICON_DATASET);

export { BUILTIN_PRESETS } from './presets';
export type { PresetRecipe } from './presets';
export { LEGACY_ID_MAP, resolveLegacyEntryId };
