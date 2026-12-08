import { describe, expect, it } from 'vitest';
import type {
  ControlDimensionMeta,
  LexiconCategory,
  LexiconDataset,
  LexiconEntry,
  OutputFormat,
  OutputLanguage,
  PromptConfig,
} from '../domain';
import { createEmptyPromptConfig, LEXICON_VERSION, SCHEMA_VERSION } from '../domain';
import {
  BUILTIN_PRESETS,
  createLexiconRegistry,
  DEFAULT_LEXICON_DATASET,
  defaultLexicon,
  validateLexiconDataset,
} from '../lexicon';
import { checkStrictModeAddition, compilePrompt, validatePromptConfig } from '../engine';

describe('Lexicon v2.0 Dataset Integrity & Coverage', () => {
  it('validates the v2.0 lexicon dataset with Zod and full referential integrity across 5 layers, 7 media, 180+ dimensions, 1200+ entries', () => {
    const result = validateLexiconDataset(DEFAULT_LEXICON_DATASET);
    expect(result.errors).toEqual([]);
    expect(result.valid).toBe(true);

    expect(DEFAULT_LEXICON_DATASET.dimensions.length).toBeGreaterThanOrEqual(180);
    expect(DEFAULT_LEXICON_DATASET.entries.length).toBeGreaterThanOrEqual(1200);

    // Every single category has entries
    for (const cat of DEFAULT_LEXICON_DATASET.categories) {
      const catEntries = defaultLexicon.getEntriesByCategory(cat.id);
      expect(catEntries.length).toBeGreaterThanOrEqual(4);
    }

    // Covers all 5 layers
    const layers = new Set(DEFAULT_LEXICON_DATASET.entries.map((e) => e.layer));
    expect(layers.size).toBe(5);

    // Covers all 7 concrete media types
    const mediaCovered = new Set<string>();
    for (const e of DEFAULT_LEXICON_DATASET.entries) {
      if (Array.isArray(e.applicableMedia)) {
        e.applicableMedia.forEach((m) => mediaCovered.add(m));
      }
    }
    expect(mediaCovered.has('painting_2d')).toBe(true);
    expect(mediaCovered.has('graphic_art')).toBe(true);
    expect(mediaCovered.has('printmaking')).toBe(true);
    expect(mediaCovered.has('cg_3d')).toBe(true);
    expect(mediaCovered.has('physical_sculpture')).toBe(true);
    expect(mediaCovered.has('photography')).toBe(true);
    expect(mediaCovered.has('mixed_media')).toBe(true);
  });

  it('validates all built-in presets reference valid lexicon entries with zero errors', () => {
    expect(BUILTIN_PRESETS.length).toBeGreaterThanOrEqual(9);
    for (const preset of BUILTIN_PRESETS) {
      const cfg = preset.buildConfig();
      for (const p of cfg.parameters) {
        expect(defaultLexicon.getEntry(p.entryId)).toBeDefined();
      }
      const report = validatePromptConfig(cfg, defaultLexicon);
      expect(report.counts.error).toBe(0);
    }
  });

  it('supports Chinese, English, alias, and legacy ID compatibility lookup', () => {
    expect(defaultLexicon.search('釉面陶瓷').some((e) => e.id === 'comp-glazed-ceramic')).toBe(true);
    expect(defaultLexicon.search('Brushed metal').some((e) => e.id === 'comp-brushed-metal')).toBe(true);
    expect(defaultLexicon.search('Risograph').some((e) => e.id === 'print-risograph')).toBe(true);

    // Legacy v1 ID resolves cleanly to canonical v2 entry
    expect(defaultLexicon.getEntry('glazed-ceramic')?.id).toBe('comp-glazed-ceramic');
    expect(defaultLexicon.getEntry('linen-fabric')?.id).toBe('mat-linen');
    expect(defaultLexicon.getEntry('high-key-lighting')?.id).toBe('scheme-high-key');
  });
});

