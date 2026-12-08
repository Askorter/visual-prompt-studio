import type {
  CompiledSection,
  CompileOptions,
  CompileResult,
  ConcreteMedium,
  LayerId,
  LexiconEntry,
  OutputLanguage,
  PromptConfig,
  ScopeNode,
  SelectedParameter,
} from '../../domain';
import {
  getScopeAncestors,
  getScopeById,
  LAYER_METADATA,
  MEDIUM_METADATA,
} from '../../domain';
import type { LexiconRegistry } from '../../lexicon';
import { getModelAdapter } from '../adapters';
import { validatePromptConfig } from '../rules';

interface ResolvedItem {
  param: SelectedParameter;
  entry: LexiconEntry;
  scope: ScopeNode;
  scopeOrder: number;
  layerOrder: number;
  categoryOrder: number;
  rawTerm: string;
  formattedTerm: string;
}

const LAYER_ORDER: Record<LayerId, number> = Object.fromEntries(
  LAYER_METADATA.map((l) => [l.id, l.order]),
) as Record<LayerId, number>;

function computeScopeOrderMap(scopes: ScopeNode[]): Map<string, number> {
  const orderMap = new Map<string, number>();
  let cursor = 0;

  const visit = (parentId: string | null) => {
    const children = scopes.filter((s) => s.parentId === parentId);
    for (const child of children) {
      if (!orderMap.has(child.id)) {
        orderMap.set(child.id, cursor++);
        visit(child.id);
      }
    }
  };

  visit(null);
  // Ensure any orphaned scope still gets deterministic order
  for (const s of scopes) {
    if (!orderMap.has(s.id)) {
      orderMap.set(s.id, cursor++);
    }
  }
  return orderMap;
}

function resolveEffectiveMediumForScope(
  config: PromptConfig,
  scopeId: string,
): ConcreteMedium | null {
  // Check exact scope auxiliary medium first, then ancestors, then global auxiliary, then primaryMedium
  const exactAux = config.auxiliaryMedia.find((a) => a.scopeId === scopeId);
  if (exactAux) return exactAux.medium;

  const ancestors = getScopeAncestors(config.scopes, scopeId);
  for (const anc of ancestors) {
    const ancAux = config.auxiliaryMedia.find((a) => a.scopeId === anc.id);
    if (ancAux) return ancAux.medium;
  }

  if (config.primaryMedium !== 'unrestricted') {
    return config.primaryMedium;
  }
  return null;
}

function getLocalizedTerm(
  entry: LexiconEntry,
  language: OutputLanguage,
  effectiveMedium: ConcreteMedium | null,
  customValue?: string,
): string {
  const variant = effectiveMedium ? entry.mediaVariants?.[effectiveMedium]?.prompt : undefined;
  const zhBase = (variant?.zh ?? entry.prompt.zh).trim();
  const enBase = (variant?.en ?? entry.prompt.en).trim();
  const val = customValue?.trim();
  const zh = val ? `${zhBase}（${val}）` : zhBase;
  const en = val ? `${enBase} (${val})` : enBase;

  switch (language) {
    case 'zh':
      return zh;
    case 'en':
    case 'zh_subject_en_terms':
      return en;
    case 'bilingual':
      return `${zh} (${en})`;
  }
}

function getScopePhrase(scope: ScopeNode, language: OutputLanguage): string {
  const zh = scope.compileLabel?.zh ?? scope.name.zh;
  const en = scope.compileLabel?.en ?? scope.name.en;
  switch (language) {
    case 'zh':
      return zh;
    case 'en':
    case 'zh_subject_en_terms':
      return en;
    case 'bilingual':
      return `${zh}/${en}`;
  }
}

interface GroupedKeywordResult {
  items: string[];
  hasMultiItemScopeGroup: boolean;
}

/**
 * Group non-global scoped keywords by scopeId while preserving deterministic
 * canonical order (first-seen position of each scope and sorted order within it).
 * Global items remain unprefixed in their original canonical slots.
 */
