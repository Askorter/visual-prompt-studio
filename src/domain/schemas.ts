import { z } from 'zod';
import { LEXICON_VERSION, SCHEMA_VERSION } from './types';

export const layerIdSchema = z.enum([
  'content',
  'art_direction',
  'form_structure',
  'visual_expression',
  'composition_presentation',
]);

export const concreteMediumSchema = z.enum([
  'painting_2d',
  'graphic_art',
  'printmaking',
  'cg_3d',
  'physical_sculpture',
  'photography',
  'mixed_media',
]);

export const primaryMediumSchema = z.enum([
  'unrestricted',
  'painting_2d',
  'graphic_art',
  'printmaking',
  'cg_3d',
  'physical_sculpture',
  'photography',
  'mixed_media',
]);

export const dimensionTypeSchema = z.enum(['S', 'M', 'O', 'H', 'N', 'T', 'R', 'C']);
export const conceptGranularitySchema = z.enum(['atomic', 'high_level', 'composite']);

export const builtinScopeIdSchema = z.enum([
  'global',
  'subject',
  'character',
  'face',
  'eyes',
  'skin',
  'hair',
  'body',
  'outfit',
  'accessories',
  'props',
  'background',
  'environment',
]);

export const scopeKindSchema = z.union([builtinScopeIdSchema, z.literal('custom')]);
export const intensityLevelSchema = z.enum(['subtle', 'normal', 'strong']);
export const polaritySchema = z.enum(['positive', 'negative']);
export const constraintModeSchema = z.enum(['guided', 'strict', 'free']);
export const inputTypeSchema = z.enum(['single', 'multi', 'intensity', 'numeric', 'free_text']);
export const reviewStatusSchema = z.enum(['verified', 'draft', 'pending_review']);
export const disclosureTierSchema = z.enum(['quick', 'pro']);

export const localizedTextSchema = z.object({
  zh: z.string().min(1),
  en: z.string().min(1),
});

export const scopeNodeSchema = z.object({
  id: z.string().min(1),
  name: localizedTextSchema,
  parentId: z.string().min(1).nullable(),
  kind: scopeKindSchema,
  builtIn: z.boolean(),
  compileLabel: localizedTextSchema.optional(),
});

export const controlDimensionMetaSchema = z.object({
  id: z.string().min(1),
  name: localizedTextSchema,
  layer: layerIdSchema,
  categoryId: z.string().min(1),
  type: dimensionTypeSchema,
  secondaryTypes: z.array(dimensionTypeSchema).optional(),
  exclusiveInScope: z.boolean(),
  conflictSeverity: z.enum(['error', 'warning']).optional(),
  applicableMedia: z.union([z.literal('all'), z.array(concreteMediumSchema).min(1)]),
  applicableScopes: z.union([z.literal('all'), z.array(builtinScopeIdSchema).min(1)]),
  defaultScope: builtinScopeIdSchema,
  isProductionProcess: z.boolean().optional(),
  description: z.string().optional(),
});

export const lexiconCategorySchema = z.object({
  id: z.string().min(1),
  layer: layerIdSchema,
  sectionCode: z.string().min(1),
  name: localizedTextSchema,
  description: z.string().min(1),
  order: z.number().int().nonnegative(),
  applicableMedia: z.union([z.literal('all'), z.array(concreteMediumSchema).min(1)]),
  applicableScopes: z.union([z.literal('all'), z.array(builtinScopeIdSchema).min(1)]).optional(),
  isCompositeCategory: z.boolean().optional(),
  exclusiveDimensions: z.array(z.string().min(1)).optional(),
});

export const lexiconRelationsSchema = z.object({
  requires: z.array(z.string().min(1)).optional(),
  conflictsWith: z.array(z.string().min(1)).optional(),
  overlapsWith: z.array(z.string().min(1)).optional(),
  related: z.array(z.string().min(1)).optional(),
});

export const mediaVariantSchema = z.object({
  prompt: localizedTextSchema.optional(),
  note: z.string().optional(),
});

export const lexiconReferenceSchema = z.object({
  title: z.string().min(1),
  url: z.string().url().optional(),
  note: z.string().optional(),
});