describe('Acceptance Scenario 1: Empty & Content-Only Compilation without Style Injection', () => {
  it('compiles completely empty config cleanly without injecting style or quality buzzwords', () => {
    const empty = createEmptyPromptConfig();
    for (const format of ['keywords', 'structured', 'natural'] as OutputFormat[]) {
      const res = compilePrompt(empty, defaultLexicon, { format, language: 'zh' });
      expect(res.text).toBe('');
      expect(res.positiveText).toBe('');
      expect(res.negativeText).toBe('');
    }
  });

  it('compiles free-text-only subject preserving exact intent and never adding unrequested style words', () => {
    const cfg = createEmptyPromptConfig();
    cfg.content.subject = '一只停在窗台上的白猫';

    const formats: OutputFormat[] = ['keywords', 'structured', 'natural', 'json'];
    const langs: OutputLanguage[] = ['zh', 'en', 'bilingual', 'zh_subject_en_terms'];
    const forbiddenInjections = ['masterpiece', 'best quality', '8k', '高质量', '杰作', 'oil painting', '3D'];

    for (const format of formats) {
      for (const language of langs) {
        const res = compilePrompt(cfg, defaultLexicon, { format, language });
        expect(res.text).toContain('一只停在窗台上的白猫');
        for (const bad of forbiddenInjections) {
          expect(res.text.toLowerCase()).not.toContain(bad.toLowerCase());
        }
      }
    }
  });

  it('v2.0 Spec 4.1: NEVER emits meaningless "Mixed media" text when primaryMedium is mixed_media', () => {
    const preset = BUILTIN_PRESETS.find((p) => p.id === 'preset-cross-media-ceramic')!;
    const cfg = preset.buildConfig();
    expect(cfg.primaryMedium).toBe('mixed_media');

    for (const format of ['keywords', 'structured', 'natural'] as OutputFormat[]) {
      for (const language of ['zh', 'en', 'bilingual', 'zh_subject_en_terms'] as OutputLanguage[]) {
        const res = compilePrompt(cfg, defaultLexicon, { format, language });
        expect(res.text.toLowerCase()).not.toContain('mixed media');
        expect(res.text).not.toContain('跨媒介混合表现');
      }
    }
  });
});

describe('Acceptance Scenario 2: Non-Destructive Primary Medium Switching', () => {
  it('retains all selected parameters and produces accurate applicability diagnostics on medium switch', () => {
    const cfg = createEmptyPromptConfig();
    cfg.primaryMedium = 'cg_3d';
    cfg.parameters = [
      {
        uid: 'mod-hard-surface@subject',
        entryId: 'mod-hard-surface',
        scopeId: 'subject',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 1,
      },
      {
        uid: 'algo-path-tracing@global',
        entryId: 'algo-path-tracing',
        scopeId: 'global',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 2,
      },
    ];

    const beforeReport = validatePromptConfig(cfg, defaultLexicon);
    expect(beforeReport.diagnostics.filter((d) => d.kind === 'media_mismatch')).toHaveLength(0);

    // Switch primary medium to painting_2d without removing any parameter
    const switched: PromptConfig = { ...cfg, primaryMedium: 'painting_2d' };
    expect(switched.parameters).toHaveLength(2);

    const afterReport = validatePromptConfig(switched, defaultLexicon);
    const mismatches = afterReport.diagnostics.filter((d) => d.kind === 'media_mismatch');
    expect(mismatches).toHaveLength(2);
    expect(mismatches.every((d) => d.severity === 'warning')).toBe(true);
    expect(
      mismatches.every((d) => d.actions?.some((a) => a.type === 'add_auxiliary_medium')),
    ).toBe(true);
  });
});