function groupScopedKeywords(
  items: ResolvedItem[],
  language: OutputLanguage,
): GroupedKeywordResult {
  type Slot =
    | { kind: 'global'; term: string }
    | { kind: 'scope'; scope: ScopeNode; terms: string[] };

  const slots: Slot[] = [];
  const scopeSlotMap = new Map<string, Extract<Slot, { kind: 'scope' }>>();

  for (const item of items) {
    if (item.scope.id === 'global') {
      slots.push({ kind: 'global', term: item.formattedTerm });
      continue;
    }

    let slot = scopeSlotMap.get(item.scope.id);
    if (!slot) {
      slot = { kind: 'scope', scope: item.scope, terms: [] };
      scopeSlotMap.set(item.scope.id, slot);
      slots.push(slot);
    }
    slot.terms.push(item.formattedTerm);
  }

  const innerSep = language === 'zh' ? '、' : ', ';
  let hasMultiItemScopeGroup = false;
  const formatted: string[] = [];

  for (const slot of slots) {
    if (slot.kind === 'global') {
      formatted.push(slot.term);
      continue;
    }
    const uniqueTerms = deduplicateStrings(slot.terms);
    if (uniqueTerms.length === 0) continue;
    if (uniqueTerms.length > 1) {
      hasMultiItemScopeGroup = true;
    }
    const scopeLabel = getScopePhrase(slot.scope, language);
    const joined = uniqueTerms.join(innerSep);
    formatted.push(language === 'zh' ? `${scopeLabel}：${joined}` : `${scopeLabel}: ${joined}`);
  }

  return {
    items: deduplicateStrings(formatted),
    hasMultiItemScopeGroup,
  };
}

function deduplicateStrings(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const raw of items) {
    const trimmed = raw.trim();
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      result.push(trimmed);
    }
  }
  return result;
}

function isSubjectTreeScope(scopes: ScopeNode[], scopeId: string): boolean {
  if (scopeId === 'subject') return true;
  const node = getScopeById(scopes, scopeId);
  if (!node) return false;
  if (['character', 'face', 'eyes', 'skin', 'hair', 'body', 'outfit', 'accessories', 'props'].includes(node.kind)) {
    return true;
  }
  const ancestors = getScopeAncestors(scopes, scopeId);
  return ancestors.some((a) => a.id === 'subject') || (node.kind === 'custom' && node.parentId === 'global');
}

function isEnvironmentScope(scopeId: string): boolean {
  return scopeId === 'environment' || scopeId === 'background';
}

function getMediumHeaderPhrase(config: PromptConfig, language: OutputLanguage): string | null {
  // v2.0 Spec 4.1: NEVER emit meaningless "Mixed media" or unrestricted filler text
  if (config.primaryMedium === 'unrestricted' || config.primaryMedium === 'mixed_media') {
    return null;
  }

  const primaryMeta = MEDIUM_METADATA.find((m) => m.id === config.primaryMedium);
  if (!primaryMeta?.promptPhrase) return null;

  const auxParts = config.auxiliaryMedia.map((aux) => {
    const m = MEDIUM_METADATA.find((x) => x.id === aux.medium);
    const scope = getScopeById(config.scopes, aux.scopeId);
    if (!m) return '';
    if (aux.scopeId === 'global' || !scope) {
      return language === 'zh'
        ? m.name.zh
        : language === 'bilingual'
          ? `${m.name.zh}/${m.name.en}`
          : m.name.en;
    }
    const sp = getScopePhrase(scope, language);
    return language === 'zh'
      ? `${sp}融合${m.name.zh}`
      : language === 'bilingual'
        ? `${sp}: ${m.name.zh}/${m.name.en}`
        : `${m.name.en} for ${sp}`;
  }).filter(Boolean);

  const base =
    language === 'zh'
      ? primaryMeta.promptPhrase.zh
      : language === 'bilingual'
        ? `${primaryMeta.promptPhrase.zh} (${primaryMeta.promptPhrase.en})`
        : primaryMeta.promptPhrase.en;

  if (auxParts.length === 0) return base;
  if (language === 'zh') {
    return `${base}（辅助媒介：${auxParts.join('、')}）`;
  }
  if (language === 'bilingual') {
    return `${base} [${auxParts.join('; ')}]`;
  }
  return `${base} with ${auxParts.join(', ')}`;
}