export const lexiconEntrySchema = z.object({
  id: z
    .string()
    .min(2)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Entry ID must be a lowercase kebab-case slug'),
  version: z.string().min(1),
  name: localizedTextSchema,
  layer: layerIdSchema,
  categoryId: z.string().min(1),
  secondaryCategoryIds: z.array(z.string().min(1)).optional(),
  controlDimension: z.string().min(1),
  dimensionType: dimensionTypeSchema,
  granularity: conceptGranularitySchema,
  parentEntryId: z.string().min(1).optional(),
  hierarchyGroup: localizedTextSchema.optional(),
  orderIndex: z.number().int().nonnegative().optional(),
  composedOf: z.array(z.string().min(1)).optional(),
  typicalAssociations: z.array(z.string().min(1)).optional(),
  occupiesDimensions: z.array(z.string().min(1)).optional(),
  isProductionProcess: z.boolean().optional(),
  exclusiveInScope: z.boolean().optional(),
  conflictSeverity: z.enum(['error', 'warning']).optional(),
  summary: z.object({
    concept: z.string().min(1),
    visualEffect: z.string().min(1),
  }),
  prompt: localizedTextSchema,
  aliases: z.array(z.string()),
  searchTags: z.array(z.string()),
  applicableMedia: z.union([z.literal('all'), z.array(concreteMediumSchema).min(1)]),
  recommendedMedia: z.array(concreteMediumSchema).optional(),
  applicableScopes: z.union([z.literal('all'), z.array(builtinScopeIdSchema).min(1)]),
  defaultScope: builtinScopeIdSchema,
  inputType: inputTypeSchema,
  tier: disclosureTierSchema.optional(),
  relations: lexiconRelationsSchema.optional(),
  mediaVariants: z.record(concreteMediumSchema, mediaVariantSchema).optional(),
  compileTemplate: z
    .object({
      zh: z.string().optional(),
      en: z.string().optional(),
    })
    .optional(),
  ambiguityNote: z.string().optional(),
  references: z.array(lexiconReferenceSchema).optional(),
  reviewStatus: reviewStatusSchema,
});

export const lexiconDatasetSchema = z.object({
  version: z.string().min(1),
  categories: z.array(lexiconCategorySchema).min(1),
  dimensions: z.array(controlDimensionMetaSchema).min(1),
  entries: z.array(lexiconEntrySchema).min(1),
});

export const auxiliaryMediumBindingSchema = z.object({
  medium: concreteMediumSchema,
  scopeId: z.string().min(1),
});

export const contentSlotsSchema = z.object({
  subject: z.string(),
  action: z.string(),
  environment: z.string(),
  additional: z.string(),
  negativeFreeText: z.array(z.string()),
});

export const parameterSourceSchema = z.enum(['user', 'preset', 'derived']);

export const selectedParameterSchema = z.object({
  uid: z.string().min(1),
  entryId: z.string().min(1),
  scopeId: z.string().min(1),
  intensity: intensityLevelSchema,
  polarity: polaritySchema,
  locked: z.boolean(),
  source: parameterSourceSchema.optional(),
  sourcePresetId: z.string().optional(),
  sourceLabel: z.string().optional(),
  customValue: z.string().optional(),
  note: z.string().optional(),
  addedAt: z.number(),
});

export const lockedParamsSchema = z.object({
  parameterUids: z.array(z.string()),
  lockMedia: z.boolean().optional(),
  lockContent: z.boolean().optional(),
});

export const experimentAxisSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  scopeId: z.string().min(1),
  candidateEntryIds: z.array(z.string().min(1)),
});

export const experimentMetaSchema = z.object({
  experimentId: z.string().optional(),
  name: z.string().optional(),
  axes: z.array(experimentAxisSchema).optional(),
  notes: z.string().optional(),
});

export const promptConfigSchema = z.object({
  id: z.string().min(1),
  name: z.string(),
  schemaVersion: z.string().default(SCHEMA_VERSION),
  lexiconVersion: z.string().default(LEXICON_VERSION),
  primaryMedium: primaryMediumSchema,
  auxiliaryMedia: z.array(auxiliaryMediumBindingSchema),
  scopes: z.array(scopeNodeSchema).min(1),
  content: contentSlotsSchema,
  parameters: z.array(selectedParameterSchema),
  constraintMode: constraintModeSchema,
  lockedParams: lockedParamsSchema.optional(),
  experimentMeta: experimentMetaSchema.optional(),
  updatedAt: z.number(),
});

export const serializedConfigEnvelopeSchema = z.object({
  kind: z.literal('visual-prompt-studio-config'),
  schemaVersion: z.string().min(1),
  lexiconVersion: z.string().min(1),
  exportedAt: z.string().min(1),
  config: promptConfigSchema,
});