describe('Acceptance Scenario 3 & 4: Cross-Media Composition & Multi-Scope Same-Dimension Coexistence', () => {
  it('validates and compiles showcase multi-scope cross-media recipe with zero errors', () => {
    const preset = BUILTIN_PRESETS.find((p) => p.id === 'preset-cross-media-ceramic')!;
    const cfg = preset.buildConfig();

    const report = validatePromptConfig(cfg, defaultLexicon);
    expect(report.counts.error).toBe(0);
    expect(report.diagnostics.filter((d) => d.kind === 'dimension_competition')).toHaveLength(0);
    expect(report.diagnostics.filter((d) => d.kind === 'style_tension')).toHaveLength(0);

    const zhStructured = compilePrompt(cfg, defaultLexicon, {
      format: 'structured',
      language: 'zh',
    });
    expect(zhStructured.text).toContain('角色皮肤');
    expect(zhStructured.text).toContain('釉面陶瓷');
    expect(zhStructured.text).toContain('服装');
    expect(zhStructured.text).toContain('亚麻');
    expect(zhStructured.text).toContain('配饰');
    expect(zhStructured.text).toContain('拉丝金属');
    expect(zhStructured.text).toContain('超写实三维');
    expect(zhStructured.text).toContain('印象派油画');

    const enNatural = compilePrompt(cfg, defaultLexicon, {
      format: 'natural',
      language: 'en',
    });
    expect(enNatural.text).toContain('character skin');
    expect(enNatural.text.toLowerCase()).toContain('glazed ceramic');
    expect(enNatural.text.toLowerCase()).toContain('linen');
    expect(enNatural.text.toLowerCase()).toContain('brushed metal');
    expect(enNatural.text).toContain('Impressionist oil painting');
  });

  it('allows 3D modeling + transparent watercolor cross-media combination via auxiliary medium', () => {
    const preset = BUILTIN_PRESETS.find((p) => p.id === 'preset-3d-watercolor-hybrid')!;
    const cfg = preset.buildConfig();
    const report = validatePromptConfig(cfg, defaultLexicon);

    expect(report.counts.error).toBe(0);
    const crossInfo = report.diagnostics.filter(
      (d) => d.kind === 'media_mismatch' && d.severity === 'info',
    );
    expect(crossInfo.length).toBeGreaterThanOrEqual(1);
    expect(
      report.diagnostics.filter((d) => d.kind === 'media_mismatch' && d.severity === 'warning'),
    ).toHaveLength(0);
  });
});

describe('Acceptance Scenario 5: Constraint Modes (Guided / Strict / Free) & Experimental Style Tension', () => {
  it('handles same-scope hard conflicts differently across guided, strict, and free modes', () => {
    const base = createEmptyPromptConfig();
    base.parameters = [
      {
        uid: 'scheme-high-key@global',
        entryId: 'scheme-high-key',
        scopeId: 'global',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 1,
      },
      {
        uid: 'scheme-low-key@global',
        entryId: 'scheme-low-key',
        scopeId: 'global',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 2,
      },
    ];

    const guidedReport = validatePromptConfig({ ...base, constraintMode: 'guided' }, defaultLexicon);
    expect(guidedReport.counts.error).toBeGreaterThan(0);
    expect(guidedReport.hasBlockingErrors).toBe(false);

    const strictReport = validatePromptConfig({ ...base, constraintMode: 'strict' }, defaultLexicon);
    expect(strictReport.hasBlockingErrors).toBe(true);

    const strictBase = {
      ...base,
      constraintMode: 'strict' as const,
      parameters: [base.parameters[0]!],
    };
    const addCheck = checkStrictModeAddition(strictBase, base.parameters[1]!, defaultLexicon);
    expect(addCheck.allowed).toBe(false);
    expect(addCheck.blockingDiagnostics.length).toBeGreaterThan(0);

    const freeReport = validatePromptConfig({ ...base, constraintMode: 'free' }, defaultLexicon);
    expect(freeReport.hasBlockingErrors).toBe(false);
  });

  it('treats cross-movement art direction tension as experimental warning rather than a hard error', () => {
    const cfg = createEmptyPromptConfig();
    cfg.constraintMode = 'strict';
    cfg.parameters = [
      {
        uid: 'art-impressionism@global',
        entryId: 'art-impressionism',
        scopeId: 'global',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 1,
      },
      {
        uid: 'world-cyberpunk@global',
        entryId: 'world-cyberpunk',
        scopeId: 'global',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 2,
      },
    ];

    const report = validatePromptConfig(cfg, defaultLexicon);
    expect(report.hasBlockingErrors).toBe(false);
    const tension = report.diagnostics.find((d) => d.kind === 'style_tension');
    expect(tension).toBeDefined();
    expect(tension?.isExperimentalTension).toBe(true);
    expect(tension?.severity).toBe('warning');
  });

  it('detects [C] composite vs atomic dimension competition and provides 1-click unpack action', () => {
    const cfg = createEmptyPromptConfig();
    cfg.parameters = [
      {
        uid: 'comp-glazed-ceramic@subject',
        entryId: 'comp-glazed-ceramic',
        scopeId: 'subject',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 1,
      },
      {
        uid: 'gloss-matte@subject',
        entryId: 'gloss-matte',
        scopeId: 'subject',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 2,
      },
    ];

    const report = validatePromptConfig(cfg, defaultLexicon);
    const compDiag = report.diagnostics.find((d) => d.id.startsWith('composite_competition:'));
    expect(compDiag).toBeDefined();
    expect(compDiag?.actions?.some((a) => a.type === 'unpack_composite')).toBe(true);
  });
});

