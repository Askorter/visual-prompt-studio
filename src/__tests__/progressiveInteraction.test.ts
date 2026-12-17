import 'fake-indexeddb/auto';
import { describe, expect, it } from 'vitest';
import { defaultLexicon } from '../lexicon';
import {
  BUILTIN_MODULAR_PRESETS,
  BUILTIN_WORKSPACES,
  computePresetDiff,
  runQuickSearch,
  scoreEntry,
  WORKBENCH_MODULES,
} from '../interaction';
import { compilePrompt, parseRawPrompt, validatePromptConfig } from '../engine';
import { createStudioStorage, DEFAULT_INTERACTION_PREFS } from '../storage';
import { createStudioStore } from '../store';

describe('Progressive Interaction Architecture (Requirements 1–9)', () => {
  it('Req #1: validates 100% referential integrity between interaction view configs and v2.0 lexicon', () => {
    // 8 core Quick Workbench modules
    expect(WORKBENCH_MODULES).toHaveLength(8);
    for (const mod of WORKBENCH_MODULES) {
      expect(defaultLexicon.getCategory(mod.refineCategoryId)).toBeDefined();
      for (const dimId of mod.expandableDimensionIds) {
        expect(defaultLexicon.getDimension(dimId)).toBeDefined();
      }
      for (const entryId of mod.curatedEntryIds) {
        expect(defaultLexicon.getEntry(entryId)).toBeDefined();
      }
    }

    // 7 built-in creation workspaces
    expect(BUILTIN_WORKSPACES).toHaveLength(7);
    for (const ws of BUILTIN_WORKSPACES) {
      for (const dimId of ws.boostedDimensionIds) {
        expect(defaultLexicon.getDimension(dimId)).toBeDefined();
      }
      for (const catId of ws.boostedCategoryIds) {
        expect(defaultLexicon.getCategory(catId)).toBeDefined();
      }
      for (const entryId of ws.boostedEntryIds) {
        expect(defaultLexicon.getEntry(entryId)).toBeDefined();
      }
    }

    // All built-in modular presets reference valid entries
    const domains = new Set(BUILTIN_MODULAR_PRESETS.map((p) => p.domain));
    expect(domains.has('full')).toBe(true);
    expect(domains.has('art_direction')).toBe(true);
    expect(domains.has('form')).toBe(true);
    expect(domains.has('garment')).toBe(true);
    expect(domains.has('material')).toBe(true);
    expect(domains.has('rendering')).toBe(true);
    expect(domains.has('lighting')).toBe(true);
    expect(domains.has('color')).toBe(true);
    expect(domains.has('composition')).toBe(true);

    for (const preset of BUILTIN_MODULAR_PRESETS) {
      for (const p of preset.parameters) {
        expect(defaultLexicon.getEntry(p.entryId)).toBeDefined();
      }
    }
  });

  it('Req #2, #3 & #4: defaults to Quick Workbench, switches workspaces non-destructively, and supports custom workspaces', async () => {
    const dbName = `vps-ws-test-${Date.now()}`;
    const storage = createStudioStorage(dbName);
    const store = createStudioStore(defaultLexicon, storage);

    expect(store.getState().viewTier).toBe('quick');
    expect(store.getState().getActiveWorkspace().id).toBe('general');

    // Add user parameters
    store.getState().toggleEntry('art-impressionism');
    store.getState().addEntryAtScope('comp-glazed-ceramic', 'skin', 'positive');
    const configRefBefore = store.getState().config;
    const pastLenBefore = store.getState().past.length;

    // Switch through multiple workspaces -> MUST NEVER mutate config or delete any parameter
    store.getState().setActiveWorkspace('photography');
    store.getState().setActiveWorkspace('fashion_design');
    store.getState().setActiveWorkspace('cg_3d_art');
    expect(store.getState().config).toBe(configRefBefore);
    expect(store.getState().config.parameters).toHaveLength(2);
    expect(store.getState().past.length).toBe(pastLenBefore);

    // Switch between Quick Workbench and Pro Research Mode -> shares exact same state
    store.getState().setViewTier('pro');
    expect(store.getState().config).toBe(configRefBefore);
    store.getState().setViewTier('quick');
    expect(store.getState().config).toBe(configRefBefore);

    // Custom workspace creation + IndexedDB persistence
    const customWs = store.getState().addCustomWorkspace({
      nameZh: '国风概念设定',
      moduleOrder: ['subject_content', 'art_style', 'content_design', 'lighting_color', 'composition_camera', 'material_texture', 'form_expression', 'expression_medium'],
      defaultExpandedModules: ['subject_content', 'art_style', 'content_design'],
    });
    expect(store.getState().getActiveWorkspace().id).toBe(customWs.id);

    await storage.saveInteractionPrefs(store.getState().prefs);
    const store2 = createStudioStore(defaultLexicon, createStudioStorage(dbName));
    await store2.getState().hydrateFromStorage();
    expect(store2.getState().getActiveWorkspace().name.zh).toBe('国风概念设定');
  });

  it('Req #5: supports modular preset stacking, local scope override, locked-param protection, diff preview, undo & user-saved presets', () => {
    const store = createStudioStore(defaultLexicon, createStudioStorage(`vps-mp-${Date.now()}`));

    // 1. User manually selects & LOCKS gloss-ultra-matte on 'outfit'
    store.getState().addEntryAtScope('gloss-ultra-matte', 'outfit', 'positive');
    const lockedUid = store.getState().config.parameters[0]!.uid;
    store.getState().toggleParameterLock(lockedUid);

    // 2. Preview applying 'mp-mat-natural-linen' (which contains mat-linen, weave-plain, gloss-matte) onto 'outfit'
    const linenPreset = store
      .getState()
      .getAllModularPresets()
      .find((p) => p.id === 'mp-mat-natural-linen')!;
    const diff = computePresetDiff(
      store.getState().config,
      linenPreset,
      { mode: 'replace_module', targetScopeOverride: 'outfit' },
      defaultLexicon,
    );

    // gloss-ultra-matte is locked -> gloss-matte MUST be skippedLocked, while mat-linen & weave-plain are added!
    expect(diff.skippedLocked).toHaveLength(1);
    expect(diff.skippedLocked[0]?.lockedParam.entryId).toBe('gloss-ultra-matte');
    expect(diff.added.map((a) => a.entryId)).toEqual(['mat-linen', 'weave-plain']);

    // 3. Apply it and verify locked param survived untouched & new params carry 'preset' provenance
    expect(
      store.getState().applyModularPreset(linenPreset.id, {
        mode: 'replace_module',
        targetScopeOverride: 'outfit',
      }),
    ).toBe(true);
    const paramsAfterLinen = store.getState().config.parameters;
    expect(paramsAfterLinen.some((p) => p.entryId === 'gloss-ultra-matte' && p.locked)).toBe(true);
    expect(paramsAfterLinen.some((p) => p.entryId === 'gloss-matte')).toBe(false);
    expect(paramsAfterLinen.find((p) => p.entryId === 'mat-linen')?.source).toBe('preset');

    // 4. Stack a second modular preset locally onto 'props' (brushed metal)
    expect(
      store.getState().applyModularPreset('mp-mat-brushed-industrial', {
        mode: 'overlay',
        targetScopeOverride: 'props',
      }),
    ).toBe(true);
    expect(
      store.getState().config.parameters.some((p) => p.entryId === 'comp-brushed-metal' && p.scopeId === 'props'),
    ).toBe(true);

    // 5. Undo reverts the second modular preset cleanly in 1 step
    store.getState().undo();
    expect(
      store.getState().config.parameters.some((p) => p.entryId === 'comp-brushed-metal'),
    ).toBe(false);

    // 6. Save current selection as a user custom modular preset
    const saved = store.getState().saveCurrentAsModularPreset({
      title: '我的亚麻材质包',
      domain: 'material',
    });
    expect(saved).not.toBeNull();
    expect(store.getState().getAllModularPresets().some((p) => p.id === saved?.id)).toBe(true);
  });

  it('Req #6: dynamic priority shifts display ranking by workspace & favorites without ever altering compiled prompt', () => {
    const store = createStudioStore(defaultLexicon, createStudioStorage(`vps-prio-${Date.now()}`));
    store.getState().updateContentSlot('subject', '一位站在雨夜街头的摄影师');
    store.getState().addEntryAtScope('photo-film', 'global', 'positive');
    store.getState().addEntryAtScope('flen-85mm', 'global', 'positive');

    const compileGeneral = compilePrompt(store.getState().config, defaultLexicon, {
      format: 'natural',
      language: 'en',
    });

    const photoWs = BUILTIN_WORKSPACES.find((w) => w.id === 'photography')!;
    const fashionWs = BUILTIN_WORKSPACES.find((w) => w.id === 'fashion_design')!;
    const flenEntry = defaultLexicon.getEntry('flen-85mm')!;

    const scoreInPhoto = scoreEntry(flenEntry, {
      workspace: photoWs,
      primaryMedium: 'photography',
      auxiliaryMedia: [],
      config: store.getState().config,
      prefs: DEFAULT_INTERACTION_PREFS,
    });
    const scoreInFashion = scoreEntry(flenEntry, {
      workspace: fashionWs,
      primaryMedium: 'painting_2d',
      auxiliaryMedia: [],
      config: store.getState().config,
      prefs: DEFAULT_INTERACTION_PREFS,
    });

    expect(scoreInPhoto.score).toBeGreaterThan(scoreInFashion.score);
    expect(scoreInPhoto.priority).toBe('core');

    // Switch workspace & favorite an entry -> compiled output remains byte-for-byte identical
    store.getState().setActiveWorkspace('photography');
    store.getState().toggleFavoriteEntry('flen-85mm');
    const compilePhoto = compilePrompt(store.getState().config, defaultLexicon, {
      format: 'natural',
      language: 'en',
    });
    expect(compilePhoto.text).toBe(compileGeneral.text);
  });

  it('Req #7 & #8: global search accesses deep atomic entries directly, surfaces advisory related suggestions, tracks provenance & locates hidden params', () => {
    const store = createStudioStore(defaultLexicon, createStudioStorage(`vps-search-${Date.now()}`));

    // User stays in Quick Workbench
    expect(store.getState().viewTier).toBe('quick');

    // Direct search for a deep atomic Layer 4 surface optical term ('各向异性' / 'anisotropic')
    const searchRes = runQuickSearch({
      query: 'anisotropic',
      lexicon: defaultLexicon,
      allPresets: store.getState().getAllModularPresets(),
      config: store.getState().config,
      workspace: store.getState().getActiveWorkspace(),
      prefs: store.getState().prefs,
    });
    expect(searchRes.matchingEntries.some((m) => m.entry.id === 'phen-anisotropic')).toBe(true);

    // Add it directly + verify usage & recent tracking + 'user' provenance
    store.getState().addEntryAtScope('phen-anisotropic', 'accessories', 'positive');
    expect(store.getState().prefs.recentEntryIds[0]).toBe('phen-anisotropic');
    expect(store.getState().prefs.usageCounts['phen-anisotropic']).toBe(1);
    expect(store.getState().config.parameters[0]?.source).toBe('user');

    // Add composite & unpack -> verify 'derived' provenance + advisory related suggestions never auto-add
    store.getState().addEntryAtScope('comp-glazed-ceramic', 'skin', 'positive');
    const beforeCount = store.getState().config.parameters.length;
    const discovery = runQuickSearch({
      query: '',
      lexicon: defaultLexicon,
      allPresets: store.getState().getAllModularPresets(),
      config: store.getState().config,
      workspace: store.getState().getActiveWorkspace(),
      prefs: store.getState().prefs,
    });
    expect(discovery.relatedSuggestions.length).toBeGreaterThan(0);
    // Advisory suggestions MUST NOT mutate config
    expect(store.getState().config.parameters.length).toBe(beforeCount);

    const compParam = store.getState().config.parameters.find((p) => p.entryId === 'comp-glazed-ceramic')!;
    store.getState().unpackComposite(compParam.uid);
    const derivedParam = store.getState().config.parameters.find((p) => p.entryId === 'mat-earthenware')!;
    expect(derivedParam.source).toBe('derived');
    expect(derivedParam.sourceLabel).toContain('釉面陶瓷');

    // Locate a parameter from Quick Workbench -> jumps straight into Pro category with highlight & return context
    const targetParam = store.getState().config.parameters.find((p) => p.entryId === 'phen-anisotropic')!;
    store.getState().locateParameter(targetParam.uid);
    expect(store.getState().viewTier).toBe('pro');
    expect(store.getState().activeCategoryId).toBe('l4-surface-visual');
    expect(store.getState().locatedEntryId).toBe('phen-anisotropic');
    expect(store.getState().quickReturnContext).not.toBeNull();

    // Return button brings user straight back to Quick Workbench cleanly
    store.getState().returnToQuickWorkbench();
    expect(store.getState().viewTier).toBe('quick');
    expect(store.getState().quickReturnContext).toBeNull();
    expect(store.getState().locatedEntryId).toBeNull();
  });

  it('Prompt Reverse-Parser: parses user mixed-language prompt cleanly into subject + matched lexicon entries with deduplication, scopes, weights & negatives', () => {
    const store = createStudioStore(defaultLexicon, createStudioStorage(`vps-parse-${Date.now()}`));

    // 1. User's exact real-world prompt
    const sample =
      '一位身着泳装的成年女性角色, Photorealism, Hard surface modeling, Physically based materials, Physically based rendering, Cinematic lighting, Naturalistic colors';
    const parsed = parseRawPrompt(sample, defaultLexicon, store.getState().config.scopes);

    expect(parsed.subjectText).toBe('一位身着泳装的成年女性角色');
    expect(parsed.additionalTexts).toEqual([]);

    const matchedIds = parsed.matchedParams.map((m) => m.entry.id);
    expect(matchedIds).toContain('art-photorealism');
    expect(matchedIds).toContain('mod-hard-surface');
    expect(matchedIds).toContain('fw-pbr');
    expect(matchedIds).toContain('scheme-cinematic');
    expect(matchedIds).toContain('cacc-naturalistic');

    // Physically based materials & Physically based rendering merge cleanly into single fw-pbr entry
    const pbrMatch = parsed.matchedParams.find((m) => m.entry.id === 'fw-pbr')!;
    expect(pbrMatch.mergedRawSegments).toHaveLength(1);

    // Optional subject hints extracted without mutating subject
    expect(parsed.subjectHints.some((h) => h.entry.id === 'garm-one-piece-swimsuit')).toBe(true);
    expect(parsed.subjectHints.some((h) => h.entry.id === 'gender-feminine')).toBe(true);

    // 2. Scoped, weighted & negative prompt parsing
    const complex =
      '角色皮肤：釉面陶瓷, (Cinematic lighting:1.25)\nNegative: Cyberpunk, 杂乱水印';
    const parsedComplex = parseRawPrompt(complex, defaultLexicon, store.getState().config.scopes);
    const ceramic = parsedComplex.matchedParams.find((m) => m.entry.id === 'comp-glazed-ceramic');
    expect(ceramic?.scopeId).toBe('skin');
    const cine = parsedComplex.matchedParams.find((m) => m.entry.id === 'scheme-cinematic');
    expect(cine?.intensity).toBe('strong');
    const negCyber = parsedComplex.matchedParams.find((m) => m.entry.id === 'world-cyberpunk');
    expect(negCyber?.polarity).toBe('negative');
    expect(parsedComplex.negativeFreeTexts).toEqual(['杂乱水印']);

    // 2b. Grouped scoped keywords round-trip (both zh and en preserve scope across every grouped item)
    const groupedZh =
      '一位年轻少女，角色面部：杏仁眼、心形脸，角色头发：卷发、(棕色:1.25)，配饰：领带、红色\n排除项: 角色面部：方形脸、圆形脸；水印';
    const parsedGroupedZh = parseRawPrompt(groupedZh, defaultLexicon, store.getState().config.scopes);
    expect(parsedGroupedZh.subjectText).toBe('一位年轻少女');
    expect(parsedGroupedZh.matchedParams.find((m) => m.entry.id === 'face-heart')?.scopeId).toBe('face');
    expect(parsedGroupedZh.matchedParams.find((m) => m.entry.id === 'color-brown')?.scopeId).toBe('hair');
    expect(parsedGroupedZh.matchedParams.find((m) => m.entry.id === 'color-brown')?.intensity).toBe('strong');
    expect(parsedGroupedZh.matchedParams.find((m) => m.entry.id === 'color-red')?.scopeId).toBe('accessories');
    expect(
      parsedGroupedZh.matchedParams.find((m) => m.entry.id === 'face-round' && m.polarity === 'negative')?.scopeId,
    ).toBe('face');
    expect(parsedGroupedZh.negativeFreeTexts).toEqual(['水印']);

    const groupedEn =
      'A young girl; Character Hair: Curly hair, (Brown:1.25); Accessories: Tie, Red; Cinematic lighting';
    const parsedGroupedEn = parseRawPrompt(groupedEn, defaultLexicon, store.getState().config.scopes);
    expect(parsedGroupedEn.matchedParams.find((m) => m.entry.id === 'color-brown')?.scopeId).toBe('hair');
    expect(parsedGroupedEn.matchedParams.find((m) => m.entry.id === 'color-red')?.scopeId).toBe('accessories');
    expect(parsedGroupedEn.matchedParams.find((m) => m.entry.id === 'scheme-cinematic')?.scopeId).toBe('global');

    // 3. Import into store + single-step undo
    store.getState().applyParsedPromptImport({
      mode: 'replace',
      subjectText: parsed.subjectText,
      items: parsed.matchedParams.map((m) => ({
        entryId: m.entry.id,
        scopeId: m.scopeId,
        intensity: m.intensity,
        polarity: m.polarity,
      })),
    });
    expect(store.getState().config.content.subject).toBe('一位身着泳装的成年女性角色');
    expect(store.getState().config.parameters).toHaveLength(5);

    store.getState().undo();
    expect(store.getState().config.parameters).toHaveLength(0);
  });

  it('Inspiration Randomizer: preserves locked params & free-text content, avoids hard conflicts, supports single-module rolling & undo', () => {
    const store = createStudioStore(defaultLexicon, createStudioStorage(`vps-rand-${Date.now()}`));

    // User writes subject & locks glazed-ceramic on 'skin'
    store.getState().updateContentSlot('subject', '一座静谧的东方茶室');
    store.getState().addEntryAtScope('comp-glazed-ceramic', 'skin', 'positive');
    const lockedUid = store.getState().config.parameters[0]!.uid;
    store.getState().toggleParameterLock(lockedUid);

    // Deterministic pseudo-RNG for repeatable testing
    let seed = 42;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    // Roll across all 3 divergence levels
    for (const divergence of ['coherent', 'balanced', 'wild'] as const) {
      store.getState().randomizeInspiration({ divergence, rng });
      const cfg = store.getState().config;

      // Free-text subject and locked parameter MUST survive untouched
      expect(cfg.content.subject).toBe('一座静谧的东方茶室');
      expect(cfg.parameters.some((p) => p.entryId === 'comp-glazed-ceramic' && p.scopeId === 'skin' && p.locked)).toBe(true);
      expect(cfg.parameters.length).toBeGreaterThanOrEqual(4);

      // Generated combination has ZERO hard blocking errors
      const report = validatePromptConfig(cfg, defaultLexicon);
      expect(report.counts.error).toBe(0);

      // Randomized items carry transparent 'derived' provenance
      const derived = cfg.parameters.filter((p) => !p.locked);
      expect(derived.every((p) => p.source === 'derived')).toBe(true);
    }

    // Single-module rolling replaces only that module's unlocked item
    const countBeforeModRoll = store.getState().config.parameters.length;
    store.getState().randomizeModule('art_style');
    expect(store.getState().config.parameters.some((p) => p.entryId === 'comp-glazed-ceramic' && p.locked)).toBe(true);

    // Undo cleanly reverts single-module roll
    store.getState().undo();
    expect(store.getState().config.parameters.length).toBe(countBeforeModRoll);
  });

  it('Inspiration Randomizer: avoids composite entries with overlapping occupiesDimensions in the same scope', () => {
    const store = createStudioStore(defaultLexicon, createStudioStorage(`vps-rand-comp-${Date.now()}`));

    // Lock comp-brushed-metal on 'subject' (material_texture wild budget is 2, so 1 pick remains)
    store.getState().addEntryAtScope('comp-brushed-metal', 'subject', 'positive');
    store.getState().toggleParameterLock(store.getState().config.parameters[0]!.uid);

    const lockedMetal = defaultLexicon.getEntry('comp-brushed-metal')!;
    const metalOcc = new Set(lockedMetal.occupiesDimensions ?? []);

    let seed = 101;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    // Repeated wild randomizations on material_texture (remaining budget = 1)
    let generatedSubjectPicks = 0;
    for (let i = 0; i < 40; i++) {
      store.getState().randomizeInspiration({
        divergence: 'wild',
        slots: ['material_texture'],
        rng,
      });

      const unlocked = store.getState().config.parameters.filter((p) => !p.locked);
      expect(unlocked).toHaveLength(1);
      for (const p of unlocked) {
        const entry = defaultLexicon.getEntry(p.entryId)!;
        const occ = entry.occupiesDimensions ?? [];
        if (p.scopeId === 'subject') {
          generatedSubjectPicks++;
          expect(occ.some((dimId) => metalOcc.has(dimId))).toBe(false);
        }
      }
    }
    expect(generatedSubjectPicks).toBeGreaterThan(0);

    // Repeated single-module rolls on material_texture should never add overlapping material composites on 'subject'
    for (let i = 0; i < 20; i++) {
      store.getState().randomizeModule('material_texture', 'subject');
      const subjectUnlocked = store
        .getState()
        .config.parameters.filter((p) => !p.locked && p.scopeId === 'subject');
      for (const p of subjectUnlocked) {
        const entry = defaultLexicon.getEntry(p.entryId)!;
        const occ = entry.occupiesDimensions ?? [];
        expect(occ.some((dimId) => metalOcc.has(dimId))).toBe(false);
      }
    }
  });

  it('Inspiration Randomizer: counts locked positive entries toward their slot budget while ignoring negative exclusions', () => {
    const store = createStudioStore(defaultLexicon, createStudioStorage(`vps-rand-budget-${Date.now()}`));

    // Lock 1 material_texture entry (via pro category l4-surface-visual) + 1 lighting entry
    store.getState().addEntryAtScope('gloss-ultra-matte', 'subject', 'positive');
    store.getState().addEntryAtScope('scheme-rembrandt', 'global', 'positive');
    for (const p of store.getState().config.parameters) {
      store.getState().toggleParameterLock(p.uid);
    }

    let seed = 7;
    const rng = () => {
      seed = (seed * 1664525 + 1013904223) % 4294967296;
      return seed / 4294967296;
    };

    // Balanced budget is 1 per slot: material_texture & lighting are full, only art_style gets 1 new pick
    store.getState().randomizeInspiration({
      divergence: 'balanced',
      slots: ['art_style', 'material_texture', 'lighting'],
      rng,
    });
    const afterBalanced = store.getState().config.parameters;
    expect(afterBalanced).toHaveLength(3);
    const derivedAfterBalanced = afterBalanced.filter((p) => !p.locked);
    expect(derivedAfterBalanced).toHaveLength(1);
    const addedEntry = defaultLexicon.getEntry(derivedAfterBalanced[0]!.entryId)!;
    expect(addedEntry.layer).toBe('art_direction');

    // Wild budget for material_texture is 2: 1 locked + 1 new = 2 material_texture entries total
    store.getState().randomizeInspiration({
      divergence: 'wild',
      slots: ['material_texture'],
      rng,
    });
    const derivedAfterWild = store.getState().config.parameters.filter((p) => !p.locked);
    expect(derivedAfterWild).toHaveLength(1);

    // All participating slots already filled by locked entries => 0 newly added
    store.getState().randomizeInspiration({
      divergence: 'balanced',
      slots: ['material_texture', 'lighting'],
      rng,
    });
    expect(store.getState().config.parameters.filter((p) => !p.locked)).toHaveLength(0);

    // Negative locked entry must NOT consume the positive slot budget
    const negStore = createStudioStore(defaultLexicon, createStudioStorage(`vps-rand-neg-${Date.now()}`));
    negStore.getState().addEntryAtScope('comp-brushed-metal', 'subject', 'negative');
    negStore.getState().toggleParameterLock(negStore.getState().config.parameters[0]!.uid);
    negStore.getState().randomizeInspiration({
      divergence: 'balanced',
      slots: ['material_texture'],
      rng,
    });
    expect(negStore.getState().config.parameters.filter((p) => p.polarity === 'positive')).toHaveLength(1);
    expect(negStore.getState().config.parameters.filter((p) => p.polarity === 'negative')).toHaveLength(1);
  });
});