function buildContentFragments(config: PromptConfig): {
  subject: string;
  action: string;
  environment: string;
  additional: string;
  all: string[];
} {
  const subject = config.content.subject.trim();
  const action = config.content.action.trim();
  const environment = config.content.environment.trim();
  const additional = config.content.additional.trim();
  return {
    subject,
    action,
    environment,
    additional,
    all: [subject, action, environment, additional].filter(Boolean),
  };
}

/**
 * Pure deterministic prompt compiler.
 * Pipeline:
 * 1. Scope tree ordering
 * 2. Effective parameter resolution & deduplication
 * 3. Deterministic sorting (layer -> category -> scope -> entryId)
 * 4. Rule validation summary
 * 5. Language mapping & adapter formatting
 * 6. Deterministic rendering across 4 formats x 4 languages
 *
 * Strictly never mutates `config` or injects unrequested style/quality words.
 */
export function compilePrompt(
  config: PromptConfig,
  lexicon: LexiconRegistry,
  options: CompileOptions,
): CompileResult {
  const adapter = getModelAdapter(options.adapterId);
  const includeWeights = options.includeWeights ?? true;
  const scopeOrderMap = computeScopeOrderMap(config.scopes);
  const validation = validatePromptConfig(config, lexicon);
  const content = buildContentFragments(config);

  const positiveResolved: ResolvedItem[] = [];
  const negativeResolved: ResolvedItem[] = [];

  for (const param of config.parameters) {
    const entry = lexicon.getEntry(param.entryId);
    if (!entry) continue;
    const scope =
      getScopeById(config.scopes, param.scopeId) ??
      config.scopes[0] ?? {
        id: 'global',
        name: { zh: '全局画面', en: 'Global Scene' },
        parentId: null,
        kind: 'global' as const,
        builtIn: true,
      };

    const effectiveMedium = resolveEffectiveMediumForScope(config, scope.id);
    const rawTerm = getLocalizedTerm(entry, options.language, effectiveMedium, param.customValue);
    const formattedTerm =
      param.polarity === 'positive'
        ? adapter.formatIntensity(rawTerm, param.intensity, options.format, options.language, includeWeights)
        : rawTerm;

    const category = lexicon.getCategory(entry.categoryId);
    const resolved: ResolvedItem = {
      param,
      entry,
      scope,
      scopeOrder: scopeOrderMap.get(scope.id) ?? 999,
      layerOrder: LAYER_ORDER[entry.layer] ?? 99,
      categoryOrder: category?.order ?? 99,
      rawTerm,
      formattedTerm,
    };

    if (param.polarity === 'positive') {
      positiveResolved.push(resolved);
    } else {
      negativeResolved.push(resolved);
    }
  }

  // Deterministic canonical sorting
  const sortItems = (a: ResolvedItem, b: ResolvedItem) =>
    a.layerOrder - b.layerOrder ||
    a.scopeOrder - b.scopeOrder ||
    a.categoryOrder - b.categoryOrder ||
    a.entry.id.localeCompare(b.entry.id);

  positiveResolved.sort(sortItems);
  negativeResolved.sort(sortItems);

  // Deduplicate exact (scopeId + entryId)
  const dedupeResolved = (list: ResolvedItem[]) => {
    const seen = new Set<string>();
    return list.filter((item) => {
      const k = `${item.scope.id}::${item.entry.id}`;
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  };

  const positives = dedupeResolved(positiveResolved);
  const negatives = dedupeResolved(negativeResolved);

  // Combine negative parameters (grouped by scope) + negative free text
  const groupedNegatives = groupScopedKeywords(negatives, options.language);
  const negativePhrases = deduplicateStrings([
    ...groupedNegatives.items,
    ...config.content.negativeFreeText.map((t) => t.trim()).filter(Boolean),
  ]);

  // Medium header only if primaryMedium is concrete (non-mixed) AND no global explicit medium/shortcut was already chosen
  const EXPLICIT_MEDIUM_DIMS = new Set([
    'painting_material',
    'painting_shortcut',
    'render_shortcut',
    'render_target_goal',
    'photo_medium_type',
    'printmaking_process',
  ]);
  const hasGlobalExpressionMode = positives.some(
    (i) => i.scope.id === 'global' && EXPLICIT_MEDIUM_DIMS.has(i.entry.controlDimension),
  );
  const mediumHeader =
    !hasGlobalExpressionMode || config.auxiliaryMedia.length > 0
      ? getMediumHeaderPhrase(config, options.language)
      : null;

  // Build structured sections (used by both 'structured' and metadata summary)
  const globalItems: string[] = [];
  if (mediumHeader) globalItems.push(mediumHeader);
  for (const item of positives.filter(
    (i) => i.scope.id === 'global' && i.entry.layer === 'visual_expression',
  )) {
    globalItems.push(item.formattedTerm);
  }

  const groupedSubjectScoped = groupScopedKeywords(
    positives.filter((i) => isSubjectTreeScope(config.scopes, i.scope.id)),
    options.language,
  );
  const subjectScopedItems = groupedSubjectScoped.items;

  const groupedEnvScoped = groupScopedKeywords(
    positives.filter((i) => isEnvironmentScope(i.scope.id)),
    options.language,
  );
  const envBackgroundItems = deduplicateStrings([
    ...(content.environment ? [content.environment] : []),
    ...groupedEnvScoped.items,
  ]);

  const artDirectionItems = deduplicateStrings(
    positives
      .filter((i) => i.scope.id === 'global' && (i.entry.layer === 'art_direction' || i.entry.layer === 'form_structure'))
      .map((i) => i.formattedTerm),
  );

  const presentationItems = deduplicateStrings(
    positives
      .filter((i) => i.scope.id === 'global' && i.entry.layer === 'composition_presentation')
      .map((i) => i.formattedTerm),
  );

  const contentItems = deduplicateStrings([
    content.subject,
    content.action,
    ...positives
      .filter((i) => i.scope.id === 'global' && i.entry.layer === 'content')
      .map((i) => i.formattedTerm),
    content.additional,
  ]);

  const sections: CompiledSection[] = [
    { id: 'content', title: { zh: '内容主体', en: 'Subject & Content' }, items: contentItems },
    { id: 'global_medium', title: { zh: '全局与媒介表现', en: 'Global & Medium Expression' }, items: deduplicateStrings(globalItems) },
    { id: 'subject_scopes', title: { zh: '主体及局部作用域', en: 'Subject & Local Scopes' }, items: subjectScopedItems },
    { id: 'env_background', title: { zh: '环境与背景', en: 'Environment & Background' }, items: envBackgroundItems },
    { id: 'art_direction', title: { zh: '艺术方向与造型', en: 'Art Direction & Form' }, items: artDirectionItems },
    { id: 'presentation', title: { zh: '画面呈现与镜头', en: 'Presentation & Framing' }, items: presentationItems },
    { id: 'negative', title: { zh: '排除项', en: 'Negative / Exclude' }, items: negativePhrases },
  ].filter((sec) => sec.items.length > 0);

  let positiveText = '';
  let negativeText = '';
  let finalText = '';

  const sep = options.language === 'zh' ? '，' : ', ';

  if (options.format === 'keywords') {
    const groupedPositives = groupScopedKeywords(positives, options.language);
    const orderedPositiveKeywords = deduplicateStrings([
      ...content.all,
      ...(mediumHeader ? [mediumHeader] : []),
      ...groupedPositives.items,
    ]);
    const kwSep =
      options.language === 'zh'
        ? '，'
        : groupedPositives.hasMultiItemScopeGroup
          ? '; '
          : ', ';
    positiveText = orderedPositiveKeywords.join(kwSep);
    negativeText = adapter.formatNegativeBlock(negativePhrases, 'keywords', options.language);
    finalText = [positiveText, negativeText].filter(Boolean).join('\n');
  } else if (options.format === 'structured') {
    const posSections = sections.filter((s) => s.id !== 'negative');
    const negSection = sections.find((s) => s.id === 'negative');

    const formatHeader = (sec: CompiledSection) => {
      if (options.language === 'zh') return `[${sec.title.zh}]`;
      if (options.language === 'en') return `[${sec.title.en}]`;
      if (options.language === 'bilingual') return `[${sec.title.zh} / ${sec.title.en}]`;
      return sec.id === 'content' ? `[${sec.title.zh}]` : `[${sec.title.en}]`;
    };

    const getSectionSep = (sec: CompiledSection) => {
      if (options.language === 'zh') return '，';
      if (sec.id === 'subject_scopes' && groupedSubjectScoped.hasMultiItemScopeGroup) return '; ';
      if (sec.id === 'env_background' && groupedEnvScoped.hasMultiItemScopeGroup) return '; ';
      return ', ';
    };

    const posLines = posSections.map((sec) => `${formatHeader(sec)} ${sec.items.join(getSectionSep(sec))}`);
    positiveText = posLines.join('\n');
    negativeText = negSection
      ? `${formatHeader(negSection)} ${adapter.formatNegativeBlock(negSection.items, 'structured', options.language)}`
      : '';
    finalText = [positiveText, negativeText].filter(Boolean).join('\n');
  } else if (options.format === 'natural') {
    const sentences = assembleNaturalSentences({
      config,
      content,
      mediumHeader,
      positives,
      language: options.language,
    });
    positiveText = sentences.join(options.language === 'zh' || options.language === 'zh_subject_en_terms' ? '' : ' ');
    negativeText = adapter.formatNegativeBlock(negativePhrases, 'natural', options.language);
    finalText = [positiveText, negativeText]
      .filter(Boolean)
      .join(options.language === 'zh' || options.language === 'zh_subject_en_terms' ? '\n' : ' ');
  } else {
    // JSON mode: full restorable structured JSON with version & compiler metadata
    positiveText = sections
      .filter((s) => s.id !== 'negative')
      .flatMap((s) => s.items)
      .join(sep);
    negativeText = negativePhrases.join(sep);

    const payload = {
      schemaVersion: config.schemaVersion,
      lexiconVersion: config.lexiconVersion,
      adapterId: adapter.id,
      language: options.language,
      primaryMedium: config.primaryMedium,
      auxiliaryMedia: config.auxiliaryMedia,
      scopes: config.scopes,
      content: config.content,
      parameters: config.parameters,
      compiledSections: sections,
      validationSummary: validation.counts,
    };
    finalText = JSON.stringify(payload, null, 2);
  }

  return {
    text: finalText,
    positiveText,
    negativeText,
    format: options.format,
    language: options.language,
    sections,
    validationSummary: {
      errors: validation.counts.error,
      warnings: validation.counts.warning,
      infos: validation.counts.info,
    },
    metadata: {
      schemaVersion: config.schemaVersion,
      lexiconVersion: config.lexiconVersion,
      adapterId: adapter.id,
      primaryMedium: config.primaryMedium,
      parameterCount: positives.length,
      negativeCount: negativePhrases.length,
    },
  };
}

function assembleNaturalSentences(input: {
  config: PromptConfig;
  content: ReturnType<typeof buildContentFragments>;
  mediumHeader: string | null;
  positives: ResolvedItem[];
  language: OutputLanguage;
}): string[] {
  const { config, content, mediumHeader, positives, language } = input;
  const sentences: string[] = [];

  // Group scoped items deterministically
  const byScope = new Map<string, ResolvedItem[]>();
  for (const item of positives) {
    const list = byScope.get(item.scope.id) ?? [];
    list.push(item);
    byScope.set(item.scope.id, list);
  }

  const globalExpression = positives
    .filter((i) => i.scope.id === 'global' && i.entry.layer === 'visual_expression')
    .map((i) => i.formattedTerm);
  const globalArtForm = positives
    .filter(
      (i) =>
        i.scope.id === 'global' &&
        (i.entry.layer === 'art_direction' || i.entry.layer === 'form_structure'),
    )
    .map((i) => i.formattedTerm);
  const globalPresentation = positives
    .filter((i) => i.scope.id === 'global' && i.entry.layer === 'composition_presentation')
    .map((i) => i.formattedTerm);
  const globalContentTags = positives
    .filter((i) => i.scope.id === 'global' && i.entry.layer === 'content')
    .map((i) => i.formattedTerm);

  const localScopes = [...byScope.entries()].filter(
    ([scopeId]) => scopeId !== 'global' && !isEnvironmentScope(scopeId),
  );
  const envBgScopes = [...byScope.entries()].filter(([scopeId]) => isEnvironmentScope(scopeId));

  const mediumClauses = deduplicateStrings([
    ...(mediumHeader ? [mediumHeader] : []),
    ...globalExpression,
  ]);

  if (language === 'zh') {
    // 1. Medium + Subject + Action
    const leadParts: string[] = [];
    if (mediumClauses.length > 0) {
      leadParts.push(`一幅采用${mediumClauses.join('、')}的作品`);
    }
    if (content.subject) {
      leadParts.push(
        mediumClauses.length > 0 ? `描绘${content.subject}` : content.subject,
      );
    }
    if (content.action) {
      leadParts.push(content.action);
    }
    if (globalContentTags.length > 0) {
      leadParts.push(globalContentTags.join('、'));
    }
    if (leadParts.length > 0) {
      sentences.push(`${leadParts.join('，')}。`);
    }

    // 2. Local subject & part scopes
    if (localScopes.length > 0) {
      const clauses = localScopes.map(([scopeId, items]) => {
        const scope = getScopeById(config.scopes, scopeId);
        const label = scope ? getScopePhrase(scope, 'zh') : scopeId;
        return `${label}呈现${deduplicateStrings(items.map((i) => i.formattedTerm)).join('、')}`;
      });
      sentences.push(`局部细节方面，${clauses.join('；')}。`);
    }

    // 3. Environment & Background
    const envClauses: string[] = [];
    if (content.environment) {
      envClauses.push(`场景位于${content.environment}`);
    }
    for (const [scopeId, items] of envBgScopes) {
      const scope = getScopeById(config.scopes, scopeId);
      const label = scope ? getScopePhrase(scope, 'zh') : scopeId;
      envClauses.push(`${label}采用${deduplicateStrings(items.map((i) => i.formattedTerm)).join('、')}`);
    }
    if (envClauses.length > 0) {
      sentences.push(`${envClauses.join('，')}。`);
    }

    // 4. Art direction & form structure
    if (globalArtForm.length > 0) {
      sentences.push(`整体审美与造型遵循${deduplicateStrings(globalArtForm).join('、')}。`);
    }

    // 5. Presentation (lighting, color, framing)
    if (globalPresentation.length > 0) {
      sentences.push(`画面呈现采用${deduplicateStrings(globalPresentation).join('、')}。`);
    }

    // 6. Additional free text
    if (content.additional) {
      sentences.push(`${content.additional}。`);
    }
  } else if (language === 'en') {
    // 1. Medium + Subject + Action
    const leadParts: string[] = [];
    if (mediumClauses.length > 0 && content.subject) {
      leadParts.push(`A ${mediumClauses.join(', ')} depicting ${content.subject}`);
    } else if (mediumClauses.length > 0) {
      leadParts.push(`A ${mediumClauses.join(', ')}`);
    } else if (content.subject) {
      leadParts.push(content.subject);
    }
    if (content.action) {
      leadParts.push(content.action);
    }
    if (globalContentTags.length > 0) {
      leadParts.push(globalContentTags.join(', '));
    }
    if (leadParts.length > 0) {
      sentences.push(`${leadParts.join(', ')}.`);
    }

    // 2. Local subject & part scopes
    if (localScopes.length > 0) {
      const clauses = localScopes.map(([scopeId, items]) => {
        const scope = getScopeById(config.scopes, scopeId);
        const label = scope ? getScopePhrase(scope, 'en') : scopeId;
        return `the ${label} features ${deduplicateStrings(items.map((i) => i.formattedTerm)).join(', ')}`;
      });
      sentences.push(`In detail, ${clauses.join('; ')}.`);
    }

    // 3. Environment & Background
    const envClauses: string[] = [];
    if (content.environment) {
      envClauses.push(`Set in ${content.environment}`);
    }
    for (const [scopeId, items] of envBgScopes) {
      const scope = getScopeById(config.scopes, scopeId);
      const label = scope ? getScopePhrase(scope, 'en') : scopeId;
      envClauses.push(`the ${label} is rendered with ${deduplicateStrings(items.map((i) => i.formattedTerm)).join(', ')}`);
    }
    if (envClauses.length > 0) {
      sentences.push(`${envClauses.join(', ')}.`);
    }

    // 4. Art direction & form
    if (globalArtForm.length > 0) {
      sentences.push(`Guided by ${deduplicateStrings(globalArtForm).join(', ')}.`);
    }

    // 5. Presentation
    if (globalPresentation.length > 0) {
      sentences.push(`Presented with ${deduplicateStrings(globalPresentation).join(', ')}.`);
    }

    // 6. Additional free text
    if (content.additional) {
      sentences.push(`${content.additional}.`);
    }
  } else if (language === 'bilingual') {
    const leadParts: string[] = [];
    if (mediumClauses.length > 0) {
      leadParts.push(`媒介基调 / Medium: ${mediumClauses.join('; ')}`);
    }
    if (content.subject) {
      leadParts.push(`主体 / Subject: ${content.subject}`);
    }
    if (content.action) {
      leadParts.push(`动作 / Action: ${content.action}`);
    }
    if (leadParts.length > 0) {
      sentences.push(`${leadParts.join(' | ')}.`);
    }
    if (localScopes.length > 0) {
      const clauses = localScopes.map(([scopeId, items]) => {
        const scope = getScopeById(config.scopes, scopeId);
        const label = scope ? getScopePhrase(scope, 'bilingual') : scopeId;
        return `${label}: ${deduplicateStrings(items.map((i) => i.formattedTerm)).join('; ')}`;
      });
      sentences.push(`局部设定 / Scoped details: ${clauses.join(' | ')}.`);
    }
    const envParts: string[] = [];
    if (content.environment) envParts.push(content.environment);
    for (const [scopeId, items] of envBgScopes) {
      const scope = getScopeById(config.scopes, scopeId);
      const label = scope ? getScopePhrase(scope, 'bilingual') : scopeId;
      envParts.push(`${label}: ${deduplicateStrings(items.map((i) => i.formattedTerm)).join('; ')}`);
    }
    if (envParts.length > 0) {
      sentences.push(`环境与背景 / Environment & Background: ${envParts.join(' | ')}.`);
    }
    if (globalArtForm.length > 0) {
      sentences.push(`艺术方向与造型 / Art & Form: ${deduplicateStrings(globalArtForm).join('; ')}.`);
    }
    if (globalPresentation.length > 0) {
      sentences.push(`画面呈现 / Presentation: ${deduplicateStrings(globalPresentation).join('; ')}.`);
    }
    if (content.additional) {
      sentences.push(`补充 / Additional: ${content.additional}.`);
    }
  } else {
    // zh_subject_en_terms: Chinese subject/content prose + English professional visual terms
    const leadParts: string[] = [];
    if (content.subject) leadParts.push(content.subject);
    if (content.action) leadParts.push(content.action);
    if (content.environment) leadParts.push(`位于${content.environment}`);
    if (leadParts.length > 0) {
      sentences.push(`${leadParts.join('，')}。`);
    }
    if (mediumClauses.length > 0) {
      sentences.push(`媒介表现：${mediumClauses.join(', ')}。`);
    }
    if (localScopes.length > 0) {
      const clauses = localScopes.map(([scopeId, items]) => {
        const scope = getScopeById(config.scopes, scopeId);
        const label = scope ? scope.name.zh : scopeId;
        return `${label}(${deduplicateStrings(items.map((i) => i.formattedTerm)).join(', ')})`;
      });
      sentences.push(`局部参数：${clauses.join('；')}。`);
    }
    if (envBgScopes.length > 0) {
      const clauses = envBgScopes.map(([scopeId, items]) => {
        const scope = getScopeById(config.scopes, scopeId);
        const label = scope ? scope.name.zh : scopeId;
        return `${label}(${deduplicateStrings(items.map((i) => i.formattedTerm)).join(', ')})`;
      });
      sentences.push(`环境与背景表现：${clauses.join('；')}。`);
    }
    if (globalArtForm.length > 0) {
      sentences.push(`艺术与造型：${deduplicateStrings(globalArtForm).join(', ')}。`);
    }
    if (globalPresentation.length > 0) {
      sentences.push(`画面呈现：${deduplicateStrings(globalPresentation).join(', ')}。`);
    }
    if (content.additional) {
      sentences.push(`${content.additional}。`);
    }
  }

  return sentences;
}