describe('Acceptance Scenario 6: Deterministic Compilation & Immutability across 4 Formats x 4 Languages', () => {
  it('never mutates config and produces byte-for-byte identical output regardless of parameter insertion order', () => {
    const preset = BUILTIN_PRESETS[0]!.buildConfig();
    const snapshotBefore = JSON.stringify(preset);

    const reversedOrderConfig: PromptConfig = {
      ...structuredClone(preset),
      parameters: [...preset.parameters].reverse(),
    };

    const formats: OutputFormat[] = ['keywords', 'structured', 'natural', 'json'];
    const langs: OutputLanguage[] = ['zh', 'en', 'bilingual', 'zh_subject_en_terms'];

    for (const format of formats) {
      for (const language of langs) {
        const a = compilePrompt(preset, defaultLexicon, { format, language });
        const b = compilePrompt(preset, defaultLexicon, { format, language });
        expect(a.text).toBe(b.text);

        if (format !== 'json') {
          const fromReversed = compilePrompt(reversedOrderConfig, defaultLexicon, {
            format,
            language,
          });
          expect(fromReversed.text).toBe(a.text);
        }
      }
    }

    expect(JSON.stringify(preset)).toBe(snapshotBefore);
  });

  it('groups same-scope parameters under a single scope prefix across layers in keywords and structured modes', () => {
    const cfg = createEmptyPromptConfig();
    cfg.content.subject = '一位年轻清秀的欧洲少女';
    cfg.content.negativeFreeText = ['水印'];
    cfg.parameters = [
      // L1 face
      {
        uid: 'eye-almond@face',
        entryId: 'eye-almond',
        scopeId: 'face',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 1,
      },
      {
        uid: 'face-heart@face',
        entryId: 'face-heart',
        scopeId: 'face',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 2,
      },
      // L1 hair + L5 hair color (different layers, same scope!)
      {
        uid: 'hair-curly@hair',
        entryId: 'hair-curly',
        scopeId: 'hair',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 3,
      },
      {
        uid: 'color-brown@hair',
        entryId: 'color-brown',
        scopeId: 'hair',
        intensity: 'strong',
        polarity: 'positive',
        locked: false,
        addedAt: 4,
      },
      // L1 accessories + L5 accessories color
      {
        uid: 'acc-tie@accessories',
        entryId: 'acc-tie',
        scopeId: 'accessories',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 5,
      },
      {
        uid: 'color-red@accessories',
        entryId: 'color-red',
        scopeId: 'accessories',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 6,
      },
      // Global item stays unprefixed
      {
        uid: 'scheme-cinematic@global',
        entryId: 'scheme-cinematic',
        scopeId: 'global',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 7,
      },
      // Scoped negatives also group cleanly
      {
        uid: 'face-square@face#neg',
        entryId: 'face-square',
        scopeId: 'face',
        intensity: 'normal',
        polarity: 'negative',
        locked: false,
        addedAt: 8,
      },
      {
        uid: 'face-round@face#neg',
        entryId: 'face-round',
        scopeId: 'face',
        intensity: 'normal',
        polarity: 'negative',
        locked: false,
        addedAt: 9,
      },
    ];

    const kwZh = compilePrompt(cfg, defaultLexicon, {
      format: 'keywords',
      language: 'zh',
      includeWeights: true,
    });
    // Each scope prefix appears ONCE in positiveText, collecting cross-layer terms together
    expect(kwZh.positiveText.match(/角色面部：/g)).toHaveLength(1);
    expect(kwZh.positiveText.match(/角色头发：/g)).toHaveLength(1);
    expect(kwZh.positiveText.match(/配饰：/g)).toHaveLength(1);
    expect(kwZh.positiveText).toContain('角色面部：杏仁眼、心形脸');
    expect(kwZh.positiveText).toContain('角色头发：卷发、(棕色:1.25)');
    expect(kwZh.positiveText).toContain('配饰：领带、红色');
    // Grouped negatives separated unambiguously from free-text negatives
    expect(kwZh.negativeText).toContain('角色面部：');
    expect(kwZh.negativeText).toContain('；水印');

    const kwEn = compilePrompt(cfg, defaultLexicon, {
      format: 'keywords',
      language: 'en',
      includeWeights: true,
    });
    expect(kwEn.positiveText.match(/character face:/gi)).toHaveLength(1);
    expect(kwEn.positiveText.match(/character hair:/gi)).toHaveLength(1);
    expect(kwEn.positiveText.match(/accessories:/gi)).toHaveLength(1);
    expect(kwEn.positiveText).toContain('; ');
    expect(kwEn.negativeText).toContain('; 水印');

    const structZh = compilePrompt(cfg, defaultLexicon, {
      format: 'structured',
      language: 'zh',
      includeWeights: true,
    });
    expect(structZh.positiveText.match(/角色面部：/g)).toHaveLength(1);
    expect(structZh.positiveText).toContain('角色头发：卷发、(棕色:1.25)');
  });

  it('supports skin_tone, facial_makeup, @eyes scope binding, and multi-hue color combinations on the same scope with zero errors', () => {
    const cfg = createEmptyPromptConfig();
    expect(cfg.scopes.some((s) => s.id === 'eyes' && s.parentId === 'face')).toBe(true);

    cfg.parameters = [
      {
        uid: 'skin-tone-porcelain@skin',
        entryId: 'skin-tone-porcelain',
        scopeId: 'skin',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 1,
      },
      {
        uid: 'makeup-red-lip@face',
        entryId: 'makeup-red-lip',
        scopeId: 'face',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 2,
      },
      {
        uid: 'makeup-smoky-eyes@face',
        entryId: 'makeup-smoky-eyes',
        scopeId: 'face',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 3,
      },
      {
        uid: 'color-chestnut@eyes',
        entryId: 'color-chestnut',
        scopeId: 'eyes',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 4,
      },
      {
        uid: 'hair-bob@hair',
        entryId: 'hair-bob',
        scopeId: 'hair',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 5,
      },
      {
        uid: 'acc-tie@accessories',
        entryId: 'acc-tie',
        scopeId: 'accessories',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 6,
      },
      {
        uid: 'color-crimson@accessories',
        entryId: 'color-crimson',
        scopeId: 'accessories',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 7,
      },
      {
        uid: 'color-gold@accessories',
        entryId: 'color-gold',
        scopeId: 'accessories',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 8,
      },
      {
        uid: 'acc-harness-holster@accessories',
        entryId: 'acc-harness-holster',
        scopeId: 'accessories',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 9,
      },
      {
        uid: 'close-open-front@outfit',
        entryId: 'close-open-front',
        scopeId: 'outfit',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 10,
      },
    ];

    const report = validatePromptConfig(cfg, defaultLexicon);
    expect(report.counts.error).toBe(0);
    expect(report.counts.warning).toBe(0);

    const compiled = compilePrompt(cfg, defaultLexicon, {
      format: 'keywords',
      language: 'zh',
    });
    expect(compiled.positiveText).toContain('角色眼眸：暖栗棕色');
    expect(compiled.positiveText).toContain('角色皮肤：瓷白冷白肤色');
    expect(compiled.positiveText).toContain('角色面部：哑光正红唇妆、烟熏眼妆');
    expect(compiled.positiveText).toContain('配饰：');
    expect(compiled.positiveText).toContain('酒红深红');
    expect(compiled.positiveText).toContain('金色');
    expect(compiled.positiveText).toContain('服装：前襟敞开穿着');
  });
});

describe('Acceptance Scenario 7: Negative Exclusions & Intensity Weights across All Modes', () => {
  it('renders intensity levels and negative exclusions cleanly in keywords, structured, natural, and json modes', () => {
    const cfg = createEmptyPromptConfig();
    cfg.content.subject = '一座陶瓷茶壶';
    cfg.content.negativeFreeText = ['多余水印'];
    cfg.parameters = [
      {
        uid: 'comp-glazed-ceramic@subject',
        entryId: 'comp-glazed-ceramic',
        scopeId: 'subject',
        intensity: 'strong',
        polarity: 'positive',
        locked: false,
        addedAt: 1,
      },
      {
        uid: 'lfx-rim-highlights@subject',
        entryId: 'lfx-rim-highlights',
        scopeId: 'subject',
        intensity: 'subtle',
        polarity: 'positive',
        locked: false,
        addedAt: 2,
      },
      {
        uid: 'world-cyberpunk@global',
        entryId: 'world-cyberpunk',
        scopeId: 'global',
        intensity: 'normal',
        polarity: 'negative',
        locked: false,
        addedAt: 3,
      },
    ];

    const kw = compilePrompt(cfg, defaultLexicon, {
      format: 'keywords',
      language: 'en',
      includeWeights: true,
    });
    expect(kw.positiveText).toContain(':1.25)');
    expect(kw.positiveText).toContain(':0.75)');
    expect(kw.negativeText).toContain('Negative:');
    expect(kw.negativeText).toContain('Cyberpunk');
    expect(kw.negativeText).toContain('多余水印');

    const natZh = compilePrompt(cfg, defaultLexicon, {
      format: 'natural',
      language: 'zh',
    });
    expect(natZh.positiveText).toContain('鲜明突出的');
    expect(natZh.positiveText).toContain('微妙克制的');
    expect(natZh.negativeText).toContain('明确排除');
    expect(natZh.negativeText).toContain('赛博朋克');

    const structured = compilePrompt(cfg, defaultLexicon, {
      format: 'structured',
      language: 'zh',
    });
    expect(structured.text).toContain('[排除项]');
    expect(structured.text).toContain('多余水印');

    const jsonOut = compilePrompt(cfg, defaultLexicon, {
      format: 'json',
      language: 'zh',
    });
    const parsed = JSON.parse(jsonOut.text);
    expect(parsed.schemaVersion).toBe(SCHEMA_VERSION);
    expect(parsed.lexiconVersion).toBe(LEXICON_VERSION);
    expect(parsed.parameters.find((p: { entryId: string }) => p.entryId === 'comp-glazed-ceramic').intensity).toBe('strong');
  });
});

describe('Acceptance Scenario 8: Pure Data-Driven Lexicon Extensibility', () => {
  it('supports adding a new category, dimension, and entry to data without touching engine or UI code', () => {
    const newCategory: LexiconCategory = {
      id: 'l4-experimental-craft',
      layer: 'visual_expression',
      sectionCode: '4.99',
      name: { zh: '实验手工工艺', en: 'Experimental Craft' },
      description: '用于扩展测试的新增分类',
      order: 999,
      applicableMedia: ['mixed_media', 'cg_3d'],
    };

    const newDimension: ControlDimensionMeta = {
      id: 'surface_finish_accent',
      name: { zh: '表面修补工艺', en: 'Surface Repair Accent' },
      layer: 'visual_expression',
      categoryId: 'l4-experimental-craft',
      type: 'M',
      exclusiveInScope: false,
      applicableMedia: ['mixed_media', 'cg_3d'],
      applicableScopes: ['skin', 'props', 'accessories', 'subject'],
      defaultScope: 'props',
      isProductionProcess: true,
    };

    const newEntry: LexiconEntry = {
      id: 'kintsugi-gold-seam',
      version: LEXICON_VERSION,
      name: { zh: '金缮修补裂纹', en: 'Kintsugi Gold Joinery' },
      layer: 'visual_expression',
      categoryId: 'l4-experimental-craft',
      controlDimension: 'surface_finish_accent',
      dimensionType: 'M',
      granularity: 'atomic',
      summary: {
        concept: '以大漆与金粉修补陶瓷裂痕的传统工艺美学。',
        visualEffect: '器物或肌理表面浮现蜿蜒流动的温润金色修补脉络。',
      },
      prompt: {
        zh: '金缮修补裂纹',
        en: 'kintsugi golden lacquer seams',
      },
      aliases: ['金缮', 'jinshan', 'kintsugi'],
      searchTags: ['工艺', '陶瓷', '金粉', 'craft'],
      applicableMedia: ['mixed_media', 'cg_3d'],
      applicableScopes: ['skin', 'props', 'accessories', 'subject'],
      defaultScope: 'props',
      inputType: 'multi',
      reviewStatus: 'pending_review',
    };

    const extendedDataset: LexiconDataset = {
      version: DEFAULT_LEXICON_DATASET.version,
      categories: [...DEFAULT_LEXICON_DATASET.categories, newCategory],
      dimensions: [...DEFAULT_LEXICON_DATASET.dimensions, newDimension],
      entries: [...DEFAULT_LEXICON_DATASET.entries, newEntry],
    };

    expect(validateLexiconDataset(extendedDataset).valid).toBe(true);
    const extendedRegistry = createLexiconRegistry(extendedDataset);

    expect(extendedRegistry.search('jinshan').some((e) => e.id === 'kintsugi-gold-seam')).toBe(true);
    expect(extendedRegistry.getEntriesByCategory('l4-experimental-craft')).toHaveLength(1);

    const cfg = createEmptyPromptConfig();
    cfg.primaryMedium = 'cg_3d';
    cfg.parameters = [
      {
        uid: 'kintsugi-gold-seam@props',
        entryId: 'kintsugi-gold-seam',
        scopeId: 'props',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 1,
      },
    ];
    expect(validatePromptConfig(cfg, extendedRegistry).counts.error).toBe(0);
    const compiled = compilePrompt(cfg, extendedRegistry, {
      format: 'keywords',
      language: 'en',
    });
    expect(compiled.text).toContain('kintsugi golden lacquer seams');
  });
});

describe('Declarative Rules Engine: Full Diagnostic Coverage', () => {
  it('detects missing_dependency, scope_mismatch, redundancy (overlap & contradiction), and ambiguity', () => {
    const cfg = createEmptyPromptConfig();
    cfg.primaryMedium = 'photography';
    cfg.parameters = [
      // Missing dependency: opt-halation requires photo-film
      {
        uid: 'opt-halation@global',
        entryId: 'opt-halation',
        scopeId: 'global',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 1,
      },
      // Scope mismatch: ar-16-9 bound to skin
      {
        uid: 'ar-16-9@skin',
        entryId: 'ar-16-9',
        scopeId: 'skin',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 2,
      },
      // Semantic overlap: scheme-chiaroscuro + scheme-rembrandt on global
      {
        uid: 'scheme-chiaroscuro@global',
        entryId: 'scheme-chiaroscuro',
        scopeId: 'global',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 3,
      },
      {
        uid: 'scheme-rembrandt@global',
        entryId: 'scheme-rembrandt',
        scopeId: 'global',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 4,
      },
      // Ambiguity note: art-minimalism + positive/negative contradiction on same scope
      {
        uid: 'art-minimalism@global',
        entryId: 'art-minimalism',
        scopeId: 'global',
        intensity: 'normal',
        polarity: 'positive',
        locked: false,
        addedAt: 5,
      },
      {
        uid: 'art-minimalism@global#neg',
        entryId: 'art-minimalism',
        scopeId: 'global',
        intensity: 'normal',
        polarity: 'negative',
        locked: false,
        addedAt: 6,
      },
    ];

    const report = validatePromptConfig(cfg, defaultLexicon);
    const kinds = new Set(report.diagnostics.map((d) => d.kind));

    expect(kinds.has('missing_dependency')).toBe(true);
    expect(kinds.has('scope_mismatch')).toBe(true);
    expect(kinds.has('redundancy')).toBe(true);
    expect(kinds.has('ambiguity')).toBe(true);

    const dep = report.diagnostics.find((d) => d.kind === 'missing_dependency');
    expect(dep?.actions?.some((a) => a.type === 'add_dependency' && a.entryId === 'photo-film')).toBe(true);

    const scopeDiag = report.diagnostics.find((d) => d.kind === 'scope_mismatch');
    expect(scopeDiag?.actions?.some((a) => a.type === 'switch_scope' && a.targetScopeId === 'global')).toBe(true);
  });
});
